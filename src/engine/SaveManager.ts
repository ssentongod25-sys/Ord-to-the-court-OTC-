import {
  advanceStructuredCompetition,
  createStructuredCompetition,
  FEMALE_NATIONAL_TEAMS,
  NATIONAL_TEAMS,
} from './ProgressionSystem';
import {
  createDefaultAcademyHandbookState,
  computePlayerEvaluationMetrics,
} from './TacticalAndEvaluationEngine';
import {
  computeOverallRating,
  DEFAULT_TEAMS,
  defaultSpecialAbilityForRole,
  FEMALE_CLUB_TEAMS,
} from './TeamsData';
import {
  AcademyHandbookState,
  AccountProgressionState,
  AIDifficulty,
  AthleteGender,
  AthleteSkillSnapshot,
  AthleteSpec,
  CareerSeasonMatch,
  CareerState,
  PlayerAttributes,
  PlayerRecordsState,
  PlayerRole,
  RecordStatsBlock,
  SaveFileSchema,
  StoryProgressState,
  RankedLadderState,
  TeamSpec,
  TeamTacticsConfig,
  TournamentState,
  TwelveSkillDatum,
  TwelveSkillKey,
  UserSettings,
} from './Types';

export const SAVE_STORAGE_KEY = 'volleyworld_pro_save_v2';
export const SAVE_BACKUP_KEY = 'volleyworld_pro_save_v2_backup';
export const CURRENT_SCHEMA_VERSION = 3;

export function createDefaultSettings(): UserSettings {
  return {
    graphicsPreset: 'balanced',
    resolutionScale: 'native',
    characterQuality: 'high_pc',
    masterVolume: 0.75,
    sfxVolume: 0.85,
    musicVolume: 0.65,
    language: 'EN',
    commentaryEnabled: false,
    subtitlesEnabled: true,
    showLandingIndicator: true,
    highContrastLines: false,
    uiScale: 'normal',
    cameraSensitivity: 1.0,
    touchControlsMode: 'auto',
    assistLevel: 'semi',
    leftHandedTouch: false,
    touchButtonScale: 'normal',
    hapticsEnabled: true,
    controllerVibration: true,
    physicsDebug: false,
    keyBindings: {
      pass: 'KeyJ',
      set: 'KeyK',
      spike: 'KeyL',
      jump: 'Space',
      block: 'KeyB',
      dive: 'KeyV',
      ability: 'KeyE',
      sprint: 'ShiftLeft',
      switchPlayer: 'KeyQ',
    },
  };
}

export function createStarterCareerAthlete(
  firstName = 'Alex',
  lastName = 'Carter',
  role: PlayerRole = PlayerRole.OUTSIDE_HITTER,
  jerseyNumber = 10,
  heightMeters = 1.96,
  skinHex = '#E2AC85',
  hairHex = '#2E1E14',
  gender: AthleteGender = 'MALE'
): AthleteSpec {
  const isFemale = gender === 'FEMALE';
  return {
    id: 'career_user_athlete',
    firstName,
    lastName,
    jerseyNumber,
    role,
    gender,
    heightMeters,
    buildScale: isFemale ? 0.98 : 1.0,
    facePreset: isFemale ? 'classic_oval' : 'chiseled_athletic',
    bodyBuild: 'balanced_pro',
    eyeHex: '#4E3622',
    skinHex,
    hairHex,
    hairStyle: isFemale ? 'ponytail' : 'textured_crop',
    facialHair: 'none',
    kneePads: true,
    specialAbility: defaultSpecialAbilityForRole(role, 1),
    attributes: {
      servingPower: 68,
      servingAccuracy: 70,
      passing: 70,
      setting: 66,
      spikingPower: 72,
      spikingAccuracy: 70,
      blocking: 68,
      digging: 70,
      jumpReach: 72,
      movementSpeed: 73,
      reactionTime: 72,
      stamina: 76,
      tacticalAwareness: 70,
      consistency: 71,
    },
  };
}

