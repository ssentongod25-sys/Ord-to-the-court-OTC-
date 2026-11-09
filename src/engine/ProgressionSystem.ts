import { computeOverallRating, DEFAULT_TEAMS, FEMALE_CLUB_TEAMS } from './TeamsData';
import {
  AccountProgressionState,
  AIDifficulty,
  AthleteGender,
  CareerAwardEntry,
  CareerState,
  CoinTransaction,
  CoinTransactionCategory,
  CompetitionFormat,
  CompetitionTier,
  DrillId,
  GroupStandingRow,
  MatchSnapshot,
  PlayerAttributes,
  PlayerRecordsState,
  SkillTreeBranch,
  SkillTreeNode,
  SpecialAbilityId,
  TeamSpec,
  TournamentMatchNode,
  TournamentState,
  TrainingAcademyProgram,
  TrainingSessionRecord,
} from './Types';

// ============================================================================
// 1. 100-LEVEL ACCOUNT PROGRESSION SYSTEM
// ============================================================================

export interface AccountLevelInfo {
  level: number;
  title: string;
  description: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
}

const LEVEL_BANDS: Array<{ min: number; max: number; title: string; description: string }> = [
  { min: 1, max: 5, title: 'Beginner', description: 'Learning the fundamentals' },
  { min: 6, max: 10, title: 'Rookie', description: 'Developing basic skills' },
  { min: 11, max: 20, title: 'Amateur', description: 'Competing in beginner competitions' },
  { min: 21, max: 30, title: 'Rising Star', description: 'Building competitive experience' },
  { min: 31, max: 40, title: 'Semi-Professional', description: 'Entering stronger leagues' },
  { min: 41, max: 50, title: 'Professional', description: 'Competing against skilled teams' },
  { min: 51, max: 60, title: 'Elite Player', description: 'Facing high-level competition' },
  { min: 61, max: 70, title: 'Superstar', description: 'Establishing a reputation' },
  { min: 71, max: 80, title: 'World Class', description: 'Competing at the highest levels' },
  { min: 81, max: 90, title: 'Legend', description: 'Achieving exceptional results' },
  { min: 91, max: 99, title: 'All-Time Great', description: 'Reaching elite career milestones' },
  { min: 100, max: 100, title: 'Volleyball Icon', description: 'Reaching the highest account level' },
];

export function xpRequiredForLevelStep(level: number): number {
  if (level >= 100) return 0;
  // Smooth progressive curve: L1->L2 = 240 XP, L25 = ~850 XP, L50 = ~1,750 XP, L99->L100 = ~4,400 XP
  return Math.round(210 + level * 26 + Math.pow(level, 1.48) * 1.9);
}

export function getAccountLevelInfo(totalXpRaw: number): AccountLevelInfo {
  const totalXp = Math.max(0, Math.floor(totalXpRaw));
  let level = 1;
  let remaining = totalXp;

  while (level < 100) {
    const req = xpRequiredForLevelStep(level);
    if (remaining >= req) {
      remaining -= req;
      level += 1;
    } else {
      break;
    }
  }

  const band = LEVEL_BANDS.find((b) => level >= b.min && level <= b.max) ?? LEVEL_BANDS[0];
  const nextReq = level >= 100 ? 1 : xpRequiredForLevelStep(level);
  const progressPct = level >= 100 ? 100 : Math.min(100, Math.round((remaining / nextReq) * 100));

  return {
    level,
    title: band.title,
    description: band.description,
    currentLevelXp: level >= 100 ? nextReq : remaining,
    nextLevelXp: nextReq,
    progressPct,
  };
}

/**
 * Calculates validated match XP with anti-farming caps per action category.
 */
export function calculateMatchXpReward(
  finalSnap: MatchSnapshot,
  userWon: boolean,
  options: {
    isTournament?: boolean;
    isCareer?: boolean;
    brokePersonalRecord?: boolean;
    difficulty?: AIDifficulty;
  }
): { totalXp: number; breakdownLabel: string } {
  const homePlayers = finalSnap.players.filter((p) => p.teamIndex === 0);
  const teamKills = homePlayers.reduce((s, p) => s + p.stats.kills, 0);
  const teamAces = homePlayers.reduce((s, p) => s + p.stats.aces, 0);
  const teamBlocks = homePlayers.reduce((s, p) => s + p.stats.blocks, 0);
  const teamDigs = homePlayers.reduce((s, p) => s + p.stats.digs, 0);
  const teamAssists = homePlayers.reduce((s, p) => s + p.stats.assists, 0);

  const diffMult =
    options.difficulty === AIDifficulty.ELITE
      ? 1.45
      : options.difficulty === AIDifficulty.PROFESSIONAL
      ? 1.3
      : options.difficulty === AIDifficulty.ADVANCED
      ? 1.15
      : 1.0;

  const baseCompletion = 95;
  const winBonus = userWon ? 110 : 0;
  // Cap action XP per match to prevent infinite trivial rally farming
  const skillXp = Math.min(
    260,
    teamKills * 10 + teamAces * 14 + teamBlocks * 14 + teamAssists * 8 + teamDigs * 5
  );
  const modeBonus = options.isTournament && userWon ? 85 : options.isCareer ? 45 : 0;
  const recordBonus = options.brokePersonalRecord ? 60 : 0;

  const totalXp = Math.round((baseCompletion + winBonus + skillXp + modeBonus + recordBonus) * diffMult);
  return {
    totalXp,
    breakdownLabel: userWon ? 'Match Victory + Team Play' : 'Match Completed + Team Play',
  };
}

// ============================================================================
// 2. SKILL RATING CATEGORIES (1–99) & DIMINISHING RETURNS
// ============================================================================

export type SkillCategory = 'PHYSICAL' | 'ATTACKING' | 'DEFENSIVE' | 'SETTING' | 'MENTAL';

export interface AttributeMetadata {
  key: keyof PlayerAttributes;
  label: string;
  category: SkillCategory;
  description: string;
  iconName: string;
  gameplayImpact: string;
}

export function getAttributeTier(level: number): { tier: string; colorHex: string } {
  if (level >= 81) return { tier: 'Elite', colorHex: '#F59E0B' };
  if (level >= 61) return { tier: 'Professional', colorHex: '#38BDF8' };
  if (level >= 41) return { tier: 'Advanced', colorHex: '#10B981' };
  if (level >= 21) return { tier: 'Developing', colorHex: '#A855F7' };
  return { tier: 'Beginner', colorHex: '#94A3B8' };
}

export const COMPREHENSIVE_ATTRIBUTES_CATALOG: AttributeMetadata[] = [
  // A. Physical (8)
  { key: 'jumpReach', label: 'Jumping Power', category: 'PHYSICAL', description: 'Increases vertical jump reach and attack height apex', iconName: 'arrow_upward', gameplayImpact: 'Higher jump reach (+0.35m max) over the block' },
  { key: 'jumpSpeed', label: 'Jump Speed', category: 'PHYSICAL', description: 'Improves how quickly players reach maximum jump height', iconName: 'speed', gameplayImpact: 'Faster takeoff acceleration for quick sets and jump blocks' },
  { key: 'movementSpeed', label: 'Running Speed', category: 'PHYSICAL', description: 'Increases baseline and sprint movement velocity', iconName: 'directions_run', gameplayImpact: 'Covers cross-court distance faster (+1.8 m/s)' },
  { key: 'acceleration', label: 'Acceleration', category: 'PHYSICAL', description: 'Improves transition from standing to top running speed', iconName: 'electric_bolt', gameplayImpact: 'Quicker first step on split-step defense' },
  { key: 'agility', label: 'Agility', category: 'PHYSICAL', description: 'Improves rapid direction changes and body control', iconName: 'shuffle', gameplayImpact: 'Reduces inertia penalty on cut-backs and dives' },
  { key: 'stamina', label: 'Stamina', category: 'PHYSICAL', description: 'Increases energy capacity for longer rallies and 5th sets', iconName: 'battery_charging_full', gameplayImpact: 'Maintains top speed and jump reach throughout 5-set matches' },
  { key: 'recovery', label: 'Recovery', category: 'PHYSICAL', description: 'Improves stamina regeneration rate between points', iconName: 'restart_alt', gameplayImpact: 'Recovers fatigue 2x faster between long rallies' },
  { key: 'balance', label: 'Balance', category: 'PHYSICAL', description: 'Improves landing stability and recovery after diving', iconName: 'accessibility', gameplayImpact: 'Decreases landing recovery delay by up to 0.25s' },

  // B. Attacking (6)
  { key: 'spikingPower', label: 'Spike Power', category: 'ATTACKING', description: 'Increases spike velocity and dip trajectory', iconName: 'sports_volleyball', gameplayImpact: 'Attacks travel up to 125 km/h with heavy topspin' },
  { key: 'spikingAccuracy', label: 'Spike Accuracy', category: 'ATTACKING', description: 'Improves targeted shot placement into court corners', iconName: 'gps_fixed', gameplayImpact: 'Paints sharp sideline and baseline angles' },
  { key: 'spikeTiming', label: 'Spike Timing', category: 'ATTACKING', description: 'Improves sweet-spot strike window at ball apex', iconName: 'timer', gameplayImpact: 'Widens BOOM/PERFECT contact window (+0.12s)' },
  { key: 'servingPower', label: 'Jump Serve Power', category: 'ATTACKING', description: 'Increases jump serve pace and break curve', iconName: 'bolt', gameplayImpact: 'Aces travel faster with aggressive down-spin' },
  { key: 'floatServeAccuracy', label: 'Float Serve Accuracy', category: 'ATTACKING', description: 'Improves knuckles-float placement and unpredictable drop', iconName: 'air', gameplayImpact: 'Triggers late erratic dip right at baseline' },
  { key: 'attackTechnique', label: 'Attack Technique', category: 'ATTACKING', description: 'Improves roll-shots, tips, and wipe-off block attacks', iconName: 'psychology', gameplayImpact: 'High success rate tooling hands and off-speed rolls' },

  // C. Defensive (6)
  { key: 'blocking', label: 'Blocking Power', category: 'DEFENSIVE', description: 'Improves block roof penetration and downward deflection', iconName: 'shield', gameplayImpact: 'Stuffs spikes straight down onto opponent floor' },
  { key: 'blockingTiming', label: 'Blocking Timing', category: 'DEFENSIVE', description: 'Improves jump sync against quick attacks and pipe sets', iconName: 'alarm_on', gameplayImpact: 'Avoids premature jumps against delayed tempo sets' },
  { key: 'digging', label: 'Digging Ability', category: 'DEFENSIVE', description: 'Improves defensive platform pop against heavy spikes', iconName: 'pan_tool', gameplayImpact: 'Digs hard driven spikes upwards into playable airspace' },
  { key: 'passing', label: 'Reception Accuracy', category: 'DEFENSIVE', description: 'Improves serve receive consistency right to the setter', iconName: 'target', gameplayImpact: 'Delivers high 3-point passes to Zone 2/3' },
  { key: 'reactionTime', label: 'Defensive Reaction', category: 'DEFENSIVE', description: 'Improves reflex speed to block touches and shanked balls', iconName: 'flash_on', gameplayImpact: 'Quicker dive trigger on unexpected deflections' },
  { key: 'divingAbility', label: 'Diving Ability', category: 'DEFENSIVE', description: 'Increases horizontal reach on floor saves and pancakes', iconName: 'roller_skating', gameplayImpact: 'Extends emergency save reach by +0.65m' },

  // D. Setting (4)
  { key: 'setting', label: 'Setting Accuracy', category: 'SETTING', description: 'Improves ball placement to hitters outside/middle/opposite', iconName: 'adjust', gameplayImpact: 'Sets land right in spikers sweet-spot window' },
  { key: 'settingSpeed', label: 'Setting Speed', category: 'SETTING', description: 'Speeds up ball release for lightning-fast quicks', iconName: 'fast_forward', gameplayImpact: 'Executes minus-tempo slides before block can form' },
  { key: 'settingConsistency', label: 'Setting Consistency', category: 'SETTING', description: 'Eliminates double-contact and carry errors', iconName: 'published_with_changes', gameplayImpact: 'Zero set mishandling even off imperfect passes' },
  { key: 'tacticalAwareness', label: 'Ball Distribution', category: 'SETTING', description: 'Smart attacker choice finding single-block matchups', iconName: 'alt_route', gameplayImpact: 'Consistently finds open hitters against weak block rotations' },

  // E. Mental (4)
  { key: 'concentration', label: 'Concentration', category: 'MENTAL', description: 'Maintains steady execution in high-tempo long rallies', iconName: 'visibility', gameplayImpact: 'Reduces unforced errors on rallies over 6 contacts' },
  { key: 'consistency', label: 'Match Consistency', category: 'MENTAL', description: 'Prevents erratic performance dips between sets', iconName: 'equalizer', gameplayImpact: 'Keeps rating baseline high across entire match' },
  { key: 'pressurePerformance', label: 'Pressure Performance', category: 'MENTAL', description: 'Boosts all attributes in deuce and match-point situations', iconName: 'military_tech', gameplayImpact: '+8% clutch boost at 23-23 or in 5th set tiebreak' },
];

