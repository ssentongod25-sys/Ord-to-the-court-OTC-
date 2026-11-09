import React, { useEffect, useRef, useState } from 'react';
import { ALL_NATIONAL_TEAMS, getRankedDivisionFromElo } from '../engine/ProgressionSystem';
import { generatePersonalRoomCode, generateUniquePlayerId } from '../engine/SaveManager';
import { ALL_CLUB_TEAMS, computeOverallRating, DEFAULT_TEAMS } from '../engine/TeamsData';
import {
  AthleteGender,
  MatchSnapshot,
  PlayerInputState,
  SaveFileSchema,
  TeamSpec,
} from '../engine/Types';
import { DivisionCrestSvg, MaterialIcon, TeamCrestSvg } from './VisualAssets';

interface LeaderboardRow {
  playerId: string;
  displayName: string;
  country?: string;
  role?: string;
  ovr?: number;
  rating: number;
  wins: number;
  losses: number;
  favoriteTeam: string;
  personalRoomCode?: string;
  online?: boolean;
}

interface RoomPlayer {
  id: string;
  playerId?: string;
  displayName: string;
  seat: 0 | 1;
  ready: boolean;
  teamId: string;
  rating?: number;
}

interface OpenLobbySummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
}

interface MultiplayerHubProps {
  playerName: string;
  onlineElo: number;
  onlineWins: number;
  onlineLosses: number;
  save?: SaveFileSchema;
  onUpdateSave?: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onStartLocal2P: (home: TeamSpec, away: TeamSpec) => void;
  onEnterAuthoritativeOnlineMatch: (
    home: TeamSpec,
    away: TeamSpec,
    initialSnapshot: MatchSnapshot,
    sendInputFn: (inp: PlayerInputState) => void,
    subscribeSnapshots: (cb: (snap: MatchSnapshot) => void) => void
  ) => void;
}

const ALL_DIVISIONS = [
  'Bronze',
  'Silver',
  'Gold',
  'Platinum',
  'Diamond',
  'Master',
  'Grandmaster',
  'World Champion',
];