export function generateCareerSchedule(
  teamId: string,
  pathway: 'CLUB' | 'NATIONAL' = 'CLUB',
  divisionOverride?: AthleteGender
): CareerSeasonMatch[] {
  const isFemale =
    divisionOverride === 'FEMALE' ||
    FEMALE_CLUB_TEAMS.some((t) => t.id === teamId) ||
    FEMALE_NATIONAL_TEAMS.some((t) => t.id === teamId);
  const pool =
    pathway === 'NATIONAL'
      ? isFemale
        ? FEMALE_NATIONAL_TEAMS
        : NATIONAL_TEAMS
      : isFemale
      ? FEMALE_CLUB_TEAMS
      : DEFAULT_TEAMS;
  const opponents = pool.filter((t) => t.id !== teamId);
  return opponents.map((opp, idx) => ({
    week: idx + 1,
    opponentTeamId: opp.id,
    isHome: idx % 2 === 0,
    isNationalMatch: pathway === 'NATIONAL',
    played: false,
  }));
}

export function extractTwelveSkills(attributes: PlayerAttributes): TwelveSkillDatum[] {
  const servingAvg = Math.round((attributes.servingPower + attributes.servingAccuracy) / 2);
  const spikingAvg = Math.round((attributes.spikingPower + attributes.spikingAccuracy) / 2);
  const servingTargetKey: keyof PlayerAttributes =
    attributes.servingPower <= attributes.servingAccuracy ? 'servingPower' : 'servingAccuracy';
  const spikingTargetKey: keyof PlayerAttributes =
    attributes.spikingPower <= attributes.spikingAccuracy ? 'spikingPower' : 'spikingAccuracy';

  return [
    {
      key: 'serving',
      shortCode: 'SER',
      label: 'Serving',
      group: 'OFFENSE',
      value: servingAvg,
      primaryAttrKey: servingTargetKey,
      recommendedDrillId: 'serve_targets',
    },
    {
      key: 'passing',
      shortCode: 'PAS',
      label: 'Passing',
      group: 'DEFENSE',
      value: attributes.passing,
      primaryAttrKey: 'passing',
      recommendedDrillId: 'serve_receive',
    },
    {
      key: 'setting',
      shortCode: 'SET',
      label: 'Setting',
      group: 'PLAYMAKING',
      value: attributes.setting,
      primaryAttrKey: 'setting',
      recommendedDrillId: 'setter_precision',
    },
    {
      key: 'spiking',
      shortCode: 'SPK',
      label: 'Spiking',
      group: 'OFFENSE',
      value: spikingAvg,
      primaryAttrKey: spikingTargetKey,
      recommendedDrillId: 'spike_timing',
    },
    {
      key: 'blocking',
      shortCode: 'BLK',
      label: 'Blocking',
      group: 'DEFENSE',
      value: attributes.blocking,
      primaryAttrKey: 'blocking',
      recommendedDrillId: 'net_blocking',
    },
    {
      key: 'digging',
      shortCode: 'DIG',
      label: 'Digging',
      group: 'DEFENSE',
      value: attributes.digging,
      primaryAttrKey: 'digging',
      recommendedDrillId: 'serve_receive',
    },
    {
      key: 'jumping',
      shortCode: 'JMP',
      label: 'Jumping',
      group: 'PHYSICAL',
      value: attributes.jumpReach,
      primaryAttrKey: 'jumpReach',
      recommendedDrillId: 'spike_timing',
    },
    {
      key: 'speed',
      shortCode: 'SPD',
      label: 'Speed',
      group: 'PHYSICAL',
      value: attributes.movementSpeed,
      primaryAttrKey: 'movementSpeed',
      recommendedDrillId: 'free_practice',
    },
    {
      key: 'reaction',
      shortCode: 'RCT',
      label: 'Reaction',
      group: 'DEFENSE',
      value: attributes.reactionTime,
      primaryAttrKey: 'reactionTime',
      recommendedDrillId: 'net_blocking',
    },
    {
      key: 'stamina',
      shortCode: 'STA',
      label: 'Stamina',
      group: 'PHYSICAL',
      value: attributes.stamina,
      primaryAttrKey: 'stamina',
      recommendedDrillId: 'free_practice',
    },
    {
      key: 'tactical',
      shortCode: 'TAC',
      label: 'Tactical',
      group: 'PLAYMAKING',
      value: attributes.tacticalAwareness,
      primaryAttrKey: 'tacticalAwareness',
      recommendedDrillId: 'free_practice',
    },
    {
      key: 'consistency',
      shortCode: 'CON',
      label: 'Consistency',
      group: 'PLAYMAKING',
      value: attributes.consistency,
      primaryAttrKey: 'consistency',
      recommendedDrillId: 'setter_precision',
    },
  ];
}

