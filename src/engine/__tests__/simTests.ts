import * as d3 from 'd3';
import * as THREE from 'three';
import {
  buildArticulatedAthlete,
  solveTwoBoneArmIK,
  updateAthleteRigPose,
} from '../../rendering/AthleteBuilder';
import {
  ALL_VOLLEY_ACTIONS,
  ANIMATION_MAP,
  getActionSpeed,
  mapMatchEventToAction,
  resolveClip,
} from '../../rendering/animationMap';
import {
  ARM_JOINT_LIMITS_DEG,
  GLTFAnimationController,
  shortestPathSlerp,
} from '../../rendering/GLTFAnimationController';
import {
  computeRestPoseRetargetOffsets,
  detectRestPoseProfile,
  retargetAnimationClips,
} from '../../rendering/GLTFCharacterLoader';
import { buildArenaGroup } from '../../rendering/ArenaBuilder';
import {
  calculateWinningTeamMvp,
  computeCourtZoneFromPoint,
  resolveDisplayMatchHistory,
  resolveMatchCourtActivity,
  summarizeCourtActivity,
} from '../CourtActivityAnalytics';
import {
  BALL_RADIUS,
  isPointInCourt,
  predictBallLanding,
  sampleBallTrajectoryPoints,
  solveBallisticArc,
  stepBallPhysics,
} from '../BallPhysics';
import { getDailyChallengesForDate } from '../DailyChallenges';
import {
  advanceStructuredCompetition,
  computeAttributeUpgradeCost,
  computeCareerRank,
  computeEloDelta,
  createStructuredCompetition,
  getAccountLevelInfo,
  getRankedDivisionFromElo,
} from '../ProgressionSystem';
import {
  advanceTournamentBracket,
  applyTeamCustomizations,
  createDefaultSaveFile,
  createNewTournament,
  extractTwelveSkills,
  recordCareerSkillSnapshot,
  validateAndMigrateSave,
} from '../SaveManager';
import {
  computePlayerEvaluationMetrics,
  createStarterEvaluationInput,
} from '../TacticalAndEvaluationEngine';
import {
  AAA_REFERENCE_ATHLETE_FEMALE,
  AAA_REFERENCE_ATHLETE_MALE,
  ARENAS,
  DEFAULT_TEAMS,
} from '../TeamsData';
import {
  compactMatchReplayPackage,
  extractTacticalMoments,
  resolveMatchReplaysForStudio,
} from '../ReplayArchive';
import {
  AIDifficulty,
  ArenaId,
  BallState,
  DailyChallengeSpec,
  MatchRulesConfig,
  PlayerRole,
  PoseState,
  RallyPhase,
} from '../Types';
import { VolleySim } from '../VolleySim';

export interface TestCaseResult {
  name: string;
  category: string;
  passed: boolean;
  details: string;
}

const DEFAULT_RULES: MatchRulesConfig = {
  setsToWin: 3,
  pointsPerSet: 25,
  decidingSetPoints: 15,
  netHeightMeters: 2.43,
  enableLibero: true,
  enableRotationFaults: true,
};

