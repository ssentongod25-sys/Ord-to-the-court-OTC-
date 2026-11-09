import { NATIONAL_TEAMS } from './ProgressionSystem';
import { DEFAULT_TEAMS } from './TeamsData';
import {
  ArenaId,
  AthleteSpec,
  CourtFormat,
  FacialExpression,
  MatchHistoryRecord,
  MatchSnapshot,
  PlayerMatchStats,
  PlayerRuntimeState,
  PoseState,
  RallyPhase,
  ReplayFrame,
  ReplayHighlightMarker,
  SavedMatchReplay,
  ServeType,
  TacticalMomentEntry,
  TeamSpec,
} from './Types';
import { analyzeMatchCoachingReport, getZoneFormationPosition } from './VolleySim';

export const MAX_SAVED_REPLAYS = 6;
const TARGET_COMPACT_FRAMES = 160;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function findAnyTeamByCodeOrId(codeOrId: string, fallbackIndex = 0): TeamSpec {
  const all = [...DEFAULT_TEAMS, ...NATIONAL_TEAMS];
  return (
    all.find(
      (t) =>
        t.id === codeOrId ||
        t.shortCode.toUpperCase() === codeOrId.toUpperCase()
    ) ?? DEFAULT_TEAMS[fallbackIndex % DEFAULT_TEAMS.length]
  );
}

function compactSingleFrame(frame: ReplayFrame): ReplayFrame {
  return {
    timestamp: frame.timestamp,
    ball: {
      x: round2(frame.ball.x),
      y: round2(frame.ball.y),
      z: round2(frame.ball.z),
      spinZ: round2(frame.ball.spinZ),
    },
    players: frame.players.map((p) => ({
      id: p.id,
      teamIndex: p.teamIndex,
      x: round2(p.x),
      y: round2(p.y),
      z: round2(p.z),
      vx: p.vx !== undefined ? round2(p.vx) : 0,
      vz: p.vz !== undefined ? round2(p.vz) : 0,
      facingYaw: round2(p.facingYaw),
      pose: p.pose,
      expression: p.expression,
    })),
  };
}

/**
 * Synthesizes a multi-rally 160-frame sequence (4 distinct 40-frame rally clips:
 * 1. Jump-Power Ace, 2. Setter Tempo -> Cross-Court Spike, 3. Double Net Block, 4. Dig-to-Pipe Rally)
 * anchored to `snapshot.players` so every match snapshot has smooth 3D & 2D tactical playback.
 */
