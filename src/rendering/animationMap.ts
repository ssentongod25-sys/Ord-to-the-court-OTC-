import * as THREE from 'three';
import { AthleteSpec, PlayerAttributes, PlayerRole, PoseState, RallyPhase } from '../engine/Types';

export type VolleyAction =
  | 'idle'
  | 'ready'
  | 'approach'
  | 'jump'
  | 'spike'
  | 'block'
  | 'set'
  | 'dig'
  | 'dive'
  | 'serve'
  | 'receive'
  | 'celebrate'
  | 'disappointed';

export const ALL_VOLLEY_ACTIONS: readonly VolleyAction[] = [
  'idle',
  'ready',
  'approach',
  'jump',
  'spike',
  'block',
  'set',
  'dig',
  'dive',
  'serve',
  'receive',
  'celebrate',
  'disappointed',
] as const;

export interface AnimationMapEntry {
  clipNames: string[];
  speed: number;
  blendTime: number;
  loop: boolean;
  priority: number;
}

export const ANIMATION_MAP: Record<VolleyAction, AnimationMapEntry> = {
  idle: {
    clipNames: ['idle', 'stand', 'breathe', 'rest'],
    speed: 1.0,
    blendTime: 0.2,
    loop: true,
    priority: 0,
  },
  ready: {
    clipNames: ['ready', 'athletic_ready', 'shuffle', 'split_step', 'serve_ready', 'stance'],
    speed: 1.0,
    blendTime: 0.15,
    loop: true,
    priority: 1,
  },
  approach: {
    clipNames: ['approach', 'run', 'sprint', 'walk', 'gather', 'locomotion'],
    speed: 1.04,
    blendTime: 0.14,
    loop: true,
    priority: 2,
  },
  jump: {
    clipNames: ['jump', 'jump_prep', 'jump_charge', 'takeoff', 'leap'],
    speed: 1.04,
    blendTime: 0.12,
    loop: false,
    priority: 4,
  },
  receive: {
    clipNames: ['receive', 'serve_receive', 'pass', 'bump', 'forearm_pass'],
    speed: 1.0,
    blendTime: 0.12,
    loop: false,
    priority: 5,
  },
  dig: {
    clipNames: ['dig', 'dig_platform', 'defend', 'bump_pass'],
    speed: 1.04,
    blendTime: 0.1,
    loop: false,
    priority: 6,
  },
  set: {
    clipNames: ['set', 'overhead_set', 'toss_set', 'volley'],
    speed: 1.02,
    blendTime: 0.1,
    loop: false,
    priority: 6,
  },
  block: {
    clipNames: ['block', 'block_reach', 'net_block', 'stuff'],
    speed: 1.04,
    blendTime: 0.1,
    loop: false,
    priority: 7,
  },
  serve: {
    clipNames: ['serve', 'serve_toss', 'jump_serve', 'float_serve', 'topspin_serve'],
    speed: 1.02,
    blendTime: 0.12,
    loop: false,
    priority: 7,
  },
  dive: {
    clipNames: ['dive', 'dig_dive', 'pancake', 'layout', 'roll_recovery', 'dig', 'defend', 'bump'],
    speed: 1.06,
    blendTime: 0.12,
    loop: false,
    priority: 8,
  },
  spike: {
    clipNames: ['spike', 'attack', 'hit', 'smash', 'spike_swing'],
    speed: 1.06,
    blendTime: 0.09,
    loop: false,
    priority: 8,
  },
  celebrate: {
    clipNames: ['celebrate', 'victory', 'cheer', 'fist_pump', 'point_won'],
    speed: 1.0,
    blendTime: 0.16,
    loop: false,
    priority: 9,
  },
  disappointed: {
    clipNames: ['disappointed', 'mistake', 'mistake_react', 'frustrated', 'point_lost', 'regroup'],
    speed: 0.96,
    blendTime: 0.16,
    loop: false,
    priority: 9,
  },
};