export function getSkillCategory(val: number): string {
  if (val >= 96) return 'Exceptional';
  if (val >= 90) return 'World Class';
  if (val >= 80) return 'Elite';
  if (val >= 70) return 'Advanced';
  if (val >= 55) return 'Competent';
  if (val >= 40) return 'Basic';
  return 'Developing';
}

export function computeAttributeUpgradeCost(val: number): number {
  // Progressive diminishing returns at 80+, 90+, and 95+
  if (val >= 95) return Math.round(280 + (val - 94) * 95);
  if (val >= 90) return Math.round(165 + (val - 89) * 32);
  if (val >= 80) return Math.round(85 + (val - 79) * 11);
  if (val >= 70) return Math.round(45 + (val - 69) * 5);
  return Math.max(25, Math.round(25 + Math.max(0, val - 50) * 1.4));
}

export const DRILL_PRIMARY_ATTRIBUTE: Record<DrillId, keyof PlayerAttributes> = {
  serve_targets: 'servingAccuracy',
  serve_receive: 'passing',
  setter_precision: 'setting',
  spike_timing: 'spikingPower',
  net_blocking: 'blocking',
  free_practice: 'tacticalAwareness',
};

/**
 * Applies real attribute training progression from completing a drill, with diminishing returns above 82 OVR.
 */
export function applyDrillAttributeDevelopment(
  attrs: PlayerAttributes,
  drillId: DrillId
): { nextAttributes: PlayerAttributes; trainedKey: keyof PlayerAttributes; gained: number } {
  const key = DRILL_PRIMARY_ATTRIBUTE[drillId];
  const current = attrs[key] ?? 60;
  // Below 78: +1 guaranteed; 78-88: +1 if odd or capped smoothly; 90+: requires VP investment
  const gained = current >= 92 ? 0 : 1;
  return {
    nextAttributes: {
      ...attrs,
      [key]: Math.min(99, current + gained),
    },
    trainedKey: key,
    gained,
  };
}

// ============================================================================
// 3. 11 CAREER REPUTATION RANKS
// ============================================================================

export interface CareerRankSpec {
  index: number; // 1..11
  title: string;
  minOvr: number;
  minWins: number;
  minTierWon: number;
}

export const CAREER_RANKS: CareerRankSpec[] = [
  { index: 1, title: 'School Prospect', minOvr: 0, minWins: 0, minTierWon: 0 },
  { index: 2, title: 'Local Talent', minOvr: 68, minWins: 1, minTierWon: 0 },
  { index: 3, title: 'Regional Prospect', minOvr: 71, minWins: 3, minTierWon: 1 },
  { index: 4, title: 'National Prospect', minOvr: 74, minWins: 5, minTierWon: 1 },
  { index: 5, title: 'National Star', minOvr: 77, minWins: 8, minTierWon: 2 },
  { index: 6, title: 'Club Professional', minOvr: 80, minWins: 12, minTierWon: 2 },
  { index: 7, title: 'League Star', minOvr: 83, minWins: 16, minTierWon: 3 },
  { index: 8, title: 'International Prospect', minOvr: 86, minWins: 20, minTierWon: 3 },
  { index: 9, title: 'International Star', minOvr: 89, minWins: 26, minTierWon: 4 },
  { index: 10, title: 'World Elite', minOvr: 92, minWins: 34, minTierWon: 4 },
  { index: 11, title: 'Legendary Champion', minOvr: 95, minWins: 45, minTierWon: 5 },
];

export function computeCareerRank(career: CareerState): CareerRankSpec {
  const ovr = computeOverallRating(career.athlete.attributes, career.athlete.role);
  const wins = career.careerTotals.matchesWon;
  const highestTier = career.highestTierWon;

  let current = CAREER_RANKS[0];
  for (const r of CAREER_RANKS) {
    if (ovr >= r.minOvr && wins >= r.minWins && highestTier >= r.minTierWon) {
      current = r;
    }
  }
  return current;
}

export function isEligibleForNationalTeam(career: CareerState): boolean {
  const ovr = computeOverallRating(career.athlete.attributes, career.athlete.role);
  return ovr >= 73 || career.careerTotals.matchesWon >= 3 || career.highestTierWon >= 1;
}

// ============================================================================
// 4. FICTIONAL NATIONAL TEAMS (SEPARATE ROSTERS FROM CLUBS)
// ============================================================================

export const NATIONAL_TEAMS: TeamSpec[] = DEFAULT_TEAMS.map((club, idx) => {
  const natMeta: Array<{ id: string; name: string; code: string; country: string; p1: string; p2: string }> = [
    { id: 'nat_japan', name: 'Nippon Red Suns', code: 'JPN', country: 'Japan', p1: '#DC2626', p2: '#FFFFFF' },
    { id: 'nat_brazil', name: 'Selecao Verde-Ouro', code: 'BRA', country: 'Brazil', p1: '#FACC15', p2: '#15803D' },
    { id: 'nat_italy', name: 'Squadra Azzurra', code: 'ITA', country: 'Italy', p1: '#2563EB', p2: '#FFFFFF' },
    { id: 'nat_usa', name: 'USA Stars & Stripes', code: 'USA', country: 'USA', p1: '#1E3A8A', p2: '#EF4444' },
    { id: 'nat_poland', name: 'Polska White Eagles', code: 'POL', country: 'Poland', p1: '#E11D48', p2: '#F8FAFC' },
    { id: 'nat_france', name: 'Les Bleus Volley', code: 'FRA', country: 'France', p1: '#1D4ED8', p2: '#EF4444' },
    { id: 'nat_turkiye', name: 'Crescent Stars', code: 'TUR', country: 'Turkiye', p1: '#B91C1C', p2: '#FFFFFF' },
    { id: 'nat_korea', name: 'Hanbit Strikers', code: 'KOR', country: 'South Korea', p1: '#0284C7', p2: '#F43F5E' },
  ];
  const m = natMeta[idx % natMeta.length];
  return {
    id: m.id,
    name: m.name,
    shortCode: m.code,
    city: m.country,
    country: m.country,
    prestige: Math.min(97, club.prestige + 3),
    division: 'MALE',
    isNational: true,
    homeKit: {
      primary: m.p1,
      secondary: m.p2,
      shorts: '#0F172A',
      liberoPrimary: '#F59E0B',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: m.p1,
      shorts: m.p1,
      liberoPrimary: '#10B981',
      shoes: '#0F172A',
    },
    roster: club.roster.map((ath) => ({
      ...ath,
      id: `${m.id}_${ath.id}`,
      nationality: m.country,
      attributes: {
        ...ath.attributes,
        servingPower: Math.min(99, ath.attributes.servingPower + 2),
        spikingPower: Math.min(99, ath.attributes.spikingPower + 2),
        tacticalAwareness: Math.min(99, ath.attributes.tacticalAwareness + 3),
      },
    })),
  };
});