export function getRoleBenchmarkTwelveSkills(role: PlayerRole): Record<TwelveSkillKey, number> {
  switch (role) {
    case PlayerRole.SETTER:
      return {
        serving: 86,
        passing: 82,
        setting: 95,
        spiking: 76,
        blocking: 80,
        digging: 86,
        jumping: 82,
        speed: 88,
        reaction: 90,
        stamina: 88,
        tactical: 95,
        consistency: 93,
      };
    case PlayerRole.MIDDLE_BLOCKER:
      return {
        serving: 82,
        passing: 74,
        setting: 72,
        spiking: 90,
        blocking: 95,
        digging: 76,
        jumping: 93,
        speed: 82,
        reaction: 89,
        stamina: 85,
        tactical: 88,
        consistency: 86,
      };
    case PlayerRole.LIBERO:
    case PlayerRole.DEFENSIVE_SPECIALIST:
      return {
        serving: 80,
        passing: 95,
        setting: 86,
        spiking: 68,
        blocking: 65,
        digging: 96,
        jumping: 78,
        speed: 93,
        reaction: 95,
        stamina: 91,
        tactical: 92,
        consistency: 94,
      };
    case PlayerRole.OPPOSITE:
      return {
        serving: 91,
        passing: 78,
        setting: 75,
        spiking: 95,
        blocking: 88,
        digging: 82,
        jumping: 93,
        speed: 85,
        reaction: 86,
        stamina: 88,
        tactical: 86,
        consistency: 88,
      };
    case PlayerRole.OUTSIDE_HITTER:
    default:
      return {
        serving: 88,
        passing: 88,
        setting: 78,
        spiking: 92,
        blocking: 84,
        digging: 86,
        jumping: 91,
        speed: 88,
        reaction: 88,
        stamina: 89,
        tactical: 87,
        consistency: 89,
      };
  }
}

function areAttributesEqual(a: PlayerAttributes, b: PlayerAttributes): boolean {
  return (
    a.servingPower === b.servingPower &&
    a.servingAccuracy === b.servingAccuracy &&
    a.passing === b.passing &&
    a.setting === b.setting &&
    a.spikingPower === b.spikingPower &&
    a.spikingAccuracy === b.spikingAccuracy &&
    a.blocking === b.blocking &&
    a.digging === b.digging &&
    a.jumpReach === b.jumpReach &&
    a.movementSpeed === b.movementSpeed &&
    a.reactionTime === b.reactionTime &&
    a.stamina === b.stamina &&
    a.tacticalAwareness === b.tacticalAwareness &&
    a.consistency === b.consistency
  );
}

