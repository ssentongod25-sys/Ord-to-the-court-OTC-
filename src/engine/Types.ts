export enum PlayerRole {
  SETTER = 'S',
  OUTSIDE_HITTER = 'OH',
  OPPOSITE = 'OPP',
  MIDDLE_BLOCKER = 'MB',
  LIBERO = 'L',
  DEFENSIVE_SPECIALIST = 'DS',
}

export enum AIDifficulty {
  BEGINNER = 'Beginner',
  AMATEUR = 'Amateur',
  INTERMEDIATE = 'Intermediate',
  ADVANCED = 'Advanced',
  PROFESSIONAL = 'Professional',
  ELITE = 'Elite',
}

export enum CameraPreset {
  SPIKE_CROSS = 'Spike Cross',
  BROADCAST = 'Broadcast',
  ENDLINE_FOLLOW = 'Follow',
  TACTICAL = 'Tactical',
  PLAYER_LOCK = 'Player',
  STADIUM_WIDE = 'Stadium',
  CROWD_REACTION = 'Crowd',
  REPLAY_ORBIT = 'Replay',
  TRAINING_NET = 'Training',
  BEHIND_SERVE = 'Behind Serve',
  NET_CAM = 'Net Cam',
  TV_DIRECTOR = 'TV Director',
}

export enum ArenaId {
  OLYMPIC_GRAND = 'olympic_grand',
  METRO_DOME = 'metro_dome',
  BEACH_PRO = 'beach_pro',
  COMMUNITY_HALL = 'community_hall',
  TRAINING_LAB = 'training_lab',
}

export enum RallyPhase {
  PRE_SERVE = 'PRE_SERVE',
  SERVE_TOSS = 'SERVE_TOSS',
  IN_PLAY = 'IN_PLAY',
  POINT_SCORED = 'POINT_SCORED',
  TIMEOUT = 'TIMEOUT',
  MATCH_OVER = 'MATCH_OVER',
}

export enum ServeType {
  STANDING = 'STANDING',
  FLOAT = 'FLOAT',
  TOPSPIN = 'TOPSPIN',
  JUMP_POWER = 'JUMP_POWER',
  JUMP_FLOAT = 'JUMP_FLOAT',
}

export type SpecialAbilityId =
  | 'power_spike'
  | 'quick_attack'
  | 'perfect_receive'
  | 'defensive_instinct'
  | 'precision_serve'
  | 'ultimate_block'
  | 'sky_jumper'
  | 'defensive_master'
  | 'quick_setter'
  | 'wall_blocker'
  | 'speed_runner'
  | 'iron_stamina'
  | 'clutch_performer'
  | 'all_round_specialist';

export interface SpecialAbilitySpec {
  id: SpecialAbilityId;
  name: string;
  shortLabel: string;
  energyCost: number; // 50 - 80 out of 100
  idealRoles: PlayerRole[];
  conditionSummary: string;
  effectSummary: string;
  accentHex: string;
}

export enum PoseState {
  IDLE = 'IDLE',
  WALK = 'WALK',
  RUN = 'RUN',
  SPRINT = 'SPRINT',
  SHUFFLE = 'SHUFFLE',
  JUMP_PREP = 'JUMP_PREP',
  SERVE_READY = 'SERVE_READY',
  SERVE_TOSS = 'SERVE_TOSS',
  BUMP_PASS = 'BUMP_PASS',
  OVERHEAD_SET = 'OVERHEAD_SET',
  JUMP_CHARGE = 'JUMP_CHARGE',
  SPIKE_SWING = 'SPIKE_SWING',
  BLOCK_REACH = 'BLOCK_REACH',
  DIVE = 'DIVE',
  ROLL_RECOVERY = 'ROLL_RECOVERY',
  LAND_RECOVERY = 'LAND_RECOVERY',
  CELEBRATE = 'CELEBRATE',
  MISTAKE_REACT = 'MISTAKE_REACT',
  COMMUNICATE = 'COMMUNICATE',
}

export type AthleteGender = 'MALE' | 'FEMALE';

export type FacePresetId =
  | 'chiseled_athletic'
  | 'sharp_angular'
  | 'broad_power'
  | 'lean_defined'
  | 'classic_oval'
  | 'youthful_striker';

export type BodyBuildPreset =
  | 'lean_agile'
  | 'balanced_pro'
  | 'broad_muscular'
  | 'tall_rangy';

export type FacialHairStyle =
  | 'none'
  | 'light_stubble'
  | 'short_boxed_beard'
  | 'goatee'
  | 'athletic_mustache';