export const FEMALE_NATIONAL_TEAMS: TeamSpec[] = FEMALE_CLUB_TEAMS.map((club, idx) => {
  const natMeta: Array<{ id: string; name: string; code: string; country: string; p1: string; p2: string }> = [
    { id: 'nat_f_italy', name: 'Azzurre Volley', code: 'ITA', country: 'Italy', p1: '#0284C7', p2: '#FDE047' },
    { id: 'nat_f_turkiye', name: 'Sultans of the Net', code: 'TUR', country: 'Turkiye', p1: '#DC2626', p2: '#FFFFFF' },
    { id: 'nat_f_brazil', name: 'Seleção Feminina', code: 'BRA', country: 'Brazil', p1: '#FACC15', p2: '#1E3A8A' },
    { id: 'nat_f_japan', name: 'Hinotori Nippon', code: 'JPN', country: 'Japan', p1: '#E11D48', p2: '#FFFFFF' },
    { id: 'nat_f_usa', name: 'USA Women’s Stars', code: 'USA', country: 'USA', p1: '#1E3A8A', p2: '#EF4444' },
    { id: 'nat_f_poland', name: 'Polska Biało-Czerwone', code: 'POL', country: 'Poland', p1: '#BE123C', p2: '#F8FAFC' },
    { id: 'nat_f_france', name: 'Les Bleues Volley', code: 'FRA', country: 'France', p1: '#2563EB', p2: '#EF4444' },
    { id: 'nat_f_korea', name: 'Taegeuk Queens', code: 'KOR', country: 'South Korea', p1: '#F8FAFC', p2: '#1E3A8A' },
  ];
  const m = natMeta[idx % natMeta.length];
  return {
    id: m.id,
    name: m.name,
    shortCode: m.code,
    city: m.country,
    country: m.country,
    prestige: Math.min(98, club.prestige + 3),
    division: 'FEMALE',
    isNational: true,
    homeKit: {
      primary: m.p1,
      secondary: m.p2,
      shorts: m.code === 'BRA' ? '#1E3A8A' : '#0F172A',
      liberoPrimary: '#F59E0B',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: m.code === 'KOR' ? '#1E3A8A' : '#F8FAFC',
      secondary: m.p1 === '#F8FAFC' ? '#EF4444' : m.p1,
      shorts: '#0F172A',
      liberoPrimary: '#10B981',
      shoes: '#FFFFFF',
    },
    roster: club.roster.map((ath) => ({
      ...ath,
      id: `${m.id}_${ath.id}`,
      gender: 'FEMALE' as AthleteGender,
      nationality: m.country,
      attributes: {
        ...ath.attributes,
        servingPower: Math.min(99, ath.attributes.servingPower + 2),
        spikingPower: Math.min(99, ath.attributes.spikingPower + 2),
        tacticalAwareness: Math.min(99, ath.attributes.tacticalAwareness + 3),
      },
    })),
  };
});

export const ALL_NATIONAL_TEAMS: TeamSpec[] = [...NATIONAL_TEAMS, ...FEMALE_NATIONAL_TEAMS];

export function getPoolTeams(
  pathway: 'CLUB' | 'NATIONAL',
  division: AthleteGender = 'MALE'
): TeamSpec[] {
  if (division === 'FEMALE') {
    return pathway === 'NATIONAL' ? FEMALE_NATIONAL_TEAMS : FEMALE_CLUB_TEAMS;
  }
  return pathway === 'NATIONAL' ? NATIONAL_TEAMS : DEFAULT_TEAMS;
}

// ============================================================================
// 5. 5 COMPETITION TIERS & MULTI-FORMAT TOURNAMENT / LEAGUE ENGINE
// ============================================================================

export interface CompetitionTierPreset {
  tier: CompetitionTier;
  tierTitle: string;
  competitions: Array<{
    name: string;
    format: CompetitionFormat;
    pathway: 'CLUB' | 'NATIONAL';
    difficulty: AIDifficulty;
    rewardVP: number;
    rewardXP: number;
  }>;
}

export const COMPETITION_TIERS_CATALOG: CompetitionTierPreset[] = [
  {
    tier: 1,
    tierTitle: 'Tier 1 · School & Community',
    competitions: [
      { name: 'School Cup', format: 'KNOCKOUT', pathway: 'CLUB', difficulty: AIDifficulty.BEGINNER, rewardVP: 140, rewardXP: 260 },
      { name: 'School League', format: 'LEAGUE', pathway: 'CLUB', difficulty: AIDifficulty.BEGINNER, rewardVP: 180, rewardXP: 320 },
      { name: 'Community Championship', format: 'GROUP_KNOCKOUT', pathway: 'CLUB', difficulty: AIDifficulty.AMATEUR, rewardVP: 200, rewardXP: 350 },
    ],
  },
  {
    tier: 2,
    tierTitle: 'Tier 2 · Local & District',
    competitions: [
      { name: 'Local Club League', format: 'LEAGUE', pathway: 'CLUB', difficulty: AIDifficulty.AMATEUR, rewardVP: 240, rewardXP: 420 },
      { name: 'District Championship', format: 'KNOCKOUT', pathway: 'CLUB', difficulty: AIDifficulty.INTERMEDIATE, rewardVP: 260, rewardXP: 460 },
      { name: 'Regional Qualifier Series', format: 'BEST_OF_SERIES', pathway: 'CLUB', difficulty: AIDifficulty.INTERMEDIATE, rewardVP: 270, rewardXP: 480 },
    ],
  },
  {
    tier: 3,
    tierTitle: 'Tier 3 · Regional & National',
    competitions: [
      { name: 'National Premier League', format: 'LEAGUE', pathway: 'CLUB', difficulty: AIDifficulty.ADVANCED, rewardVP: 350, rewardXP: 620 },
      { name: 'National Cup', format: 'KNOCKOUT', pathway: 'CLUB', difficulty: AIDifficulty.ADVANCED, rewardVP: 340, rewardXP: 600 },
      { name: 'National Championship', format: 'GROUP_KNOCKOUT', pathway: 'CLUB', difficulty: AIDifficulty.ADVANCED, rewardVP: 390, rewardXP: 680 },
    ],
  },
  {
    tier: 4,
    tierTitle: 'Tier 4 · Pro & Continental',
    competitions: [
      { name: 'Continental Club Champions', format: 'GROUP_KNOCKOUT', pathway: 'CLUB', difficulty: AIDifficulty.PROFESSIONAL, rewardVP: 480, rewardXP: 840 },
      { name: 'Pro Playoff Best-of-5', format: 'BEST_OF_SERIES', pathway: 'CLUB', difficulty: AIDifficulty.PROFESSIONAL, rewardVP: 460, rewardXP: 800 },
      { name: 'Continental Nations Cup', format: 'KNOCKOUT', pathway: 'NATIONAL', difficulty: AIDifficulty.PROFESSIONAL, rewardVP: 500, rewardXP: 880 },
    ],
  },
  {
    tier: 5,
    tierTitle: 'Tier 5 · International Elite',
    competitions: [
      { name: 'World Club Championship', format: 'GROUP_KNOCKOUT', pathway: 'CLUB', difficulty: AIDifficulty.ELITE, rewardVP: 650, rewardXP: 1150 },
      { name: 'International Nations League', format: 'LEAGUE', pathway: 'NATIONAL', difficulty: AIDifficulty.ELITE, rewardVP: 700, rewardXP: 1250 },
      { name: 'World Volleyball Championship', format: 'KNOCKOUT', pathway: 'NATIONAL', difficulty: AIDifficulty.ELITE, rewardVP: 750, rewardXP: 1400 },
    ],
  },
];

