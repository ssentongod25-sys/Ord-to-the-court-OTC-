import {
  ArenaId,
  ArenaSpec,
  ArmSleeveOption,
  AthleteGender,
  AthletePersonality,
  AthleteSpec,
  BodyBuildPreset,
  FacePresetId,
  FacialHairStyle,
  HairStyle,
  KitColors,
  PlayerAttributes,
  PlayerRole,
  SockLengthStyle,
  SpecialAbilityId,
  SpecialAbilitySpec,
  TeamSpec,
  UniformKitVariant,
} from './Types';

export const SKIN_TONE_PALETTE: Array<{ hex: string; label: string }> = [
  { hex: '#F6D5BC', label: 'Porcelain Warm' },
  { hex: '#F3C9A8', label: 'Light Ivory' },
  { hex: '#E2AC85', label: 'Golden Sand' },
  { hex: '#CFA17D', label: 'Warm Olive' },
  { hex: '#B67B57', label: 'Rich Tan' },
  { hex: '#8D583B', label: 'Amber Bronze' },
  { hex: '#683E28', label: 'Deep Umber' },
  { hex: '#4A2B1B', label: 'Espresso' },
];

export const HAIR_COLOR_PALETTE: Array<{ hex: string; label: string }> = [
  { hex: '#141418', label: 'Jet Black' },
  { hex: '#27272A', label: 'Charcoal' },
  { hex: '#2E1E14', label: 'Dark Espresso' },
  { hex: '#4A3121', label: 'Chestnut Brown' },
  { hex: '#7C4D2B', label: 'Auburn Copper' },
  { hex: '#8C6239', label: 'Warm Caramel' },
  { hex: '#C89D54', label: 'Golden Blonde' },
  { hex: '#CBD5E1', label: 'Silver Platinum' },
];

export const EYE_COLOR_PALETTE: Array<{ hex: string; label: string }> = [
  { hex: '#29201B', label: 'Dark Brown' },
  { hex: '#4E3622', label: 'Warm Hazel' },
  { hex: '#7A5426', label: 'Amber Gold' },
  { hex: '#254E70', label: 'Steel Blue' },
  { hex: '#2E5A44', label: 'Forest Green' },
  { hex: '#3F4A59', label: 'Slate Gray' },
];

export const FACE_PRESET_CATALOG: Array<{
  id: FacePresetId;
  label: string;
  jawWidth: number;
  cheekWidth: number;
  browDepth: number;
  noseLength: number;
}> = [
  { id: 'chiseled_athletic', label: 'Chiseled Athletic', jawWidth: 1.04, cheekWidth: 1.01, browDepth: 1.06, noseLength: 1.02 },
  { id: 'sharp_angular', label: 'Sharp Angular', jawWidth: 0.91, cheekWidth: 0.94, browDepth: 1.04, noseLength: 1.12 },
  { id: 'broad_power', label: 'Broad Power', jawWidth: 1.14, cheekWidth: 1.10, browDepth: 1.09, noseLength: 0.98 },
  { id: 'lean_defined', label: 'Lean Defined', jawWidth: 0.88, cheekWidth: 0.91, browDepth: 0.96, noseLength: 1.06 },
  { id: 'classic_oval', label: 'Classic Balanced', jawWidth: 0.98, cheekWidth: 1.00, browDepth: 0.97, noseLength: 0.96 },
  { id: 'youthful_striker', label: 'Dynamic Striker', jawWidth: 0.95, cheekWidth: 1.05, browDepth: 0.92, noseLength: 0.93 },
];

export const BODY_BUILD_CATALOG: Array<{
  id: BodyBuildPreset;
  label: string;
  shoulderScale: number;
  chestDepth: number;
  waistScale: number;
  limbThickness: number;
}> = [
  { id: 'lean_agile', label: 'Lean & Agile', shoulderScale: 0.94, chestDepth: 0.93, waistScale: 0.90, limbThickness: 0.92 },
  { id: 'balanced_pro', label: 'Balanced Pro', shoulderScale: 1.00, chestDepth: 1.00, waistScale: 0.97, limbThickness: 1.00 },
  { id: 'broad_muscular', label: 'Power Muscular', shoulderScale: 1.09, chestDepth: 1.08, waistScale: 1.02, limbThickness: 1.07 },
  { id: 'tall_rangy', label: 'Tall & Rangy', shoulderScale: 1.02, chestDepth: 0.96, waistScale: 0.91, limbThickness: 0.95 },
];

export const HAIR_STYLE_CATALOG: Array<{ id: HairStyle; label: string }> = [
  { id: 'textured_crop', label: 'Textured Crop' },
  { id: 'short_fade', label: 'Short Taper Fade' },
  { id: 'swept_quiff', label: 'Swept Quiff' },
  { id: 'curly_taper', label: 'Curly Taper' },
  { id: 'athletic_waves', label: 'Athletic Waves' },
  { id: 'buzz', label: 'Athletic Buzz' },
  { id: 'headband', label: 'Pro Sweatband' },
  { id: 'ponytail', label: 'High Ponytail' },
  { id: 'long_braid', label: 'Braided Ponytail' },
  { id: 'bun', label: 'Athletic Top Bun' },
];

export const FACIAL_HAIR_CATALOG: Array<{ id: FacialHairStyle; label: string }> = [
  { id: 'none', label: 'Clean Shaven' },
  { id: 'light_stubble', label: 'Light Stubble' },
  { id: 'short_boxed_beard', label: 'Boxed Beard' },
  { id: 'goatee', label: 'Athletic Goatee' },
  { id: 'athletic_mustache', label: 'Pro Mustache' },
];

export const ATHLETE_PERSONALITY_CATALOG: Array<{
  id: AthletePersonality;
  label: string;
  traitSummary: string;
}> = [
  {
    id: 'confident_captain',
    label: 'Confident Captain',
    traitSummary: 'Composed upright posture, vocal pre-serve leadership calls, skyward chest-tap celebration.',
  },
  {
    id: 'energetic_attacker',
    label: 'Energetic Attacker',
    traitSummary: 'Explosive approach cadence, expressive leap celebration, intense determination on big swings.',
  },
  {
    id: 'calm_setter',
    label: 'Calm Setter',
    traitSummary: 'Steady tempo rhythm, subtle precision hand signals, poised nod after assists.',
  },
  {
    id: 'defensive_specialist',
    label: 'Defensive Specialist',
    traitSummary: 'Low coiled split-step stance, rapid eye tracking, floor-slap roar on clutch digs.',
  },
  {
    id: 'passionate_competitor',
    label: 'Passionate Competitor',
    traitSummary: 'High-intensity double fist pump, fiery vocal energy, visible grit after long rallies.',
  },
  {
    id: 'disciplined_pro',
    label: 'Disciplined Professional',
    traitSummary: 'Textbook biomechanics, immediate reset after errors, focused gaze.',
  },
];

export const SOCK_LENGTH_CATALOG: Array<{ id: SockLengthStyle; label: string }> = [
  { id: 'low_ankle', label: 'Low Ankle' },
  { id: 'mid_crew', label: 'Pro Crew' },
  { id: 'high_compression', label: 'High Calf' },
];

export const ARM_SLEEVE_CATALOG: Array<{ id: ArmSleeveOption; label: string }> = [
  { id: 'none', label: 'No Sleeve' },
  { id: 'right', label: 'Hitting Arm' },
  { id: 'left', label: 'Lead Arm' },
  { id: 'both', label: 'Dual Sleeves' },
];

export const UNIFORM_VARIANT_CATALOG: Array<{ id: UniformKitVariant; label: string }> = [
  { id: 'HOME', label: 'Home Kit' },
  { id: 'AWAY', label: 'Away Kit' },
  { id: 'ALTERNATE', label: 'Alternate Third' },
  { id: 'TOURNAMENT', label: 'Special Championship' },
  { id: 'TRAINING', label: 'Pro Training Kit' },
];