export function createSkillSnapshot(
  attributes: PlayerAttributes,
  role: PlayerRole,
  season: number,
  week: number,
  label: string
): AthleteSkillSnapshot {
  return {
    id: `snap_s${season}_w${week}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    season,
    week,
    ovr: computeOverallRating(attributes, role),
    timestamp: new Date().toISOString(),
    attributes: { ...attributes },
  };
}

export function recordCareerSkillSnapshot(
  career: CareerState,
  eventLabel: string
): AthleteSkillSnapshot[] {
  const existing = Array.isArray(career.skillHistory) ? [...career.skillHistory] : [];
  const starterBaseline =
    existing.length > 0
      ? existing[0]
      : createSkillSnapshot(
          createStarterCareerAthlete().attributes,
          career.athlete.role,
          1,
          1,
          'S1 W1 · Signing Day'
        );

  const history = existing.length > 0 ? existing : [starterBaseline];
  const latest = history[history.length - 1];
  const fullLabel = `S${career.seasonNumber} W${career.currentWeek} · ${eventLabel}`;

  if (areAttributesEqual(latest.attributes, career.athlete.attributes) && history.length > 1) {
    return history;
  }

  const nextSnap = createSkillSnapshot(
    career.athlete.attributes,
    career.athlete.role,
    career.seasonNumber,
    career.currentWeek,
    fullLabel
  );

  // Never overwrite index 0 (Signing Day baseline). Coalesce consecutive upgrades in the same week & label.
  if (
    history.length > 1 &&
    latest.season === career.seasonNumber &&
    latest.week === career.currentWeek &&
    latest.label === fullLabel
  ) {
    history[history.length - 1] = nextSnap;
    return history;
  }

  const appended = [...history, nextSnap];
  if (appended.length <= 24) return appended;
  // Preserve index 0 (Signing Day) + most recent 23 checkpoints
  return [appended[0], ...appended.slice(appended.length - 23)];
}

export function createDefaultCareerState(): CareerState {
  const standings: CareerState['standings'] = {};
  for (const t of DEFAULT_TEAMS) {
    standings[t.id] = { wins: 0, losses: 0, setsFor: 0, setsAgainst: 0, points: 0 };
  }

  const startClub = 'volley_titans';
  const starterAthlete = createStarterCareerAthlete();
  const initialSnap = createSkillSnapshot(
    starterAthlete.attributes,
    starterAthlete.role,
    1,
    1,
    'S1 W1 · Signing Day'
  );

  return {
    created: false,
    athlete: starterAthlete,
    clubTeamId: startClub,
    nationalTeamId: 'nat_usa',
    nationalSelected: false,
    pathwayMode: 'CLUB',
    currentTier: 1,
    highestTierWon: 0,
    volleyPoints: 250,
    xp: 0,
    level: 1,
    seasonNumber: 1,
    currentWeek: 1,
    schedule: generateCareerSchedule(startClub, 'CLUB'),
    standings,
    completedDailyByDate: {},
    dailySweepClaimedByDate: {},
    skillHistory: [initialSnap],
    totalCoinsEarned: 250,
    totalCoinsSpent: 0,
    transactions: [
      {
        id: 'tx_init_bonus',
        type: 'EARN',
        amount: 250,
        balanceAfter: 250,
        category: 'MILESTONE_REWARD',
        description: 'Rookie Signing Bonus',
        timestamp: new Date().toISOString(),
      },
    ],
    unlockedSkillNodeIds: [],
    trainingRecords: [],
    careerAwards: [],
    careerTotals: {
      matchesPlayed: 0,
      matchesWon: 0,
      kills: 0,
      aces: 0,
      blocks: 0,
      digs: 0,
      assists: 0,
      mvpAwards: 0,
      nationalCaps: 0,
      championshipsWon: 0,
    },
  };
}

const ROOM_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generatePersonalRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_LETTERS[Math.floor(Math.random() * ROOM_LETTERS.length)];
  }
  return code;
}

export function generateUniquePlayerId(): string {
  return `ath_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultAccountState(): AccountProgressionState {
  return {
    playerId: generateUniquePlayerId(),
    personalRoomCode: generatePersonalRoomCode(),
    totalXp: 0,
    recentXpGains: [],
    unlockedRewardIds: [],
    equippedTitle: 'Beginner',
    equippedBadge: 'None',
    onlineElo: 0,
    onlineWins: 0,
    onlineLosses: 0,
    ownedShopItemIds: [
      'uni_pro_home',
      'shoe_aero_white',
      'acc_kneepad_pro',
      'court_olympic_maple',
      'cel_fist_pump',
    ],
    equippedCosmetics: {
      uniformId: 'uni_pro_home',
      shoesId: 'shoe_aero_white',
      accessoryId: 'acc_kneepad_pro',
      courtThemeId: 'court_olympic_maple',
      celebrationId: 'cel_fist_pump',
    },
    claimedWeeklyIds: [],
  };
}

function emptyRecordBlock(): RecordStatsBlock {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    currentWinStreak: 0,
    longestWinStreak: 0,
    mostKillsInMatch: 0,
    mostBlocksInMatch: 0,
    mostAcesInMatch: 0,
    tournamentsWon: 0,
    leagueTitlesWon: 0,
    highestCareerOvr: 71,
  };
}

export function createDefaultRecordsState(): PlayerRecordsState {
  return {
    offline: emptyRecordBlock(),
    onlineVerified: emptyRecordBlock(),
  };
}

export function createNewTournament(
  userTeamId: string,
  difficulty: AIDifficulty,
  name = 'World Grand Prix Knockout'
): TournamentState {
  return createStructuredCompetition({
    name,
    tier: 3,
    format: 'KNOCKOUT',
    pathway: 'CLUB',
    userTeamId,
    difficulty,
    teamCount: 8,
    includeThirdPlace: true,
    rewardVP: 340,
    rewardXP: 600,
  });
}

export function advanceTournamentBracket(
  tourney: TournamentState,
  completedMatchId: string,
  setsA: number,
  setsB: number,
  _teams?: TeamSpec[]
): TournamentState {
  return advanceStructuredCompetition(tourney, completedMatchId, setsA, setsB);
}

export function createDefaultStoryState(): StoryProgressState {
  return {
    currentChapterIndex: 0,
    completedChapterIds: [],
    teammateBonds: {
      setter_mentor: 38,
      mb_anchor: 32,
      libero_ace: 35,
      opp_cannon: 30,
    },
    chapterBestGrades: {},
  };
}

export function createDefaultRankedLadderState(): RankedLadderState {
  return {
    rating: 0,
    wins: 0,
    losses: 0,
    streak: 0,
    highestRating: 0,
  };
}

export function createDefaultSaveFile(): SaveFileSchema {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    playerName: 'Alex Carter',
    settings: createDefaultSettings(),
    account: createDefaultAccountState(),
    records: createDefaultRecordsState(),
    career: createDefaultCareerState(),
    tournament: {
      active: false,
      name: 'World Club Championship',
      tier: 3,
      format: 'KNOCKOUT',
      pathway: 'CLUB',
      seriesTargetWins: 2,
      seriesWins: [0, 0],
      includeThirdPlace: true,
      userTeamId: 'volley_titans',
      difficulty: AIDifficulty.INTERMEDIATE,
      matches: [],
      standings: [],
      rewardVP: 340,
      rewardXP: 600,
      championId: null,
    },
    story: createDefaultStoryState(),
    rankedLadder: createDefaultRankedLadderState(),
    customKits: {},
    customPlayers: {},
    customTeams: [],
    teamTactics: {},
    completedDrills: [],
    matchHistory: [],
    savedReplays: [],
    academyHandbook: createDefaultAcademyHandbookState('Alex Carter', PlayerRole.OUTSIDE_HITTER),
  };
}

