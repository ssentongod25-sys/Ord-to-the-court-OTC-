import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import {
  computeAttributeUpgradeCost,
  getSkillCategory,
} from '../engine/ProgressionSystem';
import {
  extractTwelveSkills,
  getRoleBenchmarkTwelveSkills,
  recordCareerSkillSnapshot,
} from '../engine/SaveManager';
import { computeOverallRating } from '../engine/TeamsData';
import {
  AthleteSkillSnapshot,
  CareerState,
  DrillId,
  PlayerRole,
  TwelveSkillDatum,
  TwelveSkillKey,
} from '../engine/Types';

interface AthletePerformanceDashboardProps {
  career: CareerState;
  previewRole?: PlayerRole;
  onUpdateCareer: (next: CareerState) => void;
  onLaunchSkillDrill: (drillId: DrillId) => void;
}

const DRILL_SHORT_NAMES: Record<DrillId, string> = {
  serve_targets: 'Serve Targets',
  serve_receive: 'Platform Receive',
  setter_precision: 'Setter Tempo',
  spike_timing: 'Approach Spike',
  net_blocking: 'Net Wall Block',
  free_practice: '6v6 Scrimmage',
};

const RADAR_RINGS = [20, 40, 60, 80, 99] as const;

export const AthletePerformanceDashboard: React.FC<AthletePerformanceDashboardProps> = ({
  career,
  previewRole,
  onUpdateCareer,
  onLaunchSkillDrill,
}) => {
  const activeRole = previewRole ?? career.athlete.role;
  const currentSkills = useMemo(
    () => extractTwelveSkills(career.athlete.attributes),
    [career.athlete.attributes]
  );
  const currentOvr = useMemo(
    () => computeOverallRating(career.athlete.attributes, activeRole),
    [career.athlete.attributes, activeRole]
  );

  // Build ordered timeline points from persisted career.skillHistory + live current state
  const timelineSnapshots = useMemo<AthleteSkillSnapshot[]>(() => {
    const raw = Array.isArray(career.skillHistory) && career.skillHistory.length > 0
      ? career.skillHistory
      : [
          {
            id: 'snap_default_0',
            label: 'S1 W1 · Signing Day',
            season: 1,
            week: 1,
            ovr: currentOvr,
            timestamp: new Date().toISOString(),
            attributes: { ...career.athlete.attributes },
          },
        ];

    const last = raw[raw.length - 1];
    const lastSkills = extractTwelveSkills(last.attributes);
    const hasLiveDiff = currentSkills.some((s, i) => s.value !== lastSkills[i].value);

    if (hasLiveDiff) {
      return [
        ...raw,
        {
          id: 'snap_live_now',
          label: `S${career.seasonNumber} W${career.currentWeek} · Live`,
          season: career.seasonNumber,
          week: career.currentWeek,
          ovr: currentOvr,
          timestamp: new Date().toISOString(),
          attributes: { ...career.athlete.attributes },
        },
      ];
    }
    return raw;
  }, [career.skillHistory, career.athlete.attributes, career.seasonNumber, career.currentWeek, currentOvr, currentSkills]);

  const [baselineIdx, setBaselineIdx] = useState<number>(0);
  const [showBaseline, setShowBaseline] = useState<boolean>(true);
  const [showRoleTarget, setShowRoleTarget] = useState<boolean>(true);
  const [focusedSkillKey, setFocusedSkillKey] = useState<TwelveSkillKey>('spiking');
  const [hoveredSkillKey, setHoveredSkillKey] = useState<TwelveSkillKey | null>(null);

  const safeBaselineIdx = Math.min(baselineIdx, Math.max(0, timelineSnapshots.length - 1));
  const baselineSnapshot = timelineSnapshots[safeBaselineIdx] ?? timelineSnapshots[0];
  const baselineSkills = useMemo(
    () => extractTwelveSkills(baselineSnapshot.attributes),
    [baselineSnapshot]
  );
  const roleBenchmark = useMemo(
    () => getRoleBenchmarkTwelveSkills(activeRole),
    [activeRole]
  );

  const activeInspectKey = hoveredSkillKey ?? focusedSkillKey;
  const focusedSkill: TwelveSkillDatum =
    currentSkills.find((s) => s.key === activeInspectKey) ?? currentSkills[3];
  const focusedBaselineVal =
    baselineSkills.find((s) => s.key === focusedSkill.key)?.value ?? focusedSkill.value;
  const focusedDelta = focusedSkill.value - focusedBaselineVal;
  const focusedTargetVal = roleBenchmark[focusedSkill.key];

  // Upgrade affordability for the focused skill's primary attribute
  const primaryAttrVal = career.athlete.attributes[focusedSkill.primaryAttrKey] ?? 60;
  const upgradeCost = computeAttributeUpgradeCost(primaryAttrVal);
  const canUpgradeFocused = career.volleyPoints >= upgradeCost && primaryAttrVal < 99;

  const handleUpgradeFocusedSkill = () => {
    if (!canUpgradeFocused) return;
    const nextAttributes = {
      ...career.athlete.attributes,
      [focusedSkill.primaryAttrKey]: Math.min(99, primaryAttrVal + 1),
    };
    const updatedDraft: CareerState = {
      ...career,
      created: true,
      volleyPoints: career.volleyPoints - upgradeCost,
      athlete: {
        ...career.athlete,
        role: activeRole,
        attributes: nextAttributes,
      },
    };
    updatedDraft.skillHistory = recordCareerSkillSnapshot(updatedDraft, 'Skill Upgrade');
    onUpdateCareer(updatedDraft);
  };

  // =========================================================================
  // 1. D3 12-SKILL POLYGONAL RADAR GEOMETRY
  // =========================================================================
  const radarWidth = 540;
  const radarHeight = 470;
  const cx = radarWidth / 2;
  const cy = radarHeight / 2 + 4;
  const outerRadius = 166;
  const axisCount = currentSkills.length; // 12
  const angleSlice = (Math.PI * 2) / axisCount;

  const radarGeometry = useMemo(() => {
    const rScale = d3.scaleLinear().domain([0, 99]).range([0, outerRadius]);

    const radialGenerator = d3
      .lineRadial<number>()
      .angle((_, i) => i * angleSlice)
      .radius((v) => rScale(Math.max(0, Math.min(99, v))))
      .curve(d3.curveLinearClosed);

    const ringPaths = RADAR_RINGS.map((ringVal) => ({
      ringVal,
      radius: rScale(ringVal),
      d: radialGenerator(Array.from({ length: axisCount }, () => ringVal)) ?? '',
    }));

    const currentPath = radialGenerator(currentSkills.map((s) => s.value)) ?? '';
    const baselinePath = radialGenerator(baselineSkills.map((s) => s.value)) ?? '';
    const targetPath =
      radialGenerator(currentSkills.map((s) => roleBenchmark[s.key])) ?? '';

    const axes = currentSkills.map((skill, i) => {
      // D3 lineRadial starts at 12 o'clock (angle 0 => x=0, y=-r) and moves clockwise
      const angle = i * angleSlice;
      const sinA = Math.sin(angle);
      const cosA = -Math.cos(angle);

      const outerX = cx + rScale(99) * sinA;
      const outerY = cy + rScale(99) * cosA;

      const curR = rScale(skill.value);
      const curX = cx + curR * sinA;
      const curY = cy + curR * cosA;

      const baseVal = baselineSkills[i]?.value ?? skill.value;
      const baseR = rScale(baseVal);
      const baseX = cx + baseR * sinA;
      const baseY = cy + baseR * cosA;

      const labelDist = outerRadius + 28;
      const labelX = cx + labelDist * sinA;
      const labelY = cy + labelDist * cosA;
      const textAnchor: 'start' | 'middle' | 'end' =
        sinA > 0.22 ? 'start' : sinA < -0.22 ? 'end' : 'middle';

      return {
        skill,
        baseVal,
        delta: skill.value - baseVal,
        targetVal: roleBenchmark[skill.key],
        outerX,
        outerY,
        curX,
        curY,
        baseX,
        baseY,
        labelX,
        labelY,
        textAnchor,
      };
    });

    return {
      rScale,
      ringPaths,
      currentPath,
      baselinePath,
      targetPath,
      axes,
    };
  }, [currentSkills, baselineSkills, roleBenchmark, axisCount, angleSlice, cx, cy]);

  // =========================================================================
  // 2. D3 OVER-TIME TRAJECTORY GEOMETRY
  // =========================================================================
  const lineSvgW = 460;
  const lineSvgH = 215;
  const pad = { top: 18, right: 20, bottom: 32, left: 34 };

  const trajectoryGeometry = useMemo(() => {
    // Ensure at least 2 visual x-positions so a single-snapshot save still renders a clean calibrated baseline -> live span
    const displaySeries =
      timelineSnapshots.length >= 2
        ? timelineSnapshots.map((snap, idx) => {
            const snapSkills = extractTwelveSkills(snap.attributes);
            const skillVal =
              snapSkills.find((s) => s.key === focusedSkill.key)?.value ?? focusedSkill.value;
            return {
              idx,
              realIndex: idx,
              shortTick: idx === 0 ? 'Start' : idx === timelineSnapshots.length - 1 ? 'Now' : `S${snap.season}W${snap.week}`,
              label: snap.label,
              ovr: snap.ovr,
              skillVal,
            };
          })
        : [
            {
              idx: 0,
              realIndex: 0,
              shortTick: 'Start',
              label: timelineSnapshots[0].label,
              ovr: timelineSnapshots[0].ovr,
              skillVal: focusedSkill.value,
            },
            {
              idx: 1,
              realIndex: 0,
              shortTick: 'Live',
              label: 'Current Form',
              ovr: currentOvr,
              skillVal: focusedSkill.value,
            },
          ];

    const allVals = displaySeries.flatMap((d) => [d.ovr, d.skillVal]);
    const minData = d3.min(allVals) ?? 60;
    const yMin = Math.max(35, Math.floor((minData - 6) / 5) * 5);

    const xScale = d3
      .scaleLinear()
      .domain([0, Math.max(1, displaySeries.length - 1)])
      .range([pad.left, lineSvgW - pad.right]);

    const yScale = d3
      .scaleLinear()
      .domain([yMin, 99])
      .range([lineSvgH - pad.bottom, pad.top]);

    const skillLineGen = d3
      .line<(typeof displaySeries)[number]>()
      .x((d) => xScale(d.idx))
      .y((d) => yScale(d.skillVal))
      .curve(d3.curveMonotoneX);

    const skillAreaGen = d3
      .area<(typeof displaySeries)[number]>()
      .x((d) => xScale(d.idx))
      .y0(lineSvgH - pad.bottom)
      .y1((d) => yScale(d.skillVal))
      .curve(d3.curveMonotoneX);

    const ovrLineGen = d3
      .line<(typeof displaySeries)[number]>()
      .x((d) => xScale(d.idx))
      .y((d) => yScale(d.ovr))
      .curve(d3.curveMonotoneX);

    const yTicks = yScale.ticks(4);

    return {
      displaySeries,
      xScale,
      yScale,
      yTicks,
      skillLinePath: skillLineGen(displaySeries) ?? '',
      skillAreaPath: skillAreaGen(displaySeries) ?? '',
      ovrLinePath: ovrLineGen(displaySeries) ?? '',
    };
  }, [timelineSnapshots, focusedSkill.key, focusedSkill.value, currentOvr, pad.left, pad.right, pad.top, pad.bottom]);

  // Quadrant Group Summaries (Offense, Defense, Playmaking, Physical)
  const groupSummaries = useMemo(() => {
    const groups: Array<{ id: TwelveSkillDatum['group']; title: string }> = [
      { id: 'OFFENSE', title: 'Offense' },
      { id: 'DEFENSE', title: 'Defense' },
      { id: 'PLAYMAKING', title: 'Playmaking' },
      { id: 'PHYSICAL', title: 'Physical' },
    ];
    return groups.map((g) => {
      const curItems = currentSkills.filter((s) => s.group === g.id);
      const baseItems = baselineSkills.filter((s) => s.group === g.id);
      const curAvg = Math.round(d3.mean(curItems, (d) => d.value) ?? 70);
      const baseAvg = Math.round(d3.mean(baseItems, (d) => d.value) ?? 70);
      return {
        ...g,
        curAvg,
        delta: curAvg - baseAvg,
      };
    });
  }, [currentSkills, baselineSkills]);

  const ovrDelta = currentOvr - baselineSnapshot.ovr;

  return (
    <div className="space-y-5">
      {/* TOP SUMMARY STRIP: 4 DISCIPLINE COMPOSITES + CHECKPOINT SCRUBBER */}
      <div className="bg-[#0B1528] border border-sky-500/20 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Overall Development</div>
            <div className="flex items-baseline gap-2 font-mono-tabular mt-0.5">
              <span className="text-2xl font-display font-bold text-white">{currentOvr}</span>
              <span className="text-xs text-slate-400">OVR</span>
              <span
                className={`text-xs font-semibold ${
                  ovrDelta > 0
                    ? 'text-emerald-400'
                    : ovrDelta < 0
                    ? 'text-amber-400'
                    : 'text-slate-400'
                }`}
              >
                {ovrDelta > 0 ? `+${ovrDelta}` : ovrDelta === 0 ? '±0' : ovrDelta} vs Baseline
              </span>
            </div>
          </div>

          <div className="hidden sm:block h-8 w-px bg-white/10" />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
            {groupSummaries.map((grp) => (
              <div key={grp.id} className="font-mono-tabular">
                <div className="text-[11px] text-slate-400 font-sans">{grp.title}</div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-lg font-bold text-white">{grp.curAvg}</span>
                  <span
                    className={`text-xs ${
                      grp.delta > 0 ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {grp.delta > 0 ? `+${grp.delta}` : '±0'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Historical Checkpoint Selector & Layer Toggles */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <span className="text-slate-400 whitespace-nowrap">Baseline:</span>
            <select
              value={safeBaselineIdx}
              onChange={(e) => setBaselineIdx(Number(e.target.value))}
              className="px-2.5 py-1.5 bg-[#060C18] border border-white/15 rounded text-xs text-amber-300 font-mono-tabular"
            >
              {timelineSnapshots.map((snap, idx) => (
                <option key={snap.id} value={idx}>
                  {snap.label} ({snap.ovr} OVR)
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-1 p-1 bg-[#060C18] border border-white/10 rounded-md">
            <button
              onClick={() => setShowBaseline((v) => !v)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                showBaseline
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Past Overlay
            </button>
            <button
              onClick={() => setShowRoleTarget((v) => !v)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                showRoleTarget
                  ? 'bg-slate-700/60 text-slate-200 border border-slate-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {activeRole} Pro Target
            </button>
          </div>
        </div>
      </div>

      {/* MAIN ASYMMETRIC CONSOLE: D3 12-SKILL RADAR (LEFT) + D3 TIMELINE & SKILL MATRIX (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* PRIMARY ANCHOR: D3 12-SKILL POLYGONAL RADAR CHART */}
        <div className="lg:col-span-7 bg-[#0B1528] border border-sky-500/20 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h3 className="text-xl font-display font-bold text-white">
                12-Skill Performance Radar
              </h3>
              <div className="text-xs text-slate-400 mt-0.5">
                Click any vertex to inspect its development trajectory
              </div>
            </div>

            {/* Clean Unboxed Legend */}
            <div className="flex items-center gap-3 text-xs text-slate-300 font-mono-tabular">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block w-3 h-0.5 bg-sky-400" />
                <span>Current</span>
              </span>
              {showBaseline && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-amber-300">
                    <span className="inline-block w-3 h-0.5 border-t-2 border-dashed border-amber-400" />
                    <span>Baseline</span>
                  </span>
                </>
              )}
              {showRoleTarget && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-slate-400">
                    <span className="inline-block w-3 h-0.5 border-t border-dashed border-slate-400" />
                    <span>Pro {activeRole}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="relative flex-1 flex items-center justify-center my-2">
            <svg
              viewBox={`0 0 ${radarWidth} ${radarHeight}`}
              className="w-full max-w-[540px] h-auto select-none cursor-crosshair"
              role="img"
              aria-label="D3 12-Skill Athlete Performance Radar Chart"
            >
              <defs>
                <radialGradient id="d3RadarCurrentFill" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.34" />
                </radialGradient>
              </defs>

              {/* Concentric 12-gon Calibration Rings */}
              {radarGeometry.ringPaths.map((ring) => (
                <g key={ring.ringVal}>
                  <path
                    d={ring.d}
                    fill={ring.ringVal === 99 ? 'rgba(6, 12, 24, 0.45)' : 'none'}
                    stroke={ring.ringVal === 80 ? '#334155' : '#1E293B'}
                    strokeWidth={ring.ringVal === 99 ? 1.25 : 1}
                  />
                  {ring.ringVal >= 40 && (
                    <text
                      x={cx + 4}
                      y={cy - ring.radius + 10}
                      fill="#64748B"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {ring.ringVal}
                    </text>
                  )}
                </g>
              ))}

              {/* 12 Radial Axis Spokes */}
              {radarGeometry.axes.map(({ skill, outerX, outerY }) => {
                const isSelected = skill.key === activeInspectKey;
                return (
                  <line
                    key={skill.key}
                    x1={cx}
                    y1={cy}
                    x2={outerX}
                    y2={outerY}
                    stroke={isSelected ? '#38BDF8' : '#1E293B'}
                    strokeWidth={isSelected ? 1.6 : 1}
                    strokeOpacity={isSelected ? 0.85 : 1}
                  />
                );
              })}

              {/* Layer 1: Optional Role Pro Target Polygon */}
              {showRoleTarget && (
                <path
                  d={radarGeometry.targetPath}
                  fill="none"
                  stroke="#64748B"
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                />
              )}

              {/* Layer 2: Historical Baseline Checkpoint Polygon */}
              {showBaseline && (
                <path
                  d={radarGeometry.baselinePath}
                  fill="rgba(245, 158, 11, 0.10)"
                  stroke="#F59E0B"
                  strokeWidth={1.75}
                  strokeDasharray="5 3"
                />
              )}

              {/* Layer 3: Live Current Athlete Skill Polygon */}
              <path
                d={radarGeometry.currentPath}
                fill="url(#d3RadarCurrentFill)"
                stroke="#38BDF8"
                strokeWidth={2.5}
              />

              {/* Baseline Vertex Dots */}
              {showBaseline &&
                radarGeometry.axes.map(({ skill, baseX, baseY }) => (
                  <circle
                    key={`base_${skill.key}`}
                    cx={baseX}
                    cy={baseY}
                    r={2.75}
                    fill="#F59E0B"
                  />
                ))}

              {/* Current Interactive Skill Vertices + Perimeter Labels */}
              {radarGeometry.axes.map(
                ({
                  skill,
                  delta,
                  curX,
                  curY,
                  labelX,
                  labelY,
                  textAnchor,
                }) => {
                  const isActive = skill.key === activeInspectKey;
                  return (
                    <g
                      key={`vertex_${skill.key}`}
                      className="cursor-pointer"
                      onClick={() => setFocusedSkillKey(skill.key)}
                      onMouseEnter={() => setHoveredSkillKey(skill.key)}
                      onMouseLeave={() => setHoveredSkillKey(null)}
                    >
                      {/* Visible Vertex Node */}
                      <circle
                        cx={curX}
                        cy={curY}
                        r={isActive ? 6 : 4}
                        fill={isActive ? '#F8FAFC' : '#38BDF8'}
                        stroke="#070E1B"
                        strokeWidth={1.75}
                      />

                      {/* Generous 32px Interactive Hit Target */}
                      <circle cx={curX} cy={curY} r={16} fill="transparent" />

                      {/* Perimeter Skill Name + Tabular Rating/Delta */}
                      <text
                        x={labelX}
                        y={labelY - 4}
                        textAnchor={textAnchor}
                        fill={isActive ? '#38BDF8' : '#E2E8F0'}
                        fontSize="11"
                        fontWeight={isActive ? '700' : '600'}
                      >
                        {skill.label}
                      </text>
                      <text
                        x={labelX}
                        y={labelY + 10}
                        textAnchor={textAnchor}
                        fontSize="10.5"
                        fontFamily="monospace"
                        fill="#94A3B8"
                      >
                        <tspan fill="#FFFFFF" fontWeight="700">
                          {skill.value}
                        </tspan>
                        {showBaseline && delta !== 0 && (
                          <tspan
                            fill={delta > 0 ? '#34D399' : '#F59E0B'}
                            fontWeight="700"
                          >
                            {delta > 0 ? ` +${delta}` : ` ${delta}`}
                          </tspan>
                        )}
                      </text>
                    </g>
                  );
                }
              )}
            </svg>
          </div>

          {/* Interactive Timeline Checkpoint Scrubber Bar */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="font-mono-tabular text-slate-300">
              <span className="text-slate-400 font-sans">Inspecting: </span>
              <span className="text-sky-300 font-semibold">{focusedSkill.label}</span>
              <span> · {focusedSkill.value}/99</span>
              <span className="text-slate-500"> · </span>
              <span className="text-amber-300">Base {focusedBaselineVal}</span>
              <span className="text-slate-500"> · </span>
              <span className="text-slate-400">Pro {focusedTargetVal}</span>
            </div>

            {timelineSnapshots.length > 1 && (
              <div className="flex items-center gap-2.5 flex-1 max-w-xs">
                <span className="text-[11px] text-slate-400 whitespace-nowrap">Scrub Era</span>
                <input
                  type="range"
                  min={0}
                  max={timelineSnapshots.length - 1}
                  step={1}
                  value={safeBaselineIdx}
                  onChange={(e) => {
                    setShowBaseline(true);
                    setBaselineIdx(Number(e.target.value));
                  }}
                  aria-label="Scrub historical skill snapshot"
                  className="w-full accent-amber-400"
                />
              </div>
            )}
          </div>
        </div>

        {/* SECONDARY COLUMN: D3 SKILL PROGRESSION CURVE + 12-SKILL MATRIX + UPGRADE/DRILL ACTIONS */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* D3 Over-Time Development Curve */}
          <div className="bg-[#0B1528] border border-sky-500/20 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-display font-bold text-white">
                  {focusedSkill.label} & OVR Over Time
                </h3>
                <div className="text-xs text-slate-400 font-mono-tabular">
                  {timelineSnapshots.length} Recorded Checkpoint
                  {timelineSnapshots.length === 1 ? '' : 's'} · Click node to set Baseline
                </div>
              </div>
              <div className="text-right font-mono-tabular">
                <div className="text-xl font-bold text-sky-300">
                  {focusedSkill.value}
                  <span className="text-xs text-slate-400 font-normal ml-1">
                    {focusedDelta > 0 ? `+${focusedDelta}` : '±0'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {getSkillCategory(focusedSkill.value)}
                </div>
              </div>
            </div>

            <svg
              viewBox={`0 0 ${lineSvgW} ${lineSvgH}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label={`D3 ${focusedSkill.label} development curve over career checkpoints`}
            >
              <defs>
                <linearGradient id="d3SkillAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines & Y-Axis Ticks */}
              {trajectoryGeometry.yTicks.map((tickVal) => {
                const y = trajectoryGeometry.yScale(tickVal);
                return (
                  <g key={tickVal}>
                    <line
                      x1={pad.left}
                      y1={y}
                      x2={lineSvgW - pad.right}
                      y2={y}
                      stroke="#1E293B"
                      strokeWidth={1}
                    />
                    <text
                      x={pad.left - 7}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#64748B"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {/* Pro Target Reference Hairline */}
              {showRoleTarget &&
                focusedTargetVal >= (trajectoryGeometry.yTicks[0] ?? 40) && (
                  <line
                    x1={pad.left}
                    y1={trajectoryGeometry.yScale(focusedTargetVal)}
                    x2={lineSvgW - pad.right}
                    y2={trajectoryGeometry.yScale(focusedTargetVal)}
                    stroke="#64748B"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                  />
                )}

              {/* Focused Skill Area & Solid Cyan Curve */}
              <path d={trajectoryGeometry.skillAreaPath} fill="url(#d3SkillAreaGrad)" />
              <path
                d={trajectoryGeometry.skillLinePath}
                fill="none"
                stroke="#38BDF8"
                strokeWidth={2.5}
              />

              {/* Overall Rating (OVR) Dashed Gold Curve */}
              <path
                d={trajectoryGeometry.ovrLinePath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth={1.75}
                strokeDasharray="4 3"
              />

              {/* Interactive Checkpoint Nodes */}
              {trajectoryGeometry.displaySeries.map((pt, i) => {
                const cxPt = trajectoryGeometry.xScale(pt.idx);
                const cySkill = trajectoryGeometry.yScale(pt.skillVal);
                const cyOvr = trajectoryGeometry.yScale(pt.ovr);
                const isSelectedBase = pt.realIndex === safeBaselineIdx && i < trajectoryGeometry.displaySeries.length - 1;
                const showTick =
                  trajectoryGeometry.displaySeries.length <= 6 ||
                  i === 0 ||
                  i === trajectoryGeometry.displaySeries.length - 1 ||
                  i % Math.ceil(trajectoryGeometry.displaySeries.length / 5) === 0;

                return (
                  <g
                    key={`${pt.label}_${i}`}
                    className="cursor-pointer"
                    onClick={() => {
                      setShowBaseline(true);
                      setBaselineIdx(pt.realIndex);
                    }}
                  >
                    {isSelectedBase && (
                      <line
                        x1={cxPt}
                        y1={pad.top}
                        x2={cxPt}
                        y2={lineSvgH - pad.bottom}
                        stroke="#F59E0B"
                        strokeOpacity={0.45}
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle cx={cxPt} cy={cyOvr} r={3} fill="#F59E0B" />
                    <circle
                      cx={cxPt}
                      cy={cySkill}
                      r={isSelectedBase ? 5.5 : 4}
                      fill={isSelectedBase ? '#F59E0B' : '#38BDF8'}
                      stroke="#070E1B"
                      strokeWidth={1.5}
                    />
                    <circle cx={cxPt} cy={cySkill} r={12} fill="transparent" />
                    {showTick && (
                      <text
                        x={cxPt}
                        y={lineSvgH - 10}
                        textAnchor={
                          i === 0
                            ? 'start'
                            : i === trajectoryGeometry.displaySeries.length - 1
                            ? 'end'
                            : 'middle'
                        }
                        fontSize="9.5"
                        fontFamily="monospace"
                        fill={isSelectedBase ? '#FCD34D' : '#94A3B8'}
                      >
                        {pt.shortTick}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tabular pt-1 border-t border-white/10">
              <span>Solid Cyan: {focusedSkill.label}</span>
              <span>·</span>
              <span className="text-amber-300">Dashed Gold: Overall ({currentOvr} OVR)</span>
            </div>
          </div>

          {/* Interactive 12-Skill Selector Matrix + Direct Upgrade / Drill Trigger */}
          <div className="bg-[#0B1528] border border-sky-500/20 rounded-lg p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {currentSkills.map((skill, idx) => {
                const baseVal = baselineSkills[idx]?.value ?? skill.value;
                const d = skill.value - baseVal;
                const selected = skill.key === focusedSkill.key;
                return (
                  <button
                    key={skill.key}
                    onClick={() => setFocusedSkillKey(skill.key)}
                    className={`p-2 rounded-md border text-left transition-colors ${
                      selected
                        ? 'bg-sky-500/15 border-sky-400'
                        : 'bg-[#060C18] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                      <span className={selected ? 'text-sky-300 font-bold' : 'text-slate-400'}>
                        {skill.shortCode}
                      </span>
                      <span className="text-white font-bold">{skill.value}</span>
                    </div>
                    <div className="h-1 bg-slate-800 rounded-xs overflow-hidden mt-1.5">
                      <div
                        className={`h-full ${selected ? 'bg-sky-400' : 'bg-sky-500/65'}`}
                        style={{ width: `${Math.min(100, skill.value)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[10px] font-mono-tabular">
                      <span className="text-slate-400 font-sans truncate">{skill.label}</span>
                      <span className={d > 0 ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                        {d > 0 ? `+${d}` : '·'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Direct Skill Development Actions (Real VP Upgrade + Real 3D Drill Launch) */}
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono-tabular">
                <span className="text-white font-semibold font-sans">{focusedSkill.label}</span>
                <span className="text-slate-400"> · {career.volleyPoints} VP Ready</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  disabled={!canUpgradeFocused}
                  onClick={handleUpgradeFocusedSkill}
                  className="px-3 py-1.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 font-mono-tabular"
                >
                  Upgrade +{upgradeCost} VP
                </button>
                <button
                  onClick={() => onLaunchSkillDrill(focusedSkill.recommendedDrillId)}
                  className="px-3 py-1.5 text-xs font-semibold bg-amber-500 text-slate-950 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Train {DRILL_SHORT_NAMES[focusedSkill.recommendedDrillId]}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
