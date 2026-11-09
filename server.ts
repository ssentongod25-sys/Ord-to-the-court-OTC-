import { execFile } from 'child_process';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { ALL_NATIONAL_TEAMS } from './src/engine/ProgressionSystem';
import { ALL_CLUB_TEAMS, DEFAULT_TEAMS, isFemaleTeam } from './src/engine/TeamsData';
import {
  AIDifficulty,
  MatchRulesConfig,
  PlayerInputState,
  RallyPhase,
} from './src/engine/Types';
import { VolleySim } from './src/engine/VolleySim';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface LeaderboardEntry {
  playerId: string;
  displayName: string;
  country: string;
  role: string;
  ovr: number;
  rating: number;
  wins: number;
  losses: number;
  favoriteTeam: string;
  personalRoomCode: string;
  updatedAtIso: string;
}

interface MultiplayerClient {
  id: string;
  playerId: string;
  displayName: string;
  country: string;
  role: string;
  ovr: number;
  rating: number;
  wins: number;
  losses: number;
  personalRoomCode: string;
  ws: WebSocket;
  roomCode: string | null;
  seat: 0 | 1;
  ready: boolean;
  teamId: string;
  latestInput: PlayerInputState;
}

interface GameRoom {
  code: string;
  ownerPlayerId: string | null;
  clients: MultiplayerClient[];
  status: 'lobby' | 'playing' | 'finished';
  sim: VolleySim | null;
  interval: ReturnType<typeof setInterval> | null;
  eloCommitted: boolean;
}

const EMPTY_INPUT: PlayerInputState = {
  moveX: 0,
  moveZ: 0,
  passPressed: false,
  setPressed: false,
  spikePressed: false,
  jumpPressed: false,
  blockPressed: false,
  divePressed: false,
  abilityPressed: false,
  sprintPressed: false,
  switchPressed: false,
};

const LEADERBOARD_STORE_PATH = path.join(__dirname, 'native_engines', 'live_leaderboard.json');

// Live Leaderboard starts strictly from ZERO (no fake/hardcoded seed rows).
// Real players join, start at 0 RP, and keep upgrading as they compete.
const rankedLeaderboard: Map<string, LeaderboardEntry> = new Map();

function loadPersistedLeaderboard(): void {
  try {
    if (fs.existsSync(LEADERBOARD_STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(LEADERBOARD_STORE_PATH, 'utf8'));
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (
            item &&
            typeof item.playerId === 'string' &&
            !item.playerId.startsWith('seed_') &&
            !item.playerId.startsWith('wl_')
          ) {
            rankedLeaderboard.set(item.playerId, {
              playerId: item.playerId,
              displayName: String(item.displayName || 'Athlete').slice(0, 24),
              country: String(item.country || 'INT').slice(0, 16),
              role: String(item.role || 'OH').slice(0, 6),
              ovr: Math.max(50, Math.min(99, Number(item.ovr) || 71)),
              rating: Math.max(0, Math.round(Number(item.rating) || 0)),
              wins: Math.max(0, Math.round(Number(item.wins) || 0)),
              losses: Math.max(0, Math.round(Number(item.losses) || 0)),
              favoriteTeam: String(item.favoriteTeam || 'TIT').slice(0, 8),
              personalRoomCode: String(item.personalRoomCode || '').slice(0, 6),
              updatedAtIso:
                typeof item.updatedAtIso === 'string' ? item.updatedAtIso : new Date().toISOString(),
            });
          }
        }
      }
    }
  } catch {
    // Start cleanly from empty map on first boot
  }
}