export type AthletePersonality =
  | 'confident_captain'
  | 'energetic_attacker'
  | 'calm_setter'
  | 'defensive_specialist'
  | 'passionate_competitor'
  | 'disciplined_pro';

export type UniformKitVariant = 'HOME' | 'AWAY' | 'ALTERNATE' | 'TOURNAMENT' | 'TRAINING';

export type SockLengthStyle = 'low_ankle' | 'mid_crew' | 'high_compression';

export type ArmSleeveOption = 'none' | 'left' | 'right' | 'both';

export type FacialExpression =
  | 'CONCENTRATION'
  | 'DETERMINATION'
  | 'EFFORT'
  | 'EXCITEMENT'
  | 'HAPPINESS'
  | 'FRUSTRATION'
  | 'DISAPPOINTMENT'
  | 'CELEBRATION'
  | 'COMMUNICATION'
  | 'POST_MATCH';

export type CharacterQualityTier = 'high_pc' | 'medium' | 'mobile_opt';

export interface PlayerAttributes {
  // Core & Legacy attributes (1 - 100)
  servingPower: number;       // 1 - 100 (Jump Serve Power)
  servingAccuracy: number;    // 1 - 100
  passing: number;            // 1 - 100 (Reception Accuracy)
  setting: number;            // 1 - 100 (Setting Accuracy)
  spikingPower: number;       // 1 - 100 (Spike Power)
  spikingAccuracy: number;    // 1 - 100 (Spike Accuracy)
  blocking: number;           // 1 - 100 (Blocking Power)
  digging: number;            // 1 - 100 (Digging Ability)
  jumpReach: number;          // 1 - 100 (Jumping Power)
  movementSpeed: number;      // 1 - 100 (Running Speed)
  reactionTime: number;       // 1 - 100 (Defensive Reaction)
  stamina: number;            // 1 - 100 (Stamina)
  tacticalAwareness: number;  // 1 - 100 (Ball Distribution)
  consistency: number;        // 1 - 100 (Match Consistency)

  // Expanded Comprehensive 28 Pro Attributes (1 - 100)
  // A. Physical
  jumpingPower?: number;
  jumpSpeed?: number;
  runningSpeed?: number;
  acceleration?: number;
  agility?: number;
  recovery?: number;
  balance?: number;

  // B. Attacking
  spikeTiming?: number;
  jumpServePower?: number;
  floatServeAccuracy?: number;
  attackTechnique?: number;

  // C. Defensive
  blockingPower?: number;
  blockingTiming?: number;
  receptionAccuracy?: number;
  defensiveReaction?: number;
  divingAbility?: number;

  // D. Setting
  settingAccuracy?: number;
  settingSpeed?: number;
  settingConsistency?: number;
  ballDistribution?: number;

  // E. Mental
  concentration?: number;
  matchConsistency?: number;
  pressurePerformance?: number;
}

export type HairStyle =
  | 'short_fade'
  | 'buzz'
  | 'textured_crop'
  | 'swept_quiff'
  | 'curly_taper'
  | 'athletic_waves'
  | 'ponytail'
  | 'long_braid'
  | 'bun'
  | 'headband';

export interface LicensedLikenessMetadata {
  licenseId: string;
  hasPermission: boolean;
  verifiedHolder?: string;
}

export interface AthleteSpec {
  id: string;
  firstName: string;
  lastName: string;
  jerseyNumber: number;
  role: PlayerRole;
  gender?: AthleteGender;
  heightMeters: number; // 1.70m - 2.10m
  buildScale: number;   // 0.90 - 1.12 shoulder/torso width
  shoulderWidthRatio?: number;
  torsoLengthRatio?: number;
  armLengthRatio?: number;
  facePreset?: FacePresetId;
  bodyBuild?: BodyBuildPreset;
  eyeHex?: string;
  skinHex: string;
  hairHex: string;
  hairStyle: HairStyle;
  facialHair?: FacialHairStyle;
  personality?: AthletePersonality;
  kneePads: boolean;
  sockLength?: SockLengthStyle;
  armSleeve?: ArmSleeveOption;
  fingerTape?: boolean;
  captainBand?: boolean;
  visorAccessory?: boolean;
  uniformVariant?: UniformKitVariant;
  shoeHexOverride?: string;
  nationality?: string;
  playingStyle?: string;
  signatureAnimation?: string;
  faceJawOffset?: number;   // -1.0 to +1.0 fine morph
  faceCheekOffset?: number; // -1.0 to +1.0 fine morph
  faceBrowOffset?: number;  // -1.0 to +1.0 fine morph
  licensedLikeness?: LicensedLikenessMetadata;
  specialAbility?: SpecialAbilityId;
  attributes: PlayerAttributes;
}

