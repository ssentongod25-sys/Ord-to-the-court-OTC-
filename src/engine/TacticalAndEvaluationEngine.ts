import {
  AcademyHandbookState,
  AdaptiveProgrammeAdjustment,
  CompetitionPathwayTier,
  ComputedEvaluationMetrics,
  DevelopmentTierId,
  DrillId,
  PlayerEvaluationInput,
  PlayerEvaluationRecord,
  PlayerRole,
  SaveFileSchema,
} from './Types';

export interface TierBenchmarkSpec {
  tier: CompetitionPathwayTier;
  label: string;
  compositeMin: number;
  servingAccuracyPct: number;
  fivbPassRating: number;
  settingAccuracyPct: number;
  hittingEfficiency: number;
  effectiveBlocksPerSet: number;
  digsPerSet: number;
  movementScore: number;
  communicationScore: number;
  teamContributionScore: number;
}

export const TIER_EVALUATION_BENCHMARKS: Record<CompetitionPathwayTier, TierBenchmarkSpec> = {
  SCHOOL: {
    tier: 'SCHOOL',
    label: 'School Competition',
    compositeMin: 48,
    servingAccuracyPct: 74,
    fivbPassRating: 1.70,
    settingAccuracyPct: 72,
    hittingEfficiency: 0.150,
    effectiveBlocksPerSet: 0.55,
    digsPerSet: 2.0,
    movementScore: 62,
    communicationScore: 65,
    teamContributionScore: 65,
  },
  LOCAL: {
    tier: 'LOCAL',
    label: 'Local Club Tournament',
    compositeMin: 60,
    servingAccuracyPct: 80,
    fivbPassRating: 1.90,
    settingAccuracyPct: 78,
    hittingEfficiency: 0.200,
    effectiveBlocksPerSet: 0.85,
    digsPerSet: 2.45,
    movementScore: 72,
    communicationScore: 74,
    teamContributionScore: 73,
  },
  REGIONAL: {
    tier: 'REGIONAL',
    label: 'Regional Championship',
    compositeMin: 72,
    servingAccuracyPct: 85,
    fivbPassRating: 2.10,
    settingAccuracyPct: 84,
    hittingEfficiency: 0.250,
    effectiveBlocksPerSet: 1.15,
    digsPerSet: 2.95,
    movementScore: 80,
    communicationScore: 82,
    teamContributionScore: 80,
  },
  NATIONAL: {
    tier: 'NATIONAL',
    label: 'National Championship',
    compositeMin: 83,
    servingAccuracyPct: 90,
    fivbPassRating: 2.30,
    settingAccuracyPct: 89,
    hittingEfficiency: 0.310,
    effectiveBlocksPerSet: 1.50,
    digsPerSet: 3.55,
    movementScore: 88,
    communicationScore: 90,
    teamContributionScore: 88,
  },
  INTERNATIONAL: {
    tier: 'INTERNATIONAL',
    label: 'International Pro / FIVB',
    compositeMin: 91,
    servingAccuracyPct: 94,
    fivbPassRating: 2.48,
    settingAccuracyPct: 93,
    hittingEfficiency: 0.360,
    effectiveBlocksPerSet: 1.85,
    digsPerSet: 4.15,
    movementScore: 94,
    communicationScore: 95,
    teamContributionScore: 94,
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computePlayerEvaluationMetrics(
  input: PlayerEvaluationInput,
  baselineComposite?: number
): ComputedEvaluationMetrics {
  const sets = Math.max(1, input.setsEvaluated);
  const serveAtt = Math.max(1, input.serveAttempts);
  const inZone = clamp(input.servesInTargetZone, 0, serveAtt);
  const sErrors = clamp(input.serviceErrors, 0, serveAtt);
  const sAces = clamp(input.serviceAces, 0, serveAtt);

  const servingAccuracyPct = Math.round((inZone / serveAtt) * 1000) / 10;
  const aceToErrorRatio =
    sErrors === 0 ? Math.round(sAces * 10) / 10 : Math.round((sAces / sErrors) * 100) / 100;

  // 2. Passing (FIVB 0..3 weighted rating)
  const totalPasses = Math.max(
    1,
    input.pass3Perfect + input.pass2Good + input.pass1Playable + input.pass0Error
  );
  const rawPassSum =
    3 * Math.max(0, input.pass3Perfect) +
    2 * Math.max(0, input.pass2Good) +
    1 * Math.max(0, input.pass1Playable);
  const fivbPassRating = Math.round((rawPassSum / totalPasses) * 100) / 100;
  const passingConsistencyScore = Math.round(clamp((fivbPassRating / 2.65) * 100, 0, 100));

  // 3. Setting
  const setAtt = Math.max(1, input.setAttempts);
  const goodSets = clamp(input.accurateTempoSets, 0, setAtt);
  const setErr = clamp(input.settingErrors, 0, setAtt);
  const settingAccuracyPct = Math.round((goodSets / setAtt) * 1000) / 10;

  // 4. Attacking
  const atkAtt = Math.max(1, input.attackAttempts);
  const kills = clamp(input.attackKills, 0, atkAtt);
  const atkErr = clamp(input.attackErrors, 0, atkAtt - kills);
  const hittingEfficiency = Math.round(((kills - atkErr) / atkAtt) * 1000) / 1000;
  const killPct = Math.round((kills / atkAtt) * 1000) / 10;

  // 5. Blocking
  const effectiveBlocks =
    Math.max(0, input.killBlocks) +
    0.5 * Math.max(0, input.positiveBlockTouches) -
    0.35 * Math.max(0, input.blockNetFaults);
  const effectiveBlocksPerSet = Math.round(Math.max(0, effectiveBlocks / sets) * 100) / 100;

  // 6. Defense
  const digs = Math.max(0, input.digsCompleted);
  const digOpp = Math.max(1, Math.max(digs, input.digOpportunities));
  const digsPerSet = Math.round((digs / sets) * 100) / 100;
  const digSuccessPct = Math.round((digs / digOpp) * 1000) / 10;

  // Normalize all 10 Core Domains onto a 0-100 mastery scale
  const servingScore = Math.round(
    clamp(
      servingAccuracyPct * 0.85 + Math.min(20, aceToErrorRatio * 9) - (sErrors / serveAtt) * 28,
      0,
      100
    )
  );
  const settingScore = Math.round(
    clamp(settingAccuracyPct * 0.96 - (setErr / setAtt) * 40, 0, 100)
  );
  const attackingScore = Math.round(
    clamp(38 + hittingEfficiency * 155 + (killPct - 30) * 0.35, 0, 100)
  );
  const blockingScore = Math.round(clamp((effectiveBlocksPerSet / 1.95) * 95 + 8, 0, 100));
  const defensiveScore = Math.round(
    clamp(
      (digsPerSet / 4.2) * 52 +
        digSuccessPct * 0.28 +
        clamp(input.transitionSideoutPct, 0, 100) * 0.22,
      0,
      100
    )
  );
  const movementScore = Math.round(clamp(input.footworkTransitionScore, 0, 100));
  const communicationScore = Math.round(clamp(input.communicationGrade * 10, 10, 100));
  const teamContributionScore = Math.round(
    clamp(
      clamp(input.coverageDisciplinePct, 0, 100) * 0.5 +
        clamp(input.clutchSideoutPct, 0, 100) * 0.5,
      0,
      100
    )
  );

  // All-Round Player uses balanced universal weights across all 9 active court domains; Specialist weights by primary role
  const weights =
    input.playingStyle === 'ALL_ROUND'
      ? {
          srv: 0.12,
          pas: 0.14,
          set: 0.12,
          atk: 0.14,
          blk: 0.11,
          def: 0.12,
          mov: 0.10,
          com: 0.07,
          tm: 0.08,
        }
      : (() => {
          switch (input.role) {
            case PlayerRole.SETTER:
              return { srv: 0.11, pas: 0.08, set: 0.28, atk: 0.07, blk: 0.10, def: 0.11, mov: 0.10, com: 0.08, tm: 0.07 };
            case PlayerRole.LIBERO:
            case PlayerRole.DEFENSIVE_SPECIALIST:
              return { srv: 0.08, pas: 0.28, set: 0.12, atk: 0.02, blk: 0.02, def: 0.24, mov: 0.10, com: 0.08, tm: 0.06 };
            case PlayerRole.MIDDLE_BLOCKER:
              return { srv: 0.10, pas: 0.05, set: 0.05, atk: 0.24, blk: 0.27, def: 0.08, mov: 0.09, com: 0.06, tm: 0.06 };
            case PlayerRole.OPPOSITE:
              return { srv: 0.13, pas: 0.06, set: 0.06, atk: 0.28, blk: 0.17, def: 0.10, mov: 0.08, com: 0.06, tm: 0.06 };
            case PlayerRole.OUTSIDE_HITTER:
            default:
              return { srv: 0.12, pas: 0.18, set: 0.06, atk: 0.22, blk: 0.10, def: 0.11, mov: 0.09, com: 0.06, tm: 0.06 };
          }
        })();

  const rawComposite =
    servingScore * weights.srv +
    passingConsistencyScore * weights.pas +
    settingScore * weights.set +
    attackingScore * weights.atk +
    blockingScore * weights.blk +
    defensiveScore * weights.def +
    movementScore * weights.mov +
    communicationScore * weights.com +
    teamContributionScore * weights.tm;

  const overallComposite = Math.round(clamp(rawComposite, 0, 100));
  const improvementDelta =
    typeof baselineComposite === 'number'
      ? Math.round((overallComposite - baselineComposite) * 10) / 10
      : 0;
  const overallDevelopmentScore = Math.round(
    clamp(overallComposite * 0.65 + (25 + improvementDelta * 2.5), 15, 100)
  );

  const recommendedTrainingLevel: DevelopmentTierId =
    overallComposite >= 78 ? 'ADVANCED' : overallComposite >= 58 ? 'INTERMEDIATE' : 'BEGINNER';

  const qualifiedTier: CompetitionPathwayTier =
    overallComposite >= TIER_EVALUATION_BENCHMARKS.INTERNATIONAL.compositeMin
      ? 'INTERNATIONAL'
      : overallComposite >= TIER_EVALUATION_BENCHMARKS.NATIONAL.compositeMin
      ? 'NATIONAL'
      : overallComposite >= TIER_EVALUATION_BENCHMARKS.REGIONAL.compositeMin
      ? 'REGIONAL'
      : overallComposite >= TIER_EVALUATION_BENCHMARKS.LOCAL.compositeMin
      ? 'LOCAL'
      : 'SCHOOL';

  const targetSpec = TIER_EVALUATION_BENCHMARKS[input.targetTier];

  const rankedDomains: Array<{
    key: string;
    score: number;
    domainLabel: string;
    strengthSummary: string;
    gapSummary: string;
    prescription: string;
    recommendedDrillId: DrillId;
  }> = [
    {
      key: 'serving',
      score: servingScore,
      domainLabel: 'Serving Accuracy',
      strengthSummary: `${servingAccuracyPct.toFixed(1)}% target-zone hit rate (${sAces} Aces : ${sErrors} Errors)`,
      gapSummary: `${servingAccuracyPct.toFixed(1)}% in-zone vs ${targetSpec.servingAccuracyPct}% ${targetSpec.label} benchmark`,
      prescription:
        servingScore < 65
          ? 'Stabilize zero-spin toss 35cm ahead of hitting shoulder before adding velocity; complete 3×12 Footprint Calibration.'
          : 'Add seam-targeted Jump Float / Jump Topspin under 8s whistle at ≥ 155 BPM.',
      recommendedDrillId: 'serve_targets',
    },
    {
      key: 'passing',
      score: passingConsistencyScore,
      domainLabel: 'Passing Consistency',
      strengthSummary: `${fivbPassRating.toFixed(2)} / 3.00 FIVB serve-receive rating`,
      gapSummary: `${fivbPassRating.toFixed(2)} / 3.00 FIVB rating vs ${targetSpec.fivbPassRating.toFixed(2)} ${targetSpec.label} standard`,
      prescription:
        passingConsistencyScore < 68
          ? 'Time split-step 100ms before server contact, drop target-side shoulder early, and freeze platform 1s post-touch.'
          : 'Expand seam ownership and integrate firm overhead finger-reception on high chest+ float serves.',
      recommendedDrillId: 'serve_receive',
    },
    {
      key: 'setting',
      score: settingScore,
      domainLabel: 'Setting & Distribution',
      strengthSummary: `${settingAccuracyPct.toFixed(1)}% in-tempo playable sets`,
      gapSummary: `${settingAccuracyPct.toFixed(1)}% tempo accuracy vs ${targetSpec.settingAccuracyPct}% ${targetSpec.label} standard`,
      prescription:
        settingScore < 68
          ? 'Square Right-Left footwork facing Zone 4 and catch-release 15cm above forehead to eliminate spin.'
          : 'Introduce neutral jump-setting on 2.0+ passes and run 6m out-of-system bump-set pin accuracy blocks.',
      recommendedDrillId: 'setter_precision',
    },
    {
      key: 'attacking',
      score: attackingScore,
      domainLabel: 'Attacking Effectiveness',
      strengthSummary: `${hittingEfficiency >= 0 ? '+' : '-'}.${Math.abs(Math.round(hittingEfficiency * 1000)).toString().padStart(3, '0')} hitting efficiency (${killPct.toFixed(1)}% kill)`,
      gapSummary: `${hittingEfficiency >= 0 ? '' : '-'}.${Math.abs(Math.round(hittingEfficiency * 1000)).toString().padStart(3, '0')} eff vs .${Math.round(targetSpec.hittingEfficiency * 1000)} ${targetSpec.label} target`,
      prescription:
        attackingScore < 68
          ? 'Wait outside court on 4-step R-L-R-L approach to keep ball 25cm in front of hitting shoulder.'
          : 'Train high-hands horizontal block tooling and off-speed Z4/Z2 cut-roll against formed double blocks.',
      recommendedDrillId: 'spike_timing',
    },
    {
      key: 'blocking',
      score: blockingScore,
      domainLabel: 'Blocking Effectiveness',
      strengthSummary: `${effectiveBlocksPerSet.toFixed(2)} effective blocks/set`,
      gapSummary: `${effectiveBlocksPerSet.toFixed(2)} blocks/set vs ${targetSpec.effectiveBlocksPerSet.toFixed(2)} ${targetSpec.label} standard`,
      prescription:
        blockingScore < 68
          ? 'Enforce Ball -> Setter -> Hitter eyework and close shoulder-to-shoulder before pressing palms 45° over tape.'
          : 'Master 3-step swing-block lateral reach and turn outside hand inward toward Zone 6 to prevent wipes.',
      recommendedDrillId: 'net_blocking',
    },
    {
      key: 'defense',
      score: defensiveScore,
      domainLabel: 'Defensive Digging',
      strengthSummary: `${digsPerSet.toFixed(2)} digs/set (${digSuccessPct.toFixed(0)}% conversion)`,
      gapSummary: `${digsPerSet.toFixed(2)} digs/set vs ${targetSpec.digsPerSet.toFixed(2)}/set ${targetSpec.label} target`,
      prescription:
        defensiveScore < 68
          ? 'Plant low stopped base BEFORE attacker contact in clear sight outside the block shadow.'
          : 'Sharpen J-stroke/pancake emergency pursuit and pop hard-driven balls 5m high to center 3m line.',
      recommendedDrillId: 'free_practice',
    },
    {
      key: 'movement',
      score: movementScore,
      domainLabel: 'Movement & Positioning',
      strengthSummary: `${movementScore}/100 court footwork & transition efficiency`,
      gapSummary: `${movementScore}/100 transition score vs ${targetSpec.movementScore} ${targetSpec.label} benchmark`,
      prescription:
        'Eliminate backpedaling: open hips 135° off the net to sprint to 3.2m transition depth in < 1.7 seconds.',
      recommendedDrillId: 'free_practice',
    },
    {
      key: 'communication',
      score: communicationScore,
      domainLabel: 'Communication & Leadership',
      strengthSummary: `${input.communicationGrade}/10 on-court verbal clarity`,
      gapSummary: `${communicationScore}/100 comm score vs ${targetSpec.communicationScore} ${targetSpec.label} benchmark`,
      prescription:
        'Execute mandatory 3-phase calls every rally: Pre-Serve hitter IDs -> Early seam "MINE!" -> Live shot call ("LINE/TIP!").',
      recommendedDrillId: 'serve_receive',
    },
    {
      key: 'team',
      score: teamContributionScore,
      domainLabel: 'Team Contribution & Clutch',
      strengthSummary: `${input.coverageDisciplinePct}% coverage · ${input.clutchSideoutPct}% clutch side-out`,
      gapSummary: `${teamContributionScore}/100 team index vs ${targetSpec.teamContributionScore} ${targetSpec.label} target`,
      prescription:
        'Close inside 2.5m low under every hitter for block-recycle coverage and drill 21–21 red-zone sets.',
      recommendedDrillId: 'spike_timing',
    },
  ];

  // Filter blocking/attacking from bottom weaknesses ONLY when playing specialist Libero
  const activePool =
    input.playingStyle === 'SPECIALIST' &&
    (input.role === PlayerRole.LIBERO || input.role === PlayerRole.DEFENSIVE_SPECIALIST)
      ? rankedDomains.filter((d) => d.key !== 'blocking' && d.key !== 'attacking')
      : rankedDomains;

  const sortedDesc = [...activePool].sort((a, b) => b.score - a.score);
  const sortedAsc = [...activePool].sort((a, b) => a.score - b.score);

  const strongestSkills = sortedDesc.slice(0, 2).map((d) => ({
    label: d.domainLabel,
    score: d.score,
    summary: d.strengthSummary,
  }));

  const weakestSkills = sortedAsc.slice(0, 3).map((d) => ({
    label: d.domainLabel,
    score: d.score,
    summary: d.gapSummary,
    drillId: d.recommendedDrillId,
  }));

  // Adaptive 100-minute session reallocation (shifts extra +12m and +8m into #1 and #2 weaknesses!)
  const w1 = sortedAsc[0];
  const w2 = sortedAsc[1];
  const adjustedSessionAllocation = [
    {
      focusArea: 'RAMP Mobility, Tendon Isometrics & Split-Step Speed',
      minutesPerSession: 15,
      deltaLabel: 'Mandatory Foundation',
    },
    {
      focusArea: `Priority Fix #1: ${w1.domainLabel}`,
      minutesPerSession: 28,
      deltaLabel: '+12 min Adaptive Boost',
    },
    {
      focusArea: `Priority Fix #2: ${w2.domainLabel}`,
      minutesPerSession: 22,
      deltaLabel: '+8 min Adaptive Boost',
    },
    {
      focusArea: `All-Round Maintenance (${sortedDesc[0].domainLabel} & Multi-Role Transitions)`,
      minutesPerSession: 15,
      deltaLabel: '-8 min Maintenance Trim',
    },
    {
      focusArea: '6v6 Tactical Rotations & 21–21 Pressure Wash',
      minutesPerSession: 20,
      deltaLabel: 'Game-Transfer Block',
    },
  ];

  const nextMeasurableTargets = [
    {
      metric: 'Serving Target-Zone %',
      currentVal: `${servingAccuracyPct.toFixed(1)}%`,
      nextTargetVal: `${Math.min(96, Math.max(targetSpec.servingAccuracyPct, Math.round(servingAccuracyPct + 5)))}%`,
    },
    {
      metric: 'FIVB Pass Rating (0–3)',
      currentVal: `${fivbPassRating.toFixed(2)}`,
      nextTargetVal: `${Math.min(2.65, Math.max(targetSpec.fivbPassRating, Math.round((fivbPassRating + 0.15) * 100) / 100)).toFixed(2)}`,
    },
    {
      metric: 'Hitting Efficiency',
      currentVal: `${hittingEfficiency >= 0 ? '+' : '-'}.${Math.abs(Math.round(hittingEfficiency * 1000)).toString().padStart(3, '0')}`,
      nextTargetVal: `+${(Math.min(0.42, Math.max(targetSpec.hittingEfficiency, hittingEfficiency + 0.04))).toFixed(3).slice(1)}`,
    },
    {
      metric: 'Effective Blocks / Set',
      currentVal: `${effectiveBlocksPerSet.toFixed(2)}`,
      nextTargetVal: `${Math.min(2.2, Math.max(targetSpec.effectiveBlocksPerSet, effectiveBlocksPerSet + 0.25)).toFixed(2)}`,
    },
  ];

  const progressVerdict =
    improvementDelta >= 6
      ? `Breakthrough Progression (+${improvementDelta} pts vs Baseline) — ready to advance drill complexity and tempo speed.`
      : improvementDelta > 0
      ? `Positive Upward Trend (+${improvementDelta} pts vs Baseline) — maintain adaptive focus on ${w1.domainLabel} and ${w2.domainLabel}.`
      : improvementDelta === 0
      ? `Baseline Reference Established (${overallComposite}/100) — assigned to ${recommendedTrainingLevel} track targeting ${targetSpec.label}.`
      : `Consolidation Needed (${improvementDelta} pts vs Baseline) — reduce jump fatigue by 20% for 5 days and isolate ${w1.domainLabel} mechanics.`;

  const adaptivePlan: AdaptiveProgrammeAdjustment = {
    strongestSkills,
    weakestSkills,
    specificImprovements: [w1.prescription, w2.prescription, sortedAsc[2].prescription],
    adjustedSessionAllocation,
    nextMeasurableTargets,
    progressVerdict,
  };

  return {
    servingAccuracyPct,
    aceToErrorRatio,
    fivbPassRating,
    passingConsistencyScore,
    settingAccuracyPct,
    hittingEfficiency,
    killPct,
    effectiveBlocksPerSet,
    digsPerSet,
    digSuccessPct,
    domainScores: {
      servingAccuracy: servingScore,
      passingConsistency: passingConsistencyScore,
      settingAccuracy: settingScore,
      attackingEffectiveness: attackingScore,
      blockingPerformance: blockingScore,
      defensivePerformance: defensiveScore,
      movementAndPositioning: movementScore,
      communication: communicationScore,
      teamContribution: teamContributionScore,
      overallDevelopment: overallDevelopmentScore,
    },
    overallComposite,
    recommendedTrainingLevel,
    qualifiedTier,
    improvementDelta,
    adaptivePlan,
    priorityFocusAreas: weakestSkills.map((w) => ({
      domainLabel: w.label,
      gapSummary: w.summary,
      recommendedDrillId: w.drillId,
    })),
  };
}

/**
 * Starts conservatively at a Foundation / Developing All-Round baseline (never assuming the player is already elite).
 */
export function createStarterEvaluationInput(
  athleteName = 'Alex Carter',
  role: PlayerRole = PlayerRole.OUTSIDE_HITTER
): PlayerEvaluationInput {
  return {
    athleteName,
    role,
    playingStyle: 'ALL_ROUND',
    targetTier: 'REGIONAL',
    setsEvaluated: 4,
    serveAttempts: 20,
    servesInTargetZone: 14,
    serviceAces: 2,
    serviceErrors: 3,
    pass3Perfect: 5,
    pass2Good: 8,
    pass1Playable: 7,
    pass0Error: 4,
    setAttempts: 16,
    accurateTempoSets: 11,
    settingErrors: 2,
    attackAttempts: 24,
    attackKills: 9,
    attackErrors: 5,
    killBlocks: 2,
    positiveBlockTouches: 3,
    blockNetFaults: 1,
    digsCompleted: 9,
    digOpportunities: 15,
    transitionSideoutPct: 52,
    footworkTransitionScore: 64,
    communicationGrade: 7,
    coverageDisciplinePct: 70,
    clutchSideoutPct: 54,
    coachNotes:
      'Initial ability diagnostic (Developing All-Round baseline): solid effort; build toss repeatability, platform angle discipline, and 4-step approach timing.',
  };
}

export function createDefaultAcademyHandbookState(
  athleteName = 'Alex Carter',
  role: PlayerRole = PlayerRole.OUTSIDE_HITTER
): AcademyHandbookState {
  const starterInput = createStarterEvaluationInput(athleteName, role);
  const starterMetrics = computePlayerEvaluationMetrics(starterInput);
  const baselineRecord: PlayerEvaluationRecord = {
    id: 'eval_baseline_w1',
    recordedAtIso: '2025-01-06T09:00:00.000Z',
    weekLabel: 'Intake Diagnostic · Developing Baseline',
    periodType: 'BASELINE',
    input: starterInput,
    metrics: starterMetrics,
  };

  return {
    hasCompletedInitialIntake: false,
    selectedLevel: starterMetrics.recommendedTrainingLevel,
    activeSessionFocus: 'INDIVIDUAL',
    completedModuleIds: [],
    completedAssessmentIds: [],
    weeklyCheckoffIds: [],
    evaluationHistory: [baselineRecord],
  };
}

export function buildEvaluationInputFromCareerSave(save: SaveFileSchema): PlayerEvaluationInput {
  const ath = save.career.athlete;
  const attrs = ath.attributes;
  const totals = save.career.careerTotals;
  const sets = Math.max(3, totals.matchesPlayed * 2);

  const serveAtt = Math.max(16, sets * 4);
  const inZoneRatio = clamp(0.60 + (attrs.servingAccuracy - 55) * 0.008, 0.50, 0.97);
  const servesInTargetZone = Math.round(serveAtt * inZoneRatio);
  const serviceAces =
    totals.aces > 0
      ? totals.aces
      : Math.max(1, Math.round(serveAtt * ((attrs.servingPower - 50) / 380)));
  const serviceErrors = Math.max(
    1,
    Math.round(serveAtt * clamp(0.18 - (attrs.consistency - 55) * 0.003, 0.03, 0.22))
  );

  const passTotal = 24;
  const passQuality = clamp((attrs.passing - 45) / 52, 0.15, 0.96);
  const pass3Perfect = Math.round(passTotal * (0.16 + passQuality * 0.44));
  const pass2Good = Math.round(passTotal * 0.34);
  const pass0Error = Math.max(0, Math.round(passTotal * (0.15 - passQuality * 0.12)));
  const pass1Playable = Math.max(0, passTotal - pass3Perfect - pass2Good - pass0Error);

  const setAtt = ath.role === PlayerRole.SETTER ? sets * 20 : Math.max(12, sets * 4);
  const setAccRatio = clamp(0.62 + (attrs.setting - 55) * 0.0074, 0.52, 0.96);
  const accurateTempoSets = Math.round(setAtt * setAccRatio);

  const atkAtt = Math.max(20, totals.kills > 0 ? Math.round(totals.kills * 2.25) : sets * 6);
  const killRate = clamp(
    0.31 + ((attrs.spikingPower + attrs.spikingAccuracy) / 2 - 58) * 0.0058,
    0.24,
    0.58
  );
  const attackKills =
    totals.kills > 0 ? Math.min(atkAtt - 2, totals.kills) : Math.round(atkAtt * killRate);
  const errRate = clamp(0.19 - (attrs.spikingAccuracy - 55) * 0.0028, 0.05, 0.22);
  const attackErrors = Math.max(1, Math.min(atkAtt - attackKills, Math.round(atkAtt * errRate)));

  const killBlocks =
    totals.blocks > 0 ? totals.blocks : Math.max(1, Math.round(sets * ((attrs.blocking - 50) / 48)));
  const positiveBlockTouches = Math.max(2, Math.round(killBlocks * 1.8));
  const digsCompleted =
    totals.digs > 0 ? totals.digs : Math.max(4, Math.round(sets * ((attrs.digging - 45) / 14)));

  const targetTier: CompetitionPathwayTier =
    save.career.currentTier >= 5
      ? 'INTERNATIONAL'
      : save.career.currentTier === 4
      ? 'NATIONAL'
      : save.career.currentTier === 3
      ? 'REGIONAL'
      : save.career.currentTier === 2
      ? 'LOCAL'
      : 'SCHOOL';

  return {
    athleteName: `${ath.firstName} ${ath.lastName}`,
    role: ath.role,
    playingStyle: 'ALL_ROUND',
    targetTier,
    setsEvaluated: sets,
    serveAttempts: serveAtt,
    servesInTargetZone,
    serviceAces,
    serviceErrors,
    pass3Perfect,
    pass2Good,
    pass1Playable,
    pass0Error,
    setAttempts: setAtt,
    accurateTempoSets,
    settingErrors: Math.max(0, Math.round(setAtt * 0.04)),
    attackAttempts: atkAtt,
    attackKills,
    attackErrors,
    killBlocks,
    positiveBlockTouches,
    blockNetFaults: 1,
    digsCompleted,
    digOpportunities: Math.round(digsCompleted * 1.32),
    transitionSideoutPct: Math.round(clamp(48 + (attrs.tacticalAwareness - 55) * 0.65, 42, 84)),
    footworkTransitionScore: Math.round(
      clamp((attrs.movementSpeed + attrs.reactionTime) / 2, 48, 96)
    ),
    communicationGrade: Math.round(clamp(6 + (attrs.tacticalAwareness - 60) * 0.1, 5, 10)),
    coverageDisciplinePct: Math.round(clamp(68 + (attrs.reactionTime - 55) * 0.58, 55, 96)),
    clutchSideoutPct: Math.round(clamp(52 + (attrs.consistency - 55) * 0.65, 45, 90)),
    coachNotes: `Synced from Season ${save.career.seasonNumber} Week ${save.career.currentWeek} Career Athlete profile & match totals.`,
  };
}

export function formatPlayerDevelopmentReportMarkdown(record: PlayerEvaluationRecord): string {
  const { input, metrics } = record;
  const effFormatted = `${metrics.hittingEfficiency >= 0 ? '+' : '-'}.${Math.abs(
    Math.round(metrics.hittingEfficiency * 1000)
  )
    .toString()
    .padStart(3, '0')}`;

  return [
    `# ORD TO THE COURT (OTC) — ALL-ROUND PLAYER DEVELOPMENT & ADAPTIVE EVALUATION REPORT`,
    ``,
    `- **Athlete:** ${input.athleteName} (${input.playingStyle === 'ALL_ROUND' ? 'All-Round Universal' : input.role})`,
    `- **Assessment Period:** ${record.periodType} · ${record.weekLabel} (${new Date(record.recordedAtIso).toISOString().slice(0, 10)})`,
    `- **Assigned Training Track:** ${metrics.recommendedTrainingLevel}`,
    `- **Target Competition Standard:** ${TIER_EVALUATION_BENCHMARKS[input.targetTier].label}`,
    `- **Current Qualified Tier:** ${TIER_EVALUATION_BENCHMARKS[metrics.qualifiedTier].label}`,
    `- **Composite All-Round Score:** ${metrics.overallComposite} / 100 (${metrics.improvementDelta >= 0 ? `+${metrics.improvementDelta}` : metrics.improvementDelta} vs Baseline)`,
    ``,
    `## 10-Domain Quantitative Performance Matrix`,
    `| Evaluation Metric | Raw Court Measurement | Mastery Score (0–100) |`,
    `| :--- | :--- | ---: |`,
    `| 1. Serving Accuracy | ${metrics.servingAccuracyPct.toFixed(1)}% in-zone (${input.serviceAces} Aces / ${input.serviceErrors} Err) | ${metrics.domainScores.servingAccuracy} |`,
    `| 2. Passing Consistency | ${metrics.fivbPassRating.toFixed(2)} / 3.00 FIVB Scale | ${metrics.domainScores.passingConsistency} |`,
    `| 3. Setting Accuracy | ${metrics.settingAccuracyPct.toFixed(1)}% in-tempo playable | ${metrics.domainScores.settingAccuracy} |`,
    `| 4. Attacking Effectiveness | ${effFormatted} Eff (${metrics.killPct.toFixed(1)}% Kill) | ${metrics.domainScores.attackingEffectiveness} |`,
    `| 5. Blocking Effectiveness | ${metrics.effectiveBlocksPerSet.toFixed(2)} effective blocks/set | ${metrics.domainScores.blockingPerformance} |`,
    `| 6. Defensive Performance | ${metrics.digsPerSet.toFixed(2)} digs/set (${metrics.digSuccessPct.toFixed(0)}% conversion) | ${metrics.domainScores.defensivePerformance} |`,
    `| 7. Movement & Positioning | Split-step, base-to-read & rotation transitions | ${metrics.domainScores.movementAndPositioning} |`,
    `| 8. Communication | ${input.communicationGrade} / 10 3-phase verbal clarity | ${metrics.domainScores.communication} |`,
    `| 9. Team Contribution | Coverage ${input.coverageDisciplinePct}% · Clutch Side-Out ${input.clutchSideoutPct}% | ${metrics.domainScores.teamContribution} |`,
    `| 10. Overall Development | ${metrics.adaptivePlan.progressVerdict} | ${metrics.domainScores.overallDevelopment} |`,
    ``,
    `## Continuous Improvement System — Adaptive Prescription`,
    `### Strongest Anchors`,
    ...metrics.adaptivePlan.strongestSkills.map((s) => `- **${s.label} (${s.score}/100):** ${s.summary}`),
    ``,
    `### Priority Weaknesses & Corrective Actions`,
    ...metrics.adaptivePlan.weakestSkills.map(
      (w, idx) =>
        `${idx + 1}. **${w.label} (${w.score}/100)** — ${w.summary}\n   - *Correction:* ${metrics.adaptivePlan.specificImprovements[idx] ?? ''}\n   - *3D Court Drill:* \`${w.drillId}\``
    ),
    ``,
    `### Adjusted 100-Minute Practice Session Split`,
    ...metrics.adaptivePlan.adjustedSessionAllocation.map(
      (a) => `- **${a.minutesPerSession} min** · ${a.focusArea} *(${a.deltaLabel})*`
    ),
    ``,
    `### Next Measurable Numerical Targets`,
    ...metrics.adaptivePlan.nextMeasurableTargets.map(
      (t) => `- **${t.metric}:** ${t.currentVal} -> **${t.nextTargetVal}**`
    ),
    ``,
    `## Coach Notes`,
    `${input.coachNotes || 'No supplemental notes recorded.'}`,
    ``,
  ].join('\n');
}

export function formatMatchAnalysisWorksheetMarkdown(athleteName: string): string {
  return [
    `# ORD TO THE COURT (OTC) — OFFICIAL MATCH ANALYSIS & SCOUTING WORKSHEET`,
    `- **Player:** ${athleteName} | **Date:** ____________ | **Opponent:** ________________________`,
    `- **Competition Tier:** [ ] School  [ ] Local  [ ] Regional  [ ] National  [ ] International`,
    ``,
    `## 1. Opponent Tactical Scouting Pre-Match Brief`,
    `- **Weakest Serve-Receive Seam (Target 65%+ Serves):** Zone ___ / Jersey #___`,
    `- **Opponent Setter Distribution Tell (Front vs Back):** __________________________________`,
    `- **Primary Pin Hitter (#___) Tendency In-System vs Out-of-System:** [ ] Hard Cross  [ ] High Line  [ ] Tip Z4`,
    `- **Assigned Defensive Base System:** [ ] Perimeter (6-Back)  [ ] Rotational  [ ] Middle-Up (6-Up)`,
    ``,
    `## 2. Set-by-Set All-Round Execution Audit`,
    `| Set | Score | First-Ball Side-Out % | Serve In-Zone % | Pass Avg (0-3) | Hitting Eff | Block Touches | Unforced Errors |`,
    `| :-: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |`,
    `| 1 | __–__ | ___% | ___% | _.__ | .___ | ___ | ___ |`,
    `| 2 | __–__ | ___% | ___% | _.__ | .___ | ___ | ___ |`,
    `| 3 | __–__ | ___% | ___% | _.__ | .___ | ___ | ___ |`,
    `| 4 | __–__ | ___% | ___% | _.__ | .___ | ___ | ___ |`,
    `| 5 | __–__ | ___% | ___% | _.__ | .___ | ___ | ___ |`,
    ``,
    `## 3. Post-Match Continuous Improvement Review`,
    `1. **Best Executed Skill Under Pressure (20–20+):** __________________________________________`,
    `2. **Primary Breakdown Rotation (R1–R6) & Root Cause:** _____________________________________`,
    `3. **Next Week's #1 Priority Technical Adjustment:** ________________________________________`,
    ``,
  ].join('\n');
}

export function formatEvaluationHistoryCsv(history: PlayerEvaluationRecord[]): string {
  const header = [
    'Checkpoint',
    'PeriodType',
    'DateISO',
    'Athlete',
    'Style',
    'TargetTier',
    'QualifiedTier',
    'Composite_0_100',
    'DeltaVsBaseline',
    'ServeAcc_Pct',
    'FIVB_Pass_3pt',
    'SetAcc_Pct',
    'HittingEff',
    'BlocksPerSet',
    'DigsPerSet',
    'Movement_0_100',
    'Comm_0_100',
    'TeamContrib_0_100',
  ].join(',');

  const rows = history.map((r) =>
    [
      `"${r.weekLabel.replace(/"/g, '""')}"`,
      r.periodType,
      r.recordedAtIso.slice(0, 10),
      `"${r.input.athleteName.replace(/"/g, '""')}"`,
      r.input.playingStyle,
      r.input.targetTier,
      r.metrics.qualifiedTier,
      r.metrics.overallComposite,
      r.metrics.improvementDelta,
      r.metrics.servingAccuracyPct.toFixed(1),
      r.metrics.fivbPassRating.toFixed(2),
      r.metrics.settingAccuracyPct.toFixed(1),
      r.metrics.hittingEfficiency.toFixed(3),
      r.metrics.effectiveBlocksPerSet.toFixed(2),
      r.metrics.digsPerSet.toFixed(2),
      r.metrics.domainScores.movementAndPositioning,
      r.metrics.domainScores.communication,
      r.metrics.domainScores.teamContribution,
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

// ============================================================================
// PILLAR 4: INTERACTIVE 5-1 ROTATION & TACTICAL COURT SIMULATOR DATA
// ============================================================================

export type TacticalBoardMode =
  | 'SERVE_RECEIVE'
  | 'ROTATIONAL_BASE'
  | 'DEFENSE_PERIMETER'
  | 'DEFENSE_ROTATIONAL'
  | 'DEFENSE_MIDDLE_UP';

export interface CourtNodeToken {
  id: string;
  code: 'S' | 'OH1' | 'OH2' | 'MB1' | 'MB2' | 'OPP' | 'L';
  name: string;
  courtZone: 1 | 2 | 3 | 4 | 5 | 6;
  isFrontRow: boolean;
  // Normalized half-court coordinates: xFromNet (0.0m net -> 9.0m endline), zLateral (-4.5m left sideline -> +4.5m right sideline)
  xFromNet: number;
  zLateral: number;
  targetX?: number;
  targetZ?: number;
  assignmentNote: string;
}

export interface RotationTacticalSpec {
  rotation: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  setterZone: 1 | 2 | 3 | 4 | 5 | 6;
  frontRowAttackers: number;
  overlapRuleSummary: string;
  sideoutStrategy: string;
  serveReceiveNodes: CourtNodeToken[];
  baseRotationalNodes: CourtNodeToken[];
}

export const SIX_ROTATIONS_TACTICAL_SPECS: RotationTacticalSpec[] = [
  {
    rotation: 1,
    title: 'Rotation 1 · Setter in Zone 1 (Right-Back)',
    setterZone: 1,
    frontRowAttackers: 3,
    overlapRuleSummary:
      'FIVB Rule 7.4: Setter (Z1) must remain behind OPP (Z2) and right of Libero (Z6) until server contact. OH1 (Z4) passes left lane while staying ahead of OH2 (Z5).',
    sideoutStrategy:
      '3-hitter front-row rotation: establish 51 quick with MB1 to freeze opposing middle, opening 1-on-1 Hut to OH1 on left pin or right-pin swing to OPP.',
    baseRotationalNodes: [
      { id: 's', code: 'S', name: 'Setter', courtZone: 1, isFrontRow: false, xFromNet: 6.4, zLateral: 2.9, assignmentNote: 'Z1 Right-Back defensive base; digs line & behind-block tips.' },
      { id: 'opp', code: 'OPP', name: 'Opposite', courtZone: 2, isFrontRow: true, xFromNet: 1.4, zLateral: 3.3, assignmentNote: 'Z2 Right-Front primary pin blocker & right-side attacker.' },
      { id: 'mb1', code: 'MB1', name: 'Middle 1', courtZone: 3, isFrontRow: true, xFromNet: 0.9, zLateral: 0.0, assignmentNote: 'Z3 Middle-Front read blocker & 1st-tempo quick.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1', courtZone: 4, isFrontRow: true, xFromNet: 1.5, zLateral: -3.2, assignmentNote: 'Z4 Left-Front primary pin attacker & line/seam blocker.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2', courtZone: 5, isFrontRow: false, xFromNet: 6.2, zLateral: -2.8, assignmentNote: 'Z5 Left-Back cross-court digger & Pipe (Z6) option.' },
      { id: 'l', code: 'L', name: 'Libero', courtZone: 6, isFrontRow: false, xFromNet: 7.4, zLateral: 0.0, assignmentNote: 'Z6 Middle-Back deep perimeter & seam command.' },
    ],
    serveReceiveNodes: [
      { id: 's', code: 'S', name: 'Setter (Z1)', courtZone: 1, isFrontRow: false, xFromNet: 5.2, zLateral: 3.9, targetX: 0.75, targetZ: 1.1, assignmentNote: 'Tucked behind OPP near right sideline; sprints up right seam on server contact.' },
      { id: 'opp', code: 'OPP', name: 'Opposite (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 2.1, zLateral: 3.8, targetX: 3.1, targetZ: 3.9, assignmentNote: 'Holds ahead of Z1 Setter until contact, then peels out for right-pin approach.' },
      { id: 'mb1', code: 'MB1', name: 'Middle 1 (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 1.6, zLateral: -0.4, targetX: 0.65, targetZ: 0.2, assignmentNote: 'Holds inside Z3, transitions into 51 quick in front of Setter.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1 (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 5.5, zLateral: -2.9, targetX: 2.9, targetZ: -3.8, assignmentNote: 'Passes left lane (legally ahead of Z5 OH2 at 6.5m) then explodes to left antenna.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2 (Z5)', courtZone: 5, isFrontRow: false, xFromNet: 6.5, zLateral: -0.3, targetX: 3.6, targetZ: -0.2, assignmentNote: 'Passes center lane (behind Z4 & left of Z6 Libero) and loads for Pipe.' },
      { id: 'l', code: 'L', name: 'Libero (Z6)', courtZone: 6, isFrontRow: false, xFromNet: 6.2, zLateral: 2.3, assignmentNote: 'Passes right-middle seam while staying legally left of Z1 Setter (3.9m).' },
    ],
  },
  {
    rotation: 2,
    title: 'Rotation 2 · Setter in Zone 6 (Middle-Back)',
    setterZone: 6,
    frontRowAttackers: 3,
    overlapRuleSummary:
      'Setter (Z6) pushes up behind OH1 (Z3) and must stay laterally between Libero (Z5) on the left and OPP (Z1) on the right.',
    sideoutStrategy:
      'Shortest setter penetration run in volleyball: Setter starts at 2.3m behind Z3 and steps into target window to run 31-Shoot + Slide/Back-Quick.',
    baseRotationalNodes: [
      { id: 'opp', code: 'OPP', name: 'Opposite', courtZone: 1, isFrontRow: false, xFromNet: 6.3, zLateral: 3.0, assignmentNote: 'Z1 Right-Back D-ball back-row attacker & line digger.' },
      { id: 'mb1', code: 'MB1', name: 'Middle 1', courtZone: 2, isFrontRow: true, xFromNet: 1.0, zLateral: 0.1, assignmentNote: 'Switches to middle-front blocking base after serve.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1', courtZone: 3, isFrontRow: true, xFromNet: 1.4, zLateral: -3.3, assignmentNote: 'Switches to left-front pin base after serve.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2', courtZone: 4, isFrontRow: true, xFromNet: 1.5, zLateral: 3.2, assignmentNote: 'Front-row pin option.' },
      { id: 'l', code: 'L', name: 'Libero', courtZone: 5, isFrontRow: false, xFromNet: 6.4, zLateral: -2.7, assignmentNote: 'Z5 Left-Back hard-cross defensive anchor.' },
      { id: 's', code: 'S', name: 'Setter', courtZone: 6, isFrontRow: false, xFromNet: 6.4, zLateral: 2.9, assignmentNote: 'Switches to Z1 defensive home after serve.' },
    ],
    serveReceiveNodes: [
      { id: 's', code: 'S', name: 'Setter (Z6)', courtZone: 6, isFrontRow: false, xFromNet: 2.3, zLateral: 0.8, targetX: 0.75, targetZ: 1.1, assignmentNote: 'Pushes behind OH1 (Z3) between Z5 & Z1 — near-zero run distance to setting spot.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1 (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 1.4, zLateral: 0.4, targetX: 2.8, targetZ: -3.7, assignmentNote: 'Pushes Setter to net, then loops to left pin or hits X-cross.' },
      { id: 'mb1', code: 'MB1', name: 'Middle 1 (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 1.7, zLateral: 2.4, targetX: 0.7, targetZ: 2.9, assignmentNote: 'Stays right of Z3; runs single-foot Slide or Back-1 behind Setter.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2 (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 5.7, zLateral: -2.8, targetX: 2.9, targetZ: -3.8, assignmentNote: 'Passes left lane (ahead of Z5 Libero) and swings left pin.' },
      { id: 'l', code: 'L', name: 'Libero (Z5)', courtZone: 5, isFrontRow: false, xFromNet: 6.4, zLateral: -0.2, assignmentNote: 'Shifts right to command center seam while legally left of Z6 Setter (0.8m).' },
      { id: 'opp', code: 'OPP', name: 'Opposite (Z1)', courtZone: 1, isFrontRow: false, xFromNet: 6.1, zLateral: 3.1, targetX: 3.4, targetZ: 3.6, assignmentNote: 'Holds right of Z6 Setter; shielded from pass to load Z1 D-ball.' },
    ],
  },
  {
    rotation: 3,
    title: 'Rotation 3 · Setter in Zone 5 (Left-Back)',
    setterZone: 5,
    frontRowAttackers: 3,
    overlapRuleSummary:
      'Setter (Z5) pushes up behind MB2 (Z4) and stays left of Libero (Z6). Longest diagonal penetration run — pass slightly higher (3.0m apex) to center.',
    sideoutStrategy:
      'Pass 1.5–2.0m off net to give Setter time to square shoulders from Z5; run 31-Shoot in front to hold opposing middle blocker.',
    baseRotationalNodes: [
      { id: 's', code: 'S', name: 'Setter', courtZone: 5, isFrontRow: false, xFromNet: 6.3, zLateral: 2.9, assignmentNote: 'Switches to Z1 Right-Back defensive base after serve.' },
      { id: 'mb2', code: 'MB2', name: 'Middle 2', courtZone: 4, isFrontRow: true, xFromNet: 0.9, zLateral: 0.0, assignmentNote: 'Switches from Z4 to middle-front block base.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1', courtZone: 2, isFrontRow: true, xFromNet: 1.5, zLateral: -3.2, assignmentNote: 'Attacks right pin in receive, then switches to left-front.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2', courtZone: 3, isFrontRow: true, xFromNet: 1.4, zLateral: 3.2, assignmentNote: 'Front-row attacker.' },
      { id: 'opp', code: 'OPP', name: 'Opposite', courtZone: 6, isFrontRow: false, xFromNet: 6.6, zLateral: 0.2, assignmentNote: 'Back-row D-ball attacker.' },
      { id: 'l', code: 'L', name: 'Libero', courtZone: 1, isFrontRow: false, xFromNet: 6.4, zLateral: -2.8, assignmentNote: 'Commands Z5/Z6 cross defense after switch.' },
    ],
    serveReceiveNodes: [
      { id: 's', code: 'S', name: 'Setter (Z5)', courtZone: 5, isFrontRow: false, xFromNet: 2.4, zLateral: -2.4, targetX: 0.75, targetZ: 1.1, assignmentNote: 'Pushes behind Z4 MB2; breaks diagonal to target as server tosses.' },
      { id: 'mb2', code: 'MB2', name: 'Middle 2 (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 1.4, zLateral: -2.9, targetX: 0.7, targetZ: -0.9, assignmentNote: 'Starts left pin to keep Setter legal, loops inside for 31 quick.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2 (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 5.8, zLateral: -2.6, targetX: 2.9, targetZ: -3.8, assignmentNote: 'Drops from Z3 to pass left lane (left of Z2 OH1 & ahead of Z6).' },
      { id: 'l', code: 'L', name: 'Libero (Z6)', courtZone: 6, isFrontRow: false, xFromNet: 6.4, zLateral: 0.2, assignmentNote: 'Center-court receive anchor (right of Z5 Setter at -2.4m).' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1 (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 5.7, zLateral: 2.7, targetX: 2.9, targetZ: 3.7, assignmentNote: 'Drops from Z2 to pass right lane and hits right-pin in receive.' },
      { id: 'opp', code: 'OPP', name: 'Opposite (Z1)', courtZone: 1, isFrontRow: false, xFromNet: 7.2, zLateral: 3.8, targetX: 3.5, targetZ: 3.6, assignmentNote: 'Hidden deep right corner behind Z2 OH1; available for back-row D.' },
    ],
  },
  {
    rotation: 4,
    title: 'Rotation 4 · Setter in Zone 4 (Left-Front)',
    setterZone: 4,
    frontRowAttackers: 2,
    overlapRuleSummary:
      'Setter is Front-Row (Z4): eligible to dump on 2nd ball and block! Must stay left of MB2 (Z3) and ahead of OH2 (Z5) until service contact.',
    sideoutStrategy:
      '2-hitter front-row rotation: overload middle/right with MB2 quick + OPP in Z2 + OH2 Pipe out of Z5 + Setter left-hand dump.',
    baseRotationalNodes: [
      { id: 's', code: 'S', name: 'Setter', courtZone: 4, isFrontRow: true, xFromNet: 1.3, zLateral: 3.2, assignmentNote: 'Switches to Z2 Right-Front block base after first rally ball.' },
      { id: 'mb2', code: 'MB2', name: 'Middle 2', courtZone: 3, isFrontRow: true, xFromNet: 0.9, zLateral: 0.0, assignmentNote: 'Z3 Middle-Front blocker & quick attacker.' },
      { id: 'opp', code: 'OPP', name: 'Opposite', courtZone: 2, isFrontRow: true, xFromNet: 1.5, zLateral: -3.2, assignmentNote: 'Front-row pin scorer & blocker.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2', courtZone: 5, isFrontRow: false, xFromNet: 6.2, zLateral: -2.7, assignmentNote: 'Back-row passer & Pipe attacker.' },
      { id: 'l', code: 'L', name: 'Libero', courtZone: 6, isFrontRow: false, xFromNet: 7.2, zLateral: 0.1, assignmentNote: 'Middle-back perimeter defense.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1', courtZone: 1, isFrontRow: false, xFromNet: 6.3, zLateral: 2.9, assignmentNote: 'Right-back defense & back-row option.' },
    ],
    serveReceiveNodes: [
      { id: 's', code: 'S', name: 'Setter (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 0.9, zLateral: -1.6, targetX: 0.75, targetZ: 1.1, assignmentNote: 'Starts left of Z3 MB2 at tape; sprints right on contact (front-row dump threat).' },
      { id: 'mb2', code: 'MB2', name: 'Middle 2 (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 1.7, zLateral: -0.4, targetX: 0.7, targetZ: 0.1, assignmentNote: 'Stays right of Setter; hits 51 quick in middle.' },
      { id: 'opp', code: 'OPP', name: 'Opposite (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 2.3, zLateral: 3.7, targetX: 2.9, targetZ: 3.8, assignmentNote: 'Right-front primary outlet — zero passing duty, full approach.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2 (Z5)', courtZone: 5, isFrontRow: false, xFromNet: 6.0, zLateral: -2.8, targetX: 3.5, targetZ: -0.3, assignmentNote: 'Passes left lane and transitions into Pipe attack.' },
      { id: 'l', code: 'L', name: 'Libero (Z6)', courtZone: 6, isFrontRow: false, xFromNet: 6.3, zLateral: 0.1, assignmentNote: 'Center-lane primary float/jump-serve receiver.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1 (Z1)', courtZone: 1, isFrontRow: false, xFromNet: 6.1, zLateral: 2.8, assignmentNote: 'Passes right lane and covers right-pin block deflections.' },
    ],
  },
  {
    rotation: 5,
    title: 'Rotation 5 · Setter in Zone 3 (Middle-Front)',
    setterZone: 3,
    frontRowAttackers: 2,
    overlapRuleSummary:
      'Setter (Z3) is already in front-center! Must remain between OH2 (Z4) and MB2 (Z2), and ahead of Z6 OH1.',
    sideoutStrategy:
      'Setter starts on target spot — disguise tempo until last millisecond. Use OH2 on left pin + MB2 Slide on right pin + OH1 Pipe through Z6.',
    baseRotationalNodes: [
      { id: 's', code: 'S', name: 'Setter', courtZone: 3, isFrontRow: true, xFromNet: 1.2, zLateral: 3.1, assignmentNote: 'Switches to Z2 Right-Front block base after attack.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2', courtZone: 4, isFrontRow: true, xFromNet: 1.4, zLateral: -3.2, assignmentNote: 'Left-front pin attacker & blocker.' },
      { id: 'mb2', code: 'MB2', name: 'Middle 2', courtZone: 2, isFrontRow: true, xFromNet: 0.9, zLateral: 0.0, assignmentNote: 'Hits Slide/Back-1 in receive, switches to Z3 middle block.' },
      { id: 'opp', code: 'OPP', name: 'Opposite', courtZone: 1, isFrontRow: false, xFromNet: 6.3, zLateral: 2.9, assignmentNote: 'Back-row D-ball option & Z1 defense.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1', courtZone: 6, isFrontRow: false, xFromNet: 6.2, zLateral: -2.7, assignmentNote: 'Switches to Z5 cross defense; hits Pipe in receive.' },
      { id: 'l', code: 'L', name: 'Libero', courtZone: 5, isFrontRow: false, xFromNet: 7.2, zLateral: 0.1, assignmentNote: 'Deep perimeter anchor.' },
    ],
    serveReceiveNodes: [
      { id: 's', code: 'S', name: 'Setter (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 0.75, zLateral: 0.9, targetX: 0.75, targetZ: 1.1, assignmentNote: 'Parked on target spot — immediate 2nd-ball dump or 4-route distribution.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2 (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 5.6, zLateral: -2.9, targetX: 2.9, targetZ: -3.8, assignmentNote: 'Drops into left receive lane and transitions to Hut left-pin swing.' },
      { id: 'mb2', code: 'MB2', name: 'Middle 2 (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 1.8, zLateral: 2.4, targetX: 0.75, targetZ: 3.1, assignmentNote: 'Stays right of Setter; runs fast Back-1 or single-leg Slide.' },
      { id: 'l', code: 'L', name: 'Libero (Z5)', courtZone: 5, isFrontRow: false, xFromNet: 6.3, zLateral: -0.2, assignmentNote: 'Shifts into center seam while legally behind Z4 OH2.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1 (Z6)', courtZone: 6, isFrontRow: false, xFromNet: 6.2, zLateral: 2.6, targetX: 3.5, targetZ: 0.0, assignmentNote: 'Passes right-center lane and attacks Z6 Pipe.' },
      { id: 'opp', code: 'OPP', name: 'Opposite (Z1)', courtZone: 1, isFrontRow: false, xFromNet: 7.1, zLateral: 3.9, targetX: 3.4, targetZ: 3.6, assignmentNote: 'Stays right of Z6 OH1 and behind Z2 MB2; ready for back-row D-ball.' },
    ],
  },
  {
    rotation: 6,
    title: 'Rotation 6 · Setter in Zone 2 (Right-Front)',
    setterZone: 2,
    frontRowAttackers: 2,
    overlapRuleSummary:
      'Setter (Z2) is in natural Right-Front home base! Zero defensive switch required after serve. Must stay right of MB1 (Z3) and ahead of Z1 OPP.',
    sideoutStrategy:
      'No post-rally switch needed: run high-speed 51/31 quick with MB1 + Hut to OH2 on left + Bic/Pipe with OH1 out of backcourt.',
    baseRotationalNodes: [
      { id: 's', code: 'S', name: 'Setter', courtZone: 2, isFrontRow: true, xFromNet: 1.2, zLateral: 3.2, assignmentNote: 'Home Z2 Right-Front block & setting base.' },
      { id: 'mb1', code: 'MB1', name: 'Middle 1', courtZone: 3, isFrontRow: true, xFromNet: 0.9, zLateral: 0.0, assignmentNote: 'Home Z3 Middle-Front blocker.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2', courtZone: 4, isFrontRow: true, xFromNet: 1.4, zLateral: -3.2, assignmentNote: 'Home Z4 Left-Front pin attacker.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1', courtZone: 5, isFrontRow: false, xFromNet: 6.2, zLateral: -2.8, assignmentNote: 'Home Z5 Left-Back digger.' },
      { id: 'l', code: 'L', name: 'Libero', courtZone: 6, isFrontRow: false, xFromNet: 7.3, zLateral: 0.0, assignmentNote: 'Home Z6 Middle-Back anchor.' },
      { id: 'opp', code: 'OPP', name: 'Opposite', courtZone: 1, isFrontRow: false, xFromNet: 6.4, zLateral: 2.9, assignmentNote: 'Z1 Right-Back D-ball option.' },
    ],
    serveReceiveNodes: [
      { id: 's', code: 'S', name: 'Setter (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 0.8, zLateral: 1.5, targetX: 0.75, targetZ: 1.1, assignmentNote: 'Home Z2 net spot — steps 40cm left into target window on contact.' },
      { id: 'mb1', code: 'MB1', name: 'Middle 1 (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 1.7, zLateral: -0.3, targetX: 0.7, targetZ: -0.1, assignmentNote: 'Full runway for 51 quick or 31 shoot.' },
      { id: 'oh2', code: 'OH2', name: 'Outside 2 (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 5.7, zLateral: -2.9, targetX: 2.9, targetZ: -3.8, assignmentNote: 'Passes left seam and swings left-front.' },
      { id: 'oh1', code: 'OH1', name: 'Outside 1 (Z5)', courtZone: 5, isFrontRow: false, xFromNet: 6.4, zLateral: -0.3, targetX: 3.5, targetZ: -0.2, assignmentNote: 'Passes center lane (behind Z4) and explodes into Bic/Pipe.' },
      { id: 'l', code: 'L', name: 'Libero (Z6)', courtZone: 6, isFrontRow: false, xFromNet: 6.2, zLateral: 2.5, assignmentNote: 'Passes right-center lane and covers tip.' },
      { id: 'opp', code: 'OPP', name: 'Opposite (Z1)', courtZone: 1, isFrontRow: false, xFromNet: 7.2, zLateral: 3.9, targetX: 3.3, targetZ: 3.7, assignmentNote: 'Hidden deep right corner; attacks Z1 D-ball on 2nd tempo.' },
    ],
  },
];

export interface DefensiveSystemSpec {
  id: 'DEFENSE_PERIMETER' | 'DEFENSE_ROTATIONAL' | 'DEFENSE_MIDDLE_UP';
  name: string;
  bestAgainst: string;
  vulnerability: string;
  blockCall: string;
  nodes: CourtNodeToken[];
}

export const DEFENSIVE_SYSTEM_SPECS: DefensiveSystemSpec[] = [
  {
    id: 'DEFENSE_PERIMETER',
    name: 'Perimeter (6-Back) Defense',
    bestAgainst: 'Heavy-arm high-ball pin hitters & high block deflections off the hands',
    vulnerability: 'Short roll-shot or campfire tip directly into the 3m–4m center donut',
    blockCall: 'Double Block Line-Closed (Z2 + Z3 seal line; funnel sharp cross to Z5)',
    nodes: [
      { id: 'blk_r', code: 'OPP', name: 'Right Blocker (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 0.45, zLateral: 3.4, assignmentNote: 'Sets outside hand on antenna line to take away down-the-line kill.' },
      { id: 'blk_m', code: 'MB1', name: 'Middle Blocker (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 0.45, zLateral: 2.6, assignmentNote: 'Closes hip-to-hip with Z2 blocker — zero seam.' },
      { id: 'off_blk', code: 'OH1', name: 'Off-Blocker (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 3.2, zLateral: -1.8, assignmentNote: 'Peels off net to 3.2m to dig sharp cut-shot & tips.' },
      { id: 'z1_dig', code: 'S', name: 'Right-Back (Z1)', courtZone: 1, isFrontRow: false, xFromNet: 5.4, zLateral: 3.7, assignmentNote: 'Digs high-line off-block touch & tips behind Z2 block.' },
      { id: 'z6_dig', code: 'L', name: 'Middle-Back (Z6)', courtZone: 6, isFrontRow: false, xFromNet: 8.1, zLateral: 0.3, assignmentNote: 'Reads around block shadow at 8m endline for high-hands deflection.' },
      { id: 'z5_dig', code: 'OH2', name: 'Left-Back (Z5)', courtZone: 5, isFrontRow: false, xFromNet: 5.8, zLateral: -3.1, assignmentNote: 'Stopped low base in hard cross-court seam outside MB1 left hand.' },
    ],
  },
  {
    id: 'DEFENSE_ROTATIONAL',
    name: 'Rotational (Line-Rotate) Defense',
    bestAgainst: 'Crafty hitters who tip behind the block or hit high down-the-line',
    vulnerability: 'Deep cross-court corner (Zone 5 deep diagonal) if off-blocker arrives late',
    blockCall: 'Cross-Tendency Double Block (leave narrow line alley for rotated Z1/Z6)',
    nodes: [
      { id: 'blk_r', code: 'OPP', name: 'Right Blocker (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 0.45, zLateral: 3.1, assignmentNote: 'Takes cross-seam angle; channels line shot straight to Z6.' },
      { id: 'blk_m', code: 'MB1', name: 'Middle Blocker (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 0.45, zLateral: 2.3, assignmentNote: 'Seals middle-cross.' },
      { id: 'z1_up', code: 'S', name: 'Rotated Z1 Tip Cover', courtZone: 1, isFrontRow: false, xFromNet: 2.8, zLateral: 3.8, assignmentNote: 'Creeps up behind block to 2.8m to scoop tips & roll-shots.' },
      { id: 'z6_line', code: 'L', name: 'Rotated Z6 Deep Line', courtZone: 6, isFrontRow: false, xFromNet: 7.4, zLateral: 3.3, assignmentNote: 'Rotates to deep right sideline to dig clean line drives.' },
      { id: 'z5_deep', code: 'OH2', name: 'Rotated Z5 Deep Cross', courtZone: 5, isFrontRow: false, xFromNet: 7.3, zLateral: -2.1, assignmentNote: 'Slides toward deep middle-left diagonal.' },
      { id: 'off_blk', code: 'OH1', name: 'Off-Blocker (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 4.4, zLateral: -3.3, assignmentNote: 'Drops deep to 4.4m sideline for sharp cross-court blasts.' },
    ],
  },
  {
    id: 'DEFENSE_MIDDLE_UP',
    name: 'Middle-Up (6-Up) Read Defense',
    bestAgainst: 'Teams utilizing frequent dumps, off-speed tips, or muddy out-of-system swings',
    vulnerability: '110 km/h high-hands deflection flying deep to the 9m baseline',
    blockCall: 'Aggressive Penetrating Double Block (take away downward trajectory)',
    nodes: [
      { id: 'blk_r', code: 'OPP', name: 'Right Blocker (Z2)', courtZone: 2, isFrontRow: true, xFromNet: 0.45, zLateral: 3.3, assignmentNote: 'Presses palms 25cm across net plane.' },
      { id: 'blk_m', code: 'MB1', name: 'Middle Blocker (Z3)', courtZone: 3, isFrontRow: true, xFromNet: 0.45, zLateral: 2.5, assignmentNote: 'Penetrates toward court center.' },
      { id: 'z6_up', code: 'L', name: 'Middle-Up (Z6)', courtZone: 6, isFrontRow: false, xFromNet: 3.4, zLateral: 1.2, assignmentNote: 'Stationed inside 3.4m donut — eliminates every tip, roll, and tape dribble.' },
      { id: 'z1_wing', code: 'S', name: 'Right Wing (Z1)', courtZone: 1, isFrontRow: false, xFromNet: 6.4, zLateral: 3.6, assignmentNote: 'Deep right line defense.' },
      { id: 'z5_wing', code: 'OH2', name: 'Left Wing (Z5)', courtZone: 5, isFrontRow: false, xFromNet: 6.5, zLateral: -2.9, assignmentNote: 'Deep cross-court seam.' },
      { id: 'off_blk', code: 'OH1', name: 'Off-Blocker (Z4)', courtZone: 4, isFrontRow: true, xFromNet: 3.8, zLateral: -2.9, assignmentNote: 'Short sharp-cross cut-shot defender.' },
    ],
  },
];
