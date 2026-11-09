import React, { useEffect, useState } from 'react';
import { soundEngine } from '../audio/SoundEngine';
import {
  DAILY_SWEEP_BONUS_VP,
  getDailyChallengesForDate,
  getLocalDateKey,
} from '../engine/DailyChallenges';
import {
  getAccountLevelInfo,
  getPoolTeams,
  getRankedDivisionFromElo,
  NATIONAL_TEAMS,
  REWARDS_CATALOG,
  sortGroupStandings,
} from '../engine/ProgressionSystem';
import { ARENAS, computeOverallRating, DEFAULT_TEAMS } from '../engine/TeamsData';
import {
  ArenaId,
  AthleteSpec,
  DailyChallengeSpec,
  DrillId,
  EquippedCosmeticsState,
  KitColors,
  SaveFileSchema,
  TeamFormationId,
  TeamSpec,
} from '../engine/Types';
import { resolveDisplayMatchHistory } from '../engine/CourtActivityAnalytics';
import { MatchCourtHeatmapD3 } from './MatchCourtHeatmapD3';
import {
  CircularOvrGauge,
  DivisionCrestSvg,
  getArenaPhoto,
  getChallengePhoto,
  JerseyKitPreviewSvg,
  LevelShieldBadge,
  MaterialIcon,
  TeamCrestSvg,
  VisualPhoto,
} from './VisualAssets';
import { StadiumCrowdPreview3D } from './StadiumCrowdPreview3D';

// ============================================================================
// 5. TEAMS PAGE — TEAM SELECTION, FORMATIONS, LINE-UPS, STATS & SUBSTITUTIONS
// ============================================================================

export interface TeamsManagerPageProps {
  save: SaveFileSchema;
  findTeamById: (id: string) => TeamSpec;
  onUpdateSave: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onPlayWithTeam: (teamId: string, pathway: 'CLUB' | 'NATIONAL') => void;
  onOpenKitStudio: () => void;
}

const FORMATION_SPECS: Array<{
  id: TeamFormationId;
  title: string;
  summary: string;
  attackBonus: number;
  defenseBonus: number;
}> = [
  {
    id: '5-1',
    title: '5-1 Pro Standard',
    summary: 'Single elite setter · 3 front-row attackers in 3 rotations',
    attackBonus: 4,
    defenseBonus: 3,
  },
  {
    id: '6-2',
    title: '6-2 Dual Setter',
    summary: 'Back-row setter every rotation · Maximum 3-hitter net pressure',
    attackBonus: 6,
    defenseBonus: 1,
  },
  {
    id: '4-2',
    title: '4-2 Balanced Control',
    summary: 'Front-row setter · High ball-control stability',
    attackBonus: 1,
    defenseBonus: 5,
  },
];

// FIVB court display order: Front row Z4, Z3, Z2 on top; Back row Z5, Z6, Z1 on bottom
const COURT_DISPLAY_ZONES: Array<{ zone: 1 | 2 | 3 | 4 | 5 | 6; rosterIdx: number; label: string }> = [
  { zone: 4, rosterIdx: 3, label: 'Z4 · Front Left' },
  { zone: 3, rosterIdx: 2, label: 'Z3 · Front Mid' },
  { zone: 2, rosterIdx: 1, label: 'Z2 · Front Right' },
  { zone: 5, rosterIdx: 4, label: 'Z5 · Back Left' },
  { zone: 6, rosterIdx: 5, label: 'Z6 · Back Mid' },
  { zone: 1, rosterIdx: 0, label: 'Z1 · Server' },
];