export function synthesizeFramesFromSnapshot(
  snapshot: MatchSnapshot,
  seedOffset = 0
): { frames: ReplayFrame[]; highlights: ReplayHighlightMarker[] } {
  const courtFormat: CourtFormat = snapshot.courtFormat ?? 'INDOOR_6V6';
  const players = snapshot.players;
  const homePlayers = players.filter((p) => p.teamIndex === 0);
  const awayPlayers = players.filter((p) => p.teamIndex === 1);

  const server = homePlayers.find((p) => p.courtZone === 1) ?? homePlayers[0];
  const setter =
    homePlayers.find((p) => p.courtZone === 2 || p.courtZone === 3) ??
    homePlayers[1] ??
    homePlayers[0];
  const hitter = homePlayers.find((p) => p.courtZone === 4) ?? homePlayers[0];
  const blocker = homePlayers.find((p) => p.courtZone === 3) ?? homePlayers[0];
  const defender =
    homePlayers.find((p) => p.courtZone === 6 || p.courtZone === 5) ?? homePlayers[0];
  const oppHitter =
    awayPlayers.find((p) => p.courtZone === 4 || p.courtZone === 2) ?? awayPlayers[0];
  const oppBlocker =
    awayPlayers.find((p) => p.courtZone === 3 || p.courtZone === 2) ?? awayPlayers[0];

  const frames: ReplayFrame[] = [];
  const baseTs = Date.now() - 24000;
  const zBias = ((seedOffset % 3) - 1) * 0.55;

  for (let i = 0; i < TARGET_COMPACT_FRAMES; i++) {
    const seg = Math.floor(i / 40);
    const localT = (i % 40) / 39;

    let bx = 0;
    let by = 2.4;
    let bz = 0;
    let spinZ = -12;

    if (seg === 0) {
      if (localT < 0.25) {
        const u = localT / 0.25;
        bx = -9.4 + u * 0.45;
        by = 1.95 + Math.sin(u * Math.PI) * 1.35;
        bz = 2.15;
        spinZ = -4;
      } else {
        const u = (localT - 0.25) / 0.75;
        bx = -8.95 + u * (7.55 + 8.95);
        by = Math.max(0.21, 3.08 * (1 - u * 0.93) + Math.sin(u * Math.PI) * 0.85);
        bz = 2.15 + u * (-2.35 + zBias - 2.15);
        spinZ = -26;
      }
    } else if (seg === 1) {
      if (localT < 0.35) {
        const u = localT / 0.35;
        bx = -6.2 + u * (-1.35 + 6.2);
        by = 1.05 + Math.sin(u * Math.PI) * 2.45 + u * 1.35;
        bz = -1.8 + u * (1.4 - -1.8);
        spinZ = 3;
      } else if (localT < 0.68) {
        const u = (localT - 0.35) / 0.33;
        bx = -1.35 + u * (-0.95 + 1.35);
        by = 2.4 + Math.sin(u * Math.PI) * 1.65 + u * 0.82;
        bz = 1.4 + u * (-2.75 - 1.4);
        spinZ = 4;
      } else {
        const u = (localT - 0.68) / 0.32;
        bx = -0.95 + u * (5.95 + 0.95);
        by = Math.max(0.21, 3.22 * (1 - u) + Math.sin(u * Math.PI) * 0.18);
        bz = -2.75 + u * (2.55 + zBias - -2.75);
        spinZ = -32;
      }
    } else if (seg === 2) {
      if (localT < 0.48) {
        const u = localT / 0.48;
        bx = 2.1 - u * 1.05;
        by = 2.35 + Math.sin(u * Math.PI) * 1.45 + u * 0.72;
        bz = -0.4 + u * 2.65;
        spinZ = 5;
      } else if (localT < 0.62) {
        const u = (localT - 0.48) / 0.14;
        bx = 1.05 - u * 0.98;
        by = 3.08 - u * 0.28;
        bz = 2.25 - u * 0.15;
        spinZ = 22;
      } else {
        const u = (localT - 0.62) / 0.38;
        bx = 0.07 + u * 2.95;
        by = Math.max(0.21, 2.8 * (1 - u));
        bz = 2.1 - u * (0.85 - zBias * 0.5);
        spinZ = -18;
      }
    } else {
      if (localT < 0.3) {
        const u = localT / 0.3;
        bx = 1.4 - u * 8.4;
        by = 2.95 - u * 2.35 + Math.sin(u * Math.PI) * 0.45;
        bz = 1.6 - u * 1.8;
        spinZ = 20;
      } else if (localT < 0.66) {
        const u = (localT - 0.3) / 0.36;
        bx = -7.0 + u * 4.4;
        by = 0.6 + Math.sin(u * Math.PI) * 2.85 + u * 2.25;
        bz = -0.2 + u * 0.35;
        spinZ = -4;
      } else {
        const u = (localT - 0.66) / 0.34;
        bx = -2.6 + u * 9.8;
        by = Math.max(0.21, 2.92 * (1 - u) + Math.sin(u * Math.PI) * 0.32);
        bz = 0.15 + u * (-1.95 + zBias);
        spinZ = -28;
      }
    }

    const framePlayers = players.map((pl) => {
      const isHome = pl.teamIndex === 0;
      const isServingSide = seg === 0 ? isHome : !isHome;
      const basePos = getZoneFormationPosition(
        pl.teamIndex,
        pl.courtZone,
        isServingSide,
        seg === 0 && pl.spec.id === server?.spec.id,
        courtFormat
      );

      let px = basePos.x;
      let py = 0;
      let pz = basePos.z;
      let vx = 0;
      let vz = 0;
      let pose: PoseState = PoseState.SHUFFLE;
      let expression: FacialExpression = 'CONCENTRATION';
      let facingYaw = isHome ? Math.PI / 2 : -Math.PI / 2;

      if (seg === 0 && pl.spec.id === server?.spec.id) {
        px = -9.55 + Math.min(1, localT * 1.6) * 0.75;
        pz = 2.15;
        vx = localT < 0.4 ? 1.8 : 0.2;
        if (localT < 0.2) {
          pose = PoseState.SERVE_TOSS;
        } else if (localT < 0.42) {
          const jumpU = (localT - 0.2) / 0.22;
          py = Math.sin(jumpU * Math.PI) * 0.78;
          pose = PoseState.SPIKE_SWING;
          expression = 'EFFORT';
        } else if (localT > 0.85) {
          pose = PoseState.CELEBRATE;
          expression = 'CELEBRATION';
        }
      } else if (seg === 1 && pl.spec.id === setter?.spec.id) {
        px = -1.45;
        pz = 1.35;
        if (localT >= 0.26 && localT <= 0.44) {
          pose = PoseState.OVERHEAD_SET;
          py = Math.sin(((localT - 0.26) / 0.18) * Math.PI) * 0.28;
        }
      } else if (seg === 1 && pl.spec.id === hitter?.spec.id) {
        const approachU = Math.max(0, Math.min(1, (localT - 0.36) / 0.36));
        px = -3.35 + approachU * 2.35;
        pz = -3.1 + approachU * 0.35;
        vx = approachU > 0 && approachU < 1 ? 3.4 : 0;
        if (localT >= 0.48 && localT < 0.58) {
          pose = PoseState.JUMP_PREP;
        } else if (localT >= 0.58 && localT <= 0.78) {
          const jU = (localT - 0.58) / 0.2;
          py = Math.sin(jU * Math.PI) * 0.88;
          pose = PoseState.SPIKE_SWING;
          expression = 'EFFORT';
        } else if (localT > 0.86) {
          pose = PoseState.CELEBRATE;
          expression = 'CELEBRATION';
        }
      } else if (seg === 1 && pl.spec.id === oppBlocker?.spec.id) {
        px = 0.62;
        pz = -2.45;
        if (localT >= 0.6 && localT <= 0.8) {
          py = Math.sin(((localT - 0.6) / 0.2) * Math.PI) * 0.72;
          pose = PoseState.BLOCK_REACH;
        }
      } else if (seg === 2 && pl.spec.id === oppHitter?.spec.id) {
        px = 2.8 - Math.min(1, localT * 1.8) * 1.65;
        pz = 2.25;
        if (localT >= 0.36 && localT <= 0.62) {
          py = Math.sin(((localT - 0.36) / 0.26) * Math.PI) * 0.82;
          pose = PoseState.SPIKE_SWING;
        }
      } else if (
        seg === 2 &&
        (pl.spec.id === blocker?.spec.id || pl.spec.id === setter?.spec.id)
      ) {
        const zSlot = pl.spec.id === blocker?.spec.id ? 1.95 : 2.55;
        px = -0.48;
        pz = basePos.z + (zSlot - basePos.z) * Math.min(1, localT * 2.2);
        vz = localT < 0.45 ? (zSlot - basePos.z) * 2.1 : 0;
        if (localT >= 0.46 && localT <= 0.72) {
          py = Math.sin(((localT - 0.46) / 0.26) * Math.PI) * 0.84;
          pose = PoseState.BLOCK_REACH;
          expression = 'EFFORT';
        } else if (localT > 0.82) {
          pose = PoseState.CELEBRATE;
          expression = 'CELEBRATION';
        }
      } else if (seg === 3 && pl.spec.id === defender?.spec.id) {
        px = -6.95;
        pz = -0.2;
        if (localT >= 0.22 && localT <= 0.4) {
          pose = PoseState.DIVE;
          expression = 'EFFORT';
        } else if (localT >= 0.58 && localT <= 0.78) {
          px = -2.65;
          py = Math.sin(((localT - 0.58) / 0.2) * Math.PI) * 0.82;
          pose = PoseState.SPIKE_SWING;
        }
      } else {
        pose = PoseState.IDLE;
        pz = basePos.z + (bz - basePos.z) * 0.08;
        facingYaw = Math.atan2(bz - pz, bx - px) + Math.PI / 2;
      }

      return {
        id: pl.spec.id,
        teamIndex: pl.teamIndex,
        x: round2(px),
        y: round2(Math.max(0, py)),
        z: round2(pz),
        vx: round2(vx),
        vz: round2(vz),
        facingYaw: round2(facingYaw),
        pose,
        expression,
      };
    });

    frames.push({
      timestamp: baseTs + i * 150,
      ball: {
        x: round2(bx),
        y: round2(by),
        z: round2(bz),
        spinZ: round2(spinZ),
      },
      players: framePlayers,
    });
  }

  const highlights: ReplayHighlightMarker[] = [
    {
      frameIndex: 12,
      label: `#${server?.spec.jerseyNumber ?? 1} ${server?.spec.lastName ?? 'Server'} Jump-Power Ace`,
      category: 'ACE',
      speedKmh: 106 + (seedOffset % 7),
    },
    {
      frameIndex: 66,
      label: `#${hitter?.spec.jerseyNumber ?? 7} ${hitter?.spec.lastName ?? 'Hitter'} Cross-Court Kill`,
      category: 'SPIKE',
      speedKmh: 109 + (seedOffset % 9),
    },
    {
      frameIndex: 103,
      label: `#${blocker?.spec.jerseyNumber ?? 11} ${blocker?.spec.lastName ?? 'Middle'} Double Stuff Block`,
      category: 'BLOCK',
      speedKmh: 88 + (seedOffset % 6),
    },
    {
      frameIndex: 146,
      label: `#${defender?.spec.jerseyNumber ?? 4} ${defender?.spec.lastName ?? 'Backcourt'} Dig-to-Pipe Rally`,
      category: 'RALLY',
      speedKmh: 98 + (seedOffset % 8),
    },
  ];

  return { frames, highlights };
}

