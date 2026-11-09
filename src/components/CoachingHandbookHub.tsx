import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  ADVANCED_ATTACKING_PLAYS,
  ALL_ROUND_FORMATION_SYSTEMS,
  COACHING_CUE_DICTIONARY,
  COMPETITION_PATHWAY_GUIDE,
  DAILY_TRAINING_SCHEDULE,
  EQUIPMENT_SPECIFICATIONS_TABLE,
  LONG_TERM_DEVELOPMENT_ROADMAPS,
  MENTAL_DEVELOPMENT_PROGRAMME,
  MONTHLY_IMPROVEMENT_MESOCYCLE,
  OPPONENT_READING_MATRIX,
  PHYSICAL_DEVELOPMENT_PROGRAMME,
  POSITION_SPECIFIC_PROGRAMMES,
  PRACTICAL_ASSESSMENT_EXERCISES,
  REALISTIC_TACTICAL_SITUATIONS,
  SERVE_RECEIVE_SYSTEMS,
  TECHNICAL_SKILLS_PROGRAMME,
  WEEKLY_COACH_ASSESSMENT_CHECKLIST,
  WEEKLY_MICROCYCLE_PLAN,
} from '../engine/DevelopmentProgrammeData';
import {
  buildEvaluationInputFromCareerSave,
  computePlayerEvaluationMetrics,
  CourtNodeToken,
  createStarterEvaluationInput,
  DEFENSIVE_SYSTEM_SPECS,
  formatEvaluationHistoryCsv,
  formatMatchAnalysisWorksheetMarkdown,
  formatPlayerDevelopmentReportMarkdown,
  SIX_ROTATIONS_TACTICAL_SPECS,
  TacticalBoardMode,
  TIER_EVALUATION_BENCHMARKS,
} from '../engine/TacticalAndEvaluationEngine';
import {
  AcademyHandbookState,
  CompetitionPathwayTier,
  DevelopmentTierId,
  DrillId,
  PlayerEvaluationInput,
  PlayerEvaluationRecord,
  PlayerRole,
  SaveFileSchema,
} from '../engine/Types';

type HandbookChapter =
  | 'assessment'
  | 'technical'
  | 'physical'
  | 'positions'
  | 'tactics'
  | 'timetables'
  | 'competition'
  | 'mental'
  | 'resources';