/**
 * Applies saved custom kits, per-athlete character appearance overrides, and custom lineup order to a team
 * so every customized player & starting-6 lineup looks identical in Menus, Career, Matches, and Replays.
 */
export function applyTeamCustomizations(
  baseTeam: TeamSpec,
  customKits: Record<string, SaveFileSchema['customKits'][string]>,
  customPlayers: Record<string, Partial<AthleteSpec>>,
  teamTactics?: Record<string, TeamTacticsConfig>
): TeamSpec {
  const kitOverride = customKits[baseTeam.id];
  const tactics = teamTactics?.[baseTeam.id];
  const recruited = Array.isArray(tactics?.recruitedPlayers) ? tactics!.recruitedPlayers! : [];
  const combinedBaseRoster = [
    ...baseTeam.roster,
    ...recruited.filter((r) => !baseTeam.roster.some((b) => b.id === r.id)),
  ];
  const mergedRoster = combinedBaseRoster.map((ath) => {
    const patch = customPlayers[ath.id];
    if (!patch) return ath;
    return {
      ...ath,
      ...patch,
      attributes: patch.attributes ? { ...ath.attributes, ...patch.attributes } : ath.attributes,
    };
  });

  let orderedRoster = mergedRoster;
  if (tactics && Array.isArray(tactics.rosterOrderIds) && tactics.rosterOrderIds.length > 0) {
    const byId = new Map(mergedRoster.map((a) => [a.id, a]));
    const picked: AthleteSpec[] = [];
    for (const id of tactics.rosterOrderIds) {
      const found = byId.get(id);
      if (found && !picked.includes(found)) {
        picked.push(found);
      }
    }
    for (const a of mergedRoster) {
      if (!picked.includes(a)) picked.push(a);
    }
    orderedRoster = picked;
  }

  return {
    ...baseTeam,
    homeKit: kitOverride ? { ...baseTeam.homeKit, ...kitOverride } : baseTeam.homeKit,
    roster: orderedRoster,
  };
}