export function compactMatchReplayPackage(params: {
  id: string;
  dateIso: string;
  mode: string;
  arenaId: ArenaId;
  homeTeam: TeamSpec;
  awayTeam: TeamSpec;
  userWon: boolean;
  finalSnapshot: MatchSnapshot;
  rawFrames?: ReplayFrame[];
}): SavedMatchReplay {
  const {
    id,
    dateIso,
    mode,
    arenaId,
    homeTeam,
    awayTeam,
    userWon,
    finalSnapshot,
    rawFrames,
  } = params;

  let frames: ReplayFrame[] = [];
  let highlights: ReplayHighlightMarker[] = [];

  if (rawFrames && rawFrames.length >= 24) {
    const total = rawFrames.length;
    const stride = Math.max(1, Math.ceil(total / TARGET_COMPACT_FRAMES));
    for (let i = 0; i < total; i += stride) {
      frames.push(compactSingleFrame(rawFrames[i]));
    }
    const maxIdx = Math.max(0, frames.length - 1);
    const rawMarkers = finalSnapshot.highlights ?? [];
    highlights = rawMarkers.map((m) => ({
      ...m,
      frameIndex: Math.max(0, Math.min(maxIdx, Math.floor(m.frameIndex / stride))),
    }));

    if (highlights.length === 0) {
      highlights = [
        {
          frameIndex: Math.floor(maxIdx * 0.25),
          label: `${homeTeam.shortCode} Opening Rally Sequence`,
          category: 'RALLY',
          speedKmh: 92,
        },
        {
          frameIndex: Math.floor(maxIdx * 0.65),
          label: `${userWon ? homeTeam.shortCode : awayTeam.shortCode} Decisive Attack`,
          category: 'SPIKE',
          speedKmh: 104,
        },
        {
          frameIndex: Math.max(0, maxIdx - 6),
          label: `Match Point Finale (${finalSnapshot.scores[0]}–${finalSnapshot.scores[1]})`,
          category: 'RALLY',
          speedKmh: 97,
        },
      ];
    }
  } else {
    const synth = synthesizeFramesFromSnapshot(finalSnapshot, id.length);
    frames = synth.frames;
    highlights =
      finalSnapshot.highlights && finalSnapshot.highlights.length > 0
        ? finalSnapshot.highlights.map((h, idx) => ({
            ...h,
            frameIndex: Math.min(frames.length - 1, Math.max(0, idx * 38 + 16)),
          }))
        : synth.highlights;
  }

  const trimmedSnapshot: MatchSnapshot = {
    ...finalSnapshot,
    benchPlayers: [
      finalSnapshot.benchPlayers[0].slice(0, 2),
      finalSnapshot.benchPlayers[1].slice(0, 2),
    ],
    highlights,
    coachingInsights:
      finalSnapshot.coachingInsights && finalSnapshot.coachingInsights.length > 0
        ? finalSnapshot.coachingInsights
        : analyzeMatchCoachingReport(finalSnapshot.players, 0, ['LEFT', 'CENTER', 'RIGHT', 'LEFT']),
  };

  return {
    id,
    dateIso,
    mode,
    arenaId,
    homeTeamId: homeTeam.id,
    awayTeamId: awayTeam.id,
    homeTeamCode: homeTeam.shortCode,
    awayTeamCode: awayTeam.shortCode,
    setsScore: [finalSnapshot.setsWon[0], finalSnapshot.setsWon[1]],
    userWon,
    finalSnapshot: trimmedSnapshot,
    frames,
    highlights,
  };
}