interface CoachingHandbookHubProps {
  save: SaveFileSchema;
  onUpdateHandbook: (updater: (prev: AcademyHandbookState) => AcademyHandbookState) => void;
  onLaunch3DDrill: (drillId: DrillId) => void;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatHittingEff(eff: number): string {
  const sign = eff >= 0 ? '+' : '-';
  const digits = Math.abs(Math.round(eff * 1000))
    .toString()
    .padStart(3, '0');
  return `${sign}.${digits}`;
}

// ============================================================================
// ILLUSTRATED SVG: 10-AXIS ALL-ROUND MASTERY RADAR
// ============================================================================
const TenDomainRadarSvg: React.FC<{
  scores: Record<string, number>;
  targetComposite: number;
}> = ({ scores, targetComposite }) => {
  const axes = [
    { key: 'servingAccuracy', short: 'SRV' },
    { key: 'passingConsistency', short: 'PAS' },
    { key: 'settingAccuracy', short: 'SET' },
    { key: 'attackingEffectiveness', short: 'ATK' },
    { key: 'blockingPerformance', short: 'BLK' },
    { key: 'defensivePerformance', short: 'DIG' },
    { key: 'movementAndPositioning', short: 'MOV' },
    { key: 'communication', short: 'COM' },
    { key: 'teamContribution', short: 'TEM' },
    { key: 'overallDevelopment', short: 'DEV' },
  ];

  const cx = 145;
  const cy = 140;
  const maxR = 98;

  const pointAt = (idx: number, val0to100: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    const r = (Math.max(0, Math.min(100, val0to100)) / 100) * maxR;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const benchPolygon = axes
    .map((_, idx) => {
      const p = pointAt(idx, targetComposite);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const athletePolygon = axes
    .map((ax, idx) => {
      const p = pointAt(idx, scores[ax.key] ?? 50);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 290 280" className="w-full max-w-[290px] mx-auto select-none">
      {[25, 50, 75, 100].map((ring) => {
        const pts = axes
          .map((_, idx) => {
            const p = pointAt(idx, ring);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={ring}
            points={pts}
            fill="none"
            stroke="#1E293B"
            strokeWidth={ring === 100 ? 1.2 : 0.8}
          />
        );
      })}

      {axes.map((ax, idx) => {
        const outer = pointAt(idx, 100);
        const labelPt = pointAt(idx, 117);
        return (
          <g key={ax.key}>
            <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#1E293B" strokeWidth={0.8} />
            <text
              x={labelPt.x}
              y={labelPt.y + 3}
              textAnchor="middle"
              className="fill-slate-300 text-[9px] font-semibold font-mono-tabular"
            >
              {ax.short}
            </text>
          </g>
        );
      })}

      {/* Target Competition Tier Benchmark */}
      <polygon
        points={benchPolygon}
        fill="rgba(245, 158, 11, 0.08)"
        stroke="#F59E0B"
        strokeWidth={1.3}
        strokeDasharray="3 3"
      />

      {/* Current Athlete 10-Domain Footprint */}
      <polygon
        points={athletePolygon}
        fill="rgba(56, 189, 248, 0.25)"
        stroke="#38BDF8"
        strokeWidth={2}
      />

      {axes.map((ax, idx) => {
        const p = pointAt(idx, scores[ax.key] ?? 50);
        return <circle key={ax.key} cx={p.x} cy={p.y} r={3} fill="#38BDF8" />;
      })}
    </svg>
  );
};

// ============================================================================
// ILLUSTRATED SVG: HISTORICAL MULTI-CHECKPOINT PROGRESS GRAPH
// ============================================================================
const EvaluationHistoryChartSvg: React.FC<{ history: PlayerEvaluationRecord[] }> = ({
  history,
}) => {
  const ordered = [...history];
  const width = 520;
  const height = 175;
  const padL = 34;
  const padR = 18;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const mapX = (idx: number) =>
    ordered.length <= 1 ? padL + plotW / 2 : padL + (idx / (ordered.length - 1)) * plotW;
  const mapY = (score: number) => padT + plotH - (Math.max(0, Math.min(100, score)) / 100) * plotH;

  const compositePath = ordered
    .map((r, i) => `${i === 0 ? 'M' : 'L'}${mapX(i).toFixed(1)},${mapY(r.metrics.overallComposite).toFixed(1)}`)
    .join(' ');
  const passPath = ordered
    .map(
      (r, i) =>
        `${i === 0 ? 'M' : 'L'}${mapX(i).toFixed(1)},${mapY(r.metrics.domainScores.passingConsistency).toFixed(1)}`
    )
    .join(' ');
  const atkPath = ordered
    .map(
      (r, i) =>
        `${i === 0 ? 'M' : 'L'}${mapX(i).toFixed(1)},${mapY(r.metrics.domainScores.attackingEffectiveness).toFixed(1)}`
    )
    .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 select-none">
      {[25, 50, 75, 100].map((v) => {
        const y = mapY(v);
        return (
          <g key={v}>
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#1E293B" strokeWidth={1} />
            <text
              x={padL - 6}
              y={y + 3}
              textAnchor="end"
              className="fill-slate-400 text-[9px] font-mono-tabular"
            >
              {v}
            </text>
          </g>
        );
      })}

      {ordered.length > 1 && (
        <>
          <path d={passPath} fill="none" stroke="#34D399" strokeWidth={1.5} strokeDasharray="3 2" />
          <path d={atkPath} fill="none" stroke="#F59E0B" strokeWidth={1.5} strokeDasharray="3 2" />
          <path d={compositePath} fill="none" stroke="#38BDF8" strokeWidth={2.4} />
        </>
      )}

      {ordered.map((r, idx) => {
        const x = mapX(idx);
        const y = mapY(r.metrics.overallComposite);
        return (
          <g key={r.id}>
            <circle cx={x} cy={y} r={4} fill="#38BDF8" stroke="#08101E" strokeWidth={1.5} />
            <text
              x={x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 text-[9px] font-mono-tabular"
            >
              #{idx + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// ILLUSTRATED SVG: INTERACTIVE HALF-COURT ROTATION & TACTICAL BOARD
// ============================================================================
const InteractiveTacticalCourtSvg: React.FC<{
  nodes: CourtNodeToken[];
  selectedTokenId: string | null;
  onSelectToken: (id: string) => void;
  showBlockShadow?: boolean;
}> = ({ nodes, selectedTokenId, onSelectToken, showBlockShadow }) => {
  // SVG half-court: Net at top (y=36), 3m attack line at y=136, 9m endline at y=336
  // Width: left sideline (-4.5m) at x=50, right sideline (+4.5m) at x=350 (300px = 9m -> 33.33px/m)
  const toSvgX = (zLat: number) => 200 + (zLat / 4.5) * 150;
  const toSvgY = (xFromNet: number) => 36 + (xFromNet / 9.0) * 300;

  return (
    <svg viewBox="0 0 400 376" className="w-full max-w-[440px] mx-auto select-none">
      {/* Out-of-bounds apron */}
      <rect x={12} y={8} width={376} height={358} rx={8} fill="#081224" stroke="#1E293B" />

      {/* Playing 9m x 9m Half-Court */}
      <rect x={50} y={36} width={300} height={300} fill="#143258" stroke="#E2E8F0" strokeWidth={2} />

      {/* Subtle FIVB 6-Zone Watermark Grid */}
      <line x1={150} y1={36} x2={150} y2={336} stroke="#38BDF8" strokeOpacity={0.14} strokeDasharray="3 3" />
      <line x1={250} y1={36} x2={250} y2={336} stroke="#38BDF8" strokeOpacity={0.14} strokeDasharray="3 3" />

      {/* 3.0m Attack Line */}
      <line x1={50} y1={136} x2={350} y2={136} stroke="#F8FAFC" strokeWidth={1.8} />
      <text x={44} y={139} textAnchor="end" className="fill-sky-300 text-[9px] font-mono-tabular">
        3m
      </text>
      <text x={44} y={338} textAnchor="end" className="fill-slate-400 text-[9px] font-mono-tabular">
        9m
      </text>

      {/* Net & Antennas at y=36 */}
      <line x1={38} y1={36} x2={362} y2={36} stroke="#F59E0B" strokeWidth={4} />
      <circle cx={50} cy={36} r={4.5} fill="#EF4444" />
      <circle cx={350} cy={36} r={4.5} fill="#EF4444" />
      <text x={200} y={23} textAnchor="middle" className="fill-amber-300 text-[10px] font-semibold tracking-wider">
        OFFICIAL NET TAPE & ANTENNAS (0.0m)
      </text>

      {/* Zone Watermarks Z4, Z3, Z2 (Front) & Z5, Z6, Z1 (Back) */}
      {[
        { lbl: 'Z4', x: 100, y: 88 },
        { lbl: 'Z3', x: 200, y: 88 },
        { lbl: 'Z2', x: 300, y: 88 },
        { lbl: 'Z5', x: 100, y: 245 },
        { lbl: 'Z6', x: 200, y: 245 },
        { lbl: 'Z1', x: 300, y: 245 },
      ].map((z) => (
        <text
          key={z.lbl}
          x={z.x}
          y={z.y}
          textAnchor="middle"
          className="fill-white/15 text-lg font-display font-bold"
        >
          {z.lbl}
        </text>
      ))}

      {/* Optional Block Shadow Cone on Right Pin (opposing Left-Side OH attack) */}
      {showBlockShadow && (
        <polygon
          points="320,38 258,52 175,334 328,334"
          fill="rgba(245, 158, 11, 0.13)"
          stroke="#F59E0B"
          strokeOpacity={0.35}
          strokeDasharray="4 4"
        />
      )}

      {/* Setter Target Ring (X=0.75m, Z=+1.1m) */}
      <circle
        cx={toSvgX(1.1)}
        cy={toSvgY(0.75)}
        r={11}
        fill="none"
        stroke="#F59E0B"
        strokeWidth={1.3}
        strokeDasharray="2 2"
      />

      {/* Movement / Release Arrows */}
      <defs>
        <marker
          id="tacticalArrow"
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8" />
        </marker>
      </defs>

      {nodes.map((n) => {
        if (typeof n.targetX !== 'number' || typeof n.targetZ !== 'number') return null;
        const x1 = toSvgX(n.zLateral);
        const y1 = toSvgY(n.xFromNet);
        const x2 = toSvgX(n.targetZ);
        const y2 = toSvgY(n.targetX);
        if (Math.hypot(x2 - x1, y2 - y1) < 8) return null;
        return (
          <line
            key={`arr_${n.id}`}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#38BDF8"
            strokeWidth={1.6}
            strokeDasharray="4 3"
            markerEnd="url(#tacticalArrow)"
          />
        );
      })}

      {/* Interactive Player Tokens */}
      {nodes.map((n) => {
        const cx = toSvgX(n.zLateral);
        const cy = toSvgY(n.xFromNet);
        const isSelected = selectedTokenId === n.id;
        const fillHex =
          n.code === 'S'
            ? '#F59E0B'
            : n.code === 'L'
            ? '#10B981'
            : n.isFrontRow
            ? '#0284C7'
            : '#334155';

        return (
          <g
            key={n.id}
            onClick={() => onSelectToken(n.id)}
            className="cursor-pointer"
          >
            {isSelected && (
              <circle cx={cx} cy={cy} r={20} fill="none" stroke="#F8FAFC" strokeWidth={2} />
            )}
            <circle
              cx={cx}
              cy={cy}
              r={15}
              fill={fillHex}
              stroke={n.isFrontRow ? '#E0F2FE' : '#94A3B8'}
              strokeWidth={1.8}
            />
            <text
              x={cx}
              y={cy + 3.5}
              textAnchor="middle"
              className="fill-slate-950 font-mono-tabular text-[10px] font-bold"
              style={{ fill: n.code === 'S' || n.code === 'L' ? '#020617' : '#FFFFFF' }}
            >
              {n.code}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// ILLUSTRATED SVG: SERVE & ATTACK AERODYNAMIC TRAJECTORY DIAGRAM
// ============================================================================
const SkillTrajectoryDiagramSvg: React.FC = () => (
  <svg viewBox="0 0 600 155" className="w-full h-36 bg-[#08101E] rounded-lg border border-white/10 p-2 select-none">
    {/* Court floor & Net */}
    <line x1={35} y1={130} x2={565} y2={130} stroke="#64748B" strokeWidth={2} />
    <line x1={300} y1={58} x2={300} y2={130} stroke="#F59E0B" strokeWidth={3.5} />
    <circle cx={300} cy={58} r={3.5} fill="#EF4444" />
    <text x={300} y={48} textAnchor="middle" className="fill-amber-300 text-[9px] font-mono-tabular">
      NET 2.43m / 2.24m
    </text>
    <text x={55} y={144} className="fill-slate-400 text-[9px] font-mono-tabular">
      -9.0m Baseline
    </text>
    <text x={515} y={144} className="fill-slate-400 text-[9px] font-mono-tabular">
      +9.0m Baseline
    </text>

    {/* Standing Overhand Arc (High Clearance) */}
    <path
      d="M 55 88 Q 290 12 515 126"
      fill="none"
      stroke="#94A3B8"
      strokeWidth={1.6}
      strokeDasharray="4 3"
    />
    {/* Jump Float Flat Knuckle Trajectory */}
    <path
      d="M 65 72 C 195 54, 345 55, 455 112 S 495 126, 505 128"
      fill="none"
      stroke="#38BDF8"
      strokeWidth={2.2}
    />
    {/* Jump Topspin Magnus Dive */}
    <path
      d="M 78 52 C 215 32, 365 44, 525 128"
      fill="none"
      stroke="#F59E0B"
      strokeWidth={2.2}
    />

    {/* Legend */}
    <text x={68} y={22} className="fill-slate-300 text-[9px] font-mono-tabular">
      --- Overhand Control (55 km/h)
    </text>
    <text x={235} y={22} className="fill-sky-300 text-[9px] font-mono-tabular">
      ─── Jump Float (&lt;0.5 rev/s Vortex Drop)
    </text>
    <text x={432} y={22} className="fill-amber-300 text-[9px] font-mono-tabular">
      ─── Jump Topspin (110 km/h Magnus)
    </text>
  </svg>
);

// ============================================================================
// MAIN COMPONENT: WORLD-CLASS VOLLEYBALL DEVELOPMENT HANDBOOK
// ============================================================================
export const CoachingHandbookHub: React.FC<CoachingHandbookHubProps> = ({
  save,
  onUpdateHandbook,
  onLaunch3DDrill,
}) => {
  const handbook = save.academyHandbook;
  const selectedLevel = handbook.selectedLevel;
  const history = handbook.evaluationHistory;
  const baselineRecord = history[0];
  const latestRecord = history[history.length - 1] ?? baselineRecord;

  const [activeChapter, setActiveChapter] = useState<HandbookChapter>('assessment');
  const [selectedSkillId, setSelectedSkillId] = useState<string>(TECHNICAL_SKILLS_PROGRAMME[0].id);
  const [selectedServeId, setSelectedServeId] = useState<string>('jump_float');
  const [selectedPositionId, setSelectedPositionId] = useState<string>(
    POSITION_SPECIFIC_PROGRAMMES[0].id
  );
  const [selectedHorizon, setSelectedHorizon] = useState<'3_MONTH' | '6_MONTH' | '12_MONTH'>(
    '3_MONTH'
  );
  const [selectedCompTier, setSelectedCompTier] = useState<CompetitionPathwayTier>('REGIONAL');

  // Tactical Court Simulator State
  const [tacticalMode, setTacticalMode] = useState<TacticalBoardMode>('SERVE_RECEIVE');
  const [rotationNum, setRotationNum] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>('s');

  // Workload / ACWR Safety Calculator State (Physical Tab)
  const [acuteLoadAu, setAcuteLoadAu] = useState<number>(2150);
  const [chronicLoadAu, setChronicLoadAu] = useState<number>(1980);

  // Mental 16-Second 4R Reset Interactive Stepper
  const [mentalStepIdx, setMentalStepIdx] = useState<0 | 1 | 2 | 3>(0);

  // Resource Drill Filter
  const [drillSearch, setDrillSearch] = useState<string>('');
  const [exportStatusMsg, setExportStatusMsg] = useState<string | null>(null);

  // Live Editable Evaluation Form State
  const [evalForm, setEvalForm] = useState<PlayerEvaluationInput>(() => ({
    ...latestRecord.input,
  }));
  const [evalLabel, setEvalLabel] = useState<string>(
    `Week ${history.length + 1} · Progress Check`
  );
  const [evalPeriod, setEvalPeriod] = useState<'BASELINE' | 'WEEKLY' | 'MONTHLY'>(
    handbook.hasCompletedInitialIntake ? 'WEEKLY' : 'BASELINE'
  );

  const liveMetrics = useMemo(
    () =>
      computePlayerEvaluationMetrics(
        evalForm,
        evalPeriod === 'BASELINE' ? undefined : baselineRecord?.metrics.overallComposite
      ),
    [evalForm, evalPeriod, baselineRecord]
  );

  const setLevel = (lvl: DevelopmentTierId) => {
    onUpdateHandbook((prev) => ({ ...prev, selectedLevel: lvl }));
  };

  const toggleCompletedModule = (modId: string) => {
    onUpdateHandbook((prev) => ({
      ...prev,
      completedModuleIds: prev.completedModuleIds.includes(modId)
        ? prev.completedModuleIds.filter((id) => id !== modId)
        : [...prev.completedModuleIds, modId],
    }));
  };

  const toggleCompletedAssessment = (assId: string) => {
    onUpdateHandbook((prev) => ({
      ...prev,
      completedAssessmentIds: prev.completedAssessmentIds.includes(assId)
        ? prev.completedAssessmentIds.filter((id) => id !== assId)
        : [...prev.completedAssessmentIds, assId],
    }));
  };

  const toggleWeeklyCheckoff = (itemId: string) => {
    onUpdateHandbook((prev) => ({
      ...prev,
      weeklyCheckoffIds: prev.weeklyCheckoffIds.includes(itemId)
        ? prev.weeklyCheckoffIds.filter((id) => id !== itemId)
        : [...prev.weeklyCheckoffIds, itemId],
    }));
  };

  const applyAbilityPreset = (preset: 'COMPLETE_BEGINNER' | 'DEVELOPING_CLUB' | 'CAREER_SYNC') => {
    if (preset === 'CAREER_SYNC') {
      setEvalForm(buildEvaluationInputFromCareerSave(save));
      setExportStatusMsg('Loaded live attributes & match totals from your Career Athlete.');
      return;
    }
    if (preset === 'COMPLETE_BEGINNER') {
      setEvalForm({
        ...createStarterEvaluationInput(save.playerName, save.career.athlete.role),
        targetTier: 'SCHOOL',
        servesInTargetZone: 11,
        serviceAces: 1,
        serviceErrors: 5,
        pass3Perfect: 3,
        pass2Good: 6,
        pass1Playable: 9,
        pass0Error: 6,
        accurateTempoSets: 8,
        settingErrors: 3,
        attackKills: 6,
        attackErrors: 7,
        killBlocks: 1,
        positiveBlockTouches: 2,
        digsCompleted: 6,
        footworkTransitionScore: 50,
        communicationGrade: 5,
        coverageDisciplinePct: 56,
        clutchSideoutPct: 45,
        coachNotes: 'Complete Beginner intake: prioritize underhand/overhand toss repeatability, platform angle, and safe two-foot landing.',
      });
      setExportStatusMsg('Loaded Complete Beginner foundation template — adjust any numbers to match your game.');
      return;
    }
    setEvalForm(createStarterEvaluationInput(save.playerName, save.career.athlete.role));
    setExportStatusMsg('Loaded Developing All-Round Club baseline template.');
  };

  const saveAssessmentCheckpoint = () => {
    const isBaseline = evalPeriod === 'BASELINE' || !handbook.hasCompletedInitialIntake;
    const baseComp = isBaseline ? undefined : baselineRecord?.metrics.overallComposite;
    const computed = computePlayerEvaluationMetrics(evalForm, baseComp);
    const newRecord: PlayerEvaluationRecord = {
      id: `eval_${Date.now()}`,
      recordedAtIso: new Date().toISOString(),
      weekLabel:
        evalLabel.trim() ||
        (isBaseline ? 'Intake Diagnostic · Baseline' : `Checkpoint #${history.length + 1}`),
      periodType: isBaseline ? 'BASELINE' : evalPeriod,
      input: { ...evalForm },
      metrics: computed,
    };

    onUpdateHandbook((prev) => {
      const nextHistory = isBaseline
        ? [newRecord, ...prev.evaluationHistory.slice(1)]
        : [...prev.evaluationHistory, newRecord].slice(-24);
      return {
        ...prev,
        hasCompletedInitialIntake: true,
        selectedLevel: computed.recommendedTrainingLevel,
        evaluationHistory: nextHistory,
      };
    });

    setEvalPeriod('WEEKLY');
    setEvalLabel(`Week ${history.length + (isBaseline ? 1 : 2)} · Progress Check`);
    setExportStatusMsg(
      `Saved "${newRecord.weekLabel}" (${computed.overallComposite}/100) — Adaptive Training Split & ${computed.recommendedTrainingLevel} Track updated.`
    );
  };

  // Active Tactical Court Nodes
  const activeRotationSpec =
    SIX_ROTATIONS_TACTICAL_SPECS.find((r) => r.rotation === rotationNum) ??
    SIX_ROTATIONS_TACTICAL_SPECS[0];
  const activeDefenseSpec = DEFENSIVE_SYSTEM_SPECS.find((d) => d.id === tacticalMode);
  const currentCourtNodes: CourtNodeToken[] = activeDefenseSpec
    ? activeDefenseSpec.nodes
    : tacticalMode === 'SERVE_RECEIVE'
    ? activeRotationSpec.serveReceiveNodes
    : activeRotationSpec.baseRotationalNodes;
  const activeCourtToken =
    currentCourtNodes.find((n) => n.id === selectedTokenId) ?? currentCourtNodes[0];

  const acwrRatio = chronicLoadAu > 0 ? acuteLoadAu / chronicLoadAu : 1.0;
  const acwrZone =
    acwrRatio < 0.8
      ? { label: 'Under-Loaded (<0.80 · Detraining Risk)', color: 'text-sky-300' }
      : acwrRatio <= 1.28
      ? { label: 'Optimal Sweet Spot (0.80–1.28 · Safe Adaptation)', color: 'text-emerald-400' }
      : { label: 'Elevated Spike (>1.30 · Tendon/Shoulder Injury Alert)', color: 'text-rose-400' };

  const allDrillsCatalog = useMemo(() => {
    const items = TECHNICAL_SKILLS_PROGRAMME.flatMap((mod) =>
      mod.drills.map((d) => ({ ...d, skillCategory: mod.title.split(':')[0] }))
    );
    const q = drillSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.skillCategory.toLowerCase().includes(q) ||
        d.coachingCue.toLowerCase().includes(q)
    );
  }, [drillSearch]);

  const chapters: Array<{ id: HandbookChapter; label: string }> = [
    { id: 'assessment', label: '1. Ability & Adaptive Hub' },
    { id: 'technical', label: '2. Technical Skills (7)' },
    { id: 'physical', label: '3. Physical & Fuel (9)' },
    { id: 'positions', label: '4. All-Round Roles (6)' },
    { id: 'tactics', label: '5. Pro Tactics & Court' },
    { id: 'timetables', label: '6. 1D–12M Timetables' },
    { id: 'competition', label: '7. Match Prep (5 Tiers)' },
    { id: 'mental', label: '8. Mental & Clutch (9)' },
    { id: 'resources', label: '9. Coach Worksheets' },
  ];

  const activeTechModule =
    TECHNICAL_SKILLS_PROGRAMME.find((m) => m.id === selectedSkillId) ??
    TECHNICAL_SKILLS_PROGRAMME[0];

  const activePositionSpec =
    POSITION_SPECIFIC_PROGRAMMES.find((p) => p.id === selectedPositionId) ??
    POSITION_SPECIFIC_PROGRAMMES[0];

  const activeHorizonSpec =
    LONG_TERM_DEVELOPMENT_ROADMAPS.find((h) => h.horizonId === selectedHorizon) ??
    LONG_TERM_DEVELOPMENT_ROADMAPS[0];

  const activeCompSpec =
    COMPETITION_PATHWAY_GUIDE.find((c) => c.tier === selectedCompTier) ??
    COMPETITION_PATHWAY_GUIDE[2];

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* ====================================================================
          HEADER: HANDBOOK TITLE + GLOBAL 3-TIER DEVELOPMENT TRACK SELECTOR
         ==================================================================== */}
      <div className="bg-[#0D182C] border border-sky-400/25 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-sky-300 font-medium">
              All-Round International Player Development System ·{' '}
              <span className="font-mono-tabular">
                {handbook.completedModuleIds.length}/7 Skill Modules ·{' '}
                {handbook.completedAssessmentIds.length}/6 Field Tests Passed
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-white leading-none">
              WORLD-CLASS COACHING &amp; DEVELOPMENT HANDBOOK
            </h1>
            <p className="text-xs text-slate-300 max-w-3xl">
              Progressive beginner-to-international system integrating biomechanical instruction,
              9-pillar sports science, 6-position universal mastery, live R1–R6 court tactics,
              12-month periodization, and closed-loop 10-domain performance tracking.
            </p>
          </div>

          {/* Active Track Switcher */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400 text-right">Active Training Track</div>
            <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-md border border-white/10">
              {(
                [
                  ['BEGINNER', 'Beginner'],
                  ['INTERMEDIATE', 'Intermediate'],
                  ['ADVANCED', 'Advanced Pro'],
                ] as const
              ).map(([lvl, label]) => (
                <button
                  key={lvl}
                  onClick={() => setLevel(lvl)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                    selectedLevel === lvl
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Single-Line Chapter Navigation Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-white/10 pb-1">
          {chapters.map((ch) => (
            <button
              key={ch.id}
              onClick={() => setActiveChapter(ch.id)}
              className={`px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeChapter === ch.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-[#08101E] text-slate-300 hover:text-white border border-white/5'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>
      </div>

      {exportStatusMsg && (
        <div className="bg-[#102240] border border-sky-400/35 rounded-lg px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-sky-200">
          <span>{exportStatusMsg}</span>
          <button
            onClick={() => setExportStatusMsg(null)}
            className="text-slate-400 hover:text-white font-semibold whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 1: INITIAL ABILITY ASSESSMENT, 10-DOMAIN DASHBOARD & ADAPTIVE SYSTEM
         ==================================================================== */}
      {activeChapter === 'assessment' && (
        <div className="space-y-6">
          {/* Step-1 Onboarding Prompt Banner (Never assumes user is already advanced) */}
          {!handbook.hasCompletedInitialIntake && (
            <div className="bg-[#102240] border border-amber-400/45 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-3xl">
                <div className="text-xs font-semibold text-amber-300">
                  Step 1 · Baseline Ability Diagnostic (No Prior Elite Level Assumed)
                </div>
                <div className="text-lg font-display font-bold text-white">
                  Begin by calibrating your current court numbers to generate your personalised roadmap
                </div>
                <p className="text-xs text-slate-300">
                  Start from Complete Beginner, Developing All-Round Club, or sync directly from your
                  3D Career Athlete, then click &ldquo;Save Assessment &amp; Adapt Programme&rdquo; to
                  tailor your session minutes and measurable targets.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => applyAbilityPreset('COMPLETE_BEGINNER')}
                  className="px-3 py-2 bg-[#08101E] hover:bg-[#0D182C] border border-white/15 rounded-md text-xs font-semibold text-slate-200 whitespace-nowrap"
                >
                  Start as Beginner
                </button>
                <button
                  onClick={() => applyAbilityPreset('DEVELOPING_CLUB')}
                  className="px-3 py-2 bg-[#08101E] hover:bg-[#0D182C] border border-white/15 rounded-md text-xs font-semibold text-slate-200 whitespace-nowrap"
                >
                  Developing Club
                </button>
                <button
                  onClick={() => applyAbilityPreset('CAREER_SYNC')}
                  className="px-3 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md text-xs font-semibold whitespace-nowrap"
                >
                  Sync Career Athlete
                </button>
              </div>
            </div>
          )}

          {/* Top Split: Interactive 10-Domain Input Calculator (Left 7 cols) + Live 10-Axis Radar & KPI Summary (Right 5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h2 className="text-xl font-display font-bold text-white">
                    10-Domain Ability Assessment &amp; Weekly Evaluator
                  </h2>
                  <div className="text-xs text-slate-400">
                    Enter trial/match counts to evaluate all 10 international all-round dimensions
                  </div>
                </div>
                <button
                  onClick={() => applyAbilityPreset('CAREER_SYNC')}
                  className="px-3 py-1.5 bg-[#08101E] hover:bg-white/10 border border-sky-400/30 rounded text-xs font-semibold text-sky-300 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync Career Stats</span>
                </button>
              </div>

              {/* Athlete & Target Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Athlete Name</label>
                  <input
                    value={evalForm.athleteName}
                    onChange={(e) => setEvalForm((f) => ({ ...f, athleteName: e.target.value }))}
                    className="w-full px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Playing Style</label>
                  <select
                    value={evalForm.playingStyle}
                    onChange={(e) =>
                      setEvalForm((f) => ({
                        ...f,
                        playingStyle: e.target.value as 'ALL_ROUND' | 'SPECIALIST',
                      }))
                    }
                    className="w-full px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded text-white"
                  >
                    <option value="ALL_ROUND">All-Round Universal</option>
                    <option value="SPECIALIST">Position Specialist</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Primary Position</label>
                  <select
                    value={evalForm.role}
                    onChange={(e) =>
                      setEvalForm((f) => ({ ...f, role: e.target.value as PlayerRole }))
                    }
                    className="w-full px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded text-white"
                  >
                    <option value={PlayerRole.OUTSIDE_HITTER}>Outside Hitter (OH)</option>
                    <option value={PlayerRole.SETTER}>Setter (S)</option>
                    <option value={PlayerRole.OPPOSITE}>Opposite (OPP)</option>
                    <option value={PlayerRole.MIDDLE_BLOCKER}>Middle Blocker (MB)</option>
                    <option value={PlayerRole.LIBERO}>Libero (L)</option>
                    <option value={PlayerRole.DEFENSIVE_SPECIALIST}>Def. Specialist (DS)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Target Standard</label>
                  <select
                    value={evalForm.targetTier}
                    onChange={(e) =>
                      setEvalForm((f) => ({
                        ...f,
                        targetTier: e.target.value as CompetitionPathwayTier,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded text-white"
                  >
                    <option value="SCHOOL">School Varsity</option>
                    <option value="LOCAL">Local Tournament</option>
                    <option value="REGIONAL">Regional Select</option>
                    <option value="NATIONAL">National Champ</option>
                    <option value="INTERNATIONAL">International Pro</option>
                  </select>
                </div>
              </div>

              {/* Compact Quantitative Trial Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono-tabular">
                {[
                  { key: 'setsEvaluated', label: 'Sets Played', min: 1, max: 50 },
                  { key: 'serveAttempts', label: 'Serve Attempts', min: 1, max: 200 },
                  { key: 'servesInTargetZone', label: 'Serves In-Zone', min: 0, max: 200 },
                  { key: 'serviceAces', label: 'Service Aces', min: 0, max: 80 },
                  { key: 'serviceErrors', label: 'Service Errors', min: 0, max: 80 },
                  { key: 'pass3Perfect', label: '3-Pt Passes', min: 0, max: 150 },
                  { key: 'pass2Good', label: '2-Pt Passes', min: 0, max: 150 },
                  { key: 'pass1Playable', label: '1-Pt Passes', min: 0, max: 150 },
                  { key: 'pass0Error', label: '0-Pt Pass Err', min: 0, max: 150 },
                  { key: 'setAttempts', label: 'Set Attempts', min: 1, max: 300 },
                  { key: 'accurateTempoSets', label: 'In-Tempo Sets', min: 0, max: 300 },
                  { key: 'attackAttempts', label: 'Attack Swings', min: 1, max: 200 },
                  { key: 'attackKills', label: 'Attack Kills', min: 0, max: 200 },
                  { key: 'attackErrors', label: 'Attack Errors', min: 0, max: 200 },
                  { key: 'killBlocks', label: 'Stuff Blocks', min: 0, max: 80 },
                  { key: 'positiveBlockTouches', label: 'Block Touches', min: 0, max: 120 },
                  { key: 'digsCompleted', label: 'Clean Digs', min: 0, max: 150 },
                  { key: 'digOpportunities', label: 'Dig Chances', min: 1, max: 200 },
                  { key: 'footworkTransitionScore', label: 'Movement (0–100)', min: 20, max: 100 },
                  { key: 'communicationGrade', label: 'Comm Grade (1–10)', min: 1, max: 10 },
                  { key: 'coverageDisciplinePct', label: 'Coverage %', min: 20, max: 100 },
                  { key: 'clutchSideoutPct', label: 'Clutch 20+ SO %', min: 20, max: 100 },
                ].map((fld) => (
                  <div key={fld.key} className="bg-[#08101E] border border-white/10 rounded p-2">
                    <label className="block text-[10px] font-sans text-slate-400 truncate">
                      {fld.label}
                    </label>
                    <input
                      type="number"
                      min={fld.min}
                      max={fld.max}
                      value={evalForm[fld.key as keyof PlayerEvaluationInput] as number}
                      onChange={(e) =>
                        setEvalForm((f) => ({
                          ...f,
                          [fld.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full mt-0.5 bg-transparent text-white font-semibold text-xs focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {/* Save Checkpoint Controls */}
              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2.5">
                <select
                  value={evalPeriod}
                  onChange={(e) =>
                    setEvalPeriod(e.target.value as 'BASELINE' | 'WEEKLY' | 'MONTHLY')
                  }
                  className="px-2.5 py-2 bg-[#08101E] border border-white/15 rounded text-xs text-white"
                >
                  <option value="BASELINE">Baseline Intake</option>
                  <option value="WEEKLY">Weekly Assessment</option>
                  <option value="MONTHLY">Monthly Report</option>
                </select>
                <input
                  value={evalLabel}
                  onChange={(e) => setEvalLabel(e.target.value)}
                  placeholder="Checkpoint label"
                  className="flex-1 min-w-[160px] px-3 py-2 bg-[#08101E] border border-white/15 rounded text-xs text-white"
                />
                <button
                  onClick={saveAssessmentCheckpoint}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-md transition-colors whitespace-nowrap"
                >
                  Save Assessment &amp; Adapt Programme
                </button>
              </div>
            </div>

            {/* Right Column: Live 10-Domain Radar + Quantitative Output Table */}
            <div className="lg:col-span-5 bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <div className="text-xs text-sky-300">
                    Qualified: {TIER_EVALUATION_BENCHMARKS[liveMetrics.qualifiedTier].label} · Track:{' '}
                    {liveMetrics.recommendedTrainingLevel}
                  </div>
                  <h3 className="text-2xl font-display font-bold text-white font-mono-tabular">
                    {liveMetrics.overallComposite} / 100 All-Round Index
                  </h3>
                </div>
                <div className="text-right font-mono-tabular">
                  <div
                    className={`text-sm font-bold ${
                      liveMetrics.improvementDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {liveMetrics.improvementDelta >= 0
                      ? `+${liveMetrics.improvementDelta}`
                      : liveMetrics.improvementDelta}{' '}
                    pts
                  </div>
                  <div className="text-[10px] text-slate-400">vs Baseline</div>
                </div>
              </div>

              <TenDomainRadarSvg
                scores={liveMetrics.domainScores}
                targetComposite={TIER_EVALUATION_BENCHMARKS[evalForm.targetTier].compositeMin}
              />

              <div className="flex items-center justify-center gap-4 text-[11px] text-slate-300">
                <span>Solid Cyan: Current 10-Skill Profile</span>
                <span>·</span>
                <span>
                  Dashed Gold: {TIER_EVALUATION_BENCHMARKS[evalForm.targetTier].label} Standard
                </span>
              </div>

              {/* 10-Row Tabular Readout */}
              <div className="divide-y divide-white/10 text-xs border-t border-white/10 pt-1">
                {[
                  {
                    lbl: '1. Serving Accuracy',
                    raw: `${liveMetrics.servingAccuracyPct.toFixed(1)}%`,
                    sc: liveMetrics.domainScores.servingAccuracy,
                  },
                  {
                    lbl: '2. Passing Consistency',
                    raw: `${liveMetrics.fivbPassRating.toFixed(2)} / 3.00`,
                    sc: liveMetrics.domainScores.passingConsistency,
                  },
                  {
                    lbl: '3. Setting Accuracy',
                    raw: `${liveMetrics.settingAccuracyPct.toFixed(1)}%`,
                    sc: liveMetrics.domainScores.settingAccuracy,
                  },
                  {
                    lbl: '4. Attacking Effectiveness',
                    raw: `${formatHittingEff(liveMetrics.hittingEfficiency)} Eff`,
                    sc: liveMetrics.domainScores.attackingEffectiveness,
                  },
                  {
                    lbl: '5. Blocking Effectiveness',
                    raw: `${liveMetrics.effectiveBlocksPerSet.toFixed(2)} / set`,
                    sc: liveMetrics.domainScores.blockingPerformance,
                  },
                  {
                    lbl: '6. Defensive Performance',
                    raw: `${liveMetrics.digsPerSet.toFixed(2)} digs/set`,
                    sc: liveMetrics.domainScores.defensivePerformance,
                  },
                  {
                    lbl: '7. Movement & Positioning',
                    raw: `${evalForm.footworkTransitionScore}/100`,
                    sc: liveMetrics.domainScores.movementAndPositioning,
                  },
                  {
                    lbl: '8. Communication',
                    raw: `${evalForm.communicationGrade}/10`,
                    sc: liveMetrics.domainScores.communication,
                  },
                  {
                    lbl: '9. Team Contribution',
                    raw: `${evalForm.clutchSideoutPct}% Clutch`,
                    sc: liveMetrics.domainScores.teamContribution,
                  },
                  {
                    lbl: '10. Overall Development',
                    raw: `${liveMetrics.overallComposite} Index`,
                    sc: liveMetrics.domainScores.overallDevelopment,
                  },
                ].map((r) => (
                  <div key={r.lbl} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-slate-300">{r.lbl}</span>
                    <div className="flex items-center gap-3 font-mono-tabular">
                      <span className="text-slate-400">{r.raw}</span>
                      <span
                        className={`w-8 text-right font-semibold ${
                          r.sc >= 80
                            ? 'text-emerald-400'
                            : r.sc >= 62
                            ? 'text-sky-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {r.sc}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ================================================================
              SECTION 10: CONTINUOUS IMPROVEMENT SYSTEM (6-STEP ADAPTIVE LOOP)
             ================================================================ */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-amber-300 font-semibold">
                  Closed-Loop Adaptive Coaching Engine
                </div>
                <h3 className="text-2xl font-display font-bold text-white">
                  Personalised Continuous Improvement Prescription
                </h3>
              </div>
              <div className="text-xs text-slate-300 font-mono-tabular">
                {liveMetrics.adaptivePlan.progressVerdict}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* 1 & 2: Strongest Anchors vs Priority Weaknesses */}
              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-3">
                <div className="text-xs font-semibold text-emerald-400">
                  1. Strongest Verified Skills
                </div>
                {liveMetrics.adaptivePlan.strongestSkills.map((s) => (
                  <div key={s.label} className="text-xs space-y-0.5">
                    <div className="flex justify-between font-semibold text-white">
                      <span>{s.label}</span>
                      <span className="font-mono-tabular text-emerald-300">{s.score}/100</span>
                    </div>
                    <div className="text-slate-400">{s.summary}</div>
                  </div>
                ))}

                <div className="pt-2 border-t border-white/10 text-xs font-semibold text-amber-300">
                  2. Priority Weaknesses to Elevate
                </div>
                {liveMetrics.adaptivePlan.weakestSkills.map((w) => (
                  <div key={w.label} className="text-xs space-y-1">
                    <div className="flex items-center justify-between font-semibold text-white">
                      <span>{w.label}</span>
                      <span className="font-mono-tabular text-amber-300">{w.score}/100</span>
                    </div>
                    <div className="text-slate-400">{w.summary}</div>
                    <button
                      onClick={() => onLaunch3DDrill(w.drillId)}
                      className="mt-1 px-2.5 py-1 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 rounded text-[11px] font-semibold text-sky-200 inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3 h-3" />
                      <span>Train on 3D Court</span>
                    </button>
                  </div>
                ))}
              </div>

              {/* 3 & 4: Biomechanical Fixes + Dynamically Adjusted 100-Min Session Allocation */}
              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-3">
                <div className="text-xs font-semibold text-sky-300">
                  3. Specific Corrective Prescriptions
                </div>
                <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside">
                  {liveMetrics.adaptivePlan.specificImprovements.map((imp, idx) => (
                    <li key={idx}>{imp}</li>
                  ))}
                </ol>

                <div className="pt-2 border-t border-white/10 text-xs font-semibold text-sky-300">
                  4. Adaptive 100-Minute Practice Reallocation
                </div>
                <div className="space-y-2">
                  {liveMetrics.adaptivePlan.adjustedSessionAllocation.map((slot) => (
                    <div key={slot.focusArea} className="text-xs">
                      <div className="flex justify-between gap-2 text-slate-200">
                        <span className="truncate">{slot.focusArea}</span>
                        <span className="font-mono-tabular font-semibold text-amber-300 shrink-0">
                          {slot.minutesPerSession}m
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">{slot.deltaLabel}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5 & 6: Next Measurable Targets + Multi-Checkpoint Trend Graph */}
              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-3">
                <div className="text-xs font-semibold text-amber-300">
                  5. Next Measurable Numerical Targets
                </div>
                <div className="divide-y divide-white/10 text-xs">
                  {liveMetrics.adaptivePlan.nextMeasurableTargets.map((t) => (
                    <div key={t.metric} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="text-slate-300">{t.metric}</span>
                      <span className="font-mono-tabular text-white">
                        {t.currentVal} &rarr;{' '}
                        <strong className="text-emerald-300">{t.nextTargetVal}</strong>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-white">
                      6. Historical Development Graph ({history.length} Checkpoints)
                    </span>
                    <span className="text-[10px] text-slate-400">Cyan: Overall · Green: Pass · Gold: Atk</span>
                  </div>
                  <EvaluationHistoryChartSvg history={history} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 2: COMPLETE TECHNICAL SKILL DEVELOPMENT (7 SKILLS + 5 SERVES)
         ==================================================================== */}
      {activeChapter === 'technical' && (
        <div className="space-y-6">
          {/* 7-Skill Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {TECHNICAL_SKILLS_PROGRAMME.map((mod) => {
              const done = handbook.completedModuleIds.includes(mod.id);
              return (
                <button
                  key={mod.id}
                  onClick={() => setSelectedSkillId(mod.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap ${
                    selectedSkillId === mod.id
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-[#0D182C] text-slate-200 border-white/10 hover:border-sky-400/40'
                  }`}
                >
                  {done ? '✓ ' : ''}
                  {mod.title.split(':')[0]}
                </button>
              );
            })}
          </div>

          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="space-y-1 max-w-3xl">
                <div className="text-xs text-amber-300 font-medium">
                  {selectedLevel} Target: {activeTechModule.tierBenchmarks[selectedLevel]}
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-white">
                  {activeTechModule.title}
                </h2>
                <p className="text-xs text-slate-300">{activeTechModule.subtitle}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => toggleCompletedModule(activeTechModule.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap ${
                    handbook.completedModuleIds.includes(activeTechModule.id)
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                      : 'bg-[#08101E] text-slate-200 border-white/15 hover:text-white'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {handbook.completedModuleIds.includes(activeTechModule.id)
                      ? 'Skill Mastered'
                      : 'Mark Studied'}
                  </span>
                </button>
                <button
                  onClick={() => onLaunch3DDrill(activeTechModule.linked3DDrillId)}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-md flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Practice on 3D Court</span>
                </button>
              </div>
            </div>

            {/* Step-by-Step Biomechanical Phases */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeTechModule.biomechanicalPhases.map((bp) => (
                <div
                  key={bp.phase}
                  className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-1.5"
                >
                  <div className="text-xs font-semibold text-sky-300">{bp.phase}</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{bp.mechanics}</p>
                </div>
              ))}
            </div>

            {/* Special 5-Serve Subtype Explorer & Aerodynamic Trajectory SVG */}
            {activeTechModule.serveSubtypes && (
              <div className="bg-[#08101E] border border-sky-400/20 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-display font-bold text-white">
                    5-Serve Aerodynamic &amp; Biomechanical Progression
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeTechModule.serveSubtypes.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => setSelectedServeId(st.id)}
                        className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                          selectedServeId === st.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-[#0D182C] text-slate-300 hover:text-white'
                        }`}
                      >
                        {st.name.replace(/^\d+\.\s*/, '')}
                      </button>
                    ))}
                  </div>
                </div>

                <SkillTrajectoryDiagramSvg />

                {(() => {
                  const sv =
                    activeTechModule.serveSubtypes.find((s) => s.id === selectedServeId) ??
                    activeTechModule.serveSubtypes[0];
                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1 text-xs">
                      <div className="lg:col-span-5 space-y-1.5">
                        <div className="text-base font-display font-bold text-white">{sv.name}</div>
                        <div className="text-slate-400 font-mono-tabular">
                          Velocity: {sv.targetSpeedKmh} · Toss: {sv.tossHeightM}
                        </div>
                        <div className="text-sky-300">Spin Physics: {sv.spinProfile}</div>
                        <div className="pt-1 text-amber-300 font-medium">
                          External Cue: &ldquo;{sv.keyCue}&rdquo;
                        </div>
                      </div>
                      <div className="lg:col-span-7 space-y-1.5">
                        <div className="font-semibold text-slate-200">Step-by-Step Execution:</div>
                        <ol className="list-decimal list-inside space-y-1 text-slate-300">
                          {sv.biomechanicalSequence.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Beginner -> Intermediate -> Advanced Drills */}
            <div className="space-y-3">
              <h3 className="text-lg font-display font-bold text-white">
                Progressive Court Drills (Beginner &rarr; Advanced)
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {activeTechModule.drills.map((dr) => {
                  const isHighlighted = dr.level === selectedLevel;
                  return (
                    <div
                      key={dr.id}
                      className={`p-4 rounded-lg border flex flex-col justify-between space-y-3 ${
                        isHighlighted
                          ? 'bg-[#102240] border-amber-400/50'
                          : 'bg-[#08101E] border-white/10'
                      }`}
                    >
                      <div className="space-y-2 text-xs">
                        <div className="text-[11px] text-sky-300 font-mono-tabular">
                          {dr.level} · {dr.playersRequired} · {dr.workRestPrescription}
                        </div>
                        <div className="text-base font-display font-bold text-white leading-snug">
                          {dr.name}
                        </div>
                        <p className="text-slate-300 leading-relaxed">{dr.setupAndExecution}</p>
                        <div className="text-amber-300">Cue: &ldquo;{dr.coachingCue}&rdquo;</div>
                        <div className="text-emerald-300 font-mono-tabular">
                          Target: {dr.measurableTarget}
                        </div>
                      </div>
                      <button
                        onClick={() => onLaunch3DDrill(dr.linked3DDrillId)}
                        className="w-full py-2 bg-[#0D182C] hover:bg-sky-500 hover:text-slate-950 border border-sky-400/35 rounded text-xs font-semibold text-sky-200 transition-colors"
                      >
                        Launch 3D Court Drill
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Common Mistakes & Performance Assessment Method */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-white/10">
              <div className="lg:col-span-8 space-y-2.5">
                <h4 className="text-base font-display font-bold text-white">
                  Common Mistakes &amp; Biomechanical Corrections
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeTechModule.commonMistakes.map((cm) => (
                    <div
                      key={cm.mistake}
                      className="p-3.5 bg-[#08101E] border border-white/10 rounded-lg text-xs space-y-1.5"
                    >
                      <div className="font-semibold text-rose-300">Fault: {cm.mistake}</div>
                      <div className="text-slate-400">Root Cause: {cm.biomechanicalCause}</div>
                      <div className="text-emerald-300">Correction: {cm.correctionMethod}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2 text-xs">
                <div className="text-sm font-display font-bold text-amber-300">
                  Standardized Assessment Method
                </div>
                <p className="text-slate-300 leading-relaxed">{activeTechModule.assessmentMethod}</p>
                <div className="pt-2 border-t border-white/10 space-y-1 font-mono-tabular">
                  <div className="text-slate-400">Beg: {activeTechModule.tierBenchmarks.BEGINNER}</div>
                  <div className="text-sky-300">
                    Int: {activeTechModule.tierBenchmarks.INTERMEDIATE}
                  </div>
                  <div className="text-emerald-300">
                    Adv: {activeTechModule.tierBenchmarks.ADVANCED}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 3: ELITE PHYSICAL DEVELOPMENT & NUTRITION (ALL 9 SYSTEMS)
         ==================================================================== */}
      {activeChapter === 'physical' && (
        <div className="space-y-6">
          {/* Interactive Workload / ACWR Injury-Prevention Calculator */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 flex flex-wrap items-center justify-between gap-5">
            <div className="space-y-1 max-w-xl">
              <div className="text-xs text-sky-300 font-medium">
                Sports-Science Jump &amp; Session-RPE Load Monitor (Duration min × RPE 1–10)
              </div>
              <h2 className="text-xl font-display font-bold text-white">
                Acute : Chronic Workload Ratio (ACWR) Tendon Safety Check
              </h2>
              <div className={`text-xs font-semibold font-mono-tabular ${acwrZone.color}`}>
                Ratio: {acwrRatio.toFixed(2)} · {acwrZone.label}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular">
              <div>
                <label className="block text-slate-400 mb-1">
                  This Week Load ({acuteLoadAu} AU)
                </label>
                <input
                  type="range"
                  min={800}
                  max={3600}
                  step={50}
                  value={acuteLoadAu}
                  onChange={(e) => setAcuteLoadAu(Number(e.target.value))}
                  className="w-40 accent-sky-400"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  4-Wk Rolling Avg ({chronicLoadAu} AU)
                </label>
                <input
                  type="range"
                  min={800}
                  max={3200}
                  step={50}
                  value={chronicLoadAu}
                  onChange={(e) => setChronicLoadAu(Number(e.target.value))}
                  className="w-40 accent-amber-400"
                />
              </div>
            </div>
          </div>

          {/* All 9 Physical & Nutrition Conditioning Blocks */}
          <div className="grid grid-cols-1 gap-5">
            {PHYSICAL_DEVELOPMENT_PROGRAMME.map((blk) => (
              <div
                key={blk.id}
                className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h3 className="text-xl font-display font-bold text-white">{blk.title}</h3>
                    <p className="text-xs text-slate-300 mt-0.5">{blk.physiologicalFocus}</p>
                  </div>
                  <div className="text-xs text-amber-300 font-mono-tabular">
                    {selectedLevel} Cadence: {blk.weeklyFrequency[selectedLevel]}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-400 border-b border-white/10 text-left">
                        <th className="py-2 pr-3">Exercise / Protocol</th>
                        <th className="py-2 pr-3">{selectedLevel} Prescription</th>
                        <th className="py-2 pr-3">Recovery</th>
                        <th className="py-2">Biomechanical &amp; Physiological Guidance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {blk.exercises.map((ex) => (
                        <tr key={ex.name}>
                          <td className="py-2.5 pr-3 font-semibold text-white">{ex.name}</td>
                          <td className="py-2.5 pr-3 font-mono-tabular text-sky-300">
                            {ex.prescriptionByTier[selectedLevel]}
                          </td>
                          <td className="py-2.5 pr-3 font-mono-tabular text-amber-300 whitespace-nowrap">
                            {ex.restInterval}
                          </td>
                          <td className="py-2.5 text-slate-300">{ex.biomechanicalNote}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="text-xs text-emerald-300 pt-1">
                  Progression &amp; Safety Gate: {blk.safetyAndProgressionGate}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 4: ALL-ROUND PLAYER MASTERY (ALL 6 POSITIONS + 4-2 / 6-2 / 5-1)
         ==================================================================== */}
      {activeChapter === 'positions' && (
        <div className="space-y-6">
          {/* Position Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {POSITION_SPECIFIC_PROGRAMMES.map((pos) => (
              <button
                key={pos.id}
                onClick={() => setSelectedPositionId(pos.id)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap ${
                  selectedPositionId === pos.id
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-[#0D182C] text-slate-200 border-white/10 hover:border-sky-400/40'
                }`}
              >
                {pos.title.split('—')[0].trim()}
              </button>
            ))}
          </div>

          {/* Active Position Deep-Dive */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="space-y-1 max-w-3xl">
                <div className="text-xs text-sky-300">Universal All-Round Position Mastery</div>
                <h2 className="text-3xl font-display font-bold text-white">
                  {activePositionSpec.title}
                </h2>
                <p className="text-xs text-slate-300">{activePositionSpec.archetypeTagline}</p>
              </div>
              <button
                onClick={() => onLaunch3DDrill(activePositionSpec.linked3DDrillId)}
                className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs rounded-md flex items-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Train Position on 3D Court</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2">
                <div className="text-sm font-display font-bold text-white">
                  Core Court Responsibilities
                </div>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {activePositionSpec.coreResponsibilities.map((r, idx) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2">
                <div className="text-sm font-display font-bold text-sky-300">
                  Essential Technical &amp; Tactical Skills
                </div>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {activePositionSpec.essentialSkills.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2">
                <div className="text-sm font-display font-bold text-amber-300">
                  Advanced International Techniques
                </div>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {activePositionSpec.advancedTechniques.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
              <div className="lg:col-span-6 bg-[#102240] border border-sky-400/30 rounded-lg p-4 space-y-1.5">
                <div className="font-semibold text-sky-300">
                  All-Round Position-Switch Key Adjustment
                </div>
                <p className="text-slate-200 leading-relaxed">
                  {activePositionSpec.allRoundTransitionTip}
                </p>
              </div>
              <div className="lg:col-span-6 bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-1">
                <div className="font-semibold text-amber-300">
                  Position Signature Drill: {activePositionSpec.specializedDrillPrescription.name}
                </div>
                <div className="font-mono-tabular text-slate-400">
                  {activePositionSpec.specializedDrillPrescription.prescription}
                </div>
                <p className="text-slate-300">
                  {activePositionSpec.specializedDrillPrescription.execution}
                </p>
                <div className="text-emerald-300 font-mono-tabular">
                  Target: {activePositionSpec.specializedDrillPrescription.targetBenchmark}
                </div>
              </div>
            </div>
          </div>

          {/* 4-2, 6-2, and 5-1 Team Formation Systems for All-Round Players */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-6 space-y-4">
            <h3 className="text-xl font-display font-bold text-white">
              How an All-Round Player Contributes Across Team Formations (4-2 · 6-2 · 5-1)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {ALL_ROUND_FORMATION_SYSTEMS.map((sys) => (
                <div
                  key={sys.systemCode}
                  className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2"
                >
                  <div className="text-amber-300 font-mono-tabular font-semibold">
                    {sys.systemCode} · {sys.idealLevel}
                  </div>
                  <div className="text-base font-display font-bold text-white">{sys.name}</div>
                  <p className="text-slate-300">{sys.setterConfiguration}</p>
                  <p className="text-sky-300 font-medium">{sys.allRoundPlayerRole}</p>
                  <p className="text-slate-400">{sys.tacticalProsAndCons}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 5: PROFESSIONAL VOLLEYBALL TACTICS & INTERACTIVE COURT DIAGRAM
         ==================================================================== */}
      {activeChapter === 'tactics' && (
        <div className="space-y-6">
          {/* Two-Zone Interactive Court Sandbox */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start bg-[#0D182C] border border-sky-400/20 rounded-xl p-6">
            {/* Left 6 Cols: Interactive SVG Court Stage */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-display font-bold text-white">
                  Interactive 9m × 9m Half-Court Tactical Diagram (Click Any Player)
                </div>
                <span className="text-[11px] text-slate-400 font-mono-tabular">
                  Gold: Setter · Green: Libero
                </span>
              </div>

              <InteractiveTacticalCourtSvg
                nodes={currentCourtNodes}
                selectedTokenId={activeCourtToken?.id ?? null}
                onSelectToken={(id) => setSelectedTokenId(id)}
                showBlockShadow={Boolean(activeDefenseSpec)}
              />
            </div>

            {/* Right 6 Cols: Controls, Rotation R1–R6 Selector & Selected Player Assignment */}
            <div className="lg:col-span-6 space-y-4">
              <div className="space-y-2">
                <div className="text-xs text-slate-400">Select Tactical Mode</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['SERVE_RECEIVE', '5-1 Serve-Receive'],
                      ['ROTATIONAL_BASE', 'Base Defense'],
                      ['DEFENSE_PERIMETER', 'Perimeter (6-Back)'],
                      ['DEFENSE_ROTATIONAL', 'Rotational Defense'],
                      ['DEFENSE_MIDDLE_UP', 'Middle-Up (6-Up)'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      onClick={() => setTacticalMode(m)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap ${
                        tacticalMode === m
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-[#08101E] text-slate-300 hover:text-white border border-white/10'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rotation 1..6 Selector when in Rotational / Serve-Receive mode */}
              {!activeDefenseSpec ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5">
                    {([1, 2, 3, 4, 5, 6] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => setRotationNum(r)}
                        className={`flex-1 py-2 rounded font-mono-tabular text-xs font-bold ${
                          rotationNum === r
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-[#08101E] text-slate-300 hover:text-white border border-white/10'
                        }`}
                      >
                        R{r}
                      </button>
                    ))}
                  </div>

                  <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2 text-xs">
                    <div className="text-base font-display font-bold text-white">
                      {activeRotationSpec.title} ·{' '}
                      <span className="text-amber-300 font-mono-tabular">
                        {activeRotationSpec.frontRowAttackers} Front Hitters
                      </span>
                    </div>
                    <div className="text-slate-300">
                      <strong className="text-sky-300">Legal Overlap Check:</strong>{' '}
                      {activeRotationSpec.overlapRuleSummary}
                    </div>
                    <div className="text-slate-300">
                      <strong className="text-emerald-300">Side-Out Gameplan:</strong>{' '}
                      {activeRotationSpec.sideoutStrategy}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2 text-xs">
                  <div className="text-base font-display font-bold text-white">
                    {activeDefenseSpec.name}
                  </div>
                  <div className="text-emerald-300">
                    <strong>Best Against:</strong> {activeDefenseSpec.bestAgainst}
                  </div>
                  <div className="text-rose-300">
                    <strong>Primary Vulnerability:</strong> {activeDefenseSpec.vulnerability}
                  </div>
                  <div className="text-amber-300">
                    <strong>Front-Row Block Call:</strong> {activeDefenseSpec.blockCall}
                  </div>
                </div>
              )}

              {/* Selected Token Live Assignment Inspector */}
              {activeCourtToken && (
                <div className="bg-[#102240] border border-sky-400/35 rounded-lg p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between font-mono-tabular">
                    <span className="font-bold text-white">
                      Selected: {activeCourtToken.name} (Zone {activeCourtToken.courtZone})
                    </span>
                    <span className="text-sky-300">
                      X={activeCourtToken.xFromNet.toFixed(1)}m · Z=
                      {activeCourtToken.zLateral >= 0
                        ? `+${activeCourtToken.zLateral.toFixed(1)}`
                        : activeCourtToken.zLateral.toFixed(1)}
                      m
                    </span>
                  </div>
                  <p className="text-slate-200">{activeCourtToken.assignmentNote}</p>
                </div>
              )}

              {/* Serve-Receive Formation Comparison */}
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-slate-300">
                  Serve-Receive Systems (W-5 vs 3-Passer vs 2-Passer)
                </div>
                {SERVE_RECEIVE_SYSTEMS.map((sr) => (
                  <div
                    key={sr.id}
                    className="p-2.5 bg-[#08101E] border border-white/10 rounded text-xs space-y-0.5"
                  >
                    <div className="font-semibold text-white">
                      {sr.name} · <span className="text-sky-300">{sr.bestUsedAt}</span>
                    </div>
                    <div className="text-slate-400">{sr.seamAndTacticalRules}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Attacking Combinations & Opponent Reading Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3">
              <h3 className="text-xl font-display font-bold text-white">
                Multi-Tempo Attacking Combinations
              </h3>
              <div className="divide-y divide-white/10 text-xs">
                {ADVANCED_ATTACKING_PLAYS.map((pl) => (
                  <div key={pl.code} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between font-mono-tabular">
                      <span className="font-bold text-amber-300">
                        {pl.code} · {pl.name}
                      </span>
                      <span className="text-sky-300">
                        {pl.tempoClass} ({pl.setFlightTimeSec})
                      </span>
                    </div>
                    <div className="text-slate-300">Timing: {pl.hitterTakeoffRule}</div>
                    <div className="text-slate-400">Tactical Effect: {pl.tacticalPurpose}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3">
              <h3 className="text-xl font-display font-bold text-white">
                Opponent Visual Reading &amp; Anticipation Matrix
              </h3>
              <div className="divide-y divide-white/10 text-xs">
                {OPPONENT_READING_MATRIX.map((cue) => (
                  <div key={cue.phase} className="py-2.5 space-y-1">
                    <div className="font-semibold text-sky-300">
                      {cue.phase} · Watch: {cue.visualFocus}
                    </div>
                    <div className="text-slate-300">Visual Tell: {cue.tellDetected}</div>
                    <div className="text-emerald-300">Action: {cue.immediateTacticalAction}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Realistic Match Situations & Tactical Exercises */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
            <h3 className="text-xl font-display font-bold text-white">
              Realistic Match Situations, Decision-Making &amp; Transition Exercises
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {REALISTIC_TACTICAL_SITUATIONS.map((sit) => (
                <div
                  key={sit.id}
                  className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2"
                >
                  <div className="font-semibold text-white">{sit.scenario}</div>
                  <div className="text-rose-300">Avoid: {sit.wrongAmateurChoice}</div>
                  <div className="text-emerald-300">Pro Solution: {sit.proTacticalDecision}</div>
                  <div className="text-amber-300 pt-1 border-t border-white/10">
                    Tactical Drill: {sit.onCourtExercise}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 6: COMPLETE TRAINING TIMETABLES (DAILY, WEEKLY, MONTHLY, 3M, 6M, 12M)
         ==================================================================== */}
      {activeChapter === 'timetables' && (
        <div className="space-y-6">
          {/* Daily Training Schedule */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-display font-bold text-white">
                Daily Practice Timetable (90-Min School/Club vs 120-Min Pro Session)
              </h2>
              <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded border border-white/10 text-xs">
                {(['INDIVIDUAL', 'TEAM'] as const).map((foc) => (
                  <button
                    key={foc}
                    onClick={() =>
                      onUpdateHandbook((prev) => ({ ...prev, activeSessionFocus: foc }))
                    }
                    className={`px-2.5 py-1 rounded font-semibold ${
                      handbook.activeSessionFocus === foc
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {foc === 'INDIVIDUAL' ? '90m Club / Solo' : '120m National / Team'}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-left">
                    <th className="py-2 pr-3">Minute Block</th>
                    <th className="py-2 pr-3">Session Phase</th>
                    <th className="py-2 pr-3">Target RPE</th>
                    <th className="py-2">Execution Plan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {DAILY_TRAINING_SCHEDULE.map((row) => (
                    <tr key={row.minuteWindow}>
                      <td className="py-2.5 pr-3 font-mono-tabular text-amber-300 whitespace-nowrap">
                        {row.minuteWindow}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-white">{row.phaseTitle}</td>
                      <td className="py-2.5 pr-3 font-mono-tabular text-sky-300 whitespace-nowrap">
                        {row.targetRpe}
                      </td>
                      <td className="py-2.5 text-slate-300">
                        {handbook.activeSessionFocus === 'INDIVIDUAL'
                          ? row.session90MinSchoolClub
                          : row.session120MinProNational}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 7-Day Weekly Microcycle with Persistent Completion Checkoffs */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-display font-bold text-white">
                7-Day Weekly Training Programme ({selectedLevel} Track — Click Day to Log)
              </h3>
              <button
                onClick={() => onUpdateHandbook((prev) => ({ ...prev, weeklyCheckoffIds: [] }))}
                className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Week</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {WEEKLY_MICROCYCLE_PLAN.map((d) => {
                const checked = handbook.weeklyCheckoffIds.includes(d.id);
                const planText =
                  selectedLevel === 'BEGINNER'
                    ? d.beginnerPlan
                    : selectedLevel === 'INTERMEDIATE'
                    ? d.intermediatePlan
                    : d.advancedPlan;
                return (
                  <button
                    key={d.id}
                    onClick={() => toggleWeeklyCheckoff(d.id)}
                    className={`p-3.5 rounded-lg border text-left space-y-1.5 transition-colors ${
                      checked
                        ? 'bg-emerald-950/40 border-emerald-400/50'
                        : 'bg-[#08101E] border-white/10 hover:border-sky-400/40'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-white">{d.day}</span>
                      <span className="text-[11px] font-mono-tabular text-emerald-300">
                        {checked ? '✓ Logged' : 'Pending'}
                      </span>
                    </div>
                    <div className="text-sky-300 font-medium">{d.focusTheme}</div>
                    <p className="text-slate-300 leading-relaxed">{planText}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4-Week Monthly Development Plan */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3">
            <h3 className="text-xl font-display font-bold text-white">
              4-Week Monthly Periodized Mesocycle
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              {MONTHLY_IMPROVEMENT_MESOCYCLE.map((wk) => (
                <div
                  key={wk.weekNumber}
                  className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2"
                >
                  <div className="text-amber-300 font-mono-tabular">
                    Vol {wk.volumePct}% · Int {wk.intensityPct}%
                  </div>
                  <div className="text-sm font-display font-bold text-white">{wk.phaseName}</div>
                  <p className="text-slate-300">Tech: {wk.technicalObjective}</p>
                  <p className="text-slate-400">Phys: {wk.physicalObjective}</p>
                  <div className="text-emerald-300 pt-1 border-t border-white/10">
                    Gate: {wk.milestoneDeliverable}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3-Month, 6-Month & 12-Month Elite Long-Term Roadmaps */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-display font-bold text-white">
                  3-Month, 6-Month &amp; 12-Month Long-Term Elite Roadmaps
                </h3>
                <p className="text-xs text-slate-400">{activeHorizonSpec.subtitle}</p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-md border border-white/10">
                {(
                  [
                    ['3_MONTH', '3-Month Plan'],
                    ['6_MONTH', '6-Month Roadmap'],
                    ['12_MONTH', '12-Month Elite'],
                  ] as const
                ).map(([hId, lbl]) => (
                  <button
                    key={hId}
                    onClick={() => setSelectedHorizon(hId)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap ${
                      selectedHorizon === hId
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {activeHorizonSpec.phases.map((ph) => (
                <div
                  key={ph.window}
                  className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2"
                >
                  <div className="text-sky-300 font-mono-tabular font-semibold">{ph.window}</div>
                  <div className="text-base font-display font-bold text-white">{ph.focusTitle}</div>
                  <div className="text-slate-300">
                    <strong className="text-slate-100">Technical:</strong> {ph.technicalMilestones}
                  </div>
                  <div className="text-slate-300">
                    <strong className="text-slate-100">Physical:</strong> {ph.physicalMilestones}
                  </div>
                  <div className="text-slate-300">
                    <strong className="text-slate-100">All-Round &amp; Tactics:</strong>{' '}
                    {ph.tacticalAndAllRoundGoal}
                  </div>
                  <div className="text-emerald-300 font-mono-tabular pt-1 border-t border-white/10">
                    Promotion Gate: {ph.measurablePromotionGate}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 6 Standardized Practical On-Court Assessments */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
            <h3 className="text-xl font-display font-bold text-white">
              6 Practical On-Court Assessment Tests ({selectedLevel} Pass Rubric)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {PRACTICAL_ASSESSMENT_EXERCISES.map((ex) => {
                const passed = handbook.completedAssessmentIds.includes(ex.id);
                return (
                  <div
                    key={ex.id}
                    className={`p-4 rounded-lg border flex flex-col justify-between space-y-3 ${
                      passed
                        ? 'bg-emerald-950/30 border-emerald-400/45'
                        : 'bg-[#08101E] border-white/10'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="text-sky-300 font-medium">{ex.skillTested}</div>
                      <div className="text-base font-display font-bold text-white">{ex.title}</div>
                      <p className="text-slate-300">{ex.protocol}</p>
                      <div className="text-amber-300 font-mono-tabular">
                        {selectedLevel} Pass: {ex.passRubricByTier[selectedLevel]}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleCompletedAssessment(ex.id)}
                        className={`flex-1 py-1.5 rounded font-semibold border ${
                          passed
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-[#0D182C] text-slate-200 border-white/15 hover:text-white'
                        }`}
                      >
                        {passed ? 'Passed ✓' : 'Mark Passed'}
                      </button>
                      <button
                        onClick={() => onLaunch3DDrill(ex.linked3DDrillId)}
                        className="px-3 py-1.5 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 rounded font-semibold text-sky-200"
                      >
                        3D Test
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 7: COMPETITION PREPARATION (SCHOOL, LOCAL, REGIONAL, NATIONAL, INTL)
         ==================================================================== */}
      {activeChapter === 'competition' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {COMPETITION_PATHWAY_GUIDE.map((cg) => (
              <button
                key={cg.tier}
                onClick={() => setSelectedCompTier(cg.tier)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold border whitespace-nowrap ${
                  selectedCompTier === cg.tier
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-[#0D182C] text-slate-200 border-white/10 hover:border-sky-400/40'
                }`}
              >
                {cg.title}
              </button>
            ))}
          </div>

          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-6 space-y-5">
            <div className="border-b border-white/10 pb-4">
              <div className="text-xs text-sky-300 font-mono-tabular">
                {activeCompSpec.typicalFormat}
              </div>
              <h2 className="text-3xl font-display font-bold text-white mt-0.5">
                {activeCompSpec.title}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2">
                <div className="text-sm font-display font-bold text-amber-300">
                  Pre-Match Countdown Routine
                </div>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {activeCompSpec.preMatchTimeline.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2">
                <div className="text-sm font-display font-bold text-sky-300">
                  Opponent Scouting &amp; Tactical Focus
                </div>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {activeCompSpec.opponentScoutingFocus.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2">
                <div className="text-sm font-display font-bold text-emerald-300">
                  Post-Match Performance Review KPI
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {activeCompSpec.postMatchEvaluationFocus}
                </p>
              </div>

              <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 space-y-2">
                <div className="text-sm font-display font-bold text-white">
                  Tournament Multi-Match Fueling &amp; Recovery
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {activeCompSpec.tournamentRecoveryProtocol}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 8: MENTAL & LEADERSHIP DEVELOPMENT (ALL 9 MODULES + 4R RESET)
         ==================================================================== */}
      {activeChapter === 'mental' && (
        <div className="space-y-6">
          {/* Interactive 16-Second FIVB Between-Point 4R Reset Simulator */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs text-sky-300">
                  Interactive Between-Point Routine (16-Second FIVB Dead-Ball Window)
                </div>
                <h2 className="text-2xl font-display font-bold text-white">
                  The 4R Championship Reset Protocol
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    [0, '1. Release (0–3s)'],
                    [1, '2. Review (3–6s)'],
                    [2, '3. Reset (6–10s)'],
                    [3, '4. Routine (10–16s)'],
                  ] as const
                ).map(([idx, lbl]) => (
                  <button
                    key={idx}
                    onClick={() => setMentalStepIdx(idx)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold font-mono-tabular whitespace-nowrap ${
                      mentalStepIdx === idx
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#08101E] text-slate-300 hover:text-white border border-white/10'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#08101E] border border-white/10 rounded-lg p-4 text-xs text-slate-200">
              {mentalStepIdx === 0 &&
                'RELEASE (Seconds 0–3): Walk briskly to the 3m center-court huddle, touch all 5 teammates’ hands, and physically exhale any frustration or over-celebration from the previous point.'}
              {mentalStepIdx === 1 &&
                'REVIEW (Seconds 3–6): Exchange ONE objective 4-word tactical adjustment ("Line open on 14" or "Step up for float") — zero blame, zero emotion.'}
              {mentalStepIdx === 2 &&
                'RESET (Seconds 6–10): Return to your rotational zone, take one slow 4-second nasal inhale + exhale while fixing gaze on the antenna or ball seams to lower heart rate.'}
              {mentalStepIdx === 3 &&
                'ROUTINE (Seconds 10–16): Call opponent front-row hitters aloud, lock eyes on the server’s toss hand, and time your split-step 100ms before contact.'}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {MENTAL_DEVELOPMENT_PROGRAMME.map((mp) => (
              <div
                key={mp.id}
                className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-4 flex flex-col justify-between space-y-3 text-xs"
              >
                <div className="space-y-2">
                  <h3 className="text-lg font-display font-bold text-white">{mp.title}</h3>
                  <p className="text-slate-400">{mp.psychologicalPrinciple}</p>
                  <div className="text-slate-200">
                    <strong className="text-sky-300">On-Court Action:</strong> {mp.onCourtProtocol}
                  </div>
                  <div className="text-slate-300">
                    <strong className="text-emerald-300">Daily Habit:</strong>{' '}
                    {mp.dailyPracticeHabit}
                  </div>
                </div>
                <div className="pt-2 border-t border-white/10 text-amber-300 font-semibold">
                  Cue: &ldquo;{mp.clutchCue}&rdquo;
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ====================================================================
          CHAPTER 9: PROFESSIONAL TRAINING RESOURCES, WORKSHEETS & EXPORTS
         ==================================================================== */}
      {activeChapter === 'resources' && (
        <div className="space-y-6">
          {/* Downloadable Worksheets, Player Evaluation Reports & Match Analysis Templates */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-display font-bold text-white">
                Exportable Coaching Reports, Evaluation Forms &amp; Match Analysis Templates
              </h2>
              <p className="text-xs text-slate-400">
                Download formatted Markdown or CSV sheets for court clipboards and monthly athlete
                reviews
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => {
                  triggerFileDownload(
                    `otc_evaluation_report_${latestRecord.input.athleteName
                      .toLowerCase()
                      .replace(/\s+/g, '_')}.md`,
                    formatPlayerDevelopmentReportMarkdown(latestRecord),
                    'text/markdown'
                  );
                  setExportStatusMsg('Downloaded 10-Domain Player Development Report (.md).');
                }}
                className="px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Evaluation Report (.md)</span>
              </button>

              <button
                onClick={() => {
                  triggerFileDownload(
                    `otc_kpi_history_${history.length}_entries.csv`,
                    formatEvaluationHistoryCsv(history),
                    'text/csv'
                  );
                  setExportStatusMsg('Downloaded Multi-Week KPI History Spreadsheet (.csv).');
                }}
                className="px-3.5 py-2 bg-[#08101E] hover:bg-white/10 border border-white/15 text-white font-semibold text-xs rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Progress CSV (.csv)</span>
              </button>

              <button
                onClick={() => {
                  triggerFileDownload(
                    `otc_match_scouting_template.md`,
                    formatMatchAnalysisWorksheetMarkdown(save.playerName),
                    'text/markdown'
                  );
                  setExportStatusMsg('Downloaded Official Match Analysis & Scouting Worksheet (.md).');
                }}
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Match Analysis Sheet (.md)</span>
              </button>
            </div>
          </div>

          {/* Searchable Drill Cards Library */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-display font-bold text-white">
                Searchable Professional Drill Cards ({allDrillsCatalog.length} Drills)
              </h3>
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={drillSearch}
                  onChange={(e) => setDrillSearch(e.target.value)}
                  placeholder="Filter by skill or cue..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[#08101E] border border-white/15 rounded-md text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
              {allDrillsCatalog.map((d) => (
                <div
                  key={d.id}
                  className="bg-[#08101E] border border-white/10 rounded-lg p-3.5 flex flex-col justify-between space-y-2.5"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] text-sky-300 font-mono-tabular">
                      {d.skillCategory} · {d.level}
                    </div>
                    <div className="text-sm font-display font-bold text-white">{d.name}</div>
                    <div className="text-slate-400 font-mono-tabular">{d.workRestPrescription}</div>
                    <div className="text-emerald-300 font-mono-tabular">
                      Target: {d.measurableTarget}
                    </div>
                  </div>
                  <button
                    onClick={() => onLaunch3DDrill(d.linked3DDrillId)}
                    className="w-full py-1.5 bg-[#0D182C] hover:bg-sky-500 hover:text-slate-950 border border-sky-400/30 rounded font-semibold text-sky-200 transition-colors"
                  >
                    Run on 3D Court
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Coaching Worksheet Checklist + External-Focus Cue Dictionary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3 text-xs">
              <h3 className="text-xl font-display font-bold text-white">
                Weekly Training Worksheet Checklist
              </h3>
              <div className="space-y-2">
                {WEEKLY_COACH_ASSESSMENT_CHECKLIST.map((item) => {
                  const done = handbook.weeklyCheckoffIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      onClick={() => toggleWeeklyCheckoff(item.id)}
                      className={`w-full p-2.5 rounded border text-left flex items-start gap-2.5 ${
                        done
                          ? 'bg-emerald-950/35 border-emerald-400/45 text-emerald-200'
                          : 'bg-[#08101E] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      <span className="font-mono-tabular font-bold">
                        {done ? '[✓]' : '[ ]'}
                      </span>
                      <div>
                        <span className="text-sky-300 font-semibold">{item.category}: </span>
                        <span>{item.item}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3 text-xs">
              <h3 className="text-xl font-display font-bold text-white">
                Motor-Learning Coaching Cue Dictionary (External vs Internal Focus)
              </h3>
              <div className="divide-y divide-white/10">
                {COACHING_CUE_DICTIONARY.map((cue) => (
                  <div key={cue.skillContext} className="py-2.5 space-y-1">
                    <div className="font-semibold text-amber-300">{cue.skillContext}</div>
                    <div className="text-rose-300/90">Avoid Over-Technical: {cue.ineffectiveInternalCue}</div>
                    <div className="text-emerald-300 font-medium">
                      Use Pro External Cue: {cue.worldClassExternalCue}
                    </div>
                    <div className="text-slate-400">{cue.motorLearningWhy}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Official Youth-to-FIVB Equipment Specifications */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3">
            <h3 className="text-xl font-display font-bold text-white">
              Official Youth, Club &amp; FIVB Equipment Standards
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-left">
                    <th className="py-2 pr-3">Equipment</th>
                    <th className="py-2 pr-3">Youth / Beginner</th>
                    <th className="py-2 pr-3">Club / Regional</th>
                    <th className="py-2 pr-3">FIVB Senior Pro</th>
                    <th className="py-2">Sports-Science Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {EQUIPMENT_SPECIFICATIONS_TABLE.map((eq) => (
                    <tr key={eq.category}>
                      <td className="py-2.5 pr-3 font-semibold text-white">{eq.category}</td>
                      <td className="py-2.5 pr-3 font-mono-tabular text-slate-300">
                        {eq.youthBeginnerSpec}
                      </td>
                      <td className="py-2.5 pr-3 font-mono-tabular text-sky-300">
                        {eq.clubRegionalSpec}
                      </td>
                      <td className="py-2.5 pr-3 font-mono-tabular text-amber-300">
                        {eq.fivbSeniorProSpec}
                      </td>
                      <td className="py-2.5 text-slate-300">{eq.coachingRationale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