export const SPECIAL_ABILITIES_CATALOG: SpecialAbilitySpec[] = [
  {
    id: 'power_spike',
    name: 'Power Spike',
    shortLabel: 'PWR SPIKE',
    energyCost: 65,
    idealRoles: [PlayerRole.OUTSIDE_HITTER, PlayerRole.OPPOSITE],
    conditionSummary: 'Airborne at jump apex on 2nd/3rd contact within strike reach.',
    effectSummary: '+16% strike velocity & heavier topspin dip — still blockable by a timed double block.',
    accentHex: '#F97316',
  },
  {
    id: 'quick_attack',
    name: 'Quick Attack Sync',
    shortLabel: 'QUICK SYNC',
    energyCost: 55,
    idealRoles: [PlayerRole.SETTER, PlayerRole.MIDDLE_BLOCKER],
    conditionSummary: 'Triggered during Set or 1st-tempo Middle approach after a clean pass.',
    effectSummary: 'Delivers a crisp minus-tempo set or fast snap that beats late-reacting blockers.',
    accentHex: '#FACC15',
  },
  {
    id: 'perfect_receive',
    name: 'Perfect Receive',
    shortLabel: 'PERF PASS',
    energyCost: 55,
    idealRoles: [PlayerRole.LIBERO, PlayerRole.OUTSIDE_HITTER, PlayerRole.DEFENSIVE_SPECIALIST],
    conditionSummary: 'Positioned inside platform reach against an incoming serve or spike.',
    effectSummary: 'Absorbs heavy spin/velocity into a high-arc 3-point pass directly to the setter zone.',
    accentHex: '#10B981',
  },
  {
    id: 'defensive_instinct',
    name: 'Defensive Instinct',
    shortLabel: 'DEF INSTINCT',
    energyCost: 50,
    idealRoles: [PlayerRole.LIBERO, PlayerRole.DEFENSIVE_SPECIALIST],
    conditionSummary: 'Active during floor defense or emergency dive lunge.',
    effectSummary: '+22% split-step lunge reach and controlled upward pancakepop to keep the rally alive.',
    accentHex: '#38BDF8',
  },
  {
    id: 'precision_serve',
    name: 'Precision Serve',
    shortLabel: 'ACE AIM',
    energyCost: 60,
    idealRoles: [PlayerRole.SETTER, PlayerRole.OPPOSITE, PlayerRole.DEFENSIVE_SPECIALIST],
    conditionSummary: 'Activated during Serve Toss & strike window.',
    effectSummary: 'Tightens boundary corner accuracy by 45% with sharper late float/topspin break.',
    accentHex: '#A855F7',
  },
  {
    id: 'ultimate_block',
    name: 'Ultimate Block',
    shortLabel: 'IRON WALL',
    energyCost: 60,
    idealRoles: [PlayerRole.MIDDLE_BLOCKER, PlayerRole.OPPOSITE],
    conditionSummary: 'Timed front-row jump near the net as opponent swings.',
    effectSummary: 'Seals the net tape seam with disciplined downward wrist press for clean deflection.',
    accentHex: '#FB7185',
  },
  {
    id: 'sky_jumper',
    name: 'Sky Jumper',
    shortLabel: 'SKY JUMP',
    energyCost: 65,
    idealRoles: [PlayerRole.OUTSIDE_HITTER, PlayerRole.OPPOSITE, PlayerRole.MIDDLE_BLOCKER],
    conditionSummary: 'Airborne takeoff for spike or roof block.',
    effectSummary: '+20% vertical jump apex height and reach over opposing blockers.',
    accentHex: '#38BDF8',
  },
  {
    id: 'defensive_master',
    name: 'Defensive Master',
    shortLabel: 'DEF MASTER',
    energyCost: 55,
    idealRoles: [PlayerRole.LIBERO, PlayerRole.DEFENSIVE_SPECIALIST, PlayerRole.OUTSIDE_HITTER],
    conditionSummary: 'Floor defense against hard-driven spikes and roll shots.',
    effectSummary: '+25% dig platform reach and rapid recovery to keep difficult rallies in play.',
    accentHex: '#10B981',
  },
  {
    id: 'quick_setter',
    name: 'Quick Setter',
    shortLabel: 'FAST SET',
    energyCost: 50,
    idealRoles: [PlayerRole.SETTER],
    conditionSummary: 'Overhead pass delivery to middle or outside attackers.',
    effectSummary: 'Minus-tempo ball distribution that splits and beats opposing double blocks.',
    accentHex: '#FACC15',
  },
  {
    id: 'wall_blocker',
    name: 'Wall Blocker',
    shortLabel: 'WALL BLOCK',
    energyCost: 60,
    idealRoles: [PlayerRole.MIDDLE_BLOCKER, PlayerRole.OPPOSITE],
    conditionSummary: 'Front-row jump sealing net against attacker swing.',
    effectSummary: 'Widens roof penetration by +22% with aggressive angle cutoff.',
    accentHex: '#F43F5E',
  },
  {
    id: 'speed_runner',
    name: 'Speed Runner',
    shortLabel: 'SPEED RUN',
    energyCost: 45,
    idealRoles: [PlayerRole.LIBERO, PlayerRole.OUTSIDE_HITTER],
    conditionSummary: 'Sprinting across court to cover tips or shanked balls.',
    effectSummary: '+18% sprint movement speed and instant direction cut recovery.',
    accentHex: '#06B6D4',
  },
  {
    id: 'iron_stamina',
    name: 'Iron Stamina',
    shortLabel: 'STAMINA',
    energyCost: 40,
    idealRoles: [PlayerRole.OUTSIDE_HITTER, PlayerRole.SETTER, PlayerRole.MIDDLE_BLOCKER],
    conditionSummary: 'Passive match-long endurance across full 5-set matches.',
    effectSummary: '-40% stamina drain and 2x faster recovery between rallies.',
    accentHex: '#84CC16',
  },
  {
    id: 'clutch_performer',
    name: 'Clutch Performer',
    shortLabel: 'CLUTCH',
    energyCost: 65,
    idealRoles: [PlayerRole.OUTSIDE_HITTER, PlayerRole.OPPOSITE, PlayerRole.SETTER],
    conditionSummary: 'Scores at 20+ points or in 5th set deciding tiebreaks.',
    effectSummary: '+12% boost to all skills during high-pressure clutch situations.',
    accentHex: '#E11D48',
  },
  {
    id: 'all_round_specialist',
    name: 'All-Round Specialist',
    shortLabel: 'ALL-ROUND',
    energyCost: 50,
    idealRoles: [PlayerRole.OUTSIDE_HITTER, PlayerRole.OPPOSITE],
    conditionSummary: 'Balanced elite play across offensive and defensive phases.',
    effectSummary: '+6 flat bonus to all 28 skills throughout entire match.',
    accentHex: '#8B5CF6',
  },
];

export function defaultSpecialAbilityForRole(role: PlayerRole, seed = 0): SpecialAbilityId {
  switch (role) {
    case PlayerRole.SETTER:
      return seed % 3 === 0 ? 'precision_serve' : 'quick_attack';
    case PlayerRole.MIDDLE_BLOCKER:
      return seed % 2 === 0 ? 'ultimate_block' : 'quick_attack';
    case PlayerRole.LIBERO:
      return seed % 2 === 0 ? 'perfect_receive' : 'defensive_instinct';
    case PlayerRole.DEFENSIVE_SPECIALIST:
      return seed % 2 === 0 ? 'defensive_instinct' : 'precision_serve';
    case PlayerRole.OPPOSITE:
      return seed % 3 === 0 ? 'precision_serve' : 'power_spike';
    case PlayerRole.OUTSIDE_HITTER:
    default:
      return seed % 3 === 0 ? 'perfect_receive' : 'power_spike';
  }
}

export function resolveKitVariantColors(
  team: TeamSpec,
  variant: UniformKitVariant = 'HOME',
  customOverride?: KitColors
): KitColors {
  if (variant === 'HOME') {
    return customOverride ?? team.homeKit;
  }
  if (variant === 'AWAY') {
    return team.awayKit;
  }
  if (variant === 'ALTERNATE') {
    return {
      primary: '#0F172A',
      secondary: team.homeKit.secondary,
      shorts: '#090D16',
      liberoPrimary: team.homeKit.primary,
      shoes: team.homeKit.secondary,
    };
  }
  if (variant === 'TRAINING') {
    return {
      primary: '#1E293B',
      secondary: '#38BDF8',
      shorts: '#0F172A',
      liberoPrimary: '#10B981',
      shoes: '#E2E8F0',
    };
  }
  return {
    primary: '#B45309',
    secondary: '#FEF08A',
    shorts: '#111827',
    liberoPrimary: '#0284C7',
    shoes: '#FACC15',
  };
}

/**
 * Enforces original fictional athlete appearance by default; allows licensed likeness
 * overrides strictly when explicit `licensedLikeness.hasPermission === true` is present.
 */
export function resolveLicensedOrOriginalAthlete(spec: AthleteSpec): AthleteSpec {
  if (spec.licensedLikeness && !spec.licensedLikeness.hasPermission) {
    return {
      ...spec,
      facePreset: 'classic_oval',
      licensedLikeness: { ...spec.licensedLikeness, hasPermission: false },
    };
  }
  return spec;
}

function buildAttributes(role: PlayerRole, tierBoost: number, seed: number): PlayerAttributes {
  const jitter = (offset: number) => ((seed * 17 + offset * 31) % 9) - 4;
  const clamp = (v: number) => Math.max(45, Math.min(98, Math.round(v)));

  const base: Record<PlayerRole, PlayerAttributes> = {
    [PlayerRole.SETTER]: {
      servingPower: 74,
      servingAccuracy: 86,
      passing: 82,
      setting: 92,
      spikingPower: 68,
      spikingAccuracy: 75,
      blocking: 72,
      digging: 82,
      jumpReach: 75,
      movementSpeed: 86,
      reactionTime: 88,
      stamina: 87,
      tacticalAwareness: 92,
      consistency: 89,
    },
    [PlayerRole.OUTSIDE_HITTER]: {
      servingPower: 85,
      servingAccuracy: 81,
      passing: 84,
      setting: 68,
      spikingPower: 88,
      spikingAccuracy: 86,
      blocking: 78,
      digging: 83,
      jumpReach: 88,
      movementSpeed: 84,
      reactionTime: 84,
      stamina: 86,
      tacticalAwareness: 83,
      consistency: 84,
    },
    [PlayerRole.OPPOSITE]: {
      servingPower: 90,
      servingAccuracy: 79,
      passing: 68,
      setting: 64,
      spikingPower: 93,
      spikingAccuracy: 87,
      blocking: 85,
      digging: 76,
      jumpReach: 91,
      movementSpeed: 80,
      reactionTime: 81,
      stamina: 84,
      tacticalAwareness: 81,
      consistency: 82,
    },
    [PlayerRole.MIDDLE_BLOCKER]: {
      servingPower: 79,
      servingAccuracy: 78,
      passing: 65,
      setting: 62,
      spikingPower: 87,
      spikingAccuracy: 85,
      blocking: 93,
      digging: 70,
      jumpReach: 92,
      movementSpeed: 77,
      reactionTime: 83,
      stamina: 82,
      tacticalAwareness: 85,
      consistency: 83,
    },
    [PlayerRole.LIBERO]: {
      servingPower: 65,
      servingAccuracy: 84,
      passing: 94,
      setting: 82,
      spikingPower: 52,
      spikingAccuracy: 64,
      blocking: 48,
      digging: 95,
      jumpReach: 68,
      movementSpeed: 93,
      reactionTime: 95,
      stamina: 92,
      tacticalAwareness: 90,
      consistency: 92,
    },
    [PlayerRole.DEFENSIVE_SPECIALIST]: {
      servingPower: 76,
      servingAccuracy: 88,
      passing: 89,
      setting: 78,
      spikingPower: 65,
      spikingAccuracy: 72,
      blocking: 60,
      digging: 90,
      jumpReach: 74,
      movementSpeed: 89,
      reactionTime: 90,
      stamina: 90,
      tacticalAwareness: 87,
      consistency: 89,
    },
  };

  const template = base[role];
  return {
    servingPower: clamp(template.servingPower + tierBoost + jitter(1)),
    servingAccuracy: clamp(template.servingAccuracy + tierBoost + jitter(2)),
    passing: clamp(template.passing + tierBoost + jitter(3)),
    setting: clamp(template.setting + tierBoost + jitter(4)),
    spikingPower: clamp(template.spikingPower + tierBoost + jitter(5)),
    spikingAccuracy: clamp(template.spikingAccuracy + tierBoost + jitter(6)),
    blocking: clamp(template.blocking + tierBoost + jitter(7)),
    digging: clamp(template.digging + tierBoost + jitter(8)),
    jumpReach: clamp(template.jumpReach + tierBoost + jitter(9)),
    movementSpeed: clamp(template.movementSpeed + tierBoost + jitter(10)),
    reactionTime: clamp(template.reactionTime + tierBoost + jitter(11)),
    stamina: clamp(template.stamina + tierBoost + jitter(12)),
    tacticalAwareness: clamp(template.tacticalAwareness + tierBoost + jitter(13)),
    consistency: clamp(template.consistency + tierBoost + jitter(14)),
  };
}