export interface KitColors {
  primary: string;
  secondary: string;
  shorts: string;
  liberoPrimary: string;
  shoes: string;
}

export interface TeamSpec {
  id: string;
  name: string;
  shortCode: string; // e.g. 'TOK', 'SAO'
  city: string;
  country: string;
  prestige: number; // 55 - 97
  division?: AthleteGender;
  isNational?: boolean;
  isCustom?: boolean;
  homeKit: KitColors;
  awayKit: KitColors;
  style?: 'POWER' | 'DEFENSIVE' | 'FAST_TEMPO' | 'BALANCED';
  roster: AthleteSpec[]; // First 6 are court starters in Zones 1..6, 7th+ are Libero & DS/Subs
}

export interface ArenaSpec {
  id: ArenaId;
  name: string;
  location: string;
  capacityLabel: string;
  description: string;
  courtInnerHex: string;
  courtOuterHex: string;
  ambientSkyHex: string;
  wallHex: string;
  spectatorDensity: number; // 0 to 1
}

export type CourtFormat = 'INDOOR_6V6' | 'BEACH_2V2';

export interface PhysicsConfig {
  gravityScale: number; // default 1.0
  dragScale: number;    // default 1.0
  magnusScale: number;  // default 1.0
  bounciness: number;   // default 1.0
}

export interface MatchRulesConfig {
  setsToWin: 1 | 2 | 3;          // Best of 1, 3, or 5
  pointsPerSet: 15 | 21 | 25;    // Default 25 (21 for Beach 2v2)
  decidingSetPoints: 15;         // Default 15
  netHeightMeters: number;       // 2.43m Men's FIVB, 2.24m Women's FIVB
  enableLibero: boolean;
  enableRotationFaults: boolean;
  courtFormat?: CourtFormat;
  physicsConfig?: PhysicsConfig;
}

export interface PlayerMatchStats {
  points: number;
  kills: number;
  attackAttempts: number;
  aces: number;
  serveErrors: number;
  blocks: number;
  digs: number;
  assists: number;
}

export interface PlayerRuntimeState {
  spec: AthleteSpec;
  teamIndex: 0 | 1; // 0 = Home (-X court), 1 = Away (+X court)
  courtZone: 1 | 2 | 3 | 4 | 5 | 6; // FIVB rotation zone 1..6
  isLiberoOnCourt: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingYaw: number; // radians
  pose: PoseState;
  poseTimer: number;
  expression?: FacialExpression;
  jumpPrepTimer?: number;
  landRecoveryTimer?: number;
  staminaCurrent: number; // 0 - 100
  actionCooldown: number;
  callMineTimer: number; // >0 shows subtle tactical receiver assignment
  stats: PlayerMatchStats;
}

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number; // rad/s around X
  spinY: number; // rad/s around Y (sidespin)
  spinZ: number; // rad/s around Z (topspin/backspin relative to +/-X travel)
  isFloatServe: boolean;
  floatPhase: number;
  lastTouchTeam: 0 | 1 | null;
  lastTouchPlayerId: string | null;
  contactsOnCurrentSide: number;
  crossedNetSinceTouch: boolean;
  inPlay: boolean;
  lastSpeedKmh: number;
}

export interface PlayerInputState {
  moveX: number; // -1 to 1
  moveZ: number; // -1 to 1
  passPressed: boolean;   // Bump / Dig / Float Serve
  setPressed: boolean;    // Overhead Set / Soft Tip / Topspin Serve
  spikePressed: boolean;  // Attack Swing / Jump Power Serve
  jumpPressed: boolean;   // Jump for Spike or Block / Toss Serve
  blockPressed?: boolean; // Dedicated Net Block Jump & Reach
  divePressed?: boolean;  // Dedicated Floor Dive Lunge & Save
  abilityPressed?: boolean; // Trigger Signature Special Ability when valid & charged
  sprintPressed: boolean; // Sprint / Dive Save
  switchPressed: boolean; // Cycle controlled player
}

export type ControlMode =
  | '1P_VS_AI'
  | '2P_LOCAL'
  | 'AI_VS_AI'
  | 'CAREER_LOCK'
  | 'TRAINING_DRILL'
  | 'ONLINE_CLIENT';