export function validateAndMigrateSave(raw: unknown): SaveFileSchema {
  const fallback = createDefaultSaveFile();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Partial<SaveFileSchema>;
  const rawCareer = obj.career;
  const starterAttrs = createStarterCareerAthlete().attributes;
  const migratedSkillHistory: AthleteSkillSnapshot[] = (() => {
    if (rawCareer && Array.isArray(rawCareer.skillHistory) && rawCareer.skillHistory.length > 0) {
      return rawCareer.skillHistory.slice(0, 24);
    }
    const baseRole = rawCareer?.athlete?.role ?? PlayerRole.OUTSIDE_HITTER;
    const baseSnap = createSkillSnapshot(starterAttrs, baseRole, 1, 1, 'S1 W1 · Signing Day');
    if (rawCareer?.athlete?.attributes && !areAttributesEqual(starterAttrs, rawCareer.athlete.attributes)) {
      const currentSnap = createSkillSnapshot(
        rawCareer.athlete.attributes,
        baseRole,
        rawCareer.seasonNumber ?? 1,
        rawCareer.currentWeek ?? 1,
        `S${rawCareer.seasonNumber ?? 1} W${rawCareer.currentWeek ?? 1} · Current Form`
      );
      return [baseSnap, currentSnap];
    }
    return [baseSnap];
  })();

  const mergedCareer: CareerState =
    rawCareer && rawCareer.athlete
      ? {
          ...fallback.career,
          ...rawCareer,
          clubTeamId:
            rawCareer.clubTeamId === 'la_breakers'
              ? 'volley_titans'
              : rawCareer.clubTeamId || 'volley_titans',
          completedDailyByDate:
            rawCareer.completedDailyByDate && typeof rawCareer.completedDailyByDate === 'object'
              ? rawCareer.completedDailyByDate
              : {},
          dailySweepClaimedByDate:
            rawCareer.dailySweepClaimedByDate && typeof rawCareer.dailySweepClaimedByDate === 'object'
              ? rawCareer.dailySweepClaimedByDate
              : {},
          skillHistory: migratedSkillHistory,
          transactions: Array.isArray(rawCareer.transactions)
            ? rawCareer.transactions
            : fallback.career.transactions ?? [],
          unlockedSkillNodeIds: Array.isArray(rawCareer.unlockedSkillNodeIds)
            ? rawCareer.unlockedSkillNodeIds
            : [],
          trainingRecords: Array.isArray(rawCareer.trainingRecords)
            ? rawCareer.trainingRecords
            : [],
          careerAwards: Array.isArray(rawCareer.careerAwards) ? rawCareer.careerAwards : [],
          careerTotals: {
            ...fallback.career.careerTotals,
            ...(rawCareer.careerTotals ?? {}),
          },
        }
      : fallback.career;

  const mergedAccount: AccountProgressionState = obj.account
    ? {
        ...fallback.account,
        ...obj.account,
        playerId:
          typeof obj.account.playerId === 'string' && obj.account.playerId.trim().length >= 4
            ? obj.account.playerId
            : fallback.account.playerId,
        personalRoomCode:
          typeof obj.account.personalRoomCode === 'string' &&
          /^[A-Z0-9]{6}$/.test(obj.account.personalRoomCode.trim().toUpperCase())
            ? obj.account.personalRoomCode.trim().toUpperCase()
            : fallback.account.personalRoomCode,
        // Migrate legacy unplayed 1200 default to 0 RP so all fresh profiles start cleanly from 0
        onlineElo:
          (obj.account.onlineWins ?? 0) === 0 &&
          (obj.account.onlineLosses ?? 0) === 0 &&
          obj.account.onlineElo === 1200
            ? 0
            : Math.max(0, Number(obj.account.onlineElo) || 0),
        recentXpGains: Array.isArray(obj.account.recentXpGains) ? obj.account.recentXpGains.slice(0, 12) : [],
        unlockedRewardIds: Array.isArray(obj.account.unlockedRewardIds) ? obj.account.unlockedRewardIds : [],
        ownedShopItemIds: Array.isArray(obj.account.ownedShopItemIds)
          ? Array.from(new Set([...(fallback.account.ownedShopItemIds ?? []), ...obj.account.ownedShopItemIds]))
          : fallback.account.ownedShopItemIds,
        equippedCosmetics: {
          ...(fallback.account.equippedCosmetics!),
          ...(obj.account.equippedCosmetics ?? {}),
        },
        claimedWeeklyIds: Array.isArray(obj.account.claimedWeeklyIds)
          ? obj.account.claimedWeeklyIds
          : [],
      }
    : {
        ...fallback.account,
        totalXp: mergedCareer.xp || 0,
      };

  const mergedRecords: PlayerRecordsState = obj.records
    ? {
        offline: { ...fallback.records.offline, ...(obj.records.offline ?? {}) },
        onlineVerified: { ...fallback.records.onlineVerified, ...(obj.records.onlineVerified ?? {}) },
      }
    : fallback.records;

  const mergedTournament: TournamentState = obj.tournament
    ? {
        ...fallback.tournament,
        ...obj.tournament,
        matches: Array.isArray(obj.tournament.matches) ? obj.tournament.matches : [],
        standings: Array.isArray(obj.tournament.standings) ? obj.tournament.standings : [],
        seriesWins: Array.isArray(obj.tournament.seriesWins)
          ? (obj.tournament.seriesWins as [number, number])
          : [0, 0],
      }
    : fallback.tournament;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : fallback.updatedAt,
    playerName:
      typeof obj.playerName === 'string' && obj.playerName.trim()
        ? obj.playerName.slice(0, 24)
        : fallback.playerName,
    settings: {
      ...fallback.settings,
      ...(obj.settings ?? {}),
      keyBindings: {
        ...fallback.settings.keyBindings,
        ...(obj.settings?.keyBindings ?? {}),
      },
    },
    account: mergedAccount,
    records: mergedRecords,
    career: mergedCareer,
    tournament: mergedTournament,
    story:
      obj.story && typeof obj.story === 'object'
        ? {
            currentChapterIndex:
              typeof obj.story.currentChapterIndex === 'number' ? obj.story.currentChapterIndex : 0,
            completedChapterIds: Array.isArray(obj.story.completedChapterIds)
              ? obj.story.completedChapterIds
              : [],
            teammateBonds: {
              ...createDefaultStoryState().teammateBonds,
              ...(obj.story.teammateBonds ?? {}),
            },
            chapterBestGrades:
              obj.story.chapterBestGrades && typeof obj.story.chapterBestGrades === 'object'
                ? obj.story.chapterBestGrades
                : {},
          }
        : createDefaultStoryState(),
    rankedLadder:
      obj.rankedLadder && typeof obj.rankedLadder === 'object'
        ? {
            ...createDefaultRankedLadderState(),
            ...obj.rankedLadder,
            rating:
              (obj.rankedLadder.wins ?? 0) === 0 &&
              (obj.rankedLadder.losses ?? 0) === 0 &&
              obj.rankedLadder.rating === 1200
                ? 0
                : Math.max(0, Number(obj.rankedLadder.rating) || 0),
            highestRating:
              (obj.rankedLadder.wins ?? 0) === 0 &&
              (obj.rankedLadder.losses ?? 0) === 0 &&
              obj.rankedLadder.highestRating === 1200
                ? 0
                : Math.max(0, Number(obj.rankedLadder.highestRating) || 0),
          }
        : createDefaultRankedLadderState(),
    customKits: obj.customKits && typeof obj.customKits === 'object' ? obj.customKits : {},
    customPlayers:
      obj.customPlayers && typeof obj.customPlayers === 'object' ? obj.customPlayers : {},
    customTeams: Array.isArray(obj.customTeams) ? obj.customTeams.slice(0, 16) : [],
    teamTactics:
      obj.teamTactics && typeof obj.teamTactics === 'object' ? obj.teamTactics : {},
    completedDrills: Array.isArray(obj.completedDrills) ? obj.completedDrills : [],
    matchHistory: Array.isArray(obj.matchHistory) ? obj.matchHistory.slice(0, 40) : [],
    savedReplays: Array.isArray(obj.savedReplays) ? obj.savedReplays.slice(0, 6) : [],
    academyHandbook: (() => {
      const defHandbook = createDefaultAcademyHandbookState(
        typeof obj.playerName === 'string' && obj.playerName.trim()
          ? obj.playerName.slice(0, 24)
          : fallback.playerName,
        mergedCareer.athlete.role
      );
      if (!obj.academyHandbook || typeof obj.academyHandbook !== 'object') {
        return defHandbook;
      }
      const rawHb = obj.academyHandbook as Partial<AcademyHandbookState>;
      const validHistory =
        Array.isArray(rawHb.evaluationHistory) && rawHb.evaluationHistory.length > 0
          ? rawHb.evaluationHistory
              .filter((r) => r && r.input && r.metrics)
              .map((r, idx, arr) => {
                // Ensure migrated records always carry full 10-domain scores & adaptivePlan
                if (r.metrics.adaptivePlan && typeof r.metrics.domainScores?.movementAndPositioning === 'number') {
                  return r;
                }
                const baseComp = idx > 0 ? arr[0].metrics.overallComposite : undefined;
                const patchedInput = {
                  ...defHandbook.evaluationHistory[0].input,
                  ...r.input,
                };
                return {
                  ...r,
                  periodType: r.periodType ?? (idx === 0 ? 'BASELINE' : 'WEEKLY'),
                  input: patchedInput,
                  metrics: computePlayerEvaluationMetrics(patchedInput, baseComp),
                };
              })
              .slice(0, 36)
          : defHandbook.evaluationHistory;

      return {
        hasCompletedInitialIntake: Boolean(rawHb.hasCompletedInitialIntake),
        selectedLevel:
          rawHb.selectedLevel === 'BEGINNER' ||
          rawHb.selectedLevel === 'INTERMEDIATE' ||
          rawHb.selectedLevel === 'ADVANCED'
            ? rawHb.selectedLevel
            : defHandbook.selectedLevel,
        activeSessionFocus:
          rawHb.activeSessionFocus === 'INDIVIDUAL' || rawHb.activeSessionFocus === 'TEAM'
            ? rawHb.activeSessionFocus
            : defHandbook.activeSessionFocus,
        completedModuleIds: Array.isArray(rawHb.completedModuleIds) ? rawHb.completedModuleIds : [],
        completedAssessmentIds: Array.isArray(rawHb.completedAssessmentIds)
          ? rawHb.completedAssessmentIds
          : [],
        weeklyCheckoffIds: Array.isArray(rawHb.weeklyCheckoffIds) ? rawHb.weeklyCheckoffIds : [],
        evaluationHistory: validHistory.length > 0 ? validHistory : defHandbook.evaluationHistory,
      };
    })(),
  };
}

export function loadSaveFromStorage(): SaveFileSchema {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultSaveFile();
  }

  try {
    const primary = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (primary) {
      return validateAndMigrateSave(JSON.parse(primary));
    }
  } catch {
    try {
      const backup = window.localStorage.getItem(SAVE_BACKUP_KEY);
      if (backup) {
        return validateAndMigrateSave(JSON.parse(backup));
      }
    } catch {
      // Fall through to clean default
    }
  }

  return createDefaultSaveFile();
}

export function writeSaveToStorage(save: SaveFileSchema): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const updated: SaveFileSchema = {
      ...save,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    const serialized = JSON.stringify(updated);
    const existing = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (existing) {
      window.localStorage.setItem(SAVE_BACKUP_KEY, existing);
    }
    window.localStorage.setItem(SAVE_STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}