export function computeOverallRating(attrs: PlayerAttributes, role: PlayerRole): number {
  switch (role) {
    case PlayerRole.SETTER:
      return Math.round(
        attrs.setting * 0.35 +
          attrs.tacticalAwareness * 0.2 +
          attrs.servingAccuracy * 0.12 +
          attrs.digging * 0.13 +
          attrs.movementSpeed * 0.1 +
          attrs.consistency * 0.1
      );
    case PlayerRole.LIBERO:
    case PlayerRole.DEFENSIVE_SPECIALIST:
      return Math.round(
        attrs.passing * 0.32 +
          attrs.digging * 0.32 +
          attrs.reactionTime * 0.16 +
          attrs.movementSpeed * 0.1 +
          attrs.consistency * 0.1
      );
    case PlayerRole.MIDDLE_BLOCKER:
      return Math.round(
        attrs.blocking * 0.34 +
          attrs.jumpReach * 0.22 +
          attrs.spikingPower * 0.18 +
          attrs.spikingAccuracy * 0.14 +
          attrs.reactionTime * 0.12
      );
    case PlayerRole.OPPOSITE:
      return Math.round(
        attrs.spikingPower * 0.3 +
          attrs.spikingAccuracy * 0.22 +
          attrs.jumpReach * 0.18 +
          attrs.servingPower * 0.15 +
          attrs.blocking * 0.15
      );
    case PlayerRole.OUTSIDE_HITTER:
    default:
      return Math.round(
        attrs.spikingPower * 0.22 +
          attrs.spikingAccuracy * 0.2 +
          attrs.passing * 0.2 +
          attrs.jumpReach * 0.16 +
          attrs.digging * 0.12 +
          attrs.servingPower * 0.1
      );
  }
}

interface RawPlayerInput {
  first: string;
  last: string;
  num: number;
  role: PlayerRole;
  h: number;
  skinIdx: number;
  hairIdx: number;
  styleIdx: number;
  faceIdx?: number;
  build?: BodyBuildPreset;
  eyeIdx?: number;
  kneePads?: boolean;
  gender?: AthleteGender;
}

function defaultPersonalityForRole(role: PlayerRole, idx: number): AthletePersonality {
  if (idx === 0) return 'confident_captain';
  switch (role) {
    case PlayerRole.SETTER:
      return 'calm_setter';
    case PlayerRole.LIBERO:
    case PlayerRole.DEFENSIVE_SPECIALIST:
      return 'defensive_specialist';
    case PlayerRole.OUTSIDE_HITTER:
      return idx % 2 === 0 ? 'energetic_attacker' : 'passionate_competitor';
    case PlayerRole.OPPOSITE:
      return 'passionate_competitor';
    case PlayerRole.MIDDLE_BLOCKER:
    default:
      return 'disciplined_pro';
  }
}

function defaultBuildForRole(role: PlayerRole, idx: number): BodyBuildPreset {
  if (role === PlayerRole.LIBERO || role === PlayerRole.DEFENSIVE_SPECIALIST) {
    return 'lean_agile';
  }
  if (role === PlayerRole.MIDDLE_BLOCKER) {
    return idx % 2 === 0 ? 'tall_rangy' : 'broad_muscular';
  }
  if (role === PlayerRole.OPPOSITE) {
    return 'broad_muscular';
  }
  if (role === PlayerRole.SETTER) {
    return idx % 2 === 0 ? 'balanced_pro' : 'lean_agile';
  }
  return idx % 2 === 0 ? 'balanced_pro' : 'broad_muscular';
}

function defaultPlayingStyleForRole(role: PlayerRole, seed: number): string {
  switch (role) {
    case PlayerRole.SETTER:
      return seed % 2 === 0 ? 'Quick-Tempo Floor General' : 'Tactical Jump-Set Playmaker';
    case PlayerRole.OUTSIDE_HITTER:
      return seed % 2 === 0 ? 'All-Court Six-Rotation Wing' : 'Explosive High-Line Striker';
    case PlayerRole.OPPOSITE:
      return seed % 2 === 0 ? 'Heavy-Spin Right-Side Cannon' : 'Back-Row Pipe & Power Ace';
    case PlayerRole.MIDDLE_BLOCKER:
      return seed % 2 === 0 ? 'Read-Block Net Anchor' : '1st-Tempo Slide & Quick Specialist';
    case PlayerRole.LIBERO:
      return seed % 2 === 0 ? 'Split-Step Perimeter Guardian' : 'Precision 3-Point Pass Maestro';
    case PlayerRole.DEFENSIVE_SPECIALIST:
    default:
      return seed % 2 === 0 ? 'Clutch Serve & Dig Specialist' : 'Backcourt Seam Lock';
  }
}

function makeRoster(
  prefix: string,
  tierBoost: number,
  raw: RawPlayerInput[],
  defaultCountry = 'International',
  defaultGender: AthleteGender = 'MALE'
): AthleteSpec[] {
  const clubSeed = prefix.charCodeAt(0) * 7 + prefix.charCodeAt(1) * 13;
  const facialHairs: FacialHairStyle[] = [
    'none',
    'light_stubble',
    'none',
    'short_boxed_beard',
    'none',
    'goatee',
    'light_stubble',
  ];
  const sockStyles: SockLengthStyle[] = ['mid_crew', 'mid_crew', 'high_compression', 'low_ankle'];
  const sleeves: ArmSleeveOption[] = ['none', 'right', 'none', 'none', 'left', 'both'];

  return raw.map((p, idx) => {
    const facePreset =
      FACE_PRESET_CATALOG[(p.faceIdx ?? (clubSeed + idx * 5)) % FACE_PRESET_CATALOG.length].id;
    const bodyBuild = p.build ?? defaultBuildForRole(p.role, idx + clubSeed);
    const buildMeta = BODY_BUILD_CATALOG.find((b) => b.id === bodyBuild) ?? BODY_BUILD_CATALOG[1];
    const eyeHex = EYE_COLOR_PALETTE[(p.eyeIdx ?? (clubSeed + idx * 3)) % EYE_COLOR_PALETTE.length].hex;
    const gender: AthleteGender = p.gender ?? defaultGender;
    const jawJit = Number((((((clubSeed + idx * 11) % 9) - 4) * 0.11)).toFixed(2));
    const cheekJit = Number((((((clubSeed + idx * 17) % 9) - 4) * 0.11)).toFixed(2));
    const browJit = Number((((((clubSeed + idx * 23) % 7) - 3) * 0.12)).toFixed(2));

    return resolveLicensedOrOriginalAthlete({
      id: `${prefix}_${idx + 1}`,
      firstName: p.first.trim(),
      lastName: p.last.trim(),
      jerseyNumber: p.num,
      role: p.role,
      specialAbility: defaultSpecialAbilityForRole(p.role, clubSeed + idx),
      gender,
      nationality: defaultCountry,
      playingStyle: defaultPlayingStyleForRole(p.role, clubSeed + idx),
      signatureAnimation: p.role === PlayerRole.MIDDLE_BLOCKER ? 'block' : p.role === PlayerRole.LIBERO ? 'dig' : 'spike',
      faceJawOffset: jawJit,
      faceCheekOffset: cheekJit,
      faceBrowOffset: browJit,
      heightMeters: p.h,
      buildScale: buildMeta.shoulderScale,
      facePreset,
      bodyBuild,
      eyeHex,
      skinHex: SKIN_TONE_PALETTE[p.skinIdx % SKIN_TONE_PALETTE.length].hex,
      hairHex: HAIR_COLOR_PALETTE[p.hairIdx % HAIR_COLOR_PALETTE.length].hex,
      hairStyle: HAIR_STYLE_CATALOG[p.styleIdx % HAIR_STYLE_CATALOG.length].id,
      facialHair:
        gender === 'FEMALE'
          ? 'none'
          : facialHairs[(clubSeed + idx * 2) % facialHairs.length],
      personality: defaultPersonalityForRole(p.role, idx),
      kneePads: p.kneePads ?? (gender === 'FEMALE' || p.role !== PlayerRole.OPPOSITE || idx % 2 === 0),
      sockLength: sockStyles[(clubSeed + idx) % sockStyles.length],
      armSleeve: sleeves[(clubSeed + idx * 3) % sleeves.length],
      fingerTape:
        p.role === PlayerRole.OUTSIDE_HITTER ||
        p.role === PlayerRole.MIDDLE_BLOCKER ||
        p.role === PlayerRole.OPPOSITE,
      captainBand: idx === 0,
      attributes: buildAttributes(p.role, tierBoost, idx + clubSeed),
    });
  });
}

/**
 * Perfected AAA Reference Athletes (Male & Female) — Flagship benchmark models demonstrating
 * PBR micro-pore skin, fibrous cornea/iris eyes, 3D eyelashes & teeth, dynamic hair, 5-digit hands,
 * sublimated micro-fold jerseys, compression gear, and role-accurate biomechanics.
 */
export const AAA_REFERENCE_ATHLETE_MALE: AthleteSpec = {
  id: 'ref_aaa_male_10',
  firstName: 'Mateus',
  lastName: 'Silva',
  jerseyNumber: 10,
  role: PlayerRole.OUTSIDE_HITTER,
  gender: 'MALE',
  heightMeters: 1.97,
  buildScale: 1.03,
  facePreset: 'chiseled_athletic',
  bodyBuild: 'balanced_pro',
  eyeHex: '#4E3622',
  skinHex: '#8D583B',
  hairHex: '#141418',
  hairStyle: 'curly_taper',
  facialHair: 'light_stubble',
  personality: 'confident_captain',
  kneePads: true,
  sockLength: 'mid_crew',
  armSleeve: 'none',
  fingerTape: true,
  captainBand: true,
  uniformVariant: 'HOME',
  nationality: 'Brazil',
  playingStyle: 'All-Court Six-Rotation Wing',
  specialAbility: 'power_spike',
  attributes: buildAttributes(PlayerRole.OUTSIDE_HITTER, 8, 10),
};

export const AAA_REFERENCE_ATHLETE_FEMALE: AthleteSpec = {
  id: 'ref_aaa_female_8',
  firstName: 'Elena',
  lastName: 'Costa',
  jerseyNumber: 8,
  role: PlayerRole.OUTSIDE_HITTER,
  gender: 'FEMALE',
  nationality: 'Italy',
  playingStyle: 'Explosive High-Line Striker',
  specialAbility: 'power_spike',
  heightMeters: 1.88,
  buildScale: 0.98,
  facePreset: 'classic_oval',
  bodyBuild: 'balanced_pro',
  eyeHex: '#4E3622',
  skinHex: '#CFA17D',
  hairHex: '#2E1E14',
  hairStyle: 'ponytail',
  facialHair: 'none',
  personality: 'energetic_attacker',
  kneePads: true,
  sockLength: 'mid_crew',
  armSleeve: 'right',
  fingerTape: true,
  captainBand: true,
  uniformVariant: 'HOME',
  attributes: buildAttributes(PlayerRole.OUTSIDE_HITTER, 8, 8),
};

/**
 * Official 8-Club Pro Circuit — 100% Original Fictional Athletes across all 6 FIVB positions
 * (Setter, Outside Hitter, Opposite, Middle Blocker, Libero, Defensive Specialist).
 */