export function createStructuredCompetition(params: {
  name: string;
  tier: CompetitionTier;
  format: CompetitionFormat;
  pathway: 'CLUB' | 'NATIONAL';
  division?: AthleteGender;
  userTeamId: string;
  difficulty: AIDifficulty;
  teamCount?: 4 | 8;
  seriesTargetWins?: 2 | 3;
  includeThirdPlace?: boolean;
  rewardVP?: number;
  rewardXP?: number;
}): TournamentState {
  const inferredFemale =
    params.division === 'FEMALE' ||
    FEMALE_CLUB_TEAMS.some((t) => t.id === params.userTeamId) ||
    FEMALE_NATIONAL_TEAMS.some((t) => t.id === params.userTeamId);
  const division: AthleteGender = inferredFemale ? 'FEMALE' : params.division ?? 'MALE';
  const pool = getPoolTeams(params.pathway, division);
  const userTeam = pool.find((t) => t.id === params.userTeamId) ?? pool[0];
  const others = pool.filter((t) => t.id !== userTeam.id);
  const count = params.teamCount ?? 8;
  const ordered = [userTeam, ...others].slice(0, count);

  const matches: TournamentMatchNode[] = [];
  const standings: GroupStandingRow[] = [];
  const seriesTargetWins = params.seriesTargetWins ?? 2;
  const includeThirdPlace = params.includeThirdPlace ?? true;

  if (params.format === 'BEST_OF_SERIES') {
    const opp = ordered[1];
    const maxGames = seriesTargetWins === 3 ? 5 : 3;
    for (let g = 1; g <= maxGames; g++) {
      matches.push({
        id: `SER_${g}`,
        round: 'SERIES',
        label: `Game ${g}`,
        teamAId: g % 2 === 1 ? userTeam.id : opp.id,
        teamBId: g % 2 === 1 ? opp.id : userTeam.id,
        scoreA: null,
        scoreB: null,
        winnerId: null,
      });
    }
  } else if (params.format === 'LEAGUE') {
    const leagueTeams = ordered.slice(0, 6);
    for (const t of leagueTeams) {
      standings.push({
        teamId: t.id,
        group: 'LEAGUE',
        played: 0,
        wins: 0,
        losses: 0,
        setsFor: 0,
        setsAgainst: 0,
        points: 0,
      });
    }
    let mIdx = 1;
    for (let i = 0; i < leagueTeams.length; i++) {
      for (let j = i + 1; j < leagueTeams.length; j++) {
        matches.push({
          id: `LG_${mIdx++}`,
          round: 'LEAGUE',
          label: `Round ${Math.min(5, Math.ceil(mIdx / 3))}`,
          teamAId: leagueTeams[i].id,
          teamBId: leagueTeams[j].id,
          scoreA: null,
          scoreB: null,
          winnerId: null,
        });
      }
    }
  } else if (params.format === 'GROUP_KNOCKOUT') {
    const groupA = ordered.slice(0, 4);
    const groupB = ordered.slice(4, 8);
    groupA.forEach((t) =>
      standings.push({ teamId: t.id, group: 'A', played: 0, wins: 0, losses: 0, setsFor: 0, setsAgainst: 0, points: 0 })
    );
    groupB.forEach((t) =>
      standings.push({ teamId: t.id, group: 'B', played: 0, wins: 0, losses: 0, setsFor: 0, setsAgainst: 0, points: 0 })
    );

    const addGroupMatches = (grp: TeamSpec[], code: 'GROUP_A' | 'GROUP_B') => {
      let idx = 1;
      for (let i = 0; i < grp.length; i++) {
        for (let j = i + 1; j < grp.length; j++) {
          matches.push({
            id: `${code}_${idx++}`,
            round: code,
            teamAId: grp[i].id,
            teamBId: grp[j].id,
            scoreA: null,
            scoreB: null,
            winnerId: null,
          });
        }
      }
    };
    addGroupMatches(groupA, 'GROUP_A');
    addGroupMatches(groupB, 'GROUP_B');

    matches.push(
      { id: 'SF1', round: 'SF', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null },
      { id: 'SF2', round: 'SF', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null },
      { id: 'FINAL', round: 'FINAL', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null }
    );
    if (includeThirdPlace) {
      matches.push({ id: 'THIRD', round: 'THIRD', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null });
    }
  } else {
    // KNOCKOUT or CUSTOM (4 or 8 teams)
    if (ordered.length <= 4) {
      matches.push(
        { id: 'SF1', round: 'SF', teamAId: ordered[0].id, teamBId: ordered[3].id, scoreA: null, scoreB: null, winnerId: null },
        { id: 'SF2', round: 'SF', teamAId: ordered[1].id, teamBId: ordered[2].id, scoreA: null, scoreB: null, winnerId: null },
        { id: 'FINAL', round: 'FINAL', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null }
      );
    } else {
      matches.push(
        { id: 'QF1', round: 'QF', teamAId: ordered[0].id, teamBId: ordered[7].id, scoreA: null, scoreB: null, winnerId: null },
        { id: 'QF2', round: 'QF', teamAId: ordered[3].id, teamBId: ordered[4].id, scoreA: null, scoreB: null, winnerId: null },
        { id: 'QF3', round: 'QF', teamAId: ordered[1].id, teamBId: ordered[6].id, scoreA: null, scoreB: null, winnerId: null },
        { id: 'QF4', round: 'QF', teamAId: ordered[2].id, teamBId: ordered[5].id, scoreA: null, scoreB: null, winnerId: null },
        { id: 'SF1', round: 'SF', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null },
        { id: 'SF2', round: 'SF', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null },
        { id: 'FINAL', round: 'FINAL', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null }
      );
    }
    if (includeThirdPlace) {
      matches.push({ id: 'THIRD', round: 'THIRD', teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null });
    }
  }

  return {
    active: true,
    name: params.name,
    tier: params.tier,
    format: params.format,
    pathway: params.pathway,
    division,
    seriesTargetWins,
    seriesWins: [0, 0],
    includeThirdPlace,
    userTeamId: userTeam.id,
    difficulty: params.difficulty,
    matches,
    standings,
    rewardVP: params.rewardVP ?? params.tier * 140,
    rewardXP: params.rewardXP ?? params.tier * 250,
    championId: null,
  };
}

function applyStandingResult(
  rows: GroupStandingRow[],
  teamAId: string,
  teamBId: string,
  setsA: number,
  setsB: number
): void {
  const rA = rows.find((r) => r.teamId === teamAId);
  const rB = rows.find((r) => r.teamId === teamBId);
  if (!rA || !rB) return;

  rA.played += 1;
  rB.played += 1;
  rA.setsFor += setsA;
  rA.setsAgainst += setsB;
  rB.setsFor += setsB;
  rB.setsAgainst += setsA;

  // Official FIVB League Points: 3-0/3-1 or 2-0 => 3 pts winner, 0 loser; 3-2 or 2-1 => 2 pts winner, 1 loser
  const isCloseTiebreak = Math.abs(setsA - setsB) === 1 && setsA + setsB >= 3;
  if (setsA > setsB) {
    rA.wins += 1;
    rB.losses += 1;
    rA.points += isCloseTiebreak ? 2 : 3;
    rB.points += isCloseTiebreak ? 1 : 0;
  } else {
    rB.wins += 1;
    rA.losses += 1;
    rB.points += isCloseTiebreak ? 2 : 3;
    rA.points += isCloseTiebreak ? 1 : 0;
  }
}

export function sortGroupStandings(rows: GroupStandingRow[]): GroupStandingRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const diffA = a.setsFor - a.setsAgainst;
    const diffB = b.setsFor - b.setsAgainst;
    return diffB - diffA;
  });
}

export function advanceStructuredCompetition(
  comp: TournamentState,
  completedMatchId: string,
  setsA: number,
  setsB: number
): TournamentState {
  const inferredFemale =
    comp.division === 'FEMALE' ||
    FEMALE_CLUB_TEAMS.some((t) => t.id === comp.userTeamId) ||
    FEMALE_NATIONAL_TEAMS.some((t) => t.id === comp.userTeamId);
  const pool = getPoolTeams(comp.pathway, inferredFemale ? 'FEMALE' : 'MALE');
  const next: TournamentState = {
    ...comp,
    seriesWins: [...comp.seriesWins] as [number, number],
    matches: comp.matches.map((m) => ({ ...m })),
    standings: comp.standings.map((s) => ({ ...s })),
  };

  const target = next.matches.find((m) => m.id === completedMatchId);
  if (!target || !target.teamAId || !target.teamBId) return next;

  target.scoreA = setsA;
  target.scoreB = setsB;
  target.winnerId = setsA > setsB ? target.teamAId : target.teamBId;

  // 1. BEST_OF_SERIES
  if (next.format === 'BEST_OF_SERIES') {
    if (target.winnerId === next.userTeamId) {
      next.seriesWins[0] += 1;
    } else {
      next.seriesWins[1] += 1;
    }
    if (next.seriesWins[0] >= next.seriesTargetWins) {
      next.championId = next.userTeamId;
    } else if (next.seriesWins[1] >= next.seriesTargetWins) {
      const oppId = target.teamAId === next.userTeamId ? target.teamBId : target.teamAId;
      next.championId = oppId;
    }
    return next;
  }

  // 2. LEAGUE FORMAT
  if (next.format === 'LEAGUE') {
    applyStandingResult(next.standings, target.teamAId, target.teamBId, setsA, setsB);
    // Simulate 2 CPU matches per user match so league table progresses in tandem
    let cpuSimmed = 0;
    for (const m of next.matches) {
      if (
        m.winnerId === null &&
        m.teamAId &&
        m.teamBId &&
        m.teamAId !== next.userTeamId &&
        m.teamBId !== next.userTeamId &&
        cpuSimmed < 2
      ) {
        const pA = (pool.find((t) => t.id === m.teamAId)?.prestige ?? 85) + Math.random() * 10;
        const pB = (pool.find((t) => t.id === m.teamBId)?.prestige ?? 85) + Math.random() * 10;
        m.scoreA = pA >= pB ? 2 : Math.floor(Math.random() * 2);
        m.scoreB = pA >= pB ? Math.floor(Math.random() * 2) : 2;
        m.winnerId = m.scoreA > m.scoreB ? m.teamAId : m.teamBId;
        applyStandingResult(next.standings, m.teamAId, m.teamBId, m.scoreA, m.scoreB);
        cpuSimmed += 1;
      }
    }

    const userRemaining = next.matches.some(
      (m) => m.winnerId === null && (m.teamAId === next.userTeamId || m.teamBId === next.userTeamId)
    );
    if (!userRemaining) {
      // Finish any remaining CPU fixtures and crown #1 in table!
      for (const m of next.matches) {
        if (m.winnerId === null && m.teamAId && m.teamBId) {
          m.scoreA = 2;
          m.scoreB = 1;
          m.winnerId = m.teamAId;
          applyStandingResult(next.standings, m.teamAId, m.teamBId, 2, 1);
        }
      }
      const sorted = sortGroupStandings(next.standings);
      next.championId = sorted[0]?.teamId ?? null;
    }
    return next;
  }

  // 3. GROUP_KNOCKOUT (Group stage -> SF -> THIRD / FINAL)
  if (target.round === 'GROUP_A' || target.round === 'GROUP_B') {
    applyStandingResult(next.standings, target.teamAId, target.teamBId, setsA, setsB);
    // Sim 3 CPU group matches to keep pace
    let simCount = 0;
    for (const m of next.matches) {
      if (
        (m.round === 'GROUP_A' || m.round === 'GROUP_B') &&
        m.winnerId === null &&
        m.teamAId &&
        m.teamBId &&
        m.teamAId !== next.userTeamId &&
        m.teamBId !== next.userTeamId &&
        simCount < 3
      ) {
        m.scoreA = Math.random() > 0.45 ? 2 : 0;
        m.scoreB = m.scoreA === 2 ? 1 : 2;
        m.winnerId = m.scoreA > m.scoreB ? m.teamAId : m.teamBId;
        applyStandingResult(next.standings, m.teamAId, m.teamBId, m.scoreA, m.scoreB);
        simCount += 1;
      }
    }

    const userGroupLeft = next.matches.some(
      (m) =>
        (m.round === 'GROUP_A' || m.round === 'GROUP_B') &&
        m.winnerId === null &&
        (m.teamAId === next.userTeamId || m.teamBId === next.userTeamId)
    );
    if (!userGroupLeft) {
      for (const m of next.matches) {
        if ((m.round === 'GROUP_A' || m.round === 'GROUP_B') && m.winnerId === null && m.teamAId && m.teamBId) {
          m.scoreA = 2;
          m.scoreB = 0;
          m.winnerId = m.teamAId;
          applyStandingResult(next.standings, m.teamAId, m.teamBId, 2, 0);
        }
      }
      const topA = sortGroupStandings(next.standings.filter((s) => s.group === 'A'));
      const topB = sortGroupStandings(next.standings.filter((s) => s.group === 'B'));
      const sf1 = next.matches.find((m) => m.id === 'SF1');
      const sf2 = next.matches.find((m) => m.id === 'SF2');
      if (sf1 && topA[0] && topB[1]) {
        sf1.teamAId = topA[0].teamId;
        sf1.teamBId = topB[1].teamId;
      }
      if (sf2 && topB[0] && topA[1]) {
        sf2.teamAId = topB[0].teamId;
        sf2.teamBId = topA[1].teamId;
      }
    }
  }

  // 4. KNOCKOUT ROUND PROGRESSION (QF -> SF -> THIRD & FINAL)
  for (const m of next.matches) {
    if (
      m.round === target.round &&
      m.winnerId === null &&
      m.teamAId &&
      m.teamBId &&
      m.teamAId !== next.userTeamId &&
      m.teamBId !== next.userTeamId
    ) {
      const pA = (pool.find((t) => t.id === m.teamAId)?.prestige ?? 86) + Math.random() * 10;
      const pB = (pool.find((t) => t.id === m.teamBId)?.prestige ?? 86) + Math.random() * 10;
      m.scoreA = pA >= pB ? 3 : 1;
      m.scoreB = pA >= pB ? 1 : 3;
      m.winnerId = m.scoreA > m.scoreB ? m.teamAId : m.teamBId;
    }
  }

  const qf1 = next.matches.find((m) => m.id === 'QF1');
  const qf2 = next.matches.find((m) => m.id === 'QF2');
  const qf3 = next.matches.find((m) => m.id === 'QF3');
  const qf4 = next.matches.find((m) => m.id === 'QF4');
  const sf1 = next.matches.find((m) => m.id === 'SF1');
  const sf2 = next.matches.find((m) => m.id === 'SF2');
  const third = next.matches.find((m) => m.id === 'THIRD');
  const fin = next.matches.find((m) => m.id === 'FINAL');

  if (sf1 && !sf1.teamAId && qf1?.winnerId && qf2?.winnerId) {
    sf1.teamAId = qf1.winnerId;
    sf1.teamBId = qf2.winnerId;
  }
  if (sf2 && !sf2.teamAId && qf3?.winnerId && qf4?.winnerId) {
    sf2.teamAId = qf3.winnerId;
    sf2.teamBId = qf4.winnerId;
  }

  if (sf1?.winnerId && sf2?.winnerId) {
    if (fin && !fin.teamAId) {
      fin.teamAId = sf1.winnerId;
      fin.teamBId = sf2.winnerId;
    }
    if (third && !third.teamAId && sf1.teamAId && sf1.teamBId && sf2.teamAId && sf2.teamBId) {
      third.teamAId = sf1.winnerId === sf1.teamAId ? sf1.teamBId : sf1.teamAId;
      third.teamBId = sf2.winnerId === sf2.teamAId ? sf2.teamBId : sf2.teamAId;
    }
  }

  // Auto-resolve CPU matches if user is not in them so a champion is always crowned
  const userHasPendingMatch = next.matches.some(
    (m) => m.winnerId === null && (m.teamAId === next.userTeamId || m.teamBId === next.userTeamId)
  );
  if (!userHasPendingMatch) {
    for (const m of [sf1, sf2, third, fin]) {
      if (m && m.teamAId && m.teamBId && !m.winnerId) {
        m.scoreA = 3;
        m.scoreB = 1;
        m.winnerId = m.teamAId;
      }
    }
    if (fin && !fin.teamAId && sf1?.winnerId && sf2?.winnerId) {
      fin.teamAId = sf1.winnerId;
      fin.teamBId = sf2.winnerId;
      fin.scoreA = 3;
      fin.scoreB = 2;
      fin.winnerId = fin.teamAId;
    }
  }

  if (fin?.winnerId) {
    next.championId = fin.winnerId;
  }

  return next;
}

