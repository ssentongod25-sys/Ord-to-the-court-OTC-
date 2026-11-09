import * as THREE from 'three';
import {
  ATTACK_LINE_DIST,
  BALL_RADIUS,
  getCourtHalfDimensions,
  PhysicsStepOptions,
  predictBallLanding,
  solveBallisticArc,
  stepBallPhysics,
} from './BallPhysics';
import { globalWindSystem } from '../environment/WindSystem';
import {
  AIDifficulty,
  AthleteSpec,
  BallState,
  CoachingInsight,
  ContactDebugEvent,
  ControlMode,
  CourtActivityAction,
  CourtActivityEvent,
  CourtFormat,
  DailyChallengeRuntime,
  DailyChallengeSpec,
  DrillFeedback,
  DrillId,
  FacialExpression,
  LandingMark,
  MatchEventBanner,
  MatchRulesConfig,
  MatchSnapshot,
  PlayerInputState,
  PlayerMatchStats,
  PlayerRole,
  PlayerRuntimeState,
  PoseState,
  RallyPhase,
  ReplayFrame,
  ReplayHighlightMarker,
  ServeType,
  TeamSpec,
} from './Types';

export interface SimSoundTrigger {
  type: 'serve_hit' | 'pass' | 'set' | 'spike' | 'block' | 'whistle_short' | 'whistle_point' | 'net_touch' | 'shoe_squeak' | 'crowd_cheer';
  intensity: number;
}

const DIFFICULTY_PROFILE: Record<
  AIDifficulty,
  {
    reactionDelay: number;
    aimScatter: number;
    blockReadChance: number;
    jumpSpikeChance: number;
    serveAggression: number;
    speedFactor: number;
  }
> = {
  [AIDifficulty.BEGINNER]: {
    reactionDelay: 0.34,
    aimScatter: 1.45,
    blockReadChance: 0.2,
    jumpSpikeChance: 0.35,
    serveAggression: 0.15,
    speedFactor: 0.84,
  },
  [AIDifficulty.AMATEUR]: {
    reactionDelay: 0.25,
    aimScatter: 1.1,
    blockReadChance: 0.38,
    jumpSpikeChance: 0.5,
    serveAggression: 0.3,
    speedFactor: 0.9,
  },
  [AIDifficulty.INTERMEDIATE]: {
    reactionDelay: 0.17,
    aimScatter: 0.8,
    blockReadChance: 0.55,
    jumpSpikeChance: 0.68,
    serveAggression: 0.5,
    speedFactor: 0.96,
  },
  [AIDifficulty.ADVANCED]: {
    reactionDelay: 0.11,
    aimScatter: 0.55,
    blockReadChance: 0.72,
    jumpSpikeChance: 0.82,
    serveAggression: 0.68,
    speedFactor: 1.0,
  },
  [AIDifficulty.PROFESSIONAL]: {
    reactionDelay: 0.06,
    aimScatter: 0.35,
    blockReadChance: 0.85,
    jumpSpikeChance: 0.92,
    serveAggression: 0.82,
    speedFactor: 1.04,
  },
  [AIDifficulty.ELITE]: {
    reactionDelay: 0.02,
    aimScatter: 0.18,
    blockReadChance: 0.95,
    jumpSpikeChance: 0.98,
    serveAggression: 0.94,
    speedFactor: 1.07,
  },
};

const EMPTY_INPUT: PlayerInputState = {
  moveX: 0,
  moveZ: 0,
  passPressed: false,
  setPressed: false,
  spikePressed: false,
  jumpPressed: false,
  sprintPressed: false,
  switchPressed: false,
};

function emptyStats(): PlayerMatchStats {
  return {
    points: 0,
    kills: 0,
    attackAttempts: 0,
    aces: 0,
    serveErrors: 0,
    blocks: 0,
    digs: 0,
    assists: 0,
  };
}

/**
 * Returns home formation (x, z) coordinates for FIVB Zones 1..6.
 * Team 0 is on X in [-9, 0] facing +X.
 * Team 1 is on X in [0, +9] facing -X.
 */
export function getZoneFormationPosition(
  teamIndex: 0 | 1,
  zone: 1 | 2 | 3 | 4 | 5 | 6,
  isServingTeam: boolean,
  isServer: boolean,
  courtFormat: CourtFormat = 'INDOOR_6V6'
): { x: number; z: number } {
  const signX = teamIndex === 0 ? -1 : 1;
  const rightSignZ = teamIndex === 0 ? 1 : -1;

  if (courtFormat === 'BEACH_2V2') {
    if (isServingTeam && isServer && zone === 1) {
      return { x: signX * 8.65, z: rightSignZ * 1.85 };
    }
    if (zone === 1) {
      return { x: signX * (isServingTeam ? 5.2 : 5.4), z: rightSignZ * 1.95 };
    }
    // Zone 2 partner (net blocker when serving, side-by-side sand receiver when receiving)
    return {
      x: signX * (isServingTeam ? 1.15 : 5.2),
      z: isServingTeam ? 0 : -rightSignZ * 1.95,
    };
  }

  if (isServingTeam && isServer && zone === 1) {
    return { x: signX * 9.65, z: rightSignZ * 2.2 };
  }

  switch (zone) {
    case 1: // Back-Right
      return { x: signX * (isServingTeam ? 6.4 : 6.8), z: rightSignZ * 2.65 };
    case 2: // Front-Right
      return { x: signX * (isServingTeam ? 1.55 : 2.35), z: rightSignZ * 2.85 };
    case 3: // Front-Center
      return { x: signX * (isServingTeam ? 1.35 : 2.15), z: 0 };
    case 4: // Front-Left
      return { x: signX * (isServingTeam ? 1.55 : 2.35), z: -rightSignZ * 2.85 };
    case 5: // Back-Left
      return { x: signX * (isServingTeam ? 6.2 : 6.4), z: -rightSignZ * 2.65 };
    case 6: // Back-Center
    default:
      return { x: signX * (isServingTeam ? 7.2 : 7.5), z: 0 };
  }
}