function findMatchingClipByNames(
  gltfClips: THREE.AnimationClip[],
  candidates: string[]
): THREE.AnimationClip | null {
  if (!gltfClips || gltfClips.length === 0) return null;

  // 1. Exact case-insensitive match
  for (const name of candidates) {
    const needle = name.toLowerCase();
    const exact = gltfClips.find((c) => c.name.trim().toLowerCase() === needle);
    if (exact) return exact;
  }

  // 2. Partial case-insensitive match
  for (const name of candidates) {
    const needle = name.toLowerCase();
    const partial = gltfClips.find((c) => c.name.toLowerCase().includes(needle));
    if (partial) return partial;
  }

  return null;
}

/**
 * Checks whether `gltfClips` contains a direct match for `action` without falling back to `idle`.
 */
export function hasDirectClipMatch(
  gltfClips: THREE.AnimationClip[],
  action: VolleyAction
): boolean {
  const entry = ANIMATION_MAP[action];
  if (!entry) return false;
  return findMatchingClipByNames(gltfClips, entry.clipNames) !== null;
}

/**
 * Finds the best matching AnimationClip for `action` (case-insensitive exact then partial),
 * falling back to `'idle'` if not found, or `null` if no clips match at all.
 */
export function resolveClip(
  gltfClips: THREE.AnimationClip[],
  action: VolleyAction
): THREE.AnimationClip | null {
  const entry = ANIMATION_MAP[action];
  if (entry) {
    const direct = findMatchingClipByNames(gltfClips, entry.clipNames);
    if (direct) return direct;
  }

  if (action !== 'idle') {
    const idleFallback = findMatchingClipByNames(gltfClips, ANIMATION_MAP.idle.clipNames);
    if (idleFallback) return idleFallback;
  }

  return gltfClips.length > 0 ? gltfClips[0] : null;
}

/**
 * Maps match-engine event strings (`spike`, `set`, `dig`, `dive`, `serve`, `block`,
 * `receive`, `point_won`, `point_lost`, etc.) to canonical `VolleyAction` states.
 * Unknown events safely map to `'idle'`.
 */
export function mapMatchEventToAction(event: string): VolleyAction {
  if (!event) return 'idle';
  const normalized = event.trim().toLowerCase();

  switch (normalized) {
    case 'spike':
    case 'attack':
    case 'hit':
    case 'kill':
    case 'smash':
    case 'spike_swing':
      return 'spike';

    case 'set':
    case 'overhead_set':
    case 'assist':
      return 'set';

    case 'dig':
    case 'dig_platform':
    case 'bump_pass':
      return 'dig';

    case 'dive':
    case 'dig_dive':
    case 'pancake':
    case 'roll_recovery':
      return 'dive';

    case 'serve':
    case 'serve_hit':
    case 'serve_toss':
    case 'ace':
      return 'serve';

    case 'block':
    case 'block_reach':
    case 'stuff_block':
      return 'block';

    case 'receive':
    case 'pass':
    case 'serve_receive':
      return 'receive';

    case 'approach':
    case 'run':
    case 'sprint':
    case 'walk':
      return 'approach';

    case 'jump':
    case 'jump_prep':
    case 'jump_charge':
      return 'jump';

    case 'ready':
    case 'shuffle':
    case 'serve_ready':
    case 'communicate':
      return 'ready';

    case 'point_won':
    case 'celebrate':
    case 'win':
    case 'victory':
      return 'celebrate';

    case 'point_lost':
    case 'disappointed':
    case 'mistake':
    case 'error':
    case 'mistake_react':
      return 'disappointed';

    case 'idle':
    default:
      return 'idle';
  }
}

/**
 * Bridges continuous `PoseState` + `RallyPhase` + horizontal speed into a `VolleyAction`.
 */