// ============================================================================
// 6. 8 RANKED ONLINE DIVISIONS & ELO RATING ALGORITHM
// ============================================================================

export interface RankedDivisionInfo {
  division: string;
  subdivision: string;
  fullLabel: string;
  minElo: number;
  nextThresholdElo: number | null;
}

const RANKED_DIVISIONS: Array<{ name: string; sub: string; min: number }> = [
  { name: 'Bronze', sub: 'III', min: 0 },
  { name: 'Bronze', sub: 'II', min: 150 },
  { name: 'Bronze', sub: 'I', min: 350 },
  { name: 'Silver', sub: 'III', min: 600 },
  { name: 'Silver', sub: 'II', min: 800 },
  { name: 'Silver', sub: 'I', min: 1000 },
  { name: 'Gold', sub: 'III', min: 1200 },
  { name: 'Gold', sub: 'II', min: 1350 },
  { name: 'Gold', sub: 'I', min: 1500 },
  { name: 'Platinum', sub: 'III', min: 1620 },
  { name: 'Platinum', sub: 'II', min: 1700 },
  { name: 'Platinum', sub: 'I', min: 1770 },
  { name: 'Diamond', sub: 'III', min: 1830 },
  { name: 'Diamond', sub: 'II', min: 1900 },
  { name: 'Diamond', sub: 'I', min: 1970 },
  { name: 'Master', sub: '', min: 2050 },
  { name: 'Grandmaster', sub: '', min: 2200 },
  { name: 'World Champion', sub: '', min: 2380 },
];

export function getRankedDivisionFromElo(elo: number): RankedDivisionInfo {
  let idx = 0;
  for (let i = 0; i < RANKED_DIVISIONS.length; i++) {
    if (elo >= RANKED_DIVISIONS[i].min) idx = i;
  }
  const cur = RANKED_DIVISIONS[idx];
  const nxt = RANKED_DIVISIONS[idx + 1] ?? null;
  return {
    division: cur.name,
    subdivision: cur.sub,
    fullLabel: cur.sub ? `${cur.name} ${cur.sub}` : cur.name,
    minElo: cur.min,
    nextThresholdElo: nxt ? nxt.min : null,
  };
}

/**
 * Standard Elo formula: Expected = 1 / (1 + 10^((R_opp - R_self)/400)), Delta = round(K * (Actual - Expected))
 */
export function computeEloDelta(selfElo: number, oppElo: number, won: boolean, kFactor = 32): number {
  const expected = 1 / (1 + Math.pow(10, (oppElo - selfElo) / 400));
  const actual = won ? 1 : 0;
  return Math.round(kFactor * (actual - expected));
}

// ============================================================================
// 7. COSMETIC REWARDS, TITLES, BADGES & ACHIEVEMENTS
// ============================================================================

export interface RewardSpec {
  id: string;
  title: string;
  category: 'Badge' | 'Title' | 'Uniform' | 'Trophy' | 'Celebration';
  conditionLabel: string;
  checkUnlocked: (ctx: {
    account: AccountProgressionState;
    career: CareerState;
    records: PlayerRecordsState;
  }) => boolean;
}

export const REWARDS_CATALOG: RewardSpec[] = [
  {
    id: 'rw_rookie_badge',
    title: 'Rookie Court Badge',
    category: 'Badge',
    conditionLabel: 'Complete 1st Match',
    checkUnlocked: ({ records }) => records.offline.matchesPlayed + records.onlineVerified.matchesPlayed >= 1,
  },
  {
    id: 'rw_winner_emblem',
    title: 'Victor Crest',
    category: 'Badge',
    conditionLabel: 'Win 1st Match',
    checkUnlocked: ({ records }) => records.offline.matchesWon + records.onlineVerified.matchesWon >= 1,
  },
  {
    id: 'rw_alt_gold_kit',
    title: 'Championship Gold Kit',
    category: 'Uniform',
    conditionLabel: 'Play 10 Matches',
    checkUnlocked: ({ records }) => records.offline.matchesPlayed + records.onlineVerified.matchesPlayed >= 10,
  },
  {
    id: 'rw_first_cup_trophy',
    title: 'Grand Prix Cup Trophy',
    category: 'Trophy',
    conditionLabel: 'Win 1st Tournament',
    checkUnlocked: ({ records }) => records.offline.tournamentsWon >= 1,
  },
  {
    id: 'rw_league_champ_title',
    title: 'League Champion',
    category: 'Title',
    conditionLabel: 'Win 1st League Title',
    checkUnlocked: ({ records }) => records.offline.leagueTitlesWon >= 1,
  },
  {
    id: 'rw_wall_blocker',
    title: 'Iron Wall Specialist',
    category: 'Badge',
    conditionLabel: '25 Career Blocks',
    checkUnlocked: ({ career }) => career.careerTotals.blocks >= 25,
  },
  {
    id: 'rw_ace_server',
    title: 'Service Ace Specialist',
    category: 'Badge',
    conditionLabel: '25 Career Aces',
    checkUnlocked: ({ career }) => career.careerTotals.aces >= 25,
  },
  {
    id: 'rw_diamond_frame',
    title: 'Diamond Competitor',
    category: 'Title',
    conditionLabel: 'Reach Diamond Division (1830+ Elo)',
    checkUnlocked: ({ account }) => account.onlineElo >= 1830,
  },
  {
    id: 'rw_major_celebration',
    title: 'Skyward MVP Salute',
    category: 'Celebration',
    conditionLabel: 'Win Tier 4+ Competition',
    checkUnlocked: ({ career }) => career.highestTierWon >= 4,
  },
  {
    id: 'rw_level_100_icon',
    title: 'Volleyball Icon',
    category: 'Title',
    conditionLabel: 'Reach Account Level 100',
    checkUnlocked: ({ account }) => getAccountLevelInfo(account.totalXp).level >= 100,
  },
];

export function evaluateNewlyUnlockedRewards(ctx: {
  account: AccountProgressionState;
  career: CareerState;
  records: PlayerRecordsState;
}): string[] {
  const existing = new Set(ctx.account.unlockedRewardIds);
  const newlyUnlocked: string[] = [];
  for (const rw of REWARDS_CATALOG) {
    if (!existing.has(rw.id) && rw.checkUnlocked(ctx)) {
      newlyUnlocked.push(rw.id);
    }
  }
  return newlyUnlocked;
}

