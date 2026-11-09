import { ATTACK_LINE_DIST } from './BallPhysics';
import { NATIONAL_TEAMS } from './ProgressionSystem';
import { resolveMatchReplaysForStudio } from './ReplayArchive';
import { DEFAULT_TEAMS } from './TeamsData';
import {
  ArenaId,
  AthleteSpec,
  CourtActivityAction,
  CourtActivityEvent,
  CourtFormat,
  MatchHistoryPlayerSummary,
  MatchHistoryRecord,
  MatchHistoryRosterPlayerLine,
  PlayerRole,
  SaveFileSchema,
  TeamSpec,
} from './Types';

export interface DisplayMatchHistoryItem extends MatchHistoryRecord {
  isSampleArchive?: boolean;
}

export interface MatchCourtPlayerOption {
  playerId: string;
  playerName: string;
  jerseyNumber: number;
  role: PlayerRole;
  isPrimaryUser: boolean;
  isMatchMvp: boolean;
  points: number;
  totalTouches: number;
  hits: number;
  spikes: number;
  digs: number;
}

export interface ZoneActivitySummary {
  zone: 1 | 2 | 3 | 4 | 5 | 6;
  code: string;
  name: string;
  total: number;
  pct: number;
  hits: number;
  spikes: number;
  digs: number;
}

export interface CourtActivitySummary {
  total: number;
  hits: number;
  spikes: number;
  digs: number;
  pointsWon: number;
  errors: number;
  avgSpeedKmh: number;
  peakSpeedKmh: number;
  pointConversionPct: number;
  hotspotZone: ZoneActivitySummary;
  zones: ZoneActivitySummary[];
}

export const FIVB_ZONE_META: Record<
  1 | 2 | 3 | 4 | 5 | 6,
  { code: string; name: string; row: 'FRONT' | 'BACK' }
> = {
  1: { code: 'Z1', name: 'Back-Right · Serve & Line Defense', row: 'BACK' },
  2: { code: 'Z2', name: 'Front-Right · Opposite & Setter Pocket', row: 'FRONT' },
  3: { code: 'Z3', name: 'Front-Center · Quick Middle & Target', row: 'FRONT' },
  4: { code: 'Z4', name: 'Front-Left · Outside Pin Attack', row: 'FRONT' },
  5: { code: 'Z5', name: 'Back-Left · Cross-Court Seam Dig', row: 'BACK' },
  6: { code: 'Z6', name: 'Back-Center · Deep Perimeter & Pipe', row: 'BACK' },
};

/**
 * Maps an on-court (x, z) meter coordinate to official FIVB Zones 1..6.
 * Team 0 defends X in [-9, 0] facing +X (rightSignZ = +1).
 * Team 1 defends X in [0, +9] facing -X (rightSignZ = -1).
 */
export function computeCourtZoneFromPoint(
  x: number,
  z: number,
  teamIndex: 0 | 1 = 0,
  courtFormat: CourtFormat = 'INDOOR_6V6'
): 1 | 2 | 3 | 4 | 5 | 6 {
  const rightSignZ = teamIndex === 0 ? 1 : -1;
  const relZ = z * rightSignZ;
  const distFromNet = Math.abs(x);

  if (courtFormat === 'BEACH_2V2') {
    return relZ >= 0 ? 1 : 2;
  }

  const isFrontRow = distFromNet < ATTACK_LINE_DIST + 0.15;
  if (isFrontRow) {
    if (relZ > 1.45) return 2;
    if (relZ < -1.45) return 4;
    return 3;
  }

  if (relZ > 1.45) return 1;
  if (relZ < -1.45) return 5;
  return 6;
}