export const TeamsManagerPage: React.FC<TeamsManagerPageProps> = ({
  save,
  findTeamById,
  onUpdateSave,
  onPlayWithTeam,
  onOpenKitStudio,
}) => {
  const [pathway, setPathway] = useState<'CLUB' | 'NATIONAL'>('CLUB');
  const pool = getPoolTeams(pathway);
  const [selectedTeamId, setSelectedTeamId] = useState<string>(pool[0].id);
  const [selectedStarterIdx, setSelectedStarterIdx] = useState<number>(0);

  const activeTeam = findTeamById(
    (pool.find((t) => t.id === selectedTeamId) ?? pool[0]).id
  );
  const activeFormation: TeamFormationId =
    save.teamTactics?.[activeTeam.id]?.formation ?? '5-1';

  const starters = activeTeam.roster.slice(0, 6);
  const bench = activeTeam.roster.slice(6);

  const avgAttack = Math.round(
    starters.reduce((acc, p) => acc + (p.attributes.spikingPower + p.attributes.servingPower) / 2, 0) /
      Math.max(1, starters.length)
  );
  const avgDefense = Math.round(
    starters.reduce((acc, p) => acc + (p.attributes.digging + p.attributes.passing) / 2, 0) /
      Math.max(1, starters.length)
  );
  const avgBlock = Math.round(
    starters.reduce((acc, p) => acc + p.attributes.blocking, 0) / Math.max(1, starters.length)
  );

  const setTeamFormation = (fmt: TeamFormationId) => {
    soundEngine.playMenuClick();
    onUpdateSave((prev) => ({
      ...prev,
      teamTactics: {
        ...(prev.teamTactics ?? {}),
        [activeTeam.id]: {
          formation: fmt,
          rosterOrderIds:
            prev.teamTactics?.[activeTeam.id]?.rosterOrderIds ??
            activeTeam.roster.map((a) => a.id),
        },
      },
    }));
  };

  const swapStarterWithAnyAthlete = (starterIndex: number, targetIndex: number) => {
    if (starterIndex === targetIndex) return;
    soundEngine.playMenuClick();
    const ids = activeTeam.roster.map((a) => a.id);
    const temp = ids[starterIndex];
    ids[starterIndex] = ids[targetIndex];
    ids[targetIndex] = temp;

    onUpdateSave((prev) => ({
      ...prev,
      teamTactics: {
        ...(prev.teamTactics ?? {}),
        [activeTeam.id]: {
          formation: prev.teamTactics?.[activeTeam.id]?.formation ?? '5-1',
          rosterOrderIds: ids,
        },
      },
    }));
  };

  const resetLineup = () => {
    soundEngine.playMenuClick();
    onUpdateSave((prev) => {
      const nextMap = { ...(prev.teamTactics ?? {}) };
      delete nextMap[activeTeam.id];
      return { ...prev, teamTactics: nextMap };
    });
  };

  return (
    <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
      {/* Header & Club/National Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
            <MaterialIcon name="groups" className="text-[22px]" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold text-white leading-none">
              TEAMS & LINE-UPS
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Squad selection · Tactical formations · Starting 6 & substitutions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-lg border border-white/10">
            {(['CLUB', 'NATIONAL'] as const).map((pw) => (
              <button
                key={pw}
                onClick={() => {
                  soundEngine.playMenuClick();
                  const nextPool = getPoolTeams(pw);
                  setPathway(pw);
                  setSelectedTeamId(nextPool[0].id);
                  setSelectedStarterIdx(0);
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  pathway === pw ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {pw === 'CLUB' ? 'Pro Clubs' : 'National Teams'}
              </button>
            ))}
          </div>

          <button
            onClick={() => onPlayWithTeam(activeTeam.id, pathway)}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <MaterialIcon name="play_arrow" className="text-[18px]" filled />
            <span>Play Match</span>
          </button>
        </div>
      </div>

      {/* Horizontal Visual Team Crest Carousel */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {pool.map((tm) => {
          const isSelected = tm.id === activeTeam.id;
          const customized = findTeamById(tm.id);
          return (
            <button
              key={tm.id}
              onClick={() => {
                soundEngine.playMenuClick();
                setSelectedTeamId(tm.id);
                setSelectedStarterIdx(0);
              }}
              className={`p-3 rounded-xl border flex flex-col items-center text-center gap-1.5 transition-all ${
                isSelected
                  ? 'bg-[#102240] border-sky-400 shadow-lg scale-[1.02]'
                  : 'bg-[#0B1528] border-white/10 hover:border-sky-400/40'
              }`}
            >
              <TeamCrestSvg
                shortCode={customized.shortCode}
                primary={customized.homeKit.primary}
                secondary={customized.homeKit.secondary}
                size={38}
              />
              <div className="text-xs font-display font-bold text-white truncate w-full">
                {customized.name}
              </div>
              <div className="text-[11px] font-mono-tabular text-amber-300">
                {customized.prestige} OVR
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Split: Team Overview + Formations (Left 5 cols) | Interactive Court Lineup & Subs (Right 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Team Identity, Ratings, Kits & Formation */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <TeamCrestSvg
                  shortCode={activeTeam.shortCode}
                  primary={activeTeam.homeKit.primary}
                  secondary={activeTeam.homeKit.secondary}
                  size={52}
                />
                <div>
                  <div className="text-xs text-sky-300">
                    {activeTeam.city} · {activeTeam.country}
                  </div>
                  <h2 className="text-2xl font-display font-bold text-white leading-tight">
                    {activeTeam.name}
                  </h2>
                </div>
              </div>
              <CircularOvrGauge rating={activeTeam.prestige} size={68} label="TEAM" />
            </div>

            {/* Team Stat Bars */}
            <div className="space-y-2.5 pt-1">
              {[
                { label: 'Attack Power', val: avgAttack, color: 'bg-amber-400' },
                { label: 'Net Blocking', val: avgBlock, color: 'bg-emerald-400' },
                { label: 'Floor Defence', val: avgDefense, color: 'bg-sky-400' },
              ].map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{stat.label}</span>
                    <span className="font-mono-tabular font-semibold text-white">{stat.val}</span>
                  </div>
                  <div className="h-2 bg-[#071020] rounded-sm overflow-hidden">
                    <div className={`h-full ${stat.color}`} style={{ width: `${stat.val}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Home / Libero Jersey Visuals + Customise Kit Trigger */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <JerseyKitPreviewSvg kit={activeTeam.homeKit} number={10} size={52} />
                <JerseyKitPreviewSvg kit={activeTeam.homeKit} number={1} isLibero size={52} />
              </div>
              <button
                onClick={onOpenKitStudio}
                className="px-3.5 py-2 rounded-lg bg-[#08101E] hover:bg-[#122444] border border-sky-400/30 text-xs font-semibold text-sky-300 flex items-center gap-1.5 transition-colors"
              >
                <MaterialIcon name="checkroom" className="text-[17px]" />
                <span>Edit Uniform</span>
              </button>
            </div>
          </div>

          {/* Tactical Formation Selector */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-white">Team Formation</h3>
              <span className="text-xs font-mono-tabular text-sky-300">{activeFormation} System</span>
            </div>
            <div className="space-y-2">
              {FORMATION_SPECS.map((fmt) => {
                const active = activeFormation === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    onClick={() => setTeamFormation(fmt.id)}
                    className={`w-full p-3 rounded-lg border text-left transition-colors flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#102445] border-sky-400 text-white'
                        : 'bg-[#08101E] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-display font-bold">{fmt.title}</div>
                      <div className="text-[11px] text-slate-400">{fmt.summary}</div>
                    </div>
                    <MaterialIcon
                      name={active ? 'check_circle' : 'radio_button_unchecked'}
                      className={`text-[20px] ${active ? 'text-sky-400' : 'text-slate-600'}`}
                      filled={active}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive 6-Zone Court Lineup & Bench Substitutions */}
        <div className="lg:col-span-7 bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xl font-display font-bold text-white">
                Starting 6 Rotation & Substitutions
              </h3>
              <p className="text-xs text-slate-400">
                Select a court zone, then click another zone or bench player to swap positions
              </p>
            </div>
            <button
              onClick={resetLineup}
              className="px-3 py-1.5 rounded-md bg-[#08101E] border border-white/15 text-xs text-slate-300 hover:text-white transition-colors"
            >
              Reset Default
            </button>
          </div>

          {/* Net Visual Header */}
          <div className="relative rounded-xl bg-gradient-to-b from-[#13294B] to-[#091529] border-2 border-amber-400/35 p-4 space-y-3">
            <div className="flex items-center justify-center gap-2 pb-2 border-b-2 border-dashed border-white/30 text-[11px] font-semibold tracking-wider text-amber-300">
              <MaterialIcon name="sports_volleyball" className="text-[15px]" />
              <span>NET LINE · FRONT ROW (Z4 · Z3 · Z2)</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {COURT_DISPLAY_ZONES.map((slot) => {
                const athlete: AthleteSpec | undefined = starters[slot.rosterIdx];
                if (!athlete) return null;
                const ovr = computeOverallRating(athlete.attributes, athlete.role);
                const isSelected = selectedStarterIdx === slot.rosterIdx;

                return (
                  <button
                    key={slot.zone}
                    onClick={() => {
                      if (selectedStarterIdx !== slot.rosterIdx) {
                        swapStarterWithAnyAthlete(selectedStarterIdx, slot.rosterIdx);
                        setSelectedStarterIdx(slot.rosterIdx);
                      } else {
                        setSelectedStarterIdx(slot.rosterIdx);
                      }
                    }}
                    className={`p-3 rounded-lg border text-left transition-all space-y-1.5 ${
                      isSelected
                        ? 'bg-sky-500/25 border-sky-300 ring-2 ring-sky-400/35'
                        : 'bg-[#081121]/90 border-white/15 hover:border-sky-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                      <span className="text-sky-300 font-semibold">{slot.label}</span>
                      <span className="text-amber-300 font-bold">{ovr}</span>
                    </div>
                    <div className="text-sm font-display font-bold text-white truncate">
                      #{athlete.jerseyNumber} {athlete.lastName}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tabular">
                      <span>Role: {athlete.role}</span>
                      <span>{athlete.heightMeters.toFixed(2)}m</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bench & Libero Substitutes */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Bench & Libero Unit (Click to Swap with Selected Court Slot)
              </span>
              <span className="text-[11px] text-sky-300 font-mono-tabular">
                Selected Slot: #{starters[selectedStarterIdx]?.jerseyNumber}{' '}
                {starters[selectedStarterIdx]?.lastName}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {bench.map((sub, bIdx) => {
                const rosterIdx = 6 + bIdx;
                const ovr = computeOverallRating(sub.attributes, sub.role);
                return (
                  <div
                    key={sub.id}
                    className="p-3 rounded-lg bg-[#08101E] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-display font-bold text-white">
                        #{sub.jerseyNumber} {sub.firstName} {sub.lastName}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-tabular">
                        {sub.role} · {ovr} OVR · {sub.heightMeters.toFixed(2)}m
                      </div>
                    </div>
                    <button
                      onClick={() => swapStarterWithAnyAthlete(selectedStarterIdx, rosterIdx)}
                      className="px-3 py-1.5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold flex items-center gap-1 transition-colors shrink-0"
                    >
                      <MaterialIcon name="swap_vert" className="text-[16px]" />
                      <span>Sub In</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 9. STADIUMS PAGE — ARENA SHOWCASE, LIGHTING, CROWD & COURT CUSTOMISATION
// ============================================================================

export interface StadiumsShowcasePageProps {
  save: SaveFileSchema;
  selectedArenaId: ArenaId;
  onSelectArena: (id: ArenaId) => void;
  onUpdateSave: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onPlayInArena: (id: ArenaId) => void;
}

export const StadiumsShowcasePage: React.FC<StadiumsShowcasePageProps> = ({
  save,
  selectedArenaId,
  onSelectArena,
  onUpdateSave,
  onPlayInArena,
}) => {
  const [venueFilter, setVenueFilter] = useState<'ALL' | 'INTERNATIONAL' | 'INDOOR' | 'SPECIAL'>('ALL');
  const [live3DCrowdPreview, setLive3DCrowdPreview] = useState<boolean>(true);
  const activeArena = ARENAS.find((a) => a.id === selectedArenaId) ?? ARENAS[0];

  const filteredArenas = ARENAS.filter((a) => {
    if (venueFilter === 'INTERNATIONAL') {
      return a.id === ArenaId.OLYMPIC_GRAND || a.id === ArenaId.METRO_DOME;
    }
    if (venueFilter === 'INDOOR') {
      return a.id !== ArenaId.BEACH_PRO;
    }
    if (venueFilter === 'SPECIAL') {
      return a.id === ArenaId.BEACH_PRO || a.id === ArenaId.TRAINING_LAB;
    }
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
      {/* Header & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
            <MaterialIcon name="stadium" className="text-[22px]" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold text-white leading-none">
              WORLD STADIUMS & CROWD BOWLS
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              GPU-instanced 3D spectators · Home & Away supporter walls · VIP & press broadcast sections
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-lg border border-white/10">
            <button
              onClick={() => setLive3DCrowdPreview(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                live3DCrowdPreview ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Live 3D Crowd Sim
            </button>
            <button
              onClick={() => setLive3DCrowdPreview(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                !live3DCrowdPreview ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Venue Photo
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-lg border border-white/10">
            {(
              [
                ['ALL', 'All Venues'],
                ['INTERNATIONAL', 'International'],
                ['INDOOR', 'Indoor Halls'],
                ['SPECIAL', 'Beach & Lab'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setVenueFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  venueFilter === key ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hero Featured Arena Card or Live 3D Stadium & Crowd Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {live3DCrowdPreview ? (
          <div className="lg:col-span-8 flex flex-col gap-3">
            <StadiumCrowdPreview3D
              arenaId={activeArena.id}
              graphicsPreset={save.settings.graphicsPreset}
              highContrastLines={save.settings.highContrastLines}
              className="min-h-[340px] flex-1"
            />
            <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-lg font-display font-bold text-white leading-tight">
                  {activeArena.name} · {activeArena.location}
                </div>
                <div className="text-xs text-slate-400">
                  {activeArena.capacityLabel} · {activeArena.description}
                </div>
              </div>
              <button
                onClick={() => onPlayInArena(activeArena.id)}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-lg"
              >
                <MaterialIcon name="sports_volleyball" className="text-[18px]" filled />
                <span>Play Match Here</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-sky-400/30 min-h-[340px] flex flex-col justify-end">
            <VisualPhoto
              src={getArenaPhoto(activeArena.id)}
              alt={activeArena.name}
              className="absolute inset-0 w-full h-full"
              scrim="bottom"
            />
            <div className="relative z-10 p-6 flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <div className="flex items-center gap-2 text-xs text-sky-300 font-mono-tabular">
                  <MaterialIcon name="location_on" className="text-[15px]" />
                  <span>{activeArena.location}</span>
                  <span>·</span>
                  <span>{activeArena.capacityLabel}</span>
                </div>
                <h2 className="text-4xl font-display font-bold text-white leading-none">
                  {activeArena.name}
                </h2>
                <p className="text-xs text-slate-200 leading-relaxed">{activeArena.description}</p>
              </div>

              <button
                onClick={() => onPlayInArena(activeArena.id)}
                className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg flex items-center gap-2 transition-colors shrink-0 shadow-lg"
              >
                <MaterialIcon name="sports_volleyball" className="text-[19px]" filled />
                <span>Play Match Here</span>
              </button>
            </div>
          </div>
        )}

        {/* Arena Atmosphere, Court Surface & Lighting Controls */}
        <div className="lg:col-span-4 bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <h3 className="text-lg font-display font-bold text-white">
              Atmosphere & Court Setup
            </h3>

            {/* Crowd Density Meter */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Crowd Atmosphere</span>
                <span className="font-mono-tabular font-semibold text-amber-300">
                  {Math.round(activeArena.spectatorDensity * 100)}% Capacity
                </span>
              </div>
              <div className="h-2.5 bg-[#071020] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-amber-400"
                  style={{ width: `${Math.max(8, activeArena.spectatorDensity * 100)}%` }}
                />
              </div>
            </div>

            {/* Court Surface Palette */}
            <div className="p-3 bg-[#08101E] border border-white/10 rounded-lg flex items-center justify-between">
              <span className="text-xs text-slate-300">Official Court Palette</span>
              <div className="flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded border border-white/25"
                  style={{ backgroundColor: activeArena.courtInnerHex }}
                  title="Inner Court"
                />
                <span
                  className="w-6 h-6 rounded border border-white/25"
                  style={{ backgroundColor: activeArena.courtOuterHex }}
                  title="Free Zone"
                />
              </div>
            </div>

            {/* Arena Lighting Quality Selector */}
            <div className="space-y-1.5">
              <span className="block text-xs text-slate-300">Stadium Lighting & Shadows</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['low', 'Standard'],
                    ['balanced', 'Broadcast'],
                    ['ultra', 'Ultra HDR'],
                  ] as const
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    onClick={() =>
                      onUpdateSave((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, graphicsPreset: preset },
                      }))
                    }
                    className={`py-2 text-xs font-semibold rounded-md border transition-colors ${
                      save.settings.graphicsPreset === preset
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-[#08101E] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* High-Contrast Court Lines Toggle */}
            <button
              onClick={() =>
                onUpdateSave((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    highContrastLines: !prev.settings.highContrastLines,
                  },
                }))
              }
              className="w-full p-3 rounded-lg bg-[#08101E] border border-white/10 hover:border-sky-400/40 flex items-center justify-between text-xs"
            >
              <span className="text-slate-200 font-medium">High-Contrast Boundary Lines</span>
              <span
                className={`font-mono-tabular font-semibold ${
                  save.settings.highContrastLines ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {save.settings.highContrastLines ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          <div className="pt-3 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between font-mono-tabular">
            <span>Format: {activeArena.id === ArenaId.BEACH_PRO ? '2v2 Sand' : '6v6 Hardwood'}</span>
            <span>ACES Filmic Lighting</span>
          </div>
        </div>
      </div>

      {/* Arena Selection Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {filteredArenas.map((arena) => {
          const selected = arena.id === activeArena.id;
          return (
            <button
              key={arena.id}
              onClick={() => {
                soundEngine.playMenuClick();
                onSelectArena(arena.id);
              }}
              className={`group relative h-44 rounded-xl overflow-hidden text-left border transition-all ${
                selected
                  ? 'border-amber-400 ring-2 ring-amber-400/35 scale-[1.01]'
                  : 'border-white/10 hover:border-sky-400/45'
              }`}
            >
              <VisualPhoto
                src={getArenaPhoto(arena.id)}
                alt={arena.name}
                className="absolute inset-0 w-full h-full"
                scrim="bottom"
              />
              <div className="relative z-10 h-full p-4 flex flex-col justify-between">
                <div className="flex justify-end">
                  {selected && (
                    <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold">
                      ACTIVE
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-[11px] text-sky-300 font-mono-tabular">
                    {arena.capacityLabel}
                  </div>
                  <div className="text-lg font-display font-bold text-white leading-tight">
                    {arena.name}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">{arena.location}</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 10. RANKINGS PAGE — GLOBAL PLAYERS, TEAM POWER, TOURNAMENTS, FRIENDS & STATS
// ============================================================================

export interface RankingsLeaderboardsPageProps {
  save: SaveFileSchema;
  findTeamById: (id: string) => TeamSpec;
  onNavigateCompetitions: () => void;
  onLaunchRecommendedDrill?: (drillId: DrillId) => void;
  onOpenReplayStudio?: () => void;
}

interface LiveServerLeaderboardEntry {
  playerId: string;
  name: string;
  country: string;
  role: string;
  ovr: number;
  rp: number;
  wins: number;
  losses: number;
  roomCode: string;
  updatedAt: number;
}

export const RankingsLeaderboardsPage: React.FC<RankingsLeaderboardsPageProps> = ({
  save,
  findTeamById,
  onNavigateCompetitions,
  onLaunchRecommendedDrill,
  onOpenReplayStudio,
}) => {
  const [subTab, setSubTab] = useState<
    'GLOBAL' | 'TEAMS' | 'TOURNAMENT' | 'FRIENDS' | 'PERSONAL' | 'MATCH_HISTORY'
  >('GLOBAL');
  const [recordsScope, setRecordsScope] = useState<'offline' | 'onlineVerified'>('offline');
  const [liveServerEntries, setLiveServerEntries] = useState<LiveServerLeaderboardEntry[]>([]);
  const [liveConnected, setLiveConnected] = useState<boolean>(false);
  const [copiedRoomCode, setCopiedRoomCode] = useState<string | null>(null);

  const displayHistory = resolveDisplayMatchHistory(save);
  const [selectedMatchId, setSelectedMatchId] = useState<string>(
    () => displayHistory[0]?.id ?? ''
  );
  const activeMatchRecord =
    displayHistory.find((m) => m.id === selectedMatchId) ?? displayHistory[0];

  const userOvr = computeOverallRating(save.career.athlete.attributes, save.career.athlete.role);
  const userDiv = getRankedDivisionFromElo(save.account.onlineElo);
  const accountLevel = getAccountLevelInfo(save.account.totalXp);
  const userPlayerId = save.account.playerId || 'local_user';
  const personalRoomCode = save.account.personalRoomCode || 'OTC001';
  const userRankedWins = save.rankedLadder?.wins ?? save.account.onlineWins ?? 0;
  const userRankedLosses = save.rankedLadder?.losses ?? save.account.onlineLosses ?? 0;

  useEffect(() => {
    let cancelled = false;
    const syncPayload = {
      playerId: userPlayerId,
      name: save.playerName,
      country: 'PRO',
      role: save.career.athlete.role,
      ovr: userOvr,
      rp: save.account.onlineElo,
      wins: userRankedWins,
      losses: userRankedLosses,
      roomCode: personalRoomCode,
    };

    fetch('/api/leaderboard/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(syncPayload),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.entries)) {
          setLiveServerEntries(data.entries);
        }
      })
      .catch(() => {
        fetch('/api/leaderboard')
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (!cancelled && data && Array.isArray(data.entries)) {
              setLiveServerEntries(data.entries);
            }
          })
          .catch(() => {});
      });

    let ws: WebSocket | null = null;
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onopen = () => {
        if (!cancelled) setLiveConnected(true);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg?.type === 'leaderboard:update' && Array.isArray(msg.entries) && !cancelled) {
            setLiveServerEntries(msg.entries);
          }
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        if (!cancelled) setLiveConnected(false);
      };
    } catch {
      // WebSocket unavailable in headless environment
    }

    return () => {
      cancelled = true;
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, [
    userPlayerId,
    save.playerName,
    save.career.athlete.role,
    userOvr,
    save.account.onlineElo,
    userRankedWins,
    userRankedLosses,
    personalRoomCode,
  ]);

  const globalCombined: LiveServerLeaderboardEntry[] = (() => {
    const map = new Map<string, LiveServerLeaderboardEntry>();
    for (const row of liveServerEntries) {
      if (row && row.playerId) {
        map.set(row.playerId, row);
      }
    }
    map.set(userPlayerId, {
      playerId: userPlayerId,
      name: save.playerName,
      country: 'PRO',
      role: save.career.athlete.role,
      ovr: userOvr,
      rp: save.account.onlineElo,
      wins: userRankedWins,
      losses: userRankedLosses,
      roomCode: personalRoomCode,
      updatedAt: Date.now(),
    });
    return Array.from(map.values()).sort(
      (a, b) => b.rp - a.rp || b.wins - a.wins || b.ovr - a.ovr
    );
  })();

  const allTeamsRanked = [...DEFAULT_TEAMS, ...NATIONAL_TEAMS]
    .map((t) => findTeamById(t.id))
    .sort((a, b) => b.prestige - a.prestige);

  const handleCopyCode = (code: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedRoomCode(code);
    window.setTimeout(() => {
      setCopiedRoomCode((prev) => (prev === code ? null : prev));
    }, 1800);
  };

  return (
    <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
      {/* Header + User Rank Snapshot + Dedicated 6-Letter Private Room Code */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
            <MaterialIcon name="leaderboard" className="text-[22px]" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold text-white leading-none">
              WORLD RANKINGS
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Live zero-start Ranked RP ladder · Real players upgrade live as they join &amp; compete
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2.5 px-3.5 py-2 bg-[#0D182C] border border-amber-400/35 rounded-xl">
            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                PRIVATE ROOM LOBBY · 6-LETTER CODE
              </div>
              <div className="text-sm font-mono-tabular font-bold tracking-widest text-amber-300">
                {personalRoomCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopyCode(personalRoomCode)}
              className="px-2.5 py-1 rounded-lg bg-[#08101E] hover:bg-[#12203A] border border-white/15 text-[11px] font-semibold text-sky-200 transition-colors"
            >
              {copiedRoomCode === personalRoomCode ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="flex items-center gap-3 px-4 py-2 bg-[#0D182C] border border-sky-400/25 rounded-xl">
            <DivisionCrestSvg division={userDiv.division} active size={38} />
            <div>
              <div className="text-xs font-semibold text-white">{userDiv.fullLabel}</div>
              <div className="text-[11px] font-mono-tabular text-amber-300">
                {save.account.onlineElo} RP · Lv.{accountLevel.level}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto p-1 bg-[#08101E] rounded-xl border border-white/10">
        {(
          [
            ['GLOBAL', 'leaderboard', 'Live Global Players'],
            ['TEAMS', 'shield', 'Team Power'],
            ['TOURNAMENT', 'emoji_events', 'Tournament Standings'],
            ['FRIENDS', 'group', 'Active Players & Rooms'],
            ['PERSONAL', 'analytics', 'Personal Statistics'],
            ['MATCH_HISTORY', 'grid_on', 'Match History & Heatmap'],
          ] as const
        ).map(([key, icon, label]) => (
          <button
            key={key}
            onClick={() => {
              soundEngine.playMenuClick();
              setSubTab(key);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              subTab === key ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <MaterialIcon name={icon} className="text-[17px]" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 1. LIVE GLOBAL PLAYERS LEADERBOARD (Starts from 0 RP, updates live as players join) */}
      {subTab === 'GLOBAL' && (
        <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#08101E] border-b border-white/10 text-[11px]">
            <span className="text-slate-300">
              Live Registered Players:{' '}
              <strong className="text-white font-mono-tabular">{globalCombined.length}</strong> ·
              Everyone starts at <strong className="text-amber-300 font-mono-tabular">0 RP</strong>{' '}
              and ranks up through matches
            </span>
            <span className="font-mono-tabular text-sky-300">
              {liveConnected ? 'Live Sync Active' : 'Local + REST Sync'}
            </span>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#08101E] text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-3 px-4">Rank</th>
                <th className="py-3 px-4">Athlete</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Private Room Code</th>
                <th className="py-3 px-4">Division</th>
                <th className="py-3 px-4 text-right">W–L</th>
                <th className="py-3 px-4 text-right">OVR</th>
                <th className="py-3 px-4 text-right">Ranked RP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {globalCombined.map((row, idx) => {
                const isSelf = row.playerId === userPlayerId;
                const div = getRankedDivisionFromElo(row.rp);
                return (
                  <tr
                    key={row.playerId}
                    className={
                      isSelf
                        ? 'bg-sky-500/15 text-white font-semibold'
                        : 'text-slate-200 hover:bg-white/[0.02]'
                    }
                  >
                    <td className="py-3 px-4 font-mono-tabular font-bold text-amber-300">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium">
                        {row.name}
                        {isSelf ? ' (You)' : ''}
                      </span>
                      <span className="text-slate-400 ml-2 font-mono-tabular">{row.country}</span>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-sky-300">{row.role}</td>
                    <td className="py-3 px-4 font-mono-tabular">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(row.roomCode)}
                        className="px-2 py-0.5 rounded bg-[#08101E] border border-white/15 text-amber-300 hover:border-amber-300/60 tracking-wider"
                        title="Copy 6-letter Private Room Code"
                      >
                        {copiedRoomCode === row.roomCode ? 'COPIED' : row.roomCode}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <DivisionCrestSvg division={div.division} active={isSelf} size={24} />
                        <span>{div.fullLabel}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-300">
                      {row.wins}–{row.losses}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">{row.ovr}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-bold text-white">
                      {row.rp}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 2. TEAM POWER RANKINGS */}
      {subTab === 'TEAMS' && (
        <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#08101E] text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Club / Nation</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4 text-right">Power Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {allTeamsRanked.map((tm, idx) => (
                <tr key={tm.id} className="text-slate-200 hover:bg-white/[0.02]">
                  <td className="py-3 px-4 font-mono-tabular font-bold text-amber-300">
                    #{idx + 1}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <TeamCrestSvg
                        shortCode={tm.shortCode}
                        primary={tm.homeKit.primary}
                        secondary={tm.homeKit.secondary}
                        size={26}
                      />
                      <span className="font-semibold text-white">{tm.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-sky-300">
                    {tm.isNational ? 'National Team' : 'Pro Club'}
                  </td>
                  <td className="py-3 px-4 text-slate-400">
                    {tm.city}, {tm.country}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-bold text-white">
                    {tm.prestige} OVR
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 3. ACTIVE TOURNAMENT STANDINGS */}
      {subTab === 'TOURNAMENT' && (
        <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-display font-bold text-white">{save.tournament.name}</h3>
              <p className="text-xs text-slate-400">
                Tier {save.tournament.tier} · {save.tournament.format.replace('_', ' ')}
              </p>
            </div>
            <button
              onClick={onNavigateCompetitions}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg"
            >
              Open Competition Hub
            </button>
          </div>

          {save.tournament.standings.length > 0 ? (
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-2">#</th>
                  <th className="py-2">Team</th>
                  <th className="py-2 text-right">W</th>
                  <th className="py-2 text-right">L</th>
                  <th className="py-2 text-right">Sets</th>
                  <th className="py-2 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono-tabular">
                {sortGroupStandings(save.tournament.standings).map((r, idx) => {
                  const tm = findTeamById(r.teamId);
                  return (
                    <tr key={`${r.group}_${r.teamId}`} className="text-slate-200">
                      <td className="py-2.5">{idx + 1}</td>
                      <td className="py-2.5 font-sans flex items-center gap-2">
                        <TeamCrestSvg
                          shortCode={tm.shortCode}
                          primary={tm.homeKit.primary}
                          secondary={tm.homeKit.secondary}
                          size={22}
                        />
                        <span className="text-white font-medium">{tm.name}</span>
                      </td>
                      <td className="py-2.5 text-right">{r.wins}</td>
                      <td className="py-2.5 text-right">{r.losses}</td>
                      <td className="py-2.5 text-right">
                        {r.setsFor}–{r.setsAgainst}
                      </td>
                      <td className="py-2.5 text-right text-sky-300 font-bold">{r.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-6 text-center bg-[#08101E] rounded-lg border border-white/10 space-y-2">
              <div className="text-sm font-semibold text-white">
                {save.tournament.active
                  ? 'Knockout Bracket Active'
                  : 'No Active League Table Yet'}
              </div>
              <p className="text-xs text-slate-400">
                Start a League, Group + Knockout, or World Cup in Competitions to track live tables.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 4. ACTIVE PLAYERS & PRIVATE ROOM LOBBIES */}
      {subTab === 'FRIENDS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {globalCombined.map((fr, idx) => {
            const isSelf = fr.playerId === userPlayerId;
            return (
              <div
                key={fr.playerId}
                className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
                  isSelf
                    ? 'bg-sky-500/15 border-sky-400'
                    : 'bg-[#0D182C] border-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#08101E] border border-white/15 flex items-center justify-center font-mono-tabular font-bold text-amber-300 text-xs">
                    #{idx + 1}
                  </div>
                  <div>
                    <div className="text-sm font-display font-bold text-white">
                      {fr.name}
                      {isSelf ? ' (You)' : ''}
                    </div>
                    <div className="text-[11px] font-mono-tabular text-amber-300">
                      Private Room Lobby: {fr.roomCode}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className="text-sm font-bold text-white">{fr.rp} RP</div>
                  <div className="text-[11px] text-sky-300">
                    {fr.ovr} OVR · {fr.wins}W–{fr.losses}L
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. PERSONAL STATISTICS & MATCH HISTORY */}
      {subTab === 'PERSONAL' && (
        <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xl font-display font-bold text-white">
              Personal Career & Online Records
            </h3>
            <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-lg border border-white/10">
              {(
                [
                  ['offline', 'Offline & Career'],
                  ['onlineVerified', 'Verified Online'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setRecordsScope(key)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    recordsScope === key
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const rec = save.records[recordsScope];
            const stats = [
              { label: 'Matches', val: rec.matchesPlayed },
              { label: 'Wins', val: rec.matchesWon },
              { label: 'Best Streak', val: rec.longestWinStreak },
              { label: 'Max Kills', val: rec.mostKillsInMatch },
              { label: 'Max Blocks', val: rec.mostBlocksInMatch },
              { label: 'Max Aces', val: rec.mostAcesInMatch },
              { label: 'Cups Won', val: rec.tournamentsWon },
              { label: 'Leagues Won', val: rec.leagueTitlesWon },
            ];
            return (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {stats.map((st) => (
                  <div
                    key={st.label}
                    className="p-3 bg-[#08101E] border border-white/10 rounded-lg text-center"
                  >
                    <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                      {st.val}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{st.label}</div>
                  </div>
                ))}
              </div>
            );
          })()}

          {/* Interactive Match History List + Court Activity Heatmap Details */}
          <div className="space-y-4 pt-3 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-lg font-display font-bold text-white">
                  Match History & Court Activity Details
                </h4>
                <p className="text-xs text-slate-400">
                  Select a match below to inspect player hits, spikes, and digs on the D3 court heatmap
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setSubTab('MATCH_HISTORY');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#08101E] hover:bg-[#11223E] border border-sky-400/35 text-xs font-semibold text-sky-300 whitespace-nowrap shrink-0 transition-colors"
              >
                Open Full Match History View
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {displayHistory.slice(0, 8).map((m) => {
                const isSelected = activeMatchRecord?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setSelectedMatchId(m.id);
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors flex items-center justify-between text-xs ${
                      isSelected
                        ? 'bg-[#102242] border-sky-400'
                        : 'bg-[#08101E] border-white/10 hover:border-sky-400/40'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-white truncate">
                        {m.homeTeamCode} vs {m.awayTeamCode}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {m.mode} · {isSelected ? 'Viewing Heatmap' : 'Inspect Details'}
                      </div>
                    </div>
                    <span
                      className={`font-mono-tabular font-bold text-sm shrink-0 ${
                        m.userWon ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {m.setsScore[0]}–{m.setsScore[1]}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeMatchRecord && (
              <MatchCourtHeatmapD3
                record={activeMatchRecord}
                save={save}
                onLaunchRecommendedDrill={onLaunchRecommendedDrill}
                onOpenReplayStudio={onOpenReplayStudio}
              />
            )}
          </div>
        </div>
      )}

      {/* 6. DEDICATED MATCH HISTORY & D3 COURT ACTIVITY HEATMAP VIEW */}
      {subTab === 'MATCH_HISTORY' && (
        <div className="space-y-4">
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xl font-display font-bold text-white">
                  Match History Archive & Player Court Heatmap
                </h3>
                <p className="text-xs text-slate-400">
                  Interactive D3 kernel density & FIVB 6-zone breakdown of hits, spikes, and digs on court
                </p>
              </div>
              <div className="text-xs font-mono-tabular text-slate-300">
                {save.matchHistory.length > 0
                  ? `${save.matchHistory.length} Logged Matches`
                  : 'Club Archive Preview · Play a match to log live court telemetry'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {displayHistory.slice(0, 12).map((m) => {
                const isSelected = activeMatchRecord?.id === m.id;
                const dateLabel = Number.isFinite(Date.parse(m.dateIso))
                  ? new Date(m.dateIso).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'Recent';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setSelectedMatchId(m.id);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#102242] border-amber-400'
                        : 'bg-[#08101E] border-white/10 hover:border-sky-400/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {m.homeTeamCode} vs {m.awayTeamCode}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {m.mode} · {dateLabel}
                      </div>
                    </div>
                    <div className="text-right font-mono-tabular shrink-0">
                      <div
                        className={`text-sm font-bold ${
                          m.userWon ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {m.setsScore[0]}–{m.setsScore[1]}
                      </div>
                      <div className="text-[10px] text-sky-300">
                        {m.userWon ? 'WIN' : 'LOSS'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeMatchRecord && (
            <MatchCourtHeatmapD3
              record={activeMatchRecord}
              save={save}
              onLaunchRecommendedDrill={onLaunchRecommendedDrill}
              onOpenReplayStudio={onOpenReplayStudio}
            />
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 11. REWARDS PAGE — DAILY CHALLENGES, WEEKLY OBJECTIVES, TROPHIES & UNLOCKS
// ============================================================================

export interface RewardsChallengesPageProps {
  save: SaveFileSchema;
  onUpdateSave: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onLaunchDailyChallenge: (challenge: DailyChallengeSpec) => void;
  onClaimToast: (headline: string, detail: string) => void;
}

export const RewardsChallengesPage: React.FC<RewardsChallengesPageProps> = ({
  save,
  onUpdateSave,
  onLaunchDailyChallenge,
  onClaimToast,
}) => {
  const todayKey = getLocalDateKey();
  const dailyList = getDailyChallengesForDate(todayKey);
  const completedToday = save.career.completedDailyByDate[todayKey] ?? [];
  const accountLevel = getAccountLevelInfo(save.account.totalXp);

  const weeklyObjectives = [
    {
      id: 'wk_matches_3',
      title: 'Complete 3 Full Matches',
      current: save.records.offline.matchesPlayed + save.records.onlineVerified.matchesPlayed,
      target: 3,
      rewardVP: 150,
      icon: 'sports_volleyball',
    },
    {
      id: 'wk_drills_3',
      title: 'Clear 3 Training Academy Drills',
      current: save.completedDrills.length,
      target: 3,
      rewardVP: 140,
      icon: 'fitness_center',
    },
    {
      id: 'wk_wins_2',
      title: 'Win 2 Competitive Matches',
      current: save.records.offline.matchesWon + save.records.onlineVerified.matchesWon,
      target: 2,
      rewardVP: 180,
      icon: 'emoji_events',
    },
    {
      id: 'wk_eval_1',
      title: 'Log a Coach Skill Evaluation',
      current: Math.max(0, (save.academyHandbook?.evaluationHistory?.length ?? 1) - 1),
      target: 1,
      rewardVP: 120,
      icon: 'fact_check',
    },
  ];

  const claimedWeekly = save.account.claimedWeeklyIds ?? [];

  const handleClaimWeekly = (id: string, title: string, rewardVP: number) => {
    soundEngine.playMenuClick();
    onUpdateSave((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        volleyPoints: prev.career.volleyPoints + rewardVP,
      },
      account: {
        ...prev.account,
        claimedWeeklyIds: [...(prev.account.claimedWeeklyIds ?? []), id],
      },
    }));
    onClaimToast('Weekly Objective Claimed', `${title} · +${rewardVP} VP`);
  };

  return (
    <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
      {/* Header & Account Level Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center bg-[#0D182C] border border-sky-400/25 rounded-2xl p-5">
        <div className="lg:col-span-7 flex items-center gap-4">
          <LevelShieldBadge level={accountLevel.level} size="lg" />
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="text-xs text-sky-300">
              {save.account.equippedTitle} · Badge: {save.account.equippedBadge}
            </div>
            <h1 className="text-3xl font-display font-bold text-white leading-none">
              REWARDS & CHALLENGES
            </h1>
            <div className="h-2.5 bg-[#071020] rounded-sm overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                style={{ width: `${accountLevel.progressPct}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-tabular">
              Level {accountLevel.level} ({accountLevel.currentLevelXp}/{accountLevel.nextLevelXp} XP)
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-3 gap-3 text-center font-mono-tabular">
          <div className="p-3 bg-[#08101E] border border-white/10 rounded-xl">
            <div className="text-xl font-display font-bold text-amber-300">
              {save.career.volleyPoints}
            </div>
            <div className="text-[11px] font-sans text-slate-400">Volley Points</div>
          </div>
          <div className="p-3 bg-[#08101E] border border-white/10 rounded-xl">
            <div className="text-xl font-display font-bold text-sky-300">
              {completedToday.length}/3
            </div>
            <div className="text-[11px] font-sans text-slate-400">Daily Sweep</div>
          </div>
          <div className="p-3 bg-[#08101E] border border-white/10 rounded-xl">
            <div className="text-xl font-display font-bold text-emerald-300">
              {save.account.unlockedRewardIds.length}/{REWARDS_CATALOG.length}
            </div>
            <div className="text-[11px] font-sans text-slate-400">Unlocked</div>
          </div>
        </div>
      </div>

      {/* Daily Challenges (3 Playable Cards) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-display font-bold text-white">Daily Court Challenges</h2>
          <span className="text-xs text-amber-300 font-mono-tabular">
            3/3 Sweep Bonus: +{DAILY_SWEEP_BONUS_VP} VP
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {dailyList.map((ch) => {
            const done = completedToday.includes(ch.id);
            return (
              <div
                key={ch.id}
                className="bg-[#0D182C] border border-sky-400/20 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div className="relative h-36">
                  <VisualPhoto
                    src={getChallengePhoto(ch.visualKey)}
                    alt={ch.title}
                    className="w-full h-full"
                    scrim="bottom"
                  />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-amber-300 font-mono-tabular">
                        +{ch.rewardVP} VP · +{ch.rewardXP} XP
                      </div>
                      <h3 className="text-lg font-display font-bold text-white leading-tight">
                        {ch.title}
                      </h3>
                    </div>
                    {done && (
                      <MaterialIcon
                        name="verified"
                        className="text-[22px] text-emerald-400"
                        filled
                      />
                    )}
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-300 line-clamp-1">{ch.shortLabel}</span>
                  <button
                    onClick={() => onLaunchDailyChallenge(ch)}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors shrink-0 ${
                      done
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {done ? 'Replay' : 'Play'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weekly Objectives */}
      <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
        <h2 className="text-xl font-display font-bold text-white">Weekly Objectives</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {weeklyObjectives.map((obj) => {
            const pct = Math.min(100, Math.round((obj.current / obj.target) * 100));
            const ready = obj.current >= obj.target;
            const claimed = claimedWeekly.includes(obj.id);
            return (
              <div
                key={obj.id}
                className="p-4 bg-[#08101E] border border-white/10 rounded-xl flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
                    <MaterialIcon name={obj.icon} className="text-[20px]" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-white truncate">{obj.title}</span>
                      <span className="font-mono-tabular text-slate-400 ml-2">
                        {Math.min(obj.current, obj.target)}/{obj.target}
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#0D182C] rounded-sm overflow-hidden">
                      <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <button
                  disabled={!ready || claimed}
                  onClick={() => handleClaimWeekly(obj.id, obj.title, obj.rewardVP)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono-tabular font-semibold shrink-0 transition-colors ${
                    claimed
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                      : ready
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {claimed ? 'Claimed' : `+${obj.rewardVP} VP`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Achievements, Trophies & Unlockable Cosmetics */}
      <div className="bg-[#0D182C] border border-sky-400/20 rounded-xl p-5 space-y-4">
        <h2 className="text-xl font-display font-bold text-white">
          Trophies, Titles & Unlockables
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {REWARDS_CATALOG.map((rw) => {
            const unlocked = save.account.unlockedRewardIds.includes(rw.id);
            const isEquipped =
              save.account.equippedTitle === rw.title ||
              save.account.equippedBadge === rw.title;

            return (
              <div
                key={rw.id}
                className={`p-3.5 rounded-xl border flex flex-col justify-between space-y-3 ${
                  unlocked
                    ? 'bg-[#102240] border-amber-400/45'
                    : 'bg-[#08101E] border-white/10 opacity-70'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-sky-300">
                    <span>{rw.category}</span>
                    <MaterialIcon
                      name={unlocked ? 'emoji_events' : 'lock'}
                      className={`text-[15px] ${unlocked ? 'text-amber-400' : 'text-slate-500'}`}
                    />
                  </div>
                  <div className="text-sm font-display font-bold text-white leading-tight">
                    {rw.title}
                  </div>
                  <div className="text-[11px] text-slate-400">{rw.conditionLabel}</div>
                </div>

                {unlocked && (rw.category === 'Title' || rw.category === 'Badge') ? (
                  <button
                    onClick={() =>
                      onUpdateSave((prev) => ({
                        ...prev,
                        account: {
                          ...prev.account,
                          equippedTitle:
                            rw.category === 'Title' ? rw.title : prev.account.equippedTitle,
                          equippedBadge:
                            rw.category === 'Badge' ? rw.title : prev.account.equippedBadge,
                        },
                      }))
                    }
                    className={`w-full py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      isEquipped
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                    }`}
                  >
                    {isEquipped ? 'Equipped' : 'Equip'}
                  </button>
                ) : (
                  <div className="text-[11px] font-semibold text-amber-300">
                    {unlocked ? 'Unlocked' : 'Locked'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 12. SHOP PAGE — COSMETIC UNIFORMS, SHOES, ACCESSORIES, COURT & CELEBRATIONS
// ============================================================================

export type ShopCategory = 'UNIFORMS' | 'SHOES' | 'ACCESSORIES' | 'COURTS' | 'CELEBRATIONS';

interface ShopCatalogItem {
  id: string;
  category: ShopCategory;
  equipKey: keyof EquippedCosmeticsState;
  name: string;
  subtitle: string;
  priceVP: number;
  icon: string;
  accentHex: string;
  secondaryHex: string;
  kitPatch?: Partial<KitColors>;
  kneePadsValue?: boolean;
}

const SHOP_CATALOG: ShopCatalogItem[] = [
  // Uniforms
  {
    id: 'uni_pro_home',
    category: 'UNIFORMS',
    equipKey: 'uniformId',
    name: 'Titans Electric Home',
    subtitle: 'Official Navy & Cyan Match Kit',
    priceVP: 0,
    icon: 'checkroom',
    accentHex: '#0284C7',
    secondaryHex: '#38BDF8',
    kitPatch: { primary: '#0284C7', secondary: '#38BDF8', shorts: '#0F172A' },
  },
  {
    id: 'uni_midnight_gold',
    category: 'UNIFORMS',
    equipKey: 'uniformId',
    name: 'Championship Gold Edition',
    subtitle: 'Obsidian & Gold Trim Jersey',
    priceVP: 180,
    icon: 'checkroom',
    accentHex: '#1E293B',
    secondaryHex: '#F59E0B',
    kitPatch: { primary: '#1E293B', secondary: '#F59E0B', shorts: '#090D16' },
  },
  {
    id: 'uni_tokyo_crimson',
    category: 'UNIFORMS',
    equipKey: 'uniformId',
    name: 'Tokyo Blaze Alternate',
    subtitle: 'Crimson Strike Pro Kit',
    priceVP: 220,
    icon: 'checkroom',
    accentHex: '#DC2626',
    secondaryHex: '#FDE047',
    kitPatch: { primary: '#DC2626', secondary: '#FDE047', shorts: '#18181B' },
  },
  {
    id: 'uni_emerald_pulse',
    category: 'UNIFORMS',
    equipKey: 'uniformId',
    name: 'Rio Emerald Tour Kit',
    subtitle: 'Vibrant Tour Green & Gold',
    priceVP: 200,
    icon: 'checkroom',
    accentHex: '#059669',
    secondaryHex: '#FACC15',
    kitPatch: { primary: '#059669', secondary: '#FACC15', shorts: '#064E3B' },
  },
  // Court Shoes
  {
    id: 'shoe_aero_white',
    category: 'SHOES',
    equipKey: 'shoesId',
    name: 'AeroLeap Pro White',
    subtitle: 'Lightweight gum-sole court grip',
    priceVP: 0,
    icon: 'steps',
    accentHex: '#F8FAFC',
    secondaryHex: '#38BDF8',
    kitPatch: { shoes: '#F8FAFC' },
  },
  {
    id: 'shoe_volt_surge',
    category: 'SHOES',
    equipKey: 'shoesId',
    name: 'Volt Surge Mid-Top',
    subtitle: 'High-visibility neon court shoes',
    priceVP: 140,
    icon: 'steps',
    accentHex: '#FACC15',
    secondaryHex: '#0F172A',
    kitPatch: { shoes: '#FACC15' },
  },
  {
    id: 'shoe_crimson_fly',
    category: 'SHOES',
    equipKey: 'shoesId',
    name: 'SkyStrike Crimson Carbon',
    subtitle: 'Carbon plate jump-return sole',
    priceVP: 165,
    icon: 'steps',
    accentHex: '#EF4444',
    secondaryHex: '#FFFFFF',
    kitPatch: { shoes: '#EF4444' },
  },
  {
    id: 'shoe_cyber_cyan',
    category: 'SHOES',
    equipKey: 'shoesId',
    name: 'HyperWave Cyan Pro',
    subtitle: 'Signature setter agility low-top',
    priceVP: 150,
    icon: 'steps',
    accentHex: '#06B6D4',
    secondaryHex: '#E0F2FE',
    kitPatch: { shoes: '#06B6D4' },
  },
  // Accessories
  {
    id: 'acc_kneepad_pro',
    category: 'ACCESSORIES',
    equipKey: 'accessoryId',
    name: 'Pro Impact Knee Pads',
    subtitle: 'FIVB contoured defensive protection',
    priceVP: 0,
    icon: 'shield',
    accentHex: '#38BDF8',
    secondaryHex: '#0F172A',
    kneePadsValue: true,
  },
  {
    id: 'acc_sleek_nokneepad',
    category: 'ACCESSORIES',
    equipKey: 'accessoryId',
    name: 'Minimalist Compression Fit',
    subtitle: 'Clean bare-knee opposite/beach look',
    priceVP: 90,
    icon: 'bolt',
    accentHex: '#F59E0B',
    secondaryHex: '#1E293B',
    kneePadsValue: false,
  },
  {
    id: 'acc_captain_band',
    category: 'ACCESSORIES',
    equipKey: 'accessoryId',
    name: 'Floor Captain Sleeve Pack',
    subtitle: 'Pro compression & knee guard trim',
    priceVP: 130,
    icon: 'military_tech',
    accentHex: '#A855F7',
    secondaryHex: '#F3E8FF',
    kneePadsValue: true,
  },
  // Court Cosmetics
  {
    id: 'court_olympic_maple',
    category: 'COURTS',
    equipKey: 'courtThemeId',
    name: 'Standard Arena Finish',
    subtitle: 'Classic FIVB championship lines',
    priceVP: 0,
    icon: 'grid_on',
    accentHex: '#D97706',
    secondaryHex: '#0284C7',
  },
  {
    id: 'court_high_contrast',
    category: 'COURTS',
    equipKey: 'courtThemeId',
    name: 'Broadcast High-Contrast',
    subtitle: 'Crisp luminous court boundary trim',
    priceVP: 110,
    icon: 'contrast',
    accentHex: '#38BDF8',
    secondaryHex: '#F8FAFC',
  },
  // Celebrations
  {
    id: 'cel_fist_pump',
    category: 'CELEBRATIONS',
    equipKey: 'celebrationId',
    name: 'Team Huddle Fist Pump',
    subtitle: 'Classic rally point celebration',
    priceVP: 0,
    icon: 'celebration',
    accentHex: '#38BDF8',
    secondaryHex: '#F59E0B',
  },
  {
    id: 'cel_sky_point',
    category: 'CELEBRATIONS',
    equipKey: 'celebrationId',
    name: 'Ace Sky Salute',
    subtitle: 'Signature service ace celebration',
    priceVP: 145,
    icon: 'auto_awesome',
    accentHex: '#F59E0B',
    secondaryHex: '#FEF08A',
  },
  {
    id: 'cel_roof_roar',
    category: 'CELEBRATIONS',
    equipKey: 'celebrationId',
    name: 'Monster Block Roar',
    subtitle: 'Front-row shutdown celebration',
    priceVP: 160,
    icon: 'local_fire_department',
    accentHex: '#10B981',
    secondaryHex: '#A7F3D0',
  },
];

export interface CosmeticsShopPageProps {
  save: SaveFileSchema;
  onUpdateSave: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onShopToast: (headline: string, detail: string) => void;
}

export const CosmeticsShopPage: React.FC<CosmeticsShopPageProps> = ({
  save,
  onUpdateSave,
  onShopToast,
}) => {
  const [category, setCategory] = useState<ShopCategory>('UNIFORMS');

  const ownedIds = save.account.ownedShopItemIds ?? [];
  const equipped = save.account.equippedCosmetics ?? {
    uniformId: 'uni_pro_home',
    shoesId: 'shoe_aero_white',
    accessoryId: 'acc_kneepad_pro',
    courtThemeId: 'court_olympic_maple',
    celebrationId: 'cel_fist_pump',
  };

  const applyCosmeticSideEffects = (prev: SaveFileSchema, item: ShopCatalogItem): SaveFileSchema => {
    const clubId = prev.career.clubTeamId || DEFAULT_TEAMS[0].id;
    const baseTeam = DEFAULT_TEAMS.find((t) => t.id === clubId) ?? DEFAULT_TEAMS[0];
    const currentKit = prev.customKits[clubId] ?? baseTeam.homeKit;
    const nextCustomKits = item.kitPatch
      ? {
          ...prev.customKits,
          [clubId]: { ...currentKit, ...item.kitPatch },
        }
      : prev.customKits;

    const nextCareer =
      typeof item.kneePadsValue === 'boolean'
        ? {
            ...prev.career,
            athlete: { ...prev.career.athlete, kneePads: item.kneePadsValue },
          }
        : prev.career;

    const nextSettings =
      item.category === 'COURTS'
        ? {
            ...prev.settings,
            highContrastLines: item.id === 'court_high_contrast',
          }
        : prev.settings;

    return {
      ...prev,
      customKits: nextCustomKits,
      career: nextCareer,
      settings: nextSettings,
    };
  };

  const handlePurchaseOrEquip = (item: ShopCatalogItem) => {
    const isOwned = ownedIds.includes(item.id) || item.priceVP === 0;
    if (isOwned) {
      soundEngine.playMenuClick();
      onUpdateSave((prev) => {
        const nextWithEquip: SaveFileSchema = {
          ...prev,
          account: {
            ...prev.account,
            equippedCosmetics: {
              ...(prev.account.equippedCosmetics ?? equipped),
              [item.equipKey]: item.id,
            },
          },
        };
        return applyCosmeticSideEffects(nextWithEquip, item);
      });
      onShopToast('Equipped Cosmetic', item.name);
      return;
    }

    if (save.career.volleyPoints < item.priceVP) {
      onShopToast('Insufficient Volley Points', `Play matches or challenges to earn ${item.priceVP} VP`);
      return;
    }

    soundEngine.playMenuClick();
    onUpdateSave((prev) => {
      const nextOwned = Array.from(new Set([...(prev.account.ownedShopItemIds ?? []), item.id]));
      const nextState: SaveFileSchema = {
        ...prev,
        career: {
          ...prev.career,
          volleyPoints: prev.career.volleyPoints - item.priceVP,
        },
        account: {
          ...prev.account,
          ownedShopItemIds: nextOwned,
          equippedCosmetics: {
            ...(prev.account.equippedCosmetics ?? equipped),
            [item.equipKey]: item.id,
          },
        },
      };
      return applyCosmeticSideEffects(nextState, item);
    });
    onShopToast('Cosmetic Unlocked & Equipped', `${item.name} · -${item.priceVP} VP`);
  };

  const itemsInTab = SHOP_CATALOG.filter((it) => it.category === category);

  return (
    <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
      {/* Header & Earned VP Balance */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
            <MaterialIcon name="storefront" className="text-[22px]" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold text-white leading-none">
              PRO GEAR & COSMETICS SHOP
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              100% Cosmetic · Earned through gameplay · Zero pay-to-win stats
            </p>
          </div>
        </div>

        <div className="px-4 py-2.5 rounded-xl bg-[#0D182C] border border-amber-400/40 flex items-center gap-2.5">
          <MaterialIcon name="toll" className="text-[20px] text-amber-400" filled />
          <span className="font-mono-tabular text-lg font-bold text-white">
            {save.career.volleyPoints}
          </span>
          <span className="text-xs text-amber-300 font-semibold">VP</span>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto p-1 bg-[#08101E] rounded-xl border border-white/10">
        {(
          [
            ['UNIFORMS', 'checkroom', 'Uniforms'],
            ['SHOES', 'steps', 'Court Shoes'],
            ['ACCESSORIES', 'shield', 'Accessories'],
            ['COURTS', 'grid_on', 'Court Cosmetics'],
            ['CELEBRATIONS', 'celebration', 'Celebrations'],
          ] as const
        ).map(([cat, icon, label]) => (
          <button
            key={cat}
            onClick={() => {
              soundEngine.playMenuClick();
              setCategory(cat);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors ${
              category === cat ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <MaterialIcon name={icon} className="text-[17px]" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {itemsInTab.map((item) => {
          const isOwned = ownedIds.includes(item.id) || item.priceVP === 0;
          const isEquipped = equipped[item.equipKey] === item.id;
          const canAfford = save.career.volleyPoints >= item.priceVP;

          return (
            <div
              key={item.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 transition-all ${
                isEquipped
                  ? 'bg-[#102445] border-amber-400 shadow-lg'
                  : 'bg-[#0D182C] border-sky-400/20 hover:border-sky-400/45'
              }`}
            >
              {/* Visual Preview Box */}
              <div className="h-36 rounded-xl bg-[#071020] border border-white/10 flex items-center justify-center relative overflow-hidden">
                {item.category === 'UNIFORMS' && item.kitPatch ? (
                  <JerseyKitPreviewSvg
                    kit={{
                      primary: item.kitPatch.primary ?? '#0284C7',
                      secondary: item.kitPatch.secondary ?? '#38BDF8',
                      shorts: item.kitPatch.shorts ?? '#0F172A',
                      liberoPrimary: '#F59E0B',
                      shoes: '#FFFFFF',
                    }}
                    number={save.career.athlete.jerseyNumber}
                    size={90}
                  />
                ) : (
                  <div
                    className="w-20 h-20 rounded-2xl flex items-center justify-center border-2 shadow-lg"
                    style={{
                      backgroundColor: `${item.accentHex}28`,
                      borderColor: item.accentHex,
                    }}
                  >
                    <MaterialIcon
                      name={item.icon}
                      className="text-[38px]"
                      filled
                    />
                  </div>
                )}

                {isEquipped && (
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-bold">
                    EQUIPPED
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <h3 className="text-lg font-display font-bold text-white leading-tight">
                  {item.name}
                </h3>
                <p className="text-xs text-slate-400">{item.subtitle}</p>
              </div>

              <button
                onClick={() => handlePurchaseOrEquip(item)}
                className={`w-full py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors font-mono-tabular ${
                  isEquipped
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : isOwned
                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 font-sans'
                    : canAfford
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-white/5 text-slate-400 border border-white/10'
                }`}
              >
                {isEquipped ? (
                  <>
                    <MaterialIcon name="check_circle" className="text-[16px]" filled />
                    <span className="font-sans">Equipped</span>
                  </>
                ) : isOwned ? (
                  <span className="font-sans">Equip Item</span>
                ) : (
                  <>
                    <MaterialIcon name="toll" className="text-[16px]" />
                    <span>Unlock · {item.priceVP} VP</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