function buildRuntimePlayerFromSpec(
  spec: AthleteSpec,
  teamIndex: 0 | 1,
  courtZone: 1 | 2 | 3 | 4 | 5 | 6,
  stats: PlayerMatchStats
): PlayerRuntimeState {
  const pos = getZoneFormationPosition(
    teamIndex,
    courtZone,
    teamIndex === 0,
    courtZone === 1,
    'INDOOR_6V6'
  );
  return {
    spec,
    teamIndex,
    courtZone,
    isLiberoOnCourt: false,
    x: pos.x,
    y: 0,
    z: pos.z,
    vx: 0,
    vy: 0,
    vz: 0,
    facingYaw: teamIndex === 0 ? Math.PI / 2 : -Math.PI / 2,
    pose: PoseState.IDLE,
    poseTimer: 0,
    expression: 'CONCENTRATION',
    staminaCurrent: 88 - (courtZone % 3) * 4,
    actionCooldown: 0,
    callMineTimer: 0,
    stats,
  };
}

export function buildReplayFromTeamsAndResult(params: {
  id: string;
  dateIso: string;
  mode: string;
  arenaId: ArenaId;
  homeTeam: TeamSpec;
  awayTeam: TeamSpec;
  setsScore: [number, number];
  setHistory: Array<[number, number]>;
  userWon: boolean;
  careerAthlete?: AthleteSpec;
  seedOffset?: number;
  isSampleArchive?: boolean;
}): SavedMatchReplay {
  const {
    id,
    dateIso,
    mode,
    arenaId,
    homeTeam,
    awayTeam,
    setsScore,
    setHistory,
    userWon,
    careerAthlete,
    seedOffset = 0,
    isSampleArchive = false,
  } = params;

  const homeStarters = [...homeTeam.roster.slice(0, 6)];
  if (careerAthlete && homeStarters.length >= 6) {
    const matchSlot = homeStarters.findIndex((a) => a.role === careerAthlete.role);
    homeStarters[matchSlot >= 0 ? matchSlot : 0] = careerAthlete;
  }
  const awayStarters = awayTeam.roster.slice(0, 6);
  const zones: Array<1 | 2 | 3 | 4 | 5 | 6> = [1, 2, 3, 4, 5, 6];

  const homePlayers: PlayerRuntimeState[] = homeStarters.map((spec, idx) => {
    const z = zones[idx];
    const isPin = z === 4 || z === 2;
    const isMiddle = z === 3;
    const isSetter = spec.role === 'S' || z === 2;
    const kills = isPin ? 6 + ((idx + seedOffset) % 4) : isMiddle ? 4 + (seedOffset % 3) : 1;
    const blocks = isMiddle ? 3 + (seedOffset % 2) : isPin ? 1 + (idx % 2) : 0;
    const aces = z === 1 || z === 4 ? 2 + (seedOffset % 2) : idx % 2;
    const digs = z === 5 || z === 6 ? 6 + (seedOffset % 3) : 2 + (idx % 3);
    const assists = isSetter ? 14 + (seedOffset % 5) : idx === 5 ? 2 : 0;
    return buildRuntimePlayerFromSpec(spec, 0, z, {
      points: kills + blocks + aces,
      kills,
      attackAttempts: kills + 3 + (idx % 3),
      aces,
      serveErrors: idx === 0 ? 1 : 0,
      blocks,
      digs,
      assists,
    });
  });

  const awayPlayers: PlayerRuntimeState[] = awayStarters.map((spec, idx) => {
    const z = zones[idx];
    const isPin = z === 4 || z === 2;
    const kills = isPin ? (userWon ? 4 : 7) + (idx % 3) : 2 + (idx % 2);
    const blocks = z === 3 ? 2 + (seedOffset % 2) : idx % 2;
    const aces = z === 1 ? 1 + (seedOffset % 2) : 0;
    const digs = z === 6 || z === 5 ? 5 + (idx % 3) : 2;
    const assists = z === 2 ? 11 + (seedOffset % 4) : 0;
    return buildRuntimePlayerFromSpec(spec, 1, z, {
      points: kills + blocks + aces,
      kills,
      attackAttempts: kills + 4,
      aces,
      serveErrors: idx % 2,
      blocks,
      digs,
      assists,
    });
  });

  const allPlayers = [...homePlayers, ...awayPlayers];
  const lastSet = setHistory[setHistory.length - 1] ?? (userWon ? [25, 21] : [22, 25]);
  const baseSnapshot: MatchSnapshot = {
    phase: RallyPhase.MATCH_OVER,
    scores: [lastSet[0], lastSet[1]],
    setsWon: [setsScore[0], setsScore[1]],
    setHistory,
    currentSet: setHistory.length,
    servingTeam: userWon ? 0 : 1,
    timeoutsRemaining: [1, 0],
    subsRemaining: [4, 3],
    controlledPlayerIds: [homePlayers[0]?.spec.id ?? '', null],
    serveAim: { x: 6.4, z: -1.8, type: ServeType.JUMP_POWER, tossProgress: 1 },
    ball: {
      x: 5.95,
      y: 0.21,
      z: 2.35,
      vx: 14.2,
      vy: -8.6,
      vz: 4.1,
      spinX: 0,
      spinY: 3.5,
      spinZ: -28,
      isFloatServe: false,
      floatPhase: 0,
      lastTouchTeam: userWon ? 0 : 1,
      lastTouchPlayerId: homePlayers[3]?.spec.id ?? null,
      contactsOnCurrentSide: 3,
      crossedNetSinceTouch: true,
      inPlay: false,
      lastSpeedKmh: 109 + (seedOffset % 7),
    },
    players: allPlayers,
    benchPlayers: [homeTeam.roster.slice(6, 8), awayTeam.roster.slice(6, 8)],
    banner: {
      id: 1,
      title: userWon ? `${homeTeam.shortCode} VICTORY` : `${awayTeam.shortCode} WINS`,
      subtitle: `Final Sets ${setsScore[0]}–${setsScore[1]}`,
      scoringTeam: userWon ? 0 : 1,
      timestamp: Date.now(),
    },
    commentaryLine: userWon
      ? `${homeTeam.name} closes out the match with high-efficiency pin execution.`
      : `${awayTeam.name} edges a tight tactical battle at the net.`,
    landingMark: {
      x: 5.95,
      z: 2.35,
      isIn: true,
      age: 0.25,
    },
    predictedLanding: { x: 5.95, z: 2.35, t: 0 },
    drillFeedback: null,
    dailyChallenge: null,
    winnerTeam: userWon ? 0 : 1,
    coachingInsights: analyzeMatchCoachingReport(
      allPlayers,
      0,
      seedOffset % 2 === 0
        ? ['LEFT', 'CENTER', 'RIGHT', 'LEFT', 'RIGHT']
        : ['LEFT', 'LEFT', 'LEFT', 'LEFT', 'CENTER']
    ),
    teamChemistry: [82, 79],
    lastContactEvent: {
      x: -0.95,
      y: 3.22,
      z: -2.75,
      label: `SPIKE · ${homePlayers[3]?.spec.lastName ?? 'Carter'}`,
      speedKmh: 111 + (seedOffset % 6),
      spinRadS: 28,
      timestamp: Date.now(),
    },
    isSetPoint: false,
    isMatchPoint: false,
    courtFormat: arenaId === ArenaId.BEACH_PRO ? 'BEACH_2V2' : 'INDOOR_6V6',
  };

  const synth = synthesizeFramesFromSnapshot(baseSnapshot, seedOffset);
  return {
    id,
    dateIso,
    mode,
    arenaId,
    homeTeamId: homeTeam.id,
    awayTeamId: awayTeam.id,
    homeTeamCode: homeTeam.shortCode,
    awayTeamCode: awayTeam.shortCode,
    setsScore,
    userWon,
    isSampleArchive,
    finalSnapshot: {
      ...baseSnapshot,
      highlights: synth.highlights,
    },
    frames: synth.frames,
    highlights: synth.highlights,
  };
}