function savePersistedLeaderboard(): void {
  try {
    const dir = path.dirname(LEADERBOARD_STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const list = Array.from(rankedLeaderboard.values());
    fs.writeFileSync(LEADERBOARD_STORE_PATH, JSON.stringify(list, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only environments
  }
}

loadPersistedLeaderboard();

const rooms = new Map<string, GameRoom>();
const connectedClients = new Set<MultiplayerClient>();
const matchmakingQueue: MultiplayerClient[] = [];

const ROOM_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateUniqueSixLetterCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_LETTERS[Math.floor(Math.random() * ROOM_LETTERS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return 'VWPROX';
}

function sanitizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned.length === 6 ? cleaned : null;
}

function resolveAnyTeam(teamId: string | undefined) {
  const allTeams = [...ALL_CLUB_TEAMS, ...ALL_NATIONAL_TEAMS];
  return allTeams.find((t) => t.id === teamId) ?? DEFAULT_TEAMS[0];
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function buildSortedLeaderboardPayload() {
  const onlinePlayerIds = new Set(Array.from(connectedClients).map((c) => c.playerId));
  const sorted = Array.from(rankedLeaderboard.values())
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins || b.ovr - a.ovr)
    .slice(0, 100)
    .map((entry) => ({
      ...entry,
      online: onlinePlayerIds.has(entry.playerId),
    }));

  const publicRooms = Array.from(rooms.values())
    .filter((r) => r.clients.length > 0 && r.status === 'lobby')
    .map((r) => ({
      code: r.code,
      hostName: r.clients[0]?.displayName ?? 'Host',
      playerCount: r.clients.length,
      maxPlayers: 2,
    }));

  return {
    season: 'Live Season 1 — Open Global Ladder (Starts at 0 RP)',
    entries: sorted,
    activeRooms: rooms.size,
    onlinePlayersCount: connectedClients.size,
    openLobbies: publicRooms,
  };
}

function broadcastLeaderboardToAll(): void {
  const payload = {
    type: 'leaderboard:update',
    ...buildSortedLeaderboardPayload(),
  };
  connectedClients.forEach((c) => sendJson(c.ws, payload));
}

function broadcastRoomState(room: GameRoom): void {
  const summary = {
    type: 'room:state',
    code: room.code,
    ownerPlayerId: room.ownerPlayerId,
    status: room.status,
    players: room.clients.map((c) => ({
      id: c.id,
      playerId: c.playerId,
      displayName: c.displayName,
      seat: c.seat,
      ready: c.ready,
      teamId: c.teamId,
      rating: rankedLeaderboard.get(c.playerId)?.rating ?? c.rating,
    })),
  };
  room.clients.forEach((c) => sendJson(c.ws, summary));
}

function leaveCurrentRoom(client: MultiplayerClient): void {
  if (!client.roomCode) return;
  const prevRoom = rooms.get(client.roomCode);
  client.roomCode = null;
  client.ready = false;
  if (!prevRoom) return;

  prevRoom.clients = prevRoom.clients.filter((c) => c.id !== client.id);
  if (prevRoom.clients.length === 0) {
    if (prevRoom.interval) clearInterval(prevRoom.interval);
    rooms.delete(prevRoom.code);
  } else {
    broadcastRoomState(prevRoom);
  }
}

/**
 * Ensures every connected user automatically has their own dedicated 6-Letter Private Room Lobby
 * ready for friends to join immediately.
 */
function ensurePersonalRoomLobby(client: MultiplayerClient, requestedCode?: string | null): string {
  let targetCode = sanitizeRoomCode(requestedCode) ?? sanitizeRoomCode(client.personalRoomCode);
  if (targetCode) {
    const existing = rooms.get(targetCode);
    if (existing && existing.ownerPlayerId && existing.ownerPlayerId !== client.playerId && existing.clients.length > 0) {
      // Code currently occupied by another player — issue a fresh unique 6-letter code
      targetCode = generateUniqueSixLetterCode();
    }
  } else {
    targetCode = generateUniqueSixLetterCode();
  }

  client.personalRoomCode = targetCode;

  if (client.roomCode && client.roomCode !== targetCode) {
    leaveCurrentRoom(client);
  }

  let room = rooms.get(targetCode);
  if (!room) {
    room = {
      code: targetCode,
      ownerPlayerId: client.playerId,
      clients: [client],
      status: 'lobby',
      sim: null,
      interval: null,
      eloCommitted: false,
    };
    client.roomCode = targetCode;
    client.seat = 0;
    client.ready = false;
    rooms.set(targetCode, room);
  } else if (!room.clients.some((c) => c.id === client.id) && room.clients.length < 2) {
    const takenSeats = new Set(room.clients.map((c) => c.seat));
    client.roomCode = targetCode;
    client.seat = !takenSeats.has(0) ? 0 : 1;
    client.ready = false;
    room.clients.push(client);
  }

  broadcastRoomState(room);
  sendJson(client.ws, {
    type: 'profile:confirmed',
    playerId: client.playerId,
    personalRoomCode: client.personalRoomCode,
  });
  return targetCode;
}

function startAuthoritativeRoomMatch(room: GameRoom): void {
  const p0 = room.clients.find((c) => c.seat === 0) ?? room.clients[0];
  const p1 = room.clients.find((c) => c.seat === 1);

  const teamHome = resolveAnyTeam(p0?.teamId);
  const teamAway = p1 ? resolveAnyTeam(p1.teamId) : ALL_CLUB_TEAMS.find((t) => t.id !== teamHome.id && isFemaleTeam(t) === isFemaleTeam(teamHome)) ?? DEFAULT_TEAMS[1];
  const womensMatch = isFemaleTeam(teamHome) && isFemaleTeam(teamAway);

  const rules: MatchRulesConfig = {
    setsToWin: 1,
    pointsPerSet: 15,
    decidingSetPoints: 15,
    netHeightMeters: womensMatch ? 2.24 : 2.43,
    enableLibero: true,
    enableRotationFaults: true,
  };

  room.status = 'playing';
  room.eloCommitted = false;
  room.sim = new VolleySim(
    teamHome,
    teamAway,
    rules,
    p1 ? '2P_LOCAL' : '1P_VS_AI',
    AIDifficulty.ADVANCED
  );

  broadcastRoomState(room);

  // Authoritative 30Hz server simulation loop
  room.interval = setInterval(() => {
    if (!room.sim) return;
    const c0 = room.clients.find((c) => c.seat === 0);
    const c1 = room.clients.find((c) => c.seat === 1);

    const inp0 = c0 ? { ...c0.latestInput } : EMPTY_INPUT;
    const inp1 = c1 ? { ...c1.latestInput } : EMPTY_INPUT;

    if (c0) {
      c0.latestInput.passPressed = false;
      c0.latestInput.setPressed = false;
      c0.latestInput.spikePressed = false;
      c0.latestInput.jumpPressed = false;
      c0.latestInput.blockPressed = false;
      c0.latestInput.divePressed = false;
      c0.latestInput.abilityPressed = false;
      c0.latestInput.switchPressed = false;
    }
    if (c1) {
      c1.latestInput.passPressed = false;
      c1.latestInput.setPressed = false;
      c1.latestInput.spikePressed = false;
      c1.latestInput.jumpPressed = false;
      c1.latestInput.blockPressed = false;
      c1.latestInput.divePressed = false;
      c1.latestInput.abilityPressed = false;
      c1.latestInput.switchPressed = false;
    }

    room.sim.step(1 / 30, inp0, inp1);
    const snap = room.sim.getSnapshot();

    room.clients.forEach((c) =>
      sendJson(c.ws, {
        type: 'match:snapshot',
        snapshot: snap,
        homeTeamId: teamHome.id,
        awayTeamId: teamAway.id,
      })
    );

    if (snap.phase === RallyPhase.MATCH_OVER && snap.winnerTeam !== null) {
      if (room.interval) clearInterval(room.interval);
      room.interval = null;
      room.status = 'finished';

      // Idempotent server-authoritative RP upgrade starting from 0 RP
      if (!room.eloCommitted) {
        room.eloCommitted = true;
        room.clients.forEach((c) => {
          const won = c.seat === snap.winnerTeam;
          const club = resolveAnyTeam(c.teamId);
          const existing = rankedLeaderboard.get(c.playerId) ?? {
            playerId: c.playerId,
            displayName: c.displayName,
            country: c.country || club.shortCode,
            role: c.role || 'OH',
            ovr: c.ovr || 71,
            rating: 0,
            wins: 0,
            losses: 0,
            favoriteTeam: club.shortCode,
            personalRoomCode: c.personalRoomCode,
            updatedAtIso: new Date().toISOString(),
          };
          const delta = won
            ? existing.rating < 600
              ? 42
              : existing.rating < 1400
              ? 32
              : 24
            : existing.rating < 200
            ? 8 // Early encouragement climb so 0-RP newcomers always progress
            : -12;
          existing.rating = Math.max(0, existing.rating + delta);
          if (won) existing.wins += 1;
          else existing.losses += 1;
          existing.updatedAtIso = new Date().toISOString();
          rankedLeaderboard.set(c.playerId, existing);
          c.rating = existing.rating;
          c.wins = existing.wins;
          c.losses = existing.losses;
          sendJson(c.ws, {
            type: 'rating:updated',
            rating: existing.rating,
            wins: existing.wins,
            losses: existing.losses,
            delta,
          });
        });
        savePersistedLeaderboard();
        broadcastLeaderboardToAll();
      }

      broadcastRoomState(room);
    }
  }, 33);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'volleyworld-pro',
      uptimeSec: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      connections: connectedClients.size,
      rooms: rooms.size,
    });
  });

  // API: Live Global Ranked Leaderboard (starts from 0, updates live as players join & compete)
  app.get('/api/leaderboard', (_req, res) => {
    res.json(buildSortedLeaderboardPayload());
  });

  // API: Sync / Register Real User Profile & Upgraded RP to Live Leaderboard
  app.post('/api/leaderboard/sync', (req, res) => {
    const body = req.body ?? {};
    const playerId =
      typeof body.playerId === 'string' && body.playerId.trim().length >= 4
        ? body.playerId.trim().slice(0, 40)
        : null;
    if (!playerId) {
      res.status(400).json({ error: 'Valid playerId is required.' });
      return;
    }

    const prev = rankedLeaderboard.get(playerId);
    const syncedRating = Math.max(
      prev?.rating ?? 0,
      Math.max(0, Math.round(Number(body.rating) || 0))
    );
    const syncedWins = Math.max(prev?.wins ?? 0, Math.max(0, Math.round(Number(body.wins) || 0)));
    const syncedLosses = Math.max(
      prev?.losses ?? 0,
      Math.max(0, Math.round(Number(body.losses) || 0))
    );
    const roomCode =
      sanitizeRoomCode(body.personalRoomCode) ??
      prev?.personalRoomCode ??
      generateUniqueSixLetterCode();

    const updated: LeaderboardEntry = {
      playerId,
      displayName: String(body.displayName || prev?.displayName || 'Athlete')
        .trim()
        .slice(0, 24),
      country: String(body.country || prev?.country || 'INT')
        .trim()
        .slice(0, 16),
      role: String(body.role || prev?.role || 'OH')
        .trim()
        .slice(0, 6),
      ovr: Math.max(50, Math.min(99, Math.round(Number(body.ovr) || prev?.ovr || 71))),
      rating: syncedRating,
      wins: syncedWins,
      losses: syncedLosses,
      favoriteTeam: String(body.favoriteTeam || prev?.favoriteTeam || 'TIT')
        .trim()
        .slice(0, 8),
      personalRoomCode: roomCode,
      updatedAtIso: new Date().toISOString(),
    };

    rankedLeaderboard.set(playerId, updated);
    savePersistedLeaderboard();
    broadcastLeaderboardToAll();

    res.json({
      ok: true,
      entry: updated,
      ...buildSortedLeaderboardPayload(),
    });
  });

  // API: Moderation / Fair-Play Report Endpoint
  app.post('/api/report', (req, res) => {
    const { roomCode, reason } = req.body ?? {};
    if (!reason || typeof reason !== 'string') {
      res.status(400).json({ error: 'Report reason is required.' });
      return;
    }
    res.json({
      accepted: true,
      ticketId: `MOD-${Date.now().toString(36).toUpperCase()}`,
      roomCode: roomCode ?? 'N/A',
    });
  });

  // API: Polyglot Multi-Language Architecture Manifest
  app.get('/api/polyglot/modules', (_req, res) => {
    res.json({
      modules: [
        {
          language: 'Python 3.10 (Live Backend Execution)',
          path: '/native_engines/python_analytics/volley_engine.py',
          role: 'RK4 Magnus + Drag Aerodynamics & 600-Trial Monte Carlo Match Win Predictor',
        },
        {
          language: 'C# 12 (Unity 6 LTS Architecture Suite)',
          path: '/unity_project/VolleyWorldPro/Assets/Scripts/',
          role: 'VolleyRulesEngine, VolleyBallPhysicsSolver, VolleyCrossPlatformInput, VolleySideViewCameraController, VolleySpecialAbilitySystem & VolleyTacticalTeamAI',
        },
        {
          language: 'C++20 (Unreal Engine 5.4)',
          path: '/unreal_project/VolleyWorldPro/Source/VolleyWorld/',
          role: 'AVolleyBallActor, AVolleyCharacter, UVolleyAnimInstance & UVolleyProgressionSubsystem',
        },
        {
          language: 'ANSI C11 (120Hz Physics Core)',
          path: '/native_engines/c_physics/volley_physics.c',
          role: 'Deterministic SIMD-Friendly Aerodynamic & FIVB Net/Antenna Collision Solver',
        },
        {
          language: 'Java 17 (Authoritative Matchmaker)',
          path: '/native_engines/java_matchmaker/VolleyMatchmakingEngine.java',
          role: 'Thread-Safe Ranked Elo Matchmaking Queue & Anti-Farming 100-Level XP Validator',
        },
        {
          language: 'GLSL + TypeScript (WebGL2 Real-Time Client)',
          path: '/src/rendering/GLTFCharacterLoader.ts',
          role: 'Dual-Gender 53-Bone Skinned GLB Athletes, Procedural Iris/Hair/Weave Shaders & 60Hz Sim',
        },
      ],
    });
  });

  // API: Live Python 3.10 Trajectory & Monte Carlo Analytics Execution
  app.post('/api/polyglot/analyze', (req, res) => {
    const scriptPath = path.join(__dirname, 'native_engines', 'python_analytics', 'volley_engine.py');
    const payload = JSON.stringify({
      homeOvr: Number(req.body?.homeOvr) || 94,
      awayOvr: Number(req.body?.awayOvr) || 93,
      serveSpeedKmh: Number(req.body?.serveSpeedKmh) || 108,
      launchAngleDeg: Number(req.body?.launchAngleDeg) || 6.8,
      topspinRadSec: Number(req.body?.topspinRadSec) || 32,
    });

    const child = execFile('python3', [scriptPath], { timeout: 4000 }, (err, stdout, stderr) => {
      if (err) {
        res.status(500).json({ error: stderr || err.message });
        return;
      }
      try {
        res.json(JSON.parse(stdout));
      } catch {
        res.status(500).json({ error: 'Invalid JSON output from Python engine.' });
      }
    });

    child.stdin?.write(payload);
    child.stdin?.end();
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const sessionConnId = `conn_${Math.random().toString(36).slice(2, 10)}`;
    const client: MultiplayerClient = {
      id: sessionConnId,
      playerId: sessionConnId,
      displayName: 'Athlete',
      country: 'INT',
      role: 'OH',
      ovr: 71,
      rating: 0,
      wins: 0,
      losses: 0,
      personalRoomCode: generateUniqueSixLetterCode(),
      ws,
      roomCode: null,
      seat: 0,
      ready: false,
      teamId: 'tokyo_raijin',
      latestInput: { ...EMPTY_INPUT },
    };

    connectedClients.add(client);
    sendJson(ws, {
      type: 'welcome',
      clientId: client.id,
      personalRoomCode: client.personalRoomCode,
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));

        if (msg.type === 'profile:set') {
          if (typeof msg.playerId === 'string' && msg.playerId.trim().length >= 4) {
            client.playerId = msg.playerId.trim().slice(0, 40);
          }
          if (typeof msg.displayName === 'string') {
            client.displayName = msg.displayName.trim().slice(0, 24) || 'Athlete';
          }
          if (typeof msg.teamId === 'string') client.teamId = msg.teamId;
          if (typeof msg.country === 'string') client.country = msg.country.slice(0, 16);
          if (typeof msg.role === 'string') client.role = msg.role.slice(0, 6);
          if (Number.isFinite(Number(msg.ovr))) {
            client.ovr = Math.max(50, Math.min(99, Math.round(Number(msg.ovr))));
          }
          if (Number.isFinite(Number(msg.rating))) {
            client.rating = Math.max(0, Math.round(Number(msg.rating)));
          }
          if (Number.isFinite(Number(msg.wins))) {
            client.wins = Math.max(0, Math.round(Number(msg.wins)));
          }
          if (Number.isFinite(Number(msg.losses))) {
            client.losses = Math.max(0, Math.round(Number(msg.losses)));
          }

          // Automatically provision / attach the user's own 6-Letter Private Room Lobby
          const assignedCode = ensurePersonalRoomLobby(client, msg.personalRoomCode);

          const club = resolveAnyTeam(client.teamId);
          const existing = rankedLeaderboard.get(client.playerId);
          const entry: LeaderboardEntry = {
            playerId: client.playerId,
            displayName: client.displayName,
            country: client.country || club.shortCode,
            role: client.role || 'OH',
            ovr: client.ovr || 71,
            rating: Math.max(existing?.rating ?? 0, client.rating),
            wins: Math.max(existing?.wins ?? 0, client.wins),
            losses: Math.max(existing?.losses ?? 0, client.losses),
            favoriteTeam: club.shortCode,
            personalRoomCode: assignedCode,
            updatedAtIso: new Date().toISOString(),
          };
          rankedLeaderboard.set(client.playerId, entry);
          savePersistedLeaderboard();
          broadcastLeaderboardToAll();
        }

        if (msg.type === 'room:create' || msg.type === 'room:regenerate_personal') {
          const freshCode = generateUniqueSixLetterCode();
          ensurePersonalRoomLobby(client, freshCode);
          const existing = rankedLeaderboard.get(client.playerId);
          if (existing) {
            existing.personalRoomCode = freshCode;
            existing.updatedAtIso = new Date().toISOString();
            rankedLeaderboard.set(client.playerId, existing);
            savePersistedLeaderboard();
          }
          broadcastLeaderboardToAll();
        }

        if (msg.type === 'room:return_personal') {
          ensurePersonalRoomLobby(client, client.personalRoomCode);
          broadcastLeaderboardToAll();
        }

        if (msg.type === 'room:join' && typeof msg.code === 'string') {
          const code = msg.code.toUpperCase().trim();
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'error', message: `Private Room ${code} not found or offline.` });
            return;
          }
          if (!room.clients.some((c) => c.id === client.id)) {
            if (room.clients.length >= 2) {
              sendJson(ws, { type: 'error', message: `Private Room ${code} is full (2/2 athletes).` });
              return;
            }
            leaveCurrentRoom(client);
            const takenSeats = new Set(room.clients.map((c) => c.seat));
            client.roomCode = code;
            client.seat = !takenSeats.has(0) ? 0 : 1;
            client.ready = false;
            room.clients.push(client);
          }
          broadcastRoomState(room);
          broadcastLeaderboardToAll();
          if (room.status === 'playing' && room.sim) {
            sendJson(ws, { type: 'match:snapshot', snapshot: room.sim.getSnapshot() });
          }
        }

        if (msg.type === 'matchmaking:join') {
          if (!matchmakingQueue.some((q) => q.id === client.id)) {
            matchmakingQueue.push(client);
          }
          if (matchmakingQueue.length >= 2) {
            const p0 = matchmakingQueue.shift()!;
            const p1 = matchmakingQueue.shift()!;
            leaveCurrentRoom(p0);
            leaveCurrentRoom(p1);
            const code = generateUniqueSixLetterCode();
            p0.roomCode = code;
            p0.seat = 0;
            p0.ready = true;
            p1.roomCode = code;
            p1.seat = 1;
            p1.ready = true;
            const room: GameRoom = {
              code,
              ownerPlayerId: p0.playerId,
              clients: [p0, p1],
              status: 'lobby',
              sim: null,
              interval: null,
              eloCommitted: false,
            };
            rooms.set(code, room);
            startAuthoritativeRoomMatch(room);
            broadcastLeaderboardToAll();
          } else {
            sendJson(ws, { type: 'matchmaking:queued' });
          }
        }

        if (msg.type === 'room:start_vs_bot' && client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (room && (room.status === 'lobby' || room.status === 'finished')) {
            startAuthoritativeRoomMatch(room);
            broadcastLeaderboardToAll();
          }
        }

        if (msg.type === 'room:ready' && client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (!room) return;
          if (typeof msg.teamId === 'string') client.teamId = msg.teamId;
          client.ready = Boolean(msg.ready);
          broadcastRoomState(room);

          if (
            room.clients.length === 2 &&
            room.clients.every((c) => c.ready) &&
            (room.status === 'lobby' || room.status === 'finished')
          ) {
            startAuthoritativeRoomMatch(room);
            broadcastLeaderboardToAll();
          }
        }

        if (msg.type === 'match:input' && msg.input) {
          const inp = msg.input as Partial<PlayerInputState>;
          const clampAxis = (v: unknown) =>
            Math.max(-1, Math.min(1, Number.isFinite(Number(v)) ? Number(v) : 0));
          client.latestInput = {
            moveX: clampAxis(inp.moveX),
            moveZ: clampAxis(inp.moveZ),
            passPressed: Boolean(inp.passPressed) || client.latestInput.passPressed,
            setPressed: Boolean(inp.setPressed) || client.latestInput.setPressed,
            spikePressed: Boolean(inp.spikePressed) || client.latestInput.spikePressed,
            jumpPressed: Boolean(inp.jumpPressed) || client.latestInput.jumpPressed,
            blockPressed: Boolean(inp.blockPressed) || Boolean(client.latestInput.blockPressed),
            divePressed: Boolean(inp.divePressed) || Boolean(client.latestInput.divePressed),
            abilityPressed: Boolean(inp.abilityPressed) || Boolean(client.latestInput.abilityPressed),
            sprintPressed: Boolean(inp.sprintPressed),
            switchPressed: Boolean(inp.switchPressed) || client.latestInput.switchPressed,
          };
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      connectedClients.delete(client);
      const qIdx = matchmakingQueue.findIndex((q) => q.id === client.id);
      if (qIdx >= 0) matchmakingQueue.splice(qIdx, 1);
      leaveCurrentRoom(client);
      broadcastLeaderboardToAll();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`VOLLEYWORLD PRO Server & WebSocket Arena listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