export const MultiplayerHub: React.FC<MultiplayerHubProps> = ({
  playerName,
  onlineElo,
  onlineWins,
  onlineLosses,
  save,
  onUpdateSave,
  onStartLocal2P,
  onEnterAuthoritativeOnlineMatch,
}) => {
  const [divisionFilter, setDivisionFilter] = useState<AthleteGender>('MALE');
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [openLobbies, setOpenLobbies] = useState<OpenLobbySummary[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [wsConnected, setWsConnected] = useState(false);

  const persistentPlayerId = useRef<string>(
    save?.account.playerId ?? generateUniquePlayerId()
  ).current;
  const [myPersonalCode, setMyPersonalCode] = useState<string>(
    () => save?.account.personalRoomCode ?? generatePersonalRoomCode()
  );
  const [roomCode, setRoomCode] = useState<string | null>(myPersonalCode);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [roomPlayers, setRoomPlayers] = useState<RoomPlayer[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState(DEFAULT_TEAMS[0].id);
  const [isReady, setIsReady] = useState(false);
  const [queued, setQueued] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportTicket, setReportTicket] = useState<string | null>(null);

  const [localHomeId, setLocalHomeId] = useState(DEFAULT_TEAMS[0].id);
  const [localAwayId, setLocalAwayId] = useState(DEFAULT_TEAMS[1].id);

  const wsRef = useRef<WebSocket | null>(null);
  const snapshotListenerRef = useRef<((snap: MatchSnapshot) => void) | null>(null);
  const launchedRef = useRef(false);

  const allAvailableTeams = [...ALL_CLUB_TEAMS, ...ALL_NATIONAL_TEAMS, ...(save?.customTeams ?? [])];
  const filteredTeams = allAvailableTeams.filter((t) =>
    divisionFilter === 'FEMALE' ? t.division === 'FEMALE' : t.division !== 'FEMALE'
  );

  const userOvr = save
    ? computeOverallRating(save.career.athlete.attributes, save.career.athlete.role)
    : 71;
  const userRole = save?.career.athlete.role ?? 'OH';

  useEffect(() => {
    fetch('/api/leaderboard')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.entries)) setLeaderboard(data.entries);
        if (Array.isArray(data.openLobbies)) setOpenLobbies(data.openLobbies);
        if (typeof data.onlinePlayersCount === 'number') setOnlineCount(data.onlinePlayersCount);
      })
      .catch(() => {});

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(
        JSON.stringify({
          type: 'profile:set',
          playerId: persistentPlayerId,
          personalRoomCode: myPersonalCode,
          displayName: playerName,
          teamId: selectedTeamId,
          role: userRole,
          ovr: userOvr,
          rating: onlineElo,
          wins: onlineWins,
          losses: onlineLosses,
        })
      );
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'profile:confirmed' && typeof msg.personalRoomCode === 'string') {
          setMyPersonalCode(msg.personalRoomCode);
          if (onUpdateSave) {
            onUpdateSave((prev) => ({
              ...prev,
              account: {
                ...prev.account,
                playerId: persistentPlayerId,
                personalRoomCode: msg.personalRoomCode,
              },
            }));
          }
        } else if (msg.type === 'leaderboard:update') {
          if (Array.isArray(msg.entries)) setLeaderboard(msg.entries);
          if (Array.isArray(msg.openLobbies)) setOpenLobbies(msg.openLobbies);
          if (typeof msg.onlinePlayersCount === 'number') setOnlineCount(msg.onlinePlayersCount);
        } else if (msg.type === 'rating:updated' && typeof msg.rating === 'number') {
          if (onUpdateSave) {
            onUpdateSave((prev) => ({
              ...prev,
              account: {
                ...prev.account,
                onlineElo: msg.rating,
                onlineWins: typeof msg.wins === 'number' ? msg.wins : prev.account.onlineWins,
                onlineLosses:
                  typeof msg.losses === 'number' ? msg.losses : prev.account.onlineLosses,
              },
              rankedLadder: {
                ...(prev.rankedLadder ?? {
                  rating: 0,
                  wins: 0,
                  losses: 0,
                  streak: 0,
                  highestRating: 0,
                }),
                rating: msg.rating,
                wins: typeof msg.wins === 'number' ? msg.wins : prev.rankedLadder?.wins ?? 0,
                losses:
                  typeof msg.losses === 'number' ? msg.losses : prev.rankedLadder?.losses ?? 0,
                highestRating: Math.max(prev.rankedLadder?.highestRating ?? 0, msg.rating),
              },
            }));
          }
        } else if (msg.type === 'room:state') {
          setRoomCode(msg.code);
          setRoomPlayers(msg.players || []);
          setQueued(false);
        } else if (msg.type === 'matchmaking:queued') {
          setQueued(true);
          setStatusMessage(
            'Searching Live Ranked Queue — or share your 6-Letter Private Room Code below so a friend can join immediately!'
          );
        } else if (msg.type === 'error') {
          setStatusMessage(msg.message);
        } else if (msg.type === 'match:snapshot' && msg.snapshot) {
          if (snapshotListenerRef.current) {
            snapshotListenerRef.current(msg.snapshot);
          }
          if (!launchedRef.current) {
            launchedRef.current = true;
            const home =
              allAvailableTeams.find((t) => t.id === msg.homeTeamId) ?? DEFAULT_TEAMS[0];
            const away =
              allAvailableTeams.find((t) => t.id === msg.awayTeamId) ?? DEFAULT_TEAMS[1];
            onEnterAuthoritativeOnlineMatch(
              home,
              away,
              msg.snapshot,
              (inp: PlayerInputState) => {
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ type: 'match:input', input: inp }));
                }
              },
              (cb) => {
                snapshotListenerRef.current = cb;
              }
            );
          }
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => setWsConnected(false);
    return () => ws.close();
  }, [playerName]);

  const sendWs = (payload: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const handleCopyMyCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(myPersonalCode).catch(() => {});
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const rankInfo = getRankedDivisionFromElo(onlineElo);
  const divSpan = rankInfo.nextThresholdElo
    ? Math.max(1, rankInfo.nextThresholdElo - rankInfo.minElo)
    : 100;
  const divPct = rankInfo.nextThresholdElo
    ? Math.min(100, Math.round(((onlineElo - rankInfo.minElo) / divSpan) * 100))
    : 100;

  return (
    <div className="max-w-6xl mx-auto py-6 px-6 space-y-6">
      {/* RANKED DIVISION CREST SHOWCASE */}
      <div className="bg-[#0B1528] border border-sky-500/20 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <DivisionCrestSvg division={rankInfo.division} active size={76} />
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono-tabular">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    wsConnected ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span>
                  Live Season 1 · {wsConnected ? `30Hz Server Ready · ${onlineCount} Online` : 'Connecting'}
                </span>
              </div>
              <h2 className="text-3xl font-display font-bold text-white mt-0.5">
                {rankInfo.fullLabel}
              </h2>
              <div className="text-xs text-sky-300 font-mono-tabular mt-0.5">
                {onlineElo} {rankInfo.nextThresholdElo ? `/ ${rankInfo.nextThresholdElo} RP` : 'RP'} ·{' '}
                {onlineWins}W–{onlineLosses}L (Starts at 0 RP)
              </div>
              <div className="w-52 h-2 bg-slate-800 rounded-xs overflow-hidden mt-2">
                <div className="h-full bg-sky-400 transition-all" style={{ width: `${divPct}%` }} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center p-0.5 bg-[#060C18] border border-white/15 rounded-md">
              {(['MALE', 'FEMALE'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setDivisionFilter(g);
                    const nextTeams = allAvailableTeams.filter((t) =>
                      g === 'FEMALE' ? t.division === 'FEMALE' : t.division !== 'FEMALE'
                    );
                    if (nextTeams[0]) {
                      setSelectedTeamId(nextTeams[0].id);
                      sendWs({
                        type: 'profile:set',
                        playerId: persistentPlayerId,
                        personalRoomCode: myPersonalCode,
                        displayName: playerName,
                        teamId: nextTeams[0].id,
                        role: userRole,
                        ovr: userOvr,
                        rating: onlineElo,
                        wins: onlineWins,
                        losses: onlineLosses,
                      });
                    }
                  }}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded transition-colors ${
                    divisionFilter === g ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {g === 'MALE' ? "Men's" : "Women's"}
                </button>
              ))}
            </div>

            <select
              value={selectedTeamId}
              onChange={(e) => {
                setSelectedTeamId(e.target.value);
                sendWs({
                  type: 'profile:set',
                  playerId: persistentPlayerId,
                  personalRoomCode: myPersonalCode,
                  displayName: playerName,
                  teamId: e.target.value,
                  role: userRole,
                  ovr: userOvr,
                  rating: onlineElo,
                  wins: onlineWins,
                  losses: onlineLosses,
                });
              }}
              className="px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
            >
              {filteredTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.shortCode})
                </option>
              ))}
            </select>

            <button
              onClick={() => sendWs({ type: 'matchmaking:join' })}
              className="px-5 py-2.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 whitespace-nowrap"
            >
              {queued ? 'Searching...' : 'Find Ranked Match'}
            </button>
          </div>
        </div>

        {/* 8-Division Emblem Progression Strip */}
        <div className="pt-4 border-t border-white/10 grid grid-cols-4 sm:grid-cols-8 gap-3">
          {ALL_DIVISIONS.map((divName) => {
            const isCurrent = rankInfo.division === divName;
            return (
              <div key={divName} className="flex flex-col items-center gap-1.5 text-center">
                <DivisionCrestSvg division={divName} active={isCurrent} size={44} />
                <span
                  className={`text-[11px] whitespace-nowrap truncate max-w-full ${
                    isCurrent ? 'text-sky-300 font-semibold' : 'text-slate-400'
                  }`}
                >
                  {divName}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 bg-[#0B1528] border border-amber-500/40 rounded-md text-xs text-amber-300 flex items-center justify-between gap-2">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-white text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Private Room Lobby (Every User Has Their Own 6-Letter Room Code) + Shared-Screen 2P */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#0B1528] border border-sky-500/25 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xl font-display font-bold text-white">Private Room Lobby</h3>
                <p className="text-[11px] text-slate-400">
                  Every athlete automatically owns a dedicated 6-Letter Room Code
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-mono-tabular text-emerald-300">
                {roomCode === myPersonalCode ? 'Hosting Your Room' : `In Room ${roomCode ?? '---'}`}
              </span>
            </div>

            {/* Dedicated Personal 6-Letter Room Code Card */}
            <div className="p-3.5 rounded-lg bg-[#060C18] border border-amber-400/35 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Your Personal 6-Letter Room Code
                </div>
                <div className="text-2xl font-mono-tabular font-bold tracking-[0.22em] text-amber-300 mt-0.5">
                  {myPersonalCode}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyMyCode}
                  className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1 transition-colors"
                >
                  <MaterialIcon name={copiedCode ? 'check' : 'content_copy'} className="text-[15px]" />
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => sendWs({ type: 'room:regenerate_personal' })}
                  className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
                  title="Generate a fresh 6-Letter Room Code"
                >
                  New Code
                </button>
                {roomCode && roomCode !== myPersonalCode && (
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'room:return_personal' })}
                    className="px-2.5 py-1.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-semibold"
                  >
                    My Room
                  </button>
                )}
              </div>
            </div>

            {/* Join Another User's 6-Letter Room Code */}
            <div className="space-y-1.5">
              <label className="block text-[11px] text-slate-400">
                Join Another Player&apos;s Private Room (6-Letter Room Code)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-Letter Room Code"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  className="flex-1 px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white font-mono-tabular uppercase tracking-widest"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (joinCodeInput.trim().length === 6) {
                      sendWs({ type: 'room:join', code: joinCodeInput.trim() });
                    } else {
                      setStatusMessage('Enter a 6-Letter Room Code to join.');
                    }
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 whitespace-nowrap"
                >
                  Join Room
                </button>
              </div>
            </div>

            {/* Active Room Athletes & Ready Controls */}
            {roomCode && (
              <div className="pt-3 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    Active Lobby:{' '}
                    <strong className="font-mono-tabular text-amber-400 tracking-wider">
                      {roomCode}
                    </strong>
                  </span>
                  <span className="font-mono-tabular text-slate-400">
                    {roomPlayers.length}/2 Athletes
                  </span>
                </div>
                {roomPlayers.map((rp) => (
                  <div
                    key={rp.id}
                    className="flex items-center justify-between p-2.5 bg-[#060C18] border border-white/10 rounded text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-white font-medium">{rp.displayName}</span>
                      {typeof rp.rating === 'number' && (
                        <span className="text-[11px] font-mono-tabular text-amber-300">
                          {rp.rating} RP
                        </span>
                      )}
                    </div>
                    <span className={rp.ready ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                      {rp.ready ? 'Ready' : 'Waiting'}
                    </span>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isReady;
                      setIsReady(next);
                      sendWs({ type: 'room:ready', ready: next, teamId: selectedTeamId });
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-amber-500 text-slate-950 rounded-md hover:bg-amber-400"
                  >
                    {isReady ? 'Unready' : 'Ready Up'}
                  </button>
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'room:start_vs_bot' })}
                    className="px-4 py-2 text-xs font-medium bg-[#060C18] text-sky-300 border border-sky-400/30 rounded-md hover:border-sky-400"
                  >
                    Launch Server Match Now (+RP)
                  </button>
                </div>
              </div>
            )}

            {/* Live Open Lobbies Quick-Join */}
            {openLobbies.filter((l) => l.code !== roomCode && l.playerCount < l.maxPlayers).length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-semibold text-slate-300">
                  Live Player Rooms Available to Join
                </div>
                <div className="space-y-1.5">
                  {openLobbies
                    .filter((l) => l.code !== roomCode && l.playerCount < l.maxPlayers)
                    .slice(0, 4)
                    .map((lobby) => (
                      <div
                        key={lobby.code}
                        className="flex items-center justify-between p-2 bg-[#060C18] border border-white/10 rounded text-xs"
                      >
                        <div>
                          <span className="font-medium text-white">{lobby.hostName}</span>
                          <span className="ml-2 font-mono-tabular text-amber-300">{lobby.code}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'room:join', code: lobby.code })}
                          className="px-2.5 py-1 rounded bg-sky-500 text-slate-950 font-semibold text-[11px]"
                        >
                          Join ({lobby.playerCount}/{lobby.maxPlayers})
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#0B1528] border border-sky-500/20 rounded-xl p-5 space-y-4">
            <h3 className="text-xl font-display font-bold text-white">Local 2-Player Shared Screen</h3>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={localHomeId}
                onChange={(e) => setLocalHomeId(e.target.value)}
                className="px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
              >
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    P1: {t.name}
                  </option>
                ))}
              </select>
              <select
                value={localAwayId}
                onChange={(e) => setLocalAwayId(e.target.value)}
                className="px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
              >
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    P2: {t.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => {
                const h = allAvailableTeams.find((t) => t.id === localHomeId) ?? filteredTeams[0] ?? DEFAULT_TEAMS[0];
                const a = allAvailableTeams.find((t) => t.id === localAwayId) ?? filteredTeams[1] ?? DEFAULT_TEAMS[1];
                onStartLocal2P(h, a);
              }}
              className="w-full py-2 text-xs font-semibold bg-amber-500 text-slate-950 rounded-md hover:bg-amber-400"
            >
              Start 2-Player Match
            </button>
          </div>
        </div>

        {/* Live Global Leaderboard (Starts from 0 RP) + Fair Play */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#0B1528] border border-sky-500/20 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-xl font-display font-bold text-white">Live Global Leaderboard</h3>
                <p className="text-[11px] text-slate-400">
                  Real players only · Starts from 0 RP and upgrades live with every match
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono-tabular text-emerald-300">
                LIVE
              </span>
            </div>

            {leaderboard.length === 0 ? (
              <div className="p-6 text-center bg-[#060C18] border border-white/10 rounded-lg space-y-1.5">
                <div className="text-sm font-semibold text-white">
                  Global Ladder Initialized at 0 RP
                </div>
                <p className="text-xs text-slate-400">
                  Connecting your athlete profile to the live ladder... Play matches to climb from 0 RP!
                </p>
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-2">#</th>
                    <th className="py-2">Competitor</th>
                    <th className="py-2">Room</th>
                    <th className="py-2">Division</th>
                    <th className="py-2 text-right">W–L</th>
                    <th className="py-2 text-right">RP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono-tabular">
                  {leaderboard.map((row, idx) => {
                    const isSelf = row.playerId === persistentPlayerId;
                    const d = getRankedDivisionFromElo(row.rating);
                    const club =
                      allAvailableTeams.find((t) => t.shortCode === row.favoriteTeam) ??
                      DEFAULT_TEAMS[0];
                    return (
                      <tr
                        key={row.playerId}
                        className={isSelf ? 'bg-sky-500/15 text-white' : 'text-slate-200'}
                      >
                        <td className="py-2.5 text-amber-300 font-bold">#{idx + 1}</td>
                        <td className="py-2.5 font-sans font-medium text-white flex items-center gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              row.online ? 'bg-emerald-400' : 'bg-slate-600'
                            }`}
                          />
                          <TeamCrestSvg
                            shortCode={club.shortCode}
                            primary={club.homeKit.primary}
                            secondary={club.homeKit.secondary}
                            size={18}
                          />
                          <span>
                            {row.displayName}
                            {isSelf ? ' (You)' : ''}
                          </span>
                        </td>
                        <td className="py-2.5 text-amber-300">
                          {row.personalRoomCode ? (
                            isSelf ? (
                              <span>{row.personalRoomCode}</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  sendWs({ type: 'room:join', code: row.personalRoomCode })
                                }
                                className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-300 hover:bg-amber-500 hover:text-slate-950 transition-colors"
                                title={`Join ${row.displayName}'s Room`}
                              >
                                {row.personalRoomCode}
                              </button>
                            )
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2.5 font-sans text-sky-300">{d.fullLabel}</td>
                        <td className="py-2.5 text-right">
                          {row.wins}–{row.losses}
                        </td>
                        <td className="py-2.5 text-right font-bold text-amber-400">{row.rating}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-[#0B1528] border border-sky-500/20 rounded-xl p-4 flex items-center gap-2">
            <input
              type="text"
              placeholder="Fair-play moderation report..."
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="flex-1 px-3 py-1.5 bg-[#060C18] border border-white/15 rounded text-xs text-white"
            />
            <button
              onClick={() => {
                if (!reportReason.trim()) return;
                fetch('/api/report', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ roomCode, reason: reportReason }),
                })
                  .then((r) => r.json())
                  .then((res) => {
                    if (res.ticketId) {
                      setReportTicket(`Logged #${res.ticketId}`);
                      setReportReason('');
                    }
                  })
                  .catch(() => {});
              }}
              className="px-3 py-1.5 text-xs font-medium bg-slate-800 text-white rounded hover:bg-slate-700 whitespace-nowrap"
            >
              {reportTicket || 'Report'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