export function resolveMatchReplaysForStudio(params: {
  savedReplays?: SavedMatchReplay[];
  matchHistory: MatchHistoryRecord[];
  clubTeamId: string;
  careerAthlete?: AthleteSpec;
}): SavedMatchReplay[] {
  const { savedReplays = [], matchHistory, clubTeamId, careerAthlete } = params;
  const result: SavedMatchReplay[] = [...savedReplays];
  const coveredKeys = new Set(
    savedReplays.map((r) => `${r.homeTeamCode}_${r.awayTeamCode}_${r.dateIso.slice(0, 16)}`)
  );

  for (let i = 0; i < matchHistory.length && result.length < 8; i++) {
    const rec = matchHistory[i];
    const key = `${rec.homeTeamCode}_${rec.awayTeamCode}_${rec.dateIso.slice(0, 16)}`;
    if (coveredKeys.has(key) || savedReplays.some((r) => r.id === rec.id)) continue;

    const home = findAnyTeamByCodeOrId(rec.homeTeamCode, 0);
    const away = findAnyTeamByCodeOrId(rec.awayTeamCode, 1);
    const setHist: Array<[number, number]> =
      rec.setsScore[0] + rec.setsScore[1] >= 2
        ? [
            rec.userWon ? [25, 21] : [20, 25],
            rec.userWon ? [25, 22] : [23, 25],
          ]
        : [rec.userWon ? [15, 12] : [13, 15]];

    result.push(
      buildReplayFromTeamsAndResult({
        id: rec.id,
        dateIso: rec.dateIso,
        mode: rec.mode,
        arenaId: ArenaId.METRO_DOME,
        homeTeam: home,
        awayTeam: away,
        setsScore: rec.setsScore,
        setHistory: setHist,
        userWon: rec.userWon,
        careerAthlete,
        seedOffset: i + 1,
      })
    );
    coveredKeys.add(key);
  }

  if (result.length < 3) {
    const userClub = findAnyTeamByCodeOrId(clubTeamId, 0);
    const rivals = DEFAULT_TEAMS.filter((t) => t.id !== userClub.id);
    const nowMs = Date.now();

    const samples = [
      {
        id: 'archive_career_scrimmage_1',
        dateIso: new Date(nowMs - 3600 * 1000 * 18).toISOString(),
        mode: 'Career Fixture',
        arenaId: ArenaId.METRO_DOME,
        homeTeam: userClub,
        awayTeam: rivals[0] ?? DEFAULT_TEAMS[1],
        setsScore: [2, 1] as [number, number],
        setHistory: [
          [25, 22],
          [21, 25],
          [15, 12],
        ] as Array<[number, number]>,
        userWon: true,
        seedOffset: 1,
      },
      {
        id: 'archive_grand_prix_2',
        dateIso: new Date(nowMs - 3600 * 1000 * 46).toISOString(),
        mode: 'Club Championship',
        arenaId: ArenaId.OLYMPIC_GRAND,
        homeTeam: userClub,
        awayTeam: rivals[1] ?? DEFAULT_TEAMS[2],
        setsScore: [2, 0] as [number, number],
        setHistory: [
          [25, 19],
          [25, 21],
        ] as Array<[number, number]>,
        userWon: true,
        seedOffset: 2,
      },
      {
        id: 'archive_rival_clash_3',
        dateIso: new Date(nowMs - 3600 * 1000 * 78).toISOString(),
        mode: 'Pro Tour Showcase',
        arenaId: ArenaId.COMMUNITY_HALL,
        homeTeam: userClub,
        awayTeam: rivals[2] ?? DEFAULT_TEAMS[3],
        setsScore: [1, 2] as [number, number],
        setHistory: [
          [25, 23],
          [20, 25],
          [13, 15],
        ] as Array<[number, number]>,
        userWon: false,
        seedOffset: 3,
      },
    ];

    for (const s of samples) {
      if (result.length >= 3) break;
      result.push(
        buildReplayFromTeamsAndResult({
          ...s,
          careerAthlete,
          isSampleArchive: true,
        })
      );
    }
  }

  return result;
}