function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h || 0x9e3779b9;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function findTeamByCodeOrId(codeOrId: string, fallbackIdx = 0): TeamSpec {
  const norm = codeOrId.trim().toUpperCase();
  return (
    DEFAULT_TEAMS.find((t) => t.id === codeOrId || t.shortCode.toUpperCase() === norm) ??
    NATIONAL_TEAMS.find((t) => t.id === codeOrId || t.shortCode.toUpperCase() === norm) ??
    DEFAULT_TEAMS[fallbackIdx % DEFAULT_TEAMS.length]
  );
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function buildSetScoresFromMatch(
  setsScore: [number, number],
  courtFormat: CourtFormat,
  rng: () => number
): Array<[number, number]> {
  const [homeSets, awaySets] = setsScore;
  const totalSets = Math.max(1, homeSets + awaySets);
  const targetPts = courtFormat === 'BEACH_2V2' ? 21 : 25;
  const winners: Array<0 | 1> = [];
  const finalWinner: 0 | 1 = homeSets >= awaySets ? 0 : 1;

  let hLeft = finalWinner === 0 ? Math.max(0, homeSets - 1) : homeSets;
  let aLeft = finalWinner === 1 ? Math.max(0, awaySets - 1) : awaySets;

  while (hLeft > 0 || aLeft > 0) {
    if (hLeft > 0 && (aLeft === 0 || rng() < 0.52)) {
      winners.push(0);
      hLeft -= 1;
    } else if (aLeft > 0) {
      winners.push(1);
      aLeft -= 1;
    }
  }
  winners.push(finalWinner);

  return winners.slice(0, totalSets).map((winSide, idx) => {
    const isDecider = totalSets >= 3 && idx === totalSets - 1 && homeSets === awaySets;
    const baseWin = isDecider ? 15 : targetPts;
    const deuce = rng() < 0.22;
    const wPts = deuce ? baseWin + 2 : baseWin;
    const lPts = deuce ? baseWin : baseWin - (2 + Math.floor(rng() * 6));
    return winSide === 0 ? [wPts, lPts] : [lPts, wPts];
  });
}

function generateRoleSpatialContact(
  athlete: AthleteSpec,
  action: CourtActivityAction,
  courtFormat: CourtFormat,
  rng: () => number,
  userWon: boolean,
  setNumber: number,
  seqIdx: number
): CourtActivityEvent {
  const halfLen = courtFormat === 'BEACH_2V2' ? 8.0 : 9.0;
  const halfWid = courtFormat === 'BEACH_2V2' ? 4.0 : 4.5;
  const gauss = () => (rng() + rng() + rng()) / 1.5 - 1;

  let x = -4.2;
  let z = 0;
  let targetX: number | undefined;
  let targetZ: number | undefined;
  let detailLabel = 'Forearm Pass';
  let speedKmh = 62;
  let outcome: 'POINT' | 'IN_PLAY' | 'ERROR' = 'IN_PLAY';

  if (action === 'SPIKE') {
    const pow = athlete.attributes.spikingPower / 100;
    const roll = rng();

    if (athlete.role === PlayerRole.OUTSIDE_HITTER) {
      if (roll < 0.68) {
        x = -1.55 + gauss() * 0.68;
        z = -2.95 + gauss() * 0.88;
        detailLabel = rng() < 0.58 ? 'Pin Cross Spike' : 'Line Power Spike';
      } else {
        x = -3.15 + gauss() * 0.45;
        z = -0.25 + gauss() * 0.95;
        detailLabel = 'Back-Row Pipe Spike';
      }
    } else if (athlete.role === PlayerRole.OPPOSITE) {
      if (roll < 0.66) {
        x = -1.5 + gauss() * 0.65;
        z = 2.95 + gauss() * 0.85;
        detailLabel = rng() < 0.55 ? 'Opposite Seam Spike' : 'Right-Pin Line Spike';
      } else {
        x = -3.25 + gauss() * 0.48;
        z = 2.35 + gauss() * 0.78;
        detailLabel = 'Zone 1 D-Ball Spike';
      }
    } else if (athlete.role === PlayerRole.MIDDLE_BLOCKER) {
      if (roll < 0.72) {
        x = -1.08 + gauss() * 0.42;
        z = 0.05 + gauss() * 0.95;
        detailLabel = 'Quick 51 Tempo Spike';
      } else {
        x = -1.25 + gauss() * 0.45;
        z = 2.05 + gauss() * 0.75;
        detailLabel = 'Slide Pin Spike';
      }
    } else if (athlete.role === PlayerRole.SETTER) {
      x = -1.12 + gauss() * 0.42;
      z = 1.45 + gauss() * 0.85;
      detailLabel = 'Setter 2nd-Ball Attack';
    } else {
      x = -2.65 + gauss() * 0.75;
      z = gauss() * 2.6;
      detailLabel = 'Transition Drive Attack';
    }

    x = clamp(x, -halfLen + 0.6, -0.42);
    z = clamp(z, -halfWid + 0.35, halfWid - 0.35);
    targetX = clamp(3.4 + rng() * (halfLen - 3.9), 1.8, halfLen - 0.35);
    targetZ = clamp(-z * 0.58 + gauss() * 2.15, -halfWid + 0.35, halfWid - 0.35);
    speedKmh = Math.round(82 + pow * 31 + rng() * 9);

    const outRoll = rng();
    const killThreshold = userWon ? 0.48 : 0.38;
    outcome = outRoll < killThreshold ? 'POINT' : outRoll > 0.9 ? 'ERROR' : 'IN_PLAY';
  } else if (action === 'DIG') {
    const digAttr = athlete.attributes.digging / 100;
    const pocketRoll = rng();

    if (pocketRoll < 0.38) {
      x = -6.15 + gauss() * 1.15;
      z = -2.65 + gauss() * 0.95;
      detailLabel = rng() < 0.3 ? 'Pancake Dive Save' : 'Cross-Court Seam Dig';
    } else if (pocketRoll < 0.72) {
      x = -7.15 + gauss() * 1.05;
      z = gauss() * 1.35;
      detailLabel = rng() < 0.28 ? 'Extension Floor Dig' : 'Perimeter Platform Dig';
    } else if (pocketRoll < 0.92) {
      x = -6.05 + gauss() * 1.1;
      z = 2.65 + gauss() * 0.9;
      detailLabel = 'Line Channel Dig';
    } else {
      x = -2.85 + gauss() * 0.65;
      z = gauss() * 2.1;
      detailLabel = 'Block-Cover Reflex Dig';
    }

    x = clamp(x, -halfLen + 0.35, -1.35);
    z = clamp(z, -halfWid + 0.3, halfWid - 0.3);
    targetX = clamp(-1.25 + gauss() * 0.45, -2.4, -0.65);
    targetZ = clamp(1.1 + gauss() * 0.75, -1.8, 2.6);
    speedKmh = Math.round(74 + digAttr * 22 + rng() * 16);

    const outRoll = rng();
    outcome = outRoll < 0.14 ? 'POINT' : outRoll > 0.91 ? 'ERROR' : 'IN_PLAY';
  } else {
    const hitRoll = rng();
    if (athlete.role === PlayerRole.SETTER && hitRoll < 0.56) {
      x = -1.22 + gauss() * 0.48;
      z = 1.25 + gauss() * 0.92;
      targetX = -1.45 + gauss() * 0.35;
      targetZ = rng() < 0.55 ? -2.95 + gauss() * 0.55 : 2.85 + gauss() * 0.55;
      detailLabel = rng() < 0.35 ? 'Quick Tempo Set' : 'Overhead Pin Set';
      speedKmh = Math.round(41 + rng() * 14);
      outcome = 'IN_PLAY';
    } else if (hitRoll < 0.48) {
      x = -5.85 + gauss() * 1.15;
      z = gauss() * 2.85;
      targetX = -1.2 + gauss() * 0.4;
      targetZ = 1.15 + gauss() * 0.65;
      detailLabel = 'Serve-Receive Pass';
      speedKmh = Math.round(52 + rng() * 18);
      outcome = 'IN_PLAY';
    } else if (hitRoll < 0.76) {
      x = -(halfLen + 0.35) + gauss() * 0.28;
      z = 1.65 + gauss() * 1.95;
      targetX = clamp(5.1 + rng() * (halfLen - 5.6), 2.8, halfLen - 0.35);
      targetZ = clamp(gauss() * 3.2, -halfWid + 0.4, halfWid - 0.4);
      const isJump = athlete.attributes.servingPower >= 74 && rng() < 0.58;
      detailLabel = isJump ? 'Jump Topspin Serve' : 'Tactical Float Serve';
      speedKmh = Math.round(isJump ? 88 + rng() * 22 : 64 + rng() * 14);
      const rOut = rng();
      outcome = rOut < 0.22 ? 'POINT' : rOut > 0.91 ? 'ERROR' : 'IN_PLAY';
    } else {
      x = -1.95 + gauss() * 0.68;
      z = gauss() * 2.95;
      targetX = clamp(2.15 + rng() * 2.65, 1.4, halfLen - 1.1);
      targetZ = clamp(gauss() * 2.85, -halfWid + 0.45, halfWid - 0.45);
      detailLabel = rng() < 0.5 ? 'High-Arc Roll Shot' : 'Off-Speed Block Tip';
      speedKmh = Math.round(48 + rng() * 19);
      outcome = rng() < 0.34 ? 'POINT' : 'IN_PLAY';
    }

    x = clamp(x, -(halfLen + 0.75), -0.45);
    z = clamp(z, -halfWid + 0.28, halfWid - 0.28);
  }

  const zone = computeCourtZoneFromPoint(x, z, 0, courtFormat);
  const rallyHome = Math.min(25, 3 + ((seqIdx * 3) % 21));
  const rallyAway = Math.max(1, rallyHome + (userWon ? -2 : 1));

  return {
    id: `act_${athlete.id}_${setNumber}_${seqIdx}`,
    action,
    detailLabel,
    playerId: athlete.id,
    playerName: `${athlete.firstName} ${athlete.lastName}`,
    jerseyNumber: athlete.jerseyNumber,
    role: athlete.role,
    teamIndex: 0,
    x: Number(x.toFixed(2)),
    z: Number(z.toFixed(2)),
    targetX: targetX !== undefined ? Number(targetX.toFixed(2)) : undefined,
    targetZ: targetZ !== undefined ? Number(targetZ.toFixed(2)) : undefined,
    zone,
    speedKmh,
    outcome,
    setNumber,
    rallyScore: [rallyHome, rallyAway],
  };
}

/**
 * Pure comparator & selector that determines the Match MVP:
 * Strictly selects the player on the WINNING team who accumulated the most total points,
 * breaking ties deterministically by kills -> blocks -> aces -> digs -> assists.
 */
export function calculateWinningTeamMvp(
  boxScore: MatchHistoryRosterPlayerLine[],
  winningTeamIndex: 0 | 1
): MatchHistoryRosterPlayerLine {
  const winningCandidates = boxScore.filter((p) => p.teamIndex === winningTeamIndex);
  const pool = winningCandidates.length > 0 ? winningCandidates : boxScore;

  const sorted = [...pool].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.kills !== a.kills) return b.kills - a.kills;
    if (b.blocks !== a.blocks) return b.blocks - a.blocks;
    if (b.aces !== a.aces) return b.aces - a.aces;
    if (b.digs !== a.digs) return b.digs - a.digs;
    return b.assists - a.assists;
  });

  return sorted[0];
}