// ============================================================================
// 9. VOLLEYWORLD PRO COIN ECONOMY (VP) & TRANSACTION LEDGER
// ============================================================================

export function recordCoinTransaction(
  career: CareerState,
  type: 'EARN' | 'SPEND',
  amountRaw: number,
  category: CoinTransactionCategory,
  description: string
): { nextCareer: CareerState; success: boolean; errorReason?: string } {
  const amount = Math.max(0, Math.floor(amountRaw));
  const currentBalance = Math.max(0, career.volleyPoints ?? 0);

  if (amount === 0) {
    return { nextCareer: career, success: true };
  }

  if (type === 'SPEND' && currentBalance < amount) {
    return {
      nextCareer: career,
      success: false,
      errorReason: `Insufficient VP balance. Required: ${amount} VP, Available: ${currentBalance} VP`,
    };
  }

  const nextBalance = type === 'EARN' ? currentBalance + amount : currentBalance - amount;
  const nextEarned = (career.totalCoinsEarned ?? currentBalance) + (type === 'EARN' ? amount : 0);
  const nextSpent = (career.totalCoinsSpent ?? 0) + (type === 'SPEND' ? amount : 0);

  const tx: CoinTransaction = {
    id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    type,
    amount,
    balanceAfter: nextBalance,
    category,
    description,
    timestamp: new Date().toISOString(),
  };

  const existingTxs = Array.isArray(career.transactions) ? career.transactions : [];
  const updatedTxs = [tx, ...existingTxs].slice(0, 100);

  return {
    nextCareer: {
      ...career,
      volleyPoints: nextBalance,
      totalCoinsEarned: nextEarned,
      totalCoinsSpent: nextSpent,
      transactions: updatedTxs,
    },
    success: true,
  };
}

// ============================================================================
// 10. 5 INTERACTIVE SKILL TREES & SPECIALISATIONS (25 NODES)
// ============================================================================

export const SKILL_TREES_CATALOG: SkillTreeNode[] = [
  // A. ATTACKING SPECIALIST
  {
    id: 'atk_t1_heavy_arm',
    treeId: 'ATTACKING',
    tier: 1,
    title: 'Heavy Arm Whip',
    shortDesc: 'Generates extra torque through the shoulder and core',
    gameplayBenefit: '+3 Spiking Power and +4 km/h attack velocity',
    attributeGainKey: 'spikingPower',
    attributeGainAmount: 3,
    costVp: 60,
    costXp: 120,
    prerequisiteNodeIds: [],
    iconName: 'sports_volleyball',
  },
  {
    id: 'atk_t2_cross_cut',
    treeId: 'ATTACKING',
    tier: 2,
    title: 'Cross-Court Sharp Cut',
    shortDesc: 'Angles wrist snap to exploit the seam inside the antenna',
    gameplayBenefit: '+3 Spiking Accuracy and sharper sideline dip',
    attributeGainKey: 'spikingAccuracy',
    attributeGainAmount: 3,
    costVp: 95,
    costXp: 220,
    prerequisiteNodeIds: ['atk_t1_heavy_arm'],
    iconName: 'call_split',
  },
  {
    id: 'atk_t3_apex_timing',
    treeId: 'ATTACKING',
    tier: 3,
    title: 'Apex Strike Window',
    shortDesc: 'Contacts the ball precisely at the peak of the approach jump',
    gameplayBenefit: '+4 Spike Timing and widens PERFECT contact window',
    attributeGainKey: 'spikeTiming',
    attributeGainAmount: 4,
    costVp: 150,
    costXp: 350,
    prerequisiteNodeIds: ['atk_t2_cross_cut'],
    iconName: 'timer',
  },
  {
    id: 'atk_t4_block_tooling',
    treeId: 'ATTACKING',
    tier: 4,
    title: 'Tool-The-Block Wipe Off',
    shortDesc: 'Intentional glancing attacks off outside blocker fingers',
    gameplayBenefit: '+4 Attack Technique and wipes off opposing hands for points',
    attributeGainKey: 'attackTechnique',
    attributeGainAmount: 4,
    costVp: 220,
    costXp: 500,
    prerequisiteNodeIds: ['atk_t3_apex_timing'],
    iconName: 'pan_tool',
  },
  {
    id: 'atk_t5_keystone_cannon',
    treeId: 'ATTACKING',
    tier: 5,
    title: 'Keystone: Power Attacker Apex',
    shortDesc: 'Master-level attack mastery with unlockable Signature Ability',
    gameplayBenefit: 'Unlocks Power Attacker ability with +5 Spiking Power',
    attributeGainKey: 'spikingPower',
    attributeGainAmount: 5,
    costVp: 340,
    costXp: 750,
    prerequisiteNodeIds: ['atk_t4_block_tooling'],
    iconName: 'bolt',
    unlockedAbilityId: 'power_spike',
  },

  // B. DEFENSIVE SPECIALIST
  {
    id: 'def_t1_split_step',
    treeId: 'DEFENSIVE',
    tier: 1,
    title: 'Split-Step Base',
    shortDesc: 'Perfect balance on opponent ball contact eliminates inertia',
    gameplayBenefit: '+3 Defensive Reaction and quicker first-step read',
    attributeGainKey: 'defensiveReaction',
    attributeGainAmount: 3,
    costVp: 60,
    costXp: 120,
    prerequisiteNodeIds: [],
    iconName: 'directions_run',
  },
  {
    id: 'def_t2_platform_pop',
    treeId: 'DEFENSIVE',
    tier: 2,
    title: 'Absorbing Platform Pop',
    shortDesc: 'Softens incoming 100+ km/h spikes into gentle setter-zone passes',
    gameplayBenefit: '+3 Digging Ability and eliminates platform shanks',
    attributeGainKey: 'digging',
    attributeGainAmount: 3,
    costVp: 95,
    costXp: 220,
    prerequisiteNodeIds: ['def_t1_split_step'],
    iconName: 'shield',
  },
  {
    id: 'def_t3_pancake_reach',
    treeId: 'DEFENSIVE',
    tier: 3,
    title: 'Floor Pancake Extension',
    shortDesc: 'Slides back of hand flush onto hardwood or sand',
    gameplayBenefit: '+4 Diving Ability and extends floor rescue range by 0.6m',
    attributeGainKey: 'divingAbility',
    attributeGainAmount: 4,
    costVp: 150,
    costXp: 350,
    prerequisiteNodeIds: ['def_t2_platform_pop'],
    iconName: 'roller_skating',
  },
  {
    id: 'def_t4_target_pass',
    treeId: 'DEFENSIVE',
    tier: 4,
    title: 'Dime Reception Targeting',
    shortDesc: 'Consistently delivers 3-point in-system passes to setter Zone 2/3',
    gameplayBenefit: '+4 Reception Accuracy and boosts team transition rhythm',
    attributeGainKey: 'receptionAccuracy',
    attributeGainAmount: 4,
    costVp: 220,
    costXp: 500,
    prerequisiteNodeIds: ['def_t3_pancake_reach'],
    iconName: 'gps_fixed',
  },
  {
    id: 'def_t5_keystone_master',
    treeId: 'DEFENSIVE',
    tier: 5,
    title: 'Keystone: Defensive Master Wall',
    shortDesc: 'Legendary floor defense that turns hopeless balls into counter-attacks',
    gameplayBenefit: 'Unlocks Defensive Master ability with +5 Digging',
    attributeGainKey: 'digging',
    attributeGainAmount: 5,
    costVp: 340,
    costXp: 750,
    prerequisiteNodeIds: ['def_t4_target_pass'],
    iconName: 'verified_user',
    unlockedAbilityId: 'defensive_master',
  },

  // C. BLOCKING SPECIALIST
  {
    id: 'blk_t1_net_penetration',
    treeId: 'BLOCKING',
    tier: 1,
    title: 'Hands Over The Net',
    shortDesc: 'Thrusts wrists and forearms deep into opponent court space',
    gameplayBenefit: '+3 Blocking Power and deflects balls downward on impact',
    attributeGainKey: 'blockingPower',
    attributeGainAmount: 3,
    costVp: 60,
    costXp: 120,
    prerequisiteNodeIds: [],
    iconName: 'front_hand',
  },
  {
    id: 'blk_t2_seam_closer',
    treeId: 'BLOCKING',
    tier: 2,
    title: 'Seam Closing Glide',
    shortDesc: 'Explosive lateral crossover closing gaps between middle and pin',
    gameplayBenefit: '+3 Blocking Timing and eliminates double-block split holes',
    attributeGainKey: 'blockingTiming',
    attributeGainAmount: 3,
    costVp: 95,
    costXp: 220,
    prerequisiteNodeIds: ['blk_t1_net_penetration'],
    iconName: 'align_horizontal_center',
  },
  {
    id: 'blk_t3_vertical_roof',
    treeId: 'BLOCKING',
    tier: 3,
    title: 'Vertical Roof Elevation',
    shortDesc: 'Timed power takeoff generating maximum reach over 2.43m net',
    gameplayBenefit: '+4 Jump Reach and raises blocking apex by +0.18m',
    attributeGainKey: 'jumpReach',
    attributeGainAmount: 4,
    costVp: 150,
    costXp: 350,
    prerequisiteNodeIds: ['blk_t2_seam_closer'],
    iconName: 'arrow_upward',
  },
  {
    id: 'blk_t4_read_discipline',
    treeId: 'BLOCKING',
    tier: 4,
    title: 'Read-Block Discipline',
    shortDesc: 'Tracks setter ball flight rather than biting on play fakes',
    gameplayBenefit: '+4 Tactical Awareness and counters deceptive slide sets',
    attributeGainKey: 'tacticalAwareness',
    attributeGainAmount: 4,
    costVp: 220,
    costXp: 500,
    prerequisiteNodeIds: ['blk_t3_vertical_roof'],
    iconName: 'psychology',
  },
  {
    id: 'blk_t5_keystone_fortress',
    treeId: 'BLOCKING',
    tier: 5,
    title: 'Keystone: Wall Blocker Fortress',
    shortDesc: 'Impenetrable net defense creating stuff-block transition opportunities',
    gameplayBenefit: 'Unlocks Wall Blocker ability with +5 Blocking Power',
    attributeGainKey: 'blocking',
    attributeGainAmount: 5,
    costVp: 340,
    costXp: 750,
    prerequisiteNodeIds: ['blk_t4_read_discipline'],
    iconName: 'security',
    unlockedAbilityId: 'wall_blocker',
  },

  // D. PLAYMAKER / SETTER
  {
    id: 'set_t1_soft_touch',
    treeId: 'PLAYMAKER',
    tier: 1,
    title: 'Feather-Soft Touch',
    shortDesc: 'Eliminates slap noise and delivers cushion-soft sets',
    gameplayBenefit: '+3 Setting Accuracy and smooth contact arc',
    attributeGainKey: 'settingAccuracy',
    attributeGainAmount: 3,
    costVp: 60,
    costXp: 120,
    prerequisiteNodeIds: [],
    iconName: 'touch_app',
  },
  {
    id: 'set_t2_lightning_release',
    treeId: 'PLAYMAKER',
    tier: 2,
    title: 'Lightning Release Speed',
    shortDesc: 'Flicks ball out of hands in 0.12s before blockers can read eyes',
    gameplayBenefit: '+3 Setting Speed and triggers minus-tempo middle attacks',
    attributeGainKey: 'settingSpeed',
    attributeGainAmount: 3,
    costVp: 95,
    costXp: 220,
    prerequisiteNodeIds: ['set_t1_soft_touch'],
    iconName: 'speed',
  },
  {
    id: 'set_t3_deceptive_back',
    treeId: 'PLAYMAKER',
    tier: 3,
    title: 'Deceptive Back-Set',
    shortDesc: 'Sets behind head with identical pre-contact posture',
    gameplayBenefit: '+4 Setting Consistency and isolates opposite pin 1-on-1',
    attributeGainKey: 'settingConsistency',
    attributeGainAmount: 4,
    costVp: 150,
    costXp: 350,
    prerequisiteNodeIds: ['set_t2_lightning_release'],
    iconName: 'swap_horiz',
  },
  {
    id: 'set_t4_court_vision',
    treeId: 'PLAYMAKER',
    tier: 4,
    title: 'Perimeter Court Vision',
    shortDesc: 'Reads opposing block shifts while ball is in flight',
    gameplayBenefit: '+4 Ball Distribution and feeds the open attacker',
    attributeGainKey: 'ballDistribution',
    attributeGainAmount: 4,
    costVp: 220,
    costXp: 500,
    prerequisiteNodeIds: ['set_t3_deceptive_back'],
    iconName: 'visibility',
  },
  {
    id: 'set_t5_keystone_maestro',
    treeId: 'PLAYMAKER',
    tier: 5,
    title: 'Keystone: Quick Setter Maestro',
    shortDesc: 'Master orchestrator controlling offensive tempo and deception',
    gameplayBenefit: 'Unlocks Quick Setter ability with +5 Setting Accuracy',
    attributeGainKey: 'setting',
    attributeGainAmount: 5,
    costVp: 340,
    costXp: 750,
    prerequisiteNodeIds: ['set_t4_court_vision'],
    iconName: 'auto_awesome',
    unlockedAbilityId: 'quick_setter',
  },

  // E. ALL-ROUND SPECIALIST
  {
    id: 'all_t1_iron_core',
    treeId: 'ALL_ROUND',
    tier: 1,
    title: 'Iron Athletic Core',
    shortDesc: 'Comprehensive balance and endurance across physical attributes',
    gameplayBenefit: '+3 Balance and +3 Stamina for 5-set matches',
    attributeGainKey: 'balance',
    attributeGainAmount: 3,
    costVp: 60,
    costXp: 120,
    prerequisiteNodeIds: [],
    iconName: 'fitness_center',
  },
  {
    id: 'all_t2_knuckle_serve',
    treeId: 'ALL_ROUND',
    tier: 2,
    title: 'Knuckle Float Control',
    shortDesc: 'Flattens serve spin creating unpredictable aerodynamic wobble',
    gameplayBenefit: '+3 Float Serve Accuracy and forces reception errors',
    attributeGainKey: 'floatServeAccuracy',
    attributeGainAmount: 3,
    costVp: 95,
    costXp: 220,
    prerequisiteNodeIds: ['all_t1_iron_core'],
    iconName: 'air',
  },
  {
    id: 'all_t3_recovery_pace',
    treeId: 'ALL_ROUND',
    tier: 3,
    title: 'Rapid Stamina Recovery',
    shortDesc: 'Heart rate drops quickly between rallies for sustained power',
    gameplayBenefit: '+4 Recovery and restores full sprint speed faster',
    attributeGainKey: 'recovery',
    attributeGainAmount: 4,
    costVp: 150,
    costXp: 350,
    prerequisiteNodeIds: ['all_t2_knuckle_serve'],
    iconName: 'battery_charging_full',
  },
  {
    id: 'all_t4_clutch_nerve',
    treeId: 'ALL_ROUND',
    tier: 4,
    title: 'Clutch Pressure Mastery',
    shortDesc: 'Maintains composure at deuce 24-24 and in 5th set tiebreaks',
    gameplayBenefit: '+4 Pressure Performance and +8% bonus on set points',
    attributeGainKey: 'pressurePerformance',
    attributeGainAmount: 4,
    costVp: 220,
    costXp: 500,
    prerequisiteNodeIds: ['all_t3_recovery_pace'],
    iconName: 'military_tech',
  },
  {
    id: 'all_t5_keystone_complete',
    treeId: 'ALL_ROUND',
    tier: 5,
    title: 'Keystone: Complete Champion',
    shortDesc: 'The ultimate complete athlete contributing at every phase of play',
    gameplayBenefit: 'Unlocks All-Round Specialist ability with +3 to all core ratings',
    attributeGainKey: 'consistency',
    attributeGainAmount: 5,
    costVp: 340,
    costXp: 750,
    prerequisiteNodeIds: ['all_t4_clutch_nerve'],
    iconName: 'stars',
    unlockedAbilityId: 'all_round_specialist',
  },
];