export type DrillId =
  | 'serve_targets'
  | 'serve_receive'
  | 'setter_precision'
  | 'spike_timing'
  | 'net_blocking'
  | 'free_practice';

export interface DrillFeedback {
  grade: 'PERFECT' | 'GOOD' | 'EARLY/LATE' | 'MISS';
  headline: string;
  tip: string;
  streak: number;
  completedCount: number;
  targetCount: number;
  targetZone?: { x: number; z: number; radius: number };
}

export type DailyChallengeType =
  | 'serve_streak'
  | 'clutch_comeback'
  | 'block_blitz'
  | 'receive_streak'
  | 'setter_clinic'
  | 'spike_streak';

export interface DailyChallengeSpec {
  id: string;
  title: string;
  shortLabel: string;
  description: string;
  type: DailyChallengeType;
  timeLimitSec: number;
  targetCount: number;
  resetOnMiss: boolean;
  rewardVP: number;
  rewardXP: number;
  difficulty: AIDifficulty;
  arenaId: ArenaId;
  visualKey: 'serve' | 'block' | 'spike' | 'lab';
}

export interface DailyChallengeRuntime {
  spec: DailyChallengeSpec;
  timeRemainingSec: number;
  progress: number;
  bestStreak: number;
  status: 'ACTIVE' | 'COMPLETED' | 'FAILED';
  targetZone?: { x: number; z: number; radius: number };
}

export interface ReplayFrame {
  timestamp: number;
  ball: { x: number; y: number; z: number; spinZ: number };
  players: Array<{
    id: string;
    teamIndex: 0 | 1;
    x: number;
    y: number;
    z: number;
    vx?: number;
    vz?: number;
    facingYaw: number;
    pose: PoseState;
    expression?: FacialExpression;
  }>;
}

export interface MatchEventBanner {
  id: number;
  title: string;
  subtitle: string;
  scoringTeam: 0 | 1 | null;
  timestamp: number;
}

export interface LandingMark {
  x: number;
  z: number;
  isIn: boolean;
  age: number;
}

export interface ReplayHighlightMarker {
  frameIndex: number;
  label: string;
  category: 'ACE' | 'BLOCK' | 'SPIKE' | 'RALLY';
  speedKmh?: number;
}

export interface CoachingInsight {
  area: 'Serving' | 'Attacking' | 'Blocking' | 'Passing & Defense' | 'Shot Variety';
  severity: 'STRENGTH' | 'FOCUS';
  summary: string;
  metricLabel: string;
  recommendedDrillId: DrillId;
}

export interface ContactDebugEvent {
  x: number;
  y: number;
  z: number;
  label: string;
  speedKmh: number;
  spinRadS: number;
  timestamp: number;
}

export type CourtActivityAction = 'HIT' | 'SPIKE' | 'DIG';

export interface CourtActivityEvent {
  id: string;
  action: CourtActivityAction;
  detailLabel: string;
  playerId: string;
  playerName: string;
  jerseyNumber: number;
  role: PlayerRole;
  teamIndex: 0 | 1;
  x: number;
  z: number;
  targetX?: number;
  targetZ?: number;
  zone: 1 | 2 | 3 | 4 | 5 | 6;
  speedKmh: number;
  outcome: 'POINT' | 'IN_PLAY' | 'ERROR';
  setNumber: number;
  rallyScore: [number, number];
}

export interface MatchSnapshot {
  phase: RallyPhase;
  scores: [number, number];
  setsWon: [number, number];
  setHistory: Array<[number, number]>;
  currentSet: number;
  servingTeam: 0 | 1;
  timeoutsRemaining: [number, number];
  subsRemaining: [number, number];
  controlledPlayerIds: [string, string | null];
  serveAim: { x: number; z: number; type: ServeType; tossProgress: number };
  ball: BallState;
  players: PlayerRuntimeState[];
  benchPlayers: [AthleteSpec[], AthleteSpec[]];
  banner: MatchEventBanner | null;
  commentaryLine: string;
  landingMark: LandingMark | null;
  predictedLanding: { x: number; z: number; t: number } | null;
  drillFeedback: DrillFeedback | null;
  dailyChallenge?: DailyChallengeRuntime | null;
  winnerTeam: 0 | 1 | null;
  highlights?: ReplayHighlightMarker[];
  coachingInsights?: CoachingInsight[];
  teamChemistry?: [number, number];
  lastContactEvent?: ContactDebugEvent | null;
  courtActivity?: CourtActivityEvent[];
  isSetPoint?: boolean;
  isMatchPoint?: boolean;
  courtFormat?: CourtFormat;
  abilityEnergy?: [number, number];
  activeAbilityEvent?: {
    teamIndex: 0 | 1;
    playerId: string;
    playerName: string;
    abilityId: SpecialAbilityId;
    label: string;
    timestamp: number;
  } | null;
  timingFeedback?: {
    label: string;
    grade: 'BOOM' | 'PERFECT' | 'GOOD' | 'OFF';
    speedKmh?: number;
    timestamp: number;
  } | null;
  impactHitStopMs?: number;
  setCallout?: string | null;
}