function buildSynthesizedBoxScore(params: {
  record: MatchHistoryRecord;
  courtSquadHome: AthleteSpec[];
  courtSquadAway: AthleteSpec[];
  homeTeamCode: string;
  awayTeamCode: string;
  careerAthleteId: string;
  homeEvents: CourtActivityEvent[];
  setBreakdown: Array<[number, number]>;
  rng: () => number;
}): MatchHistoryRosterPlayerLine[] {
  const {
    record,
    courtSquadHome,
    courtSquadAway,
    homeTeamCode,
    awayTeamCode,
    careerAthleteId,
    homeEvents,
    setBreakdown,
    rng,
  } = params;

  const setsCount = Math.max(1, setBreakdown.length);
  const lines: MatchHistoryRosterPlayerLine[] = [];

  // 1. Home Squad (derived from recorded/synthesized court events + role attributes)
  for (const sq of courtSquadHome) {
    const isUser = sq.id === careerAthleteId;
    if (isUser && record.playerSummary) {
      const ps = record.playerSummary;
      const pts = Math.max(ps.points, ps.kills + ps.blocks + ps.aces);
      lines.push({
        playerId: sq.id,
        playerName: ps.playerName,
        jerseyNumber: ps.jerseyNumber,
        role: ps.role,
        teamIndex: 0,
        teamCode: homeTeamCode,
        isUserPlayer: true,
        points: pts,
        kills: ps.kills,
        blocks: ps.blocks,
        aces: ps.aces,
        digs: ps.digs,
        assists: sq.role === PlayerRole.SETTER ? 14 * setsCount : 2,
      });
      continue;
    }

    const mine = homeEvents.filter((e) => e.playerId === sq.id);
    const pointSpikes = mine.filter((e) => e.action === 'SPIKE' && e.outcome === 'POINT').length;
    const pointServes = mine.filter(
      (e) =>
        e.action === 'HIT' &&
        e.outcome === 'POINT' &&
        e.detailLabel.toLowerCase().includes('serve')
    ).length;
    const pointTips = mine.filter(
      (e) =>
        e.action === 'HIT' &&
        e.outcome === 'POINT' &&
        !e.detailLabel.toLowerCase().includes('serve')
    ).length;

    const baseKills =
      pointSpikes + pointTips > 0
        ? pointSpikes + pointTips
        : sq.role === PlayerRole.LIBERO
        ? 0
        : Math.max(1, Math.round(((sq.attributes.spikingPower - 45) / 14) * setsCount));

    const blocks =
      sq.role === PlayerRole.LIBERO
        ? 0
        : sq.role === PlayerRole.MIDDLE_BLOCKER
        ? 2 + Math.floor(rng() * 3 * setsCount * 0.6)
        : Math.floor(rng() * 2.4 * (setsCount * 0.55));

    const aces =
      pointServes > 0
        ? pointServes
        : sq.role === PlayerRole.LIBERO
        ? 0
        : rng() < 0.45
        ? 1 + Math.floor(rng() * 2)
        : 0;

    const digs = Math.max(
      mine.filter((e) => e.action === 'DIG').length,
      sq.role === PlayerRole.LIBERO ? 6 * setsCount : 2 * setsCount
    );
    const assists =
      sq.role === PlayerRole.SETTER
        ? 9 * setsCount + Math.floor(rng() * 6)
        : Math.floor(rng() * 3);

    const points = baseKills + blocks + aces;
    lines.push({
      playerId: sq.id,
      playerName: `${sq.firstName} ${sq.lastName}`,
      jerseyNumber: sq.jerseyNumber,
      role: sq.role,
      teamIndex: 0,
      teamCode: homeTeamCode,
      isUserPlayer: isUser,
      points,
      kills: baseKills,
      blocks,
      aces,
      digs,
      assists,
    });
  }

  // 2. Away Squad (derived from role + attributes + match outcome)
  const awayWinBoost = record.userWon ? 0.88 : 1.18;
  for (const sq of courtSquadAway) {
    const spikeFactor = (sq.attributes.spikingPower / 100) * awayWinBoost;
    const blockFactor = (sq.attributes.blocking / 100) * awayWinBoost;
    const kills =
      sq.role === PlayerRole.LIBERO
        ? 0
        : sq.role === PlayerRole.SETTER
        ? Math.max(1, Math.round(setsCount * (0.8 + rng() * 0.9)))
        : Math.max(2, Math.round(setsCount * (2.6 + spikeFactor * 2.9 + rng() * 1.6)));
    const blocks =
      sq.role === PlayerRole.LIBERO
        ? 0
        : sq.role === PlayerRole.MIDDLE_BLOCKER
        ? Math.max(1, Math.round(setsCount * (1.1 + blockFactor * 1.4)))
        : Math.floor(rng() * 2.2 * setsCount * 0.55);
    const aces =
      sq.role === PlayerRole.LIBERO
        ? 0
        : rng() < 0.5 * awayWinBoost
        ? 1 + Math.floor(rng() * 2)
        : 0;
    const digs =
      sq.role === PlayerRole.LIBERO
        ? 6 * setsCount + Math.floor(rng() * 4)
        : 2 * setsCount + Math.floor(rng() * 4);
    const assists =
      sq.role === PlayerRole.SETTER
        ? 10 * setsCount + Math.floor(rng() * 6)
        : Math.floor(rng() * 3);

    lines.push({
      playerId: sq.id,
      playerName: `${sq.firstName} ${sq.lastName}`,
      jerseyNumber: sq.jerseyNumber,
      role: sq.role,
      teamIndex: 1,
      teamCode: awayTeamCode,
      isUserPlayer: false,
      points: kills + blocks + aces,
      kills,
      blocks,
      aces,
      digs,
      assists,
    });
  }

  return lines;
}