export const DEFAULT_TEAMS: TeamSpec[] = [
  {
    id: 'volley_titans',
    name: 'Volley Titans',
    shortCode: 'VWT',
    city: 'Los Angeles',
    country: 'USA',
    prestige: 94,
    homeKit: {
      primary: '#0D265C',
      secondary: '#38BDF8',
      shorts: '#081738',
      liberoPrimary: '#F59E0B',
      shoes: '#1D4ED8',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#1D4ED8',
      shorts: '#0D265C',
      liberoPrimary: '#0EA5E9',
      shoes: '#1D4ED8',
    },
    roster: makeRoster('vwt', 4, [
      { first: 'Liam', last: 'Brooks', num: 8, role: PlayerRole.SETTER, h: 1.94, skinIdx: 2, hairIdx: 2, styleIdx: 2, faceIdx: 4, build: 'balanced_pro', eyeIdx: 3 },
      { first: 'Alex', last: 'Carter', num: 10, role: PlayerRole.OUTSIDE_HITTER, h: 1.96, skinIdx: 2, hairIdx: 2, styleIdx: 0, faceIdx: 0, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Marcus', last: 'Vance', num: 12, role: PlayerRole.MIDDLE_BLOCKER, h: 2.05, skinIdx: 5, hairIdx: 0, styleIdx: 1, faceIdx: 2, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Ethan', last: 'Cole', num: 6, role: PlayerRole.OPPOSITE, h: 2.03, skinIdx: 1, hairIdx: 3, styleIdx: 3, faceIdx: 1, build: 'broad_muscular', eyeIdx: 4 },
      { first: 'Noah', last: 'Hayes', num: 14, role: PlayerRole.OUTSIDE_HITTER, h: 1.97, skinIdx: 6, hairIdx: 0, styleIdx: 4, faceIdx: 3, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Caleb', last: 'Reed', num: 18, role: PlayerRole.MIDDLE_BLOCKER, h: 2.07, skinIdx: 3, hairIdx: 4, styleIdx: 5, faceIdx: 5, build: 'tall_rangy', eyeIdx: 2 },
      { first: 'Devon', last: 'Park', num: 7, role: PlayerRole.LIBERO, h: 1.80, skinIdx: 1, hairIdx: 0, styleIdx: 1, faceIdx: 3, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Jordan', last: 'Mercer', num: 3, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.84, skinIdx: 4, hairIdx: 2, styleIdx: 6, faceIdx: 5, build: 'lean_agile', eyeIdx: 1 },
    ]),
  },
  {
    id: 'rival_kings',
    name: 'Rival Kings',
    shortCode: 'RVK',
    city: 'Madrid',
    country: 'Spain',
    prestige: 93,
    homeKit: {
      primary: '#B91C1C',
      secondary: '#FFFFFF',
      shorts: '#450A0A',
      liberoPrimary: '#0EA5E9',
      shoes: '#DC2626',
    },
    awayKit: {
      primary: '#7F1D1D',
      secondary: '#FCA5A5',
      shorts: '#18181B',
      liberoPrimary: '#FACC15',
      shoes: '#B91C1C',
    },
    roster: makeRoster('rvk', 4, [
      { first: 'Mateo', last: 'Silva', num: 4, role: PlayerRole.SETTER, h: 1.92, skinIdx: 3, hairIdx: 2, styleIdx: 2, faceIdx: 1, build: 'lean_agile', eyeIdx: 1 },
      { first: 'Diego', last: 'Reyes', num: 12, role: PlayerRole.OUTSIDE_HITTER, h: 1.98, skinIdx: 4, hairIdx: 0, styleIdx: 1, faceIdx: 0, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Carlos', last: 'Mendoza', num: 15, role: PlayerRole.MIDDLE_BLOCKER, h: 2.05, skinIdx: 2, hairIdx: 1, styleIdx: 3, faceIdx: 2, build: 'tall_rangy', eyeIdx: 2 },
      { first: 'Javier', last: 'Torres', num: 9, role: PlayerRole.OPPOSITE, h: 2.03, skinIdx: 3, hairIdx: 2, styleIdx: 0, faceIdx: 4, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Hugo', last: 'Navarro', num: 11, role: PlayerRole.OUTSIDE_HITTER, h: 1.96, skinIdx: 1, hairIdx: 3, styleIdx: 5, faceIdx: 5, build: 'balanced_pro', eyeIdx: 4 },
      { first: 'Alvaro', last: 'Ruiz', num: 20, role: PlayerRole.MIDDLE_BLOCKER, h: 2.06, skinIdx: 2, hairIdx: 0, styleIdx: 4, faceIdx: 3, build: 'broad_muscular', eyeIdx: 1 },
      { first: 'Sergio', last: 'Delgado', num: 2, role: PlayerRole.LIBERO, h: 1.79, skinIdx: 3, hairIdx: 0, styleIdx: 0, faceIdx: 1, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Raul', last: 'Castillo', num: 16, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.83, skinIdx: 2, hairIdx: 2, styleIdx: 1, faceIdx: 4, build: 'lean_agile', eyeIdx: 2 },
    ]),
  },
  {
    id: 'tokyo_raijin',
    name: 'Tokyo Raijin',
    shortCode: 'TOK',
    city: 'Tokyo',
    country: 'Japan',
    prestige: 94,
    homeKit: {
      primary: '#DC2626',
      secondary: '#FFFFFF',
      shorts: '#18181B',
      liberoPrimary: '#FACC15',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#DC2626',
      shorts: '#DC2626',
      liberoPrimary: '#0EA5E9',
      shoes: '#DC2626',
    },
    roster: makeRoster('tok', 4, [
      { first: 'Kenji', last: 'Takahashi', num: 8, role: PlayerRole.SETTER, h: 1.88, skinIdx: 1, hairIdx: 0, styleIdx: 2, faceIdx: 3, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Haruto', last: 'Sato', num: 14, role: PlayerRole.OUTSIDE_HITTER, h: 1.93, skinIdx: 1, hairIdx: 0, styleIdx: 0, faceIdx: 5, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Ren', last: 'Watanabe', num: 6, role: PlayerRole.MIDDLE_BLOCKER, h: 2.03, skinIdx: 2, hairIdx: 1, styleIdx: 5, faceIdx: 1, build: 'tall_rangy', eyeIdx: 1 },
      { first: 'Kaito', last: 'Morimoto', num: 1, role: PlayerRole.OPPOSITE, h: 1.91, skinIdx: 1, hairIdx: 0, styleIdx: 3, faceIdx: 0, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Yuki', last: 'Kobayashi', num: 12, role: PlayerRole.OUTSIDE_HITTER, h: 1.92, skinIdx: 0, hairIdx: 2, styleIdx: 1, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Sora', last: 'Yamamoto', num: 20, role: PlayerRole.MIDDLE_BLOCKER, h: 2.04, skinIdx: 1, hairIdx: 0, styleIdx: 4, faceIdx: 2, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Tomo', last: 'Ogawa', num: 10, role: PlayerRole.LIBERO, h: 1.75, skinIdx: 1, hairIdx: 1, styleIdx: 0, faceIdx: 5, build: 'lean_agile', eyeIdx: 1 },
      { first: 'Riku', last: 'Fujimoto', num: 5, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.78, skinIdx: 2, hairIdx: 0, styleIdx: 7, faceIdx: 3, build: 'lean_agile', eyeIdx: 0 },
    ]),
  },
  {
    id: 'sao_paulo_sol',
    name: 'São Paulo Sol',
    shortCode: 'SAO',
    city: 'São Paulo',
    country: 'Brazil',
    prestige: 95,
    homeKit: {
      primary: '#EAB308',
      secondary: '#15803D',
      shorts: '#1E3A8A',
      liberoPrimary: '#2563EB',
      shoes: '#FACC15',
    },
    awayKit: {
      primary: '#1D4ED8',
      secondary: '#FACC15',
      shorts: '#0F172A',
      liberoPrimary: '#FACC15',
      shoes: '#FFFFFF',
    },
    roster: makeRoster('sao', 5, [
      { first: 'Caio', last: 'Almeida', num: 1, role: PlayerRole.SETTER, h: 1.91, skinIdx: 3, hairIdx: 2, styleIdx: 3, faceIdx: 4, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Lucas', last: 'Oliveira', num: 18, role: PlayerRole.OUTSIDE_HITTER, h: 1.97, skinIdx: 4, hairIdx: 0, styleIdx: 0, faceIdx: 0, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Otavio', last: 'Mendes', num: 16, role: PlayerRole.MIDDLE_BLOCKER, h: 2.06, skinIdx: 6, hairIdx: 0, styleIdx: 4, faceIdx: 2, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Henrique', last: 'Teixeira', num: 28, role: PlayerRole.OPPOSITE, h: 1.99, skinIdx: 5, hairIdx: 0, styleIdx: 5, faceIdx: 5, build: 'broad_muscular', eyeIdx: 2 },
      { first: 'Rafael', last: 'Cardoso', num: 8, role: PlayerRole.OUTSIDE_HITTER, h: 1.96, skinIdx: 2, hairIdx: 3, styleIdx: 2, faceIdx: 1, build: 'tall_rangy', eyeIdx: 4 },
      { first: 'Mateus', last: 'Costa', num: 11, role: PlayerRole.MIDDLE_BLOCKER, h: 2.07, skinIdx: 4, hairIdx: 2, styleIdx: 1, faceIdx: 3, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Tiago', last: 'Ferreira', num: 17, role: PlayerRole.LIBERO, h: 1.83, skinIdx: 5, hairIdx: 0, styleIdx: 1, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Vitor', last: 'Barbosa', num: 6, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.85, skinIdx: 3, hairIdx: 1, styleIdx: 3, faceIdx: 0, build: 'lean_agile', eyeIdx: 1 },
    ]),
  },
  {
    id: 'milano_azzurri',
    name: 'Milano Azzurri',
    shortCode: 'MIL',
    city: 'Milan',
    country: 'Italy',
    prestige: 93,
    homeKit: {
      primary: '#0284C7',
      secondary: '#FFFFFF',
      shorts: '#0C4A6E',
      liberoPrimary: '#F43F5E',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#0284C7',
      shorts: '#0284C7',
      liberoPrimary: '#E11D48',
      shoes: '#0284C7',
    },
    roster: makeRoster('mil', 4, [
      { first: 'Lorenzo', last: 'Moretti', num: 6, role: PlayerRole.SETTER, h: 1.98, skinIdx: 1, hairIdx: 3, styleIdx: 2, faceIdx: 1, build: 'tall_rangy', eyeIdx: 3 },
      { first: 'Edoardo', last: 'Conti', num: 5, role: PlayerRole.OUTSIDE_HITTER, h: 2.04, skinIdx: 0, hairIdx: 4, styleIdx: 0, faceIdx: 3, build: 'tall_rangy', eyeIdx: 4 },
      { first: 'Niccolo', last: 'Ricci', num: 14, role: PlayerRole.MIDDLE_BLOCKER, h: 2.03, skinIdx: 2, hairIdx: 5, styleIdx: 1, faceIdx: 0, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Matteo', last: 'Ferraro', num: 16, role: PlayerRole.OPPOSITE, h: 2.03, skinIdx: 3, hairIdx: 2, styleIdx: 3, faceIdx: 2, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Federico', last: 'Marini', num: 15, role: PlayerRole.OUTSIDE_HITTER, h: 1.99, skinIdx: 2, hairIdx: 2, styleIdx: 5, faceIdx: 4, build: 'balanced_pro', eyeIdx: 5 },
      { first: 'Davide', last: 'Lombardi', num: 19, role: PlayerRole.MIDDLE_BLOCKER, h: 2.07, skinIdx: 1, hairIdx: 1, styleIdx: 7, faceIdx: 1, build: 'tall_rangy', eyeIdx: 2 },
      { first: 'Giacomo', last: 'De Luca', num: 7, role: PlayerRole.LIBERO, h: 1.79, skinIdx: 2, hairIdx: 2, styleIdx: 1, faceIdx: 5, build: 'lean_agile', eyeIdx: 1 },
      { first: 'Filippo', last: 'Santoro', num: 12, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.84, skinIdx: 1, hairIdx: 3, styleIdx: 0, faceIdx: 4, build: 'lean_agile', eyeIdx: 3 },
    ]),
  },
  {
    id: 'warsaw_hussars',
    name: 'Warsaw Hussars',
    shortCode: 'WAR',
    city: 'Warsaw',
    country: 'Poland',
    prestige: 95,
    homeKit: {
      primary: '#BE123C',
      secondary: '#FFFFFF',
      shorts: '#881337',
      liberoPrimary: '#1E293B',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#F1F5F9',
      secondary: '#BE123C',
      shorts: '#BE123C',
      liberoPrimary: '#0F172A',
      shoes: '#BE123C',
    },
    roster: makeRoster('war', 5, [
      { first: 'Lukasz', last: 'Zielinski', num: 19, role: PlayerRole.SETTER, h: 1.95, skinIdx: 0, hairIdx: 5, styleIdx: 1, faceIdx: 4, build: 'balanced_pro', eyeIdx: 3 },
      { first: 'Marek', last: 'Kowalski', num: 9, role: PlayerRole.OUTSIDE_HITTER, h: 2.01, skinIdx: 6, hairIdx: 0, styleIdx: 4, faceIdx: 2, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Piotr', last: 'Nowak', num: 15, role: PlayerRole.MIDDLE_BLOCKER, h: 2.02, skinIdx: 0, hairIdx: 6, styleIdx: 0, faceIdx: 0, build: 'balanced_pro', eyeIdx: 5 },
      { first: 'Dawid', last: 'Mazur', num: 6, role: PlayerRole.OPPOSITE, h: 2.05, skinIdx: 1, hairIdx: 3, styleIdx: 4, faceIdx: 2, build: 'broad_muscular', eyeIdx: 3 },
      { first: 'Kacper', last: 'Wozniak', num: 16, role: PlayerRole.OUTSIDE_HITTER, h: 1.96, skinIdx: 1, hairIdx: 3, styleIdx: 2, faceIdx: 1, build: 'balanced_pro', eyeIdx: 4 },
      { first: 'Szymon', last: 'Grabowski', num: 20, role: PlayerRole.MIDDLE_BLOCKER, h: 2.08, skinIdx: 0, hairIdx: 6, styleIdx: 1, faceIdx: 3, build: 'tall_rangy', eyeIdx: 3 },
      { first: 'Michal', last: 'Krawczyk', num: 17, role: PlayerRole.LIBERO, h: 1.83, skinIdx: 0, hairIdx: 3, styleIdx: 0, faceIdx: 5, build: 'lean_agile', eyeIdx: 5 },
      { first: 'Tomasz', last: 'Sikora', num: 4, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.86, skinIdx: 1, hairIdx: 5, styleIdx: 2, faceIdx: 4, build: 'lean_agile', eyeIdx: 3 },
    ]),
  },
  {
    id: 'paris_lumiere',
    name: 'Paris Lumière',
    shortCode: 'PAR',
    city: 'Paris',
    country: 'France',
    prestige: 94,
    homeKit: {
      primary: '#1E40AF',
      secondary: '#38BDF8',
      shorts: '#172554',
      liberoPrimary: '#F59E0B',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#2563EB',
      shorts: '#1E3A8A',
      liberoPrimary: '#EF4444',
      shoes: '#2563EB',
    },
    roster: makeRoster('par', 4, [
      { first: 'Hugo', last: 'Laurent', num: 11, role: PlayerRole.SETTER, h: 1.95, skinIdx: 1, hairIdx: 3, styleIdx: 2, faceIdx: 0, build: 'balanced_pro', eyeIdx: 3 },
      { first: 'Malik', last: 'Diallo', num: 9, role: PlayerRole.OUTSIDE_HITTER, h: 1.95, skinIdx: 6, hairIdx: 0, styleIdx: 3, faceIdx: 5, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Idriss', last: 'Kouame', num: 1, role: PlayerRole.MIDDLE_BLOCKER, h: 2.05, skinIdx: 7, hairIdx: 0, styleIdx: 4, faceIdx: 2, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Bastien', last: 'Moreau', num: 4, role: PlayerRole.OPPOSITE, h: 2.06, skinIdx: 0, hairIdx: 5, styleIdx: 1, faceIdx: 1, build: 'tall_rangy', eyeIdx: 4 },
      { first: 'Maxime', last: 'Renard', num: 17, role: PlayerRole.OUTSIDE_HITTER, h: 1.98, skinIdx: 1, hairIdx: 2, styleIdx: 0, faceIdx: 4, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Quentin', last: 'Chevalier', num: 14, role: PlayerRole.MIDDLE_BLOCKER, h: 2.06, skinIdx: 2, hairIdx: 2, styleIdx: 7, faceIdx: 3, build: 'broad_muscular', eyeIdx: 5 },
      { first: 'Theo', last: 'Marchand', num: 2, role: PlayerRole.LIBERO, h: 1.85, skinIdx: 1, hairIdx: 3, styleIdx: 1, faceIdx: 5, build: 'lean_agile', eyeIdx: 3 },
      { first: 'Lucas', last: 'Gauthier', num: 8, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.86, skinIdx: 3, hairIdx: 1, styleIdx: 6, faceIdx: 4, build: 'lean_agile', eyeIdx: 1 },
    ]),
  },
  {
    id: 'seoul_phoenix',
    name: 'Seoul Spikers',
    shortCode: 'SEO',
    city: 'Seoul',
    country: 'South Korea',
    prestige: 88,
    homeKit: {
      primary: '#1E3A8A',
      secondary: '#FDE047',
      shorts: '#0F172A',
      liberoPrimary: '#10B981',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#1D4ED8',
      shorts: '#1E3A8A',
      liberoPrimary: '#F59E0B',
      shoes: '#1D4ED8',
    },
    roster: makeRoster('seo', 2, [
      { first: 'Min-jun', last: 'Kang', num: 2, role: PlayerRole.SETTER, h: 1.89, skinIdx: 1, hairIdx: 0, styleIdx: 2, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Do-yun', last: 'Yoon', num: 10, role: PlayerRole.OUTSIDE_HITTER, h: 1.95, skinIdx: 1, hairIdx: 0, styleIdx: 0, faceIdx: 0, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Si-woo', last: 'Lim', num: 11, role: PlayerRole.MIDDLE_BLOCKER, h: 2.01, skinIdx: 2, hairIdx: 0, styleIdx: 1, faceIdx: 2, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Ji-ho', last: 'Bae', num: 7, role: PlayerRole.OPPOSITE, h: 1.98, skinIdx: 0, hairIdx: 1, styleIdx: 5, faceIdx: 1, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Tae-yang', last: 'Shin', num: 15, role: PlayerRole.OUTSIDE_HITTER, h: 1.96, skinIdx: 1, hairIdx: 2, styleIdx: 3, faceIdx: 5, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Hyun-woo', last: 'Ahn', num: 18, role: PlayerRole.MIDDLE_BLOCKER, h: 2.02, skinIdx: 2, hairIdx: 0, styleIdx: 4, faceIdx: 3, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Seung-min', last: 'Oh', num: 4, role: PlayerRole.LIBERO, h: 1.77, skinIdx: 1, hairIdx: 0, styleIdx: 1, faceIdx: 5, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Jun-seo', last: 'Kwon', num: 13, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.81, skinIdx: 1, hairIdx: 1, styleIdx: 6, faceIdx: 3, build: 'lean_agile', eyeIdx: 0 },
    ], 'South Korea', 'MALE'),
  },
].map((team) => ({
  ...team,
  division: 'MALE' as AthleteGender,
  roster: team.roster.map((a) => ({ ...a, nationality: a.nationality && a.nationality !== 'International' ? a.nationality : team.country })),
}));

/**
 * Official 8-Club Women's Pro Circuit — 64 Original Female Volleyball Athletes
 * across all 6 FIVB positions (Setter, Outside Hitter, Opposite, Middle Blocker, Libero, DS)
 * rendered on the sculpted 53-bone Female Pro Athlete GLB (`pro_volleyball_female_player.glb`).
 * Hair index reference in HAIR_STYLE_CATALOG:
 * 7 = 'ponytail', 8 = 'long_braid', 9 = 'bun', 4 = 'athletic_waves', 3 = 'curly_taper', 6 = 'headband', 0 = 'textured_crop'
 */
export const FEMALE_CLUB_TEAMS: TeamSpec[] = [
  {
    id: 'venezia_stellari',
    name: 'Venezia Stellari',
    shortCode: 'VEN',
    city: 'Venice',
    country: 'Italy',
    prestige: 95,
    division: 'FEMALE',
    homeKit: {
      primary: '#E11D48',
      secondary: '#FDE047',
      shorts: '#0F172A',
      liberoPrimary: '#0EA5E9',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#E11D48',
      shorts: '#881337',
      liberoPrimary: '#F59E0B',
      shoes: '#E11D48',
    },
    roster: makeRoster('ven', 5, [
      { first: 'Chiara', last: 'Bellini', num: 8, role: PlayerRole.SETTER, h: 1.83, skinIdx: 1, hairIdx: 3, styleIdx: 7, faceIdx: 4, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Sofia', last: 'Rinaldi', num: 18, role: PlayerRole.OPPOSITE, h: 1.94, skinIdx: 6, hairIdx: 0, styleIdx: 8, faceIdx: 5, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Elena', last: 'Marchetti', num: 11, role: PlayerRole.MIDDLE_BLOCKER, h: 1.92, skinIdx: 2, hairIdx: 6, styleIdx: 9, faceIdx: 3, build: 'tall_rangy', eyeIdx: 3 },
      { first: 'Giulia', last: 'Fontana', num: 17, role: PlayerRole.OUTSIDE_HITTER, h: 1.87, skinIdx: 1, hairIdx: 2, styleIdx: 7, faceIdx: 0, build: 'balanced_pro', eyeIdx: 4 },
      { first: 'Alessia', last: 'Vitale', num: 9, role: PlayerRole.OUTSIDE_HITTER, h: 1.85, skinIdx: 3, hairIdx: 1, styleIdx: 4, faceIdx: 1, build: 'lean_agile', eyeIdx: 1 },
      { first: 'Martina', last: 'Serra', num: 15, role: PlayerRole.MIDDLE_BLOCKER, h: 1.95, skinIdx: 0, hairIdx: 5, styleIdx: 7, faceIdx: 4, build: 'tall_rangy', eyeIdx: 3 },
      { first: 'Monica', last: 'Gentile', num: 6, role: PlayerRole.LIBERO, h: 1.73, skinIdx: 2, hairIdx: 2, styleIdx: 9, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Beatrice', last: 'Galli', num: 4, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.77, skinIdx: 1, hairIdx: 4, styleIdx: 7, faceIdx: 5, build: 'lean_agile', eyeIdx: 2 },
    ], 'Italy', 'FEMALE'),
  },
  {
    id: 'istanbul_sultans',
    name: 'Istanbul Sultans',
    shortCode: 'IST',
    city: 'Istanbul',
    country: 'Turkiye',
    prestige: 95,
    division: 'FEMALE',
    homeKit: {
      primary: '#F59E0B',
      secondary: '#111827',
      shorts: '#111827',
      liberoPrimary: '#E11D48',
      shoes: '#FACC15',
    },
    awayKit: {
      primary: '#111827',
      secondary: '#F59E0B',
      shorts: '#1E293B',
      liberoPrimary: '#06B6D4',
      shoes: '#FFFFFF',
    },
    roster: makeRoster('ist', 5, [
      { first: 'Elif', last: 'Yilmaz', num: 3, role: PlayerRole.SETTER, h: 1.84, skinIdx: 2, hairIdx: 2, styleIdx: 7, faceIdx: 4, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Zeynep', last: 'Kaya', num: 99, role: PlayerRole.OPPOSITE, h: 1.96, skinIdx: 1, hairIdx: 4, styleIdx: 7, faceIdx: 0, build: 'tall_rangy', eyeIdx: 4 },
      { first: 'Eda', last: 'Demir', num: 14, role: PlayerRole.MIDDLE_BLOCKER, h: 1.90, skinIdx: 2, hairIdx: 5, styleIdx: 8, faceIdx: 1, build: 'balanced_pro', eyeIdx: 2 },
      { first: 'Hande', last: 'Aydin', num: 7, role: PlayerRole.OUTSIDE_HITTER, h: 1.89, skinIdx: 1, hairIdx: 2, styleIdx: 4, faceIdx: 4, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Derya', last: 'Celik', num: 12, role: PlayerRole.OUTSIDE_HITTER, h: 1.86, skinIdx: 3, hairIdx: 0, styleIdx: 9, faceIdx: 5, build: 'lean_agile', eyeIdx: 1 },
      { first: 'Asli', last: 'Sahin', num: 18, role: PlayerRole.MIDDLE_BLOCKER, h: 1.94, skinIdx: 2, hairIdx: 1, styleIdx: 7, faceIdx: 3, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Simge', last: 'Ozkan', num: 2, role: PlayerRole.LIBERO, h: 1.75, skinIdx: 1, hairIdx: 3, styleIdx: 7, faceIdx: 4, build: 'lean_agile', eyeIdx: 1 },
      { first: 'Melis', last: 'Arslan', num: 5, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.78, skinIdx: 2, hairIdx: 2, styleIdx: 8, faceIdx: 5, build: 'lean_agile', eyeIdx: 0 },
    ], 'Turkiye', 'FEMALE'),
  },
  {
    id: 'minas_ouro',
    name: 'Minas Ouro',
    shortCode: 'MIN',
    city: 'Belo Horizonte',
    country: 'Brazil',
    prestige: 94,
    division: 'FEMALE',
    homeKit: {
      primary: '#FACC15',
      secondary: '#1E3A8A',
      shorts: '#1E3A8A',
      liberoPrimary: '#16A34A',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#1E3A8A',
      secondary: '#FACC15',
      shorts: '#0F172A',
      liberoPrimary: '#FACC15',
      shoes: '#FACC15',
    },
    roster: makeRoster('min', 4, [
      { first: 'Roberta', last: 'Nunes', num: 9, role: PlayerRole.SETTER, h: 1.85, skinIdx: 3, hairIdx: 2, styleIdx: 8, faceIdx: 4, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Gabriela', last: 'Soares', num: 10, role: PlayerRole.OUTSIDE_HITTER, h: 1.84, skinIdx: 3, hairIdx: 1, styleIdx: 7, faceIdx: 0, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Thaisa', last: 'Rocha', num: 6, role: PlayerRole.MIDDLE_BLOCKER, h: 1.96, skinIdx: 2, hairIdx: 6, styleIdx: 7, faceIdx: 2, build: 'broad_muscular', eyeIdx: 4 },
      { first: 'Ana', last: 'Moreira', num: 16, role: PlayerRole.OPPOSITE, h: 1.92, skinIdx: 6, hairIdx: 0, styleIdx: 3, faceIdx: 5, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Julia', last: 'Batista', num: 17, role: PlayerRole.OUTSIDE_HITTER, h: 1.90, skinIdx: 2, hairIdx: 3, styleIdx: 8, faceIdx: 4, build: 'tall_rangy', eyeIdx: 1 },
      { first: 'Carol', last: 'Farias', num: 15, role: PlayerRole.MIDDLE_BLOCKER, h: 1.89, skinIdx: 5, hairIdx: 0, styleIdx: 9, faceIdx: 2, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Nyeme', last: 'Vieira', num: 1, role: PlayerRole.LIBERO, h: 1.75, skinIdx: 6, hairIdx: 0, styleIdx: 8, faceIdx: 5, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Camila', last: 'Pinto', num: 14, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.78, skinIdx: 4, hairIdx: 2, styleIdx: 7, faceIdx: 3, build: 'lean_agile', eyeIdx: 1 },
    ], 'Brazil', 'FEMALE'),
  },
  {
    id: 'osaka_marvels',
    name: 'Osaka Marvels',
    shortCode: 'OSA',
    city: 'Osaka',
    country: 'Japan',
    prestige: 94,
    division: 'FEMALE',
    homeKit: {
      primary: '#EC4899',
      secondary: '#FFFFFF',
      shorts: '#1E1B4B',
      liberoPrimary: '#38BDF8',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#DB2777',
      shorts: '#312E81',
      liberoPrimary: '#FACC15',
      shoes: '#EC4899',
    },
    roster: makeRoster('osa', 4, [
      { first: 'Nanami', last: 'Fujita', num: 6, role: PlayerRole.SETTER, h: 1.77, skinIdx: 1, hairIdx: 0, styleIdx: 4, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Hina', last: 'Kuroda', num: 4, role: PlayerRole.OUTSIDE_HITTER, h: 1.79, skinIdx: 0, hairIdx: 1, styleIdx: 4, faceIdx: 5, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Aoi', last: 'Mizuno', num: 3, role: PlayerRole.OUTSIDE_HITTER, h: 1.82, skinIdx: 1, hairIdx: 0, styleIdx: 7, faceIdx: 3, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Rina', last: 'Sugawara', num: 11, role: PlayerRole.OPPOSITE, h: 1.84, skinIdx: 1, hairIdx: 2, styleIdx: 9, faceIdx: 4, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Yuzuki', last: 'Morita', num: 15, role: PlayerRole.MIDDLE_BLOCKER, h: 1.86, skinIdx: 3, hairIdx: 0, styleIdx: 7, faceIdx: 0, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Koharu', last: 'Okada', num: 8, role: PlayerRole.MIDDLE_BLOCKER, h: 1.85, skinIdx: 0, hairIdx: 0, styleIdx: 7, faceIdx: 3, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Saki', last: 'Hasegawa', num: 12, role: PlayerRole.LIBERO, h: 1.69, skinIdx: 1, hairIdx: 0, styleIdx: 4, faceIdx: 5, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Mio', last: 'Shimizu', num: 2, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.72, skinIdx: 1, hairIdx: 1, styleIdx: 9, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
    ], 'Japan', 'FEMALE'),
  },
  {
    id: 'austin_valkyries',
    name: 'Austin Valkyries',
    shortCode: 'AUS',
    city: 'Austin',
    country: 'USA',
    prestige: 93,
    division: 'FEMALE',
    homeKit: {
      primary: '#1E3A8A',
      secondary: '#EF4444',
      shorts: '#0F172A',
      liberoPrimary: '#F8FAFC',
      shoes: '#EF4444',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#1E3A8A',
      shorts: '#1E3A8A',
      liberoPrimary: '#EF4444',
      shoes: '#1E3A8A',
    },
    roster: makeRoster('aus', 4, [
      { first: 'Madison', last: 'Vance', num: 12, role: PlayerRole.SETTER, h: 1.88, skinIdx: 1, hairIdx: 6, styleIdx: 7, faceIdx: 4, build: 'balanced_pro', eyeIdx: 3 },
      { first: 'Brianna', last: 'Cole', num: 22, role: PlayerRole.OUTSIDE_HITTER, h: 1.87, skinIdx: 5, hairIdx: 0, styleIdx: 8, faceIdx: 5, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Sierra', last: 'Monroe', num: 11, role: PlayerRole.OPPOSITE, h: 1.91, skinIdx: 5, hairIdx: 1, styleIdx: 3, faceIdx: 0, build: 'tall_rangy', eyeIdx: 1 },
      { first: 'Amara', last: 'Nwosu', num: 24, role: PlayerRole.MIDDLE_BLOCKER, h: 1.89, skinIdx: 7, hairIdx: 0, styleIdx: 8, faceIdx: 2, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Hailey', last: 'Prescott', num: 23, role: PlayerRole.OUTSIDE_HITTER, h: 1.88, skinIdx: 0, hairIdx: 6, styleIdx: 7, faceIdx: 4, build: 'lean_agile', eyeIdx: 3 },
      { first: 'Kendall', last: 'Mercer', num: 16, role: PlayerRole.MIDDLE_BLOCKER, h: 1.99, skinIdx: 1, hairIdx: 5, styleIdx: 9, faceIdx: 3, build: 'tall_rangy', eyeIdx: 4 },
      { first: 'Chloe', last: 'Lin', num: 4, role: PlayerRole.LIBERO, h: 1.71, skinIdx: 2, hairIdx: 0, styleIdx: 7, faceIdx: 5, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Taylor', last: 'Callahan', num: 7, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.75, skinIdx: 1, hairIdx: 3, styleIdx: 8, faceIdx: 4, build: 'lean_agile', eyeIdx: 3 },
    ], 'USA', 'FEMALE'),
  },
  {
    id: 'lodz_royal',
    name: 'Łódź Royal',
    shortCode: 'LDZ',
    city: 'Łódź',
    country: 'Poland',
    prestige: 92,
    division: 'FEMALE',
    homeKit: {
      primary: '#DC2626',
      secondary: '#FFFFFF',
      shorts: '#7F1D1D',
      liberoPrimary: '#0284C7',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#DC2626',
      shorts: '#991B1B',
      liberoPrimary: '#0F172A',
      shoes: '#DC2626',
    },
    roster: makeRoster('ldz', 4, [
      { first: 'Karolina', last: 'Nowicka', num: 14, role: PlayerRole.SETTER, h: 1.81, skinIdx: 0, hairIdx: 6, styleIdx: 7, faceIdx: 4, build: 'balanced_pro', eyeIdx: 3 },
      { first: 'Wiktoria', last: 'Kaminska', num: 9, role: PlayerRole.OPPOSITE, h: 1.99, skinIdx: 0, hairIdx: 5, styleIdx: 8, faceIdx: 3, build: 'tall_rangy', eyeIdx: 3 },
      { first: 'Zuzanna', last: 'Dabrowska', num: 5, role: PlayerRole.MIDDLE_BLOCKER, h: 1.98, skinIdx: 1, hairIdx: 3, styleIdx: 9, faceIdx: 1, build: 'tall_rangy', eyeIdx: 4 },
      { first: 'Maja', last: 'Zielinska', num: 7, role: PlayerRole.OUTSIDE_HITTER, h: 1.89, skinIdx: 1, hairIdx: 2, styleIdx: 7, faceIdx: 4, build: 'balanced_pro', eyeIdx: 5 },
      { first: 'Oliwia', last: 'Szymanska', num: 11, role: PlayerRole.OUTSIDE_HITTER, h: 1.85, skinIdx: 0, hairIdx: 4, styleIdx: 4, faceIdx: 5, build: 'lean_agile', eyeIdx: 3 },
      { first: 'Pola', last: 'Jankowska', num: 15, role: PlayerRole.MIDDLE_BLOCKER, h: 1.91, skinIdx: 1, hairIdx: 3, styleIdx: 7, faceIdx: 0, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Lena', last: 'Kaczmarek', num: 1, role: PlayerRole.LIBERO, h: 1.72, skinIdx: 0, hairIdx: 2, styleIdx: 7, faceIdx: 5, build: 'lean_agile', eyeIdx: 4 },
      { first: 'Iga', last: 'Mazur', num: 12, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.74, skinIdx: 1, hairIdx: 5, styleIdx: 9, faceIdx: 4, build: 'lean_agile', eyeIdx: 3 },
    ], 'Poland', 'FEMALE'),
  },
  {
    id: 'cannes_azur',
    name: 'Cannes Azur',
    shortCode: 'CAN',
    city: 'Cannes',
    country: 'France',
    prestige: 90,
    division: 'FEMALE',
    homeKit: {
      primary: '#0284C7',
      secondary: '#FDE047',
      shorts: '#0C4A6E',
      liberoPrimary: '#F43F5E',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#0284C7',
      shorts: '#0369A1',
      liberoPrimary: '#F59E0B',
      shoes: '#0284C7',
    },
    roster: makeRoster('can', 3, [
      { first: 'Camille', last: 'Delacroix', num: 8, role: PlayerRole.SETTER, h: 1.80, skinIdx: 1, hairIdx: 3, styleIdx: 7, faceIdx: 4, build: 'lean_agile', eyeIdx: 1 },
      { first: 'Manon', last: 'Lefevre', num: 11, role: PlayerRole.OPPOSITE, h: 1.89, skinIdx: 1, hairIdx: 5, styleIdx: 8, faceIdx: 0, build: 'balanced_pro', eyeIdx: 3 },
      { first: 'Lea', last: 'Fontaine', num: 1, role: PlayerRole.OUTSIDE_HITTER, h: 1.84, skinIdx: 2, hairIdx: 2, styleIdx: 7, faceIdx: 4, build: 'balanced_pro', eyeIdx: 1 },
      { first: 'Aminata', last: 'Toure', num: 15, role: PlayerRole.MIDDLE_BLOCKER, h: 1.94, skinIdx: 6, hairIdx: 0, styleIdx: 3, faceIdx: 5, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Fatou', last: 'Keita', num: 9, role: PlayerRole.OUTSIDE_HITTER, h: 1.87, skinIdx: 7, hairIdx: 0, styleIdx: 8, faceIdx: 2, build: 'broad_muscular', eyeIdx: 0 },
      { first: 'Elodie', last: 'Rousseau', num: 14, role: PlayerRole.MIDDLE_BLOCKER, h: 1.96, skinIdx: 1, hairIdx: 6, styleIdx: 9, faceIdx: 3, build: 'tall_rangy', eyeIdx: 3 },
      { first: 'Ines', last: 'Bouchard', num: 3, role: PlayerRole.LIBERO, h: 1.72, skinIdx: 4, hairIdx: 1, styleIdx: 7, faceIdx: 5, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Clara', last: 'Perrin', num: 5, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.75, skinIdx: 1, hairIdx: 3, styleIdx: 4, faceIdx: 4, build: 'lean_agile', eyeIdx: 2 },
    ], 'France', 'FEMALE'),
  },
  {
    id: 'seoul_queens',
    name: 'Seoul Queens',
    shortCode: 'SEQ',
    city: 'Seoul',
    country: 'South Korea',
    prestige: 90,
    division: 'FEMALE',
    homeKit: {
      primary: '#7C3AED',
      secondary: '#FDE047',
      shorts: '#1E1B4B',
      liberoPrimary: '#10B981',
      shoes: '#FFFFFF',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#7C3AED',
      shorts: '#2E1065',
      liberoPrimary: '#EC4899',
      shoes: '#7C3AED',
    },
    roster: makeRoster('seq', 3, [
      { first: 'Seo-yun', last: 'Jang', num: 3, role: PlayerRole.SETTER, h: 1.79, skinIdx: 1, hairIdx: 0, styleIdx: 7, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Ha-eun', last: 'Song', num: 10, role: PlayerRole.OUTSIDE_HITTER, h: 1.92, skinIdx: 1, hairIdx: 0, styleIdx: 9, faceIdx: 0, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Ji-a', last: 'Ryu', num: 9, role: PlayerRole.OPPOSITE, h: 1.87, skinIdx: 1, hairIdx: 1, styleIdx: 7, faceIdx: 3, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Min-seo', last: 'Hong', num: 14, role: PlayerRole.MIDDLE_BLOCKER, h: 1.86, skinIdx: 0, hairIdx: 0, styleIdx: 4, faceIdx: 5, build: 'balanced_pro', eyeIdx: 0 },
      { first: 'Eun-chae', last: 'Ko', num: 11, role: PlayerRole.OUTSIDE_HITTER, h: 1.80, skinIdx: 1, hairIdx: 2, styleIdx: 7, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Yu-na', last: 'Nam', num: 15, role: PlayerRole.MIDDLE_BLOCKER, h: 1.86, skinIdx: 1, hairIdx: 0, styleIdx: 8, faceIdx: 3, build: 'tall_rangy', eyeIdx: 0 },
      { first: 'Chae-won', last: 'Seo', num: 8, role: PlayerRole.LIBERO, h: 1.71, skinIdx: 0, hairIdx: 0, styleIdx: 4, faceIdx: 5, build: 'lean_agile', eyeIdx: 0 },
      { first: 'Su-bin', last: 'Yoo', num: 6, role: PlayerRole.DEFENSIVE_SPECIALIST, h: 1.76, skinIdx: 1, hairIdx: 1, styleIdx: 7, faceIdx: 4, build: 'lean_agile', eyeIdx: 0 },
    ], 'South Korea', 'FEMALE'),
  },
];

export const ALL_CLUB_TEAMS: TeamSpec[] = [...DEFAULT_TEAMS, ...FEMALE_CLUB_TEAMS];

export function isFemaleTeam(team: TeamSpec | undefined | null): boolean {
  if (!team) return false;
  if (team.division === 'FEMALE') return true;
  if (team.division === 'MALE') return false;
  return team.roster.some((p) => p.gender === 'FEMALE');
}

export const ARENAS: ArenaSpec[] = [
  {
    id: ArenaId.OLYMPIC_GRAND,
    name: 'OTC Grand Championship Arena',
    location: 'International Championship Bowl',
    capacityLabel: '16,500 Spectators',
    description:
      'Signature championship arena featuring terracotta-orange Taraflex court, electric-blue free zone, and overhead LED ribbon boards.',
    courtInnerHex: '#E57A3B',
    courtOuterHex: '#0F5C9E',
    ambientSkyHex: '#0F2447',
    wallHex: '#081226',
    spectatorDensity: 1.0,
  },
  {
    id: ArenaId.METRO_DOME,
    name: 'Palazzo Pro Dome',
    location: 'SuperLega Championship Venue',
    capacityLabel: '9,400 Spectators',
    description:
      'High-contrast European club bowl with amber-and-cobalt Taraflex flooring and dramatic stadium spotlights.',
    courtInnerHex: '#D97706',
    courtOuterHex: '#0B4F6C',
    ambientSkyHex: '#172554',
    wallHex: '#0B1324',
    spectatorDensity: 0.85,
  },
  {
    id: ArenaId.BEACH_PRO,
    name: 'Golden Coast Beach Stadium',
    location: 'Oceanfront Pro Tour Venue',
    capacityLabel: '6,800 Beachside',
    description:
      'Sunlit golden-sand outdoor stadium with crisp blue boundary ribbons, coastal palm groves, ocean waves, and seaside grandstands.',
    courtInnerHex: '#E5BF82',
    courtOuterHex: '#D7AD6E',
    ambientSkyHex: '#7DD3FC',
    wallHex: '#38BDF8',
    spectatorDensity: 0.78,
  },
  {
    id: ArenaId.COMMUNITY_HALL,
    name: 'Coastal Athletic Hall',
    location: 'Regional Championship Complex',
    capacityLabel: '2,400 Spectators',
    description:
      'Polished maple hardwood hall with timber bleachers, acoustic roof trusses, and warm daylight clerestory windows.',
    courtInnerHex: '#C8925A',
    courtOuterHex: '#1E3A5F',
    ambientSkyHex: '#1E293B',
    wallHex: '#0F172A',
    spectatorDensity: 0.4,
  },
  {
    id: ArenaId.TRAINING_LAB,
    name: 'OTC Performance Lab',
    location: 'National Biomechanics Center',
    capacityLabel: 'Pro Training Facility',
    description:
      'High-visibility performance court with precision target markings and studio broadcast lighting.',
    courtInnerHex: '#DD7638',
    courtOuterHex: '#0D3B6E',
    ambientSkyHex: '#0F1E3A',
    wallHex: '#091326',
    spectatorDensity: 0.0,
  },
];

export interface RecruitableProspect {
  id: string;
  costVP: number;
  scoutingTag: string;
  playingStyleLabel: string;
  athlete: AthleteSpec;
}

export const RECRUITABLE_FREE_AGENTS: RecruitableProspect[] = [
  {
    id: 'scout_ryu_hayashi',
    costVP: 350,
    scoutingTag: 'Minus-Tempo Maestro',
    playingStyleLabel: 'Lightning 1st-Tempo Setter',
    athlete: {
      id: 'fa_ryu_hayashi',
      firstName: 'Ryu',
      lastName: 'Hayashi',
      jerseyNumber: 3,
      role: PlayerRole.SETTER,
      heightMeters: 1.88,
      buildScale: 0.98,
      facePreset: 'sharp_angular',
      bodyBuild: 'lean_agile',
      eyeHex: '#29201B',
      skinHex: '#F3C9A8',
      hairHex: '#141418',
      hairStyle: 'swept_quiff',
      facialHair: 'none',
      personality: 'calm_setter',
      kneePads: true,
      sockLength: 'mid_crew',
      armSleeve: 'right',
      specialAbility: 'quick_attack',
      attributes: buildAttributes(PlayerRole.SETTER, 4, 19),
    },
  },
  {
    id: 'scout_dante_silva',
    costVP: 480,
    scoutingTag: 'Skyline Cannon',
    playingStyleLabel: 'High-Altitude Wing Spiker',
    athlete: {
      id: 'fa_dante_silva',
      firstName: 'Dante',
      lastName: 'Ribeiro',
      jerseyNumber: 16,
      role: PlayerRole.OUTSIDE_HITTER,
      heightMeters: 2.01,
      buildScale: 1.04,
      facePreset: 'chiseled_athletic',
      bodyBuild: 'balanced_pro',
      eyeHex: '#4E3622',
      skinHex: '#B67B57',
      hairHex: '#27272A',
      hairStyle: 'curly_taper',
      facialHair: 'light_stubble',
      personality: 'energetic_attacker',
      kneePads: true,
      sockLength: 'high_compression',
      armSleeve: 'both',
      specialAbility: 'power_spike',
      attributes: buildAttributes(PlayerRole.OUTSIDE_HITTER, 5, 23),
    },
  },
  {
    id: 'scout_viktor_kral',
    costVP: 520,
    scoutingTag: '2.09m Net Titan',
    playingStyleLabel: 'Read-Block Specialist',
    athlete: {
      id: 'fa_viktor_kral',
      firstName: 'Tomas',
      lastName: 'Kral',
      jerseyNumber: 19,
      role: PlayerRole.MIDDLE_BLOCKER,
      heightMeters: 2.09,
      buildScale: 1.07,
      facePreset: 'broad_power',
      bodyBuild: 'tall_rangy',
      eyeHex: '#254E70',
      skinHex: '#F6D5BC',
      hairHex: '#4A3121',
      hairStyle: 'bun',
      facialHair: 'short_boxed_beard',
      personality: 'disciplined_pro',
      kneePads: true,
      sockLength: 'mid_crew',
      armSleeve: 'none',
      specialAbility: 'ultimate_block',
      attributes: buildAttributes(PlayerRole.MIDDLE_BLOCKER, 5, 31),
    },
  },
  {
    id: 'scout_noah_keller',
    costVP: 500,
    scoutingTag: 'Left-Handed Hammer',
    playingStyleLabel: 'Back-Row Pipe & Jump-Serve Ace',
    athlete: {
      id: 'fa_noah_keller',
      firstName: 'Noah',
      lastName: 'Keller',
      jerseyNumber: 21,
      role: PlayerRole.OPPOSITE,
      heightMeters: 2.04,
      buildScale: 1.08,
      facePreset: 'chiseled_athletic',
      bodyBuild: 'broad_muscular',
      eyeHex: '#2E5A44',
      skinHex: '#E2AC85',
      hairHex: '#8C6239',
      hairStyle: 'textured_crop',
      facialHair: 'goatee',
      personality: 'passionate_competitor',
      kneePads: false,
      sockLength: 'mid_crew',
      armSleeve: 'left',
      specialAbility: 'precision_serve',
      attributes: buildAttributes(PlayerRole.OPPOSITE, 5, 41),
    },
  },
  {
    id: 'scout_kenzo_aoki',
    costVP: 400,
    scoutingTag: 'Guardian of the Backcourt',
    playingStyleLabel: 'Split-Step Floor General',
    athlete: {
      id: 'fa_kenzo_aoki',
      firstName: 'Kenzo',
      lastName: 'Aoki',
      jerseyNumber: 22,
      role: PlayerRole.LIBERO,
      heightMeters: 1.76,
      buildScale: 0.94,
      facePreset: 'youthful_striker',
      bodyBuild: 'lean_agile',
      eyeHex: '#29201B',
      skinHex: '#F3C9A8',
      hairHex: '#141418',
      hairStyle: 'headband',
      facialHair: 'none',
      personality: 'defensive_specialist',
      kneePads: true,
      sockLength: 'high_compression',
      armSleeve: 'both',
      specialAbility: 'defensive_instinct',
      attributes: buildAttributes(PlayerRole.LIBERO, 5, 53),
    },
  },
  {
    id: 'scout_mateo_vega',
    costVP: 320,
    scoutingTag: 'Clutch Pinch Server & DS',
    playingStyleLabel: 'Back-Row Serve & Receive Specialist',
    athlete: {
      id: 'fa_mateo_vega',
      firstName: 'Mateo',
      lastName: 'Vega',
      jerseyNumber: 24,
      role: PlayerRole.DEFENSIVE_SPECIALIST,
      heightMeters: 1.83,
      buildScale: 0.96,
      facePreset: 'lean_defined',
      bodyBuild: 'lean_agile',
      eyeHex: '#4E3622',
      skinHex: '#CFA17D',
      hairHex: '#2E1E14',
      hairStyle: 'short_fade',
      facialHair: 'light_stubble',
      personality: 'confident_captain',
      kneePads: true,
      sockLength: 'mid_crew',
      armSleeve: 'none',
      specialAbility: 'perfect_receive',
      attributes: buildAttributes(PlayerRole.DEFENSIVE_SPECIALIST, 4, 67),
    },
  },
  {
    id: 'scout_valentina_rossi',
    costVP: 490,
    scoutingTag: 'Sky-High Opposite Star',
    playingStyleLabel: '3.22m Reach Terminal Attacker',
    athlete: {
      id: 'fa_valentina_rossi',
      firstName: 'Valentina',
      lastName: 'Rossi',
      jerseyNumber: 25,
      role: PlayerRole.OPPOSITE,
      gender: 'FEMALE',
      nationality: 'Italy',
      playingStyle: 'Heavy-Spin Right-Side Cannon',
      heightMeters: 1.95,
      buildScale: 1.02,
      facePreset: 'classic_oval',
      bodyBuild: 'tall_rangy',
      eyeHex: '#2E5A44',
      skinHex: '#E2AC85',
      hairHex: '#2E1E14',
      hairStyle: 'ponytail',
      facialHair: 'none',
      personality: 'energetic_attacker',
      kneePads: true,
      sockLength: 'mid_crew',
      armSleeve: 'right',
      specialAbility: 'power_spike',
      attributes: buildAttributes(PlayerRole.OPPOSITE, 5, 71),
    },
  },
  {
    id: 'scout_haruka_tanaka',
    costVP: 410,
    scoutingTag: 'Velvet-Hands Setter',
    playingStyleLabel: 'Fast-Combo & Back-Set Architect',
    athlete: {
      id: 'fa_haruka_tanaka',
      firstName: 'Haruka',
      lastName: 'Tanaka',
      jerseyNumber: 5,
      role: PlayerRole.SETTER,
      gender: 'FEMALE',
      nationality: 'Japan',
      playingStyle: 'Quick-Tempo Floor General',
      heightMeters: 1.79,
      buildScale: 0.94,
      facePreset: 'youthful_striker',
      bodyBuild: 'lean_agile',
      eyeHex: '#29201B',
      skinHex: '#F3C9A8',
      hairHex: '#141418',
      hairStyle: 'athletic_waves',
      facialHair: 'none',
      personality: 'calm_setter',
      kneePads: true,
      sockLength: 'mid_crew',
      armSleeve: 'both',
      specialAbility: 'quick_attack',
      attributes: buildAttributes(PlayerRole.SETTER, 5, 79),
    },
  },
  {
    id: 'scout_camila_santos',
    costVP: 460,
    scoutingTag: 'All-Court Six-Rotation Ace',
    playingStyleLabel: 'Pass-to-Attack Wing Leader',
    athlete: {
      id: 'fa_camila_santos',
      firstName: 'Camila',
      lastName: 'Santos',
      jerseyNumber: 12,
      role: PlayerRole.OUTSIDE_HITTER,
      gender: 'FEMALE',
      nationality: 'Brazil',
      playingStyle: 'All-Court Six-Rotation Wing',
      heightMeters: 1.86,
      buildScale: 0.99,
      facePreset: 'classic_oval',
      bodyBuild: 'balanced_pro',
      eyeHex: '#4E3622',
      skinHex: '#B67B57',
      hairHex: '#141418',
      hairStyle: 'long_braid',
      facialHair: 'none',
      personality: 'confident_captain',
      kneePads: true,
      sockLength: 'high_compression',
      armSleeve: 'left',
      specialAbility: 'perfect_receive',
      attributes: buildAttributes(PlayerRole.OUTSIDE_HITTER, 5, 83),
    },
  },
  {
    id: 'scout_maya_washington',
    costVP: 510,
    scoutingTag: 'Slide-Attack Net Force',
    playingStyleLabel: 'Read-Block & Slide Middle',
    athlete: {
      id: 'fa_maya_washington',
      firstName: 'Maya',
      lastName: 'Washington',
      jerseyNumber: 19,
      role: PlayerRole.MIDDLE_BLOCKER,
      gender: 'FEMALE',
      nationality: 'USA',
      playingStyle: 'Read-Block Net Anchor',
      heightMeters: 1.94,
      buildScale: 1.03,
      facePreset: 'chiseled_athletic',
      bodyBuild: 'broad_muscular',
      eyeHex: '#29201B',
      skinHex: '#683E28',
      hairHex: '#141418',
      hairStyle: 'bun',
      facialHair: 'none',
      personality: 'disciplined_pro',
      kneePads: true,
      sockLength: 'mid_crew',
      armSleeve: 'none',
      specialAbility: 'ultimate_block',
      attributes: buildAttributes(PlayerRole.MIDDLE_BLOCKER, 5, 89),
    },
  },
];


