/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { AthletePerformanceDashboard } from './components/AthletePerformanceDashboard';
import { CareerHub } from './components/CareerHub';
import { CharacterStudio } from './components/CharacterStudio';
import { CoachingHandbookHub } from './components/CoachingHandbookHub';
import {
  CosmeticsShopPage,
  RankingsLeaderboardsPage,
  RewardsChallengesPage,
  StadiumsShowcasePage,
  TeamsManagerPage,
} from './components/GameFeaturePages';
import { MultiplayerHub } from './components/MultiplayerHub';
import { NotesSidebar } from './components/NotesSidebar';
import { PlayerShowcase3D } from './components/PlayerShowcase3D';
import { CoinWalletModal } from './components/CoinWalletModal';
import { PlayerStatisticsAndAwardsHub } from './components/PlayerStatisticsAndAwardsHub';
import { SkillTreesPage } from './components/SkillTreesPage';
import { TrainingAcademyHub } from './components/TrainingAcademyHub';
import { UpgradeShopPage } from './components/UpgradeShopPage';
import {
  CircularOvrGauge,
  DivisionCrestSvg,
  GAME_IMAGES,
  getArenaPhoto,
  JerseyKitPreviewSvg,
  LevelShieldBadge,
  MaterialIcon,
  TeamCrestSvg,
  VisualPhoto,
} from './components/VisualAssets';
import {
  DAILY_SWEEP_BONUS_VP,
  getDailyChallengesForDate,
  getLocalDateKey,
} from './engine/DailyChallenges';
import {
  advanceStructuredCompetition,
  applyDrillAttributeDevelopment,
  calculateMatchXpReward,
  COMPETITION_TIERS_CATALOG,
  computeCareerRank,
  computeEloDelta,
  createStructuredCompetition,
  evaluateNewlyUnlockedRewards,
  getAccountLevelInfo,
  getPoolTeams,
  getRankedDivisionFromElo,
  NATIONAL_TEAMS,
  REWARDS_CATALOG,
  sortGroupStandings,
} from './engine/ProgressionSystem';
import {
  applyTeamCustomizations,
  createDefaultSaveFile,
  createDefaultSettings,
  loadSaveFromStorage,
  recordCareerSkillSnapshot,
  validateAndMigrateSave,
  writeSaveToStorage,
} from './engine/SaveManager';
import { ARENAS, computeOverallRating, DEFAULT_TEAMS } from './engine/TeamsData';
import {
  AIDifficulty,
  ArenaId,
  CharacterQualityTier,
  CompetitionFormat,
  CompetitionTier,
  ControlMode,
  CourtFormat,
  DailyChallengeSpec,
  DrillId,
  KeyBindingsConfig,
  MatchRulesConfig,
  MatchSnapshot,
  PlayerInputState,
  PoseState,
  RecordStatsBlock,
  ReplayFrame,
  SaveFileSchema,
  TeamSpec,
} from './engine/Types';
import { compactMatchReplayPackage, MAX_SAVED_REPLAYS } from './engine/ReplayArchive';
import { runAllAutomatedTests, TestCaseResult } from './engine/__tests__/simTests';
import { VolleyViewport } from './rendering/VolleyViewport';

export type AppPage =
  | 'home'
  | 'play'
  | 'career'
  | 'my_player'
  | 'skill_trees'
  | 'training'
  | 'stats'
  | 'teams'
  | 'competitions'
  | 'multiplayer'
  | 'stadiums'
  | 'rankings'
  | 'rewards'
  | 'shop'
  | 'settings';

interface ActiveMatchSession {
  homeTeam: TeamSpec;
  awayTeam: TeamSpec;
  arenaId: ArenaId;
  rules: MatchRulesConfig;
  controlMode: ControlMode;
  difficulty: AIDifficulty;
  careerPlayerId?: string;
  drillId?: DrillId;
  dailyChallenge?: DailyChallengeSpec;
  tournamentMatchId?: string;
  careerMatchWeek?: number;
  isNationalCareerMatch?: boolean;
  onlineSendInput?: (inp: PlayerInputState) => void;
}

interface ProgressionToast {
  id: number;
  headline: string;
  detail: string;
}

