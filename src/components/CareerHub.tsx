import React, { useEffect, useState } from 'react';
import {
  DAILY_SWEEP_BONUS_VP,
  formatCountdownHMS,
  getDailyChallengesForDate,
  getLocalDateKey,
  getSecondsUntilNextDailyReset,
} from '../engine/DailyChallenges';
import {
  computeAttributeUpgradeCost,
  computeCareerRank,
  getAccountLevelInfo,
  getSkillCategory,
  isEligibleForNationalTeam,
  NATIONAL_TEAMS,
} from '../engine/ProgressionSystem';
import {
  createSkillSnapshot,
  createStarterCareerAthlete,
  generateCareerSchedule,
  recordCareerSkillSnapshot,
} from '../engine/SaveManager';
import {
  BODY_BUILD_CATALOG,
  computeOverallRating,
  DEFAULT_TEAMS,
  EYE_COLOR_PALETTE,
  FACE_PRESET_CATALOG,
  HAIR_COLOR_PALETTE,
  HAIR_STYLE_CATALOG,
  SKIN_TONE_PALETTE,
} from '../engine/TeamsData';
import {
  AccountProgressionState,
  BodyBuildPreset,
  CareerState,
  DailyChallengeSpec,
  DrillId,
  FacePresetId,
  HairStyle,
  PlayerAttributes,
  PlayerRole,
} from '../engine/Types';
import {
  CircularOvrGauge,
  GAME_IMAGES,
  getChallengePhoto,
  JerseyKitPreviewSvg,
  LevelShieldBadge,
  TeamCrestSvg,
  VisualPhoto,
} from './VisualAssets';
import { resolveDisplayMatchHistory } from '../engine/CourtActivityAnalytics';
import { MatchCourtHeatmapD3 } from './MatchCourtHeatmapD3';
import { AthletePerformanceDashboard } from './AthletePerformanceDashboard';
import { PlayerShowcase3D } from './PlayerShowcase3D';
import { ReplayStudio } from './ReplayStudio';
import { createDefaultSaveFile } from '../engine/SaveManager';
import { SaveFileSchema, TeamSpec } from '../engine/Types';

interface CareerHubProps {
  career: CareerState;
  account: AccountProgressionState;
  save?: SaveFileSchema;
  findTeamById?: (teamId: string) => TeamSpec;
  onUpdateCareer: (next: CareerState) => void;
  onPlayCareerMatch: (opponentTeamId: string, isHome: boolean, isNational?: boolean) => void;
  onLaunchCareerTraining: (drillId?: DrillId) => void;
  onLaunchDailyChallenge: (challenge: DailyChallengeSpec, autoCreatedCareer?: CareerState) => void;
}

type CareerSubTab =
  | 'season_daily'
  | 'match_history'
  | 'replay_studio'
  | 'performance'
  | 'attributes'
  | 'club'
  | 'national';

const ATTRIBUTE_LABELS: Array<{ key: keyof PlayerAttributes; label: string }> = [
  { key: 'servingPower', label: 'Serving Power' },
  { key: 'servingAccuracy', label: 'Serving Accuracy' },
  { key: 'passing', label: 'Passing' },
  { key: 'setting', label: 'Setting' },
  { key: 'spikingPower', label: 'Spiking' },
  { key: 'spikingAccuracy', label: 'Spike Precision' },
  { key: 'blocking', label: 'Blocking' },
  { key: 'digging', label: 'Digging' },
  { key: 'jumpReach', label: 'Jumping' },
  { key: 'movementSpeed', label: 'Speed' },
  { key: 'stamina', label: 'Stamina' },
  { key: 'tacticalAwareness', label: 'Tactical Awareness' },
  { key: 'reactionTime', label: 'Reaction Time' },
  { key: 'consistency', label: 'Consistency' },
];