export function isFrontRowZone(zone: 1 | 2 | 3 | 4 | 5 | 6): boolean {
  return zone === 2 || zone === 3 || zone === 4;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function approachScalar(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function analyzeMatchCoachingReport(
  players: PlayerRuntimeState[],
  teamIndex: 0 | 1,
  attackZones: Array<'LEFT' | 'CENTER' | 'RIGHT'>
): CoachingInsight[] {
  const myTeam = players.filter((p) => p.teamIndex === teamIndex);
  const oppTeam = players.filter((p) => p.teamIndex !== teamIndex);

  const myKills = myTeam.reduce((s, p) => s + p.stats.kills, 0);
  const myAttackAttempts = myTeam.reduce((s, p) => s + p.stats.attackAttempts, 0);
  const myAces = myTeam.reduce((s, p) => s + p.stats.aces, 0);
  const myServeErrors = myTeam.reduce((s, p) => s + p.stats.serveErrors, 0);
  const myBlocks = myTeam.reduce((s, p) => s + p.stats.blocks, 0);
  const myDigs = myTeam.reduce((s, p) => s + p.stats.digs, 0);
  const oppKills = oppTeam.reduce((s, p) => s + p.stats.kills, 0);

  const insights: CoachingInsight[] = [];

  if (myServeErrors >= 2 && myServeErrors > myAces) {
    insights.push({
      area: 'Serving',
      severity: 'FOCUS',
      summary: 'High service error rate — time your jump-serve strike inside the gold apex window or mix in float serves.',
      metricLabel: `${myAces} Aces / ${myServeErrors} Errors`,
      recommendedDrillId: 'serve_targets',
    });
  } else if (myAces >= 2) {
    insights.push({
      area: 'Serving',
      severity: 'STRENGTH',
      summary: 'Strong service pressure disrupted opponent first-ball side-out rhythm.',
      metricLabel: `${myAces} Service Aces`,
      recommendedDrillId: 'serve_targets',
    });
  }

  const hitPct = myAttackAttempts > 0 ? Math.round((myKills / myAttackAttempts) * 100) : 0;
  if (myAttackAttempts >= 3 && hitPct < 38) {
    insights.push({
      area: 'Attacking',
      severity: 'FOCUS',
      summary: 'Attack efficiency below 38% — initiate your jump slightly earlier and aim cross-court away from the double block.',
      metricLabel: `${myKills}/${myAttackAttempts} Kills (${hitPct}%)`,
      recommendedDrillId: 'spike_timing',
    });
  } else if (myKills >= 3) {
    insights.push({
      area: 'Attacking',
      severity: 'STRENGTH',
      summary: 'Crisp pin & quick attack execution converting high-percentage swings.',
      metricLabel: `${myKills} Kills (${hitPct}% Eff)`,
      recommendedDrillId: 'spike_timing',
    });
  }

  if (attackZones.length >= 4) {
    const counts = { LEFT: 0, CENTER: 0, RIGHT: 0 };
    attackZones.forEach((z) => {
      counts[z] += 1;
    });
    const maxZone = Math.max(counts.LEFT, counts.CENTER, counts.RIGHT);
    const ratio = Math.round((maxZone / attackZones.length) * 100);
    if (ratio >= 72) {
      insights.push({
        area: 'Shot Variety',
        severity: 'FOCUS',
        summary: 'Predictable set distribution allowed opponent blockers to pre-shift — vary quick middle and opposite sets.',
        metricLabel: `${ratio}% Same Attack Zone`,
        recommendedDrillId: 'setter_precision',
      });
    }
  }

  if (oppKills >= 3 && myBlocks === 0) {
    insights.push({
      area: 'Blocking',
      severity: 'FOCUS',
      summary: 'Opposing hitters found open seams at the net — track the setter and jump as the hitter begins arm swing.',
      metricLabel: `${myBlocks} Blocks vs ${oppKills} Opp Kills`,
      recommendedDrillId: 'net_blocking',
    });
  } else if (myBlocks >= 2) {
    insights.push({
      area: 'Blocking',
      severity: 'STRENGTH',
      summary: 'Disciplined net wall sealed cross-court lanes and generated point-scoring roofs.',
      metricLabel: `${myBlocks} Stuff Blocks`,
      recommendedDrillId: 'net_blocking',
    });
  }

  if (insights.length === 0) {
    insights.push({
      area: 'Passing & Defense',
      severity: myDigs >= 2 ? 'STRENGTH' : 'FOCUS',
      summary:
        myDigs >= 2
          ? 'Solid back-court platform kept rallies alive for transition counter-attacks.'
          : 'Square your platform behind incoming serves early to feed in-system sets to Zone 2/3.',
      metricLabel: `${myDigs} Digs Recorded`,
      recommendedDrillId: 'serve_receive',
    });
  }

  return insights.slice(0, 3);
}

export class VolleySim {
  public teams: [TeamSpec, TeamSpec];
  public rules: MatchRulesConfig;
  public controlMode: ControlMode;
  public difficulty: AIDifficulty;
  public careerPlayerId: string | null = null;
  public activeDrill: DrillId | null = null;
  public dailyChallenge: DailyChallengeRuntime | null = null;

  public phase: RallyPhase = RallyPhase.PRE_SERVE;
  public scores: [number, number] = [0, 0];
  public setsWon: [number, number] = [0, 0];
  public setHistory: Array<[number, number]> = [];
  public currentSet = 1;
  public servingTeam: 0 | 1 = 0;
  public timeoutsRemaining: [number, number] = [2, 2];
  public subsRemaining: [number, number] = [6, 6];
  public winnerTeam: 0 | 1 | null = null;

  public players: PlayerRuntimeState[] = [];
  public benchPlayers: [AthleteSpec[], AthleteSpec[]] = [[], []];
  public controlledPlayerIds: [string, string | null] = ['', null];
  public autoSwitchEnabled: boolean = true;

  public ball: BallState;
  public serveAim = { x: 6.2, z: 0, type: ServeType.FLOAT, tossProgress: 0 };

  public banner: MatchEventBanner | null = null;
  public commentaryLine = 'Players take the court for opening serve.';
  public landingMark: LandingMark | null = null;
  public drillFeedback: DrillFeedback | null = null;

  public replayBuffer: ReplayFrame[] = [];
  public highlights: ReplayHighlightMarker[] = [];
  public soundQueue: SimSoundTrigger[] = [];
  public teamChemistry: [number, number] = [78, 78];
  public assistLevel: 'assisted' | 'semi' | 'manual' = 'semi';
  public lastContactEvent: ContactDebugEvent | null = null;
  public courtActivityLog: CourtActivityEvent[] = [];

  private phaseTimer = 0;
  private activitySeq = 1;
  private rallyTouchHistory: Array<{ playerId: string; team: 0 | 1; action: 'serve' | 'pass' | 'set' | 'attack' | 'block' }> = [];
  private attackZoneHistory: [Array<'LEFT' | 'CENTER' | 'RIGHT'>, Array<'LEFT' | 'CENTER' | 'RIGHT'>] = [[], []];
  private bannerCounter = 1;
  private aiReactionTimer = 0;
  private commentaryHistory: string[] = [];

  constructor(
    teamHome: TeamSpec,
    teamAway: TeamSpec,
    rules: MatchRulesConfig,
    controlMode: ControlMode = '1P_VS_AI',
    difficulty: AIDifficulty = AIDifficulty.INTERMEDIATE,
    options?: {
      careerPlayerId?: string;
      drillId?: DrillId;
      dailyChallenge?: DailyChallengeSpec;
      teamChemistry?: [number, number];
      assistLevel?: 'assisted' | 'semi' | 'manual';
    }
  ) {
    this.teams = [teamHome, teamAway];
    this.rules = { ...rules, courtFormat: rules.courtFormat ?? 'INDOOR_6V6' };
    if (this.rules.courtFormat === 'BEACH_2V2') {
      this.rules.enableLibero = false;
    }
    this.controlMode = controlMode;
    this.difficulty = difficulty;
    this.careerPlayerId = options?.careerPlayerId ?? null;
    this.activeDrill = options?.drillId ?? null;
    if (options?.teamChemistry) {
      this.teamChemistry = [options.teamChemistry[0], options.teamChemistry[1]];
    }
    if (options?.assistLevel) {
      this.assistLevel = options.assistLevel;
    }

    this.ball = this.createInitialBallState();
    this.initializeRosters();
    this.setupRallyFormation(true);

    if (this.activeDrill) {
      this.initializeDrillState(this.activeDrill);
    }
    if (options?.dailyChallenge) {
      this.initializeDailyChallengeState(options.dailyChallenge);
    }
  }

  public get courtFormat(): CourtFormat {
    return this.rules.courtFormat ?? 'INDOOR_6V6';
  }

  private get physicsOpts(): PhysicsStepOptions {
    return {
      courtFormat: this.courtFormat,
      config: this.rules.physicsConfig,
    };
  }

  private recordContactDebug(label: string): void {
    const spinMag = Math.hypot(this.ball.spinX, this.ball.spinY, this.ball.spinZ);
    const speedKmh = Math.round(Math.hypot(this.ball.vx, this.ball.vy, this.ball.vz) * 3.6);
    this.ball.lastSpeedKmh = speedKmh;
    this.lastContactEvent = {
      x: this.ball.x,
      y: this.ball.y,
      z: this.ball.z,
      label,
      speedKmh,
      spinRadS: Number(spinMag.toFixed(1)),
      timestamp: Date.now(),
    };
  }

  private recordCourtActivity(
    p: PlayerRuntimeState,
    action: CourtActivityAction,
    detailLabel: string,
    targetX?: number,
    targetZ?: number
  ): void {
    const rightSignZ = p.teamIndex === 0 ? 1 : -1;
    const relZ = p.z * rightSignZ;
    let zone: 1 | 2 | 3 | 4 | 5 | 6 = 6;

    if (this.courtFormat === 'BEACH_2V2') {
      zone = relZ >= 0 ? 1 : 2;
    } else if (Math.abs(p.x) < ATTACK_LINE_DIST + 0.15) {
      zone = relZ > 1.45 ? 2 : relZ < -1.45 ? 4 : 3;
    } else {
      zone = relZ > 1.45 ? 1 : relZ < -1.45 ? 5 : 6;
    }

    const speedKmh =
      this.ball.lastSpeedKmh > 0
        ? this.ball.lastSpeedKmh
        : Math.round(Math.hypot(this.ball.vx, this.ball.vy, this.ball.vz) * 3.6);

    this.courtActivityLog.push({
      id: `live_act_${this.currentSet}_${this.activitySeq++}`,
      action,
      detailLabel,
      playerId: p.spec.id,
      playerName: `${p.spec.firstName} ${p.spec.lastName}`,
      jerseyNumber: p.spec.jerseyNumber,
      role: p.spec.role,
      teamIndex: p.teamIndex,
      x: Number(p.x.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      targetX: targetX !== undefined ? Number(targetX.toFixed(2)) : undefined,
      targetZ: targetZ !== undefined ? Number(targetZ.toFixed(2)) : undefined,
      zone,
      speedKmh,
      outcome: 'IN_PLAY',
      setNumber: this.currentSet,
      rallyScore: [this.scores[0], this.scores[1]],
    });

    if (this.courtActivityLog.length > 160) {
      this.courtActivityLog.shift();
    }
  }

  private createInitialBallState(): BallState {
    return {
      x: -9.65,
      y: 1.35,
      z: 2.2,
      vx: 0,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinY: 0,
      spinZ: 0,
      isFloatServe: false,
      floatPhase: 0,
      lastTouchTeam: null,
      lastTouchPlayerId: null,
      contactsOnCurrentSide: 0,
      crossedNetSinceTouch: false,
      inPlay: false,
      lastSpeedKmh: 0,
    };
  }

  private initializeRosters(): void {
    this.players = [];
    this.benchPlayers = [[], []];

    if (this.courtFormat === 'BEACH_2V2') {
      this.subsRemaining = [0, 0];
      for (let t = 0 as 0 | 1; t <= 1; t = (t + 1) as 0 | 1) {
        const nonLiberos = this.teams[t].roster.filter((r) => r.role !== PlayerRole.LIBERO);
        const pool = nonLiberos.length >= 2 ? nonLiberos : this.teams[t].roster;
        let duo: AthleteSpec[] = [];
        if (t === 0 && this.careerPlayerId) {
          const careerSpec = this.teams[0].roster.find((r) => r.id === this.careerPlayerId);
          if (careerSpec) duo.push(careerSpec);
        }
        const preferred = [
          pool.find((r) => r.role === PlayerRole.OUTSIDE_HITTER && !duo.includes(r)),
          pool.find((r) => r.role === PlayerRole.OPPOSITE && !duo.includes(r)),
          ...pool.filter((r) => !duo.includes(r)),
        ].filter(Boolean) as AthleteSpec[];
        for (const cand of preferred) {
          if (duo.length >= 2) break;
          if (!duo.some((d) => d.id === cand.id)) duo.push(cand);
        }

        duo.slice(0, 2).forEach((spec, idx) => {
          const zone = (idx + 1) as 1 | 2;
          const pos = getZoneFormationPosition(
            t,
            zone,
            t === this.servingTeam,
            zone === 1 && t === this.servingTeam,
            'BEACH_2V2'
          );
          this.players.push({
            spec,
            teamIndex: t,
            courtZone: zone,
            isLiberoOnCourt: false,
            x: pos.x,
            y: 0,
            z: pos.z,
            vx: 0,
            vy: 0,
            vz: 0,
            facingYaw: t === 0 ? Math.PI / 2 : -Math.PI / 2,
            pose: PoseState.IDLE,
            poseTimer: 0,
            expression: 'CONCENTRATION',
            jumpPrepTimer: 0,
            landRecoveryTimer: 0,
            staminaCurrent: 100,
            actionCooldown: 0,
            callMineTimer: 0,
            stats: emptyStats(),
          });
        });
      }
      this.assignDefaultControlledPlayers();
      return;
    }

    for (let t = 0 as 0 | 1; t <= 1; t = (t + 1) as 0 | 1) {
      const roster = this.teams[t].roster;
      const starters = roster.slice(0, 6);
      this.benchPlayers[t] = roster.slice(6);

      starters.forEach((spec, idx) => {
        const zone = (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6;
        const pos = getZoneFormationPosition(t, zone, t === this.servingTeam, zone === 1 && t === this.servingTeam, 'INDOOR_6V6');
        this.players.push({
          spec,
          teamIndex: t,
          courtZone: zone,
          isLiberoOnCourt: spec.role === PlayerRole.LIBERO,
          x: pos.x,
          y: 0,
          z: pos.z,
          vx: 0,
          vy: 0,
          vz: 0,
          facingYaw: t === 0 ? Math.PI / 2 : -Math.PI / 2,
          pose: PoseState.IDLE,
          poseTimer: 0,
          expression: 'CONCENTRATION',
          jumpPrepTimer: 0,
          landRecoveryTimer: 0,
          staminaCurrent: 100,
          actionCooldown: 0,
          callMineTimer: 0,
          stats: emptyStats(),
        });
      });

      this.applyAutoLiberoSwap(t);
    }

    this.assignDefaultControlledPlayers();
  }

  private applyAutoLiberoSwap(teamIndex: 0 | 1): void {
    if (!this.rules.enableLibero || this.courtFormat === 'BEACH_2V2') return;
    const teamPlayers = this.players.filter((p) => p.teamIndex === teamIndex);
    const bench = this.benchPlayers[teamIndex];

    const frontLibero = teamPlayers.find(
      (p) => p.spec.role === PlayerRole.LIBERO && isFrontRowZone(p.courtZone)
    );
    if (frontLibero) {
      const benchMbIdx = bench.findIndex((b) => b.role === PlayerRole.MIDDLE_BLOCKER);
      if (benchMbIdx >= 0) {
        const mbSpec = bench[benchMbIdx];
        bench[benchMbIdx] = frontLibero.spec;
        frontLibero.spec = mbSpec;
        frontLibero.isLiberoOnCourt = false;
      }
    }

    const liberoOnCourt = teamPlayers.some((p) => p.spec.role === PlayerRole.LIBERO);
    if (!liberoOnCourt) {
      const benchLibIdx = bench.findIndex((b) => b.role === PlayerRole.LIBERO);
      if (benchLibIdx >= 0) {
        const backRowMb = teamPlayers.find(
          (p) =>
            p.spec.role === PlayerRole.MIDDLE_BLOCKER &&
            !isFrontRowZone(p.courtZone) &&
            !(this.servingTeam === teamIndex && p.courtZone === 1) &&
            p.spec.id !== this.careerPlayerId
        );
        if (backRowMb) {
          const libSpec = bench[benchLibIdx];
          bench[benchLibIdx] = backRowMb.spec;
          backRowMb.spec = libSpec;
          backRowMb.isLiberoOnCourt = true;
        }
      }
    }
  }

  public rotateTeamClockwise(teamIndex: 0 | 1): void {
    if (this.courtFormat === 'BEACH_2V2') {
      // Official FIVB Beach rule: 2 teammates alternate serving order (Zone 1 <-> Zone 2) on side-out
      for (const p of this.players) {
        if (p.teamIndex === teamIndex) {
          p.courtZone = p.courtZone === 1 ? 2 : 1;
        }
      }
      return;
    }

    const nextZoneMap: Record<1 | 2 | 3 | 4 | 5 | 6, 1 | 2 | 3 | 4 | 5 | 6> = {
      2: 1,
      3: 2,
      4: 3,
      5: 4,
      6: 5,
      1: 6,
    };

    for (const p of this.players) {
      if (p.teamIndex === teamIndex) {
        p.courtZone = nextZoneMap[p.courtZone];
      }
    }
    this.applyAutoLiberoSwap(teamIndex);
  }

  private assignDefaultControlledPlayers(): void {
    if (this.controlMode === 'CAREER_LOCK' && this.careerPlayerId) {
      const found = this.players.find((p) => p.spec.id === this.careerPlayerId);
      if (found) {
        this.controlledPlayerIds[0] = found.spec.id;
        return;
      }
    }

    const homePlayers = this.players.filter((p) => p.teamIndex === 0);
    if (this.servingTeam === 0) {
      const server = homePlayers.find((p) => p.courtZone === 1) ?? homePlayers[0];
      this.controlledPlayerIds[0] = server.spec.id;
    } else {
      const receiver = homePlayers.find((p) => p.courtZone === 6) ?? homePlayers[0];
      this.controlledPlayerIds[0] = receiver.spec.id;
    }

    if (this.controlMode === '2P_LOCAL') {
      const awayPlayers = this.players.filter((p) => p.teamIndex === 1);
      if (this.servingTeam === 1) {
        const server = awayPlayers.find((p) => p.courtZone === 1) ?? awayPlayers[0];
        this.controlledPlayerIds[1] = server.spec.id;
      } else {
        const receiver = awayPlayers.find((p) => p.courtZone === 6) ?? awayPlayers[0];
        this.controlledPlayerIds[1] = receiver.spec.id;
      }
    } else {
      this.controlledPlayerIds[1] = null;
    }
  }

  private setupRallyFormation(whistle = false): void {
    this.phase = RallyPhase.PRE_SERVE;
    this.phaseTimer = 0;
    this.rallyTouchHistory = [];
    this.aiReactionTimer = 0.65;

    for (const p of this.players) {
      const isServing = p.teamIndex === this.servingTeam;
      const isServer = isServing && p.courtZone === 1;
      const pos = getZoneFormationPosition(p.teamIndex, p.courtZone, isServing, isServer, this.courtFormat);
      p.x = pos.x;
      p.y = 0;
      p.z = pos.z;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.pose = isServer ? PoseState.SERVE_READY : PoseState.IDLE;
      p.poseTimer = 0;
      p.expression = 'CONCENTRATION';
      p.jumpPrepTimer = 0;
      p.landRecoveryTimer = 0;
      p.callMineTimer = 0;
      p.facingYaw = p.teamIndex === 0 ? Math.PI / 2 : -Math.PI / 2;
      p.staminaCurrent = Math.min(100, p.staminaCurrent + 4);
    }

    this.assignDefaultControlledPlayers();

    const server = this.getServerPlayer();
    const targetSignX = this.servingTeam === 0 ? 1 : -1;
    this.serveAim = {
      x: targetSignX * (this.courtFormat === 'BEACH_2V2' ? 5.4 : 6.3),
      z: 0,
      type: ServeType.FLOAT,
      tossProgress: 0,
    };

    if (server) {
      const frontOffset = this.servingTeam === 0 ? 0.42 : -0.42;
      this.ball = {
        ...this.createInitialBallState(),
        x: server.x + frontOffset,
        y: server.spec.heightMeters * 0.68,
        z: server.z,
        inPlay: false,
      };
    }

    if (whistle) {
      this.soundQueue.push({ type: 'whistle_short', intensity: 0.7 });
    }
  }

  public getServerPlayer(): PlayerRuntimeState | undefined {
    return this.players.find(
      (p) => p.teamIndex === this.servingTeam && p.courtZone === 1
    );
  }

  public requestTimeout(teamIndex: 0 | 1): boolean {
    if (this.phase !== RallyPhase.PRE_SERVE && this.phase !== RallyPhase.POINT_SCORED) {
      return false;
    }
    if (this.timeoutsRemaining[teamIndex] <= 0) return false;
    this.timeoutsRemaining[teamIndex] -= 1;
    this.phase = RallyPhase.TIMEOUT;
    this.phaseTimer = 3.0;
    for (const p of this.players) {
      if (p.teamIndex === teamIndex) {
        p.staminaCurrent = Math.min(100, p.staminaCurrent + 22);
      }
    }
    this.emitBanner(
      'TEAM TIME-OUT',
      `${this.teams[teamIndex].name} (${this.timeoutsRemaining[teamIndex]} remaining)`,
      null
    );
    this.setCommentary(`Coach calls a tactical 30-second time-out for ${this.teams[teamIndex].name}.`);
    this.soundQueue.push({ type: 'whistle_short', intensity: 0.9 });
    return true;
  }

  public substitutePlayer(teamIndex: 0 | 1, courtPlayerId: string, benchPlayerId: string): boolean {
    if (this.subsRemaining[teamIndex] <= 0) return false;
    const courtPlayer = this.players.find((p) => p.teamIndex === teamIndex && p.spec.id === courtPlayerId);
    const benchIdx = this.benchPlayers[teamIndex].findIndex((b) => b.id === benchPlayerId);
    if (!courtPlayer || benchIdx < 0) return false;

    const incoming = this.benchPlayers[teamIndex][benchIdx];
    this.benchPlayers[teamIndex][benchIdx] = courtPlayer.spec;
    courtPlayer.spec = incoming;
    courtPlayer.isLiberoOnCourt = incoming.role === PlayerRole.LIBERO;
    courtPlayer.staminaCurrent = 100;
    this.subsRemaining[teamIndex] -= 1;

    this.emitBanner(
      'SUBSTITUTION',
      `#${incoming.jerseyNumber} ${incoming.lastName} enters for ${this.teams[teamIndex].shortCode}`,
      null
    );
    return true;
  }

  private initializeDrillState(drill: DrillId): void {
    this.servingTeam = 0;
    this.setupRallyFormation(false);

    switch (drill) {
      case 'serve_targets':
        this.drillFeedback = {
          grade: 'GOOD',
          headline: 'Serve Target Precision Drill',
          tip: 'Aim with A/D & W/S toward the glowing target zone on the opponent court, then press J (Float), K (Topspin), or Space -> L (Jump Serve).',
          streak: 0,
          completedCount: 0,
          targetCount: 5,
          targetZone: { x: 6.8, z: -2.6, radius: 1.65 },
        };
        break;
      case 'serve_receive':
        this.servingTeam = 1;
        this.setupRallyFormation(false);
        this.drillFeedback = {
          grade: 'GOOD',
          headline: 'Serve-Receive Platform Drill',
          tip: 'Move behind the incoming serve with WASD and press J (Bump Pass) cleanly toward your Setter at the net.',
          streak: 0,
          completedCount: 0,
          targetCount: 5,
          targetZone: { x: -1.1, z: 1.4, radius: 1.7 },
        };
        break;
      case 'setter_precision':
        this.servingTeam = 1;
        this.setupRallyFormation(false);
        this.drillFeedback = {
          grade: 'GOOD',
          headline: 'Setter Tactical Distribution Drill',
          tip: 'Position at the net and press K + directional WASD on the 2nd contact to deliver crisp outside, quick middle, or opposite sets.',
          streak: 0,
          completedCount: 0,
          targetCount: 5,
        };
        break;
      case 'spike_timing':
        this.servingTeam = 1;
        this.setupRallyFormation(false);
        this.drillFeedback = {
          grade: 'GOOD',
          headline: 'Power Spike Approach & Timing',
          tip: 'Wait for your Setter to lift the ball, press Space to jump, and press L at the peak of your jump while aiming cross-court or line.',
          streak: 0,
          completedCount: 0,
          targetCount: 5,
          targetZone: { x: 5.5, z: 2.5, radius: 2.1 },
        };
        break;
      case 'net_blocking':
        this.servingTeam = 0;
        this.setupRallyFormation(false);
        this.drillFeedback = {
          grade: 'GOOD',
          headline: 'Front-Row Net Blocking Read',
          tip: 'Track the opposing setter and press Space near the net just as the attacker swings to seal the seam and roof the spike.',
          streak: 0,
          completedCount: 0,
          targetCount: 5,
        };
        break;
      case 'free_practice':
      default:
        this.drillFeedback = {
          grade: 'GOOD',
          headline: 'Free Practice & Scrimmage',
          tip: 'Open rally scrimmage with unlimited reps and live trajectory landing indicators.',
          streak: 0,
          completedCount: 0,
          targetCount: 99,
        };
        break;
    }
  }

  private slotCareerPlayerIntoZone(targetZone: 1 | 2 | 3 | 4 | 5 | 6): void {
    if (!this.careerPlayerId) return;
    const careerP = this.players.find((p) => p.teamIndex === 0 && p.spec.id === this.careerPlayerId);
    const zoneHolder = this.players.find((p) => p.teamIndex === 0 && p.courtZone === targetZone);
    if (careerP && zoneHolder && careerP !== zoneHolder) {
      const prevZone = careerP.courtZone;
      careerP.courtZone = targetZone;
      zoneHolder.courtZone = prevZone;
    }
  }

  private initializeDailyChallengeState(spec: DailyChallengeSpec): void {
    this.dailyChallenge = {
      spec,
      timeRemainingSec: spec.timeLimitSec,
      progress: 0,
      bestStreak: 0,
      status: 'ACTIVE',
    };

    if (spec.type === 'serve_streak') {
      this.servingTeam = 0;
      this.slotCareerPlayerIntoZone(1);
      this.dailyChallenge.targetZone = { x: 6.4, z: -2.2, radius: 1.75 };
      this.setupRallyFormation(false);
    } else if (spec.type === 'block_blitz') {
      this.servingTeam = 0;
      this.slotCareerPlayerIntoZone(3);
      this.setupRallyFormation(false);
    } else if (spec.type === 'receive_streak') {
      this.servingTeam = 1;
      this.slotCareerPlayerIntoZone(6);
      this.dailyChallenge.targetZone = { x: -1.15, z: 1.25, radius: 1.85 };
      this.setupRallyFormation(false);
    } else if (spec.type === 'setter_clinic') {
      this.servingTeam = 1;
      this.slotCareerPlayerIntoZone(2);
      this.setupRallyFormation(false);
    } else if (spec.type === 'spike_streak') {
      this.servingTeam = 1;
      this.slotCareerPlayerIntoZone(4);
      this.dailyChallenge.targetZone = { x: 5.6, z: 2.3, radius: 2.15 };
      this.setupRallyFormation(false);
    } else if (spec.type === 'clutch_comeback') {
      this.rules.setsToWin = 3;
      this.rules.decidingSetPoints = 15;
      this.currentSet = 5;
      this.setsWon = [2, 2];
      this.scores = [11, 13];
      this.servingTeam = 1;
      this.setupRallyFormation(false);
    }
  }

  private recordDailyProgressHit(): void {
    if (!this.dailyChallenge || this.dailyChallenge.status !== 'ACTIVE') return;
    this.dailyChallenge.progress += 1;
    this.dailyChallenge.bestStreak = Math.max(
      this.dailyChallenge.bestStreak,
      this.dailyChallenge.progress
    );
    if (this.dailyChallenge.progress >= this.dailyChallenge.spec.targetCount) {
      this.dailyChallenge.status = 'COMPLETED';
      this.winnerTeam = 0;
      this.phase = RallyPhase.MATCH_OVER;
      this.soundQueue.push({ type: 'whistle_point', intensity: 1.0 });
      this.soundQueue.push({ type: 'crowd_cheer', intensity: 1.0 });
      this.emitBanner(
        'DAILY CHALLENGE COMPLETE',
        `${this.dailyChallenge.spec.title} · +${this.dailyChallenge.spec.rewardVP} VP`,
        0
      );
    }
  }

  private recordDailyMissIfApplicable(): void {
    if (!this.dailyChallenge || this.dailyChallenge.status !== 'ACTIVE') return;
    if (this.dailyChallenge.spec.resetOnMiss && this.dailyChallenge.progress > 0) {
      this.dailyChallenge.progress = 0;
      this.emitBanner('STREAK RESET', 'Missed target zone — streak back to 0', 1);
    }
  }

  /**
   * Main deterministic simulation step (run at ~60Hz).
   */
  public step(
    dtRaw: number,
    inputTeam0: PlayerInputState = EMPTY_INPUT,
    inputTeam1: PlayerInputState = EMPTY_INPUT
  ): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));

    if (this.landingMark) {
      this.landingMark.age += dt;
      if (this.landingMark.age > 3.2) {
        this.landingMark = null;
      }
    }

    if (this.phase === RallyPhase.MATCH_OVER) {
      this.updatePoseTimers(dt);
      return;
    }

    // Tick Daily Challenge Countdown Timer
    if (this.dailyChallenge && this.dailyChallenge.status === 'ACTIVE') {
      this.dailyChallenge.timeRemainingSec = Math.max(
        0,
        this.dailyChallenge.timeRemainingSec - dt
      );
      if (this.dailyChallenge.timeRemainingSec <= 0) {
        this.dailyChallenge.status = 'FAILED';
        this.winnerTeam = 1;
        this.phase = RallyPhase.MATCH_OVER;
        this.soundQueue.push({ type: 'whistle_point', intensity: 0.95 });
        this.emitBanner(
          'TIME EXPIRED',
          `${this.dailyChallenge.spec.title} · Try Again`,
          1
        );
        return;
      }
    }

    if (this.phase === RallyPhase.TIMEOUT) {
      this.phaseTimer -= dt;
      this.updatePoseTimers(dt);
      if (this.phaseTimer <= 0) {
        this.setupRallyFormation(true);
      }
      return;
    }

    if (this.phase === RallyPhase.POINT_SCORED) {
      this.phaseTimer -= dt;
      if (this.ball.inPlay) {
        stepBallPhysics(this.ball, this.rules.netHeightMeters, dt, this.physicsOpts);
      }
      this.updatePoseTimers(dt);
      if (this.phaseTimer <= 0) {
        if (this.activeDrill) {
          this.resetDrillRep();
        } else if (this.dailyChallenge && this.dailyChallenge.spec.type !== 'clutch_comeback') {
          this.resetDailyChallengeRep();
        } else {
          this.setupRallyFormation(true);
        }
      }
      return;
    }

    // Handle manual player switch button
    if (inputTeam0.switchPressed && this.controlMode !== 'CAREER_LOCK') {
      this.cycleControlledPlayer(0);
    }
    if (inputTeam1.switchPressed && this.controlMode === '2P_LOCAL') {
      this.cycleControlledPlayer(1);
    }

    // Phase: PRE_SERVE or SERVE_TOSS
    if (this.phase === RallyPhase.PRE_SERVE || this.phase === RallyPhase.SERVE_TOSS) {
      this.stepServePhase(dt, inputTeam0, inputTeam1);
      this.updatePoseTimers(dt);
      this.recordReplayFrame();
      return;
    }

    // Phase: IN_PLAY
    if (this.phase === RallyPhase.IN_PLAY) {
      const windVec = globalWindSystem.getWindAt(
        new THREE.Vector3(this.ball.x, this.ball.y, this.ball.z),
        Date.now() / 1000
      );
      const stepOpts = {
        ...this.physicsOpts,
        wind: { x: windVec.x, y: windVec.y, z: windVec.z },
      };
      const physEvents = stepBallPhysics(this.ball, this.rules.netHeightMeters, dt, stepOpts);

      if (physEvents.hitNetCord || physEvents.hitNetMesh) {
        this.soundQueue.push({ type: 'net_touch', intensity: 0.65 });
      }

      if (physEvents.crossedNetToTeam !== null) {
        // Reset contact count when ball crosses net legally
        this.ball.contactsOnCurrentSide = 0;
        this.autoSwitchToBestDefender(physEvents.crossedNetToTeam);
      }

      if (physEvents.antennaFault) {
        const faultTeam = this.ball.lastTouchTeam ?? 0;
        const winTeam = faultTeam === 0 ? 1 : 0;
        this.awardPoint(winTeam, 'ANTENNA / CROSSING FAULT', `${this.teams[faultTeam].shortCode} ball crossed outside antenna`);
        return;
      }

      if (physEvents.hitFloor) {
        this.resolveFloorContact(physEvents.isInBounds);
        return;
      }

      // Move players & evaluate contacts
      this.stepAllPlayersInPlay(dt, inputTeam0, inputTeam1);
      this.recordReplayFrame();
    }
  }

  public setAutoSwitch(enabled: boolean): void {
    this.autoSwitchEnabled = enabled;
  }

  public switchToPlayerId(teamIndex: 0 | 1, playerId: string): void {
    const p = this.players.find((pl) => pl.teamIndex === teamIndex && pl.spec.id === playerId);
    if (p) {
      this.controlledPlayerIds[teamIndex] = p.spec.id;
    }
  }

  public switchToPlayerIndex(teamIndex: 0 | 1, playerIndex: number): void {
    const teamPlayers = this.players.filter((p) => p.teamIndex === teamIndex);
    if (playerIndex >= 0 && playerIndex < teamPlayers.length) {
      this.controlledPlayerIds[teamIndex] = teamPlayers[playerIndex].spec.id;
    }
  }

  public switchToNearestPlayerToBall(teamIndex: 0 | 1): void {
    let best: PlayerRuntimeState | null = null;
    let minDist = Infinity;
    for (const p of this.players) {
      if (p.teamIndex !== teamIndex) continue;
      const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
      if (d < minDist) {
        minDist = d;
        best = p;
      }
    }
    if (best) {
      this.controlledPlayerIds[teamIndex] = best.spec.id;
    }
  }

  public cycleControlledPlayer(teamIndex: 0 | 1): void {
    const teamPlayers = this.players.filter((p) => p.teamIndex === teamIndex);
    const currentId = this.controlledPlayerIds[teamIndex];
    const idx = teamPlayers.findIndex((p) => p.spec.id === currentId);
    const next = teamPlayers[(idx + 1) % teamPlayers.length];
    if (next) {
      this.controlledPlayerIds[teamIndex] = next.spec.id;
    }
  }

  private autoSwitchToBestDefender(teamIndex: 0 | 1): void {
    if (!this.autoSwitchEnabled) return;
    if (teamIndex === 0 && (this.controlMode === 'AI_VS_AI' || this.controlMode === 'CAREER_LOCK')) return;
    if (teamIndex === 1 && this.controlMode !== '2P_LOCAL') return;

    const landing = predictBallLanding(this.ball, this.rules.netHeightMeters, 1.15, this.physicsOpts);
    if (!landing) return;

    let bestPlayer: PlayerRuntimeState | null = null;
    let bestDist = Infinity;

    for (const p of this.players) {
      if (p.teamIndex !== teamIndex) continue;
      // Prefer non-setter on 1st touch if contacts === 0
      const setterPenalty = this.ball.contactsOnCurrentSide === 0 && p.spec.role === PlayerRole.SETTER ? 2.4 : 0;
      const d = Math.hypot(p.x - landing.x, p.z - landing.z) + setterPenalty;
      if (d < bestDist) {
        bestDist = d;
        bestPlayer = p;
      }
    }

    if (bestPlayer) {
      this.controlledPlayerIds[teamIndex] = bestPlayer.spec.id;
      bestPlayer.callMineTimer = 1.0;
    }
  }

  private stepServePhase(
    dt: number,
    inputTeam0: PlayerInputState,
    inputTeam1: PlayerInputState
  ): void {
    const server = this.getServerPlayer();
    if (!server) return;

    const isHumanServing =
      (this.servingTeam === 0 && this.controlMode !== 'AI_VS_AI' && (this.controlMode !== 'CAREER_LOCK' || server.spec.id === this.careerPlayerId)) ||
      (this.servingTeam === 1 && this.controlMode === '2P_LOCAL');

    const activeInput = this.servingTeam === 0 ? inputTeam0 : inputTeam1;

    if (this.phase === RallyPhase.PRE_SERVE) {
      if (isHumanServing) {
        const targetSign = this.servingTeam === 0 ? 1 : -1;
        // Adjust serve aim reticle on opponent court
        this.serveAim.x = Math.max(
          targetSign > 0 ? 2.4 : -8.7,
          Math.min(targetSign > 0 ? 8.7 : -2.4, this.serveAim.x + activeInput.moveX * 6.5 * dt)
        );
        this.serveAim.z = Math.max(
          -4.1,
          Math.min(4.1, this.serveAim.z + activeInput.moveZ * 6.5 * dt)
        );

        // Move server laterally along service zone
        server.z = Math.max(-3.9, Math.min(3.9, server.z + activeInput.moveZ * 3.2 * dt));
        const frontOffset = this.servingTeam === 0 ? 0.42 : -0.42;
        this.ball.x = server.x + frontOffset;
        this.ball.z = server.z;
        this.ball.y = server.spec.heightMeters * 0.68;

        // Instant Float Serve (J / Pass) or Topspin Serve (K / Set)
        if (activeInput.passPressed) {
          this.serveAim.type = ServeType.FLOAT;
          this.executeServeStrike(server, ServeType.FLOAT, 0.88);
          return;
        }
        if (activeInput.setPressed) {
          this.serveAim.type = ServeType.TOPSPIN;
          this.executeServeStrike(server, ServeType.TOPSPIN, 0.9);
          return;
        }
        // Jump Power Serve Toss (Space / Jump or L / Spike)
        if (activeInput.jumpPressed || activeInput.spikePressed) {
          this.serveAim.type = ServeType.JUMP_POWER;
          this.phase = RallyPhase.SERVE_TOSS;
          this.serveAim.tossProgress = 0;
          server.pose = PoseState.SERVE_TOSS;
          server.poseTimer = 1.1;
          this.ball.vy = 6.2;
          this.ball.vx = this.servingTeam === 0 ? 1.15 : -1.15;
          return;
        }
      } else {
        // AI Server routine
        this.aiReactionTimer -= dt;
        if (this.aiReactionTimer <= 0) {
          const prof = DIFFICULTY_PROFILE[this.difficulty];
          const targetSign = this.servingTeam === 0 ? 1 : -1;
          this.serveAim.x = targetSign * (5.2 + Math.random() * 3.2);
          this.serveAim.z = (Math.random() - 0.5) * 7.2;

          const roll = Math.random();
          const chosenType =
            roll < prof.serveAggression * 0.55
              ? ServeType.JUMP_POWER
              : roll < 0.72
              ? ServeType.TOPSPIN
              : ServeType.FLOAT;

          const quality = 0.72 + Math.random() * 0.25;
          this.executeServeStrike(server, chosenType, quality);
        }
      }
    } else if (this.phase === RallyPhase.SERVE_TOSS) {
      // Ball rises and falls during Jump Power Serve toss
      this.serveAim.tossProgress += dt / 1.05;
      this.ball.x += this.ball.vx * dt;
      this.ball.y += this.ball.vy * dt;
      this.ball.vy += -9.81 * dt;

      // Server approaches forward and jumps
      const approachDir = this.servingTeam === 0 ? 1 : -1;
      server.x += approachDir * 1.1 * dt;
      if (this.serveAim.tossProgress > 0.35 && server.y === 0) {
        server.vy = 4.6;
      }
      if (server.y > 0 || server.vy > 0) {
        server.y = Math.max(0, server.y + server.vy * dt);
        server.vy += -9.81 * dt;
      }

      if (activeInput.spikePressed || activeInput.jumpPressed || activeInput.passPressed) {
        // Calculate timing window (optimal around tossProgress = 0.68)
        const timingError = Math.abs(this.serveAim.tossProgress - 0.68);
        const timingQuality = Math.max(0.35, 1.0 - timingError * 1.9);
        this.executeServeStrike(server, ServeType.JUMP_POWER, timingQuality);
        return;
      }

      if (this.ball.y <= BALL_RADIUS + 0.1) {
        // Missed toss fault
        const winTeam = this.servingTeam === 0 ? 1 : 0;
        server.stats.serveErrors += 1;
        if (this.dailyChallenge?.spec.type === 'serve_streak' && this.servingTeam === 0) {
          this.recordDailyMissIfApplicable();
        }
        this.awardPoint(winTeam, 'SERVICE TOSS ERROR', `${server.spec.lastName} let the toss drop`);
      }
    }
  }

  private executeServeStrike(
    server: PlayerRuntimeState,
    serveType: ServeType,
    timingQuality: number
  ): void {
    const attrs = server.spec.attributes;
    const accNorm = attrs.servingAccuracy / 100;
    const powNorm = attrs.servingPower / 100;

    // Scatter inversely proportional to servingAccuracy & timingQuality
    const scatterScale = (1.15 - accNorm * 0.85) * (1.35 - timingQuality * 0.75);
    let tx = this.serveAim.x + (Math.random() - 0.5) * 1.8 * scatterScale;
    let tz = this.serveAim.z + (Math.random() - 0.5) * 1.8 * scatterScale;

    // Slight service error chance if poorly timed jump power serve
    if (serveType === ServeType.JUMP_POWER && timingQuality < 0.52) {
      tx += (this.servingTeam === 0 ? 1 : -1) * 2.1; // Sails long!
    }

    const dirSign = this.servingTeam === 0 ? 1 : -1;
    const contactY = Math.max(2.15, server.y + server.spec.heightMeters * 1.12);
    this.ball.x = server.x + dirSign * 0.35;
    this.ball.y = contactY;
    this.ball.z = server.z;

    let flightTime = 1.05;
    let spinZ = 0;
    let isFloat = false;

    if (serveType === ServeType.JUMP_POWER) {
      flightTime = Math.max(0.58, 0.82 - powNorm * 0.22);
      spinZ = -dirSign * (18 + powNorm * 14); // Heavy topspin dips ball onto endline
    } else if (serveType === ServeType.TOPSPIN) {
      flightTime = Math.max(0.75, 0.98 - powNorm * 0.16);
      spinZ = -dirSign * (12 + powNorm * 9);
    } else {
      flightTime = 1.08 - powNorm * 0.12;
      spinZ = 0;
      isFloat = true;
    }

    const { halfLength, halfWidth } = getCourtHalfDimensions(this.courtFormat);
    tx = Math.max(-halfLength - 1.2, Math.min(halfLength + 1.2, tx));
    tz = Math.max(-halfWidth - 0.8, Math.min(halfWidth + 0.8, tz));

    const vel = solveBallisticArc(
      { x: this.ball.x, y: this.ball.y, z: this.ball.z },
      { x: tx, y: BALL_RADIUS, z: tz },
      flightTime,
      spinZ,
      this.rules.physicsConfig
    );

    this.ball.vx = vel.vx;
    this.ball.vy = timingQuality < 0.44 ? vel.vy - 1.9 : Math.max(vel.vy, 2.3);
    this.ball.vz = vel.vz;
    this.ball.spinZ = spinZ;
    this.ball.spinX = 0;
    this.ball.spinY = (Math.random() - 0.5) * 3;
    this.ball.isFloatServe = isFloat;
    this.ball.floatPhase = Math.random() * Math.PI * 2;
    this.ball.inPlay = true;
    this.ball.lastTouchTeam = this.servingTeam;
    this.ball.lastTouchPlayerId = server.spec.id;
    this.ball.contactsOnCurrentSide = 0;
    this.ball.crossedNetSinceTouch = false;
    const serveContactLabel =
      serveType === ServeType.JUMP_POWER
        ? 'Jump Power Serve'
        : serveType === ServeType.TOPSPIN
        ? 'Topspin Serve'
        : 'Float Serve';
    this.recordContactDebug(serveContactLabel);
    this.recordCourtActivity(server, 'HIT', serveContactLabel, tx, tz);

    server.pose = PoseState.SPIKE_SWING;
    server.poseTimer = 0.45;
    server.actionCooldown = 0.45;
    server.staminaCurrent = Math.max(20, server.staminaCurrent - (serveType === ServeType.JUMP_POWER ? 3.5 : 1.5));

    this.rallyTouchHistory.push({
      playerId: server.spec.id,
      team: this.servingTeam,
      action: 'serve',
    });

    this.phase = RallyPhase.IN_PLAY;
    this.soundQueue.push({
      type: serveType === ServeType.JUMP_POWER ? 'spike' : 'serve_hit',
      intensity: serveType === ServeType.JUMP_POWER ? 0.95 : 0.72,
    });

    const serveLabel =
      serveType === ServeType.JUMP_POWER
        ? `blistering ${this.ball.lastSpeedKmh} km/h jump serve`
        : serveType === ServeType.TOPSPIN
        ? 'heavy topspin serve'
        : 'knuckling float serve';
    this.setCommentary(`${server.spec.lastName} launches a ${serveLabel}!`);

    const receivingTeam = this.servingTeam === 0 ? 1 : 0;
    this.autoSwitchToBestDefender(receivingTeam);
  }

  private stepAllPlayersInPlay(
    dt: number,
    inputTeam0: PlayerInputState,
    inputTeam1: PlayerInputState
  ): void {
    const landing = predictBallLanding(this.ball, this.rules.netHeightMeters, 1.15, this.physicsOpts);

    // Determine primary AI receiver/setter/attacker per team so teammates coordinate cleanly without colliding
    const teamAssignments = [
      this.computeTeamAssignments(0, landing),
      this.computeTeamAssignments(1, landing),
    ];

    for (const p of this.players) {
      if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
      if (p.callMineTimer > 0) p.callMineTimer = Math.max(0, p.callMineTimer - dt);

      const isHumanControlled =
        (p.teamIndex === 0 &&
          this.controlMode !== 'AI_VS_AI' &&
          this.controlledPlayerIds[0] === p.spec.id) ||
        (p.teamIndex === 1 &&
          this.controlMode === '2P_LOCAL' &&
          this.controlledPlayerIds[1] === p.spec.id);

      const prevY = p.y;
      if (isHumanControlled) {
        const inp = p.teamIndex === 0 ? inputTeam0 : inputTeam1;
        this.stepHumanPlayer(p, inp, dt, landing);
      } else {
        this.stepAIPlayer(p, dt, landing, teamAssignments[p.teamIndex]);
      }

      // Integrate vertical jump physics & responsive landing absorption
      if (p.y > 0 || p.vy !== 0) {
        p.y += p.vy * dt;
        p.vy += -14.5 * dt; // Athletic snappy jump gravity
        if (p.y <= 0) {
          p.y = 0;
          p.vy = 0;
          if (prevY > 0.14) {
            p.landRecoveryTimer = 0.22;
            p.pose = PoseState.LAND_RECOVERY;
            p.poseTimer = 0.22;
          } else if (p.pose === PoseState.JUMP_CHARGE || p.pose === PoseState.BLOCK_REACH) {
            p.pose = PoseState.IDLE;
          }
        }
      }

      // Update gameplay-responsive facial expression
      if (p.callMineTimer > 0.25) {
        p.expression = 'COMMUNICATION';
      } else if (
        p.pose === PoseState.SPIKE_SWING ||
        p.pose === PoseState.BLOCK_REACH ||
        p.pose === PoseState.JUMP_CHARGE ||
        p.pose === PoseState.JUMP_PREP ||
        p.pose === PoseState.DIVE
      ) {
        p.expression = 'EFFORT';
      } else {
        p.expression = 'CONCENTRATION';
      }

      // Clamp player outside centerline fault unless diving outside court
      if (p.teamIndex === 0) {
        p.x = Math.max(-13.2, Math.min(-0.22, p.x));
      } else {
        p.x = Math.max(0.22, Math.min(13.2, p.x));
      }
      p.z = Math.max(-8.5, Math.min(8.5, p.z));
    }

    this.updatePoseTimers(dt);
  }

  private computeTeamAssignments(
    teamIndex: 0 | 1,
    landing: { x: number; z: number; t: number } | null
  ): {
    designatedBallHandlerId: string | null;
    setterId: string | null;
    primaryAttackerId: string | null;
  } {
    const teamPlayers = this.players.filter((p) => p.teamIndex === teamIndex);
    const setter =
      teamPlayers.find((p) => p.spec.role === PlayerRole.SETTER) ??
      teamPlayers.find((p) => p.courtZone === 2) ??
      teamPlayers[0];

    const frontAttackers = teamPlayers.filter(
      (p) => isFrontRowZone(p.courtZone) && p.spec.id !== setter?.spec.id && p.spec.role !== PlayerRole.LIBERO
    );
    const primaryAttacker = frontAttackers[0] ?? teamPlayers[0];

    const ballOnOurSide =
      (teamIndex === 0 && (this.ball.x < 0 || (landing && landing.x < 0))) ||
      (teamIndex === 1 && (this.ball.x > 0 || (landing && landing.x > 0)));

    if (!ballOnOurSide || !landing) {
      return {
        designatedBallHandlerId: null,
        setterId: setter?.spec.id ?? null,
        primaryAttackerId: primaryAttacker?.spec.id ?? null,
      };
    }

    // 0 contacts -> 1st touch receiver (avoid Setter if possible)
    if (this.ball.contactsOnCurrentSide === 0) {
      let best: PlayerRuntimeState | null = null;
      let bestScore = Infinity;
      for (const p of teamPlayers) {
        const roleBonus = p.spec.role === PlayerRole.LIBERO ? -0.9 : p.spec.role === PlayerRole.SETTER ? 2.5 : 0;
        const d = Math.hypot(p.x - landing.x, p.z - landing.z) + roleBonus;
        if (d < bestScore) {
          bestScore = d;
          best = p;
        }
      }
      return {
        designatedBallHandlerId: best?.spec.id ?? null,
        setterId: setter?.spec.id ?? null,
        primaryAttackerId: primaryAttacker?.spec.id ?? null,
      };
    }

    // 1 contact -> 2nd touch Setter (unless Setter took 1st touch!)
    if (this.ball.contactsOnCurrentSide === 1) {
      const handler =
        setter && this.ball.lastTouchPlayerId !== setter.spec.id
          ? setter
          : teamPlayers
              .filter((p) => p.spec.id !== this.ball.lastTouchPlayerId)
              .sort(
                (a, b) =>
                  Math.hypot(a.x - landing.x, a.z - landing.z) -
                  Math.hypot(b.x - landing.x, b.z - landing.z)
              )[0];
      return {
        designatedBallHandlerId: handler?.spec.id ?? null,
        setterId: setter?.spec.id ?? null,
        primaryAttackerId: primaryAttacker?.spec.id ?? null,
      };
    }

    // 2 contacts -> 3rd touch Attacker closest to set trajectory
    const attacker = teamPlayers
      .filter((p) => p.spec.id !== this.ball.lastTouchPlayerId)
      .sort(
        (a, b) =>
          Math.hypot(a.x - landing.x, a.z - landing.z) -
          Math.hypot(b.x - landing.x, b.z - landing.z)
      )[0];

    return {
      designatedBallHandlerId: attacker?.spec.id ?? null,
      setterId: setter?.spec.id ?? null,
      primaryAttackerId: attacker?.spec.id ?? null,
    };
  }

  private stepHumanPlayer(
    p: PlayerRuntimeState,
    inp: PlayerInputState,
    dt: number,
    landing: { x: number; z: number; t: number } | null
  ): void {
    const speedAttr = p.spec.attributes.movementSpeed / 100;
    const staminaFactor = 0.82 + (p.staminaCurrent / 100) * 0.18;
    const sprintMult = inp.sprintPressed ? 1.28 : 1.0;
    const sandFactor = this.courtFormat === 'BEACH_2V2' ? 0.93 : 1.0;
    const baseSpeed = (5.2 + speedAttr * 2.4) * staminaFactor * sprintMult * sandFactor;

    let moveX = inp.moveX;
    let moveZ = inp.moveZ;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 1) {
      moveX /= mag;
      moveZ /= mag;
    }

    // Configurable Movement Assist ('assisted' | 'semi' | 'manual')
    if (
      this.assistLevel !== 'manual' &&
      mag < (this.assistLevel === 'assisted' ? 0.35 : 0.15) &&
      landing &&
      ((p.teamIndex === 0 && landing.x < 0) || (p.teamIndex === 1 && landing.x > 0))
    ) {
      const dx = landing.x - p.x;
      const dz = landing.z - p.z;
      const dist = Math.hypot(dx, dz);
      const maxMagnetDist = this.assistLevel === 'assisted' ? 3.4 : 2.2;
      if (dist > 0.2 && dist < maxMagnetDist) {
        const pull = this.assistLevel === 'assisted' ? 0.68 : 0.45;
        moveX = (dx / dist) * pull;
        moveZ = (dz / dist) * pull;
      }
    }

    const desiredVx = moveX * baseSpeed;
    const desiredVz = moveZ * baseSpeed;
    const reactNorm = p.spec.attributes.reactionTime / 100;
    const isAccelerating = Math.hypot(desiredVx, desiredVz) >= Math.hypot(p.vx, p.vz);
    const rate = (isAccelerating ? 26 + speedAttr * 14 : 30 + reactNorm * 14) * sandFactor;
    p.vx = approachScalar(p.vx, desiredVx, rate * dt);
    p.vz = approachScalar(p.vz, desiredVz, rate * dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;

    const curSpeed = Math.hypot(p.vx, p.vz);
    if (curSpeed > 0.25) {
      const targetYaw = Math.atan2(p.vx, p.vz);
      p.facingYaw = dampAngle(p.facingYaw, targetYaw, 14, dt);
      if (p.y === 0 && p.poseTimer <= 0) {
        p.pose = curSpeed > 2.55 ? PoseState.RUN : PoseState.WALK;
      }
      if (inp.sprintPressed && curSpeed > 3.5 && this.courtFormat === 'INDOOR_6V6' && Math.random() < 0.06) {
        this.soundQueue.push({ type: 'shoe_squeak', intensity: 0.35 });
      }
    } else if (p.y === 0 && p.poseTimer <= 0) {
      p.pose = curSpeed > 0.06 ? PoseState.SHUFFLE : PoseState.IDLE;
      const netYaw = p.teamIndex === 0 ? Math.PI / 2 : -Math.PI / 2;
      p.facingYaw = dampAngle(p.facingYaw, netYaw, 10, dt);
    }

    // Dedicated Block or Jump for Spike/Block
    if ((inp.blockPressed || inp.jumpPressed) && p.y === 0) {
      if (p.spec.role === PlayerRole.LIBERO && Math.abs(p.x) < ATTACK_LINE_DIST) {
        p.vy = 3.2;
      } else {
        const jumpNorm = p.spec.attributes.jumpReach / 100;
        if (inp.blockPressed && Math.abs(p.x) < 3.6) {
          // Close gap toward net slightly when executing explicit Block command
          const netTargetX = p.teamIndex === 0 ? -0.58 : 0.58;
          p.x = approachScalar(p.x, netTargetX, 0.55);
        }
        p.vy = (5.4 + jumpNorm * 1.95) * sandFactor;
        p.pose =
          inp.blockPressed || Math.abs(p.x) < 1.35
            ? PoseState.BLOCK_REACH
            : PoseState.JUMP_CHARGE;
        p.poseTimer = 0.58;
        p.staminaCurrent = Math.max(15, p.staminaCurrent - 2.5);
        if (this.courtFormat === 'INDOOR_6V6') {
          this.soundQueue.push({ type: 'shoe_squeak', intensity: 0.45 });
        }
      }
    }

    // Dedicated Dive button OR Sprint + Pass when ball is low
    const distToBallHoriz = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    if (
      (inp.divePressed || (inp.sprintPressed && inp.passPressed)) &&
      p.y === 0 &&
      (inp.divePressed || (distToBallHoriz < 2.65 && this.ball.y < 1.65)) &&
      p.actionCooldown <= 0
    ) {
      p.pose = PoseState.DIVE;
      p.poseTimer = 0.55;
      const dx = distToBallHoriz < 4.5 ? this.ball.x - p.x : moveX;
      const dz = distToBallHoriz < 4.5 ? this.ball.z - p.z : moveZ;
      const d = Math.hypot(dx, dz);
      if (d > 0.08) {
        p.x += (dx / d) * 0.82;
        p.z += (dz / d) * 0.82;
      }
      if (distToBallHoriz < 2.95 && this.ball.y < 1.85) {
        this.attemptBallContact(p, 'pass', inp);
      } else {
        p.actionCooldown = 0.38;
      }
      return;
    }

    // Evaluate active button contacts when ball is within player's 3D reach envelope
    if (p.actionCooldown <= 0) {
      if (p.pose === PoseState.BLOCK_REACH && p.y > 0.25 && Math.abs(p.x) < 1.35) {
        this.attemptBlockDeflection(p);
      }
      if (inp.spikePressed) {
        this.attemptBallContact(p, 'attack', inp);
      } else if (inp.setPressed) {
        this.attemptBallContact(
          p,
          this.ball.contactsOnCurrentSide >= 2 ? 'tip' : 'set',
          inp
        );
      } else if (inp.passPressed) {
        this.attemptBallContact(p, 'pass', inp);
      } else if (
        this.assistLevel !== 'manual' &&
        distToBallHoriz < (this.assistLevel === 'assisted' ? 1.15 : 0.92) &&
        this.ball.y < p.spec.heightMeters * 0.95 &&
        this.ball.vy < 0 &&
        ((p.teamIndex === 0 && this.ball.x < -0.25) || (p.teamIndex === 1 && this.ball.x > 0.25)) &&
        this.ball.lastTouchPlayerId !== p.spec.id
      ) {
        this.attemptBallContact(p, this.ball.contactsOnCurrentSide === 1 ? 'set' : 'pass', inp);
      }
    }
  }

  private stepAIPlayer(
    p: PlayerRuntimeState,
    dt: number,
    landing: { x: number; z: number; t: number } | null,
    assignments: {
      designatedBallHandlerId: string | null;
      setterId: string | null;
      primaryAttackerId: string | null;
    }
  ): void {
    const prof =
      p.teamIndex === 1
        ? DIFFICULTY_PROFILE[this.difficulty]
        : DIFFICULTY_PROFILE[AIDifficulty.ADVANCED];

    const signX = p.teamIndex === 0 ? -1 : 1;
    const rightSignZ = p.teamIndex === 0 ? 1 : -1;
    const basePos = getZoneFormationPosition(p.teamIndex, p.courtZone, false, false, this.courtFormat);

    let targetX = basePos.x;
    let targetZ = basePos.z;

    const ballOnOurSide =
      (p.teamIndex === 0 && (this.ball.x < 0 || (landing && landing.x < 0))) ||
      (p.teamIndex === 1 && (this.ball.x > 0 || (landing && landing.x > 0)));

    if (ballOnOurSide && landing) {
      if (assignments.designatedBallHandlerId === p.spec.id) {
        // Move directly to intercept ball!
        targetX = landing.x;
        targetZ = landing.z;

        // Anticipation crouch (JUMP_PREP) right before takeoff, then explosive jump!
        if (
          this.ball.contactsOnCurrentSide === 2 &&
          p.y === 0 &&
          landing.t >= 0.42 &&
          landing.t <= 0.64 &&
          Math.hypot(p.x - landing.x, p.z - landing.z) < 2.2 &&
          p.spec.role !== PlayerRole.LIBERO
        ) {
          p.pose = PoseState.JUMP_PREP;
          p.jumpPrepTimer = 0.14;
        } else if (
          this.ball.contactsOnCurrentSide === 2 &&
          p.y === 0 &&
          landing.t < 0.42 &&
          landing.t > 0.1 &&
          Math.hypot(p.x - landing.x, p.z - landing.z) < 1.6 &&
          p.spec.role !== PlayerRole.LIBERO &&
          Math.random() < prof.jumpSpikeChance
        ) {
          const jumpNorm = p.spec.attributes.jumpReach / 100;
          p.vy = 5.3 + jumpNorm * 1.9;
          p.pose = PoseState.JUMP_CHARGE;
          p.poseTimer = 0.5;
        }
      } else if (assignments.setterId === p.spec.id && this.ball.contactsOnCurrentSide === 0) {
        // Setter transitions swiftly to net target zone (Front-Right/Center)
        targetX = signX * 1.15;
        targetZ = rightSignZ * 1.25;
      } else if (isFrontRowZone(p.courtZone) && this.ball.contactsOnCurrentSide === 1) {
        // Front-row hitters pull back slightly to prepare 3-step spike approach
        targetX = signX * 2.55;
      } else if (this.ball.contactsOnCurrentSide === 2 && assignments.primaryAttackerId) {
        // Intelligent Attacker Coverage: nearby teammates pull in behind the hitter to cover stuffed blocks!
        const hitter = this.players.find((hp) => hp.spec.id === assignments.primaryAttackerId);
        if (hitter && hitter.spec.id !== p.spec.id) {
          const dHitter = Math.hypot(basePos.x - hitter.x, basePos.z - hitter.z);
          if (dHitter < 5.5) {
            targetX = hitter.x + signX * 2.1;
            targetZ = basePos.z * 0.55 + hitter.z * 0.45;
          }
        }
      }
    } else if (!ballOnOurSide && landing) {
      // Opponent has the ball: Front-row blockers track opponent setter/attacker & learned tendencies!
      const oppIdx: 0 | 1 = p.teamIndex === 0 ? 1 : 0;
      const oppHistory = this.attackZoneHistory[oppIdx];
      let patternShiftZ = 0;
      if (oppHistory.length >= 3) {
        const last3 = oppHistory.slice(-3);
        if (last3.every((z) => z === last3[0])) {
          const oppRightZ = oppIdx === 0 ? 1 : -1;
          patternShiftZ =
            last3[0] === 'RIGHT' ? oppRightZ * 0.48 : last3[0] === 'LEFT' ? -oppRightZ * 0.48 : 0;
        }
      }

      if (isFrontRowZone(p.courtZone) && p.spec.role !== PlayerRole.LIBERO) {
        targetX = signX * 0.58;
        if (this.ball.contactsOnCurrentSide >= 2) {
          // Shift laterally toward ball Z + subtle non-cheating pattern tendency read to form cohesive block
          targetZ = Math.max(
            -4.1,
            Math.min(4.1, basePos.z * 0.42 + this.ball.z * 0.58 + patternShiftZ * 0.35)
          );
          if (
            p.y === 0 &&
            Math.abs(this.ball.x) < 2.6 &&
            Math.abs(this.ball.z - p.z) < 1.55 &&
            this.ball.y > 2.15 &&
            Math.random() < prof.blockReadChance * dt * 7.5
          ) {
            const jumpNorm = p.spec.attributes.jumpReach / 100;
            p.vy = 5.1 + jumpNorm * 1.75;
            p.pose = PoseState.BLOCK_REACH;
            p.poseTimer = 0.55;
          }
        } else {
          targetZ = Math.max(-4.0, Math.min(4.0, basePos.z + patternShiftZ));
        }
      } else {
        // Back-row perimeter defense covers open court angles around the block
        targetX = basePos.x;
        targetZ = basePos.z + (this.ball.z - basePos.z) * 0.22;
      }
    }

    // Move smoothly toward tactical target with physical momentum/inertia (no foot sliding or instant flips)
    const dx = targetX - p.x;
    const dz = targetZ - p.z;
    const dist = Math.hypot(dx, dz);
    const speedAttr = p.spec.attributes.movementSpeed / 100;
    const maxSpeed = (4.9 + speedAttr * 2.3) * prof.speedFactor;

    const desiredSpeed = dist > 0.1 ? Math.min(maxSpeed, dist * 6.2) : 0;
    const desiredVx = dist > 0.1 ? (dx / dist) * desiredSpeed : 0;
    const desiredVz = dist > 0.1 ? (dz / dist) * desiredSpeed : 0;
    const accel = desiredSpeed > Math.hypot(p.vx, p.vz) ? 24 + speedAttr * 12 : 28 + speedAttr * 12;

    p.vx = approachScalar(p.vx, desiredVx, accel * dt);
    p.vz = approachScalar(p.vz, desiredVz, accel * dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;

    const actualSpeed = Math.hypot(p.vx, p.vz);
    if (actualSpeed > 0.22) {
      const moveYaw = Math.atan2(p.vx, p.vz);
      const netYaw = p.teamIndex === 0 ? Math.PI / 2 : -Math.PI / 2;
      // Defensive shufflers stay squared to the net at low speeds; sprinters turn toward stride direction
      const useShuffle = actualSpeed <= 2.35 && (!ballOnOurSide || dist < 1.5);
      p.facingYaw = dampAngle(p.facingYaw, useShuffle ? netYaw : moveYaw, 12, dt);
      if (p.y === 0 && p.poseTimer <= 0 && p.pose !== PoseState.JUMP_PREP) {
        p.pose = useShuffle ? PoseState.SHUFFLE : actualSpeed > 2.85 ? PoseState.RUN : PoseState.WALK;
      }
    } else {
      const netYaw = p.teamIndex === 0 ? Math.PI / 2 : -Math.PI / 2;
      p.facingYaw = dampAngle(p.facingYaw, netYaw, 10, dt);
      if (p.y === 0 && p.poseTimer <= 0 && p.pose !== PoseState.JUMP_PREP) {
        p.pose = PoseState.IDLE;
      }
    }

    // AI Block Deflection
    if (p.pose === PoseState.BLOCK_REACH && p.y > 0.22 && p.actionCooldown <= 0) {
      this.attemptBlockDeflection(p);
    }

    // AI Ball Contact when designated handler (or emergency nearby save)
    if (ballOnOurSide && p.actionCooldown <= 0 && this.ball.lastTouchPlayerId !== p.spec.id) {
      const isHandler = assignments.designatedBallHandlerId === p.spec.id;
      const emergencySave = this.ball.y < 0.72 && Math.hypot(this.ball.x - p.x, this.ball.z - p.z) < 1.35;

      if (isHandler || emergencySave) {
        const contacts = this.ball.contactsOnCurrentSide;
        if (contacts === 0) {
          this.attemptBallContact(p, 'pass', EMPTY_INPUT, prof.aimScatter);
        } else if (contacts === 1) {
          this.attemptBallContact(p, 'set', EMPTY_INPUT, prof.aimScatter);
        } else {
          // 3rd touch: Attack or smart tip!
          const actionChoice =
            p.y > 0.25 && this.ball.y > this.rules.netHeightMeters - 0.15
              ? Math.random() < 0.16
                ? 'tip'
                : 'attack'
              : 'pass'; // Free ball over net if grounded
          this.attemptBallContact(p, actionChoice, EMPTY_INPUT, prof.aimScatter);
        }
      }
    }
  }

  private attemptBlockDeflection(blocker: PlayerRuntimeState): void {
    // Only block balls coming from opponent side near the net plane
    if (this.ball.lastTouchTeam === blocker.teamIndex) return;

    const handHeight = blocker.y + blocker.spec.heightMeters * 1.22;
    const horizDist = Math.hypot(this.ball.x - blocker.x, this.ball.z - blocker.z);
    const vertDist = Math.abs(this.ball.y - handHeight);

    if (horizDist < 0.85 && vertDist < 0.62 && this.ball.y >= this.rules.netHeightMeters - 0.15) {
      const blockSkill = blocker.spec.attributes.blocking / 100;
      const oppSignX = blocker.teamIndex === 0 ? 1 : -1;

      const blockContactsCount = this.courtFormat === 'BEACH_2V2' ? 1 : 0;
      const { halfWidth } = getCourtHalfDimensions(this.courtFormat);

      if (Math.random() < 0.45 + blockSkill * 0.42) {
        // Stuff block straight down into attacker's court!
        const targetX = oppSignX * (1.8 + Math.random() * 2.6);
        const targetZ = Math.max(-(halfWidth - 0.35), Math.min(halfWidth - 0.35, this.ball.z + (Math.random() - 0.5) * 2.8));
        const vel = solveBallisticArc(
          { x: this.ball.x, y: this.ball.y, z: this.ball.z },
          { x: targetX, y: BALL_RADIUS, z: targetZ },
          0.42,
          0,
          this.rules.physicsConfig
        );
        this.ball.vx = vel.vx;
        this.ball.vy = vel.vy;
        this.ball.vz = vel.vz;
        this.ball.lastTouchTeam = blocker.teamIndex;
        this.ball.lastTouchPlayerId = blocker.spec.id;
        this.ball.contactsOnCurrentSide = 0; // Going back across net
        this.recordContactDebug('Stuff Block');
        this.rallyTouchHistory.push({
          playerId: blocker.spec.id,
          team: blocker.teamIndex,
          action: 'block',
        });
        this.setCommentary(`SOLID ROOF! ${blocker.spec.lastName} rejects the attack at the net!`);
      } else {
        // Soft block deflection upward on defender's side (0 hits in Indoor 6v6, 1st hit in Beach 2v2!)
        const ownSignX = blocker.teamIndex === 0 ? -1 : 1;
        const vel = solveBallisticArc(
          { x: this.ball.x, y: this.ball.y, z: this.ball.z },
          { x: ownSignX * 4.0, y: 1.0, z: blocker.z + (Math.random() - 0.5) * 2.2 },
          0.95,
          0,
          this.rules.physicsConfig
        );
        this.ball.vx = vel.vx;
        this.ball.vy = vel.vy;
        this.ball.vz = vel.vz;
        this.ball.contactsOnCurrentSide = blockContactsCount;
        this.ball.lastTouchTeam = blocker.teamIndex;
        this.ball.lastTouchPlayerId = blocker.spec.id;
        this.recordContactDebug('Soft Block Touch');
        this.rallyTouchHistory.push({
          playerId: blocker.spec.id,
          team: blocker.teamIndex,
          action: 'block',
        });
        this.autoSwitchToBestDefender(blocker.teamIndex);
        this.setCommentary(`Soft block touch by ${blocker.spec.lastName} slows it down for the defense!`);
      }

      blocker.actionCooldown = 0.42;
      this.soundQueue.push({ type: 'block', intensity: 0.9 });
    }
  }

  private attemptBallContact(
    p: PlayerRuntimeState,
    action: 'pass' | 'set' | 'attack' | 'tip',
    inp: PlayerInputState,
    aiScatter = 0.4
  ): void {
    // Check 3D reach envelope
    const maxReachY = p.y + p.spec.heightMeters * (action === 'attack' || action === 'tip' ? 1.26 : 1.08);
    const minReachY = p.pose === PoseState.DIVE ? 0.08 : 0.2;
    const isHardIncomingSpike =
      this.ball.contactsOnCurrentSide === 0 &&
      this.ball.lastTouchTeam !== null &&
      this.ball.lastTouchTeam !== p.teamIndex &&
      this.ball.lastSpeedKmh >= 80;

    const horizReach = p.pose === PoseState.DIVE ? 1.75 : isHardIncomingSpike ? 1.02 : 1.28;

    const horizDist = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    if (horizDist > horizReach || this.ball.y > maxReachY + 0.32 || this.ball.y < minReachY) {
      return;
    }

    // High-velocity spike reaction & platform shank check based on Digging + ReactionTime vs Spike Speed
    if (isHardIncomingSpike) {
      const defRating = (p.spec.attributes.digging * 0.55 + p.spec.attributes.reactionTime * 0.45) / 100;
      const speedDifficulty = Math.max(0, (this.ball.lastSpeedKmh - 75) / 55);
      const cleanDigChance = Math.max(0.28, defRating * 0.92 - speedDifficulty * 0.42 - horizDist * 0.18);
      if (Math.random() > cleanDigChance) {
        // Ball ricochets off defender's platform (realistic shank!)
        this.ball.vx = (Math.random() - 0.5) * 9;
        this.ball.vy = 3.2 + Math.random() * 2.5;
        this.ball.vz = (p.z >= 0 ? 1 : -1) * (5.5 + Math.random() * 4);
        this.ball.lastTouchTeam = p.teamIndex;
        this.ball.lastTouchPlayerId = p.spec.id;
        this.ball.contactsOnCurrentSide = 1;
        p.pose = PoseState.BUMP_PASS;
        p.poseTimer = 0.38;
        p.actionCooldown = 0.4;
        this.recordCourtActivity(p, 'DIG', 'Hard-Driven Spike Dig');
        this.rallyTouchHistory.push({ playerId: p.spec.id, team: p.teamIndex, action: 'pass' });
        this.soundQueue.push({ type: 'pass', intensity: 0.85 });
        return;
      }
    }

    // Cannot hit ball that is clearly on opponent side of net
    if ((p.teamIndex === 0 && this.ball.x > 0.12) || (p.teamIndex === 1 && this.ball.x < -0.12)) {
      return;
    }

    // FIVB Double-Contact Check (same player twice in a row unless previous touch was a block)
    const lastTouch = this.rallyTouchHistory[this.rallyTouchHistory.length - 1];
    if (
      lastTouch &&
      lastTouch.playerId === p.spec.id &&
      lastTouch.action !== 'block'
    ) {
      const winTeam = p.teamIndex === 0 ? 1 : 0;
      this.awardPoint(winTeam, 'DOUBLE CONTACT FAULT', `${p.spec.lastName} contacted the ball twice consecutively`);
      return;
    }

    // Update contact count on this side
    let isDefensiveDig = false;
    if (this.ball.lastTouchTeam !== p.teamIndex) {
      this.ball.contactsOnCurrentSide = 1;
      // Record Dig stat if defending an attack/serve
      if (lastTouch && (lastTouch.action === 'attack' || lastTouch.action === 'serve')) {
        p.stats.digs += 1;
        isDefensiveDig = true;
      }
    } else {
      this.ball.contactsOnCurrentSide += 1;
    }

    // FIVB Four-Hit Violation Check
    if (this.ball.contactsOnCurrentSide > 3) {
      const winTeam = p.teamIndex === 0 ? 1 : 0;
      this.awardPoint(winTeam, 'FOUR-HIT VIOLATION', `${this.teams[p.teamIndex].shortCode} exceeded three team contacts`);
      return;
    }

    // FIVB Libero Attack Fault: Libero cannot complete an attack hit if ball is completely above net height
    if (
      this.rules.enableLibero &&
      p.spec.role === PlayerRole.LIBERO &&
      (action === 'attack' || this.ball.contactsOnCurrentSide === 3) &&
      this.ball.y > this.rules.netHeightMeters
    ) {
      // Automatically convert to legal below-net free-ball pass unless explicitly spiking above net
      if (action === 'attack' && p.y > 0.25) {
        const winTeam = p.teamIndex === 0 ? 1 : 0;
        this.awardPoint(winTeam, 'LIBERO ATTACK FAULT', `Libero ${p.spec.lastName} attacked above net height`);
        return;
      }
    }

    // FIVB Back-Row Front-Zone Attack Fault: Back-row player cannot jump inside 3m attack zone and spike above net
    if (
      this.rules.enableRotationFaults &&
      !this.activeDrill &&
      !this.dailyChallenge &&
      !isFrontRowZone(p.courtZone) &&
      action === 'attack' &&
      inp.spikePressed &&
      p.y > 0.25 &&
      Math.abs(p.x) < ATTACK_LINE_DIST - 0.35 &&
      this.ball.y > this.rules.netHeightMeters + 0.15
    ) {
      const winTeam = p.teamIndex === 0 ? 1 : 0;
      this.awardPoint(
        winTeam,
        'BACK-ROW ATTACK FAULT',
        `Back-row Z${p.courtZone} ${p.spec.lastName} attacked inside 3m front zone`
      );
      return;
    }

    const ownSignX = p.teamIndex === 0 ? -1 : 1;
    const oppSignX = -ownSignX;
    const rightSignZ = p.teamIndex === 0 ? 1 : -1;

    this.ball.isFloatServe = false;
    this.ball.lastTouchTeam = p.teamIndex;
    this.ball.lastTouchPlayerId = p.spec.id;
    p.actionCooldown = 0.35;

    // 1. PASS / DIG (or 3rd-touch Free Ball over net)
    if (action === 'pass') {
      p.pose = p.pose === PoseState.DIVE ? PoseState.DIVE : PoseState.BUMP_PASS;
      p.poseTimer = 0.42;

      const passSkill = (p.spec.attributes.passing * 0.6 + p.spec.attributes.digging * 0.4) / 100;
      const chemFactor = 1.0 - ((this.teamChemistry[p.teamIndex] - 50) / 50) * 0.18;
      const scatter = (1.15 - passSkill * 0.85) * aiScatter * chemFactor;

      if (this.ball.contactsOnCurrentSide < 3) {
        // Pass high to Setter target zone near net!
        const setterTargetX = ownSignX * 1.15 + (Math.random() - 0.5) * scatter;
        const setterTargetZ = rightSignZ * 1.15 + inp.moveZ * 1.1 + (Math.random() - 0.5) * scatter;
        const vel = solveBallisticArc(
          { x: this.ball.x, y: this.ball.y, z: this.ball.z },
          { x: setterTargetX, y: 2.35, z: Math.max(-3.8, Math.min(3.8, setterTargetZ)) },
          1.12
        );
        this.ball.vx = vel.vx;
        this.ball.vy = vel.vy;
        this.ball.vz = vel.vz;
        this.ball.spinZ = 0;
        this.recordContactDebug('Forearm Pass');
        this.recordCourtActivity(
          p,
          isDefensiveDig ? 'DIG' : 'HIT',
          isDefensiveDig
            ? p.pose === PoseState.DIVE
              ? 'Pancake Dive Dig'
              : 'Platform Dig'
            : 'Forearm Pass',
          setterTargetX,
          setterTargetZ
        );

        this.evaluateDrillPass(setterTargetX, setterTargetZ);
        this.switchHumanToNextHandler(p.teamIndex, 'setter');
      } else {
        const { halfLength, halfWidth } = getCourtHalfDimensions(this.courtFormat);
        const freeX = oppSignX * Math.min(halfLength - 0.8, 5.2 + inp.moveX * oppSignX * 1.4);
        const freeZ = Math.max(-(halfWidth - 0.5), Math.min(halfWidth - 0.5, inp.moveZ * 2.8 + (Math.random() - 0.5) * 1.2));
        const vel = solveBallisticArc(
          { x: this.ball.x, y: this.ball.y, z: this.ball.z },
          { x: freeX, y: BALL_RADIUS, z: freeZ },
          1.22,
          0,
          this.rules.physicsConfig
        );
        this.ball.vx = vel.vx;
        this.ball.vy = vel.vy;
        this.ball.vz = vel.vz;
        this.recordContactDebug('Free-Ball Return');
        this.recordCourtActivity(p, 'HIT', 'Free-Ball Return', freeX, freeZ);
      }

      this.rallyTouchHistory.push({ playerId: p.spec.id, team: p.teamIndex, action: 'pass' });
      this.soundQueue.push({ type: 'pass', intensity: 0.65 });
      return;
    }

    // 2. OVERHEAD SET (2nd contact tactical distribution)
    if (action === 'set' && this.ball.contactsOnCurrentSide < 3) {
      p.pose = PoseState.OVERHEAD_SET;
      p.poseTimer = 0.42;

      const setSkill = p.spec.attributes.setting / 100;
      const chemFactor = 1.0 - ((this.teamChemistry[p.teamIndex] - 50) / 50) * 0.2;
      const scatter = (1.0 - setSkill * 0.85) * 0.55 * chemFactor;
      const { halfWidth } = getCourtHalfDimensions(this.courtFormat);

      const teammates = this.players.filter(
        (tm) => tm.teamIndex === p.teamIndex && tm.spec.id !== p.spec.id && tm.spec.role !== PlayerRole.LIBERO
      );

      const chosenHitter =
        (this.controlMode === 'CAREER_LOCK' && this.careerPlayerId
          ? teammates.find((tm) => tm.spec.id === this.careerPlayerId)
          : undefined) ??
        teammates.find((tm) => {
          if (Math.abs(inp.moveZ) > 0.35) {
            return Math.sign(tm.z) === Math.sign(inp.moveZ) && isFrontRowZone(tm.courtZone);
          }
          return isFrontRowZone(tm.courtZone);
        }) ??
        teammates[0];

      const isQuickMiddle = chosenHitter?.spec.role === PlayerRole.MIDDLE_BLOCKER && Math.abs(chosenHitter.z) < 1.5;
      const setTargetX = ownSignX * (isQuickMiddle ? 0.85 : 1.25) + (Math.random() - 0.5) * scatter;
      const setTargetZ =
        (chosenHitter ? chosenHitter.z : -rightSignZ * 2.6) + (Math.random() - 0.5) * scatter;
      const peakSetHeight = this.rules.netHeightMeters + (isQuickMiddle ? 0.55 : 1.05);
      const setFlight = isQuickMiddle ? 0.72 : 1.08;

      const vel = solveBallisticArc(
        { x: this.ball.x, y: this.ball.y, z: this.ball.z },
        { x: setTargetX, y: peakSetHeight, z: Math.max(-(halfWidth - 0.35), Math.min(halfWidth - 0.35, setTargetZ)) },
        setFlight,
        0,
        this.rules.physicsConfig
      );

      this.ball.vx = vel.vx;
      this.ball.vy = vel.vy;
      this.ball.vz = vel.vz;
      this.ball.spinZ = 0;
      const setLabel = isQuickMiddle ? 'Quick Tempo Set' : 'Overhead Set';
      this.recordContactDebug(setLabel);
      this.recordCourtActivity(p, 'HIT', setLabel, setTargetX, setTargetZ);

      this.rallyTouchHistory.push({ playerId: p.spec.id, team: p.teamIndex, action: 'set' });
      this.soundQueue.push({ type: 'set', intensity: 0.52 });

      if (this.activeDrill === 'setter_precision' && p.teamIndex === 0 && this.drillFeedback) {
        this.drillFeedback.completedCount += 1;
        this.drillFeedback.streak += 1;
        this.drillFeedback.grade = setSkill > 0.75 ? 'PERFECT' : 'GOOD';
        this.drillFeedback.headline = `Clean Set to ${chosenHitter?.spec.lastName ?? 'Pin Hitter'}!`;
      }
      if (this.dailyChallenge?.spec.type === 'setter_clinic' && p.teamIndex === 0) {
        this.recordDailyProgressHit();
        if (this.phase === RallyPhase.MATCH_OVER) return;
      }

      if (chosenHitter && p.teamIndex === 0 && this.controlMode !== 'AI_VS_AI' && this.controlMode !== 'CAREER_LOCK') {
        this.controlledPlayerIds[0] = chosenHitter.spec.id;
      } else if (chosenHitter && p.teamIndex === 1 && this.controlMode === '2P_LOCAL') {
        this.controlledPlayerIds[1] = chosenHitter.spec.id;
      }
      return;
    }

    // 3. SOFT TIP / ROLL SHOT OVER BLOCKERS
    if (action === 'tip' || (action === 'set' && this.ball.contactsOnCurrentSide === 3)) {
      p.pose = PoseState.OVERHEAD_SET;
      p.poseTimer = 0.38;
      p.stats.attackAttempts += 1;
      const { halfLength, halfWidth } = getCourtHalfDimensions(this.courtFormat);
      const isRollShot = inp.sprintPressed || this.courtFormat === 'BEACH_2V2';

      const tipX = oppSignX * Math.min(halfLength - 0.6, (isRollShot ? 3.8 : 2.1) + Math.random() * 1.6);
      const tipZ = Math.max(-(halfWidth - 0.4), Math.min(halfWidth - 0.4, p.z * 0.5 + inp.moveZ * 2.5));
      const spinRoll = isRollShot ? -oppSignX * 11 : 0;
      const vel = solveBallisticArc(
        { x: this.ball.x, y: this.ball.y, z: this.ball.z },
        { x: tipX, y: BALL_RADIUS, z: tipZ },
        isRollShot ? 0.88 : 0.78,
        spinRoll,
        this.rules.physicsConfig
      );
      this.ball.vx = vel.vx;
      this.ball.vy = Math.max(vel.vy, 2.2);
      this.ball.vz = vel.vz;
      this.ball.spinZ = spinRoll;
      const tipLabel = isRollShot ? 'Cut / Roll Shot' : 'Off-Speed Tip';
      this.recordContactDebug(tipLabel);
      this.recordCourtActivity(p, 'HIT', tipLabel, tipX, tipZ);

      this.rallyTouchHistory.push({ playerId: p.spec.id, team: p.teamIndex, action: 'attack' });
      this.soundQueue.push({ type: 'set', intensity: 0.6 });
      this.setCommentary(
        isRollShot
          ? `High-arc roll shot into open court by ${p.spec.lastName}!`
          : `Deceptive off-speed tip over the block by ${p.spec.lastName}!`
      );
      return;
    }

    // 4. POWER SPIKE / ATTACK SWING
    p.pose = PoseState.SPIKE_SWING;
    p.poseTimer = 0.45;
    p.stats.attackAttempts += 1;

    const powNorm = p.spec.attributes.spikingPower / 100;
    const accNorm = p.spec.attributes.spikingAccuracy / 100;
    const isAirborneAboveNet = this.ball.y > this.rules.netHeightMeters + 0.12 && p.y > 0.18;
    const { halfLength, halfWidth } = getCourtHalfDimensions(this.courtFormat);

    let targetX = oppSignX * Math.min(halfLength - 0.65, 4.8 + inp.moveX * oppSignX * 2.2);
    let targetZ =
      inp.moveZ !== 0
        ? inp.moveZ * (halfWidth - 0.65)
        : -p.z * 0.65 + (Math.random() - 0.5) * 2.1;

    const scatter = (1.12 - accNorm * 0.85) * aiScatter;
    targetX += (Math.random() - 0.5) * 1.4 * scatter;
    targetZ += (Math.random() - 0.5) * 1.5 * scatter;

    const flightTime = isAirborneAboveNet
      ? Math.max(0.28, 0.48 - powNorm * 0.16)
      : 0.88;
    const spinZ = isAirborneAboveNet ? -oppSignX * (18 + powNorm * 14) : -oppSignX * 8;

    const vel = solveBallisticArc(
      { x: this.ball.x, y: this.ball.y, z: this.ball.z },
      { x: targetX, y: BALL_RADIUS, z: targetZ },
      flightTime,
      spinZ,
      this.rules.physicsConfig
    );

    this.ball.vx = vel.vx;
    this.ball.vy = vel.vy;
    this.ball.vz = vel.vz;
    this.ball.spinZ = spinZ;
    const spikeLabel = isAirborneAboveNet ? 'Power Spike' : 'Standing Attack';
    this.recordContactDebug(spikeLabel);
    this.recordCourtActivity(p, 'SPIKE', spikeLabel, targetX, targetZ);

    const attackZone: 'LEFT' | 'CENTER' | 'RIGHT' =
      Math.abs(p.z) < 1.45 ? 'CENTER' : p.z * rightSignZ > 0 ? 'RIGHT' : 'LEFT';
    this.attackZoneHistory[p.teamIndex].push(attackZone);
    if (this.attackZoneHistory[p.teamIndex].length > 12) {
      this.attackZoneHistory[p.teamIndex].shift();
    }

    this.rallyTouchHistory.push({ playerId: p.spec.id, team: p.teamIndex, action: 'attack' });
    this.soundQueue.push({
      type: 'spike',
      intensity: isAirborneAboveNet ? 0.98 : 0.72,
    });

    if (isAirborneAboveNet) {
      this.setCommentary(
        `${p.spec.lastName} hammers a ${this.ball.lastSpeedKmh} km/h spike cross-court!`
      );
    }
  }

  private switchHumanToNextHandler(teamIndex: 0 | 1, roleTarget: 'setter' | 'attacker'): void {
    if (teamIndex === 0 && (this.controlMode === 'AI_VS_AI' || this.controlMode === 'CAREER_LOCK')) return;
    if (teamIndex === 1 && this.controlMode !== '2P_LOCAL') return;

    const teamPlayers = this.players.filter(
      (p) => p.teamIndex === teamIndex && p.spec.id !== this.ball.lastTouchPlayerId
    );
    if (roleTarget === 'setter') {
      const setter =
        teamPlayers.find((p) => p.spec.role === PlayerRole.SETTER) ??
        teamPlayers.find((p) => p.courtZone === 2) ??
        teamPlayers[0];
      if (setter) this.controlledPlayerIds[teamIndex] = setter.spec.id;
    }
  }

  private evaluateDrillPass(targetX: number, targetZ: number): void {
    if (this.dailyChallenge?.spec.type === 'receive_streak' && this.dailyChallenge.targetZone) {
      const tz = this.dailyChallenge.targetZone;
      const err = Math.hypot(targetX - tz.x, targetZ - tz.z);
      if (err <= tz.radius) {
        this.recordDailyProgressHit();
      } else {
        this.recordDailyMissIfApplicable();
      }
    }

    if (this.activeDrill !== 'serve_receive' || !this.drillFeedback?.targetZone) return;
    const tz = this.drillFeedback.targetZone;
    const err = Math.hypot(targetX - tz.x, targetZ - tz.z);
    if (err <= tz.radius) {
      this.drillFeedback.completedCount += 1;
      this.drillFeedback.streak += 1;
      this.drillFeedback.grade = err < 0.85 ? 'PERFECT' : 'GOOD';
      this.drillFeedback.headline = err < 0.85 ? 'Dime Pass to Setter Zone!' : 'Playable Platform Pass';
    } else {
      this.drillFeedback.streak = 0;
      this.drillFeedback.grade = 'EARLY/LATE';
      this.drillFeedback.headline = 'Off-Target Pass — Angle Platform Toward Net';
    }
  }

  private resolveFloorContact(isInBounds: boolean): void {
    this.landingMark = {
      x: this.ball.x,
      z: this.ball.z,
      isIn: isInBounds,
      age: 0,
    };

    const courtSideTeam: 0 | 1 = this.ball.x < 0 ? 0 : 1;
    const lastTouchTeam = this.ball.lastTouchTeam ?? 0;
    const lastTouch = this.rallyTouchHistory[this.rallyTouchHistory.length - 1];
    const prevTouch = this.rallyTouchHistory[this.rallyTouchHistory.length - 2];
    const scorerPlayer = this.players.find((p) => p.spec.id === lastTouch?.playerId);

    // Evaluate Daily Challenge serve_streak or spike_streak target zones!
    if (this.dailyChallenge && this.dailyChallenge.status === 'ACTIVE') {
      const dcType = this.dailyChallenge.spec.type;
      if (dcType === 'serve_streak' && this.dailyChallenge.targetZone) {
        const tz = this.dailyChallenge.targetZone;
        const dist = Math.hypot(this.ball.x - tz.x, this.ball.z - tz.z);
        // Either our serve landed directly in target ring, or crossed into target zone cleanly
        if (lastTouch?.team === 0 && lastTouch.action === 'serve') {
          if (isInBounds && courtSideTeam === 1 && dist <= tz.radius) {
            this.recordDailyProgressHit();
            if (this.phase === RallyPhase.MATCH_OVER) return;
          } else {
            this.recordDailyMissIfApplicable();
          }
        }
      } else if (dcType === 'spike_streak' && this.dailyChallenge.targetZone) {
        const tz = this.dailyChallenge.targetZone;
        const dist = Math.hypot(this.ball.x - tz.x, this.ball.z - tz.z);
        if (lastTouch?.team === 0 && lastTouch.action === 'attack' && isInBounds && courtSideTeam === 1 && dist <= tz.radius) {
          this.recordDailyProgressHit();
          if (this.phase === RallyPhase.MATCH_OVER) return;
        }
      }
    }

    // Check Drill target zones before awarding point
    if (this.activeDrill && this.drillFeedback?.targetZone) {
      const tz = this.drillFeedback.targetZone;
      const dist = Math.hypot(this.ball.x - tz.x, this.ball.z - tz.z);
      if (isInBounds && dist <= tz.radius) {
        this.drillFeedback.completedCount += 1;
        this.drillFeedback.streak += 1;
        this.drillFeedback.grade = dist < tz.radius * 0.5 ? 'PERFECT' : 'GOOD';
        this.drillFeedback.headline = `Target Hit! (${dist.toFixed(1)}m from center)`;
      } else if (lastTouchTeam === 0) {
        this.drillFeedback.streak = 0;
        this.drillFeedback.grade = isInBounds ? 'GOOD' : 'MISS';
        this.drillFeedback.headline = isInBounds ? 'In Court — Aim Closer to Target Ring' : 'Out of Bounds — Adjust Aim or Topspin';
      }
    }

    if (isInBounds) {
      // Landed IN on courtSideTeam's floor => opposing team wins the point!
      const winningTeam: 0 | 1 = courtSideTeam === 0 ? 1 : 0;
      const lastAct = this.courtActivityLog[this.courtActivityLog.length - 1];
      if (lastAct && lastAct.playerId === lastTouch?.playerId && lastAct.teamIndex === winningTeam) {
        lastAct.outcome = 'POINT';
      }

      if (scorerPlayer && scorerPlayer.teamIndex === winningTeam) {
        scorerPlayer.stats.points += 1;
        if (lastTouch?.action === 'serve') {
          scorerPlayer.stats.aces += 1;
          this.awardPoint(
            winningTeam,
            'SERVICE ACE',
            `${scorerPlayer.spec.lastName} (${this.teams[winningTeam].shortCode}) · ${this.ball.lastSpeedKmh} km/h`
          );
          return;
        }
        if (lastTouch?.action === 'block') {
          scorerPlayer.stats.blocks += 1;
          if (this.activeDrill === 'net_blocking' && winningTeam === 0 && this.drillFeedback) {
            this.drillFeedback.completedCount += 1;
            this.drillFeedback.streak += 1;
            this.drillFeedback.grade = 'PERFECT';
            this.drillFeedback.headline = 'Monster Stuff Block!';
          }
          if (this.dailyChallenge?.spec.type === 'block_blitz' && winningTeam === 0) {
            this.recordDailyProgressHit();
            if (this.phase === RallyPhase.MATCH_OVER) return;
          }
          this.awardPoint(
            winningTeam,
            'MONSTER BLOCK',
            `#${scorerPlayer.spec.jerseyNumber} ${scorerPlayer.spec.lastName} shuts the door`
          );
          return;
        }
        if (lastTouch?.action === 'attack') {
          scorerPlayer.stats.kills += 1;
          if (prevTouch && prevTouch.team === winningTeam && prevTouch.action === 'set') {
            const setterP = this.players.find((p) => p.spec.id === prevTouch.playerId);
            if (setterP) setterP.stats.assists += 1;
          }
          this.awardPoint(
            winningTeam,
            'KILL SPIKE',
            `${scorerPlayer.spec.lastName} (${this.teams[winningTeam].shortCode}) · ${this.ball.lastSpeedKmh} km/h IN`
          );
          return;
        }
      }

      this.awardPoint(
        winningTeam,
        'BALL IN — POINT',
        `${this.teams[winningTeam].name} wins the rally`
      );
    } else {
      // Landed OUT OF BOUNDS => team that last touched the ball loses the point!
      const winningTeam: 0 | 1 = lastTouchTeam === 0 ? 1 : 0;
      const lastAct = this.courtActivityLog[this.courtActivityLog.length - 1];
      if (lastAct && lastAct.playerId === lastTouch?.playerId) {
        lastAct.outcome = 'ERROR';
      }
      if (scorerPlayer && lastTouch?.action === 'serve') {
        scorerPlayer.stats.serveErrors += 1;
        this.awardPoint(
          winningTeam,
          'SERVICE ERROR — OUT',
          `${scorerPlayer.spec.lastName}'s serve missed the line`
        );
      } else {
        this.awardPoint(
          winningTeam,
          'OUT OF BOUNDS',
          `Touch off ${this.teams[lastTouchTeam].shortCode} landed outside the court`
        );
      }
    }
  }

  private awardPoint(winningTeam: 0 | 1, title: string, subtitle: string): void {
    this.phase = RallyPhase.POINT_SCORED;
    this.phaseTimer = 2.15;

    this.soundQueue.push({ type: 'whistle_point', intensity: 0.9 });
    this.soundQueue.push({ type: 'crowd_cheer', intensity: 0.85 });

    for (const p of this.players) {
      if (p.teamIndex === winningTeam) {
        p.pose = PoseState.CELEBRATE;
        p.poseTimer = 1.6;
        p.expression = 'CELEBRATION';
      } else {
        p.expression = 'FRUSTRATION';
      }
    }

    // Bookmark spectacular rally highlights in the replay buffer
    if (this.replayBuffer.length > 4) {
      const hFrame = Math.max(0, this.replayBuffer.length - 18);
      if (title.includes('ACE')) {
        this.highlights.push({
          frameIndex: hFrame,
          label: `Ace · ${this.ball.lastSpeedKmh} km/h`,
          category: 'ACE',
          speedKmh: this.ball.lastSpeedKmh,
        });
      } else if (title.includes('BLOCK')) {
        this.highlights.push({
          frameIndex: hFrame,
          label: 'Monster Block',
          category: 'BLOCK',
        });
      } else if (title.includes('KILL SPIKE') && this.ball.lastSpeedKmh >= 85) {
        this.highlights.push({
          frameIndex: hFrame,
          label: `Kill Spike · ${this.ball.lastSpeedKmh} km/h`,
          category: 'SPIKE',
          speedKmh: this.ball.lastSpeedKmh,
        });
      }
      if (this.highlights.length > 6) {
        this.highlights.shift();
      }
    }

    if (this.activeDrill || (this.dailyChallenge && this.dailyChallenge.spec.type !== 'clutch_comeback')) {
      this.emitBanner(title, subtitle, winningTeam);
      return;
    }

    // Rally scoring
    this.scores[winningTeam] += 1;

    // Official FIVB side-out rule: if receiving team wins the rally, they earn serve AND rotate clockwise!
    if (this.servingTeam !== winningTeam) {
      this.servingTeam = winningTeam;
      this.rotateTeamClockwise(winningTeam);
    }

    // Check set completion (25 pts or 15 in deciding set, win by 2)
    const isDecidingSet =
      this.rules.setsToWin > 1 &&
      this.setsWon[0] === this.rules.setsToWin - 1 &&
      this.setsWon[1] === this.rules.setsToWin - 1;
    const setTarget = isDecidingSet ? this.rules.decidingSetPoints : this.rules.pointsPerSet;

    const wScore = this.scores[winningTeam];
    const lScore = this.scores[winningTeam === 0 ? 1 : 0];

    if (wScore >= setTarget && wScore - lScore >= 2) {
      this.setHistory.push([this.scores[0], this.scores[1]]);
      this.setsWon[winningTeam] += 1;

      if (this.setsWon[winningTeam] >= this.rules.setsToWin) {
        this.winnerTeam = winningTeam;
        this.phase = RallyPhase.MATCH_OVER;
        for (const p of this.players) {
          p.expression = p.teamIndex === winningTeam ? 'CELEBRATION' : 'POST_MATCH';
        }
        if (this.dailyChallenge?.spec.type === 'clutch_comeback') {
          this.dailyChallenge.status = winningTeam === 0 ? 'COMPLETED' : 'FAILED';
          this.dailyChallenge.progress = winningTeam === 0 ? 1 : 0;
        }
        this.emitBanner(
          winningTeam === 0 && this.dailyChallenge ? 'CHALLENGE COMPLETE' : 'MATCH VICTORY',
          `${this.teams[winningTeam].name} wins ${this.setsWon[0]}–${this.setsWon[1]}!`,
          winningTeam
        );
        this.setCommentary(
          `Match point converted! ${this.teams[winningTeam].name} claims a thrilling victory!`
        );
        return;
      } else {
        // Prepare next set
        this.currentSet += 1;
        this.scores = [0, 0];
        this.timeoutsRemaining = [2, 2];
        this.subsRemaining = [6, 6];
        this.emitBanner(
          `SET ${this.currentSet - 1} COMPLETE`,
          `${this.teams[winningTeam].name} takes the set!`,
          winningTeam
        );
        this.setCommentary(`${this.teams[winningTeam].name} closes out the set with authority!`);
        return;
      }
    }

    this.emitBanner(title, subtitle, winningTeam);
  }

  private resetDailyChallengeRep(): void {
    if (!this.dailyChallenge) return;
    const tp = this.dailyChallenge.spec.type;
    if (tp === 'serve_streak') {
      this.servingTeam = 0;
      this.slotCareerPlayerIntoZone(1);
      this.dailyChallenge.targetZone = {
        x: 3.9 + Math.random() * 4.2,
        z: (Math.random() - 0.5) * 6.2,
        radius: 1.75,
      };
    } else if (tp === 'block_blitz') {
      this.servingTeam = 0;
      this.slotCareerPlayerIntoZone(3);
    } else if (tp === 'receive_streak') {
      this.servingTeam = 1;
      this.slotCareerPlayerIntoZone(6);
    } else if (tp === 'setter_clinic') {
      this.servingTeam = 1;
      this.slotCareerPlayerIntoZone(2);
    } else if (tp === 'spike_streak') {
      this.servingTeam = 1;
      this.slotCareerPlayerIntoZone(4);
      this.dailyChallenge.targetZone = {
        x: 4.2 + Math.random() * 3.8,
        z: (Math.random() - 0.5) * 5.8,
        radius: 2.15,
      };
    }
    this.setupRallyFormation(true);
  }

  private resetDrillRep(): void {
    if (!this.activeDrill) return;
    if (this.activeDrill === 'serve_targets' && this.drillFeedback) {
      // Move target zone to a fresh spot on opponent court
      this.drillFeedback.targetZone = {
        x: 3.8 + Math.random() * 4.4,
        z: (Math.random() - 0.5) * 6.4,
        radius: 1.65,
      };
      this.servingTeam = 0;
    } else if (
      this.activeDrill === 'serve_receive' ||
      this.activeDrill === 'setter_precision' ||
      this.activeDrill === 'spike_timing'
    ) {
      this.servingTeam = 1;
    } else if (this.activeDrill === 'net_blocking') {
      this.servingTeam = 0;
    }
    this.setupRallyFormation(true);
  }

  private emitBanner(title: string, subtitle: string, scoringTeam: 0 | 1 | null): void {
    this.banner = {
      id: this.bannerCounter++,
      title,
      subtitle,
      scoringTeam,
      timestamp: Date.now(),
    };
  }

  private setCommentary(line: string): void {
    if (this.commentaryHistory.includes(line)) return;
    this.commentaryHistory.push(line);
    if (this.commentaryHistory.length > 6) {
      this.commentaryHistory.shift();
    }
    this.commentaryLine = line;
  }

  private updatePoseTimers(dt: number): void {
    for (const p of this.players) {
      if (p.jumpPrepTimer && p.jumpPrepTimer > 0) {
        p.jumpPrepTimer = Math.max(0, p.jumpPrepTimer - dt);
      }
      if (p.landRecoveryTimer && p.landRecoveryTimer > 0) {
        p.landRecoveryTimer = Math.max(0, p.landRecoveryTimer - dt);
      }
      if (p.poseTimer > 0) {
        p.poseTimer = Math.max(0, p.poseTimer - dt);
        if (p.poseTimer === 0 && p.y === 0) {
          p.pose = PoseState.IDLE;
        }
      }
    }
  }

  private recordReplayFrame(): void {
    this.replayBuffer.push({
      timestamp: Date.now(),
      ball: {
        x: this.ball.x,
        y: this.ball.y,
        z: this.ball.z,
        spinZ: this.ball.spinZ,
      },
      players: this.players.map((p) => ({
        id: p.spec.id,
        teamIndex: p.teamIndex,
        x: p.x,
        y: p.y,
        z: p.z,
        vx: p.vx,
        vz: p.vz,
        facingYaw: p.facingYaw,
        pose: p.pose,
        expression: p.expression,
      })),
    });

    if (this.replayBuffer.length > 360) {
      this.replayBuffer.shift();
      this.highlights = this.highlights
        .map((h) => ({ ...h, frameIndex: h.frameIndex - 1 }))
        .filter((h) => h.frameIndex >= 0);
    }
  }

  public consumeSounds(): SimSoundTrigger[] {
    const out = [...this.soundQueue];
    this.soundQueue.length = 0;
    return out;
  }

  public getSnapshot(): MatchSnapshot {
    const isDecidingSet =
      this.rules.setsToWin > 1 &&
      this.setsWon[0] === this.rules.setsToWin - 1 &&
      this.setsWon[1] === this.rules.setsToWin - 1;
    const setTarget = isDecidingSet ? this.rules.decidingSetPoints : this.rules.pointsPerSet;
    const team0SetPt = this.scores[0] >= setTarget - 1 && this.scores[0] - this.scores[1] >= 1;
    const team1SetPt = this.scores[1] >= setTarget - 1 && this.scores[1] - this.scores[0] >= 1;
    const isSetPoint = (team0SetPt || team1SetPt) && this.winnerTeam === null;
    const isMatchPoint =
      isSetPoint &&
      ((team0SetPt && this.setsWon[0] === this.rules.setsToWin - 1) ||
        (team1SetPt && this.setsWon[1] === this.rules.setsToWin - 1));

    return {
      phase: this.phase,
      scores: [this.scores[0], this.scores[1]],
      setsWon: [this.setsWon[0], this.setsWon[1]],
      setHistory: [...this.setHistory],
      currentSet: this.currentSet,
      servingTeam: this.servingTeam,
      timeoutsRemaining: [this.timeoutsRemaining[0], this.timeoutsRemaining[1]],
      subsRemaining: [this.subsRemaining[0], this.subsRemaining[1]],
      controlledPlayerIds: [this.controlledPlayerIds[0], this.controlledPlayerIds[1]],
      serveAim: { ...this.serveAim },
      ball: { ...this.ball },
      players: this.players.map((p) => ({
        ...p,
        stats: { ...p.stats },
      })),
      benchPlayers: [[...this.benchPlayers[0]], [...this.benchPlayers[1]]],
      banner: this.banner ? { ...this.banner } : null,
      commentaryLine: this.commentaryLine,
      landingMark: this.landingMark ? { ...this.landingMark } : null,
      predictedLanding: this.ball.inPlay
        ? predictBallLanding(this.ball, this.rules.netHeightMeters, BALL_RADIUS, this.physicsOpts)
        : null,
      drillFeedback: this.drillFeedback ? { ...this.drillFeedback } : null,
      dailyChallenge: this.dailyChallenge
        ? {
            ...this.dailyChallenge,
            targetZone: this.dailyChallenge.targetZone ? { ...this.dailyChallenge.targetZone } : undefined,
          }
        : null,
      winnerTeam: this.winnerTeam,
      highlights: [...this.highlights],
      coachingInsights: analyzeMatchCoachingReport(this.players, 0, this.attackZoneHistory[0]),
      teamChemistry: [this.teamChemistry[0], this.teamChemistry[1]],
      lastContactEvent: this.lastContactEvent ? { ...this.lastContactEvent } : null,
      courtActivity: [...this.courtActivityLog],
      isSetPoint,
      isMatchPoint,
      courtFormat: this.courtFormat,
    };
  }
}