const SIDEBAR_ITEMS: Array<{ id: AppPage; label: string; icon: string }> = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'play', label: 'Play', icon: 'sports_volleyball' },
  { id: 'career', label: 'Career', icon: 'workspace_premium' },
  { id: 'my_player', label: 'My Player', icon: 'person' },
  { id: 'skill_trees', label: 'Skill Trees', icon: 'account_tree' },
  { id: 'training', label: 'Training Academy', icon: 'school' },
  { id: 'stats', label: 'Statistics & Awards', icon: 'analytics' },
  { id: 'teams', label: 'Teams', icon: 'groups' },
  { id: 'competitions', label: 'Competitions', icon: 'emoji_events' },
  { id: 'multiplayer', label: 'Multiplayer', icon: 'public' },
  { id: 'stadiums', label: 'Stadiums', icon: 'stadium' },
  { id: 'rankings', label: 'Rankings', icon: 'leaderboard' },
  { id: 'shop', label: 'Upgrade Shop', icon: 'storefront' },
  { id: 'rewards', label: 'Rewards', icon: 'redeem' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const TRAINING_MODULES_CATALOG: Array<{
  key: string;
  drillId: DrillId;
  title: string;
  category: string;
  skillGainLabel: string;
  xpReward: number;
  icon: string;
  photo: string;
}> = [
  {
    key: 'mod_serving',
    drillId: 'serve_targets',
    title: 'Serving Mastery',
    category: 'Float · Topspin · Jump Serve',
    skillGainLabel: '+1 Serving Accuracy',
    xpReward: 130,
    icon: 'gps_fixed',
    photo: GAME_IMAGES.challengeServe,
  },
  {
    key: 'mod_passing',
    drillId: 'serve_receive',
    title: 'Passing & Reception',
    category: 'Forearm Platform Control',
    skillGainLabel: '+1 Passing',
    xpReward: 130,
    icon: 'sports_handball',
    photo: GAME_IMAGES.arenaTraining,
  },
  {
    key: 'mod_setting',
    drillId: 'setter_precision',
    title: 'Setting Tempo',
    category: 'Overhead & Back-Set Distribution',
    skillGainLabel: '+1 Setting',
    xpReward: 140,
    icon: 'pan_tool_alt',
    photo: GAME_IMAGES.arenaMetro,
  },
  {
    key: 'mod_spiking',
    drillId: 'spike_timing',
    title: 'Spiking & Attack',
    category: 'Approach · Cross · Line · Tip',
    skillGainLabel: '+1 Spiking Power',
    xpReward: 140,
    icon: 'bolt',
    photo: GAME_IMAGES.heroSpike,
  },
  {
    key: 'mod_blocking',
    drillId: 'net_blocking',
    title: 'Net Blocking',
    category: 'Read · Penetrate · Double Block',
    skillGainLabel: '+1 Blocking',
    xpReward: 140,
    icon: 'front_hand',
    photo: GAME_IMAGES.challengeBlock,
  },
  {
    key: 'mod_digging',
    drillId: 'serve_receive',
    title: 'Digging & Recovery',
    category: 'Split-Step & Floor Dive Saves',
    skillGainLabel: '+1 Digging & Passing',
    xpReward: 135,
    icon: 'directions_run',
    photo: GAME_IMAGES.arenaCoastal,
  },
  {
    key: 'mod_defence',
    drillId: 'free_practice',
    title: 'Court Defence',
    category: 'Perimeter & Rotational Coverage',
    skillGainLabel: '+1 Reaction & Defence',
    xpReward: 130,
    icon: 'shield',
    photo: GAME_IMAGES.arenaBeach,
  },
  {
    key: 'mod_tactics',
    drillId: 'free_practice',
    title: '6v6 Team Tactics',
    category: 'Rotations R1–R6 & Transition',
    skillGainLabel: '+1 Tactical Awareness',
    xpReward: 135,
    icon: 'hub',
    photo: GAME_IMAGES.arenaOlympic,
  },
];

export default function App() {
  const [save, setSave] = useState<SaveFileSchema>(() => loadSaveFromStorage());
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [pageHistory, setPageHistory] = useState<AppPage[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);

  const [session, setSession] = useState<ActiveMatchSession | null>(null);
  const [loadingSplash, setLoadingSplash] = useState<ActiveMatchSession | null>(null);
  const [onlineRemoteSnap, setOnlineRemoteSnap] = useState<MatchSnapshot | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [toast, setToast] = useState<ProgressionToast | null>(null);
  const [walletOpen, setWalletOpen] = useState<boolean>(false);

  // Play / Match Launcher state
  const [qmFormat, setQmFormat] = useState<CourtFormat>('INDOOR_6V6');
  const [qmPathway, setQmPathway] = useState<'CLUB' | 'NATIONAL'>('CLUB');
  const [qmHomeId, setQmHomeId] = useState(DEFAULT_TEAMS[0].id);
  const [qmAwayId, setQmAwayId] = useState(DEFAULT_TEAMS[1].id);
  const [qmArenaId, setQmArenaId] = useState<ArenaId>(ArenaId.OLYMPIC_GRAND);
  const [qmDifficulty, setQmDifficulty] = useState<AIDifficulty>(AIDifficulty.INTERMEDIATE);
  const [qmSetsToWin, setQmSetsToWin] = useState<1 | 2 | 3>(2);
  const [qmPointsPerSet, setQmPointsPerSet] = useState<15 | 21 | 25>(25);
  const [qmNetHeight, setQmNetHeight] = useState<number>(2.43);
  const [qmMode, setQmMode] = useState<'1P_VS_AI' | '2P_LOCAL' | 'AI_VS_AI'>('1P_VS_AI');

  // My Player & Training Sub-Views
  const [myPlayerView, setMyPlayerView] = useState<'STUDIO_3D' | 'SKILLS_RADAR'>('STUDIO_3D');
  const [trainingView, setTrainingView] = useState<'ACADEMY_12' | 'DRILLS_3D' | 'COACH_HANDBOOK'>('ACADEMY_12');
  const [shopSubView, setShopSubView] = useState<'ATTRIBUTES' | 'COSMETICS'>('ATTRIBUTES');

  // Competition Builder state
  const [compTier, setCompTier] = useState<CompetitionTier>(3);
  const [compPathway, setCompPathway] = useState<'CLUB' | 'NATIONAL'>('CLUB');
  const [compFormat, setCompFormat] = useState<CompetitionFormat>('KNOCKOUT');
  const [compTeamCount, setCompTeamCount] = useState<4 | 8>(8);
  const [compSeriesWins, setCompSeriesWins] = useState<2 | 3>(2);
  const [compThirdPlace, setCompThirdPlace] = useState<boolean>(true);
  const [compUserTeamId, setCompUserTeamId] = useState<string>(DEFAULT_TEAMS[0].id);

  // Settings & QA state
  const [qaResults, setQaResults] = useState<TestCaseResult[]>(() => runAllAutomatedTests());
  const [saveImportError, setSaveImportError] = useState<string | null>(null);
  const [rebindingAction, setRebindingAction] = useState<keyof KeyBindingsConfig | null>(null);

  const navigateTo = (nextPage: AppPage) => {
    soundEngine.playMenuClick();
    setMobileDrawerOpen(false);
    if (nextPage === activePage) return;
    setPageHistory((prev) => [...prev.slice(-12), activePage]);
    setActivePage(nextPage);
  };

  const navigateBack = () => {
    soundEngine.playMenuClick();
    if (pageHistory.length === 0) {
      setActivePage('home');
      return;
    }
    const prevPage = pageHistory[pageHistory.length - 1];
    setPageHistory((prev) => prev.slice(0, -1));
    setActivePage(prevPage);
  };

  const launchMatchWithTunnel = (nextSession: ActiveMatchSession) => {
    soundEngine.playMenuClick();
    if (nextSession.controlMode === 'ONLINE_CLIENT') {
      setSession(nextSession);
      return;
    }
    setLoadingSplash(nextSession);
  };

  useEffect(() => {
    if (!loadingSplash) return;
    const timer = window.setTimeout(() => {
      setSession(loadingSplash);
      setLoadingSplash(null);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [loadingSplash]);

  useEffect(() => {
    if (!rebindingAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.code !== 'Escape') {
        setSave((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            keyBindings: {
              ...prev.settings.keyBindings,
              [rebindingAction]: e.code,
            },
          },
        }));
      }
      setRebindingAction(null);
    };
    window.addEventListener('keydown', onKey, { once: true });
    return () => window.removeEventListener('keydown', onKey);
  }, [rebindingAction]);

  useEffect(() => {
    writeSaveToStorage(save);
    soundEngine.setConfig(
      save.settings.masterVolume,
      save.settings.sfxVolume,
      save.settings.commentaryEnabled
    );
  }, [save]);

  const findTeamById = (teamId: string): TeamSpec => {
    const base =
      DEFAULT_TEAMS.find((t) => t.id === teamId) ??
      NATIONAL_TEAMS.find((t) => t.id === teamId) ??
      DEFAULT_TEAMS[0];
    return applyTeamCustomizations(base, save.customKits, save.customPlayers, save.teamTactics);
  };

  const launchConfiguredMatch = (overrideArena?: ArenaId) => {
    const pool = getPoolTeams(qmPathway);
    const homeBase = pool.find((t) => t.id === qmHomeId) ?? pool[0];
    const awayBase =
      pool.find((t) => t.id === qmAwayId && t.id !== homeBase.id) ??
      pool.find((t) => t.id !== homeBase.id) ??
      pool[1];
    const home = findTeamById(homeBase.id);
    const away = findTeamById(awayBase.id);
    const targetArena = overrideArena ?? qmArenaId;
    const isBeach = qmFormat === 'BEACH_2V2' || targetArena === ArenaId.BEACH_PRO;

    launchMatchWithTunnel({
      homeTeam: home,
      awayTeam: away,
      arenaId: targetArena,
      rules: {
        setsToWin: qmSetsToWin,
        pointsPerSet: isBeach ? 21 : qmPointsPerSet,
        decidingSetPoints: 15,
        netHeightMeters: qmNetHeight,
        enableLibero: !isBeach,
        enableRotationFaults: !isBeach,
        courtFormat: isBeach ? 'BEACH_2V2' : 'INDOOR_6V6',
      },
      controlMode: qmMode,
      difficulty: qmDifficulty,
    });
  };

  const launchDrillSession = (drillId: DrillId) => {
    launchMatchWithTunnel({
      homeTeam: findTeamById(qmHomeId),
      awayTeam: DEFAULT_TEAMS[1],
      arenaId: ArenaId.TRAINING_LAB,
      rules: {
        setsToWin: 1,
        pointsPerSet: 25,
        decidingSetPoints: 15,
        netHeightMeters: 2.43,
        enableLibero: true,
        enableRotationFaults: true,
      },
      controlMode: 'TRAINING_DRILL',
      difficulty: AIDifficulty.INTERMEDIATE,
      drillId,
    });
  };

  const launchDailyChallengeSession = (
    challenge: DailyChallengeSpec,
    autoCreatedCareer?: SaveFileSchema['career']
  ) => {
    const activeCareer = autoCreatedCareer ?? save.career;
    if (autoCreatedCareer) {
      setSave((prev) => ({ ...prev, career: autoCreatedCareer }));
    }
    const baseClub = findTeamById(activeCareer.clubTeamId);
    const roster = [activeCareer.athlete, ...baseClub.roster.slice(1)];
    const userTeam: TeamSpec = { ...baseClub, roster };
    const oppTeam = DEFAULT_TEAMS.find((t) => t.id !== baseClub.id) ?? DEFAULT_TEAMS[1];

    launchMatchWithTunnel({
      homeTeam: userTeam,
      awayTeam: oppTeam,
      arenaId: challenge.arenaId,
      rules: {
        setsToWin: challenge.type === 'clutch_comeback' ? 3 : 1,
        pointsPerSet: 25,
        decidingSetPoints: 15,
        netHeightMeters: 2.43,
        enableLibero: true,
        enableRotationFaults: true,
      },
      controlMode: 'CAREER_LOCK',
      difficulty: challenge.difficulty,
      careerPlayerId: activeCareer.athlete.id,
      dailyChallenge: challenge,
    });
  };

  const handleMatchComplete = (finalSnap: MatchSnapshot, replayFrames?: ReplayFrame[]) => {
    const winner = finalSnap.winnerTeam ?? 0;
    const userWon = winner === 0;
    const isVerifiedOnline = session?.controlMode === 'ONLINE_CLIENT';

    setSave((prev) => {
      const prevLevel = getAccountLevelInfo(prev.account.totalXp).level;
      let nextCareer = { ...prev.career };
      let nextTourney = { ...prev.tournament };
      let nextAccount = {
        ...prev.account,
        recentXpGains: [...prev.account.recentXpGains],
        unlockedRewardIds: [...prev.account.unlockedRewardIds],
      };
      let nextRecords = {
        offline: { ...prev.records.offline },
        onlineVerified: { ...prev.records.onlineVerified },
      };

      const homePlayers = finalSnap.players.filter((p) => p.teamIndex === 0);
      const matchMaxKills = homePlayers.reduce((m, p) => Math.max(m, p.stats.kills), 0);
      const matchMaxBlocks = homePlayers.reduce((m, p) => Math.max(m, p.stats.blocks), 0);
      const matchMaxAces = homePlayers.reduce((m, p) => Math.max(m, p.stats.aces), 0);

      const targetRecordBlock: RecordStatsBlock = isVerifiedOnline
        ? nextRecords.onlineVerified
        : nextRecords.offline;

      const brokeRecord =
        matchMaxKills > targetRecordBlock.mostKillsInMatch ||
        matchMaxBlocks > targetRecordBlock.mostBlocksInMatch ||
        matchMaxAces > targetRecordBlock.mostAcesInMatch;

      targetRecordBlock.matchesPlayed += 1;
      if (userWon) {
        targetRecordBlock.matchesWon += 1;
        targetRecordBlock.currentWinStreak += 1;
        targetRecordBlock.longestWinStreak = Math.max(
          targetRecordBlock.longestWinStreak,
          targetRecordBlock.currentWinStreak
        );
      } else {
        targetRecordBlock.currentWinStreak = 0;
      }
      targetRecordBlock.mostKillsInMatch = Math.max(targetRecordBlock.mostKillsInMatch, matchMaxKills);
      targetRecordBlock.mostBlocksInMatch = Math.max(targetRecordBlock.mostBlocksInMatch, matchMaxBlocks);
      targetRecordBlock.mostAcesInMatch = Math.max(targetRecordBlock.mostAcesInMatch, matchMaxAces);

      const matchXpResult = calculateMatchXpReward(finalSnap, userWon, {
        isTournament: Boolean(session?.tournamentMatchId),
        isCareer: session?.careerMatchWeek !== undefined || Boolean(session?.isNationalCareerMatch),
        brokePersonalRecord: brokeRecord,
        difficulty: session?.difficulty,
      });

      let earnedTotalXp = matchXpResult.totalXp;
      let toastHeadline = '';
      let toastDetail = `+${matchXpResult.totalXp} XP`;

      if (session?.dailyChallenge && finalSnap.dailyChallenge?.status === 'COMPLETED') {
        const ch = session.dailyChallenge;
        const todayKey = getLocalDateKey();
        const doneToday = [...(nextCareer.completedDailyByDate[todayKey] ?? [])];
        if (!doneToday.includes(ch.id)) {
          doneToday.push(ch.id);
          let bonusVp = ch.rewardVP;
          earnedTotalXp += ch.rewardXP;

          const todaysCatalog = getDailyChallengesForDate(todayKey);
          const allThreeDone =
            todaysCatalog.every((item) => doneToday.includes(item.id)) &&
            !nextCareer.dailySweepClaimedByDate[todayKey];

          const nextSweepMap = { ...nextCareer.dailySweepClaimedByDate };
          if (allThreeDone) {
            bonusVp += DAILY_SWEEP_BONUS_VP;
            nextSweepMap[todayKey] = true;
          }

          nextCareer = {
            ...nextCareer,
            volleyPoints: nextCareer.volleyPoints + bonusVp,
            xp: nextCareer.xp + ch.rewardXP,
            completedDailyByDate: {
              ...nextCareer.completedDailyByDate,
              [todayKey]: doneToday,
            },
            dailySweepClaimedByDate: nextSweepMap,
          };

          toastHeadline = allThreeDone ? '3/3 Daily Sweep Complete' : `${ch.title} Cleared`;
          toastDetail = `+${bonusVp} VP · +${earnedTotalXp} XP`;
        }
      }

      if ((session?.careerMatchWeek !== undefined || session?.isNationalCareerMatch) && nextCareer.created) {
        const myStats = finalSnap.players.find((p) => p.spec.id === nextCareer.athlete.id)?.stats;
        const vpEarned =
          (userWon ? 95 : 45) +
          (myStats
            ? myStats.kills * 12 + myStats.aces * 18 + myStats.blocks * 15 + myStats.digs * 6
            : 25);

        let updatedSchedule = nextCareer.schedule;
        let nextStandings = { ...nextCareer.standings };

        if (session.careerMatchWeek !== undefined) {
          updatedSchedule = nextCareer.schedule.map((m) =>
            m.week === session.careerMatchWeek
              ? { ...m, played: true, won: userWon, setScore: finalSnap.setsWon, vpEarned }
              : m
          );
          const userClubId = nextCareer.clubTeamId;
          const oppId = session.awayTeam.id;
          const uRec = {
            ...(nextStandings[userClubId] ?? { wins: 0, losses: 0, setsFor: 0, setsAgainst: 0, points: 0 }),
          };
          const oRec = {
            ...(nextStandings[oppId] ?? { wins: 0, losses: 0, setsFor: 0, setsAgainst: 0, points: 0 }),
          };

          uRec.setsFor += finalSnap.setsWon[0];
          uRec.setsAgainst += finalSnap.setsWon[1];
          oRec.setsFor += finalSnap.setsWon[1];
          oRec.setsAgainst += finalSnap.setsWon[0];

          if (userWon) {
            uRec.wins += 1;
            uRec.points += 3;
            oRec.losses += 1;
          } else {
            oRec.wins += 1;
            oRec.points += 3;
            uRec.losses += 1;
          }
          nextStandings[userClubId] = uRec;
          nextStandings[oppId] = oRec;
        }

        const careerOvr = computeOverallRating(nextCareer.athlete.attributes, nextCareer.athlete.role);
        targetRecordBlock.highestCareerOvr = Math.max(targetRecordBlock.highestCareerOvr, careerOvr);

        nextCareer = {
          ...nextCareer,
          volleyPoints: nextCareer.volleyPoints + vpEarned,
          xp: nextCareer.xp + earnedTotalXp,
          teamChemistry: Math.max(
            45,
            Math.min(99, (nextCareer.teamChemistry ?? 78) + (userWon ? 2 : 1))
          ),
          currentWeek:
            session.careerMatchWeek !== undefined ? nextCareer.currentWeek + 1 : nextCareer.currentWeek,
          schedule: updatedSchedule,
          standings: nextStandings,
          careerTotals: {
            ...nextCareer.careerTotals,
            matchesPlayed: nextCareer.careerTotals.matchesPlayed + 1,
            matchesWon: nextCareer.careerTotals.matchesWon + (userWon ? 1 : 0),
            kills: nextCareer.careerTotals.kills + (myStats?.kills ?? 0),
            aces: nextCareer.careerTotals.aces + (myStats?.aces ?? 0),
            blocks: nextCareer.careerTotals.blocks + (myStats?.blocks ?? 0),
            digs: nextCareer.careerTotals.digs + (myStats?.digs ?? 0),
            assists: nextCareer.careerTotals.assists + (myStats?.assists ?? 0),
            mvpAwards: nextCareer.careerTotals.mvpAwards + (userWon ? 1 : 0),
            nationalCaps:
              nextCareer.careerTotals.nationalCaps + (session.isNationalCareerMatch ? 1 : 0),
          },
        };
        nextCareer.skillHistory = recordCareerSkillSnapshot(
          nextCareer,
          userWon ? 'Match Win' : 'Match Played'
        );
      }

      if (session?.tournamentMatchId && prev.tournament.active) {
        const matchNode = prev.tournament.matches.find((m) => m.id === session.tournamentMatchId);
        if (matchNode) {
          const userIsTeamA = matchNode.teamAId === prev.tournament.userTeamId;
          const setsA = userIsTeamA ? finalSnap.setsWon[0] : finalSnap.setsWon[1];
          const setsB = userIsTeamA ? finalSnap.setsWon[1] : finalSnap.setsWon[0];
          const wasChampion = prev.tournament.championId;
          nextTourney = advanceStructuredCompetition(
            prev.tournament,
            session.tournamentMatchId,
            setsA,
            setsB
          );

          if (!wasChampion && nextTourney.championId === nextTourney.userTeamId) {
            earnedTotalXp += nextTourney.rewardXP;
            nextCareer = {
              ...nextCareer,
              volleyPoints: nextCareer.volleyPoints + nextTourney.rewardVP,
              highestTierWon: Math.max(nextCareer.highestTierWon, nextTourney.tier),
              careerTotals: {
                ...nextCareer.careerTotals,
                championshipsWon: nextCareer.careerTotals.championshipsWon + 1,
              },
            };
            if (nextTourney.format === 'LEAGUE') {
              nextRecords.offline.leagueTitlesWon += 1;
            } else {
              nextRecords.offline.tournamentsWon += 1;
            }
            toastHeadline = `${nextTourney.name} Champion`;
            toastDetail = `+${nextTourney.rewardVP} VP · +${earnedTotalXp} XP`;
          }
        }
      }

      if (isVerifiedOnline) {
        const eloDelta = computeEloDelta(nextAccount.onlineElo, 1300, userWon);
        nextAccount.onlineElo = Math.max(800, nextAccount.onlineElo + eloDelta);
        if (userWon) nextAccount.onlineWins += 1;
        else nextAccount.onlineLosses += 1;
      }

      nextAccount.totalXp += earnedTotalXp;
      nextAccount.recentXpGains = [
        {
          id: `xp_${Date.now()}`,
          source: session?.dailyChallenge
            ? session.dailyChallenge.title
            : session?.tournamentMatchId
            ? prev.tournament.name
            : matchXpResult.breakdownLabel,
          amount: earnedTotalXp,
          timestamp: new Date().toISOString(),
        },
        ...nextAccount.recentXpGains,
      ].slice(0, 12);

      const newLevelInfo = getAccountLevelInfo(nextAccount.totalXp);
      nextCareer.level = newLevelInfo.level;

      const newlyUnlocked = evaluateNewlyUnlockedRewards({
        account: nextAccount,
        career: nextCareer,
        records: nextRecords,
      });
      if (newlyUnlocked.length > 0) {
        nextAccount.unlockedRewardIds = [...nextAccount.unlockedRewardIds, ...newlyUnlocked];
      }

      if (newLevelInfo.level > prevLevel) {
        setToast({
          id: Date.now(),
          headline: `Level ${newLevelInfo.level} · ${newLevelInfo.title}`,
          detail: toastDetail,
        });
      } else if (newlyUnlocked.length > 0) {
        const rw = REWARDS_CATALOG.find((r) => r.id === newlyUnlocked[0]);
        setToast({
          id: Date.now(),
          headline: `Unlocked: ${rw?.title ?? 'New Reward'}`,
          detail: toastDetail,
        });
      } else if (toastHeadline) {
        setToast({
          id: Date.now(),
          headline: toastHeadline,
          detail: toastDetail,
        });
      }

      const matchId = `m_${Date.now()}`;
      const matchDateIso = new Date().toISOString();
      const matchModeLabel = session?.dailyChallenge
        ? 'Daily'
        : session?.tournamentMatchId
        ? prev.tournament.name
        : session?.careerMatchWeek !== undefined
        ? 'Career'
        : isVerifiedOnline
        ? 'Ranked'
        : 'Match';

      const compactedReplay = compactMatchReplayPackage({
        id: matchId,
        dateIso: matchDateIso,
        mode: matchModeLabel,
        arenaId: session?.arenaId ?? ArenaId.OLYMPIC_GRAND,
        homeTeam: session?.homeTeam ?? DEFAULT_TEAMS[0],
        awayTeam: session?.awayTeam ?? DEFAULT_TEAMS[1],
        userWon,
        finalSnapshot: finalSnap,
        rawFrames: replayFrames,
      });

      const primaryUserRuntime =
        homePlayers.find((p) => p.spec.id === nextCareer.athlete.id) ?? homePlayers[0];
      const liveCourtActivity = (finalSnap.courtActivity ?? [])
        .filter((ev) => ev.teamIndex === 0)
        .slice(-110);
      const userHitsCount = liveCourtActivity.filter(
        (ev) => ev.playerId === primaryUserRuntime?.spec.id && ev.action === 'HIT'
      ).length;

      const homeCode = session?.homeTeam.shortCode ?? 'HOM';
      const awayCode = session?.awayTeam.shortCode ?? 'AWY';
      const boxScorePlayers = finalSnap.players.map((p) => ({
        playerId: p.spec.id,
        playerName: `${p.spec.firstName} ${p.spec.lastName}`,
        jerseyNumber: p.spec.jerseyNumber,
        role: p.spec.role,
        teamIndex: p.teamIndex,
        teamCode: p.teamIndex === 0 ? homeCode : awayCode,
        isUserPlayer: p.spec.id === nextCareer.athlete.id,
        points: Math.max(p.stats.points, p.stats.kills + p.stats.blocks + p.stats.aces),
        kills: p.stats.kills,
        blocks: p.stats.blocks,
        aces: p.stats.aces,
        digs: p.stats.digs,
        assists: p.stats.assists,
      }));

      return {
        ...prev,
        account: nextAccount,
        records: nextRecords,
        career: nextCareer,
        tournament: nextTourney,
        savedReplays: [compactedReplay, ...(prev.savedReplays ?? [])].slice(0, MAX_SAVED_REPLAYS),
        matchHistory: [
          {
            id: matchId,
            dateIso: matchDateIso,
            mode: matchModeLabel,
            homeTeamCode: homeCode,
            awayTeamCode: awayCode,
            setsScore: finalSnap.setsWon,
            userWon,
            xpEarned: earnedTotalXp,
            verifiedOnline: isVerifiedOnline,
            arenaId: session?.arenaId ?? ArenaId.OLYMPIC_GRAND,
            courtFormat: finalSnap.courtFormat ?? session?.rules.courtFormat ?? 'INDOOR_6V6',
            setBreakdown: finalSnap.setHistory,
            playerSummary: primaryUserRuntime
              ? {
                  playerId: primaryUserRuntime.spec.id,
                  playerName: `${primaryUserRuntime.spec.firstName} ${primaryUserRuntime.spec.lastName}`,
                  jerseyNumber: primaryUserRuntime.spec.jerseyNumber,
                  role: primaryUserRuntime.spec.role,
                  kills: primaryUserRuntime.stats.kills,
                  digs: primaryUserRuntime.stats.digs,
                  hits: userHitsCount,
                  aces: primaryUserRuntime.stats.aces,
                  blocks: primaryUserRuntime.stats.blocks,
                  points: Math.max(
                    primaryUserRuntime.stats.points,
                    primaryUserRuntime.stats.kills +
                      primaryUserRuntime.stats.blocks +
                      primaryUserRuntime.stats.aces
                  ),
                }
              : undefined,
            boxScorePlayers,
            courtActivity: liveCourtActivity,
          },
          ...prev.matchHistory,
        ].slice(0, 35),
      };
    });
  };

  // ==========================================================================
  // STADIUM TUNNEL MATCH LOADING SPLASH (Sidebar Hidden)
  // ==========================================================================
  if (loadingSplash) {
    const splashArena = ARENAS.find((a) => a.id === loadingSplash.arenaId) ?? ARENAS[0];
    return (
      <div
        onClick={() => {
          setSession(loadingSplash);
          setLoadingSplash(null);
        }}
        className="relative w-full h-screen bg-[#060C18] overflow-hidden flex items-center justify-center cursor-pointer select-none"
      >
        <VisualPhoto
          src={getArenaPhoto(splashArena.id)}
          alt={splashArena.name}
          className="absolute inset-0 w-full h-full opacity-55"
          scrim="full"
        />
        <div className="relative z-10 max-w-2xl w-full mx-4 bg-[#081224]/92 border border-sky-400/35 rounded-2xl p-8 text-center space-y-6 shadow-2xl">
          <div className="text-xs font-semibold tracking-wider text-sky-300">
            {splashArena.name.toUpperCase()} · {splashArena.location.toUpperCase()}
          </div>

          <div className="flex items-center justify-center gap-8">
            <div className="flex flex-col items-center gap-2">
              <TeamCrestSvg
                shortCode={loadingSplash.homeTeam.shortCode}
                primary={loadingSplash.homeTeam.homeKit.primary}
                secondary={loadingSplash.homeTeam.homeKit.secondary}
                size={68}
              />
              <span className="text-xl font-display font-bold text-white">
                {loadingSplash.homeTeam.name}
              </span>
            </div>

            <div className="text-3xl font-display font-bold text-amber-400">VS</div>

            <div className="flex flex-col items-center gap-2">
              <TeamCrestSvg
                shortCode={loadingSplash.awayTeam.shortCode}
                primary={loadingSplash.awayTeam.homeKit.primary}
                secondary={loadingSplash.awayTeam.homeKit.secondary}
                size={68}
              />
              <span className="text-xl font-display font-bold text-white">
                {loadingSplash.awayTeam.name}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300 font-mono-tabular">
            <span>Move: WASD</span>
            <span>·</span>
            <span>Pass: J</span>
            <span>·</span>
            <span>Set: K</span>
            <span>·</span>
            <span>Spike: L</span>
            <span>·</span>
            <span>Block: B</span>
            <span>·</span>
            <span>Dive: V</span>
            <span>·</span>
            <span>Jump: Space</span>
          </div>

          <div className="text-xs text-amber-300 font-semibold">
            Entering 3D Arena… (Click anywhere to start immediately)
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // FULLSCREEN 3D GAMEPLAY VIEWPORT (Sidebar Completely Hidden)
  // ==========================================================================
  if (session) {
    return (
      <>
        <VolleyViewport
          homeTeam={session.homeTeam}
          awayTeam={session.awayTeam}
          homeKitOverride={save.customKits[session.homeTeam.id]}
          awayKitOverride={save.customKits[session.awayTeam.id]}
          arenaId={session.arenaId}
          rules={session.rules}
          controlMode={session.controlMode}
          difficulty={session.difficulty}
          settings={save.settings}
          careerPlayerId={session.careerPlayerId}
          drillId={session.drillId}
          dailyChallenge={session.dailyChallenge}
          teamChemistry={[save.career.teamChemistry ?? 78, 78]}
          onlineRemoteSnapshot={onlineRemoteSnap}
          onOnlineSendInput={session.onlineSendInput}
          onMatchComplete={handleMatchComplete}
          onLaunchRecommendedDrill={(targetDrill) => {
            const home = findTeamById(session.homeTeam.id);
            setSession({
              homeTeam: home,
              awayTeam: findTeamById(DEFAULT_TEAMS[1].id),
              arenaId: ArenaId.TRAINING_LAB,
              rules: {
                setsToWin: 1,
                pointsPerSet: 15,
                decidingSetPoints: 15,
                netHeightMeters: 2.43,
                enableLibero: true,
                enableRotationFaults: true,
              },
              controlMode: '1P_VS_AI',
              difficulty: AIDifficulty.INTERMEDIATE,
              drillId: targetDrill,
            });
          }}
          onOpenNotes={() => setNotesOpen(true)}
          onExitToMenu={() => {
            if (session.drillId) {
              const modSpec = TRAINING_MODULES_CATALOG.find((d) => d.drillId === session.drillId);
              const xpGain = modSpec?.xpReward ?? 130;
              setSave((prev) => {
                const prevLv = getAccountLevelInfo(prev.account.totalXp).level;
                const firstTime = !prev.completedDrills.includes(session.drillId!);
                const dev = applyDrillAttributeDevelopment(
                  prev.career.athlete.attributes,
                  session.drillId!
                );
                const nextTotalXp = prev.account.totalXp + xpGain;
                const nextLv = getAccountLevelInfo(nextTotalXp);

                if (nextLv.level > prevLv) {
                  setToast({
                    id: Date.now(),
                    headline: `Level ${nextLv.level} · ${nextLv.title}`,
                    detail: `${modSpec?.skillGainLabel ?? 'Drill Trained'} · +${xpGain} XP`,
                  });
                } else if (dev.gained > 0) {
                  setToast({
                    id: Date.now(),
                    headline: modSpec?.title ?? 'Drill Complete',
                    detail: `${modSpec?.skillGainLabel ?? '+1 Skill'} · +${xpGain} XP`,
                  });
                }

                return {
                  ...prev,
                  completedDrills: firstTime
                    ? [...prev.completedDrills, session.drillId!]
                    : prev.completedDrills,
                  account: {
                    ...prev.account,
                    totalXp: nextTotalXp,
                    recentXpGains: [
                      {
                        id: `xp_dr_${Date.now()}`,
                        source: modSpec?.title ?? 'Training Drill',
                        amount: xpGain,
                        timestamp: new Date().toISOString(),
                      },
                      ...prev.account.recentXpGains,
                    ].slice(0, 12),
                  },
                  career: (() => {
                    const updatedCareer = {
                      ...prev.career,
                      level: nextLv.level,
                      volleyPoints: prev.career.volleyPoints + (firstTime ? 65 : 25),
                      athlete: {
                        ...prev.career.athlete,
                        attributes: dev.nextAttributes,
                      },
                    };
                    if (dev.gained > 0) {
                      updatedCareer.skillHistory = recordCareerSkillSnapshot(
                        updatedCareer,
                        modSpec?.title ?? 'Drill Gain'
                      );
                    }
                    return updatedCareer;
                  })(),
                };
              });
            }
            setSession(null);
            setOnlineRemoteSnap(null);
          }}
        />
        <NotesSidebar
          open={notesOpen}
          onClose={() => setNotesOpen(false)}
          qaResults={qaResults}
          onRerunQa={() => setQaResults(runAllAutomatedTests())}
        />
      </>
    );
  }

  // ==========================================================================
  // DERIVED AAA HUB METRICS
  // ==========================================================================
  const textScaleClass = save.settings.uiScale === 'large' ? 'text-[17px]' : 'text-base';
  const accountLevel = getAccountLevelInfo(save.account.totalXp);
  const careerRank = computeCareerRank(save.career);
  const careerOvr = computeOverallRating(save.career.athlete.attributes, save.career.athlete.role);
  const rankedDivision = getRankedDivisionFromElo(save.account.onlineElo);
  const userClub = findTeamById(save.career.clubTeamId);

  const qmPool = getPoolTeams(qmPathway);
  const selectedHomeTeam = findTeamById(
    (qmPool.find((t) => t.id === qmHomeId) ?? qmPool[0]).id
  );
  const selectedAwayTeam = findTeamById(
    (qmPool.find((t) => t.id === qmAwayId && t.id !== selectedHomeTeam.id) ??
      qmPool.find((t) => t.id !== selectedHomeTeam.id) ??
      qmPool[1]).id
  );

  const activeNavMeta = SIDEBAR_ITEMS.find((it) => it.id === activePage) ?? SIDEBAR_ITEMS[0];

  const handleContinueCareer = () => {
    if (!save.career.created) {
      navigateTo('career');
      return;
    }
    const nextMatch = save.career.schedule.find((m) => !m.played);
    if (!nextMatch) {
      navigateTo('career');
      return;
    }
    const baseTeam = findTeamById(save.career.clubTeamId);
    const updatedRoster = [...baseTeam.roster];
    const roleSlot = updatedRoster.findIndex(
      (r, idx) => idx < 6 && r.role === save.career.athlete.role
    );
    updatedRoster[roleSlot >= 0 ? roleSlot : 1] = save.career.athlete;

    launchMatchWithTunnel({
      homeTeam: { ...baseTeam, roster: updatedRoster },
      awayTeam: findTeamById(nextMatch.opponentTeamId),
      arenaId: nextMatch.isHome ? ArenaId.METRO_DOME : ArenaId.OLYMPIC_GRAND,
      rules: {
        setsToWin: 1,
        pointsPerSet: 15,
        decidingSetPoints: 15,
        netHeightMeters: 2.43,
        enableLibero: true,
        enableRotationFaults: true,
      },
      controlMode: 'CAREER_LOCK',
      difficulty: AIDifficulty.ADVANCED,
      careerPlayerId: save.career.athlete.id,
      careerMatchWeek: nextMatch.week,
    });
  };

  return (
    <div className={`h-screen bg-[#060C18] text-slate-100 flex overflow-hidden ${textScaleClass}`}>
      {/* ====================================================================
          COLLAPSIBLE VERTICAL LEFT SIDEBAR (13 EXACT ITEMS · DESKTOP)
         ==================================================================== */}
      <aside
        className={`hidden lg:flex flex-col justify-between bg-[#081122] border-r border-sky-400/15 shrink-0 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        {/* Brand + Collapse Toggle */}
        <div className="p-3 border-b border-white/10 flex items-center justify-between gap-2">
          {!sidebarCollapsed && (
            <button
              onClick={() => navigateTo('home')}
              className="flex items-center gap-2.5 text-left min-w-0"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-display font-black text-sm tracking-tighter shadow-md shrink-0">
                OTC
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-display font-black tracking-wider text-white leading-none truncate">
                  ORD TO THE COURT
                </span>
                <span className="text-[9px] font-mono-tabular text-amber-400 font-bold tracking-widest leading-none mt-1">
                  OFFICIAL SIMULATION
                </span>
              </div>
            </button>
          )}
          <button
            onClick={() => {
              soundEngine.playMenuClick();
              setSidebarCollapsed((c) => !c);
            }}
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            className="w-9 h-9 rounded-lg bg-[#0D1A32] hover:bg-[#132648] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors mx-auto lg:mx-0 shrink-0"
          >
            <MaterialIcon
              name={sidebarCollapsed ? 'menu_open' : 'chevron_left'}
              className="text-[20px]"
            />
          </button>
        </div>

        {/* 13 Navigation Items */}
        <nav className="flex-1 overflow-y-auto py-2.5 px-2.5 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full rounded-lg flex items-center ${
                  sidebarCollapsed ? 'justify-center py-2.5 px-0' : 'justify-start gap-3 px-3 py-2'
                } text-xs font-semibold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-sky-500/25 to-sky-400/5 text-white border border-sky-400/50 shadow-sm'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white border border-transparent'
                }`}
              >
                <MaterialIcon
                  name={item.icon}
                  filled={active}
                  className={`text-[20px] ${
                    active ? 'text-sky-300' : 'text-slate-400'
                  }`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom Rules & Controls Guide Button */}
        <div className="p-2.5 border-t border-white/10">
          <button
            onClick={() => {
              soundEngine.playMenuClick();
              setNotesOpen(true);
            }}
            title="Rules & Controls Guide"
            className={`w-full rounded-lg bg-[#0D1B34] hover:bg-[#13274A] border border-sky-400/25 py-2 px-3 flex items-center ${
              sidebarCollapsed ? 'justify-center' : 'justify-start gap-2.5'
            } text-xs font-semibold text-sky-200 transition-colors`}
          >
            <MaterialIcon name="menu_book" className="text-[19px] text-sky-400" />
            {!sidebarCollapsed && <span className="truncate">Game Guide</span>}
          </button>
        </div>
      </aside>

      {/* ====================================================================
          MOBILE SLIDE-OVER SIDEBAR DRAWER (13 ITEMS)
         ==================================================================== */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/70"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-[#081122] border-r border-sky-400/25 flex flex-col justify-between p-3">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-display font-black text-sm tracking-tighter shadow-md shrink-0">
                  OTC
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-display font-black tracking-wider text-white leading-none">
                    ORD TO THE COURT
                  </span>
                  <span className="text-[9px] font-mono-tabular text-amber-400 font-bold tracking-widest leading-none mt-0.5">
                    OTC PRO
                  </span>
                </div>
              </div>
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="w-8 h-8 rounded-lg bg-[#0D1A32] flex items-center justify-center text-slate-300"
              >
                <MaterialIcon name="close" className="text-[19px]" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto py-3 space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigateTo(item.id)}
                    className={`w-full px-3 py-2.5 rounded-lg flex items-center gap-3 text-xs font-semibold ${
                      active
                        ? 'bg-sky-500/20 text-white border border-sky-400/45'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <MaterialIcon
                      name={item.icon}
                      filled={active}
                      className={`text-[20px] ${active ? 'text-sky-300' : 'text-slate-400'}`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* ====================================================================
          RIGHT STAGE: TOP SPORTS HEADER + SCROLLABLE ACTIVE PAGE
         ==================================================================== */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Console Status Bar */}
        <header className="h-15 shrink-0 px-4 sm:px-6 border-b border-sky-400/15 bg-[#081121]/95 flex items-center justify-between gap-4">
          {/* Left: Mobile Menu + Back Button + Current Section Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden w-9 h-9 rounded-lg bg-[#0D1A32] border border-white/10 flex items-center justify-center text-white shrink-0"
              aria-label="Open menu"
            >
              <MaterialIcon name="menu" className="text-[20px]" />
            </button>

            {activePage !== 'home' && (
              <button
                onClick={navigateBack}
                className="h-8 px-2.5 rounded-lg bg-[#0D1A32] hover:bg-[#132648] border border-white/10 flex items-center gap-1 text-xs font-semibold text-slate-200 transition-colors shrink-0"
              >
                <MaterialIcon name="arrow_back" className="text-[16px]" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}

            <div className="flex items-center gap-2 min-w-0">
              <MaterialIcon name={activeNavMeta.icon} className="text-[19px] text-sky-400" />
              <span className="text-lg font-display font-bold tracking-wide text-white truncate">
                {activeNavMeta.label.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Right: VP Currency + Account Shield + Quick Play CTA */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              onClick={() => setWalletOpen(true)}
              className="h-9 px-3 rounded-lg bg-[#0D1B34] hover:bg-[#132648] border border-amber-400/35 flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-white transition-colors"
              title="Open OTC Coins Wallet"
            >
              <MaterialIcon name="account_balance_wallet" className="text-[17px] text-amber-400" filled />
              <span>{save.career.volleyPoints.toLocaleString()}</span>
              <span className="text-amber-300 text-[11px]">OTC</span>
            </button>

            <button
              onClick={() => navigateTo('my_player')}
              className="hidden sm:flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-lg bg-[#0D1B34] hover:bg-[#132648] border border-sky-400/25 text-left transition-colors"
            >
              <LevelShieldBadge level={accountLevel.level} size="sm" />
              <div className="leading-tight">
                <div className="text-xs font-display font-bold text-white max-w-[110px] truncate">
                  {save.playerName}
                </div>
                <div className="text-[10px] font-mono-tabular text-sky-300">
                  {careerOvr} OVR · {rankedDivision.division}
                </div>
              </div>
            </button>

            <button
              onClick={() => launchConfiguredMatch()}
              className="h-9 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors shadow-md"
            >
              <MaterialIcon name="play_arrow" className="text-[18px]" filled />
              <span>Quick Play</span>
            </button>
          </div>
        </header>

        {/* Progression / Unlock Toast Notification */}
        {toast && (
          <div className="bg-[#0D1F3C] border-b border-amber-400/40 px-6 py-2 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-2.5 text-xs">
              <MaterialIcon name="workspace_premium" className="text-[18px] text-amber-400" filled />
              <span className="font-semibold text-white">{toast.headline}</span>
              <span className="text-slate-400">·</span>
              <span className="text-amber-300 font-mono-tabular">{toast.detail}</span>
            </div>
            <button
              onClick={() => setToast(null)}
              className="p-1 text-slate-400 hover:text-white transition-colors"
              aria-label="Dismiss notification"
            >
              <MaterialIcon name="close" className="text-[17px]" />
            </button>
          </div>
        )}

        {/* Active Page Viewport */}
        <main className="flex-1 overflow-y-auto">
          {/* ================================================================
              1. HOME — CLEAN AAA SPORTS DASHBOARD (UNCLUTTERED)
             ================================================================ */}
          {activePage === 'home' && (
            <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
              {/* Hero Grid: Featured Live 3D Player Card (5 cols) + Main Match / Career Stage (7 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Featured GLB Demonstration Athlete 3D Card */}
                <div className="lg:col-span-5 bg-gradient-to-b from-[#0E1E38] to-[#081120] border border-sky-400/30 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden min-h-[410px]">
                  <div className="flex items-start justify-between gap-3 relative z-10">
                    <div className="flex items-center gap-2.5">
                      <TeamCrestSvg
                        shortCode="OSA"
                        primary="#056CF2"
                        secondary="#D4FF00"
                        size={42}
                      />
                      <div>
                        <div className="text-[11px] font-mono-tabular text-sky-300">
                          #6 · OPP · 1.99m · SV.League Pro Athlete
                        </div>
                        <h2 className="text-2xl font-display font-bold text-white leading-none mt-0.5">
                          Luka Kovacevic
                        </h2>
                      </div>
                    </div>
                    <CircularOvrGauge rating={92} size={64} />
                  </div>

                  {/* Interactive Full-Body 3D GLTF Athlete Render (Media Day #6 Portrait + 360° Views) */}
                  <div className="relative h-72 my-2.5 rounded-xl overflow-hidden bg-[#1130AE] border border-sky-400/25">
                    <PlayerShowcase3D
                      athlete={save.career.athlete}
                      kit={{
                        primary: '#056CF2',
                        secondary: '#D4FF00',
                        shorts: '#103AA8',
                        liberoPrimary: '#F43F5E',
                        shoes: '#FF471A',
                      }}
                      pose={PoseState.IDLE}
                      clipOverride="media_portrait"
                      hairVariant="slicked_bun"
                      showBeard={true}
                      showKneePads={false}
                      useCustomKitOverlay={false}
                      quality={save.settings.characterQuality}
                      cameraFraming="full"
                      viewAngle="front"
                      showQuickAngleBar={true}
                      animateClip={true}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 relative z-10">
                    <div className="text-xs text-slate-300">
                      <span className="text-amber-300 font-semibold">45.5K Tris · 53 Bones</span>
                      <span className="text-slate-500 mx-1.5">·</span>
                      <span className="font-mono-tabular">GLB + 3D Crowd</span>
                    </div>
                    <button
                      onClick={() => navigateTo('my_player')}
                      className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-bold text-slate-950 flex items-center gap-1.5 transition-colors"
                    >
                      <MaterialIcon name="view_in_ar" className="text-[16px]" />
                      <span>Inspect 3D Player</span>
                    </button>
                  </div>
                </div>

                {/* Right Hero Action Banner: Continue Career & Quick Play */}
                <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-sky-400/30 min-h-[380px] flex flex-col justify-between">
                  <VisualPhoto
                    src={GAME_IMAGES.heroSpike}
                    alt="Volleyball World Tour Arena"
                    className="absolute inset-0 w-full h-full"
                    scrim="bottom"
                  />

                  <div className="relative z-10 p-6 flex items-center justify-between">
                    <div className="px-3 py-1 rounded-md bg-[#070E1C]/85 border border-sky-400/35 text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                      <MaterialIcon name="bolt" className="text-[15px] text-amber-400" filled />
                      <span>SEASON {save.career.seasonNumber} LIVE</span>
                    </div>
                    <div className="px-3 py-1 rounded-md bg-[#070E1C]/85 border border-white/15 text-xs font-mono-tabular text-slate-200">
                      {rankedDivision.fullLabel} · {save.account.onlineElo} RP
                    </div>
                  </div>

                  <div className="relative z-10 p-6 space-y-5">
                    <div>
                      <div className="text-xs font-semibold tracking-wider text-amber-300">
                        OFFICIAL 6V6 INDOOR & 2V2 BEACH SIMULATION
                      </div>
                      <h1 className="text-4xl sm:text-5xl font-display font-bold text-white leading-none mt-1">
                        DOMINATE THE WORLD COURT
                      </h1>
                    </div>

                    {/* Large Interactive Gaming Buttons */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <button
                        onClick={handleContinueCareer}
                        className="p-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-between transition-transform active:scale-[0.99] shadow-xl"
                      >
                        <div className="text-left">
                          <div className="text-[11px] font-bold opacity-80">
                            {save.career.created ? `WEEK ${save.career.currentWeek} FIXTURE` : 'START JOURNEY'}
                          </div>
                          <div className="text-xl font-display font-bold leading-tight">
                            CONTINUE CAREER
                          </div>
                        </div>
                        <MaterialIcon name="play_circle" className="text-[30px]" filled />
                      </button>

                      <button
                        onClick={() => launchConfiguredMatch()}
                        className="p-4 rounded-xl bg-[#0B1930]/95 hover:bg-[#12274A] border border-sky-400/50 text-white flex items-center justify-between transition-transform active:scale-[0.99] shadow-xl"
                      >
                        <div className="text-left">
                          <div className="text-[11px] font-semibold text-sky-300">
                            {selectedHomeTeam.shortCode} VS {selectedAwayTeam.shortCode}
                          </div>
                          <div className="text-xl font-display font-bold leading-tight">
                            QUICK PLAY
                          </div>
                        </div>
                        <MaterialIcon
                          name="sports_volleyball"
                          className="text-[28px] text-sky-300"
                          filled
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom 4 Clean Dashboard Cards: Latest Competition · Player Stats · Recent Achievements · Live Events */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Latest Competition */}
                <button
                  onClick={() => navigateTo('competitions')}
                  className="bg-[#0D182C] hover:bg-[#11203B] border border-sky-400/20 hover:border-amber-400/45 rounded-xl p-4 text-left flex flex-col justify-between space-y-4 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-300">LATEST COMPETITION</span>
                    <MaterialIcon name="emoji_events" className="text-[20px] text-amber-400" />
                  </div>
                  <div>
                    <div className="text-xl font-display font-bold text-white leading-tight">
                      {save.tournament.name}
                    </div>
                    <div className="text-xs text-slate-400 mt-1 font-mono-tabular">
                      Tier {save.tournament.tier} ·{' '}
                      {save.tournament.active ? 'In Progress' : 'Ready to Enter'}
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-sky-300 flex items-center gap-1">
                    <span>Open Bracket</span>
                    <MaterialIcon name="arrow_forward" className="text-[15px]" />
                  </div>
                </button>

                {/* 2. Player Statistics Summary */}
                <button
                  onClick={() => navigateTo('rankings')}
                  className="bg-[#0D182C] hover:bg-[#11203B] border border-sky-400/20 hover:border-sky-400/45 rounded-xl p-4 text-left flex flex-col justify-between space-y-4 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-sky-300">PLAYER STATISTICS</span>
                    <MaterialIcon name="leaderboard" className="text-[20px] text-sky-400" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono-tabular text-center">
                    <div className="p-2 rounded-lg bg-[#08101E]">
                      <div className="text-lg font-display font-bold text-white">
                        {save.records.offline.matchesWon + save.records.onlineVerified.matchesWon}
                      </div>
                      <div className="text-[10px] font-sans text-slate-400">Wins</div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#08101E]">
                      <div className="text-lg font-display font-bold text-white">
                        {save.career.careerTotals.kills}
                      </div>
                      <div className="text-[10px] font-sans text-slate-400">Kills</div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#08101E]">
                      <div className="text-lg font-display font-bold text-white">
                        {save.career.careerTotals.aces}
                      </div>
                      <div className="text-[10px] font-sans text-slate-400">Aces</div>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-sky-300 flex items-center gap-1">
                    <span>View Leaderboards</span>
                    <MaterialIcon name="arrow_forward" className="text-[15px]" />
                  </div>
                </button>

                {/* 3. Recent Achievements */}
                <button
                  onClick={() => navigateTo('rewards')}
                  className="bg-[#0D182C] hover:bg-[#11203B] border border-sky-400/20 hover:border-emerald-400/45 rounded-xl p-4 text-left flex flex-col justify-between space-y-4 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-300">
                      RECENT ACHIEVEMENTS
                    </span>
                    <MaterialIcon name="redeem" className="text-[20px] text-emerald-400" />
                  </div>
                  <div>
                    <div className="text-xl font-display font-bold text-white leading-tight">
                      {save.account.unlockedRewardIds.length} / {REWARDS_CATALOG.length} Unlocked
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Title: <span className="text-white">{save.account.equippedTitle}</span>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1">
                    <span>Daily Challenges</span>
                    <MaterialIcon name="arrow_forward" className="text-[15px]" />
                  </div>
                </button>

                {/* 4. News & Live Events */}
                <button
                  onClick={() => navigateTo('training')}
                  className="relative rounded-xl overflow-hidden border border-sky-400/20 hover:border-sky-400/50 p-4 text-left flex flex-col justify-between min-h-[168px] transition-all"
                >
                  <VisualPhoto
                    src={GAME_IMAGES.arenaOlympic}
                    alt="Live World Tour Event"
                    className="absolute inset-0 w-full h-full"
                    scrim="bottom"
                  />
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-300">LIVE EVENT · XP BOOST</span>
                    <MaterialIcon name="new_releases" className="text-[20px] text-amber-400" />
                  </div>
                  <div className="relative z-10">
                    <div className="text-xl font-display font-bold text-white leading-tight">
                      Pro All-Round Academy Camp
                    </div>
                    <div className="text-xs text-slate-200 mt-0.5">
                      Complete drills & 10-domain skill evaluations
                    </div>
                  </div>
                </button>
              </div>

              {/* Interactive Replay Studio — Watch Recent Match Highlights & Tactical Telestrator */}
              <ReplayStudio
                save={save}
                findTeamById={findTeamById}
                onLaunchRecommendedDrill={(drillId) => launchDrillSession(drillId)}
                compact
              />
            </div>
          )}

          {/* ================================================================
              2. PLAY — DEDICATED MATCH LAUNCHER
             ================================================================ */}
          {activePage === 'play' && (
            <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
              {/* 5 Large Interactive Match Mode Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                {[
                  {
                    title: 'Quick Match',
                    sub: 'Instant 6v6 or 2v2',
                    icon: 'flash_on',
                    img: GAME_IMAGES.heroSpike,
                    onClick: () => launchConfiguredMatch(),
                  },
                  {
                    title: 'Tournament Match',
                    sub: save.tournament.name,
                    icon: 'emoji_events',
                    img: GAME_IMAGES.worldCupTrophy,
                    onClick: () => navigateTo('competitions'),
                  },
                  {
                    title: 'Practice Match',
                    sub: '6v6 Scrimmage Lab',
                    icon: 'fitness_center',
                    img: GAME_IMAGES.arenaTraining,
                    onClick: () => launchDrillSession('free_practice'),
                  },
                  {
                    title: 'Ranked Match',
                    sub: `${rankedDivision.division} · ${save.account.onlineElo} RP`,
                    icon: 'public',
                    img: GAME_IMAGES.challengeBlock,
                    onClick: () => navigateTo('multiplayer'),
                  },
                  {
                    title: 'Beach 2v2',
                    sub: '16m × 8m Sand Pro',
                    icon: 'beach_access',
                    img: GAME_IMAGES.arenaBeach,
                    onClick: () => {
                      setQmFormat('BEACH_2V2');
                      setQmArenaId(ArenaId.BEACH_PRO);
                      launchConfiguredMatch(ArenaId.BEACH_PRO);
                    },
                  },
                ].map((mode) => (
                  <button
                    key={mode.title}
                    onClick={mode.onClick}
                    className="group relative h-44 rounded-2xl overflow-hidden border border-sky-400/25 hover:border-amber-400 text-left transition-all hover:-translate-y-0.5 shadow-lg"
                  >
                    <VisualPhoto
                      src={mode.img}
                      alt={mode.title}
                      className="absolute inset-0 w-full h-full"
                      scrim="bottom"
                    />
                    <div className="relative z-10 h-full p-4 flex flex-col justify-between">
                      <div className="w-9 h-9 rounded-lg bg-[#070E1C]/85 border border-white/15 flex items-center justify-center text-amber-400">
                        <MaterialIcon name={mode.icon} className="text-[20px]" filled />
                      </div>
                      <div>
                        <div className="text-[11px] text-sky-300 truncate">{mode.sub}</div>
                        <div className="text-xl font-display font-bold text-white leading-tight">
                          {mode.title}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Custom Match Setup: Opponent Faceoff + Difficulty + Arena */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Visual Opponent Selection */}
                <div className="lg:col-span-7 bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-2xl font-display font-bold text-white">
                      CUSTOM MATCHUP & OPPONENT
                    </h2>
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-lg border border-white/10">
                        {(
                          [
                            ['INDOOR_6V6', 'Indoor 6v6'],
                            ['BEACH_2V2', 'Beach 2v2'],
                          ] as const
                        ).map(([fmt, label]) => (
                          <button
                            key={fmt}
                            onClick={() => {
                              setQmFormat(fmt);
                              if (fmt === 'BEACH_2V2') {
                                setQmArenaId(ArenaId.BEACH_PRO);
                                setQmPointsPerSet(21);
                              } else if (qmArenaId === ArenaId.BEACH_PRO) {
                                setQmArenaId(ArenaId.OLYMPIC_GRAND);
                                setQmPointsPerSet(25);
                              }
                            }}
                            className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                              qmFormat === fmt
                                ? 'bg-amber-500 text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-lg border border-white/10">
                        {(['CLUB', 'NATIONAL'] as const).map((pw) => (
                          <button
                            key={pw}
                            onClick={() => {
                              const pool = getPoolTeams(pw);
                              setQmPathway(pw);
                              setQmHomeId(pool[0].id);
                              setQmAwayId(pool[1].id);
                            }}
                            className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                              qmPathway === pw
                                ? 'bg-sky-500 text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {pw === 'CLUB' ? 'Clubs' : 'Nations'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Home vs Away Crest & Jersey Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        sideLabel: 'YOUR TEAM (HOME)',
                        team: selectedHomeTeam,
                        kit: selectedHomeTeam.homeKit,
                        num: 10,
                        onSelect: (id: string) => setQmHomeId(id),
                      },
                      {
                        sideLabel: 'OPPONENT (AWAY)',
                        team: selectedAwayTeam,
                        kit: selectedAwayTeam.awayKit,
                        num: 8,
                        onSelect: (id: string) => setQmAwayId(id),
                      },
                    ].map((side) => (
                      <div
                        key={side.sideLabel}
                        className="p-4 bg-[#08101E] border border-white/10 rounded-xl space-y-3"
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold text-sky-300">
                          <span>{side.sideLabel}</span>
                          <span className="font-mono-tabular text-amber-300">
                            {side.team.prestige} OVR
                          </span>
                        </div>

                        <div className="flex items-center justify-center gap-4 py-1">
                          <TeamCrestSvg
                            shortCode={side.team.shortCode}
                            primary={side.team.homeKit.primary}
                            secondary={side.team.homeKit.secondary}
                            size={48}
                          />
                          <JerseyKitPreviewSvg kit={side.kit} number={side.num} size={58} />
                        </div>

                        <select
                          value={side.team.id}
                          onChange={(e) => side.onSelect(e.target.value)}
                          className="w-full px-3 py-2 bg-[#0D182C] border border-white/15 rounded-lg text-xs text-white font-semibold"
                        >
                          {qmPool.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.prestige} OVR)
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Difficulty, Rules & Launch Panel */}
                <div className="lg:col-span-5 bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-4">
                    <h3 className="text-xl font-display font-bold text-white">
                      DIFFICULTY & MATCH RULES
                    </h3>

                    <div className="grid grid-cols-3 gap-2">
                      {Object.values(AIDifficulty).map((diff) => (
                        <button
                          key={diff}
                          onClick={() => setQmDifficulty(diff)}
                          className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                            qmDifficulty === diff
                              ? 'bg-sky-500 text-slate-950 border-sky-300'
                              : 'bg-[#08101E] text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {diff}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Control Mode</label>
                        <select
                          value={qmMode}
                          onChange={(e) =>
                            setQmMode(e.target.value as '1P_VS_AI' | '2P_LOCAL' | 'AI_VS_AI')
                          }
                          className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                        >
                          <option value="1P_VS_AI">1P vs AI</option>
                          <option value="2P_LOCAL">2P Local Shared</option>
                          <option value="AI_VS_AI">Spectate AI vs AI</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Arena</label>
                        <select
                          value={qmArenaId}
                          onChange={(e) => setQmArenaId(e.target.value as ArenaId)}
                          className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                        >
                          {ARENAS.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Match Length</label>
                        <select
                          value={qmSetsToWin}
                          onChange={(e) => setQmSetsToWin(Number(e.target.value) as 1 | 2 | 3)}
                          className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                        >
                          <option value={1}>1 Set Sprint</option>
                          <option value={2}>Best of 3 Sets</option>
                          <option value={3}>Best of 5 Sets</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Points / Net</label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={qmPointsPerSet}
                            onChange={(e) =>
                              setQmPointsPerSet(Number(e.target.value) as 15 | 21 | 25)
                            }
                            className="w-1/2 px-2 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white font-mono-tabular"
                          >
                            <option value={15}>15 Pts</option>
                            <option value={21}>21 Pts</option>
                            <option value={25}>25 Pts</option>
                          </select>
                          <select
                            value={qmNetHeight}
                            onChange={(e) => setQmNetHeight(Number(e.target.value))}
                            className="w-1/2 px-2 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white font-mono-tabular"
                          >
                            <option value={2.43}>2.43m</option>
                            <option value={2.24}>2.24m</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => launchConfiguredMatch()}
                    className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xl tracking-wide rounded-xl flex items-center justify-center gap-2 transition-colors shadow-lg"
                  >
                    <MaterialIcon name="sports_volleyball" className="text-[22px]" filled />
                    <span>START 3D MATCH</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              3. CAREER — CAREER PROGRESSION, CONTRACTS, OBJECTIVES & SCHEDULE
             ================================================================ */}
          {activePage === 'career' && (
            <div className="animate-page-enter">
              <CareerHub
                career={save.career}
                account={save.account}
                save={save}
                findTeamById={findTeamById}
                onUpdateCareer={(nextCareer) => setSave((prev) => ({ ...prev, career: nextCareer }))}
                onLaunchCareerTraining={(targetDrillId) => {
                  const clubWithAthlete: TeamSpec = {
                    ...userClub,
                    roster: [save.career.athlete, ...userClub.roster.slice(1)],
                  };
                  launchMatchWithTunnel({
                    homeTeam: clubWithAthlete,
                    awayTeam: DEFAULT_TEAMS[1],
                    arenaId: ArenaId.TRAINING_LAB,
                    rules: {
                      setsToWin: 1,
                      pointsPerSet: 15,
                      decidingSetPoints: 15,
                      netHeightMeters: 2.43,
                      enableLibero: true,
                      enableRotationFaults: true,
                    },
                    controlMode: 'CAREER_LOCK',
                    difficulty: AIDifficulty.INTERMEDIATE,
                    careerPlayerId: save.career.athlete.id,
                    drillId: targetDrillId ?? 'spike_timing',
                  });
                }}
                onLaunchDailyChallenge={(challenge, autoCreatedCareer) =>
                  launchDailyChallengeSession(challenge, autoCreatedCareer)
                }
                onPlayCareerMatch={(opponentTeamId, isHome, isNational) => {
                  const baseTeam = findTeamById(
                    isNational && save.career.nationalTeamId
                      ? save.career.nationalTeamId
                      : save.career.clubTeamId
                  );
                  const updatedRoster = [...baseTeam.roster];
                  const roleSlot = updatedRoster.findIndex(
                    (r, idx) => idx < 6 && r.role === save.career.athlete.role
                  );
                  updatedRoster[roleSlot >= 0 ? roleSlot : 1] = save.career.athlete;

                  const nextFixture = save.career.schedule.find((m) => !m.played);

                  launchMatchWithTunnel({
                    homeTeam: { ...baseTeam, roster: updatedRoster },
                    awayTeam: findTeamById(opponentTeamId),
                    arenaId: isNational
                      ? ArenaId.OLYMPIC_GRAND
                      : isHome
                      ? ArenaId.METRO_DOME
                      : ArenaId.OLYMPIC_GRAND,
                    rules: {
                      setsToWin: 1,
                      pointsPerSet: 15,
                      decidingSetPoints: 15,
                      netHeightMeters: 2.43,
                      enableLibero: true,
                      enableRotationFaults: true,
                    },
                    controlMode: 'CAREER_LOCK',
                    difficulty: isNational ? AIDifficulty.PROFESSIONAL : AIDifficulty.ADVANCED,
                    careerPlayerId: save.career.athlete.id,
                    careerMatchWeek: isNational ? undefined : nextFixture?.week,
                    isNationalCareerMatch: Boolean(isNational),
                  });
                }}
              />
            </div>
          )}

          {/* ================================================================
              4. MY PLAYER — 3D PREVIEW, APPEARANCE, UNIFORMS & SKILL RADAR
             ================================================================ */}
          {activePage === 'my_player' && (
            <div className="space-y-4 animate-page-enter">
              <div className="max-w-6xl mx-auto px-5 sm:px-6 pt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CircularOvrGauge rating={careerOvr} size={56} />
                  <div>
                    <h1 className="text-2xl font-display font-bold text-white leading-none">
                      {save.career.athlete.firstName} {save.career.athlete.lastName} · #
                      {save.career.athlete.jerseyNumber} ({save.career.athlete.role})
                    </h1>
                    <p className="text-xs text-slate-400 mt-0.5">
                      3D Character Sculpt · Hairstyles · Uniforms · 12-Skill Progression
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-xl border border-white/10">
                  <button
                    onClick={() => setMyPlayerView('STUDIO_3D')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      myPlayerView === 'STUDIO_3D'
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MaterialIcon name="view_in_ar" className="text-[17px]" />
                    <span>3D Appearance & Uniform</span>
                  </button>
                  <button
                    onClick={() => setMyPlayerView('SKILLS_RADAR')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      myPlayerView === 'SKILLS_RADAR'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MaterialIcon name="radar" className="text-[17px]" />
                    <span>Attributes & 12-Skill Radar</span>
                  </button>
                </div>
              </div>

              {myPlayerView === 'STUDIO_3D' ? (
                <CharacterStudio
                  save={save}
                  goldKitUnlocked={save.account.unlockedRewardIds.includes('rw_alt_gold_kit')}
                  onUpdateSave={(updater) => setSave(updater)}
                  onToast={(headline, detail) => setToast({ id: Date.now(), headline, detail })}
                  onTestAthleteInMatch={(teamId, athleteId) => {
                    const home = findTeamById(teamId);
                    const oppBase =
                      DEFAULT_TEAMS.find((t) => t.id !== home.id) ?? DEFAULT_TEAMS[1];
                    launchMatchWithTunnel({
                      homeTeam: home,
                      awayTeam: findTeamById(oppBase.id),
                      arenaId: ArenaId.OLYMPIC_GRAND,
                      rules: {
                        setsToWin: 1,
                        pointsPerSet: 15,
                        decidingSetPoints: 15,
                        netHeightMeters: 2.43,
                        enableLibero: true,
                        enableRotationFaults: true,
                      },
                      controlMode: 'CAREER_LOCK',
                      difficulty: AIDifficulty.INTERMEDIATE,
                      careerPlayerId: athleteId,
                    });
                  }}
                />
              ) : (
                <div className="max-w-6xl mx-auto px-5 sm:px-6 pb-8">
                  <AthletePerformanceDashboard
                    career={save.career}
                    onUpdateCareer={(nextCareer) =>
                      setSave((prev) => ({ ...prev, career: nextCareer }))
                    }
                    onLaunchSkillDrill={(drillId) => launchDrillSession(drillId)}
                  />
                </div>
              )}
            </div>
          )}

          {/* ================================================================
              5. TEAMS — SQUAD SELECTION, FORMATIONS, LINE-UPS & SUBSTITUTIONS
             ================================================================ */}
          {activePage === 'teams' && (
            <TeamsManagerPage
              save={save}
              findTeamById={findTeamById}
              onUpdateSave={(updater) => setSave(updater)}
              onPlayWithTeam={(teamId, pathway) => {
                const pool = getPoolTeams(pathway);
                const opp = pool.find((t) => t.id !== teamId) ?? pool[1];
                setQmPathway(pathway);
                setQmHomeId(teamId);
                setQmAwayId(opp.id);
                launchMatchWithTunnel({
                  homeTeam: findTeamById(teamId),
                  awayTeam: findTeamById(opp.id),
                  arenaId: ArenaId.OLYMPIC_GRAND,
                  rules: {
                    setsToWin: 2,
                    pointsPerSet: 25,
                    decidingSetPoints: 15,
                    netHeightMeters: 2.43,
                    enableLibero: true,
                    enableRotationFaults: true,
                  },
                  controlMode: '1P_VS_AI',
                  difficulty: qmDifficulty,
                });
              }}
              onOpenKitStudio={() => {
                setMyPlayerView('STUDIO_3D');
                navigateTo('my_player');
              }}
            />
          )}

          {/* ================================================================
              6. COMPETITIONS — WORLD CUPS, LEAGUES, KNOCKOUTS & BRACKETS
             ================================================================ */}
          {activePage === 'competitions' && (
            <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-amber-400/35 min-h-[240px] flex flex-col justify-end">
                  <VisualPhoto
                    src={GAME_IMAGES.worldCupTrophy}
                    alt="Championship Trophy"
                    className="absolute inset-0 w-full h-full"
                    scrim="bottom"
                  />
                  <div className="relative z-10 p-5 space-y-1">
                    <div className="text-xs text-amber-300 font-mono-tabular">
                      Tier {save.tournament.tier} · +{save.tournament.rewardVP} VP · +
                      {save.tournament.rewardXP} XP
                    </div>
                    <h2 className="text-3xl font-display font-bold text-white leading-none">
                      {save.tournament.name}
                    </h2>
                    <div className="text-xs text-slate-300">
                      {save.tournament.pathway === 'NATIONAL' ? 'International Nations' : 'Pro Clubs'}{' '}
                      · {save.tournament.format.replace('_', ' ')}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 flex flex-col justify-between space-y-4">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {COMPETITION_TIERS_CATALOG.map((tPreset) => (
                      <button
                        key={tPreset.tier}
                        onClick={() => setCompTier(tPreset.tier)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          compTier === tPreset.tier
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-[#08101E] text-slate-300 hover:text-white'
                        }`}
                      >
                        Tier {tPreset.tier}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(
                      COMPETITION_TIERS_CATALOG.find((c) => c.tier === compTier)?.competitions ?? []
                    ).map((preset) => {
                      const pool = getPoolTeams(preset.pathway);
                      const chosenTeam =
                        pool.find((t) => t.id === compUserTeamId) ?? pool[0];
                      return (
                        <button
                          key={preset.name}
                          onClick={() => {
                            soundEngine.playMenuClick();
                            setSave((prev) => ({
                              ...prev,
                              tournament: createStructuredCompetition({
                                name: preset.name,
                                tier: compTier,
                                format: preset.format,
                                pathway: preset.pathway,
                                userTeamId: chosenTeam.id,
                                difficulty: preset.difficulty,
                                rewardVP: preset.rewardVP,
                                rewardXP: preset.rewardXP,
                              }),
                            }));
                          }}
                          className="p-3.5 rounded-xl bg-[#091224] border border-white/10 hover:border-amber-400/50 text-left space-y-1.5 transition-colors"
                        >
                          <div className="text-[11px] text-sky-300 font-medium">
                            {preset.format.replace('_', ' ')}
                          </div>
                          <div className="text-base font-display font-bold text-white leading-tight">
                            {preset.name}
                          </div>
                          <div className="text-[11px] text-amber-300 font-mono-tabular">
                            +{preset.rewardVP} VP · +{preset.rewardXP} XP
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
                    <select
                      value={compPathway}
                      onChange={(e) => {
                        const pw = e.target.value as 'CLUB' | 'NATIONAL';
                        setCompPathway(pw);
                        setCompUserTeamId(getPoolTeams(pw)[0].id);
                      }}
                      className="px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                    >
                      <option value="CLUB">Clubs</option>
                      <option value="NATIONAL">National</option>
                    </select>

                    <select
                      value={compUserTeamId}
                      onChange={(e) => setCompUserTeamId(e.target.value)}
                      className="px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                    >
                      {getPoolTeams(compPathway).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={compFormat}
                      onChange={(e) => setCompFormat(e.target.value as CompetitionFormat)}
                      className="px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                    >
                      <option value="KNOCKOUT">Knockout</option>
                      <option value="GROUP_KNOCKOUT">Group + Knockout</option>
                      <option value="LEAGUE">League</option>
                      <option value="BEST_OF_SERIES">Playoff Series</option>
                    </select>

                    {compFormat === 'BEST_OF_SERIES' ? (
                      <select
                        value={compSeriesWins}
                        onChange={(e) => setCompSeriesWins(Number(e.target.value) as 2 | 3)}
                        className="px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value={2}>Best of 3</option>
                        <option value={3}>Best of 5</option>
                      </select>
                    ) : (
                      <select
                        value={compTeamCount}
                        onChange={(e) => setCompTeamCount(Number(e.target.value) as 4 | 8)}
                        className="px-2.5 py-1.5 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value={8}>8 Teams</option>
                        <option value={4}>4 Teams</option>
                      </select>
                    )}

                    <label className="flex items-center gap-1.5 text-xs text-slate-300 px-1">
                      <input
                        type="checkbox"
                        checked={compThirdPlace}
                        onChange={(e) => setCompThirdPlace(e.target.checked)}
                      />
                      <span>3rd Place</span>
                    </label>

                    <button
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setSave((prev) => ({
                          ...prev,
                          tournament: createStructuredCompetition({
                            name:
                              compFormat === 'BEST_OF_SERIES'
                                ? 'Championship Series'
                                : `Tier ${compTier} Championship`,
                            tier: compTier,
                            format: compFormat,
                            pathway: compPathway,
                            userTeamId: compUserTeamId,
                            difficulty: qmDifficulty,
                            teamCount: compTeamCount,
                            seriesTargetWins: compSeriesWins,
                            includeThirdPlace: compThirdPlace,
                          }),
                        }));
                      }}
                      className="ml-auto px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors"
                    >
                      Create Cup
                    </button>
                  </div>
                </div>
              </div>

              {save.tournament.active && (
                <div className="space-y-6">
                  {save.tournament.championId && (
                    <div className="p-5 bg-[#102240] border border-amber-400/50 rounded-xl flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <MaterialIcon
                          name="emoji_events"
                          className="text-[36px] text-amber-400"
                          filled
                        />
                        <div>
                          <div className="text-xs text-amber-300 font-semibold">
                            CHAMPION CROWNED
                          </div>
                          <div className="text-2xl font-display font-bold text-white">
                            {findTeamById(save.tournament.championId).name}
                          </div>
                        </div>
                      </div>
                      <TeamCrestSvg
                        shortCode={findTeamById(save.tournament.championId).shortCode}
                        primary={findTeamById(save.tournament.championId).homeKit.primary}
                        secondary={findTeamById(save.tournament.championId).homeKit.secondary}
                        size={48}
                      />
                    </div>
                  )}

                  {save.tournament.standings.length > 0 && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      {(save.tournament.format === 'LEAGUE'
                        ? (['LEAGUE'] as const)
                        : (['A', 'B'] as const)
                      ).map((grpKey) => {
                        const rows = sortGroupStandings(
                          save.tournament.standings.filter((r) => r.group === grpKey)
                        );
                        if (rows.length === 0) return null;
                        return (
                          <div
                            key={grpKey}
                            className={`bg-[#0D182C] border border-sky-400/20 rounded-xl p-4 ${
                              grpKey === 'LEAGUE' ? 'lg:col-span-2' : ''
                            }`}
                          >
                            <div className="text-base font-display font-bold text-white mb-3">
                              {grpKey === 'LEAGUE' ? 'League Table' : `Group ${grpKey} Standings`}
                            </div>
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-slate-400 border-b border-white/10 text-left">
                                  <th className="py-2">#</th>
                                  <th className="py-2">Team</th>
                                  <th className="py-2 text-right">W</th>
                                  <th className="py-2 text-right">L</th>
                                  <th className="py-2 text-right">Sets</th>
                                  <th className="py-2 text-right">Pts</th>
                                </tr>
                              </thead>
                              <tbody>
                                {rows.map((r, idx) => {
                                  const tm = findTeamById(r.teamId);
                                  const isUser = r.teamId === save.tournament.userTeamId;
                                  return (
                                    <tr
                                      key={r.teamId}
                                      className={`border-b border-white/5 ${
                                        isUser ? 'bg-amber-500/15 text-white font-semibold' : ''
                                      }`}
                                    >
                                      <td className="py-2 font-mono-tabular">{idx + 1}</td>
                                      <td className="py-2 flex items-center gap-2">
                                        <TeamCrestSvg
                                          shortCode={tm.shortCode}
                                          primary={tm.homeKit.primary}
                                          secondary={tm.homeKit.secondary}
                                          size={24}
                                        />
                                        <span>{tm.name}</span>
                                      </td>
                                      <td className="py-2 text-right font-mono-tabular">{r.wins}</td>
                                      <td className="py-2 text-right font-mono-tabular">
                                        {r.losses}
                                      </td>
                                      <td className="py-2 text-right font-mono-tabular">
                                        {r.setsFor}-{r.setsAgainst}
                                      </td>
                                      <td className="py-2 text-right font-mono-tabular text-sky-300">
                                        {r.points}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(() => {
                    const nextUserMatch =
                      !save.tournament.championId &&
                      save.tournament.matches.find(
                        (m) =>
                          m.winnerId === null &&
                          m.teamAId &&
                          m.teamBId &&
                          (m.teamAId === save.tournament.userTeamId ||
                            m.teamBId === save.tournament.userTeamId)
                      );
                    if (!nextUserMatch) return null;
                    const tA = findTeamById(nextUserMatch.teamAId!);
                    const tB = findTeamById(nextUserMatch.teamBId!);
                    const userIsA = tA.id === save.tournament.userTeamId;
                    const home = userIsA ? tA : tB;
                    const away = userIsA ? tB : tA;

                    return (
                      <div className="bg-[#0F1F3A] border border-sky-400/35 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <TeamCrestSvg
                            shortCode={home.shortCode}
                            primary={home.homeKit.primary}
                            secondary={home.homeKit.secondary}
                            size={44}
                          />
                          <div>
                            <div className="text-xs text-sky-300">
                              Next Fixture · {nextUserMatch.label ?? nextUserMatch.round}
                            </div>
                            <div className="text-xl font-display font-bold text-white">
                              {home.name} vs {away.name}
                            </div>
                          </div>
                          <TeamCrestSvg
                            shortCode={away.shortCode}
                            primary={away.homeKit.primary}
                            secondary={away.homeKit.secondary}
                            size={44}
                          />
                        </div>
                        <button
                          onClick={() =>
                            launchMatchWithTunnel({
                              homeTeam: home,
                              awayTeam: away,
                              arenaId:
                                save.tournament.tier >= 4
                                  ? ArenaId.OLYMPIC_GRAND
                                  : ArenaId.METRO_DOME,
                              rules: {
                                setsToWin: 2,
                                pointsPerSet: 15,
                                decidingSetPoints: 15,
                                netHeightMeters: 2.43,
                                enableLibero: true,
                                enableRotationFaults: true,
                              },
                              controlMode: '1P_VS_AI',
                              difficulty: save.tournament.difficulty,
                              tournamentMatchId: nextUserMatch.id,
                            })
                          }
                          className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg flex items-center gap-1.5 transition-colors"
                        >
                          <MaterialIcon name="play_arrow" className="text-[18px]" filled />
                          <span>Play Competition Match</span>
                        </button>
                      </div>
                    );
                  })()}

                  {save.tournament.matches.some((m) =>
                    ['QF', 'SF', 'FINAL', 'THIRD'].includes(m.round)
                  ) && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {(
                        [
                          { rounds: ['QF'], title: 'Quarterfinals' },
                          { rounds: ['SF'], title: 'Semifinals' },
                          { rounds: ['FINAL', 'THIRD'], title: 'Medal Matches' },
                        ] as const
                      ).map((col) => {
                        const nodes = save.tournament.matches.filter((m) =>
                          (col.rounds as readonly string[]).includes(m.round)
                        );
                        if (nodes.length === 0) return <div key={col.title} />;
                        return (
                          <div key={col.title} className="space-y-3">
                            <h3 className="text-base font-display font-bold text-sky-300">
                              {col.title}
                            </h3>
                            {nodes.map((m) => {
                              const tA = m.teamAId ? findTeamById(m.teamAId) : null;
                              const tB = m.teamBId ? findTeamById(m.teamBId) : null;
                              return (
                                <div
                                  key={m.id}
                                  className={`bg-[#0D182C] border rounded-lg p-3.5 space-y-2 ${
                                    m.round === 'FINAL'
                                      ? 'border-amber-400/45'
                                      : 'border-white/10'
                                  }`}
                                >
                                  <div className="text-[10px] text-slate-400">
                                    {m.round === 'FINAL'
                                      ? 'Championship Final'
                                      : m.round === 'THIRD'
                                      ? 'Bronze Match'
                                      : m.id}
                                  </div>
                                  {[
                                    { team: tA, score: m.scoreA },
                                    { team: tB, score: m.scoreB },
                                  ].map((slot, sIdx) => (
                                    <div
                                      key={sIdx}
                                      className="flex items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        {slot.team ? (
                                          <TeamCrestSvg
                                            shortCode={slot.team.shortCode}
                                            primary={slot.team.homeKit.primary}
                                            secondary={slot.team.homeKit.secondary}
                                            size={22}
                                          />
                                        ) : (
                                          <div className="w-5 h-5 rounded bg-white/5" />
                                        )}
                                        <span
                                          className={`truncate ${
                                            slot.team && m.winnerId === slot.team.id
                                              ? 'text-amber-300 font-semibold'
                                              : 'text-slate-200'
                                          }`}
                                        >
                                          {slot.team ? slot.team.name : 'TBD'}
                                        </span>
                                      </div>
                                      <span className="font-mono-tabular text-white">
                                        {slot.score !== null ? slot.score : '–'}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {save.tournament.format === 'BEST_OF_SERIES' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {save.tournament.matches.map((m) => {
                        const tA = m.teamAId ? findTeamById(m.teamAId) : null;
                        const tB = m.teamBId ? findTeamById(m.teamBId) : null;
                        return (
                          <div
                            key={m.id}
                            className="bg-[#0D182C] border border-white/10 rounded-lg p-3.5 space-y-2"
                          >
                            <div className="text-xs font-semibold text-sky-300">{m.label}</div>
                            <div className="flex justify-between text-xs">
                              <span>{tA?.shortCode ?? 'HOM'}</span>
                              <span className="font-mono-tabular">{m.scoreA ?? '–'}</span>
                            </div>
                            <div className="flex justify-between text-xs">
                              <span>{tB?.shortCode ?? 'AWY'}</span>
                              <span className="font-mono-tabular">{m.scoreB ?? '–'}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================================================================
              7. MULTIPLAYER — ONLINE ROOMS, INVITE FRIENDS, RANKED & 2P
             ================================================================ */}
          {activePage === 'multiplayer' && (
            <div className="animate-page-enter">
              <MultiplayerHub
                playerName={save.playerName}
                onlineElo={save.account.onlineElo}
                onlineWins={save.account.onlineWins}
                onlineLosses={save.account.onlineLosses}
                onStartLocal2P={(home, away) =>
                  launchMatchWithTunnel({
                    homeTeam: home,
                    awayTeam: away,
                    arenaId: ArenaId.OLYMPIC_GRAND,
                    rules: {
                      setsToWin: 2,
                      pointsPerSet: 15,
                      decidingSetPoints: 15,
                      netHeightMeters: 2.43,
                      enableLibero: true,
                      enableRotationFaults: true,
                    },
                    controlMode: '2P_LOCAL',
                    difficulty: AIDifficulty.INTERMEDIATE,
                  })
                }
                onEnterAuthoritativeOnlineMatch={(
                  home,
                  away,
                  initialSnap,
                  sendInputFn,
                  subscribe
                ) => {
                  setOnlineRemoteSnap(initialSnap);
                  subscribe((snap) => setOnlineRemoteSnap(snap));
                  setSession({
                    homeTeam: home,
                    awayTeam: away,
                    arenaId: ArenaId.OLYMPIC_GRAND,
                    rules: {
                      setsToWin: 1,
                      pointsPerSet: 15,
                      decidingSetPoints: 15,
                      netHeightMeters: 2.43,
                      enableLibero: true,
                      enableRotationFaults: true,
                    },
                    controlMode: 'ONLINE_CLIENT',
                    difficulty: AIDifficulty.ADVANCED,
                    onlineSendInput: sendInputFn,
                  });
                }}
              />
            </div>
          )}

          {/* ================================================================
              8. TRAINING — 8 INTERACTIVE COURT MODULES + PRO COACHING HANDBOOK
             ================================================================ */}
          {activePage === 'training' && (
            <div className="max-w-6xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
                    <MaterialIcon name="fitness_center" className="text-[22px]" />
                  </div>
                  <div>
                    <h1 className="text-3xl font-display font-bold text-white leading-none">
                      TRAINING & PRO DEVELOPMENT
                    </h1>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
                      8 Interactive 3D Court Drills · 10-Domain Coach Evaluation System
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#08101E] rounded-xl border border-white/10">
                  <button
                    onClick={() => setTrainingView('ACADEMY_12')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      trainingView === 'ACADEMY_12'
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MaterialIcon name="school" className="text-[16px]" />
                    <span>12 Programmes</span>
                  </button>
                  <button
                    onClick={() => setTrainingView('DRILLS_3D')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      trainingView === 'DRILLS_3D'
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MaterialIcon name="sports_volleyball" className="text-[16px]" />
                    <span>3D Court Drills</span>
                  </button>
                  <button
                    onClick={() => setTrainingView('COACH_HANDBOOK')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      trainingView === 'COACH_HANDBOOK'
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MaterialIcon name="analytics" className="text-[16px]" />
                    <span>Evaluation Lab</span>
                  </button>
                </div>
              </div>

              {trainingView === 'ACADEMY_12' ? (
                <TrainingAcademyHub
                  save={save}
                  onUpdateSave={(updater) => setSave(updater)}
                  onLaunch3DDrill={(drillId) => launchDrillSession(drillId)}
                  onToast={(headline, detail) => setToast({ id: Date.now(), headline, detail })}
                />
              ) : trainingView === 'DRILLS_3D' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {TRAINING_MODULES_CATALOG.map((mod) => {
                    const done = save.completedDrills.includes(mod.drillId);
                    return (
                      <div
                        key={mod.key}
                        className="bg-[#0D182C] border border-sky-400/20 hover:border-sky-400/50 rounded-2xl overflow-hidden flex flex-col justify-between transition-all"
                      >
                        <div className="relative h-36">
                          <VisualPhoto
                            src={mod.photo}
                            alt={mod.title}
                            className="w-full h-full"
                            scrim="bottom"
                          />
                          <div className="absolute top-3 left-3 w-8 h-8 rounded-lg bg-[#070E1C]/85 border border-white/15 flex items-center justify-center text-sky-300">
                            <MaterialIcon name={mod.icon} className="text-[18px]" />
                          </div>
                          {done && (
                            <div className="absolute top-3 right-3 text-emerald-400">
                              <MaterialIcon name="check_circle" className="text-[20px]" filled />
                            </div>
                          )}
                          <div className="absolute bottom-3 left-3.5 right-3.5">
                            <div className="text-[10px] text-amber-300 font-semibold">
                              {mod.skillGainLabel}
                            </div>
                            <h3 className="text-lg font-display font-bold text-white leading-tight">
                              {mod.title}
                            </h3>
                          </div>
                        </div>

                        <div className="p-3.5 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400 truncate">{mod.category}</span>
                          <button
                            onClick={() => launchDrillSession(mod.drillId)}
                            className="px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs rounded-lg flex items-center gap-1 transition-colors shrink-0"
                          >
                            <MaterialIcon name="play_arrow" className="text-[16px]" filled />
                            <span>Train</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <CoachingHandbookHub
                  save={save}
                  onUpdateHandbook={(updater) =>
                    setSave((prev) => ({
                      ...prev,
                      academyHandbook: updater(prev.academyHandbook),
                    }))
                  }
                  onLaunch3DDrill={(drillId) => launchDrillSession(drillId)}
                />
              )}
            </div>
          )}

          {/* ================================================================
              9. STADIUMS — ARENA SHOWCASE, CROWD, LIGHTING & COURT OPTIONS
             ================================================================ */}
          {activePage === 'stadiums' && (
            <StadiumsShowcasePage
              save={save}
              selectedArenaId={qmArenaId}
              onSelectArena={(id) => {
                setQmArenaId(id);
                if (id === ArenaId.BEACH_PRO) {
                  setQmFormat('BEACH_2V2');
                }
              }}
              onUpdateSave={(updater) => setSave(updater)}
              onPlayInArena={(id) => {
                setQmArenaId(id);
                launchConfiguredMatch(id);
              }}
            />
          )}

          {/* ================================================================
              10. RANKINGS — GLOBAL, TEAMS, TOURNAMENTS, FRIENDS & STATS
             ================================================================ */}
          {activePage === 'rankings' && (
            <RankingsLeaderboardsPage
              save={save}
              findTeamById={findTeamById}
              onNavigateCompetitions={() => navigateTo('competitions')}
              onLaunchRecommendedDrill={(drillId) => launchDrillSession(drillId)}
              onOpenReplayStudio={() => navigateTo('career')}
            />
          )}

          {/* ================================================================
              11. REWARDS — DAILY CHALLENGES, WEEKLY GOALS, TROPHIES & UNLOCKS
             ================================================================ */}
          {activePage === 'rewards' && (
            <RewardsChallengesPage
              save={save}
              onUpdateSave={(updater) => setSave(updater)}
              onLaunchDailyChallenge={(challenge) => launchDailyChallengeSession(challenge)}
              onClaimToast={(headline, detail) => setToast({ id: Date.now(), headline, detail })}
            />
          )}

          {/* ================================================================
              12. PRO DEVELOPMENT & GEAR SHOP — 28 ATTRIBUTES, SPECIAL ABILITIES & KITS
             ================================================================ */}
          {activePage === 'shop' && (
            <div className="space-y-4 animate-page-enter">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-400 font-bold">
                    <MaterialIcon name="storefront" className="text-[22px]" />
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-display font-bold text-white leading-tight">
                      Pro Development & Upgrade Shop
                    </h2>
                    <p className="text-xs text-slate-400">
                      Upgrade 28 professional athlete skills, unlock 10 special abilities, or buy licensed team gear
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-[#0F172A] p-1 rounded-lg border border-white/10 font-semibold text-xs">
                  <button
                    onClick={() => setShopSubView('ATTRIBUTES')}
                    className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                      shopSubView === 'ATTRIBUTES'
                        ? 'bg-amber-500 text-slate-950 font-bold shadow-md'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MaterialIcon name="bolt" className="text-[15px]" />
                    <span>Skills & Abilities (28)</span>
                  </button>
                  <button
                    onClick={() => setShopSubView('COSMETICS')}
                    className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                      shopSubView === 'COSMETICS'
                        ? 'bg-amber-500 text-slate-950 font-bold shadow-md'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MaterialIcon name="checkroom" className="text-[15px]" />
                    <span>Uniforms & Shoes</span>
                  </button>
                </div>
              </div>

              {shopSubView === 'ATTRIBUTES' ? (
                <UpgradeShopPage
                  save={save}
                  onUpdateSave={(updater) => setSave(updater)}
                  onToast={(headline, detail) => setToast({ id: Date.now(), headline, detail })}
                  onLaunchDrill={(drillId) => launchDrillSession(drillId)}
                />
              ) : (
                <CosmeticsShopPage
                  save={save}
                  onUpdateSave={(updater) => setSave(updater)}
                  onShopToast={(headline, detail) => setToast({ id: Date.now(), headline, detail })}
                />
              )}
            </div>
          )}

          {/* ================================================================
              13. SETTINGS — GRAPHICS, AUDIO, CAMERA, CONTROLLER, PC & MOBILE
             ================================================================ */}
          {activePage === 'settings' && (
            <div className="max-w-5xl mx-auto p-5 sm:p-6 space-y-6 animate-page-enter">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
                  <MaterialIcon name="settings" className="text-[22px]" />
                </div>
                <div>
                  <h1 className="text-3xl font-display font-bold text-white leading-none">
                    GAME SETTINGS
                  </h1>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Graphics · Audio · Language · Camera · Controller · PC Keys & Mobile Touch
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* 1. Display, Graphics & Language */}
                <div className="bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-display font-bold text-sky-300">
                    <MaterialIcon name="monitor" className="text-[18px]" />
                    <span>GRAPHICS, RESOLUTION & LANGUAGE</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Graphics Preset</label>
                      <select
                        value={save.settings.graphicsPreset}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              graphicsPreset: e.target.value as 'low' | 'balanced' | 'ultra',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value="low">Mobile Low</option>
                        <option value="balanced">Balanced 60 FPS</option>
                        <option value="ultra">Ultra HDR Arena</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Resolution</label>
                      <select
                        value={save.settings.resolutionScale ?? 'native'}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              resolutionScale: e.target.value as '720p' | '1080p' | 'native',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value="720p">720p Performance</option>
                        <option value="1080p">1080p Full HD</option>
                        <option value="native">Native Display</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        3D Player Detail (LOD)
                      </label>
                      <select
                        value={save.settings.characterQuality}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              characterQuality: e.target.value as CharacterQualityTier,
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value="high_pc">High PC (LOD0)</option>
                        <option value="medium">Balanced (LOD1)</option>
                        <option value="mobile_opt">Mobile Fast (LOD2)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Language</label>
                      <select
                        value={save.settings.language ?? 'EN'}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              language: e.target.value as 'EN' | 'ES' | 'PT' | 'FR' | 'JP',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value="EN">English (International)</option>
                        <option value="ES">Español</option>
                        <option value="PT">Português</option>
                        <option value="FR">Français</option>
                        <option value="JP">日本語</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 2. Audio, Music & Camera */}
                <div className="bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-display font-bold text-sky-300">
                    <MaterialIcon name="volume_up" className="text-[18px]" />
                    <span>AUDIO, MUSIC & CAMERA</span>
                  </div>

                  <div className="space-y-3 font-mono-tabular">
                    <div>
                      <div className="flex justify-between text-xs text-slate-300 mb-1">
                        <span className="font-sans">Master Volume</span>
                        <span>{Math.round(save.settings.masterVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={save.settings.masterVolume}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, masterVolume: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-sky-400"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-slate-300 mb-1">
                        <span className="font-sans">Court SFX & Crowd</span>
                        <span>{Math.round(save.settings.sfxVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={save.settings.sfxVolume}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, sfxVolume: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-sky-400"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-slate-300 mb-1">
                        <span className="font-sans">Menu & Arena Music</span>
                        <span>{Math.round((save.settings.musicVolume ?? 0.65) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={save.settings.musicVolume ?? 0.65}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, musicVolume: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-amber-400"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-slate-300 mb-1">
                        <span className="font-sans">Camera Sensitivity</span>
                        <span>{save.settings.cameraSensitivity.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2.0}
                        step={0.1}
                        value={save.settings.cameraSensitivity}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              cameraSensitivity: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-sky-400"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Mobile Touch & Controller Settings */}
                <div className="bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 space-y-4 lg:col-span-2">
                  <div className="flex items-center gap-2 text-sm font-display font-bold text-sky-300">
                    <MaterialIcon name="sports_esports" className="text-[18px]" />
                    <span>CONTROLLER & MOBILE TOUCH LAYOUT</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Movement & Positioning Assist
                      </label>
                      <select
                        value={save.settings.assistLevel ?? 'semi'}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              assistLevel: e.target.value as 'assisted' | 'semi' | 'manual',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value="assisted">Assisted</option>
                        <option value="semi">Semi-Assisted (Pro Default)</option>
                        <option value="manual">Full Manual</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Mobile Touch Overlay
                      </label>
                      <select
                        value={save.settings.touchControlsMode}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              touchControlsMode: e.target.value as 'auto' | 'always' | 'off',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value="auto">Auto-Detect Screen</option>
                        <option value="always">Always Show Gaming Pad</option>
                        <option value="off">Hidden</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Touch Button Size
                      </label>
                      <select
                        value={save.settings.touchButtonScale ?? 'normal'}
                        onChange={(e) =>
                          setSave((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              touchButtonScale: e.target.value as 'compact' | 'normal' | 'large',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white"
                      >
                        <option value="compact">Compact</option>
                        <option value="normal">Standard</option>
                        <option value="large">Large Ergonomic</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                    {(
                      [
                        ['commentaryEnabled', 'Voice Commentary'],
                        ['showLandingIndicator', 'Ball Landing Ring'],
                        ['highContrastLines', 'High-Contrast Court'],
                        ['leftHandedTouch', 'Left-Handed Pad'],
                        ['hapticsEnabled', 'Mobile Haptics'],
                        ['controllerVibration', 'Controller Rumble'],
                        ['subtitlesEnabled', 'Match Callouts'],
                        ['physicsDebug', '3D Trajectory (F3)'],
                      ] as const
                    ).map(([field, label]) => (
                      <label
                        key={field}
                        className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer p-2.5 bg-[#08101E] rounded-lg border border-white/10"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(save.settings[field])}
                          onChange={(e) =>
                            setSave((prev) => ({
                              ...prev,
                              settings: { ...prev.settings, [field]: e.target.checked },
                            }))
                          }
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* 4. PC Keyboard Configuration (Including Block & Dive) */}
                <div className="bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 space-y-4 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-display font-bold text-sky-300">
                      <MaterialIcon name="keyboard" className="text-[18px]" />
                      <span>PC KEYBOARD CONFIGURATION (CLICK TO REBIND)</span>
                    </div>
                    <button
                      onClick={() =>
                        setSave((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            keyBindings: createDefaultSettings().keyBindings,
                          },
                        }))
                      }
                      className="text-xs text-amber-300 hover:text-white font-semibold"
                    >
                      Reset Default Keys
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                    {(
                      [
                        ['pass', 'Pass'],
                        ['set', 'Set'],
                        ['spike', 'Spike'],
                        ['jump', 'Jump'],
                        ['block', 'Block'],
                        ['dive', 'Dive'],
                        ['sprint', 'Sprint'],
                        ['switchPlayer', 'Switch'],
                      ] as const
                    ).map(([actionKey, label]) => {
                      const active = rebindingAction === actionKey;
                      const boundCode = save.settings.keyBindings?.[actionKey] ?? '';
                      return (
                        <button
                          key={actionKey}
                          type="button"
                          onClick={() => setRebindingAction(actionKey)}
                          className={`p-2.5 rounded-lg border text-left transition-colors ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-[#08101E] border-white/10 hover:border-sky-400/45 text-slate-200'
                          }`}
                        >
                          <div className="text-[11px] text-slate-400">{label}</div>
                          <div className="font-mono-tabular font-bold text-xs mt-0.5 text-white">
                            {active ? 'Press…' : boundCode.replace('Key', '')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Profile & Save Management */}
                <div className="bg-[#0D182C] border border-sky-400/20 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 lg:col-span-2">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400">Player Name:</span>
                    <input
                      value={save.playerName}
                      onChange={(e) =>
                        setSave((prev) => ({ ...prev, playerName: e.target.value.slice(0, 24) }))
                      }
                      aria-label="Player display name"
                      className="px-3 py-1.5 bg-[#08101E] border border-white/15 rounded-lg text-xs text-white font-semibold w-44"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => {
                        const blob = new Blob([JSON.stringify(save, null, 2)], {
                          type: 'application/json',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `ord_to_the_court_otc_save_v${save.schemaVersion}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-3.5 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg"
                    >
                      Export Save
                    </button>

                    <label className="px-3.5 py-2 text-xs font-semibold bg-[#08101E] border border-white/15 rounded-lg cursor-pointer hover:border-white/30">
                      Import Save
                      <input
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            try {
                              const parsed = JSON.parse(String(reader.result));
                              setSave(validateAndMigrateSave(parsed));
                              setSaveImportError(null);
                            } catch {
                              setSaveImportError('Invalid JSON save file.');
                            }
                          };
                          reader.readAsText(file);
                        }}
                      />
                    </label>

                    <button
                      onClick={() => setSave(createDefaultSaveFile())}
                      className="px-3.5 py-2 text-xs font-semibold bg-rose-950/60 border border-rose-500/35 text-rose-200 rounded-lg hover:bg-rose-900/60"
                    >
                      Reset Save
                    </button>

                    {saveImportError && (
                      <span className="text-xs text-rose-400">{saveImportError}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* SLIDE-OUT RIGHT SIDEBAR FOR RULES, CONTROLS & AUTOMATED QA */}
      <NotesSidebar
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        qaResults={qaResults}
        onRerunQa={() => setQaResults(runAllAutomatedTests())}
      />
    </div>
  );
}