/**
 * Resolves the Match History list for display: prioritizes real `save.matchHistory`
 * records and seamlessly falls back to recent club/international archive matches on
 * a brand-new save so Match History details & D3 heatmaps are immediately interactive.
 */
export function resolveDisplayMatchHistory(save: SaveFileSchema): DisplayMatchHistoryItem[] {
  if (save.matchHistory.length > 0) {
    return save.matchHistory.map((m) => ({ ...m, isSampleArchive: false }));
  }

  const sampleReplays = resolveMatchReplaysForStudio({
    savedReplays: save.savedReplays,
    matchHistory: [],
    clubTeamId: save.career.clubTeamId,
    careerAthlete: save.career.athlete,
  });

  return sampleReplays.map((rep, idx) => ({
    id: rep.id,
    dateIso: rep.dateIso,
    mode: rep.mode,
    homeTeamCode: rep.homeTeamCode,
    awayTeamCode: rep.awayTeamCode,
    setsScore: rep.setsScore,
    userWon: rep.userWon,
    xpEarned: rep.userWon ? 320 + idx * 35 : 195 + idx * 20,
    verifiedOnline: rep.mode.toLowerCase().includes('ranked'),
    arenaId: rep.arenaId,
    courtFormat: rep.arenaId === ArenaId.BEACH_PRO ? 'BEACH_2V2' : 'INDOOR_6V6',
    setBreakdown: rep.finalSnapshot.setHistory,
    isSampleArchive: Boolean(rep.isSampleArchive),
  }));
}