export function runAllAutomatedTests(): TestCaseResult[] {
  const results: TestCaseResult[] = [];

  const assertTest = (category: string, name: string, fn: () => string) => {
    try {
      const details = fn();
      results.push({ category, name, passed: true, details });
    } catch (err) {
      results.push({
        category,
        name,
        passed: false,
        details: err instanceof Error ? err.message : String(err),
      });
    }
  };

  // 1. Aerodynamic Magnus Topspin Dip vs Float Trajectory
  assertTest('Physics', 'Magnus Topspin Dips Ball Faster Than Spinless Flight', () => {
    const baseBall = (): BallState => ({
      x: -8.0,
      y: 2.8,
      z: 0,
      vx: 20,
      vy: 3.5,
      vz: 0,
      spinX: 0,
      spinY: 0,
      spinZ: 0,
      isFloatServe: false,
      floatPhase: 0,
      lastTouchTeam: 0,
      lastTouchPlayerId: 'tok_1',
      contactsOnCurrentSide: 0,
      crossedNetSinceTouch: false,
      inPlay: true,
      lastSpeedKmh: 72,
    });

    const spinless = baseBall();
    const topspin = { ...baseBall(), spinZ: -25 };

    for (let i = 0; i < 20; i++) {
      stepBallPhysics(spinless, 2.43, 0.02);
      stepBallPhysics(topspin, 2.43, 0.02);
    }

    if (!(topspin.y < spinless.y - 0.12)) {
      throw new Error(
        `Expected topspin height (${topspin.y.toFixed(2)}m) < spinless (${spinless.y.toFixed(2)}m)`
      );
    }
    return `After 0.40s at 72 km/h: Topspin Y=${topspin.y.toFixed(2)}m vs No-Spin Y=${spinless.y.toFixed(2)}m`;
  });

  // 2. FIVB Court Line Boundary Precision
  assertTest('Rules & Boundaries', 'FIVB 18m x 9m Boundary & 5cm Line Footprint Check', () => {
    if (!isPointInCourt(8.98, 4.48)) throw new Error('Corner line touch should be IN');
    if (isPointInCourt(9.35, 0)) throw new Error('Ball beyond endline (9.35m) must be OUT');
    if (isPointInCourt(0, 4.75)) throw new Error('Ball beyond sideline (4.75m) must be OUT');
    return 'Verified line-touch margin IN at (8.98m, 4.48m) and OUT at (9.35m, 0.0m)';
  });

  // 3. Antenna Crossing Space Violation
  assertTest('Rules & Boundaries', 'Antenna / Outside Crossing Space Fault Detection', () => {
    const ball: BallState = {
      x: -0.2,
      y: 2.8,
      z: 4.85,
      vx: 14,
      vy: 1,
      vz: 0,
      spinX: 0,
      spinY: 0,
      spinZ: 0,
      isFloatServe: false,
      floatPhase: 0,
      lastTouchTeam: 0,
      lastTouchPlayerId: 'tok_1',
      contactsOnCurrentSide: 1,
      crossedNetSinceTouch: false,
      inPlay: true,
      lastSpeedKmh: 50,
    };
    const ev = stepBallPhysics(ball, 2.43, 0.04);
    if (!ev.antennaFault) {
      throw new Error('Crossing net plane outside Z=4.5m antenna did not trigger antennaFault');
    }
    return 'Crossing net at Z=4.85m accurately triggered FIVB Antenna Fault';
  });

  // 4. Official 6-Zone Clockwise Side-Out Rotation + Auto Libero Swap
  assertTest('Rotations & Roles', 'Clockwise 6-Zone Side-Out Rotation & Libero Back-Row Swap', () => {
    const sim = new VolleySim(DEFAULT_TEAMS[0], DEFAULT_TEAMS[1], DEFAULT_RULES);
    const setter = sim.players.find((p) => p.teamIndex === 0 && p.spec.role === PlayerRole.SETTER)!;
    const initialZone = setter.courtZone;
    sim.rotateTeamClockwise(0);
    if (setter.courtZone !== 6) {
      throw new Error(
        `Expected Zone 1 player to rotate clockwise to Zone 6, got ${setter.courtZone}`
      );
    }
    const frontLibero = sim.players.find(
      (p) =>
        p.teamIndex === 0 && p.spec.role === PlayerRole.LIBERO && [2, 3, 4].includes(p.courtZone)
    );
    if (frontLibero) {
      throw new Error('Libero remained illegally in front row (Zones 2-4) after rotation');
    }
    return `Setter rotated Z${initialZone} -> Z${setter.courtZone}; Libero restricted strictly to back row`;
  });

  // 5. Rally Scoring Side-Out
  assertTest('Gameplay & Scoring', 'AI vs AI Full Rally Simulation & Valid Score Progression', () => {
    const sim = new VolleySim(
      DEFAULT_TEAMS[0],
      DEFAULT_TEAMS[1],
      DEFAULT_RULES,
      'AI_VS_AI',
      AIDifficulty.PROFESSIONAL
    );

    let steps = 0;
    while (sim.scores[0] + sim.scores[1] === 0 && steps < 5400) {
      sim.step(1 / 60);
      steps++;
    }

    const totalPts = sim.scores[0] + sim.scores[1];
    if (totalPts !== 1) {
      throw new Error(
        `Expected a point to be scored within 90s of AI vs AI rally, got ${totalPts}`
      );
    }
    if (sim.phase !== RallyPhase.POINT_SCORED && sim.phase !== RallyPhase.PRE_SERVE) {
      throw new Error(`Unexpected rally phase ${sim.phase}`);
    }
    return `AI vs AI completed opening rally in ${(steps / 60).toFixed(2)}s (Score ${sim.scores[0]}-${sim.scores[1]})`;
  });

  // 6. Ballistic Arc Solver + Landing Predictor Consistency
  assertTest('AI & Kinematics', 'Ballistic Solver & Landing Predictor Convergence', () => {
    const from = { x: -7.0, y: 2.3, z: 1.5 };
    const target = { x: 5.5, y: BALL_RADIUS, z: -2.0 };
    const vel = solveBallisticArc(from, target, 0.95, 0);

    const testBall: BallState = {
      x: from.x,
      y: from.y,
      z: from.z,
      vx: vel.vx,
      vy: vel.vy,
      vz: vel.vz,
      spinX: 0,
      spinY: 0,
      spinZ: 0,
      isFloatServe: false,
      floatPhase: 0,
      lastTouchTeam: 0,
      lastTouchPlayerId: 'tok_1',
      contactsOnCurrentSide: 0,
      crossedNetSinceTouch: false,
      inPlay: true,
      lastSpeedKmh: 60,
    };

    const pred = predictBallLanding(testBall, 2.43, BALL_RADIUS);
    if (!pred) throw new Error('Landing predictor returned null');
    const errDist = Math.hypot(pred.x - target.x, pred.z - target.z);
    if (errDist > 1.25) {
      throw new Error(`Ballistic landing error ${errDist.toFixed(2)}m exceeded 1.25m tolerance`);
    }
    return `Predicted landing (${pred.x.toFixed(2)}, ${pred.z.toFixed(2)}) within ${errDist.toFixed(2)}m of target`;
  });

  // 7. Tournament Knockout Progression & Save Schema v3 Migration
  assertTest('Persistence & Modes', 'Tournament Advancement & Schema v3 Migration', () => {
    let tourney = createNewTournament('tokyo_raijin', AIDifficulty.ADVANCED);
    tourney = advanceTournamentBracket(tourney, 'QF1', 3, 1, DEFAULT_TEAMS);
    const sf1 = tourney.matches.find((m) => m.id === 'SF1')!;
    if (sf1.teamAId !== 'tokyo_raijin' || !sf1.teamBId) {
      throw new Error('Quarterfinal winner or CPU bracket match failed to populate Semifinal');
    }

    const recovered = validateAndMigrateSave({ corrupted: true, career: null });
    if (recovered.schemaVersion !== 3 || !recovered.career.athlete.firstName) {
      throw new Error(`Corrupted save payload failed graceful migration to v3 (got v${recovered.schemaVersion})`);
    }
    return `QF1 winner advanced to SF1 vs ${sf1.teamBId}; corrupted save recovered cleanly to v${recovered.schemaVersion}`;
  });

  // 8. Daily Challenge 10-Serve Streak & Timer Expiration
  assertTest('Daily Challenges', '10-Serve Streak Runtime, Reset-on-Miss & Timer Countdown', () => {
    const todays = getDailyChallengesForDate('2026-10-27');
    if (todays.length !== 3 || !todays.some((c) => c.id === 'daily_10_serve_streak')) {
      throw new Error('Expected deterministic 3-challenge daily slate including 10-Serve Streak');
    }

    const baseServe = todays.find((c) => c.id === 'daily_10_serve_streak')!;
    const serveSpec: DailyChallengeSpec = {
      ...baseServe,
      timeLimitSec: 10,
      targetCount: 2,
      resetOnMiss: true,
      arenaId: ArenaId.TRAINING_LAB,
    };

    const sim = new VolleySim(
      DEFAULT_TEAMS[0],
      DEFAULT_TEAMS[1],
      DEFAULT_RULES,
      'CAREER_LOCK',
      AIDifficulty.INTERMEDIATE,
      {
        careerPlayerId: DEFAULT_TEAMS[0].roster[0].id,
        dailyChallenge: serveSpec,
      }
    );

    if (!sim.dailyChallenge || sim.dailyChallenge.status !== 'ACTIVE') {
      throw new Error('DailyChallengeRuntime failed to initialize in ACTIVE state');
    }

    // Step 11 seconds while idle -> timer should expire and conclude challenge cleanly
    for (let i = 0; i < 670; i++) {
      sim.step(1 / 60);
      if (sim.phase === RallyPhase.MATCH_OVER) break;
    }

    const finalStatus: string = sim.dailyChallenge.status;
    if (finalStatus !== 'FAILED' || sim.phase !== RallyPhase.MATCH_OVER) {
      throw new Error('Expired daily challenge timer did not transition to FAILED / MATCH_OVER');
    }
    return `Verified 3 daily challenges (${todays.map((c) => c.id).join(', ')}) & timer expiry safeguard`;
  });

  // 9. 100-Level Account Curve, Skill Diminishing Returns & 11 Career Ranks
  assertTest('Progression & Ranks', '100 Account Levels, Diminishing Skill Costs & Career Ranks', () => {
    const lv1 = getAccountLevelInfo(0);
    const lvMax = getAccountLevelInfo(500_000);
    if (lv1.level !== 1 || lv1.title !== 'Beginner') {
      throw new Error(`Expected Level 1 Beginner at 0 XP, got L${lv1.level} ${lv1.title}`);
    }
    if (lvMax.level !== 100 || lvMax.title !== 'Volleyball Icon') {
      throw new Error(`Expected Level 100 Volleyball Icon cap, got L${lvMax.level} ${lvMax.title}`);
    }

    const cost65 = computeAttributeUpgradeCost(65);
    const cost92 = computeAttributeUpgradeCost(92);
    if (!(cost92 > cost65 * 4)) {
      throw new Error('Expected strong diminishing-returns VP cost above 90 rating');
    }

    const baseSave = createDefaultSaveFile();
    const startRank = computeCareerRank(baseSave.career);
    if (startRank.index < 1) throw new Error('Invalid career rank calculation');
    return `Verified L1 (${lv1.title}) -> L100 (${lvMax.title}); VP upgrade cost 65=${cost65} vs 92=${cost92}`;
  });

  // 10. 5-Tier Multi-Format Competitions & Elo Divisions
  assertTest('Competitions & Elo', 'Group+Knockout Advancement & Ranked Elo Division Math', () => {
    let comp = createStructuredCompetition({
      name: 'World Club Championship',
      tier: 5,
      format: 'GROUP_KNOCKOUT',
      pathway: 'CLUB',
      userTeamId: 'tokyo_raijin',
      difficulty: AIDifficulty.ELITE,
    });

    const userGroupMatches = comp.matches.filter(
      (m) =>
        (m.round === 'GROUP_A' || m.round === 'GROUP_B') &&
        (m.teamAId === 'tokyo_raijin' || m.teamBId === 'tokyo_raijin')
    );
    for (const gm of userGroupMatches) {
      const isA = gm.teamAId === 'tokyo_raijin';
      comp = advanceStructuredCompetition(comp, gm.id, isA ? 2 : 0, isA ? 0 : 2);
    }

    const sf1 = comp.matches.find((m) => m.id === 'SF1')!;
    if (!sf1.teamAId || !sf1.teamBId) {
      throw new Error('Completing Group Stage did not seed Semifinal bracket');
    }

    const deltaWin = computeEloDelta(1500, 1500, true);
    const divDiamond = getRankedDivisionFromElo(1860);
    if (deltaWin !== 16 || divDiamond.division !== 'Diamond') {
      throw new Error(`Unexpected Elo delta (${deltaWin}) or division (${divDiamond.fullLabel})`);
    }
    return `Group Stage seeded SF1 (${sf1.teamAId} vs ${sf1.teamBId}); 1860 Elo => ${divDiamond.fullLabel} (+${deltaWin} even win)`;
  });

  // 11. 12-Skill Radar Extraction & Over-Time Snapshot History
  assertTest('Performance Analytics', '12-Skill Radar Mapping & Historical Snapshot Tracking', () => {
    const baseSave = createDefaultSaveFile();
    const initialTwelve = extractTwelveSkills(baseSave.career.athlete.attributes);
    if (initialTwelve.length !== 12) {
      throw new Error(`Expected 12 radar skills, got ${initialTwelve.length}`);
    }

    const upgradedCareer = {
      ...baseSave.career,
      created: true,
      seasonNumber: 1,
      currentWeek: 2,
      athlete: {
        ...baseSave.career.athlete,
        attributes: {
          ...baseSave.career.athlete.attributes,
          spikingPower: baseSave.career.athlete.attributes.spikingPower + 6,
          spikingAccuracy: baseSave.career.athlete.attributes.spikingAccuracy + 6,
          blocking: baseSave.career.athlete.attributes.blocking + 4,
        },
      },
    };
    const nextHistory = recordCareerSkillSnapshot(upgradedCareer, 'Skill Upgrade');
    if (nextHistory.length !== 2) {
      throw new Error(`Expected Signing Day baseline + Week 2 upgrade snapshot, got ${nextHistory.length}`);
    }
    const baseSpk = extractTwelveSkills(nextHistory[0].attributes).find((s) => s.key === 'spiking')!.value;
    const curSpk = extractTwelveSkills(nextHistory[1].attributes).find((s) => s.key === 'spiking')!.value;
    if (curSpk - baseSpk !== 6) {
      throw new Error(`Expected +6 Spiking delta over baseline, got +${curSpk - baseSpk}`);
    }
    return `12 radar axes verified (${initialTwelve.map((s) => s.shortCode).join('/')}); Spiking ${baseSpk} -> ${curSpk} (+${curSpk - baseSpk})`;
  });

  // 12. Character LOD0 -> LOD2 Triangle Reduction & Analytical Two-Bone Arm IK
  assertTest('Character & IK', 'LOD0 -> LOD2 Triangle Reduction & Analytical Two-Bone Arm IK', () => {
    const sampleSpec = DEFAULT_TEAMS[0].roster[0];
    const sampleKit = DEFAULT_TEAMS[0].homeKit;

    const rigLod0 = buildArticulatedAthlete(sampleSpec, sampleKit, 1, 'high_pc');
    const rigLod1 = buildArticulatedAthlete(sampleSpec, sampleKit, 1, 'medium');
    const rigLod2 = buildArticulatedAthlete(sampleSpec, sampleKit, 1, 'mobile_opt');

    const tris0 = rigLod0.triangleCount;
    const tris1 = rigLod1.triangleCount;
    const tris2 = rigLod2.triangleCount;

    rigLod0.dispose();
    rigLod1.dispose();
    rigLod2.dispose();

    if (!(tris0 > tris1 && tris1 > tris2)) {
      throw new Error(`Expected monotonic LOD triangle reduction, got LOD0=${tris0}, LOD1=${tris1}, LOD2=${tris2}`);
    }

    const shoulderPos = new THREE.Vector3(0.24, 1.52, 0);
    const contactPos = new THREE.Vector3(0.32, 1.98, 0.24);
    const ik = solveTwoBoneArmIK(shoulderPos, contactPos, 0.305, 0.295, 1);
    const qNorm = ik.shoulderQuat.length();
    if (!ik.reachable || !Number.isFinite(qNorm) || Math.abs(qNorm - 1) > 1e-3) {
      throw new Error(`Invalid Two-Bone Arm IK solution: reachable=${ik.reachable}, quatNorm=${qNorm}`);
    }

    return `LOD0=${tris0} tris -> LOD1=${tris1} -> LOD2=${tris2} (-${Math.round((1 - tris2 / tris0) * 100)}%); IK d=${ik.clampedDistance.toFixed(2)}m`;
  });

  // 13. Momentum Acceleration Bounds & Adaptive Post-Match Coach Report
  assertTest('Locomotion & AI Coach', 'Momentum Acceleration Bounds & Adaptive Coach Diagnostics', () => {
    const sim = new VolleySim(
      DEFAULT_TEAMS[0],
      DEFAULT_TEAMS[1],
      DEFAULT_RULES,
      '1P_VS_AI',
      AIDifficulty.PROFESSIONAL
    );

    const p0 = sim.players.find((p) => p.spec.id === sim.controlledPlayerIds[0]) ?? sim.players[0];
    const startX = p0.x;
    sim.step(1 / 60, {
      moveX: 1,
      moveZ: 0,
      passPressed: false,
      setPressed: false,
      spikePressed: false,
      jumpPressed: false,
      sprintPressed: true,
      switchPressed: false,
    });
    const frameDeltaM = Math.abs(p0.x - startX);
    if (frameDeltaM > 0.22) {
      throw new Error(`Player teleported ${frameDeltaM.toFixed(3)}m in 1 frame instead of accelerating smoothly`);
    }

    const snap = sim.getSnapshot();
    if (!snap.coachingInsights || snap.coachingInsights.length < 1 || !snap.coachingInsights[0].recommendedDrillId) {
      throw new Error('Adaptive Coach failed to produce actionable drill-linked diagnostic insight');
    }

    return `First-frame sprint step=${(frameDeltaM * 100).toFixed(1)}cm (smooth inertia); Coach -> ${snap.coachingInsights[0].recommendedDrillId}`;
  });

  // 14. Official 16m × 8m Beach 2v2 Rules & 3D Aerodynamic Trajectory Sampler
  assertTest('Beach 2v2 & Physics', 'Official 16m × 8m Beach 2v2 Rules & 3D Trajectory Sampler', () => {
    const beachSim = new VolleySim(
      DEFAULT_TEAMS[0],
      DEFAULT_TEAMS[1],
      { ...DEFAULT_RULES, courtFormat: 'BEACH_2V2', setsToWin: 2, pointsPerSet: 21 },
      'AI_VS_AI',
      AIDifficulty.ADVANCED
    );

    if (beachSim.players.length !== 4) {
      throw new Error(`Expected 4 active athletes (2v2) on sand, got ${beachSim.players.length}`);
    }
    if (beachSim.players.some((p) => p.spec.role === PlayerRole.LIBERO)) {
      throw new Error('Libero must not be active in official FIVB Beach 2v2');
    }

    // Verify 16m x 8m sand ribbons (+/- 8.0m length, +/- 4.0m width)
    if (!isPointInCourt(8.04, 3.98, 'BEACH_2V2')) {
      throw new Error('Expected Beach 8.0m x 4.0m ribbon touch to register IN');
    }
    if (isPointInCourt(8.55, 0, 'BEACH_2V2')) {
      throw new Error('Expected X=8.55m to be OUT on 16m Beach court (even though IN on 18m Indoor)');
    }

    const sampleBall: BallState = {
      x: -7.6,
      y: 2.75,
      z: 0.4,
      vx: 18.5,
      vy: 4.2,
      vz: -0.6,
      spinX: 0,
      spinY: 0,
      spinZ: -22,
      isFloatServe: false,
      floatPhase: 0,
      lastTouchTeam: 0,
      lastTouchPlayerId: beachSim.players[0].spec.id,
      contactsOnCurrentSide: 1,
      crossedNetSinceTouch: false,
      inPlay: true,
      lastSpeedKmh: 68,
    };
    const arcPts = sampleBallTrajectoryPoints(sampleBall, 2.43, { courtFormat: 'BEACH_2V2' });
    if (arcPts.length < 10 || arcPts[arcPts.length - 1].y > BALL_RADIUS + 0.05) {
      throw new Error(`Expected 3D trajectory curve to reach sand surface, got ${arcPts.length} pts ending at Y=${arcPts[arcPts.length - 1].y.toFixed(2)}m`);
    }

    return `2v2 sand verified (4 players, 16m×8m bounds); 3D debug curve sampled ${arcPts.length} pts -> X=+${arcPts[arcPts.length - 1].x.toFixed(2)}m`;
  });

  // 15. 10-Domain Coach Evaluation, Team Lineup Swaps, Shop Persistence & Block/Dive Controls
  assertTest(
    'Pro UI & Coaching',
    '10-Domain Evaluation, Team Lineup Swaps, Shop Persistence & Block/Dive Controls',
    () => {
      // 1. 10-Domain Evaluation & Closed-Loop Adaptive Reallocation
      const evalInput = createStarterEvaluationInput('Alex Carter', PlayerRole.OUTSIDE_HITTER);
      const metrics = computePlayerEvaluationMetrics(evalInput);
      if (metrics.overallComposite < 40 || metrics.overallComposite > 95) {
        throw new Error(`Unexpected composite score: ${metrics.overallComposite}`);
      }
      const totalMins = metrics.adaptivePlan.adjustedSessionAllocation.reduce(
        (s, item) => s + item.minutesPerSession,
        0
      );
      if (totalMins !== 100) {
        throw new Error(`Expected 100-min adaptive court drill allocation, got ${totalMins}`);
      }

      // 2. Team Lineup Order Swap & Save Migration
      const baseTeam = DEFAULT_TEAMS[0];
      const reversedIds = [...baseTeam.roster.map((a) => a.id)].reverse();
      const customized = applyTeamCustomizations(baseTeam, {}, {}, {
        [baseTeam.id]: { formation: '6-2', rosterOrderIds: reversedIds },
      });
      if (customized.roster[0].id !== reversedIds[0]) {
        throw new Error('Team lineup order swap did not apply starter slot 0');
      }

      const migrated = validateAndMigrateSave({ schemaVersion: 1, playerName: 'Pro Tester' });
      if (
        migrated.settings.keyBindings.block !== 'KeyB' ||
        migrated.settings.keyBindings.dive !== 'KeyV' ||
        !migrated.account.ownedShopItemIds?.includes('uni_pro_home')
      ) {
        throw new Error('Save migration missed Block/Dive bindings or starter Shop cosmetics');
      }

      // 3. Dedicated Block & Dive Simulation Actions
      const ctrlSim = new VolleySim(
        DEFAULT_TEAMS[0],
        DEFAULT_TEAMS[1],
        DEFAULT_RULES,
        '1P_VS_AI',
        AIDifficulty.INTERMEDIATE
      );
      ctrlSim.phase = RallyPhase.IN_PLAY;
      ctrlSim.ball.inPlay = true;
      ctrlSim.ball.x = -4.0;
      ctrlSim.ball.y = 1.1;
      ctrlSim.ball.z = 0;
      const controlled = ctrlSim.players.find(
        (p) => p.spec.id === ctrlSim.controlledPlayerIds[0]
      )!;
      controlled.y = 0;
      controlled.actionCooldown = 0;
      const idleInput = {
        moveX: 0,
        moveZ: 0,
        passPressed: false,
        setPressed: false,
        spikePressed: false,
        jumpPressed: false,
        sprintPressed: false,
        switchPressed: false,
      };
      ctrlSim.step(1 / 60, { ...idleInput, divePressed: true }, idleInput);
      const poseAfterDive: PoseState = controlled.pose;
      if (poseAfterDive !== PoseState.DIVE) {
        throw new Error(`Expected dedicated divePressed to enter DIVE pose, got ${poseAfterDive}`);
      }

      // Reset grounded and test dedicated Block command
      controlled.pose = PoseState.IDLE;
      controlled.poseTimer = 0;
      controlled.actionCooldown = 0;
      controlled.x = -1.8;
      controlled.y = 0;
      ctrlSim.step(1 / 60, { ...idleInput, blockPressed: true }, idleInput);
      const refreshedPlayer = ctrlSim.players.find((p) => p.spec.id === controlled.spec.id)!;
      if (refreshedPlayer.pose !== PoseState.BLOCK_REACH || refreshedPlayer.vy <= 0) {
        throw new Error(
          `Expected dedicated blockPressed to trigger BLOCK_REACH jump, got ${refreshedPlayer.pose}`
        );
      }

      return `Eval=${metrics.overallComposite}/100 (100m drill allocation); Lineup 6-2 swap OK; Block/Dive inputs verified`;
    }
  );

  // 16. AAA Reference Athletes, GPU-Instanced Stadium Crowd & Replay Studio Archive
  assertTest(
    'AAA Presentation',
    'AAA Reference Athletes, GPU Crowd System & Replay Studio Archive',
    () => {
      // 1. AAA Male & Female Reference Characters + New Poses & Emotions
      const maleRig = buildArticulatedAthlete(
        AAA_REFERENCE_ATHLETE_MALE,
        DEFAULT_TEAMS[0].homeKit,
        1,
        'high_pc'
      );
      const femaleRig = buildArticulatedAthlete(
        AAA_REFERENCE_ATHLETE_FEMALE,
        DEFAULT_TEAMS[1].homeKit,
        1,
        'high_pc'
      );
      if (maleRig.triangleCount < 800 || femaleRig.triangleCount < 800) {
        throw new Error(
          `Expected high_pc AAA reference rigs >=800 tris, got M=${maleRig.triangleCount}, F=${femaleRig.triangleCount}`
        );
      }

      for (const pose of [
        PoseState.SPRINT,
        PoseState.ROLL_RECOVERY,
        PoseState.MISTAKE_REACT,
        PoseState.COMMUNICATE,
      ]) {
        updateAthleteRigPose(maleRig, {
          pose,
          poseTimer: 0.18,
          elapsedTime: 1.2,
          speed: 5.4,
          vx: 4.2,
          vz: 0.5,
          vy: 0,
          ballWorldPos: new THREE.Vector3(0.4, 2.8, 0),
          expression: 'CELEBRATION',
        });
      }
      maleRig.disposables.forEach((d) => d.dispose());
      femaleRig.disposables.forEach((d) => d.dispose());

      // 2. GPU-Instanced Stadium Spectator System & Event Reactions
      const olympicSpec = ARENAS.find((a) => a.id === ArenaId.OLYMPIC_GRAND) ?? ARENAS[0];
      const builtArena = buildArenaGroup(
        olympicSpec,
        2.43,
        false,
        'balanced',
        1,
        'INDOOR_6V6',
        {
          homePrimaryHex: DEFAULT_TEAMS[0].homeKit.primary,
          homeSecondaryHex: DEFAULT_TEAMS[0].homeKit.secondary,
          awayPrimaryHex: DEFAULT_TEAMS[1].awayKit.primary,
          awaySecondaryHex: DEFAULT_TEAMS[1].awayKit.secondary,
          homeShortCode: DEFAULT_TEAMS[0].shortCode,
          awayShortCode: DEFAULT_TEAMS[1].shortCode,
          isSoftwareGl: true,
        }
      );
      const specCount = builtArena.crowdController.getSpectatorCount();
      if (specCount < 200) {
        throw new Error(`Expected >=200 instanced 3D spectators in Olympic Arena, got ${specCount}`);
      }
      builtArena.crowdController.triggerReaction('SPIKE_EXCITEMENT', 0, 2.5);
      if (builtArena.crowdController.getActiveReaction() !== 'SPIKE_EXCITEMENT') {
        throw new Error('Crowd controller failed to enter SPIKE_EXCITEMENT state');
      }
      builtArena.crowdController.update(0.5, 1 / 60, {
        ballX: 3.4,
        rallyContacts: 7,
        isSetOrMatchPoint: true,
      });
      builtArena.disposables.forEach((d) => d.dispose());

      // 3. Replay Studio Compaction & Tactical Moment Extraction
      const defaultSave = createDefaultSaveFile();
      const studioReplays = resolveMatchReplaysForStudio({
        savedReplays: defaultSave.savedReplays,
        matchHistory: defaultSave.matchHistory,
        clubTeamId: defaultSave.career.clubTeamId,
        careerAthlete: defaultSave.career.athlete,
      });
      if (studioReplays.length < 3 || studioReplays[0].frames.length < 60) {
        throw new Error(
          `Expected >=3 studio replays with >=60 frames, got ${studioReplays.length} replays`
        );
      }
      const moments = extractTacticalMoments(studioReplays[0]);
      if (moments.length < 4) {
        throw new Error(`Expected >=4 tactical moments in Replay Studio, got ${moments.length}`);
      }

      const compacted = compactMatchReplayPackage({
        id: 'test_replay_1',
        dateIso: new Date().toISOString(),
        mode: 'Career',
        arenaId: ArenaId.METRO_DOME,
        homeTeam: DEFAULT_TEAMS[0],
        awayTeam: DEFAULT_TEAMS[1],
        userWon: true,
        finalSnapshot: studioReplays[0].finalSnapshot,
        rawFrames: studioReplays[0].frames,
      });
      if (compacted.frames.length === 0 || compacted.highlights.length === 0) {
        throw new Error('compactMatchReplayPackage failed to preserve frames and highlights');
      }

      return `AAA M/F rigs (${maleRig.triangleCount} tris); Olympic Crowd=${specCount} fans; Replay Studio=${studioReplays.length} matches/${moments.length} tactical clips`;
    }
  );

  // 17. Match History Court Activity & D3 Heatmap Telemetry
  assertTest(
    'Court Heatmap (D3)',
    'Match History Details & D3 Court Activity Heatmap (Hits, Spikes, Digs)',
    () => {
      // 1. Live VolleySim courtActivity capture during simulated rallies
      const sim = new VolleySim(
        DEFAULT_TEAMS[0],
        DEFAULT_TEAMS[1],
        {
          setsToWin: 1,
          pointsPerSet: 15,
          decidingSetPoints: 15,
          netHeightMeters: 2.43,
          enableLibero: true,
          enableRotationFaults: true,
        },
        'AI_VS_AI',
        AIDifficulty.ADVANCED
      );
      for (let i = 0; i < 650; i++) {
        sim.step(1 / 60);
      }
      const snap = sim.getSnapshot();
      if (!snap.courtActivity || snap.courtActivity.length < 2) {
        throw new Error(
          `Expected VolleySim to record live courtActivity events, got ${snap.courtActivity?.length ?? 0}`
        );
      }
      for (const ev of snap.courtActivity) {
        if (ev.zone < 1 || ev.zone > 6) {
          throw new Error(`Invalid FIVB zone ${ev.zone} on courtActivity event`);
        }
        if (!['HIT', 'SPIKE', 'DIG'].includes(ev.action)) {
          throw new Error(`Unexpected action ${ev.action}`);
        }
      }

      // 2. Match History resolution & player court activity summary
      const save = createDefaultSaveFile();
      const historyList = resolveDisplayMatchHistory(save);
      if (historyList.length < 3) {
        throw new Error(`Expected >=3 display match history items, got ${historyList.length}`);
      }
      const resolved = resolveMatchCourtActivity(historyList[0], save);
      const userEvents = resolved.events.filter((e) => e.playerId === resolved.primaryPlayerId);
      const summary = summarizeCourtActivity(userEvents);
      if (summary.hits < 1 || summary.spikes < 1 || summary.digs < 1) {
        throw new Error(
          `Expected non-zero hits, spikes, and digs for primary player, got H=${summary.hits}, S=${summary.spikes}, D=${summary.digs}`
        );
      }

      // 3. Verify FIVB spatial zone mapping & D3 contourDensity computation
      if (computeCourtZoneFromPoint(-1.5, -3.0, 0, 'INDOOR_6V6') !== 4) {
        throw new Error('Expected (-1.5, -3.0) on Home side to map to FIVB Zone 4');
      }
      if (computeCourtZoneFromPoint(-6.5, 2.8, 0, 'INDOOR_6V6') !== 1) {
        throw new Error('Expected (-6.5, 2.8) on Home side to map to FIVB Zone 1');
      }

      const xSc = d3.scaleLinear().domain([-10.05, 9.65]).range([34, 716]);
      const zSc = d3.scaleLinear().domain([-5.15, 5.15]).range([28, 362]);
      const contours = d3
        .contourDensity<(typeof userEvents)[number]>()
        .x((d) => xSc(d.x))
        .y((d) => zSc(d.z))
        .size([740, 396])
        .bandwidth(27)
        .thresholds(8)(userEvents);

      if (contours.length === 0) {
        throw new Error('D3 contourDensity produced zero contours for player court events');
      }

      // 4. Verify Match MVP strictly picks highest total points on the WINNING team
      if (resolved.mvpPlayer.teamIndex !== (historyList[0].userWon ? 0 : 1)) {
        throw new Error('Resolved Match MVP must belong to the winning team');
      }
      const maxWinPts = Math.max(
        ...resolved.boxScore
          .filter((p) => p.teamIndex === resolved.winningTeamIndex)
          .map((p) => p.points)
      );
      if (resolved.mvpPlayer.points !== maxWinPts) {
        throw new Error(
          `Expected Match MVP to have winning team max points (${maxWinPts}), got ${resolved.mvpPlayer.points}`
        );
      }

      // Verify losing-team higher scorer does NOT steal Match MVP from winning team
      const mvpCheck = calculateWinningTeamMvp(
        [
          {
            playerId: 'losing_star',
            playerName: 'Losing Scorer',
            jerseyNumber: 9,
            role: PlayerRole.OUTSIDE_HITTER,
            teamIndex: 1,
            teamCode: 'AWY',
            isUserPlayer: false,
            points: 28,
            kills: 24,
            blocks: 2,
            aces: 2,
            digs: 8,
            assists: 1,
          },
          {
            playerId: 'winning_leader',
            playerName: 'Winning MVP',
            jerseyNumber: 10,
            role: PlayerRole.OPPOSITE,
            teamIndex: 0,
            teamCode: 'HOM',
            isUserPlayer: true,
            points: 21,
            kills: 17,
            blocks: 2,
            aces: 2,
            digs: 7,
            assists: 1,
          },
          {
            playerId: 'winning_second',
            playerName: 'Winning Support',
            jerseyNumber: 4,
            role: PlayerRole.MIDDLE_BLOCKER,
            teamIndex: 0,
            teamCode: 'HOM',
            isUserPlayer: false,
            points: 14,
            kills: 9,
            blocks: 4,
            aces: 1,
            digs: 3,
            assists: 0,
          },
        ],
        0
      );
      if (mvpCheck.playerId !== 'winning_leader') {
        throw new Error(`Expected winning_leader as Match MVP, got ${mvpCheck.playerId}`);
      }

      return `MVP=${resolved.mvpPlayer.playerName} (${resolved.mvpPlayer.points} PTS, ${resolved.mvpPlayer.teamCode}); Player H/S/D=${summary.hits}/${summary.spikes}/${summary.digs}; D3 KDE=${contours.length}`;
    }
  );

  // 18. Data-Driven GLTF Animation Controller, Action Map, Priority, One-Shot Return & Retargeting
  assertTest(
    'GLTF Animation System',
    'Data-Driven ANIMATION_MAP, Crossfade Priority, One-Shot Return & Bone Retargeting',
    () => {
      // 1. Verify ANIMATION_MAP covers all 13 VolleyActions, resolveClip, mapMatchEventToAction & getActionSpeed
      if (ALL_VOLLEY_ACTIONS.length !== 13) {
        throw new Error(`Expected 13 VolleyActions, got ${ALL_VOLLEY_ACTIONS.length}`);
      }
      if (
        mapMatchEventToAction('spike') !== 'spike' ||
        mapMatchEventToAction('point_won') !== 'celebrate' ||
        mapMatchEventToAction('point_lost') !== 'disappointed' ||
        mapMatchEventToAction('unknown_custom_event') !== 'idle'
      ) {
        throw new Error('mapMatchEventToAction failed canonical event mapping');
      }

      const fastAttacker = {
        role: PlayerRole.OPPOSITE,
        attributes: {
          ...DEFAULT_TEAMS[0].roster[0].attributes,
          spikingPower: 99,
          jumpReach: 99,
          movementSpeed: 98,
          reactionTime: 98,
        },
      };
      const slowBlocker = {
        role: PlayerRole.MIDDLE_BLOCKER,
        attributes: {
          ...DEFAULT_TEAMS[0].roster[0].attributes,
          spikingPower: 52,
          jumpReach: 55,
          movementSpeed: 50,
          reactionTime: 52,
        },
      };
      const fastSpd = getActionSpeed('spike', fastAttacker);
      const slowSpd = getActionSpeed('spike', slowBlocker);
      if (fastSpd > 1.2 || slowSpd < 0.9 || !(fastSpd > slowSpd)) {
        throw new Error(
          `Expected getActionSpeed clamped in [0.9, 1.2] with fast > slow, got fast=${fastSpd}, slow=${slowSpd}`
        );
      }

      // 2. Build a standalone humanoid Bone hierarchy & synthetic clips (zero React dependencies)
      const root = new THREE.Group();
      const pelvis = new THREE.Bone();
      pelvis.name = 'pelvis';
      pelvis.position.set(0, 1.0, 0);
      const spine2 = new THREE.Bone();
      spine2.name = 'spine_02';
      spine2.position.set(0, 0.25, 0);
      const head = new THREE.Bone();
      head.name = 'head';
      head.position.set(0, 0.45, 0);
      pelvis.add(spine2);
      spine2.add(head);
      root.add(pelvis);

      const mkClip = (name: string, dur: number, rotX: number) =>
        new THREE.AnimationClip(name, dur, [
          new THREE.QuaternionKeyframeTrack(
            'spine_02.quaternion',
            [0, dur * 0.5, dur],
            [0, 0, 0, 1, Math.sin(rotX * 0.5), 0, 0, Math.cos(rotX * 0.5), 0, 0, 0, 1]
          ),
        ]);

      const testClips = [
        mkClip('Player_Idle_Base', 1.0, 0.04),
        mkClip('Court_Ready_Split', 0.8, 0.12),
        mkClip('Power_Attack_Hit', 0.4, 0.45),
      ];

      // Verify case-insensitive partial match in resolveClip ('Attack' -> spike)
      const resolvedSpike = resolveClip(testClips, 'spike');
      if (!resolvedSpike || resolvedSpike.name !== 'Power_Attack_Hit') {
        throw new Error(`resolveClip failed partial match for spike: got ${resolvedSpike?.name}`);
      }

      const controller = new GLTFAnimationController(root, testClips, {
        inRally: true,
        headLookAt: true,
        torsoLean: true,
        weightAndPosture: true,
        realism: 0.9,
      });

      if (controller.getCurrentAction() !== 'idle') {
        throw new Error(`Expected initial action 'idle', got ${controller.getCurrentAction()}`);
      }

      // Playing same looping action again should not restart time
      controller.update(0.25);
      const tBefore = controller.getDiagnostics().clipTime;
      controller.play('idle');
      const tAfter = controller.getDiagnostics().clipTime;
      if (Math.abs(tAfter - tBefore) > 1e-4) {
        throw new Error('Replaying active looping action reset clip time (flicker)');
      }

      // Play one-shot 'spike' (priority 85), ensure lower-priority 'ready' (priority 10) cannot interrupt it mid-swing
      let completedCount = 0;
      controller.play('spike', {
        speed: 1.0,
        blendTime: 0.08,
        onComplete: () => {
          completedCount++;
        },
      });
      if (controller.getCurrentAction() !== 'spike') {
        throw new Error('Failed to start spike action');
      }
      controller.update(0.1);
      controller.play('ready'); // lower priority -> must be ignored while spike one-shot is running
      if (controller.getCurrentAction() !== 'spike') {
        throw new Error('Lower-priority ready interrupted active high-priority spike');
      }

      // Advance past 0.4s one-shot duration -> must fire onComplete and auto-return to 'ready' (inRally: true)
      controller.update(0.08);
      controller.update(0.08);
      controller.update(0.08);
      controller.update(0.1);
      if (completedCount !== 1 || controller.getCurrentAction() !== 'ready') {
        throw new Error(
          `Expected spike onComplete=1 and return to 'ready' in rally, got count=${completedCount}, action=${controller.getCurrentAction()}`
        );
      }

      // Missing clip ('dive' not in testClips) must warn once, never throw, and fall back to 'idle'
      controller.play('dive');
      controller.play('dive');
      if (
        controller.getCurrentAction() !== 'idle' ||
        controller.getMissingClipWarnings().length !== 1
      ) {
        throw new Error(
          `Expected missing 'dive' to warn once and fall back to 'idle', got warnings=${controller.getMissingClipWarnings().length}`
        );
      }

      // Retarget external Mixamo-named track ('mixamorigHips.quaternion') onto canonical 'pelvis'
      const mixamoClip = new THREE.AnimationClip('Mixamo_Jump', 0.5, [
        new THREE.QuaternionKeyframeTrack(
          'mixamorigHips.quaternion',
          [0, 0.5],
          [0, 0, 0, 1, 0, 0, 0, 1]
        ),
        new THREE.QuaternionKeyframeTrack(
          'UnknownAlienTentacle.quaternion',
          [0, 0.5],
          [0, 0, 0, 1, 0, 0, 0, 1]
        ),
      ]);
      let unmatchedReported: string[] = [];
      const retargetedClips = retargetAnimationClips(
        [mixamoClip],
        {
          pelvis,
          spine_02: spine2,
          head,
        },
        (u) => {
          unmatchedReported = u;
        }
      );
      if (
        retargetedClips.length !== 1 ||
        retargetedClips[0].tracks.length !== 1 ||
        retargetedClips[0].tracks[0].name !== 'pelvis.quaternion' ||
        !unmatchedReported.includes('UnknownAlienTentacle')
      ) {
        throw new Error('retargetAnimationClips failed Mixamo alias mapping or unmatched reporting');
      }

      controller.dispose();
      return `13 VolleyActions (${ANIMATION_MAP.spike.clipNames[0]}..); speed [${slowSpd.toFixed(2)}x..${fastSpd.toFixed(2)}x]; priority, one-shot->ready, fallback & Mixamo retarget OK`;
    }
  );

  // 19. Hand & Wrist Over-Rotation Fix: Joint Limits, 60/40 Twist Split, Shortest-Path Slerp, Rest-Pose Offset & Multi-Speed Audit
  assertTest(
    'Hand & Wrist Fix',
    'Joint Limits, 60/40 Forearm Twist, Shortest-Path Slerp, Rest-Pose Offset & 0.5x/1.0x/1.5x Clip Audit',
    () => {
      // A. Shortest-Path Quaternion Slerp must negate antipodal target (dot < 0)
      const qIdentity = new THREE.Quaternion(0, 0, 0, 1);
      const qAntipodal = new THREE.Quaternion(0, 0.0871557, 0, -0.9961947).normalize(); // ~10 deg Y but negative hemisphere
      if (qIdentity.dot(qAntipodal) >= 0) {
        throw new Error('Test setup expected negative dot product');
      }
      const qMid = new THREE.Quaternion();
      shortestPathSlerp(qMid, qIdentity, qAntipodal, 0.5);
      // Midpoint along shortest path is ~5 deg (w > 0.998), NOT ~175 deg (w ~ 0.04)
      if (Math.abs(qMid.w) < 0.995) {
        throw new Error(`shortestPathSlerp took the long 350-deg path: w=${qMid.w.toFixed(4)}`);
      }

      // B. Build an anatomical 53-bone standing A-pose rig matching MakeHuman GLB rest offsets
      const buildStandingAPoseRig = (withTwistBones: boolean = false) => {
        const root = new THREE.Group();
        const mkBone = (
          name: string,
          parent: THREE.Object3D,
          x: number,
          y: number,
          z: number
        ) => {
          const b = new THREE.Bone();
          b.name = name;
          b.position.set(x, y, z);
          parent.add(b);
          return b;
        };
        const pelvis = mkBone('pelvis', root, 0, 1.06, 0);
        const spine01 = mkBone('spine_01', pelvis, 0, 0.1, 0);
        const spine02 = mkBone('spine_02', spine01, 0, 0.14, 0);
        const spine03 = mkBone('spine_03', spine02, 0, 0.14, 0);
        const neck = mkBone('neck_01', spine03, 0, 0.16, 0);
        mkBone('head', neck, 0, 0.1, 0);

        const clavL = mkBone('clavicle_l', spine03, 0.04, 0.12, 0.02);
        const upperL = mkBone('upperarm_l', clavL, 0.14, -0.01, -0.02);
        const lowerL = mkBone('lowerarm_l', upperL, 0.068, -0.296, -0.036);
        let handParentL: THREE.Bone = lowerL;
        if (withTwistBones) {
          handParentL = mkBone('lowerarm_twist_l', lowerL, 0.01, -0.14, 0.05);
        }
        const handL = mkBone(
          'hand_l',
          handParentL,
          withTwistBones ? 0.01 : 0.02,
          withTwistBones ? -0.141 : -0.281,
          withTwistBones ? 0.051 : 0.101
        );
        mkBone('index_01_l', handL, -0.015, -0.09, 0.03);
        mkBone('thumb_01_l', handL, -0.02, -0.04, 0.04);

        const clavR = mkBone('clavicle_r', spine03, -0.04, 0.12, 0.02);
        const upperR = mkBone('upperarm_r', clavR, -0.14, -0.01, -0.02);
        const lowerR = mkBone('lowerarm_r', upperR, -0.068, -0.296, -0.036);
        let handParentR: THREE.Bone = lowerR;
        if (withTwistBones) {
          handParentR = mkBone('lowerarm_twist_r', lowerR, -0.01, -0.14, 0.05);
        }
        const handR = mkBone(
          'hand_r',
          handParentR,
          withTwistBones ? -0.01 : -0.02,
          withTwistBones ? -0.141 : -0.281,
          withTwistBones ? 0.051 : 0.101
        );
        mkBone('index_01_r', handR, 0.015, -0.09, 0.03);
        mkBone('thumb_01_r', handR, 0.02, -0.04, 0.04);

        mkBone('thigh_l', pelvis, 0.1, -0.06, 0);
        mkBone('thigh_r', pelvis, -0.1, -0.06, 0);
        root.updateMatrixWorld(true);

        const bones: Record<string, THREE.Bone> = {};
        root.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            bones[obj.name] = obj as THREE.Bone;
          }
        });
        return { root, bones };
      };

      const { root, bones } = buildStandingAPoseRig(false);

      // C. Rest-Pose Detection & T-Pose -> A-Pose Per-Bone Retargeting Offset
      const poseCheck = detectRestPoseProfile(bones);
      if (poseCheck.pose !== 'A_POSE' || poseCheck.armDropDeg < 50) {
        throw new Error(
          `Expected standing A_POSE detection (>50 deg drop), got ${poseCheck.pose} (${poseCheck.armDropDeg.toFixed(1)} deg)`
        );
      }
      const retargetReport = computeRestPoseRetargetOffsets(bones, {
        inferredMixamoTPose: true,
      });
      if (
        !retargetReport.offsetsByActualBoneName.get('upperarm_l') ||
        !retargetReport.offsetsByActualBoneName.get('upperarm_r') ||
        retargetReport.largeOffsetWarnings.length === 0
      ) {
        throw new Error('Expected T-pose -> A-pose retargeting offsets & warning for >12 deg delta');
      }

      // D. Audit synthesized volleyball clips (idle, ready, spike, set, dig, dive, block + all 13 actions)
      // at 0.5x, 1.0x, and 1.5x speed with Hand IK + procedural layers active
      const ctrl = new GLTFAnimationController({ modelRoot: root, bones }, [], {
        jointLimits: true,
        handIK: true,
        breathing: true,
        weightAndPosture: true,
        headLookAt: true,
        torsoLean: true,
        realism: 1.0,
        inRally: true,
      });

      const requiredClips = [
        'idle',
        'ready',
        'spike',
        'set',
        'dig',
        'dive',
        'block',
        ...ALL_VOLLEY_ACTIONS,
      ] as const;
      const uniqueClips = Array.from(new Set(requiredClips));
      const speeds = [0.5, 1.0, 1.5];

      let maxWristFlexSeen = 0;
      let maxWristDevSeen = 0;
      let maxForearmTwistSeen = 0;
      let maxElbowFlexSeen = 0;

      for (const spd of speeds) {
        for (const clipId of uniqueClips) {
          ctrl.setContext({
            athleteWorldPos: { x: 0, y: 0, z: 0 },
            facingYaw: 0,
            netHeightMeters: 2.43,
            ballWorldPos:
              clipId === 'set'
                ? { x: 0, y: 2.38, z: 0.24 }
                : clipId === 'dig' || clipId === 'receive'
                ? { x: 0, y: 1.02, z: 0.48 }
                : { x: 0.14, y: 2.35, z: 0.34 },
          });
          ctrl.playClip(clipId, { loopOverride: 'REPEAT', timeScale: spd });

          for (let stepIdx = 0; stepIdx < 36; stepIdx++) {
            ctrl.step(1 / 60, true);
            const entries = ctrl.getDiagnostics().boneRotations;
            if (entries.length !== 6) {
              throw new Error(`Expected 6 arm bone telemetry entries, got ${entries.length}`);
            }
            for (const entry of entries) {
              if (entry.exceededLimit) {
                throw new Error(
                  `Joint limit exceeded in clip '${clipId}' @ ${spd}x on ${entry.bone}: primary=${entry.primaryDeg}°, secondary=${entry.secondaryDeg}°, twist=${entry.twistDeg}° (${entry.flags.join(',')})`
                );
              }
              if (entry.bone.startsWith('hand_')) {
                maxWristFlexSeen = Math.max(maxWristFlexSeen, Math.abs(entry.primaryDeg));
                maxWristDevSeen = Math.max(maxWristDevSeen, Math.abs(entry.secondaryDeg));
                if (Math.abs(entry.primaryDeg) > ARM_JOINT_LIMITS_DEG.wrist.flexExtMax + 0.5) {
                  throw new Error(`Wrist flexion exceeded 70 deg on ${entry.bone}`);
                }
                if (Math.abs(entry.secondaryDeg) > ARM_JOINT_LIMITS_DEG.wrist.sideToSideMax + 0.5) {
                  throw new Error(`Wrist deviation exceeded 30 deg on ${entry.bone}`);
                }
              } else if (entry.bone.startsWith('lowerarm_')) {
                maxElbowFlexSeen = Math.max(maxElbowFlexSeen, entry.primaryDeg);
                maxForearmTwistSeen = Math.max(
                  maxForearmTwistSeen,
                  Math.abs(entry.combinedForearmTwistDeg ?? entry.twistDeg)
                );
                if (
                  entry.primaryDeg < ARM_JOINT_LIMITS_DEG.elbow.flexMin - 0.5 ||
                  entry.primaryDeg > ARM_JOINT_LIMITS_DEG.elbow.flexMax + 0.5 ||
                  Math.abs(entry.secondaryDeg) > 0.6
                ) {
                  throw new Error(
                    `Elbow hinge violated on ${entry.bone}: flex=${entry.primaryDeg}°, lateral=${entry.secondaryDeg}°`
                  );
                }
              }
            }
          }
        }
      }

      // E. Verify zero procedural accumulation across 300 frames of 'ready'
      ctrl.playClip('ready', { loopOverride: 'REPEAT', timeScale: 1.0 });
      ctrl.step(1 / 60, true);
      const clavStart = bones.clavicle_l.quaternion.clone();
      for (let i = 0; i < 300; i++) {
        ctrl.step(1 / 60, true);
      }
      const clavAngleDriftDeg =
        2 *
        Math.acos(Math.min(1, Math.abs(clavStart.dot(bones.clavicle_l.quaternion)))) *
        (180 / Math.PI);
      if (clavAngleDriftDeg > 5.0) {
        throw new Error(
          `Procedural rotation accumulated on clavicle_l over 300 frames: drift=${clavAngleDriftDeg.toFixed(2)}°`
        );
      }

      // F. Verify 60% Forearm / 40% Hand twist split when a clip injects pure 70° wrist twist
      const twistTestQuat = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(-0.02, -0.281, 0.101).normalize(),
        (70 * Math.PI) / 180
      );
      const pureWristTwistClip = new THREE.AnimationClip('Idle', 1.0, [
        new THREE.QuaternionKeyframeTrack(
          'hand_r.quaternion',
          [0, 1.0],
          [
            twistTestQuat.x,
            twistTestQuat.y,
            twistTestQuat.z,
            twistTestQuat.w,
            twistTestQuat.x,
            twistTestQuat.y,
            twistTestQuat.z,
            twistTestQuat.w,
          ]
        ),
      ]);
      const { root: splitRoot, bones: splitBones } = buildStandingAPoseRig(false);
      const splitCtrl = new GLTFAnimationController(
        { modelRoot: splitRoot, bones: splitBones },
        [pureWristTwistClip],
        {
          jointLimits: true,
          handIK: false,
          breathing: false,
          weightAndPosture: false,
          headLookAt: false,
          torsoLean: false,
        }
      );
      splitCtrl.playClip('idle', { loopOverride: 'REPEAT', timeScale: 1.0 });
      splitCtrl.step(1 / 60, true);
      const splitDiag = splitCtrl.getDiagnostics().boneRotations;
      const foreEntry = splitDiag.find((b) => b.bone === 'lowerarm_r')!;
      const handEntry = splitDiag.find((b) => b.bone === 'hand_r')!;
      const ratioFore = Math.abs(foreEntry.twistDeg) / 70;
      const ratioHand = Math.abs(handEntry.twistDeg) / 70;
      if (Math.abs(ratioFore - 0.6) > 0.06 || Math.abs(ratioHand - 0.4) > 0.06) {
        throw new Error(
          `Expected 60/40 forearm-to-hand twist distribution, got forearm=${foreEntry.twistDeg.toFixed(1)}° (${(ratioFore * 100).toFixed(0)}%) / hand=${handEntry.twistDeg.toFixed(1)}° (${(ratioHand * 100).toFixed(0)}%)`
        );
      }

      // G. Verify Critically Damped Hand IK smoothly blends weight in/out and fades to 0 when ball is far (>2.35m)
      ctrl.setContext({
        athleteWorldPos: { x: 0, y: 0, z: 0 },
        ballWorldPos: { x: 0, y: 2.25, z: 0.3 }, // close ball during 'set'
      });
      ctrl.playClip('set', { loopOverride: 'REPEAT', timeScale: 1.0 });
      ctrl.step(0.05, true); // 50ms into 150ms ramp -> weight must be strictly intermediate (0 < w < 1)
      const midIkWeight = ctrl.getDiagnostics().handIkWeight;
      if (midIkWeight <= 0.02 || midIkWeight >= 0.95) {
        throw new Error(
          `Expected smooth 0.15s Hand IK ramp-in at 50ms, got weight=${midIkWeight.toFixed(3)}`
        );
      }
      // Move ball far away (6m) -> weight must smoothly decay to 0
      ctrl.setContext({
        athleteWorldPos: { x: 0, y: 0, z: 0 },
        ballWorldPos: { x: 0, y: 2.25, z: 6.0 },
      });
      for (let i = 0; i < 20; i++) {
        ctrl.step(1 / 60, true);
      }
      const farIkWeight = ctrl.getDiagnostics().handIkWeight;
      if (farIkWeight > 0.001) {
        throw new Error(
          `Expected Hand IK weight to return cleanly to 0 when ball is far, got ${farIkWeight.toFixed(4)}`
        );
      }

      ctrl.dispose();
      splitCtrl.dispose();
      return `${uniqueClips.length} clips × 3 speeds (0.5x/1.0x/1.5x) = 0 limit violations; max wrist flex=${maxWristFlexSeen.toFixed(1)}°/dev=${maxWristDevSeen.toFixed(1)}°, elbow=${maxElbowFlexSeen.toFixed(1)}°, 60/40 twist (${foreEntry.twistDeg.toFixed(1)}°/${handEntry.twistDeg.toFixed(1)}°), IK smooth OK`;
    }
  );

  return results;
}

