import * as d3 from 'd3';
import React, { useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../audio/SoundEngine';
import {
  buildMatchPlayerSummaryFromEvents,
  FIVB_ZONE_META,
  resolveMatchCourtActivity,
  summarizeCourtActivity,
} from '../engine/CourtActivityAnalytics';
import {
  CourtActivityAction,
  CourtActivityEvent,
  DrillId,
  MatchHistoryRecord,
  SaveFileSchema,
} from '../engine/Types';
import { MaterialIcon, TeamCrestSvg } from './VisualAssets';

export interface MatchCourtHeatmapD3Props {
  record: MatchHistoryRecord;
  save: SaveFileSchema;
  onLaunchRecommendedDrill?: (drillId: DrillId) => void;
  onOpenReplayStudio?: () => void;
  compact?: boolean;
}

type ActionFilter = 'ALL' | CourtActivityAction;
type CourtFraming = 'FULL_COURT' | 'PLAYER_SIDE';
type ScorerScope = 'WINNING_TEAM' | 'HOME_SQUAD' | 'BOTH_TEAMS';

const SVG_W = 740;
const SVG_H = 396;
const MARGIN = { top: 28, right: 24, bottom: 34, left: 34 };

const ACTION_COLOR_CONFIG: Record<
  ActionFilter,
  {
    label: string;
    accentText: string;
    accentBg: string;
    pinFill: string;
    pinStroke: string;
    stops: string[];
  }
> = {
  ALL: {
    label: 'All Activity',
    accentText: 'text-amber-300',
    accentBg: 'bg-amber-500 text-slate-950',
    pinFill: '#FBBF24',
    pinStroke: '#FEF3C7',
    stops: ['#0284C7', '#10B981', '#FACC15', '#F97316', '#EF4444'],
  },
  HIT: {
    label: 'Hits',
    accentText: 'text-sky-300',
    accentBg: 'bg-sky-400 text-slate-950',
    pinFill: '#38BDF8',
    pinStroke: '#E0F2FE',
    stops: ['#0C4A6E', '#0284C7', '#38BDF8', '#7DD3FC', '#E0F2FE'],
  },
  SPIKE: {
    label: 'Spikes',
    accentText: 'text-orange-300',
    accentBg: 'bg-orange-500 text-slate-950',
    pinFill: '#FB923C',
    pinStroke: '#FFEDD5',
    stops: ['#7C2D12', '#C2410C', '#F97316', '#FBBF24', '#FEF08A'],
  },
  DIG: {
    label: 'Digs',
    accentText: 'text-emerald-300',
    accentBg: 'bg-emerald-400 text-slate-950',
    pinFill: '#34D399',
    pinStroke: '#D1FAE5',
    stops: ['#064E3B', '#059669', '#10B981', '#34D399', '#A7F3D0'],
  },
};

function getPinFillForAction(action: CourtActivityAction): string {
  if (action === 'SPIKE') return '#FB923C';
  if (action === 'DIG') return '#34D399';
  return '#38BDF8';
}

export const MatchCourtHeatmapD3: React.FC<MatchCourtHeatmapD3Props> = ({
  record,
  save,
  onLaunchRecommendedDrill,
  onOpenReplayStudio,
  compact = false,
}) => {
  const resolved = useMemo(() => resolveMatchCourtActivity(record, save), [record, save]);

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(resolved.primaryPlayerId);
  const [scorerScope, setScorerScope] = useState<ScorerScope>('WINNING_TEAM');
  const [actionFilter, setActionFilter] = useState<ActionFilter>('ALL');
  const [selectedZone, setSelectedZone] = useState<1 | 2 | 3 | 4 | 5 | 6 | null>(null);
  const [courtFraming, setCourtFraming] = useState<CourtFraming>('FULL_COURT');
  const [showContours, setShowContours] = useState<boolean>(true);
  const [showZoneGrid, setShowZoneGrid] = useState<boolean>(true);
  const [showPins, setShowPins] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(false);
  const [activeEventId, setActiveEventId] = useState<string | null>(null);

  // Sync default selected player & winning team scope whenever MatchHistoryRecord changes
  useEffect(() => {
    setSelectedPlayerId(resolved.primaryPlayerId);
    setScorerScope('WINNING_TEAM');
    setSelectedZone(null);
    setActiveEventId(null);
  }, [record.id, resolved.primaryPlayerId]);

  const { mvpPlayer } = resolved;
  const mvpTeamSpec =
    mvpPlayer.teamIndex === 0 ? resolved.homeTeam : resolved.awayTeam;

  const displayedScorers = useMemo(() => {
    const filtered =
      scorerScope === 'WINNING_TEAM'
        ? resolved.boxScore.filter((p) => p.teamIndex === resolved.winningTeamIndex)
        : scorerScope === 'HOME_SQUAD'
        ? resolved.boxScore.filter((p) => p.teamIndex === 0)
        : resolved.boxScore;

    return [...filtered]
      .sort((a, b) => {
        const aIsMvp =
          a.teamIndex === mvpPlayer.teamIndex && a.playerId === mvpPlayer.playerId;
        const bIsMvp =
          b.teamIndex === mvpPlayer.teamIndex && b.playerId === mvpPlayer.playerId;
        if (aIsMvp !== bIsMvp) return aIsMvp ? -1 : 1;
        if (b.points !== a.points) return b.points - a.points;
        if (b.kills !== a.kills) return b.kills - a.kills;
        if (b.blocks !== a.blocks) return b.blocks - a.blocks;
        return b.aces - a.aces;
      })
      .slice(0, 6);
  }, [resolved.boxScore, resolved.winningTeamIndex, scorerScope, mvpPlayer]);

  const playerEvents = useMemo(() => {
    if (selectedPlayerId === 'ALL_HOME') return resolved.events;
    return resolved.events.filter((e) => e.playerId === selectedPlayerId);
  }, [resolved.events, selectedPlayerId]);

  const playerSummary = useMemo(() => summarizeCourtActivity(playerEvents), [playerEvents]);

  const playerStatCard = useMemo(
    () =>
      buildMatchPlayerSummaryFromEvents(
        selectedPlayerId === 'ALL_HOME' ? resolved.primaryPlayerId : selectedPlayerId,
        save.career.athlete,
        resolved.events,
        selectedPlayerId === resolved.primaryPlayerId ? record.playerSummary : undefined,
        resolved.boxScore
      ),
    [
      selectedPlayerId,
      resolved.primaryPlayerId,
      resolved.events,
      resolved.boxScore,
      save.career.athlete,
      record.playerSummary,
    ]
  );

  const isSelectedPlayerMvp =
    selectedPlayerId !== 'ALL_HOME' &&
    mvpPlayer.teamIndex === 0 &&
    mvpPlayer.playerId === selectedPlayerId;

  const actionFilteredEvents = useMemo(() => {
    if (actionFilter === 'ALL') return playerEvents;
    return playerEvents.filter((e) => e.action === actionFilter);
  }, [playerEvents, actionFilter]);

  const visibleEvents = useMemo(() => {
    if (selectedZone === null) return actionFilteredEvents;
    return actionFilteredEvents.filter((e) => e.zone === selectedZone);
  }, [actionFilteredEvents, selectedZone]);

  const visibleSummary = useMemo(() => summarizeCourtActivity(visibleEvents), [visibleEvents]);

  const inspectedEvent: CourtActivityEvent | undefined = useMemo(() => {
    if (activeEventId) {
      const found = visibleEvents.find((e) => e.id === activeEventId);
      if (found) return found;
    }
    return visibleEvents.find((e) => e.outcome === 'POINT') ?? visibleEvents[0];
  }, [activeEventId, visibleEvents]);

  const isBeach = resolved.courtFormat === 'BEACH_2V2';
  const halfLen = isBeach ? 8.0 : 9.0;
  const halfWid = isBeach ? 4.0 : 4.5;

  // ==========================================================================
  // D3 SCALES, KDE CONTOUR DENSITY & CHOROPLETH ZONE COMPUTATIONS
  // ==========================================================================
  const { xScale, zScale, rScale, contours, colorScale, zoneFillScale } = useMemo(() => {
    const xDomain: [number, number] =
      courtFraming === 'PLAYER_SIDE'
        ? [-(halfLen + 1.05), 1.45]
        : [-(halfLen + 1.05), halfLen + 0.65];
    const zDomain: [number, number] = [-(halfWid + 0.65), halfWid + 0.65];

    const xSc = d3
      .scaleLinear()
      .domain(xDomain)
      .range([MARGIN.left, SVG_W - MARGIN.right]);

    const zSc = d3
      .scaleLinear()
      .domain(zDomain)
      .range([MARGIN.top, SVG_H - MARGIN.bottom]);

    const radSc = d3.scaleLinear().domain([35, 120]).range([4.2, 7.6]).clamp(true);

    const interp = d3.interpolateRgbBasis(ACTION_COLOR_CONFIG[actionFilter].stops);

    const kde = d3
      .contourDensity<CourtActivityEvent>()
      .x((d) => xSc(d.x))
      .y((d) => zSc(d.z))
      .size([SVG_W, SVG_H])
      .bandwidth(courtFraming === 'PLAYER_SIDE' ? 35 : 27)
      .thresholds(9);

    const computedContours = visibleEvents.length > 0 ? kde(visibleEvents) : [];
    const maxContourVal = d3.max(computedContours, (c) => c.value) ?? 1;
    const colSc = d3.scaleSequential(interp).domain([0, maxContourVal || 1]);

    const maxZoneCount = d3.max(visibleSummary.zones, (z) => z.total) ?? 1;
    const zFillSc = d3.scaleSequential(interp).domain([0, Math.max(1, maxZoneCount)]);

    return {
      xScale: xSc,
      zScale: zSc,
      rScale: radSc,
      contours: computedContours,
      colorScale: colSc,
      zoneFillScale: zFillSc,
    };
  }, [courtFraming, halfLen, halfWid, actionFilter, visibleEvents, visibleSummary.zones]);

  const geoPathGen = useMemo(() => d3.geoPath(), []);

  // Official FIVB Zone Rectangles on Home Court (X in [-halfLen, 0], Z in [-halfWid, +halfWid])
  const homeZoneRects = useMemo(() => {
    if (isBeach) {
      return [
        {
          zone: 2 as const,
          x0: -halfLen,
          x1: 0,
          z0: -halfWid,
          z1: 0,
          shortLabel: 'Z2 · Left Sand',
        },
        {
          zone: 1 as const,
          x0: -halfLen,
          x1: 0,
          z0: 0,
          z1: halfWid,
          shortLabel: 'Z1 · Right Sand',
        },
      ];
    }

    const lane = halfWid / 3;
    return [
      { zone: 5 as const, x0: -halfLen, x1: -3.0, z0: -halfWid, z1: -lane, shortLabel: 'Z5' },
      { zone: 4 as const, x0: -3.0, x1: 0, z0: -halfWid, z1: -lane, shortLabel: 'Z4' },
      { zone: 6 as const, x0: -halfLen, x1: -3.0, z0: -lane, z1: lane, shortLabel: 'Z6' },
      { zone: 3 as const, x0: -3.0, x1: 0, z0: -lane, z1: lane, shortLabel: 'Z3' },
      { zone: 1 as const, x0: -halfLen, x1: -3.0, z0: lane, z1: halfWid, shortLabel: 'Z1' },
      { zone: 2 as const, x0: -3.0, x1: 0, z0: lane, z1: halfWid, shortLabel: 'Z2' },
    ];
  }, [isBeach, halfLen, halfWid]);

  const courtLeftPx = xScale(-halfLen);
  const courtRightPx = xScale(courtFraming === 'PLAYER_SIDE' ? 0 : halfLen);
  const serviceZoneLeftPx = xScale(-(halfLen + 0.9));
  const netPx = xScale(0);
  const homeAttackLinePx = xScale(-3.0);
  const awayAttackLinePx = xScale(3.0);
  const courtTopPx = zScale(-halfWid);
  const courtBottomPx = zScale(halfWid);
  const courtWidthPx = Math.max(1, courtRightPx - courtLeftPx);
  const courtHeightPx = Math.max(1, courtBottomPx - courtTopPx);

  const selectedPlayerMeta = resolved.players.find((p) => p.playerId === selectedPlayerId);
  const clipId = `court_heat_clip_${record.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const recommendedDrill: { id: DrillId; label: string } = useMemo(() => {
    if (actionFilter === 'SPIKE') return { id: 'spike_timing', label: 'Spike Timing Lab' };
    if (actionFilter === 'DIG') return { id: 'serve_receive', label: 'Dig & Platform Lab' };
    if (actionFilter === 'HIT') return { id: 'setter_precision', label: 'Ball Control & Tempo' };
    return visibleSummary.digs < visibleSummary.spikes
      ? { id: 'serve_receive', label: 'Perimeter Dig Drill' }
      : { id: 'spike_timing', label: 'Pin Attack Drill' };
  }, [actionFilter, visibleSummary.digs, visibleSummary.spikes]);

  return (
    <div className="bg-[#091224] border border-sky-400/20 rounded-xl overflow-hidden">
      {/* Top Match Details Summary Strip */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#060D1A] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <TeamCrestSvg
              shortCode={resolved.homeTeam.shortCode}
              primary={resolved.homeTeam.homeKit.primary}
              secondary={resolved.homeTeam.homeKit.secondary}
              size={28}
            />
            <span className="font-display font-bold text-lg text-white">
              {resolved.homeTeam.shortCode}
            </span>
            <span
              className={`font-mono-tabular font-bold text-base px-1.5 ${
                record.userWon ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {record.setsScore[0]}–{record.setsScore[1]}
            </span>
            <span className="font-display font-bold text-lg text-white">
              {resolved.awayTeam.shortCode}
            </span>
            <TeamCrestSvg
              shortCode={resolved.awayTeam.shortCode}
              primary={resolved.awayTeam.homeKit.primary}
              secondary={resolved.awayTeam.homeKit.secondary}
              size={28}
            />
          </div>

          <div className="text-xs text-slate-400 font-mono-tabular">
            <span>{record.userWon ? 'Victory' : 'Defeat'}</span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="font-sans text-slate-300">{record.mode}</span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span>
              Sets {resolved.setBreakdown.map(([h, a]) => `${h}-${a}`).join(', ')}
            </span>
            {record.xpEarned !== undefined && (
              <>
                <span className="mx-1.5 text-slate-600">·</span>
                <span className="text-amber-300">+{record.xpEarned} XP</span>
              </>
            )}
          </div>
        </div>

        {/* Right: Player Selector + Optional Replay Action */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor={`heatmap-player-select-${record.id}`}>
            Select court player
          </label>
          <select
            id={`heatmap-player-select-${record.id}`}
            value={selectedPlayerId}
            onChange={(e) => {
              soundEngine.playMenuClick();
              setSelectedPlayerId(e.target.value);
              setActiveEventId(null);
            }}
            className={`px-3 py-1.5 bg-[#0D1A30] rounded-lg text-xs text-white font-semibold border ${
              isSelectedPlayerMvp ? 'border-amber-400 ring-1 ring-amber-300/35' : 'border-sky-400/30'
            }`}
          >
            {resolved.players.map((pl) => (
              <option key={pl.playerId} value={pl.playerId}>
                #{pl.jerseyNumber} {pl.playerName} · {pl.role}
                {pl.isPrimaryUser ? ' (You)' : ''}
                {pl.isMatchMvp ? ' · ★ Match MVP' : ''} ({pl.points} PTS · {pl.totalTouches} touches)
              </option>
            ))}
            <option value="ALL_HOME">
              All {resolved.homeTeam.shortCode} Court Players ({resolved.events.length} touches)
            </option>
          </select>

          {onOpenReplayStudio && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playMenuClick();
                onOpenReplayStudio();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0D1A30] hover:bg-[#132646] border border-white/15 text-xs font-semibold text-sky-300 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <MaterialIcon name="videocam" className="text-[15px]" />
              <span>3D Replay</span>
            </button>
          )}
        </div>
      </div>

      {/* ====================================================================
          MATCH MVP SPOTLIGHT & WINNING TEAM SCORERS (GOLDEN FRAME HIGHLIGHT)
         ==================================================================== */}
      <div className="px-4 sm:px-5 py-4 bg-[#070E1C] border-b border-white/10 space-y-3.5">
        {/* Golden-Framed Match MVP Spotlight Banner */}
        <div className="p-3.5 sm:p-4 rounded-xl border-2 border-amber-400 bg-gradient-to-r from-amber-500/15 via-[#101F38] to-[#081224] ring-1 ring-amber-300/40 shadow-[0_0_22px_rgba(245,158,11,0.16)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="p-1.5 rounded-xl bg-[#091326] border border-amber-400/60">
                <TeamCrestSvg
                  shortCode={mvpTeamSpec.shortCode}
                  primary={mvpTeamSpec.homeKit.primary}
                  secondary={mvpTeamSpec.homeKit.secondary}
                  size={38}
                />
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-bold tracking-wide whitespace-nowrap shrink-0">
                  <MaterialIcon name="emoji_events" className="text-[14px]" filled />
                  <span>Match MVP</span>
                </span>
                <span className="text-xs text-amber-200/90 font-medium">
                  Winning Team Top Scorer · {mvpTeamSpec.name}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-xl font-display font-bold text-white truncate">
                  #{mvpPlayer.jerseyNumber} {mvpPlayer.playerName}
                </span>
                <span className="text-xs font-mono-tabular text-amber-300 font-semibold">
                  {mvpPlayer.role}
                  {mvpPlayer.isUserPlayer ? ' · You' : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 font-mono-tabular">
            <div className="px-3.5 py-2 rounded-lg bg-amber-400/15 border border-amber-400/50 text-center">
              <div className="text-xl font-display font-bold text-amber-300 leading-none">
                {mvpPlayer.points} PTS
              </div>
              <div className="text-[10px] font-sans text-amber-200/80 mt-0.5">Match High</div>
            </div>

            <div className="text-xs text-slate-200 flex items-center gap-2.5">
              <span>
                <strong className="text-white">{mvpPlayer.kills}</strong>{' '}
                <span className="text-slate-400">Kills</span>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                <strong className="text-white">{mvpPlayer.blocks}</strong>{' '}
                <span className="text-slate-400">Blocks</span>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                <strong className="text-white">{mvpPlayer.aces}</strong>{' '}
                <span className="text-slate-400">Aces</span>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                <strong className="text-white">{mvpPlayer.digs}</strong>{' '}
                <span className="text-slate-400">Digs</span>
              </span>
            </div>

            {mvpPlayer.teamIndex === 0 && selectedPlayerId !== mvpPlayer.playerId && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setSelectedPlayerId(mvpPlayer.playerId);
                  setActiveEventId(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                Inspect MVP Heatmap
              </button>
            )}
          </div>
        </div>

        {/* Squad Scorers Row (Highlights Match MVP with Golden Frame) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">
              Match Point Leaders
            </span>
            <div className="flex items-center gap-1 p-0.5 bg-[#050A14] border border-white/10 rounded-md">
              {(
                [
                  ['WINNING_TEAM', `Winning Team (${resolved.winningTeamCode})`],
                  ['HOME_SQUAD', `Your Squad (${resolved.homeTeam.shortCode})`],
                  ['BOTH_TEAMS', 'Top Scorers (All)'],
                ] as const
              ).map(([scopeKey, label]) => (
                <button
                  key={scopeKey}
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setScorerScope(scopeKey);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    scorerScope === scopeKey
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2">
            {displayedScorers.map((pl) => {
              const isMvp =
                pl.teamIndex === mvpPlayer.teamIndex && pl.playerId === mvpPlayer.playerId;
              const canSelectOnHeatmap = pl.teamIndex === 0;
              const isHeatmapFocused = canSelectOnHeatmap && selectedPlayerId === pl.playerId;

              return (
                <button
                  key={`${pl.teamIndex}_${pl.playerId}`}
                  type="button"
                  disabled={!canSelectOnHeatmap}
                  onClick={() => {
                    if (!canSelectOnHeatmap) return;
                    soundEngine.playMenuClick();
                    setSelectedPlayerId(pl.playerId);
                    setActiveEventId(null);
                  }}
                  className={`p-2.5 rounded-xl text-left transition-all flex flex-col justify-between gap-1.5 ${
                    isMvp
                      ? 'border-2 border-amber-400 bg-gradient-to-b from-amber-500/18 to-[#0B172C] ring-1 ring-amber-300/45 shadow-[0_0_15px_rgba(245,158,11,0.18)]'
                      : isHeatmapFocused
                      ? 'border border-sky-400 bg-[#0F203D]'
                      : 'border border-white/10 bg-[#091324]'
                  } ${
                    canSelectOnHeatmap
                      ? 'cursor-pointer hover:border-amber-300/70'
                      : 'cursor-default opacity-95'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-mono-tabular text-slate-400 truncate">
                      {pl.teamCode} · #{pl.jerseyNumber} · {pl.role}
                    </span>
                    {isMvp ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold whitespace-nowrap shrink-0">
                        <MaterialIcon name="emoji_events" className="text-[11px]" filled />
                        <span>Match MVP</span>
                      </span>
                    ) : pl.isUserPlayer ? (
                      <span className="text-[10px] font-semibold text-sky-300 shrink-0">You</span>
                    ) : null}
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`text-xs font-semibold truncate ${
                        isMvp ? 'text-amber-100' : 'text-white'
                      }`}
                    >
                      {pl.playerName}
                    </span>
                    <span
                      className={`text-sm font-display font-bold font-mono-tabular shrink-0 ${
                        isMvp ? 'text-amber-300' : 'text-sky-300'
                      }`}
                    >
                      {pl.points} PTS
                    </span>
                  </div>

                  <div className="text-[10px] font-mono-tabular text-slate-400 flex items-center justify-between">
                    <span>
                      {pl.kills}K · {pl.blocks}B · {pl.aces}A
                    </span>
                    <span>{pl.digs}D</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Controls Bar: Action Type Filter (All / Hits / Spikes / Digs) + D3 Layer Toggles */}
      <div className="px-4 sm:px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        {/* Action Filter Segmented Buttons */}
        <div className="flex items-center gap-1 p-1 bg-[#060D1A] border border-white/10 rounded-lg overflow-x-auto">
          {(
            [
              ['ALL', 'All Activity', playerSummary.total],
              ['HIT', 'Hits', playerSummary.hits],
              ['SPIKE', 'Spikes', playerSummary.spikes],
              ['DIG', 'Digs', playerSummary.digs],
            ] as const
          ).map(([key, label, count]) => {
            const active = actionFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setActionFilter(key);
                  setActiveEventId(null);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? ACTION_COLOR_CONFIG[key].accentBg
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`font-mono-tabular text-[11px] ${
                    active ? 'opacity-90 font-bold' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Layer & Court Framing Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              label: 'D3 Density',
              active: showContours,
              toggle: () => setShowContours((v) => !v),
            },
            {
              label: 'Zone Grid',
              active: showZoneGrid,
              toggle: () => setShowZoneGrid((v) => !v),
            },
            {
              label: 'Contacts',
              active: showPins,
              toggle: () => setShowPins((v) => !v),
            },
            {
              label: 'Vectors',
              active: showVectors,
              toggle: () => setShowVectors((v) => !v),
            },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={() => {
                soundEngine.playMenuClick();
                btn.toggle();
              }}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                btn.active
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-[#060D1A] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          ))}

          <div className="flex items-center p-0.5 bg-[#060D1A] border border-white/10 rounded-md">
            {(
              [
                ['FULL_COURT', 'Full Court'],
                ['PLAYER_SIDE', 'Player Half'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setCourtFraming(mode);
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  courtFraming === mode
                    ? 'bg-slate-200 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Grid: D3 SVG Court Heatmap (8 cols) + Telemetry & Zone Breakdown (4 cols) */}
      <div
        className={`grid grid-cols-1 ${
          compact ? 'xl:grid-cols-12' : 'lg:grid-cols-12'
        } divide-y lg:divide-y-0 lg:divide-x divide-white/10`}
      >
        {/* Left: Interactive D3 SVG Volleyball Court */}
        <div className={`${compact ? 'xl:col-span-8' : 'lg:col-span-8'} p-4 sm:p-5 space-y-3`}>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono-tabular">
            <div className="px-3 py-2 bg-[#060D1A] border border-white/10 rounded-lg">
              <div className="text-[11px] font-sans text-slate-400">Visible Touches</div>
              <div className="text-lg font-display font-bold text-white">{visibleSummary.total}</div>
            </div>
            <div className="px-3 py-2 bg-[#060D1A] border border-white/10 rounded-lg">
              <div className="text-[11px] font-sans text-slate-400">Hits / Spikes / Digs</div>
              <div className="text-sm font-bold text-white mt-0.5">
                <span className="text-sky-300">{visibleSummary.hits}</span>
                <span className="text-slate-500 mx-1">/</span>
                <span className="text-orange-300">{visibleSummary.spikes}</span>
                <span className="text-slate-500 mx-1">/</span>
                <span className="text-emerald-300">{visibleSummary.digs}</span>
              </div>
            </div>
            <div className="px-3 py-2 bg-[#060D1A] border border-white/10 rounded-lg">
              <div className="text-[11px] font-sans text-slate-400">Peak Velocity</div>
              <div className="text-lg font-display font-bold text-amber-300">
                {visibleSummary.peakSpeedKmh}{' '}
                <span className="text-xs font-normal text-slate-400">km/h</span>
              </div>
            </div>
            <div className="px-3 py-2 bg-[#060D1A] border border-white/10 rounded-lg">
              <div className="text-[11px] font-sans text-slate-400">Hotspot Zone</div>
              <div className="text-lg font-display font-bold text-sky-300">
                {visibleSummary.hotspotZone.code}{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({visibleSummary.hotspotZone.pct}%)
                </span>
              </div>
            </div>
            <div
              className={`px-3 py-2 rounded-lg col-span-2 sm:col-span-1 ${
                isSelectedPlayerMvp
                  ? 'bg-amber-500/12 border-2 border-amber-400'
                  : 'bg-[#060D1A] border border-white/10'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-sans text-slate-400">Player Line</span>
                {isSelectedPlayerMvp && (
                  <span className="text-[10px] font-sans font-bold text-amber-300">MVP</span>
                )}
              </div>
              <div className="text-xs font-bold text-emerald-300 mt-1">
                {playerStatCard.points}P · {playerStatCard.kills}K · {playerStatCard.digs}D
              </div>
            </div>
          </div>

          {/* D3 Court SVG Viewport */}
          <div className="relative bg-[#050B16] border border-white/10 rounded-xl p-2 overflow-hidden">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label={`D3 court activity heatmap for ${
                selectedPlayerMeta?.playerName ?? resolved.homeTeam.name
              }`}
            >
              <defs>
                <clipPath id={clipId}>
                  <rect
                    x={serviceZoneLeftPx}
                    y={courtTopPx - 8}
                    width={Math.max(1, courtRightPx - serviceZoneLeftPx + 6)}
                    height={courtHeightPx + 16}
                    rx={6}
                  />
                </clipPath>
                <marker
                  id={`${clipId}_arrow`}
                  viewBox="0 0 10 10"
                  refX="7"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#FBBF24" />
                </marker>
              </defs>

              {/* Outer Arena Free-Zone Apron */}
              <rect
                x={MARGIN.left - 8}
                y={MARGIN.top - 8}
                width={SVG_W - MARGIN.left - MARGIN.right + 16}
                height={SVG_H - MARGIN.top - MARGIN.bottom + 16}
                rx={10}
                fill={isBeach ? '#1F2430' : '#081529'}
              />

              {/* Court Surface (Hardwood Teraflex vs Pro Sand) */}
              <rect
                x={courtLeftPx}
                y={courtTopPx}
                width={courtWidthPx}
                height={courtHeightPx}
                fill={isBeach ? '#3B2F1E' : '#102648'}
              />

              {/* Baseline Service Apron Indicator on Player Side */}
              <rect
                x={serviceZoneLeftPx}
                y={courtTopPx}
                width={Math.max(2, courtLeftPx - serviceZoneLeftPx)}
                height={courtHeightPx}
                fill="#0B1B36"
                opacity={0.75}
              />

              {/* 1. FIVB 6-ZONE CHOROPLETH INTENSITY OVERLAY (Interactive Click-to-Filter) */}
              {homeZoneRects.map((zr) => {
                const x = xScale(zr.x0);
                const w = Math.max(1, xScale(zr.x1) - x);
                const y = zScale(zr.z0);
                const h = Math.max(1, zScale(zr.z1) - y);
                const zStat = visibleSummary.zones.find((z) => z.zone === zr.zone);
                const zTotal = zStat?.total ?? 0;
                const isSelected = selectedZone === zr.zone;

                return (
                  <g
                    key={zr.zone}
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setSelectedZone((prev) => (prev === zr.zone ? null : zr.zone));
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      fill={
                        showZoneGrid && zTotal > 0 ? zoneFillScale(zTotal) : 'transparent'
                      }
                      fillOpacity={showZoneGrid ? (showContours ? 0.18 : 0.46) : 0.01}
                      stroke={isSelected ? '#38BDF8' : 'rgba(255,255,255,0.12)'}
                      strokeWidth={isSelected ? 2 : 0.8}
                      strokeDasharray={isSelected ? undefined : '4 4'}
                    />
                    <text
                      x={x + 9}
                      y={y + 16}
                      fill={isSelected ? '#7DD3FC' : 'rgba(226,232,240,0.62)'}
                      fontSize={10.5}
                      fontWeight={700}
                      fontFamily="monospace"
                    >
                      {zr.shortLabel}
                      {showZoneGrid && zTotal > 0 ? ` · ${zTotal}` : ''}
                    </text>
                  </g>
                );
              })}

              {/* 2. D3 KDE CONTOUR DENSITY HEATMAP BANDS */}
              {showContours && contours.length > 0 && (
                <g clipPath={`url(#${clipId})`} pointerEvents="none">
                  {contours.map((contour, idx) => {
                    const d = geoPathGen(contour);
                    if (!d) return null;
                    const norm = contours.length > 1 ? idx / (contours.length - 1) : 1;
                    return (
                      <path
                        key={`kde_${idx}`}
                        d={d}
                        fill={colorScale(contour.value)}
                        fillOpacity={0.14 + norm * 0.34}
                        stroke={colorScale(contour.value)}
                        strokeOpacity={0.28 + norm * 0.35}
                        strokeWidth={0.85}
                      />
                    );
                  })}
                </g>
              )}

              {/* 3. OFFICIAL FIVB COURT BOUNDARY LINES, 3M ATTACK LINES & NET */}
              <g pointerEvents="none">
                <rect
                  x={courtLeftPx}
                  y={courtTopPx}
                  width={courtWidthPx}
                  height={courtHeightPx}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth={2}
                />

                {!isBeach && (
                  <>
                    <line
                      x1={homeAttackLinePx}
                      y1={courtTopPx}
                      x2={homeAttackLinePx}
                      y2={courtBottomPx}
                      stroke="#94A3B8"
                      strokeWidth={1.5}
                    />
                    {courtFraming === 'FULL_COURT' && (
                      <line
                        x1={awayAttackLinePx}
                        y1={courtTopPx}
                        x2={awayAttackLinePx}
                        y2={courtBottomPx}
                        stroke="#64748B"
                        strokeWidth={1.3}
                        strokeDasharray="5 4"
                      />
                    )}
                  </>
                )}

                <line
                  x1={netPx}
                  y1={courtTopPx - 8}
                  x2={netPx}
                  y2={courtBottomPx + 8}
                  stroke="#F8FAFC"
                  strokeWidth={3}
                />
                <circle cx={netPx} cy={courtTopPx - 8} r={3.5} fill="#F59E0B" />
                <circle cx={netPx} cy={courtBottomPx + 8} r={3.5} fill="#F59E0B" />

                <text
                  x={(courtLeftPx + netPx) / 2}
                  y={MARGIN.top - 10}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize={10.5}
                  fontWeight={600}
                >
                  {resolved.homeTeam.shortCode} PLAYER COURT ({isBeach ? '8m × 8m' : '9m × 9m'})
                </text>

                {courtFraming === 'FULL_COURT' && (
                  <text
                    x={(netPx + courtRightPx) / 2}
                    y={MARGIN.top - 10}
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize={10.5}
                    fontWeight={600}
                  >
                    {resolved.awayTeam.shortCode} TARGET HALF
                  </text>
                )}

                <text
                  x={netPx}
                  y={SVG_H - 10}
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize={10}
                  fontFamily="monospace"
                >
                  NET (X = 0.0m)
                </text>
                <text
                  x={courtLeftPx}
                  y={SVG_H - 10}
                  textAnchor="start"
                  fill="#64748B"
                  fontSize={10}
                  fontFamily="monospace"
                >
                  -{halfLen.toFixed(1)}m
                </text>
                {courtFraming === 'FULL_COURT' && (
                  <text
                    x={courtRightPx}
                    y={SVG_H - 10}
                    textAnchor="end"
                    fill="#64748B"
                    fontSize={10}
                    fontFamily="monospace"
                  >
                    +{halfLen.toFixed(1)}m
                  </text>
                )}
              </g>

              {/* 4. BALL TRAJECTORY VECTORS */}
              <g pointerEvents="none">
                {visibleEvents.map((ev) => {
                  const isFocused = inspectedEvent?.id === ev.id;
                  if (
                    (!showVectors && !isFocused) ||
                    ev.targetX === undefined ||
                    ev.targetZ === undefined
                  ) {
                    return null;
                  }
                  if (courtFraming === 'PLAYER_SIDE' && ev.targetX > 1.4) {
                    return null;
                  }
                  const x1 = xScale(ev.x);
                  const y1 = zScale(ev.z);
                  const x2 = xScale(ev.targetX);
                  const y2 = zScale(ev.targetZ);
                  return (
                    <line
                      key={`vec_${ev.id}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isFocused ? '#FBBF24' : getPinFillForAction(ev.action)}
                      strokeWidth={isFocused ? 2.1 : 1.05}
                      strokeOpacity={isFocused ? 0.95 : 0.36}
                      strokeDasharray={ev.action === 'DIG' ? '3 3' : undefined}
                      markerEnd={isFocused ? `url(#${clipId}_arrow)` : undefined}
                    />
                  );
                })}
              </g>

              {/* 5. INTERACTIVE INDIVIDUAL CONTACT MARKERS (HITS, SPIKES, DIGS) */}
              {showPins &&
                visibleEvents.map((ev) => {
                  const cx = xScale(ev.x);
                  const cy = zScale(ev.z);
                  const r = rScale(ev.speedKmh);
                  const isFocused = inspectedEvent?.id === ev.id;
                  const fill = getPinFillForAction(ev.action);

                  return (
                    <g
                      key={ev.id}
                      transform={`translate(${cx}, ${cy})`}
                      onMouseEnter={() => setActiveEventId(ev.id)}
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setActiveEventId(ev.id);
                      }}
                      className="cursor-pointer"
                    >
                      {isFocused && (
                        <circle
                          r={r + 4.5}
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth={1.8}
                        />
                      )}

                      {ev.action === 'SPIKE' ? (
                        <polygon
                          points={`0,${-(r + 1.2)} ${r + 1.2},0 0,${r + 1.2} ${-(r + 1.2)},0`}
                          fill={fill}
                          fillOpacity={isFocused ? 1 : 0.88}
                          stroke={ev.outcome === 'POINT' ? '#FEF08A' : '#0F172A'}
                          strokeWidth={isFocused ? 1.8 : 1.2}
                        />
                      ) : ev.action === 'DIG' ? (
                        <rect
                          x={-r * 0.88}
                          y={-r * 0.88}
                          width={r * 1.76}
                          height={r * 1.76}
                          rx={2.2}
                          fill={fill}
                          fillOpacity={isFocused ? 1 : 0.88}
                          stroke={ev.outcome === 'POINT' ? '#A7F3D0' : '#0F172A'}
                          strokeWidth={isFocused ? 1.8 : 1.2}
                        />
                      ) : (
                        <circle
                          r={r * 0.9}
                          fill={fill}
                          fillOpacity={isFocused ? 1 : 0.86}
                          stroke={ev.outcome === 'POINT' ? '#E0F2FE' : '#0F172A'}
                          strokeWidth={isFocused ? 1.8 : 1.2}
                        />
                      )}
                    </g>
                  );
                })}
            </svg>
          </div>

          {/* Legend + Active Zone Filter Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-sky-400" />
                <span>Hit (Pass / Set / Serve)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rotate-45 bg-orange-400" />
                <span>Spike (Attack Swing)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-xs bg-emerald-400" />
                <span>Dig (Floor Defense)</span>
              </span>
              <span className="text-slate-500">·</span>
              <span>Click any zone Z1–Z6 or contact pin to inspect</span>
            </div>

            {selectedZone !== null && (
              <button
                type="button"
                onClick={() => setSelectedZone(null)}
                className="text-sky-300 hover:text-white font-semibold whitespace-nowrap shrink-0"
              >
                Clear Zone Z{selectedZone} Filter ×
              </button>
            )}
          </div>
        </div>

        {/* Right: Inspected Contact Telemetry + 6-Zone Distribution Table */}
        <div
          className={`${
            compact ? 'xl:col-span-4' : 'lg:col-span-4'
          } p-4 sm:p-5 flex flex-col justify-between gap-4`}
        >
          <div className="space-y-4">
            {/* Inspected Contact Readout */}
            <div className="p-3.5 bg-[#060D1A] border border-white/10 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold text-slate-200">Selected Court Contact</span>
                {inspectedEvent && (
                  <span className="font-mono-tabular text-sky-300">
                    Set {inspectedEvent.setNumber} · {inspectedEvent.rallyScore[0]}–
                    {inspectedEvent.rallyScore[1]}
                  </span>
                )}
              </div>

              {inspectedEvent ? (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-base font-display font-bold text-white">
                      {inspectedEvent.detailLabel}
                    </div>
                    <span
                      className={`text-xs font-mono-tabular font-semibold ${
                        inspectedEvent.outcome === 'POINT'
                          ? 'text-emerald-400'
                          : inspectedEvent.outcome === 'ERROR'
                          ? 'text-rose-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {inspectedEvent.outcome === 'POINT'
                        ? 'Point Won'
                        : inspectedEvent.outcome === 'ERROR'
                        ? 'Error'
                        : 'In Play'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-400">
                    #{inspectedEvent.jerseyNumber} {inspectedEvent.playerName} ·{' '}
                    {inspectedEvent.role} ·{' '}
                    <span className="text-slate-200 font-semibold">{inspectedEvent.action}</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 font-mono-tabular text-xs">
                    <div className="p-2 bg-[#091326] border border-white/5 rounded-lg">
                      <div className="text-[10px] font-sans text-slate-400">Zone</div>
                      <div className="font-bold text-white mt-0.5">Z{inspectedEvent.zone}</div>
                    </div>
                    <div className="p-2 bg-[#091326] border border-white/5 rounded-lg">
                      <div className="text-[10px] font-sans text-slate-400">Speed</div>
                      <div className="font-bold text-amber-300 mt-0.5">
                        {inspectedEvent.speedKmh} km/h
                      </div>
                    </div>
                    <div className="p-2 bg-[#091326] border border-white/5 rounded-lg">
                      <div className="text-[10px] font-sans text-slate-400">Court (X, Z)</div>
                      <div className="font-bold text-sky-300 mt-0.5">
                        {inspectedEvent.x.toFixed(1)}, {inspectedEvent.z.toFixed(1)}m
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="py-4 text-xs text-slate-400 text-center">
                  No contacts recorded in this filter combination. Reset zone or action filter to
                  view full court activity.
                </div>
              )}
            </div>

            {/* FIVB 6-Zone Distribution Breakdown */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Court Zone Distribution</span>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  Avg {visibleSummary.avgSpeedKmh} km/h
                </span>
              </div>

              <div className="space-y-1.5">
                {playerSummary.zones
                  .filter((z) => !isBeach || z.zone === 1 || z.zone === 2)
                  .map((z) => {
                    const active = selectedZone === z.zone;
                    return (
                      <button
                        key={z.zone}
                        type="button"
                        onClick={() => {
                          soundEngine.playMenuClick();
                          setSelectedZone((prev) => (prev === z.zone ? null : z.zone));
                        }}
                        className={`w-full p-2 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-sky-500/15 border-sky-400/50'
                            : 'bg-[#060D1A] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-200 truncate pr-2">
                            <span className="font-mono-tabular font-bold text-sky-300 mr-1.5">
                              {z.code}
                            </span>
                            {FIVB_ZONE_META[z.zone].name.split('·')[1]?.trim() ?? z.name}
                          </span>
                          <span className="font-mono-tabular text-slate-300 shrink-0">
                            {z.total} <span className="text-slate-500">({z.pct}%)</span>
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#0D182C] rounded-xs overflow-hidden mt-1.5 flex">
                          {z.total > 0 && (
                            <>
                              <div
                                className="h-full bg-sky-400"
                                style={{
                                  width: `${
                                    (z.hits / Math.max(1, playerSummary.total)) * 100 * 2.2
                                  }%`,
                                }}
                              />
                              <div
                                className="h-full bg-orange-400"
                                style={{
                                  width: `${
                                    (z.spikes / Math.max(1, playerSummary.total)) * 100 * 2.2
                                  }%`,
                                }}
                              />
                              <div
                                className="h-full bg-emerald-400"
                                style={{
                                  width: `${
                                    (z.digs / Math.max(1, playerSummary.total)) * 100 * 2.2
                                  }%`,
                                }}
                              />
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>

          {onLaunchRecommendedDrill && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playMenuClick();
                onLaunchRecommendedDrill(recommendedDrill.id);
              }}
              className="w-full py-2 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <MaterialIcon name="fitness_center" className="text-[16px]" />
              <span>Train Zone Weakness · {recommendedDrill.label}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