/**
 * Resolves full on-court activity events (`HIT`, `SPIKE`, `DIG`), starter player options,
 * box score across both teams, winning-team Match MVP, and set breakdown for any MatchHistoryRecord.
 */
export function resolveMatchCourtActivity(
  record: MatchHistoryRecord,
  save: SaveFileSchema
): {
  events: CourtActivityEvent[];
  players: MatchCourtPlayerOption[];
  primaryPlayerId: string;
  courtFormat: CourtFormat;
  setBreakdown: Array<[number, number]>;
  homeTeam: TeamSpec;
  awayTeam: TeamSpec;
  winningTeamIndex: 0 | 1;
  winningTeamCode: string;
  boxScore: MatchHistoryRosterPlayerLine[];
  mvpPlayer: MatchHistoryRosterPlayerLine;
} {
  const homeTeamBase = findTeamByCodeOrId(record.homeTeamCode, 0);
  const awayTeamBase = findTeamByCodeOrId(record.awayTeamCode, 1);
  const careerAthlete = save.career.athlete;

  const courtFormat: CourtFormat =
    record.courtFormat ??
    (record.arenaId === ArenaId.BEACH_PRO || record.mode.toLowerCase().includes('beach')
      ? 'BEACH_2V2'
      : 'INDOOR_6V6');

  const starterCount = courtFormat === 'BEACH_2V2' ? 2 : 6;
  const baseOthers = homeTeamBase.roster.filter((r) => r.id !== careerAthlete.id);
  const courtSquadHome: AthleteSpec[] = [careerAthlete, ...baseOthers].slice(0, starterCount);
  const courtSquadAway: AthleteSpec[] = awayTeamBase.roster.slice(0, starterCount);

  const homeTeam: TeamSpec = {
    ...homeTeamBase,
    roster: [careerAthlete, ...baseOthers.slice(0, Math.max(5, homeTeamBase.roster.length - 1))],
  };
  const awayTeam: TeamSpec = awayTeamBase;

  const rng = createSeededRng(`${record.id}_${record.homeTeamCode}_${record.awayTeamCode}`);
  const setBreakdown =
    record.setBreakdown && record.setBreakdown.length > 0
      ? record.setBreakdown
      : buildSetScoresFromMatch(record.setsScore, courtFormat, rng);

  let homeEvents: CourtActivityEvent[] = [];

  if (record.courtActivity && record.courtActivity.length > 0) {
    homeEvents = record.courtActivity.filter((ev) => ev.teamIndex === 0);
  }

  // Supplement or synthesize when a match was saved prior to telemetry or ended quickly
  if (homeEvents.length < 12) {
    const totalSets = Math.max(1, setBreakdown.length);
    const synthesized: CourtActivityEvent[] = [...homeEvents];
    let seq = synthesized.length + 1;

    const primaryRole = careerAthlete.role;
    const primarySpikes =
      primaryRole === PlayerRole.LIBERO
        ? 4
        : primaryRole === PlayerRole.SETTER
        ? 6
        : 13 + Math.floor(rng() * 5);
    const primaryDigs =
      primaryRole === PlayerRole.LIBERO
        ? 16 + Math.floor(rng() * 5)
        : primaryRole === PlayerRole.MIDDLE_BLOCKER
        ? 8 + Math.floor(rng() * 4)
        : 11 + Math.floor(rng() * 5);
    const primaryHits =
      primaryRole === PlayerRole.SETTER
        ? 18 + Math.floor(rng() * 5)
        : 12 + Math.floor(rng() * 5);

    const pushBatch = (athlete: AthleteSpec, action: CourtActivityAction, count: number) => {
      for (let i = 0; i < count; i++) {
        const setNum = 1 + (seq % totalSets);
        synthesized.push(
          generateRoleSpatialContact(
            athlete,
            action,
            courtFormat,
            rng,
            record.userWon,
            setNum,
            seq++
          )
        );
      }
    };

    pushBatch(careerAthlete, 'SPIKE', primarySpikes);
    pushBatch(careerAthlete, 'DIG', primaryDigs);
    pushBatch(careerAthlete, 'HIT', primaryHits);

    for (const mate of courtSquadHome.slice(1)) {
      const mSpikes = mate.role === PlayerRole.LIBERO ? 1 : 4 + Math.floor(rng() * 3);
      const mDigs = mate.role === PlayerRole.LIBERO ? 7 : 3 + Math.floor(rng() * 3);
      const mHits = mate.role === PlayerRole.SETTER ? 8 : 4 + Math.floor(rng() * 3);
      pushBatch(mate, 'SPIKE', mSpikes);
      pushBatch(mate, 'DIG', mDigs);
      pushBatch(mate, 'HIT', mHits);
    }

    homeEvents = synthesized;
  }

  // Resolve full 2-team box score & calculate Winning Team Match MVP
  const winningTeamIndex: 0 | 1 = record.userWon ? 0 : 1;
  const winningTeamCode =
    winningTeamIndex === 0 ? homeTeam.shortCode : awayTeam.shortCode;

  let boxScore: MatchHistoryRosterPlayerLine[] = [];
  if (record.boxScorePlayers && record.boxScorePlayers.length > 0) {
    const winningPtsSum = record.boxScorePlayers
      .filter((p) => p.teamIndex === winningTeamIndex)
      .reduce((acc, p) => acc + p.points, 0);
    if (winningPtsSum > 0) {
      boxScore = record.boxScorePlayers;
    }
  }

  if (boxScore.length === 0) {
    const matchingSavedReplay = (save.savedReplays ?? []).find((r) => r.id === record.id);
    if (matchingSavedReplay) {
      const fromSnap: MatchHistoryRosterPlayerLine[] =
        matchingSavedReplay.finalSnapshot.players.map((p) => ({
          playerId: p.spec.id,
          playerName: `${p.spec.firstName} ${p.spec.lastName}`,
          jerseyNumber: p.spec.jerseyNumber,
          role: p.spec.role,
          teamIndex: p.teamIndex,
          teamCode: p.teamIndex === 0 ? homeTeam.shortCode : awayTeam.shortCode,
          isUserPlayer: p.spec.id === careerAthlete.id,
          points: Math.max(p.stats.points, p.stats.kills + p.stats.blocks + p.stats.aces),
          kills: p.stats.kills,
          blocks: p.stats.blocks,
          aces: p.stats.aces,
          digs: p.stats.digs,
          assists: p.stats.assists,
        }));
      const winPts = fromSnap
        .filter((p) => p.teamIndex === winningTeamIndex)
        .reduce((acc, p) => acc + p.points, 0);
      if (winPts > 0) {
        boxScore = fromSnap;
      }
    }
  }

  if (boxScore.length === 0) {
    boxScore = buildSynthesizedBoxScore({
      record,
      courtSquadHome,
      courtSquadAway,
      homeTeamCode: homeTeam.shortCode,
      awayTeamCode: awayTeam.shortCode,
      careerAthleteId: careerAthlete.id,
      homeEvents,
      setBreakdown,
      rng,
    });
  }

  const mvpPlayer = calculateWinningTeamMvp(boxScore, winningTeamIndex);

  // Build player selector options with accurate live event counts + MVP flag
  const playerMap = new Map<string, MatchCourtPlayerOption>();
  for (const sq of courtSquadHome) {
    const bLine = boxScore.find((b) => b.teamIndex === 0 && b.playerId === sq.id);
    playerMap.set(sq.id, {
      playerId: sq.id,
      playerName: `${sq.firstName} ${sq.lastName}`,
      jerseyNumber: sq.jerseyNumber,
      role: sq.role,
      isPrimaryUser: sq.id === careerAthlete.id,
      isMatchMvp: mvpPlayer.teamIndex === 0 && mvpPlayer.playerId === sq.id,
      points: bLine?.points ?? 0,
      totalTouches: 0,
      hits: 0,
      spikes: 0,
      digs: 0,
    });
  }

  for (const ev of homeEvents) {
    let entry = playerMap.get(ev.playerId);
    if (!entry) {
      const bLine = boxScore.find((b) => b.teamIndex === 0 && b.playerId === ev.playerId);
      entry = {
        playerId: ev.playerId,
        playerName: ev.playerName,
        jerseyNumber: ev.jerseyNumber,
        role: ev.role,
        isPrimaryUser: ev.playerId === careerAthlete.id,
        isMatchMvp: mvpPlayer.teamIndex === 0 && mvpPlayer.playerId === ev.playerId,
        points: bLine?.points ?? 0,
        totalTouches: 0,
        hits: 0,
        spikes: 0,
        digs: 0,
      };
      playerMap.set(ev.playerId, entry);
    }
    entry.totalTouches += 1;
    if (ev.action === 'HIT') entry.hits += 1;
    else if (ev.action === 'SPIKE') entry.spikes += 1;
    else if (ev.action === 'DIG') entry.digs += 1;
  }

  const players = Array.from(playerMap.values()).sort((a, b) => {
    if (a.isPrimaryUser !== b.isPrimaryUser) return a.isPrimaryUser ? -1 : 1;
    return b.totalTouches - a.totalTouches;
  });

  const primaryOption =
    players.find((p) => p.isPrimaryUser && p.totalTouches > 0) ??
    players[0] ?? {
      playerId: careerAthlete.id,
      playerName: `${careerAthlete.firstName} ${careerAthlete.lastName}`,
      jerseyNumber: careerAthlete.jerseyNumber,
      role: careerAthlete.role,
      isPrimaryUser: true,
      isMatchMvp: mvpPlayer.teamIndex === 0 && mvpPlayer.playerId === careerAthlete.id,
      points: 0,
      totalTouches: 0,
      hits: 0,
      spikes: 0,
      digs: 0,
    };

  return {
    events: homeEvents,
    players,
    primaryPlayerId: primaryOption.playerId,
    courtFormat,
    setBreakdown,
    homeTeam,
    awayTeam,
    winningTeamIndex,
    winningTeamCode,
    boxScore,
    mvpPlayer,
  };
}