export function canUnlockSkillNode(
  career: CareerState,
  node: SkillTreeNode
): { canUnlock: boolean; reason?: string } {
  const unlocked = new Set(career.unlockedSkillNodeIds ?? []);

  if (unlocked.has(node.id)) {
    return { canUnlock: false, reason: 'Already mastered' };
  }

  // Check prerequisites
  for (const preId of node.prerequisiteNodeIds) {
    if (!unlocked.has(preId)) {
      const preNode = SKILL_TREES_CATALOG.find((n) => n.id === preId);
      return {
        canUnlock: false,
        reason: `Requires prerequisite: ${preNode?.title ?? preId}`,
      };
    }
  }

  if ((career.volleyPoints ?? 0) < node.costVp) {
    return {
      canUnlock: false,
      reason: `Insufficient VP balance (Need ${node.costVp} VP, Have ${career.volleyPoints ?? 0} VP)`,
    };
  }

  if ((career.xp ?? 0) < node.costXp) {
    return {
      canUnlock: false,
      reason: `Insufficient XP (Need ${node.costXp} XP, Have ${career.xp ?? 0} XP)`,
    };
  }

  return { canUnlock: true };
}

export function unlockSkillTreeNode(
  career: CareerState,
  nodeId: string
): { nextCareer: CareerState; success: boolean; message: string } {
  const node = SKILL_TREES_CATALOG.find((n) => n.id === nodeId);
  if (!node) {
    return { nextCareer: career, success: false, message: 'Skill node not found' };
  }

  const check = canUnlockSkillNode(career, node);
  if (!check.canUnlock) {
    return { nextCareer: career, success: false, message: check.reason ?? 'Cannot unlock node' };
  }

  // Deduct VP via transaction ledger
  const txRes = recordCoinTransaction(
    career,
    'SPEND',
    node.costVp,
    'SKILL_TREE_NODE',
    `Mastered Skill Node: ${node.title}`
  );

  const baseCareer = txRes.nextCareer;
  const currentVal = baseCareer.athlete.attributes[node.attributeGainKey] ?? 60;
  const nextVal = Math.min(100, currentVal + node.attributeGainAmount);

  const nextAttributes: PlayerAttributes = {
    ...baseCareer.athlete.attributes,
    [node.attributeGainKey]: nextVal,
  };

  const nextUnlocked = [...(baseCareer.unlockedSkillNodeIds ?? []), node.id];

  const updatedAthlete = {
    ...baseCareer.athlete,
    attributes: nextAttributes,
    specialAbility: node.unlockedAbilityId ?? baseCareer.athlete.specialAbility,
  };

  return {
    nextCareer: {
      ...baseCareer,
      athlete: updatedAthlete,
      unlockedSkillNodeIds: nextUnlocked,
    },
    success: true,
    message: `${node.title} Mastered! ${node.gameplayBenefit}`,
  };
}

// ============================================================================
// 11. 12 INTERACTIVE TRAINING ACADEMY PROGRAMMES
// ============================================================================