export function mapPoseStateToAction(
  pose: PoseState,
  rallyPhase?: RallyPhase,
  horizSpeed: number = 0
): VolleyAction {
  switch (pose) {
    case PoseState.SPIKE_SWING:
      return 'spike';
    case PoseState.JUMP_PREP:
    case PoseState.JUMP_CHARGE:
      return 'jump';
    case PoseState.BLOCK_REACH:
      return 'block';
    case PoseState.OVERHEAD_SET:
      return 'set';
    case PoseState.BUMP_PASS:
      return rallyPhase === RallyPhase.SERVE_TOSS ? 'receive' : 'dig';
    case PoseState.DIVE:
    case PoseState.ROLL_RECOVERY:
      return 'dive';
    case PoseState.SERVE_TOSS:
      return 'serve';
    case PoseState.SERVE_READY:
    case PoseState.SHUFFLE:
    case PoseState.COMMUNICATE:
    case PoseState.LAND_RECOVERY:
      return 'ready';
    case PoseState.RUN:
    case PoseState.SPRINT:
    case PoseState.WALK:
      return horizSpeed > 0.35 ? 'approach' : 'ready';
    case PoseState.CELEBRATE:
      return 'celebrate';
    case PoseState.MISTAKE_REACT:
      return 'disappointed';
    case PoseState.IDLE:
    default:
      if (horizSpeed > 1.35) return 'approach';
      if (rallyPhase === RallyPhase.IN_PLAY || rallyPhase === RallyPhase.SERVE_TOSS) {
        return 'ready';
      }
      return 'idle';
  }
}

export interface PlayerSpeedProfileInput {
  role?: PlayerRole;
  attributes?: Partial<PlayerAttributes>;
  spec?: Partial<AthleteSpec>;
}

/**
 * Scales playback speed for `action` from player attributes & court role,
 * strictly clamped between `0.9x` and `1.2x`.
 */
export function getActionSpeed(
  action: VolleyAction,
  player?: PlayerSpeedProfileInput | Partial<AthleteSpec> | null
): number {
  const base = ANIMATION_MAP[action]?.speed ?? 1.0;
  if (!player) {
    return THREE.MathUtils.clamp(base, 0.9, 1.2);
  }

  const attrs: Partial<PlayerAttributes> | undefined =
    'spec' in player && player.spec?.attributes
      ? player.spec.attributes
      : (player as Partial<AthleteSpec>).attributes;
  const role: PlayerRole | undefined =
    'spec' in player && player.spec?.role
      ? player.spec.role
      : (player as Partial<AthleteSpec>).role;

  let statRating = 78;
  if (attrs) {
    switch (action) {
      case 'spike':
        statRating = ((attrs.spikingPower ?? 78) * 0.65 + (attrs.jumpReach ?? 78) * 0.35);
        break;
      case 'jump':
        statRating = ((attrs.jumpReach ?? 78) * 0.6 + (attrs.movementSpeed ?? 78) * 0.4);
        break;
      case 'serve':
        statRating = ((attrs.servingPower ?? 78) * 0.7 + (attrs.servingAccuracy ?? 78) * 0.3);
        break;
      case 'block':
        statRating = ((attrs.blocking ?? 78) * 0.65 + (attrs.reactionTime ?? 78) * 0.35);
        break;
      case 'set':
        statRating = ((attrs.setting ?? 78) * 0.7 + (attrs.tacticalAwareness ?? 78) * 0.3);
        break;
      case 'dig':
      case 'dive':
      case 'receive':
        statRating = ((attrs.digging ?? 78) * 0.55 + (attrs.reactionTime ?? 78) * 0.45);
        break;
      case 'approach':
      case 'ready':
        statRating = ((attrs.movementSpeed ?? 78) * 0.65 + (attrs.reactionTime ?? 78) * 0.35);
        break;
      default:
        statRating = 78;
        break;
    }
  }

  // Normalize rating [50..99] -> [-0.08..+0.12]
  const ratingDelta = ((statRating - 72) / 27) * 0.1;

  // Position-specific quickness nuance (Libero quicker low transitions, Setter faster hands)
  let roleBonus = 0;
  if (role === PlayerRole.LIBERO && (action === 'dig' || action === 'dive' || action === 'receive' || action === 'ready')) {
    roleBonus = 0.04;
  } else if (role === PlayerRole.SETTER && action === 'set') {
    roleBonus = 0.03;
  } else if (role === PlayerRole.MIDDLE_BLOCKER && action === 'block') {
    roleBonus = 0.025;
  }

  return THREE.MathUtils.clamp(base + ratingDelta + roleBonus, 0.9, 1.2);
}