/**
 * Computes statistical KPIs and 6-zone FIVB distribution for a filtered set of court events.
 */
export function summarizeCourtActivity(events: CourtActivityEvent[]): CourtActivitySummary {
  const total = events.length;
  let hits = 0;
  let spikes = 0;
  let digs = 0;
  let pointsWon = 0;
  let errors = 0;
  let speedSum = 0;
  let peakSpeedKmh = 0;

  const zoneBuckets: Record<1 | 2 | 3 | 4 | 5 | 6, { hits: number; spikes: number; digs: number }> = {
    1: { hits: 0, spikes: 0, digs: 0 },
    2: { hits: 0, spikes: 0, digs: 0 },
    3: { hits: 0, spikes: 0, digs: 0 },
    4: { hits: 0, spikes: 0, digs: 0 },
    5: { hits: 0, spikes: 0, digs: 0 },
    6: { hits: 0, spikes: 0, digs: 0 },
  };

  for (const ev of events) {
    if (ev.action === 'HIT') hits += 1;
    else if (ev.action === 'SPIKE') spikes += 1;
    else if (ev.action === 'DIG') digs += 1;

    if (ev.outcome === 'POINT') pointsWon += 1;
    else if (ev.outcome === 'ERROR') errors += 1;

    speedSum += ev.speedKmh;
    if (ev.speedKmh > peakSpeedKmh) peakSpeedKmh = ev.speedKmh;

    const bucket = zoneBuckets[ev.zone] ?? zoneBuckets[6];
    if (ev.action === 'HIT') bucket.hits += 1;
    else if (ev.action === 'SPIKE') bucket.spikes += 1;
    else if (ev.action === 'DIG') bucket.digs += 1;
  }

  const zones: ZoneActivitySummary[] = ([1, 2, 3, 4, 5, 6] as const).map((z) => {
    const b = zoneBuckets[z];
    const zTotal = b.hits + b.spikes + b.digs;
    return {
      zone: z,
      code: FIVB_ZONE_META[z].code,
      name: FIVB_ZONE_META[z].name,
      total: zTotal,
      pct: total > 0 ? Math.round((zTotal / total) * 100) : 0,
      hits: b.hits,
      spikes: b.spikes,
      digs: b.digs,
    };
  });

  const hotspotZone = [...zones].sort((a, b) => b.total - a.total)[0] ?? zones[3];

  return {
    total,
    hits,
    spikes,
    digs,
    pointsWon,
    errors,
    avgSpeedKmh: total > 0 ? Math.round(speedSum / total) : 0,
    peakSpeedKmh,
    pointConversionPct: total > 0 ? Math.round((pointsWon / total) * 100) : 0,
    hotspotZone,
    zones,
  };
}