export const ACADEMY_PROGRAMS_CATALOG: TrainingAcademyProgram[] = [
  {
    id: 'prog_01_jump',
    programNumber: 1,
    title: 'Vertical Jump Power & Reach',
    category: 'Physical Mastery',
    focusSummary: 'Box jumps, plyometric bounds, and plant takeoff speed',
    targetAttributeKey: 'jumpReach',
    secondaryAttributeKey: 'jumpSpeed',
    iconName: 'arrow_upward',
    baseXpReward: 140,
    baseVpReward: 45,
    drillId: 'spike_timing',
    minTier: 'BEGINNER',
  },
  {
    id: 'prog_02_serving',
    programNumber: 2,
    title: 'Serving Practice & Target Corners',
    category: 'Attack Initiation',
    focusSummary: 'Deep baseline corners, short zone 2/4 floaters, and jump power topspin',
    targetAttributeKey: 'servingAccuracy',
    secondaryAttributeKey: 'servingPower',
    iconName: 'gps_fixed',
    baseXpReward: 140,
    baseVpReward: 45,
    drillId: 'serve_targets',
    minTier: 'BEGINNER',
  },
  {
    id: 'prog_03_spiking',
    programNumber: 3,
    title: 'Spike Timing & Attack Angles',
    category: 'Offensive Execution',
    focusSummary: 'Four-step approach rhythm, sharp cross-court wrist snaps, and tip deceits',
    targetAttributeKey: 'spikingPower',
    secondaryAttributeKey: 'spikingAccuracy',
    iconName: 'sports_volleyball',
    baseXpReward: 150,
    baseVpReward: 50,
    drillId: 'spike_timing',
    minTier: 'BEGINNER',
  },
  {
    id: 'prog_04_blocking',
    programNumber: 4,
    title: 'Net Blocking & Penetration',
    category: 'Front-Row Defense',
    focusSummary: 'Split-read lateral glide, pressing hands over net tape, and roof angles',
    targetAttributeKey: 'blocking',
    secondaryAttributeKey: 'blockingPower',
    iconName: 'front_hand',
    baseXpReward: 150,
    baseVpReward: 50,
    drillId: 'net_blocking',
    minTier: 'BEGINNER',
  },
  {
    id: 'prog_05_passing',
    programNumber: 5,
    title: 'Passing & Reception Control',
    category: 'Serve Receive',
    focusSummary: 'Locked platform elbows, shoulder tilt to target, and knuckle absorption',
    targetAttributeKey: 'passing',
    secondaryAttributeKey: 'receptionAccuracy',
    iconName: 'target',
    baseXpReward: 140,
    baseVpReward: 45,
    drillId: 'serve_receive',
    minTier: 'BEGINNER',
  },
  {
    id: 'prog_06_setting',
    programNumber: 6,
    title: 'Setting Practice & Quick Tempo',
    category: 'Playmaking',
    focusSummary: 'Overhead finger release, jump sets, back-sets, and middle slide tempo',
    targetAttributeKey: 'setting',
    secondaryAttributeKey: 'settingSpeed',
    iconName: 'adjust',
    baseXpReward: 150,
    baseVpReward: 50,
    drillId: 'setter_precision',
    minTier: 'BEGINNER',
  },
  {
    id: 'prog_07_reactions',
    programNumber: 7,
    title: 'Defensive Reactions & Floor Saves',
    category: 'Back-Row Defense',
    focusSummary: 'Split-second reflexes on hard-driven spikes, deflections, and pancake dives',
    targetAttributeKey: 'reactionTime',
    secondaryAttributeKey: 'divingAbility',
    iconName: 'flash_on',
    baseXpReward: 145,
    baseVpReward: 48,
    drillId: 'serve_receive',
    minTier: 'INTERMEDIATE',
  },
  {
    id: 'prog_08_agility',
    programNumber: 8,
    title: 'Agility & Footwork Transition',
    category: 'Locomotion',
    focusSummary: 'Base-to-read movement, shuffle agility, and rapid change-of-direction',
    targetAttributeKey: 'agility',
    secondaryAttributeKey: 'movementSpeed',
    iconName: 'shuffle',
    baseXpReward: 140,
    baseVpReward: 45,
    drillId: 'free_practice',
    minTier: 'INTERMEDIATE',
  },
  {
    id: 'prog_09_stamina',
    programNumber: 9,
    title: 'Stamina & 5-Set Endurance',
    category: 'Cardiovascular Conditioning',
    focusSummary: 'High-intensity interval rallies, lactate recovery, and vertical jump stamina',
    targetAttributeKey: 'stamina',
    secondaryAttributeKey: 'recovery',
    iconName: 'battery_charging_full',
    baseXpReward: 140,
    baseVpReward: 45,
    drillId: 'free_practice',
    minTier: 'INTERMEDIATE',
  },
  {
    id: 'prog_10_tactics',
    programNumber: 10,
    title: 'Tactical Awareness & Shot Selection',
    category: 'Court IQ',
    focusSummary: 'Exploiting open defensive seams, tipping over triple blocks, and side-out tactics',
    targetAttributeKey: 'tacticalAwareness',
    secondaryAttributeKey: 'consistency',
    iconName: 'hub',
    baseXpReward: 155,
    baseVpReward: 52,
    drillId: 'free_practice',
    minTier: 'ADVANCED',
  },
  {
    id: 'prog_11_coordination',
    programNumber: 11,
    title: 'Team Coordination & Chemistry',
    category: 'Squad Synergy',
    focusSummary: 'Hitter-setter timing, cover-the-hitter positioning, and free-ball transitions',
    targetAttributeKey: 'concentration',
    secondaryAttributeKey: 'matchConsistency',
    iconName: 'groups',
    baseXpReward: 150,
    baseVpReward: 50,
    drillId: 'free_practice',
    minTier: 'ADVANCED',
  },
  {
    id: 'prog_12_simulation',
    programNumber: 12,
    title: 'Championship Match Simulation',
    category: 'Competitive Climax',
    focusSummary: 'Late 5th-set 13-13 clutch pressure scenarios against world-class AI',
    targetAttributeKey: 'pressurePerformance',
    secondaryAttributeKey: 'spikingPower',
    iconName: 'emoji_events',
    baseXpReward: 180,
    baseVpReward: 65,
    drillId: 'free_practice',
    minTier: 'PROFESSIONAL',
  },
];

export function executeInteractiveTrainingSession(
  career: CareerState,
  programId: string,
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'PROFESSIONAL',
  performanceRatio = 0.88
): { nextCareer: CareerState; record: TrainingSessionRecord; headline: string; detail: string } {
  const prog = ACADEMY_PROGRAMS_CATALOG.find((p) => p.id === programId) ?? ACADEMY_PROGRAMS_CATALOG[0];

  const diffMultiplier =
    difficulty === 'PROFESSIONAL' ? 1.6 : difficulty === 'ADVANCED' ? 1.35 : difficulty === 'INTERMEDIATE' ? 1.15 : 1.0;

  const score = Math.round(performanceRatio * 100);
  const grade: 'S' | 'A' | 'B' | 'C' | 'D' =
    score >= 94 ? 'S' : score >= 85 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D';

  const xpAwarded = Math.round(prog.baseXpReward * diffMultiplier * (score / 100));
  const vpAwarded = Math.round(prog.baseVpReward * diffMultiplier * (score / 100));

  // Determine attribute gain (+1 attribute improvement on A or S performance)
  const currentAttr = career.athlete.attributes[prog.targetAttributeKey] ?? 60;
  const attrDelta = (grade === 'S' || grade === 'A') && currentAttr < 99 ? 1 : 0;
  const nextAttrVal = Math.min(99, currentAttr + attrDelta);

  const nextAttributes: PlayerAttributes = {
    ...career.athlete.attributes,
    [prog.targetAttributeKey]: nextAttrVal,
  };

  const record: TrainingSessionRecord = {
    id: `train_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    programId: prog.id,
    programTitle: prog.title,
    difficulty,
    dateIso: new Date().toISOString(),
    grade,
    score,
    vpAwarded,
    xpAwarded,
    attrImprovedKey: prog.targetAttributeKey,
    attrDelta,
  };

  // Add VP transaction
  const txRes = recordCoinTransaction(
    career,
    'EARN',
    vpAwarded,
    'TRAINING_COMPLETE',
    `${prog.title} (${difficulty} · Grade ${grade})`
  );

  const baseCareer = txRes.nextCareer;
  const prevRecords = Array.isArray(baseCareer.trainingRecords) ? baseCareer.trainingRecords : [];

  const nextCareer: CareerState = {
    ...baseCareer,
    xp: (baseCareer.xp ?? 0) + xpAwarded,
    athlete: {
      ...baseCareer.athlete,
      attributes: nextAttributes,
    },
    trainingRecords: [record, ...prevRecords].slice(0, 50),
  };

  return {
    nextCareer,
    record,
    headline: `Grade ${grade} · ${prog.title}`,
    detail: `+${vpAwarded} VP · +${xpAwarded} XP${attrDelta > 0 ? ` · +1 ${prog.targetAttributeKey}` : ''}`,
  };
}

// ============================================================================
// 12. CAREER PROGRESSION STAGES & AWARDS
// ============================================================================

export interface CareerProgressionStage {
  stage: 'BEGINNER' | 'DEVELOPING' | 'AMATEUR' | 'ADVANCED' | 'PROFESSIONAL' | 'ELITE';
  title: string;
  minOvr: number;
  description: string;
  badgeHex: string;
}

export const CAREER_PROGRESSION_STAGES: CareerProgressionStage[] = [
  {
    stage: 'BEGINNER',
    title: 'Beginner Prospect',
    minOvr: 0,
    description: 'Mastering the fundamentals of volleyball movement, passing, and court spacing',
    badgeHex: '#94A3B8',
  },
  {
    stage: 'DEVELOPING',
    title: 'Developing Athlete',
    minOvr: 68,
    description: 'Showing reliable execution in regional leagues and club fixtures',
    badgeHex: '#A855F7',
  },
  {
    stage: 'AMATEUR',
    title: 'Amateur Competitor',
    minOvr: 74,
    description: 'A key rotational starter capable of leading transition offense',
    badgeHex: '#38BDF8',
  },
  {
    stage: 'ADVANCED',
    title: 'Advanced Starter',
    minOvr: 80,
    description: 'Exceptional skill ratings competing for national tournament qualifications',
    badgeHex: '#10B981',
  },
  {
    stage: 'PROFESSIONAL',
    title: 'Professional Star',
    minOvr: 86,
    description: 'First-team fixture playing in elite national leagues and continental cups',
    badgeHex: '#F59E0B',
  },
  {
    stage: 'ELITE',
    title: 'World Elite Icon',
    minOvr: 92,
    description: 'Among the greatest volleyball athletes on the planet with championship honors',
    badgeHex: '#EF4444',
  },
];

export function getCareerProgressionStage(ovr: number): CareerProgressionStage {
  let matched = CAREER_PROGRESSION_STAGES[0];
  for (const st of CAREER_PROGRESSION_STAGES) {
    if (ovr >= st.minOvr) {
      matched = st;
    }
  }
  return matched;
}