export interface CareerSeasonMatch {
  week: number;
  opponentTeamId: string;
  isHome: boolean;
  isNationalMatch?: boolean;
  played: boolean;
  won?: boolean;
  setScore?: [number, number];
  playerGrade?: string;
  vpEarned?: number;
}

export type TwelveSkillKey =
  | 'serving'
  | 'passing'
  | 'setting'
  | 'spiking'
  | 'blocking'
  | 'digging'
  | 'jumping'
  | 'speed'
  | 'reaction'
  | 'stamina'
  | 'tactical'
  | 'consistency';

export interface TwelveSkillDatum {
  key: TwelveSkillKey;
  shortCode: string;
  label: string;
  group: 'OFFENSE' | 'DEFENSE' | 'PLAYMAKING' | 'PHYSICAL';
  value: number;
  primaryAttrKey: keyof PlayerAttributes;
  recommendedDrillId: DrillId;
}

export interface AthleteSkillSnapshot {
  id: string;
  label: string;
  season: number;
  week: number;
  ovr: number;
  timestamp: string;
  attributes: PlayerAttributes;
}

export type CoinTransactionCategory =
  | 'MATCH_WIN'
  | 'MATCH_PLAYED'
  | 'TOURNAMENT_WIN'
  | 'TRAINING_COMPLETE'
  | 'DAILY_CHALLENGE'
  | 'DAILY_SWEEP'
  | 'LEVEL_UP_BONUS'
  | 'MILESTONE_REWARD'
  | 'SKILL_UPGRADE'
  | 'MULTI_SKILL_UPGRADE'
  | 'POSITION_PACKAGE'
  | 'ABILITY_UNLOCK'
  | 'EQUIPMENT_PURCHASE'
  | 'SKILL_TREE_NODE';

export interface CoinTransaction {
  id: string;
  type: 'EARN' | 'SPEND';
  amount: number;
  balanceAfter: number;
  category: CoinTransactionCategory;
  description: string;
  timestamp: string;
}

export type SkillTreeBranch = 'ATTACKING' | 'DEFENSIVE' | 'BLOCKING' | 'PLAYMAKER' | 'ALL_ROUND';

export interface SkillTreeNode {
  id: string;
  treeId: SkillTreeBranch;
  tier: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortDesc: string;
  gameplayBenefit: string;
  attributeGainKey: keyof PlayerAttributes;
  attributeGainAmount: number;
  costVp: number;
  costXp: number;
  prerequisiteNodeIds: string[];
  iconName: string;
  unlockedAbilityId?: SpecialAbilityId;
}

export interface TrainingAcademyProgram {
  id: string;
  programNumber: number; // 1..12
  title: string;
  category: string;
  focusSummary: string;
  targetAttributeKey: keyof PlayerAttributes;
  secondaryAttributeKey?: keyof PlayerAttributes;
  iconName: string;
  baseXpReward: number;
  baseVpReward: number;
  drillId?: DrillId;
  minTier: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'PROFESSIONAL';
}

export interface TrainingSessionRecord {
  id: string;
  programId: string;
  programTitle: string;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'PROFESSIONAL';
  dateIso: string;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  score: number;
  vpAwarded: number;
  xpAwarded: number;
  attrImprovedKey: keyof PlayerAttributes;
  attrDelta: number;
}

export interface CareerAwardEntry {
  id: string;
  title: string;
  category: string;
  season: number;
  dateIso: string;
  description: string;
  iconName: string;
}