export function buildMatchPlayerSummaryFromEvents(
  playerId: string,
  fallbackAthlete: AthleteSpec,
  events: CourtActivityEvent[],
  existing?: MatchHistoryPlayerSummary,
  boxScore?: MatchHistoryRosterPlayerLine[]
): MatchHistoryPlayerSummary {
  if (existing) return existing;
  const mine = events.filter((e) => e.playerId === playerId);
  const hits = mine.filter((e) => e.action === 'HIT');
  const bLine = boxScore?.find((b) => b.teamIndex === 0 && b.playerId === playerId);
  if (bLine) {
    return {
      playerId: bLine.playerId,
      playerName: bLine.playerName,
      jerseyNumber: bLine.jerseyNumber,
      role: bLine.role,
      kills: bLine.kills,
      digs: bLine.digs,
      hits: hits.length,
      aces: bLine.aces,
      blocks: bLine.blocks,
      points: bLine.points,
    };
  }

  const spikes = mine.filter((e) => e.action === 'SPIKE');
  const digs = mine.filter((e) => e.action === 'DIG');
  const kills = spikes.filter((e) => e.outcome === 'POINT').length;
  const aces = hits.filter(
    (e) => e.detailLabel.toLowerCase().includes('serve') && e.outcome === 'POINT'
  ).length;

  return {
    playerId,
    playerName:
      mine[0]?.playerName ?? `${fallbackAthlete.firstName} ${fallbackAthlete.lastName}`,
    jerseyNumber: mine[0]?.jerseyNumber ?? fallbackAthlete.jerseyNumber,
    role: mine[0]?.role ?? fallbackAthlete.role,
    kills,
    digs: digs.length,
    hits: hits.length,
    aces,
    blocks: Math.max(0, Math.round(kills * 0.25)),
    points: kills + aces,
  };
}