export function extractTacticalMoments(replay: SavedMatchReplay): TacticalMomentEntry[] {
  const frames = replay.frames;
  const maxIdx = Math.max(0, frames.length - 1);
  if (frames.length === 0) return [];

  const homePlayers = replay.finalSnapshot.players.filter((p) => p.teamIndex === 0);
  const server = homePlayers.find((p) => p.courtZone === 1) ?? homePlayers[0];
  const setter =
    homePlayers.find((p) => p.courtZone === 2 || p.courtZone === 3) ??
    homePlayers[1] ??
    homePlayers[0];
  const pinHitter = homePlayers.find((p) => p.courtZone === 4) ?? homePlayers[0];
  const middleBlocker = homePlayers.find((p) => p.courtZone === 3) ?? homePlayers[0];

  const clampIdx = (idx: number) => Math.max(0, Math.min(maxIdx, Math.round(idx)));
  const getApexHeightAt = (idx: number) => {
    const f = frames[clampIdx(idx)];
    return f ? round2(f.ball.y) : 2.65;
  };

  const spikeMarker = replay.highlights.find((h) => h.category === 'SPIKE');
  const blockMarker = replay.highlights.find((h) => h.category === 'BLOCK');
  const aceMarker = replay.highlights.find((h) => h.category === 'ACE');
  const rallyMarker = replay.highlights.find((h) => h.category === 'RALLY');

  const fServe = aceMarker ? aceMarker.frameIndex : clampIdx(maxIdx * 0.08);
  const fSet = spikeMarker ? clampIdx(spikeMarker.frameIndex - 12) : clampIdx(maxIdx * 0.34);
  const fAttack = spikeMarker ? spikeMarker.frameIndex : clampIdx(maxIdx * 0.42);
  const fBlock = blockMarker ? blockMarker.frameIndex : clampIdx(maxIdx * 0.65);
  const fDefense = rallyMarker ? clampIdx(rallyMarker.frameIndex - 14) : clampIdx(maxIdx * 0.84);

  return [
    {
      id: `${replay.id}_tac_serve_seam`,
      frameIndex: fServe,
      leadInFrame: clampIdx(fServe - 10),
      leadOutFrame: clampIdx(fServe + 24),
      phaseLabel: 'SERVE & SEAM PRESSURE',
      title: 'Deep Seam Service Targeting (Z1 → Z5/Z6)',
      zone: 1,
      focusPlayerId: server?.spec.id ?? '',
      ballSpeedKmh: aceMarker?.speedKmh ?? 104,
      contactHeightM: getApexHeightAt(fServe),
      summary:
        'Topspin serve attacks the seam between Zone 5 and Zone 6 receivers, forcing an out-of-system high ball away from the opponent middle quick.',
      category: 'FORMATION',
    },
    {
      id: `${replay.id}_tac_setter_tempo`,
      frameIndex: fSet,
      leadInFrame: clampIdx(fSet - 10),
      leadOutFrame: clampIdx(fAttack + 12),
      phaseLabel: 'IN-SYSTEM DISTRIBUTION',
      title: 'Setter Zone 2/3 Tempo & Pin Isolation',
      zone: setter?.courtZone ?? 2,
      focusPlayerId: setter?.spec.id ?? '',
      ballSpeedKmh: 46,
      contactHeightM: getApexHeightAt(fSet),
      summary:
        'Clean forearm pass into the target pocket holds the opposing middle blocker at Zone 3, opening a 1-on-1 cross-court lane on the left pin.',
      category: 'TRANSITION',
    },
    {
      id: `${replay.id}_tac_attack_apex`,
      frameIndex: fAttack,
      leadInFrame: clampIdx(fAttack - 14),
      leadOutFrame: clampIdx(fAttack + 14),
      phaseLabel: 'POINT-SCORING CONTACT',
      title: 'Left-Pin High Contact Apex & Cross-Court Angle',
      zone: 4,
      focusPlayerId: pinHitter?.spec.id ?? '',
      ballSpeedKmh: spikeMarker?.speedKmh ?? replay.finalSnapshot.lastContactEvent?.speedKmh ?? 109,
      contactHeightM: Math.max(2.85, getApexHeightAt(fAttack)),
      summary:
        'Three-step explosive approach contacts the ball in front of the hitting shoulder above net tape, driving sharp angle past the perimeter digger.',
      category: 'ATTACK_APEX',
    },
    {
      id: `${replay.id}_tac_block_wall`,
      frameIndex: fBlock,
      leadInFrame: clampIdx(fBlock - 14),
      leadOutFrame: clampIdx(fBlock + 16),
      phaseLabel: 'NET BLOCK COORDINATION',
      title: 'Double Block Seal & Over-Net Penetration',
      zone: 3,
      focusPlayerId: middleBlocker?.spec.id ?? '',
      ballSpeedKmh: blockMarker?.speedKmh ?? 89,
      contactHeightM: Math.max(2.75, getApexHeightAt(fBlock)),
      summary:
        'Middle blocker closes laterally to seal the seam alongside the pin blocker while Zone 6 reads around the shadow for tip and off-block coverage.',
      category: 'BLOCK_DEFENSE',
    },
    {
      id: `${replay.id}_tac_backrow_counter`,
      frameIndex: fDefense,
      leadInFrame: clampIdx(fDefense - 8),
      leadOutFrame: clampIdx(fDefense + 24),
      phaseLabel: 'DEFENSIVE TRANSITION',
      title: 'Perimeter Dig Platform to Back-Row Counter',
      zone: 6,
      focusPlayerId:
        homePlayers.find((p) => p.courtZone === 6)?.spec.id ?? homePlayers[0]?.spec.id ?? '',
      ballSpeedKmh: rallyMarker?.speedKmh ?? 96,
      contactHeightM: getApexHeightAt(fDefense),
      summary:
        'Split-step posture absorbs hard-driven velocity upward into the center court, enabling an immediate Zone 6 pipe transition swing.',
      category: 'TRANSITION',
    },
  ];
}