export interface CareerState {
  created: boolean;
  athlete: AthleteSpec;
  clubTeamId: string;
  nationalTeamId: string | null;
  nationalSelected: boolean;
  pathwayMode: 'CLUB' | 'NATIONAL';
  currentTier: 1 | 2 | 3 | 4 | 5;
  highestTierWon: number;
  teamChemistry?: number; // 50 - 99 synergy with club/national squad
  volleyPoints: number;
  xp: number;
  level: number;
  seasonNumber: number;
  currentWeek: number;
  schedule: CareerSeasonMatch[];
  standings: Record<string, { wins: number; losses: number; setsFor: number; setsAgainst: number; points: number }>;
  completedDailyByDate: Record<string, string[]>;
  dailySweepClaimedByDate: Record<string, boolean>;
  skillHistory: AthleteSkillSnapshot[];
  totalCoinsEarned?: number;
  totalCoinsSpent?: number;
  transactions?: CoinTransaction[];
  unlockedSkillNodeIds?: string[];
  trainingRecords?: TrainingSessionRecord[];
  careerAwards?: CareerAwardEntry[];
  careerTotals: {
    matchesPlayed: number;
    matchesWon: number;
    kills: number;
    aces: number;
    blocks: number;
    digs: number;
    assists: number;
    mvpAwards: number;
    nationalCaps: number;
    championshipsWon: number;
  };
}

export type CompetitionFormat =
  | 'KNOCKOUT'
  | 'LEAGUE'
  | 'GROUP_KNOCKOUT'
  | 'BEST_OF_SERIES'
  | 'CUSTOM';

export type CompetitionTier = 1 | 2 | 3 | 4 | 5;

export interface TournamentMatchNode {
  id: string;
  round: 'GROUP_A' | 'GROUP_B' | 'LEAGUE' | 'R16' | 'QF' | 'SF' | 'THIRD' | 'FINAL' | 'SERIES';
  label?: string;
  teamAId: string | null;
  teamBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
}

export interface GroupStandingRow {
  teamId: string;
  group: 'A' | 'B' | 'LEAGUE';
  played: number;
  wins: number;
  losses: number;
  setsFor: number;
  setsAgainst: number;
  points: number;
}

export interface TournamentState {
  active: boolean;
  name: string;
  tier: CompetitionTier;
  format: CompetitionFormat;
  pathway: 'CLUB' | 'NATIONAL';
  division?: AthleteGender;
  seriesTargetWins: 2 | 3; // Best-of-3 (2 wins) or Best-of-5 (3 wins)
  seriesWins: [number, number];
  includeThirdPlace: boolean;
  userTeamId: string;
  difficulty: AIDifficulty;
  matches: TournamentMatchNode[];
  standings: GroupStandingRow[];
  rewardVP: number;
  rewardXP: number;
  championId: string | null;
}

export interface XpGainEntry {
  id: string;
  source: string;
  amount: number;
  timestamp: string;
}

export interface EquippedCosmeticsState {
  uniformId: string;
  shoesId: string;
  accessoryId: string;
  courtThemeId: string;
  celebrationId: string;
}

export interface AccountProgressionState {
  playerId?: string;
  personalRoomCode?: string;
  totalXp: number;
  recentXpGains: XpGainEntry[];
  unlockedRewardIds: string[];
  equippedTitle: string;
  equippedBadge: string;
  onlineElo: number;
  onlineWins: number;
  onlineLosses: number;
  ownedShopItemIds?: string[];
  equippedCosmetics?: EquippedCosmeticsState;
  claimedWeeklyIds?: string[];
}

export interface RecordStatsBlock {
  matchesPlayed: number;
  matchesWon: number;
  currentWinStreak: number;
  longestWinStreak: number;
  mostKillsInMatch: number;
  mostBlocksInMatch: number;
  mostAcesInMatch: number;
  tournamentsWon: number;
  leagueTitlesWon: number;
  highestCareerOvr: number;
}

export interface PlayerRecordsState {
  offline: RecordStatsBlock;
  onlineVerified: RecordStatsBlock;
}

export interface KeyBindingsConfig {
  pass: string;         // default 'KeyJ'
  set: string;          // default 'KeyK'
  spike: string;        // default 'KeyL'
  jump: string;         // default 'Space'
  block: string;        // default 'KeyB'
  dive: string;         // default 'KeyV'
  ability?: string;     // default 'KeyE'
  sprint: string;       // default 'ShiftLeft'
  switchPlayer: string; // default 'KeyQ'
}