export const CareerHub: React.FC<CareerHubProps> = ({
  career,
  account,
  save,
  findTeamById,
  onUpdateCareer,
  onPlayCareerMatch,
  onLaunchCareerTraining,
  onLaunchDailyChallenge,
}) => {
  const effectiveSave = save ?? { ...createDefaultSaveFile(), career, account };
  const [subTab, setSubTab] = useState<CareerSubTab>('season_daily');
  const careerHistoryList = resolveDisplayMatchHistory(effectiveSave);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string>(
    () => careerHistoryList[0]?.id ?? ''
  );
  const activeHistoryRecord =
    careerHistoryList.find((m) => m.id === selectedHistoryId) ?? careerHistoryList[0];
  const [firstName, setFirstName] = useState(career.athlete.firstName);
  const [lastName, setLastName] = useState(career.athlete.lastName);
  const [role, setRole] = useState<PlayerRole>(career.athlete.role);
  const [jerseyNumber, setJerseyNumber] = useState(career.athlete.jerseyNumber);
  const [heightMeters, setHeightMeters] = useState(career.athlete.heightMeters);
  const [hairStyle, setHairStyle] = useState<HairStyle>(career.athlete.hairStyle);
  const [facePreset, setFacePreset] = useState<FacePresetId>(
    career.athlete.facePreset ?? 'classic_oval'
  );
  const [bodyBuild, setBodyBuild] = useState<BodyBuildPreset>(
    career.athlete.bodyBuild ?? 'balanced_pro'
  );
  const [skinToneHex, setSkinToneHex] = useState<string>(career.athlete.skinHex);
  const [hairColorHex, setHairColorHex] = useState<string>(career.athlete.hairHex);
  const [eyeColorHex, setEyeColorHex] = useState<string>(career.athlete.eyeHex ?? '#3B2314');
  const [clubId, setClubId] = useState(career.clubTeamId);

  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());
  const [resetSeconds, setResetSeconds] = useState(() => getSecondsUntilNextDailyReset());

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      setTodayKey(getLocalDateKey(now));
      setResetSeconds(getSecondsUntilNextDailyReset(now));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const dailyChallenges = getDailyChallengesForDate(todayKey);
  const completedToday = career.completedDailyByDate[todayKey] ?? [];
  const sweepClaimed = Boolean(career.dailySweepClaimedByDate[todayKey]);

  const club = DEFAULT_TEAMS.find((t) => t.id === career.clubTeamId) ?? DEFAULT_TEAMS[0];
  const natTeam =
    NATIONAL_TEAMS.find((t) => t.id === (career.nationalTeamId ?? 'nat_usa')) ?? NATIONAL_TEAMS[3];
  const ovr = computeOverallRating(career.athlete.attributes, career.athlete.role);
  const careerRank = computeCareerRank(career);
  const levelInfo = getAccountLevelInfo(account.totalXp);
  const nationalEligible = isEligibleForNationalTeam(career);

  const buildDraftAthlete = () => {
    const athlete = createStarterCareerAthlete(
      firstName.trim() || 'Alex',
      lastName.trim() || 'Carter',
      role,
      jerseyNumber,
      heightMeters
    );
    athlete.hairStyle = hairStyle;
    athlete.facePreset = facePreset;
    athlete.bodyBuild = bodyBuild;
    athlete.skinHex = skinToneHex;
    athlete.hairHex = hairColorHex;
    athlete.eyeHex = eyeColorHex;
    return athlete;
  };

  const buildSignedCareer = (): CareerState => {
    const athlete = buildDraftAthlete();
    const initialSnap = createSkillSnapshot(
      athlete.attributes,
      athlete.role,
      1,
      1,
      'S1 W1 · Signing Day'
    );
    return {
      ...career,
      created: true,
      athlete,
      clubTeamId: clubId,
      teamChemistry: 78,
      schedule: generateCareerSchedule(clubId, 'CLUB'),
      skillHistory: [initialSnap],
    };
  };

  if (!career.created) {
    return (
      <div className="max-w-6xl mx-auto py-6 px-6 space-y-6">
        {/* Pre-Contract Sub-Navigation: Athlete Creation + Live D3 Performance Radar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#0B1528] border border-white/10 rounded-lg">
            {(
              [
                ['season_daily', 'Create Athlete & Daily'],
                ['match_history', 'Match History'],
                ['replay_studio', 'Replay Studio'],
                ['performance', 'Athlete Performance'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSubTab(key)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  subTab === key
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              const signed = buildSignedCareer();
              onUpdateCareer(signed);
              setSubTab('performance');
            }}
            className="px-4 py-2 text-xs font-semibold bg-amber-500 text-slate-950 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            Sign Contract & View Career
          </button>
        </div>

        {subTab === 'match_history' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {careerHistoryList.slice(0, 8).map((m) => {
                const isSelected = activeHistoryRecord?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedHistoryId(m.id)}
                    className={`p-3 rounded-xl border text-left transition-colors flex items-center justify-between text-xs ${
                      isSelected
                        ? 'bg-[#102242] border-sky-400'
                        : 'bg-[#0B1528] border-white/10 hover:border-sky-400/40'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {m.homeTeamCode} vs {m.awayTeamCode}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{m.mode}</div>
                    </div>
                    <span
                      className={`font-mono-tabular font-bold text-sm ${
                        m.userWon ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {m.setsScore[0]}–{m.setsScore[1]}
                    </span>
                  </button>
                );
              })}
            </div>
            {activeHistoryRecord && (
              <MatchCourtHeatmapD3
                record={activeHistoryRecord}
                save={effectiveSave}
                onLaunchRecommendedDrill={(drillId) => {
                  const signed = buildSignedCareer();
                  onUpdateCareer(signed);
                  onLaunchCareerTraining(drillId);
                }}
                onOpenReplayStudio={() => setSubTab('replay_studio')}
              />
            )}
          </div>
        ) : subTab === 'replay_studio' ? (
          <ReplayStudio
            save={effectiveSave}
            findTeamById={findTeamById}
            onLaunchRecommendedDrill={(drillId) => {
              const signed = buildSignedCareer();
              onUpdateCareer(signed);
              onLaunchCareerTraining(drillId);
            }}
          />
        ) : subTab === 'performance' ? (
          <AthletePerformanceDashboard
            career={career}
            previewRole={role}
            onUpdateCareer={onUpdateCareer}
            onLaunchSkillDrill={(drillId) => {
              const signed = buildSignedCareer();
              onUpdateCareer(signed);
              onLaunchCareerTraining(drillId);
            }}
          />
        ) : (
          <>
            {/* Visual 3D Athlete Creation Hero */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 bg-[#0B1528] rounded-lg overflow-hidden border border-sky-500/20 p-4 flex flex-col justify-between min-h-[380px]">
                <PlayerShowcase3D
                  athlete={buildDraftAthlete()}
                  kit={(DEFAULT_TEAMS.find((t) => t.id === clubId) ?? DEFAULT_TEAMS[0]).homeKit}
                  className="w-full h-72"
                />
                <div className="pt-3 border-t border-white/10">
                  <div className="text-xs text-sky-300 font-medium">
                    {careerRank.title} · {heightMeters.toFixed(2)} m · {role}
                  </div>
                  <h2 className="text-2xl font-display font-bold text-white mt-0.5">
                    #{jerseyNumber} {firstName || 'Alex'} {lastName || 'Carter'}
                  </h2>
                  <div className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
                    71 OVR · +250 VP Signing Bonus · Original Athlete
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 bg-[#0B1528] border border-sky-500/20 rounded-lg p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h2 className="text-2xl font-display font-bold text-white">
                    Create Your Pro Athlete
                  </h2>
                  <CircularOvrGauge rating={71} size={64} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">First Name</label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Last Name</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Jersey Number</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={jerseyNumber}
                      onChange={(e) =>
                        setJerseyNumber(Math.max(1, Math.min(99, Number(e.target.value) || 1)))
                      }
                      className="w-full px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white font-mono-tabular"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Position</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as PlayerRole)}
                      className="w-full px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
                    >
                      <option value={PlayerRole.OUTSIDE_HITTER}>Outside Hitter (OH)</option>
                      <option value={PlayerRole.OPPOSITE}>Opposite (OPP)</option>
                      <option value={PlayerRole.SETTER}>Setter (S)</option>
                      <option value={PlayerRole.MIDDLE_BLOCKER}>Middle Blocker (MB)</option>
                      <option value={PlayerRole.LIBERO}>Libero (L)</option>
                      <option value={PlayerRole.DEFENSIVE_SPECIALIST}>Def. Specialist (DS)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Height ({heightMeters.toFixed(2)} m)
                    </label>
                    <input
                      type="range"
                      min={1.72}
                      max={2.12}
                      step={0.01}
                      value={heightMeters}
                      onChange={(e) => setHeightMeters(Number(e.target.value))}
                      className="w-full accent-sky-400 mt-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Starting Club</label>
                    <select
                      value={clubId}
                      onChange={(e) => setClubId(e.target.value)}
                      className="w-full px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
                    >
                      {DEFAULT_TEAMS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.shortCode})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Face Preset</label>
                    <select
                      value={facePreset}
                      onChange={(e) => setFacePreset(e.target.value as FacePresetId)}
                      className="w-full px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
                    >
                      {FACE_PRESET_CATALOG.map((fp) => (
                        <option key={fp.id} value={fp.id}>
                          {fp.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Body Proportions</label>
                    <select
                      value={bodyBuild}
                      onChange={(e) => setBodyBuild(e.target.value as BodyBuildPreset)}
                      className="w-full px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
                    >
                      {BODY_BUILD_CATALOG.map((bb) => (
                        <option key={bb.id} value={bb.id}>
                          {bb.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Hairstyle</label>
                    <select
                      value={hairStyle}
                      onChange={(e) => setHairStyle(e.target.value as HairStyle)}
                      className="w-full px-3 py-2 bg-[#060C18] border border-white/15 rounded-md text-xs text-white"
                    >
                      {HAIR_STYLE_CATALOG.map((hs) => (
                        <option key={hs.id} value={hs.id}>
                          {hs.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Skin Tone</label>
                    <div className="flex flex-wrap gap-1.5">
                      {SKIN_TONE_PALETTE.map((st) => (
                        <button
                          key={st.hex}
                          type="button"
                          onClick={() => setSkinToneHex(st.hex)}
                          title={st.label}
                          style={{ backgroundColor: st.hex }}
                          className={`w-6 h-6 rounded-full border-2 ${
                            skinToneHex === st.hex ? 'border-sky-400 scale-110' : 'border-white/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Hair & Eye Color</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {HAIR_COLOR_PALETTE.slice(0, 6).map((hc) => (
                        <button
                          key={hc.hex}
                          type="button"
                          onClick={() => setHairColorHex(hc.hex)}
                          title={hc.label}
                          style={{ backgroundColor: hc.hex }}
                          className={`w-6 h-6 rounded-full border-2 ${
                            hairColorHex === hc.hex
                              ? 'border-amber-400 scale-110'
                              : 'border-white/20'
                          }`}
                        />
                      ))}
                      <span className="text-slate-600 mx-0.5">|</span>
                      {EYE_COLOR_PALETTE.slice(0, 4).map((ec) => (
                        <button
                          key={ec.hex}
                          type="button"
                          onClick={() => setEyeColorHex(ec.hex)}
                          title={ec.label}
                          style={{ backgroundColor: ec.hex }}
                          className={`w-5 h-5 rounded-md border ${
                            eyeColorHex === ec.hex ? 'border-sky-300 scale-110' : 'border-white/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onUpdateCareer(buildSignedCareer())}
                  className="w-full py-2.5 text-sm font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors"
                >
                  Sign Contract & Enter Career
                </button>
              </div>
            </div>

        {/* Daily Challenges Available Immediately */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-display font-bold text-white">Daily Challenges</h3>
            <span className="text-xs font-mono-tabular text-slate-400">
              Reset {formatCountdownHMS(resetSeconds)} · Sweep +{DAILY_SWEEP_BONUS_VP} VP
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {dailyChallenges.map((dc) => (
              <div
                key={dc.id}
                className="bg-[#0B1528] border border-sky-500/20 rounded-lg overflow-hidden flex flex-col"
              >
                <VisualPhoto
                  src={getChallengePhoto(dc.visualKey)}
                  alt={dc.title}
                  className="h-36 w-full"
                  scrim="bottom"
                />
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-lg font-display font-bold text-white">{dc.title}</div>
                    <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                      {dc.shortLabel} · +{dc.rewardVP} VP
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const signed = buildSignedCareer();
                      onUpdateCareer(signed);
                      onLaunchDailyChallenge(dc, signed);
                    }}
                    className="w-full py-2 text-xs font-semibold bg-amber-500 text-slate-950 rounded-md hover:bg-amber-400 transition-colors"
                  >
                    Play Challenge
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
          </>
        )}
      </div>
    );
  }

  const nextFixture = career.schedule.find((m) => !m.played);
  const activePool = career.pathwayMode === 'NATIONAL' ? NATIONAL_TEAMS : DEFAULT_TEAMS;
  const nextOpponent = nextFixture
    ? activePool.find((t) => t.id === nextFixture.opponentTeamId) ?? DEFAULT_TEAMS[0]
    : null;

  const sortedStandings = DEFAULT_TEAMS.map((team) => ({
    team,
    rec: career.standings[team.id] ?? { wins: 0, losses: 0, setsFor: 0, setsAgainst: 0, points: 0 },
  })).sort((a, b) => b.rec.points - a.rec.points || b.rec.setsFor - a.rec.setsFor);

  const userStandingRank =
    sortedStandings.findIndex((s) => s.team.id === career.clubTeamId) + 1 || 1;

  return (
    <div className="max-w-6xl mx-auto py-6 px-6 space-y-6">
      {/* TOP ATHLETE VISUAL BANNER */}
      <div className="bg-[#0B1528] border border-sky-500/20 rounded-lg p-5 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-lg overflow-hidden border border-sky-400/30 shrink-0">
            <VisualPhoto
              src={GAME_IMAGES.careerAthlete}
              alt={career.athlete.lastName}
              className="w-full h-full"
              scrim="none"
            />
          </div>
          <div>
            <div className="text-xs text-sky-300 font-medium">
              Rank {careerRank.index}/11: {careerRank.title} · {club.name}
            </div>
            <h2 className="text-3xl font-display font-bold text-white leading-tight">
              #{career.athlete.jerseyNumber} {career.athlete.firstName} {career.athlete.lastName}
            </h2>
            <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
              {career.athlete.role} · {getSkillCategory(ovr)} · {career.volleyPoints} VP · Wins{' '}
              {career.careerTotals.matchesWon} · Chemistry {career.teamChemistry ?? 78}/99
            </div>
          </div>
        </div>

        <div className="flex items-center gap-5">
          <div className="flex items-center gap-3">
            <LevelShieldBadge level={levelInfo.level} size="sm" />
            <div className="w-32">
              <div className="flex justify-between text-[11px] font-mono-tabular text-slate-300">
                <span>{levelInfo.title}</span>
                <span>{levelInfo.progressPct}%</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-xs overflow-hidden mt-1">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${levelInfo.progressPct}%` }}
                />
              </div>
            </div>
          </div>
          <CircularOvrGauge rating={ovr} size={72} />
        </div>
      </div>

      {/* CAREER SUB-NAVIGATION */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0B1528] border border-white/10 rounded-lg overflow-x-auto">
          {(
            [
              ['season_daily', 'Season & Daily'],
              ['match_history', 'Match History'],
              ['replay_studio', 'Replay Studio'],
              ['performance', 'Athlete Performance'],
              ['attributes', 'Attributes & Customize'],
              ['club', 'My Club & Transfers'],
              ['national', 'National Team'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSubTab(key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === key
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onLaunchCareerTraining()}
            className="px-3.5 py-2 text-xs font-medium bg-[#0B1528] text-sky-300 border border-sky-400/25 rounded-md hover:border-sky-400 whitespace-nowrap"
          >
            Training (+60 VP)
          </button>
          {nextFixture && nextOpponent ? (
            <button
              onClick={() =>
                onPlayCareerMatch(
                  nextFixture.opponentTeamId,
                  nextFixture.isHome,
                  nextFixture.isNationalMatch
                )
              }
              className="px-4 py-2 text-xs font-semibold bg-amber-500 text-slate-950 rounded-md hover:bg-amber-400 whitespace-nowrap"
            >
              Play Match vs {nextOpponent.shortCode}
            </button>
          ) : (
            <button
              onClick={() => {
                const nextDraft: CareerState = {
                  ...career,
                  seasonNumber: career.seasonNumber + 1,
                  currentWeek: 1,
                  schedule: generateCareerSchedule(
                    career.pathwayMode === 'NATIONAL'
                      ? career.nationalTeamId ?? 'nat_usa'
                      : career.clubTeamId,
                    career.pathwayMode
                  ),
                };
                nextDraft.skillHistory = recordCareerSkillSnapshot(nextDraft, 'New Season');
                onUpdateCareer(nextDraft);
              }}
              className="px-4 py-2 text-xs font-semibold bg-amber-500 text-slate-950 rounded-md hover:bg-amber-400 whitespace-nowrap"
            >
              Start Season {career.seasonNumber + 1}
            </button>
          )}
        </div>
      </div>

      {/* 1A-0. MATCH HISTORY DETAILS & D3 COURT ACTIVITY HEATMAP */}
      {subTab === 'match_history' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {careerHistoryList.slice(0, 8).map((m) => {
              const isSelected = activeHistoryRecord?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedHistoryId(m.id)}
                  className={`p-3 rounded-xl border text-left transition-colors flex items-center justify-between text-xs ${
                    isSelected
                      ? 'bg-[#102242] border-amber-400'
                      : 'bg-[#0B1528] border-white/10 hover:border-sky-400/40'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-white">
                      {m.homeTeamCode} vs {m.awayTeamCode}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{m.mode}</div>
                  </div>
                  <span
                    className={`font-mono-tabular font-bold text-sm ${
                      m.userWon ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {m.setsScore[0]}–{m.setsScore[1]}
                  </span>
                </button>
              );
            })}
          </div>

          {activeHistoryRecord && (
            <MatchCourtHeatmapD3
              record={activeHistoryRecord}
              save={effectiveSave}
              onLaunchRecommendedDrill={(drillId) => onLaunchCareerTraining(drillId)}
              onOpenReplayStudio={() => setSubTab('replay_studio')}
            />
          )}
        </div>
      )}

      {/* 1A. REPLAY STUDIO (3D BROADCAST HIGHLIGHTS + 2D TACTICAL TELESTRATOR) */}
      {subTab === 'replay_studio' && (
        <ReplayStudio
          save={effectiveSave}
          findTeamById={findTeamById}
          onLaunchRecommendedDrill={(drillId) => onLaunchCareerTraining(drillId)}
        />
      )}

      {/* 1B. D3 ATHLETE PERFORMANCE DASHBOARD (12-SKILL RADAR + OVER-TIME TRAJECTORY) */}
      {subTab === 'performance' && (
        <AthletePerformanceDashboard
          career={career}
          onUpdateCareer={onUpdateCareer}
          onLaunchSkillDrill={(drillId) => onLaunchCareerTraining(drillId)}
        />
      )}

      {/* 1. SEASON HUB + DAILY CHALLENGES */}
      {subTab === 'season_daily' && (
        <div className="space-y-6">
          {/* DAILY CHALLENGES IMAGE CARDS */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-display font-bold text-white">
                Daily Challenges ({completedToday.length}/3 Completed)
              </h3>
              <div className="text-xs font-mono-tabular text-slate-300">
                Resets in {formatCountdownHMS(resetSeconds)} · 3/3 Sweep Bonus:{' '}
                <span className={sweepClaimed ? 'text-emerald-400' : 'text-amber-400'}>
                  {sweepClaimed ? 'Claimed' : `+${DAILY_SWEEP_BONUS_VP} VP`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {dailyChallenges.map((dc) => {
                const done = completedToday.includes(dc.id);
                return (
                  <div
                    key={dc.id}
                    className={`bg-[#0B1528] border rounded-lg overflow-hidden flex flex-col ${
                      done ? 'border-emerald-500/45' : 'border-sky-500/20'
                    }`}
                  >
                    <div className="relative h-36">
                      <VisualPhoto
                        src={getChallengePhoto(dc.visualKey)}
                        alt={dc.title}
                        className="w-full h-full"
                        scrim="bottom"
                      />
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between">
                        <div>
                          <div className="text-lg font-display font-bold text-white leading-none">
                            {dc.title}
                          </div>
                          <div className="text-[11px] text-slate-300 mt-1">{dc.shortLabel}</div>
                        </div>
                        <span className="text-xs font-mono-tabular font-bold text-amber-400">
                          +{dc.rewardVP} VP
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <span className="text-xs font-mono-tabular text-slate-400">
                        {dc.timeLimitSec}s · {dc.difficulty}
                      </span>
                      <button
                        onClick={() => onLaunchDailyChallenge(dc)}
                        className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          done
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                            : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        }`}
                      >
                        {done ? 'Completed · Replay' : 'Start Challenge'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* SEASON HUB: NEXT MATCH + OBJECTIVES + LEAGUE TABLE */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#0B1528] border border-sky-500/20 rounded-lg p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <div className="text-xs text-slate-400">Season {career.seasonNumber}</div>
                  <h3 className="text-xl font-display font-bold text-white">Season Hub</h3>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className="text-xs text-slate-400">Club Rank</div>
                  <div className="text-2xl font-display font-bold text-sky-300">
                    #{userStandingRank}
                  </div>
                </div>
              </div>

              {nextFixture && nextOpponent && (
                <div className="p-4 bg-[#060C18] border border-white/10 rounded-lg space-y-3">
                  <div className="text-xs text-slate-400">
                    Week {nextFixture.week} · {nextFixture.isNationalMatch ? 'International' : 'League'}
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TeamCrestSvg
                        shortCode={club.shortCode}
                        primary={club.homeKit.primary}
                        secondary={club.homeKit.secondary}
                        size={28}
                      />
                      <span className="font-display font-bold text-lg text-white">
                        {club.shortCode}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">VS</span>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-lg text-white">
                        {nextOpponent.shortCode}
                      </span>
                      <TeamCrestSvg
                        shortCode={nextOpponent.shortCode}
                        primary={nextOpponent.homeKit.primary}
                        secondary={nextOpponent.homeKit.secondary}
                        size={28}
                      />
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onPlayCareerMatch(
                        nextFixture.opponentTeamId,
                        nextFixture.isHome,
                        nextFixture.isNationalMatch
                      )
                    }
                    className="w-full py-2 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400"
                  >
                    Play Next Match
                  </button>
                </div>
              )}

              {/* Season Objectives Progress Bars */}
              <div className="space-y-2.5 text-xs">
                <div className="font-semibold text-slate-200">Season Objectives</div>
                {[
                  { label: 'Win 5 Matches', cur: career.careerTotals.matchesWon, max: 5 },
                  { label: 'Score 30 Kills', cur: career.careerTotals.kills, max: 30 },
                  { label: 'Record 10 Blocks', cur: career.careerTotals.blocks, max: 10 },
                ].map((obj) => (
                  <div key={obj.label} className="space-y-1">
                    <div className="flex justify-between font-mono-tabular text-slate-300">
                      <span className="font-sans">{obj.label}</span>
                      <span>
                        {Math.min(obj.cur, obj.max)}/{obj.max}
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-sky-400"
                        style={{ width: `${Math.min(100, (obj.cur / obj.max) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* League Standings Table */}
            <div className="lg:col-span-7 bg-[#0B1528] border border-sky-500/20 rounded-lg p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xl font-display font-bold text-white">Club League Standings</h3>
                <span className="text-xs text-slate-400 font-mono-tabular">
                  Played {career.schedule.filter((m) => m.played).length}/{career.schedule.length}
                </span>
              </div>
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-2">#</th>
                    <th className="py-2">Club</th>
                    <th className="py-2 text-right">W</th>
                    <th className="py-2 text-right">L</th>
                    <th className="py-2 text-right">Sets</th>
                    <th className="py-2 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono-tabular">
                  {sortedStandings.map(({ team, rec }, idx) => {
                    const isUser = team.id === career.clubTeamId;
                    return (
                      <tr
                        key={team.id}
                        className={isUser ? 'bg-amber-500/15 text-amber-300 font-semibold' : 'text-slate-200'}
                      >
                        <td className="py-2 pl-1">{idx + 1}</td>
                        <td className="py-2 font-sans flex items-center gap-2">
                          <TeamCrestSvg
                            shortCode={team.shortCode}
                            primary={team.homeKit.primary}
                            secondary={team.homeKit.secondary}
                            size={20}
                          />
                          <span>{team.name}</span>
                        </td>
                        <td className="py-2 text-right">{rec.wins}</td>
                        <td className="py-2 text-right">{rec.losses}</td>
                        <td className="py-2 text-right">
                          {rec.setsFor}:{rec.setsAgainst}
                        </td>
                        <td className="py-2 text-right pr-1 font-bold">{rec.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. ATTRIBUTES & PLAYER CUSTOMIZATION (Live 3D Sculpted Athlete + Blue Progress Bars) */}
      {subTab === 'attributes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-[#0B1528] border border-sky-500/20 rounded-lg p-5 flex flex-col items-center justify-between gap-4">
            <PlayerShowcase3D
              athlete={career.athlete}
              kit={club.homeKit}
              className="w-full h-72"
            />
            <div className="w-full space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Face Preset</label>
                  <select
                    value={career.athlete.facePreset ?? 'athletic_oval'}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        athlete: {
                          ...career.athlete,
                          facePreset: e.target.value as FacePresetId,
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[#060C18] border border-white/15 rounded text-xs text-white"
                  >
                    {FACE_PRESET_CATALOG.map((fp) => (
                      <option key={fp.id} value={fp.id}>
                        {fp.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Body Build</label>
                  <select
                    value={career.athlete.bodyBuild ?? 'balanced'}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        athlete: {
                          ...career.athlete,
                          bodyBuild: e.target.value as BodyBuildPreset,
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[#060C18] border border-white/15 rounded text-xs text-white"
                  >
                    {BODY_BUILD_CATALOG.map((bb) => (
                      <option key={bb.id} value={bb.id}>
                        {bb.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Hairstyle</label>
                  <select
                    value={career.athlete.hairStyle}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        athlete: { ...career.athlete, hairStyle: e.target.value as HairStyle },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[#060C18] border border-white/15 rounded text-xs text-white"
                  >
                    {HAIR_STYLE_CATALOG.map((hs) => (
                      <option key={hs.id} value={hs.id}>
                        {hs.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Position</label>
                  <select
                    value={career.athlete.role}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        athlete: { ...career.athlete, role: e.target.value as PlayerRole },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[#060C18] border border-white/15 rounded text-xs text-white"
                  >
                    <option value={PlayerRole.OUTSIDE_HITTER}>Outside Hitter (OH)</option>
                    <option value={PlayerRole.OPPOSITE}>Opposite (OPP)</option>
                    <option value={PlayerRole.SETTER}>Setter (S)</option>
                    <option value={PlayerRole.MIDDLE_BLOCKER}>Middle Blocker (MB)</option>
                    <option value={PlayerRole.LIBERO}>Libero (L)</option>
                    <option value={PlayerRole.DEFENSIVE_SPECIALIST}>Def. Specialist (DS)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Skin & Hair Palette</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SKIN_TONE_PALETTE.slice(0, 6).map((st) => (
                    <button
                      key={st.hex}
                      type="button"
                      onClick={() =>
                        onUpdateCareer({
                          ...career,
                          athlete: { ...career.athlete, skinHex: st.hex },
                        })
                      }
                      style={{ backgroundColor: st.hex }}
                      className={`w-5 h-5 rounded-full border ${
                        career.athlete.skinHex === st.hex
                          ? 'border-sky-400 scale-110'
                          : 'border-white/20'
                      }`}
                    />
                  ))}
                  <span className="text-slate-600 mx-0.5">|</span>
                  {HAIR_COLOR_PALETTE.slice(0, 5).map((hc) => (
                    <button
                      key={hc.hex}
                      type="button"
                      onClick={() =>
                        onUpdateCareer({
                          ...career,
                          athlete: { ...career.athlete, hairHex: hc.hex },
                        })
                      }
                      style={{ backgroundColor: hc.hex }}
                      className={`w-5 h-5 rounded-full border ${
                        career.athlete.hairHex === hc.hex
                          ? 'border-amber-400 scale-110'
                          : 'border-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-[#0B1528] border border-sky-500/20 rounded-lg p-5">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
              <h3 className="text-xl font-display font-bold text-white">Skill Attributes (1–99)</h3>
              <span className="text-xs font-mono-tabular text-amber-400 font-semibold">
                {career.volleyPoints} VP Available
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {ATTRIBUTE_LABELS.map(({ key, label }) => {
                const val = career.athlete.attributes[key] ?? 60;
                const cost = computeAttributeUpgradeCost(val);
                const canAfford = career.volleyPoints >= cost && val < 99;
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200">{label}</span>
                      <span className="font-mono-tabular text-white font-semibold">
                        {val}{' '}
                        <span className="text-[10px] text-slate-400 font-normal">
                          · {getSkillCategory(val)}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-800 rounded-xs overflow-hidden">
                        <div
                          className="h-full bg-sky-400"
                          style={{ width: `${Math.min(100, val)}%` }}
                        />
                      </div>
                      <button
                        disabled={!canAfford}
                        onClick={() => {
                          if (!canAfford) return;
                          const nextDraft: CareerState = {
                            ...career,
                            volleyPoints: career.volleyPoints - cost,
                            athlete: {
                              ...career.athlete,
                              attributes: {
                                ...career.athlete.attributes,
                                [key]: Math.min(99, val + 1),
                              },
                            },
                          };
                          nextDraft.skillHistory = recordCareerSkillSnapshot(
                            nextDraft,
                            'Skill Upgrade'
                          );
                          onUpdateCareer(nextDraft);
                        }}
                        className="px-2 py-0.5 text-[11px] font-mono-tabular bg-[#060C18] border border-sky-400/30 rounded text-sky-300 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-30 whitespace-nowrap"
                      >
                        +{cost}VP
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. MY CLUB & TRANSFERS */}
      {subTab === 'club' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DEFAULT_TEAMS.map((t) => {
            const isCurrent = t.id === career.clubTeamId;
            return (
              <div
                key={t.id}
                className={`bg-[#0B1528] border rounded-lg p-4 flex flex-col justify-between gap-4 ${
                  isCurrent ? 'border-amber-400' : 'border-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <TeamCrestSvg
                    shortCode={t.shortCode}
                    primary={t.homeKit.primary}
                    secondary={t.homeKit.secondary}
                    size={42}
                  />
                  <div>
                    <div className="font-display font-bold text-lg text-white leading-tight">
                      {t.name}
                    </div>
                    <div className="text-xs text-slate-400 font-mono-tabular">
                      {t.country} · {t.prestige} OVR
                    </div>
                  </div>
                </div>
                <button
                  onClick={() =>
                    onUpdateCareer({
                      ...career,
                      pathwayMode: 'CLUB',
                      clubTeamId: t.id,
                      schedule: generateCareerSchedule(t.id, 'CLUB'),
                    })
                  }
                  className={`w-full py-1.5 text-xs font-semibold rounded transition-colors ${
                    isCurrent
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#060C18] text-slate-200 border border-white/15 hover:border-sky-400'
                  }`}
                >
                  {isCurrent ? 'Active Club' : 'Sign Transfer'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. NATIONAL TEAMS PATHWAY */}
      {subTab === 'national' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-[#0B1528] border border-sky-500/20 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-display font-bold text-white">Select National Team</h3>
              <span className="text-xs text-slate-400 font-mono-tabular">
                Caps: {career.careerTotals.nationalCaps}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {NATIONAL_TEAMS.map((nt) => {
                const selected = nt.id === natTeam.id;
                return (
                  <button
                    key={nt.id}
                    onClick={() =>
                      onUpdateCareer({
                        ...career,
                        nationalTeamId: nt.id,
                      })
                    }
                    className={`p-3 rounded-lg border flex flex-col items-center gap-2 transition-colors ${
                      selected
                        ? 'bg-sky-500/15 border-sky-400'
                        : 'bg-[#060C18] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <TeamCrestSvg
                      shortCode={nt.shortCode}
                      primary={nt.homeKit.primary}
                      secondary={nt.homeKit.secondary}
                      size={40}
                    />
                    <span className="text-xs font-semibold text-white whitespace-nowrap">
                      {nt.country}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0B1528] border border-sky-500/20 rounded-lg p-5 flex flex-col items-center justify-between gap-4 text-center">
            <JerseyKitPreviewSvg
              kit={natTeam.homeKit}
              number={career.athlete.jerseyNumber}
              size={125}
            />
            <div>
              <div className="text-2xl font-display font-bold text-white">{natTeam.name}</div>
              <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                International Rating {natTeam.prestige} OVR
              </div>
            </div>
            {nationalEligible ? (
              <button
                onClick={() => {
                  const opp =
                    NATIONAL_TEAMS.find((t) => t.id !== natTeam.id) ?? NATIONAL_TEAMS[0];
                  onUpdateCareer({
                    ...career,
                    nationalSelected: true,
                    pathwayMode: 'NATIONAL',
                    schedule: generateCareerSchedule(natTeam.id, 'NATIONAL'),
                  });
                  onPlayCareerMatch(opp.id, true, true);
                }}
                className="w-full py-2.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400"
              >
                Join Squad & Play International Match
              </button>
            ) : (
              <div className="text-xs text-amber-300 font-mono-tabular">
                Call-Up Requirement: Reach 73 OVR or Win 3 Career Matches ({career.careerTotals.matchesWon}/3)
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