export interface UserSettings {
  graphicsPreset: 'low' | 'medium' | 'balanced' | 'high' | 'ultra';
  resolutionScale?: '720p' | '1080p' | 'native';
  characterQuality: CharacterQualityTier;
  masterVolume: number;      // 0 - 1
  sfxVolume: number;         // 0 - 1
  musicVolume?: number;      // 0 - 1
  language?: 'EN' | 'ES' | 'PT' | 'FR' | 'JP';
  commentaryEnabled: boolean;
  subtitlesEnabled: boolean;
  showLandingIndicator: boolean;
  highContrastLines: boolean;
  uiScale: 'normal' | 'large';
  cameraSensitivity: number; // 0.5 - 2.0
  touchControlsMode: 'auto' | 'always' | 'off';
  assistLevel: 'assisted' | 'semi' | 'manual';
  leftHandedTouch: boolean;
  touchButtonScale: 'compact' | 'normal' | 'large';
  hapticsEnabled: boolean;
  controllerVibration?: boolean;
  physicsDebug: boolean;
  keyBindings: KeyBindingsConfig;
}

export interface MatchHistoryPlayerSummary {
  playerId: string;
  playerName: string;
  jerseyNumber: number;
  role: PlayerRole;
  kills: number;
  digs: number;
  hits: number;
  aces: number;
  blocks: number;
  points: number;
}

export interface MatchHistoryRosterPlayerLine {
  playerId: string;
  playerName: string;
  jerseyNumber: number;
  role: PlayerRole;
  teamIndex: 0 | 1;
  teamCode: string;
  isUserPlayer: boolean;
  points: number;
  kills: number;
  blocks: number;
  aces: number;
  digs: number;
  assists: number;
}

export interface MatchHistoryRecord {
  id: string;
  dateIso: string;
  mode: string;
  homeTeamCode: string;
  awayTeamCode: string;
  setsScore: [number, number];
  userWon: boolean;
  xpEarned?: number;
  verifiedOnline?: boolean;
  arenaId?: ArenaId;
  courtFormat?: CourtFormat;
  setBreakdown?: Array<[number, number]>;
  playerSummary?: MatchHistoryPlayerSummary;
  boxScorePlayers?: MatchHistoryRosterPlayerLine[];
  courtActivity?: CourtActivityEvent[];
}

export interface TacticalMomentEntry {
  id: string;
  frameIndex: number;
  leadInFrame: number;
  leadOutFrame: number;
  phaseLabel: string;
  title: string;
  zone: 1 | 2 | 3 | 4 | 5 | 6;
  focusPlayerId: string;
  ballSpeedKmh: number;
  contactHeightM: number;
  summary: string;
  category: 'FORMATION' | 'TRANSITION' | 'BLOCK_DEFENSE' | 'ATTACK_APEX';
}

export interface SavedMatchReplay {
  id: string;
  dateIso: string;
  mode: string;
  arenaId: ArenaId;
  homeTeamId: string;
  awayTeamId: string;
  homeTeamCode: string;
  awayTeamCode: string;
  setsScore: [number, number];
  userWon: boolean;
  isSampleArchive?: boolean;
  finalSnapshot: MatchSnapshot;
  frames: ReplayFrame[];
  highlights: ReplayHighlightMarker[];
}

export type DevelopmentTierId = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export type CompetitionPathwayTier =
  | 'SCHOOL'
  | 'LOCAL'
  | 'REGIONAL'
  | 'NATIONAL'
  | 'INTERNATIONAL';

export interface PlayerEvaluationInput {
  athleteName: string;
  role: PlayerRole;
  playingStyle: 'ALL_ROUND' | 'SPECIALIST';
  targetTier: CompetitionPathwayTier;
  setsEvaluated: number;
  // 1. Serving
  serveAttempts: number;
  servesInTargetZone: number;
  serviceAces: number;
  serviceErrors: number;
  // 2. Passing (FIVB 0-3 scale)
  pass3Perfect: number;
  pass2Good: number;
  pass1Playable: number;
  pass0Error: number;
  // 3. Setting
  setAttempts: number;
  accurateTempoSets: number;
  settingErrors: number;
  // 4. Attacking
  attackAttempts: number;
  attackKills: number;
  attackErrors: number;
  // 5. Blocking
  killBlocks: number;
  positiveBlockTouches: number;
  blockNetFaults: number;
  // 6. Defense & Digging
  digsCompleted: number;
  digOpportunities: number;
  transitionSideoutPct: number; // 0 - 100
  // 7. Movement & Positioning
  footworkTransitionScore: number; // 0 - 100 (split-step, base-to-read, overlap zero-faults)
  // 8. Communication
  communicationGrade: number;      // 1 - 10 (pre-serve, ball-flight, shot calls)
  // 9. Team Contribution
  coverageDisciplinePct: number;   // 0 - 100
  clutchSideoutPct: number;        // 0 - 100
  coachNotes: string;
}

export interface AdaptiveProgrammeAdjustment {
  strongestSkills: Array<{ label: string; score: number; summary: string }>;
  weakestSkills: Array<{ label: string; score: number; summary: string; drillId: DrillId }>;
  specificImprovements: string[];
  adjustedSessionAllocation: Array<{ focusArea: string; minutesPerSession: number; deltaLabel: string }>;
  nextMeasurableTargets: Array<{ metric: string; currentVal: string; nextTargetVal: string }>;
  progressVerdict: string;
}

export interface ComputedEvaluationMetrics {
  servingAccuracyPct: number;
  aceToErrorRatio: number;
  fivbPassRating: number;       // 0.00 - 3.00
  passingConsistencyScore: number; // 0 - 100 normalized
  settingAccuracyPct: number;
  hittingEfficiency: number;    // -1.000 to +1.000
  killPct: number;
  effectiveBlocksPerSet: number;
  digsPerSet: number;
  digSuccessPct: number;
  // All 10 Core 0-100 Normalized Domain Scores
  domainScores: {
    servingAccuracy: number;
    passingConsistency: number;
    settingAccuracy: number;
    attackingEffectiveness: number;
    blockingPerformance: number;
    defensivePerformance: number;
    movementAndPositioning: number;
    communication: number;
    teamContribution: number;
    overallDevelopment: number;
  };
  overallComposite: number;     // 0 - 100
  recommendedTrainingLevel: DevelopmentTierId;
  qualifiedTier: CompetitionPathwayTier;
  improvementDelta: number;     // signed delta vs baseline evaluation
  adaptivePlan: AdaptiveProgrammeAdjustment;
  priorityFocusAreas: Array<{
    domainLabel: string;
    gapSummary: string;
    recommendedDrillId: DrillId;
  }>;
}

export interface PlayerEvaluationRecord {
  id: string;
  recordedAtIso: string;
  weekLabel: string;
  periodType: 'BASELINE' | 'WEEKLY' | 'MONTHLY';
  input: PlayerEvaluationInput;
  metrics: ComputedEvaluationMetrics;
}

export interface AcademyHandbookState {
  hasCompletedInitialIntake: boolean;
  selectedLevel: DevelopmentTierId;
  activeSessionFocus: 'INDIVIDUAL' | 'TEAM';
  completedModuleIds: string[];
  completedAssessmentIds: string[];
  weeklyCheckoffIds: string[];
  evaluationHistory: PlayerEvaluationRecord[];
}

export type TeamFormationId = '5-1' | '6-2' | '4-2';

export type AttackTempoInstruction = 'FAST_COMBO' | 'BALANCED' | 'HIGH_PIN';
export type BlockStyleInstruction = 'COMMIT_MIDDLE' | 'READ_BLOCK' | 'SPREAD';
export type ServeRiskInstruction = 'AGGRESSIVE' | 'TARGET_SEAM' | 'SAFE';
export type DefenseSystemInstruction = 'PERIMETER' | 'ROTATIONAL';

export interface TeamTacticsConfig {
  formation: TeamFormationId;
  rosterOrderIds: string[];
  attackTempo?: AttackTempoInstruction;
  blockStyle?: BlockStyleInstruction;
  serveRisk?: ServeRiskInstruction;
  defenseSystem?: DefenseSystemInstruction;
  recruitedPlayers?: AthleteSpec[];
}

export interface StoryProgressState {
  currentChapterIndex: number;
  completedChapterIds: string[];
  teammateBonds: Record<string, number>;
  chapterBestGrades: Record<string, string>;
}

export interface RankedLadderState {
  rating: number;
  wins: number;
  losses: number;
  streak: number;
  highestRating: number;
}

export interface SaveFileSchema {
  schemaVersion: number;
  updatedAt: string;
  playerName: string;
  settings: UserSettings;
  account: AccountProgressionState;
  records: PlayerRecordsState;
  career: CareerState;
  tournament: TournamentState;
  story?: StoryProgressState;
  rankedLadder?: RankedLadderState;
  customKits: Record<string, KitColors>;
  customPlayers: Record<string, Partial<AthleteSpec>>;
  customTeams?: TeamSpec[];
  teamTactics?: Record<string, TeamTacticsConfig>;
  completedDrills: DrillId[];
  matchHistory: MatchHistoryRecord[];
  savedReplays?: SavedMatchReplay[];
  academyHandbook: AcademyHandbookState;
}


