import * as THREE from 'three';
import {
  AthleteSpec,
  CourtActivityAction,
  FacialExpression,
  PlayerRole,
  PoseState,
  RallyPhase,
} from '../engine/Types';
import {
  ALL_VOLLEY_ACTIONS,
  ANIMATION_MAP,
  getActionSpeed,
  hasDirectClipMatch,
  mapMatchEventToAction,
  mapPoseStateToAction,
  resolveClip,
  type VolleyAction,
} from './animationMap';

export { ALL_VOLLEY_ACTIONS, type VolleyAction };

// Legacy Showcase / Studio clip identifier compatibility (all 13 VolleyActions + media_portrait)
export type VolleyballClipId = VolleyAction | 'media_portrait';

export interface VolleyballClipMetadata {
  id: VolleyballClipId;
  label: string;
  category: 'ATTACK' | 'PLAYMAKING' | 'DEFENSE' | 'SERVE' | 'LOCOMOTION' | 'REACTION';
  duration: number;
  loop: 'REPEAT' | 'ONCE';
  crossfadeSec: number;
  mappedStates: PoseState[];
  description: string;
}

export const VOLLEYBALL_CLIP_CATALOG: Record<VolleyballClipId, VolleyballClipMetadata> = {
  idle: {
    id: 'idle',
    label: 'Idle — Composed Stance',
    category: 'LOCOMOTION',
    duration: 2.4,
    loop: 'REPEAT',
    crossfadeSec: 0.2,
    mappedStates: [PoseState.IDLE],
    description: 'Relaxed between-rally athletic posture with subtle ribcage breathing and weight shift.',
  },
  ready: {
    id: 'ready',
    label: 'Ready — Split-Step Base',
    category: 'LOCOMOTION',
    duration: 1.2,
    loop: 'REPEAT',
    crossfadeSec: 0.15,
    mappedStates: [PoseState.SHUFFLE, PoseState.SERVE_READY],
    description: 'Loaded knees, active poised forearms, and balanced defensive court readiness.',
  },
  approach: {
    id: 'approach',
    label: 'Approach — 3-Step Gather',
    category: 'LOCOMOTION',
    duration: 0.68,
    loop: 'REPEAT',
    crossfadeSec: 0.14,
    mappedStates: [PoseState.RUN, PoseState.SPRINT, PoseState.WALK],
    description: 'Dynamic court stride and penultimate plant gather with coordinated arm swing.',
  },
  jump: {
    id: 'jump',
    label: 'Jump — Explosive Takeoff',
    category: 'ATTACK',
    duration: 0.66,
    loop: 'ONCE',
    crossfadeSec: 0.12,
    mappedStates: [PoseState.JUMP_PREP, PoseState.JUMP_CHARGE],
    description: 'Deep double-arm backswing load, vertical impulse extension, and cushioned landing.',
  },
  spike: {
    id: 'spike',
    label: 'Spike — Bow-Draw & Whip',
    category: 'ATTACK',
    duration: 0.78,
    loop: 'ONCE',
    crossfadeSec: 0.09,
    mappedStates: [PoseState.SPIKE_SWING],
    description: 'Eased shoulder/hip bow draw -> fast overhead whip strike -> cross-body follow-through & knee-bend landing.',
  },
  block: {
    id: 'block',
    label: 'Block — Net Penetration',
    category: 'DEFENSE',
    duration: 0.72,
    loop: 'ONCE',
    crossfadeSec: 0.1,
    mappedStates: [PoseState.BLOCK_REACH],
    description: 'Loaded net squat -> vertical press with firm spread fingers above the tape -> balanced landing.',
  },
  set: {
    id: 'set',
    label: 'Set — Overhead Diamond',
    category: 'PLAYMAKING',
    duration: 0.62,
    loop: 'ONCE',
    crossfadeSec: 0.1,
    mappedStates: [PoseState.OVERHEAD_SET],
    description: 'Knee bend & forehead diamond-hand cradle -> soft leg/wrist extension -> smooth follow-through.',
  },
  dig: {
    id: 'dig',
    label: 'Dig — Locked Platform',
    category: 'DEFENSE',
    duration: 0.64,
    loop: 'ONCE',
    crossfadeSec: 0.1,
    mappedStates: [PoseState.BUMP_PASS],
    description: 'Low wide squat -> shrugged shoulders & locked forearm platform -> controlled upward push.',
  },
  dive: {
    id: 'dive',
    label: 'Dive — Layout Pancake Save',
    category: 'DEFENSE',
    duration: 0.88,
    loop: 'ONCE',
    crossfadeSec: 0.08,
    mappedStates: [PoseState.DIVE, PoseState.ROLL_RECOVERY],
    description: 'Explosive low lunge -> outstretched floor reach & chest glide -> athletic push-up recovery.',
  },
  serve: {
    id: 'serve',
    label: 'Serve — Toss & Topspin Strike',
    category: 'SERVE',
    duration: 0.88,
    loop: 'ONCE',
    crossfadeSec: 0.12,
    mappedStates: [PoseState.SERVE_TOSS],
    description: 'Left-hand high toss anticipation -> hip-shoulder torque -> high-contact serve snap.',
  },
  receive: {
    id: 'receive',
    label: 'Receive — First-Ball Pass',
    category: 'DEFENSE',
    duration: 0.66,
    loop: 'ONCE',
    crossfadeSec: 0.12,
    mappedStates: [PoseState.BUMP_PASS],
    description: 'Balanced serve-receive platform angling ball cleanly toward the setter target.',
  },
  celebrate: {
    id: 'celebrate',
    label: 'Celebrate — Point Won',
    category: 'REACTION',
    duration: 1.35,
    loop: 'ONCE',
    crossfadeSec: 0.16,
    mappedStates: [PoseState.CELEBRATE],
    description: 'Energetic twin-fist pump, raised arms, and proud celebratory posture.',
  },
  disappointed: {
    id: 'disappointed',
    label: 'Disappointed — Point Lost',
    category: 'REACTION',
    duration: 1.3,
    loop: 'ONCE',
    crossfadeSec: 0.16,
    mappedStates: [PoseState.MISTAKE_REACT],
    description: 'Dropped shoulders, lowered head, and composed breath regroup after a lost rally.',
  },
  media_portrait: {
    id: 'media_portrait',
    label: 'Media Day — Ball on Hip (#6)',
    category: 'LOCOMOTION',
    duration: 2.8,
    loop: 'REPEAT',
    crossfadeSec: 0.22,
    mappedStates: [PoseState.IDLE],
    description: 'Official SV.League / FIVB media-day portrait stance cradling the volleyball on the right hip.',
  },
};

export const ORDERED_VOLLEYBALL_CLIP_IDS: VolleyballClipId[] = [
  ...ALL_VOLLEY_ACTIONS,
  'media_portrait',
];

// ============================================================================
// ANATOMICAL ARM, FOREARM & WRIST JOINT LIMITS (IN DEGREES)
// ============================================================================

export interface ArmJointLimitsConfig {
  wrist: {
    /** Palmar flexion (+) / dorsal extension (-) in degrees. */
    flexExtMin: number;
    flexExtMax: number;
    /** Radial (-) / ulnar (+) side-to-side deviation in degrees. */
    sideToSideMin: number;
    sideToSideMax: number;
  };
  forearmTwist: {
    /** Combined pronation/supination twist across forearm + hand in degrees. */
    min: number;
    max: number;
    /** Fraction of total forearm twist carried by forearm / twist bone (0.60). */
    forearmShare: number;
    /** Fraction of total forearm twist carried by wrist / hand bone (0.40). */
    handShare: number;
  };
  elbow: {
    /** Strictly 1-DOF hinge flexion range in degrees (0 = straight, 145 = full bend). */
    flexMin: number;
    flexMax: number;
  };
  shoulder: {
    /** Maximum total cone elevation from hanging rest so arm never hits 180° flip. */
    elevationMax: number;
    /** Maximum backward extension behind torso plane in degrees. */
    backExtensionMax: number;
    /** Maximum cross-body medial adduction so arm never passes through torso. */
    crossBodyAdductionMax: number;
    /** Humeral axial twist limits in degrees. */
    twistMin: number;
    twistMax: number;
  };
}

export const ARM_JOINT_LIMITS_DEG: ArmJointLimitsConfig = {
  wrist: {
    flexExtMin: -70,
    flexExtMax: 70,
    sideToSideMin: -30,
    sideToSideMax: 30,
  },
  forearmTwist: {
    min: -80,
    max: 80,
    forearmShare: 0.6,
    handShare: 0.4,
  },
  elbow: {
    flexMin: 0,
    flexMax: 145,
  },
  shoulder: {
    elevationMax: 165,
    backExtensionMax: 52,
    crossBodyAdductionMax: 38,
    twistMin: -75,
    twistMax: 75,
  },
};

export type InspectedArmBoneName =
  | 'upperarm_l'
  | 'lowerarm_l'
  | 'hand_l'
  | 'upperarm_r'
  | 'lowerarm_r'
  | 'hand_r';

export interface BoneRotationDebugEntry {
  bone: InspectedArmBoneName;
  /** Primary anatomical DOF in degrees (Shoulder elevation, Elbow hinge flexion, Wrist flex/ext). */
  primaryDeg: number;
  /** Secondary anatomical DOF in degrees (Shoulder cross/back angle, Elbow lateral=0, Wrist radial/ulnar). */
  secondaryDeg: number;
  /** Axial twist around the bone's longitudinal shaft in degrees. */
  twistDeg: number;
  /** Combined forearm + hand twist in degrees (populated on lowerarm & hand). */
  combinedForearmTwistDeg?: number;
  /** Pre-clamp values (in degrees) before joint limits & 60/40 twist split. */
  rawPrimaryDeg: number;
  rawSecondaryDeg: number;
  rawTwistDeg: number;
  /** True if the active post-update rotation exceeds any configured anatomical limit. */
  exceededLimit: boolean;
  /** True if raw unclamped pose exceeded a limit and was clamped this frame. */
  clampedThisFrame: boolean;
  flags: string[];
}

export interface ControllerConfig {
  /** Subtle chest/spine/clavicle inhalation oscillation (enabled by default). */
  breathing: boolean;
  /** Head and eyes track ball position with clamped neck rotation and smoothing. */
  headLookAt: boolean;
  /** Root-motion & foot-planting clamping so feet do not slide or sink during approach/jump. */
  rootMotion: boolean;
  /** Critically-damped hand/arm IK toward ball on set/dig/receive and above net on block. */
  handIK: boolean;
  /** Subtle spine lean into horizontal movement velocity. */
  torsoLean: boolean;
  /** Idle/ready knee flex, lateral weight shift, micro head motion, and 0.15-0.25s landing squash. */
  weightAndPosture: boolean;
  /** Hair bounce, impact jiggle, and close-up facial expression morph blending. */
  secondaryMotion: boolean;
  /** 80-200ms randomized ball-event reaction delay (shorter for higher-rated players). */
  reactionDelay: boolean;
  /** Per-frame anatomical shoulder, elbow hinge, 60/40 forearm twist & wrist clamping. */
  jointLimits: boolean;
  /** Per-frame console logger for upperarm/lowerarm/hand local rotations & limit flags. */
  debugLogBoneRotations: boolean;
  /** Master 0..1 realism scalar scaling all procedural layers (0 = raw clips, 1 = full athlete layers). */
  realism: number;
  /** Whether a live rally is currently in play (one-shot actions return to 'ready' vs 'idle'). */
  inRally: boolean;
  /** Fallback crossfade blend duration in seconds (default 0.15s). */
  defaultBlendTime: number;
}

export const DEFAULT_CONTROLLER_CONFIG: ControllerConfig = {
  breathing: true,
  headLookAt: false,
  rootMotion: false,
  handIK: false,
  torsoLean: false,
  weightAndPosture: false,
  secondaryMotion: false,
  reactionDelay: false,
  jointLimits: true,
  debugLogBoneRotations: false,
  realism: 0.85,
  inRally: false,
  defaultBlendTime: 0.15,
};

export const COURT_GAMEPLAY_CONTROLLER_CONFIG: Partial<ControllerConfig> = {
  breathing: true,
  headLookAt: true,
  rootMotion: true,
  handIK: true,
  torsoLean: true,
  weightAndPosture: true,
  secondaryMotion: true,
  reactionDelay: true,
  jointLimits: true,
  debugLogBoneRotations: false,
  realism: 0.85,
};

export interface PlayActionOptions {
  speed?: number;
  blendTime?: number;
  loop?: boolean;
  force?: boolean;
  onComplete?: () => void;
}

export interface ControllerRuntimeContext {
  ballWorldPos?: { x: number; y: number; z: number } | null;
  athleteWorldPos?: { x: number; y: number; z: number } | null;
  vx?: number;
  vy?: number;
  vz?: number;
  y?: number;
  facingYaw?: number;
  netHeightMeters?: number;
  inRally?: boolean;
  playerSpec?: Partial<AthleteSpec> | null;
  expression?: FacialExpression;
}

export interface GameStateAnimationInput {
  pose: PoseState;
  poseTimer?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  y?: number;
  facingYaw?: number;
  rallyPhase?: RallyPhase;
  recentAction?: CourtActivityAction | null;
  callMineTimer?: number;
  isServer?: boolean;
  ballWorldPos?: { x: number; y: number; z: number } | null;
  athleteWorldPos?: { x: number; y: number; z: number } | null;
  expression?: FacialExpression;
  playerSpec?: Partial<AthleteSpec> | null;
}

export interface AnimationControllerDiagnostics {
  activeClipId: VolleyballClipId;
  currentAction: VolleyAction;
  previousAction: VolleyAction | null;
  clipLabel: string;
  category: VolleyballClipMetadata['category'];
  clipTime: number;
  clipDuration: number;
  normalizedProgress: number;
  timeScale: number;
  trackCount: number;
  totalClips: number;
  missingClips: string[];
  handIkWeight: number;
  usedForearmTwistBones: boolean;
  boneRotations: BoneRotationDebugEntry[];
}

export interface RigBindingTarget {
  modelRoot: THREE.Object3D;
  bones?: Record<string, THREE.Bone>;
  restQuats?: Map<THREE.Bone, THREE.Quaternion>;
  restPositions?: Map<THREE.Bone, THREE.Vector3>;
  clips?: THREE.AnimationClip[];
  morphMeshes?: THREE.Mesh[];
}

// ============================================================================
// PURE QUATERNION MATH HELPERS (ZERO EULER INTERPOLATION, ZERO GC ALLOCATIONS)
// ============================================================================

const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;

const _AXIS_X = new THREE.Vector3(1, 0, 0);
const _AXIS_Y = new THREE.Vector3(0, 1, 0);
const _AXIS_Z = new THREE.Vector3(0, 0, 1);

const _quat = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();
const _quatC = new THREE.Quaternion();
const _quatD = new THREE.Quaternion();
const _slerpNegB = new THREE.Quaternion();
const _swingQ = new THREE.Quaternion();
const _twistQ = new THREE.Quaternion();
const _handSwingQ = new THREE.Quaternion();
const _handTwistQ = new THREE.Quaternion();
const _invRestQ = new THREE.Quaternion();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _swingAxis = new THREE.Vector3();
const _buildEuler = new THREE.Euler();

/**
 * Spherical linear interpolation taking the guaranteed shortest arc on S^3
 * (negates `qB` copy whenever `dot(qA, qB) < 0`). Never interpolates Euler angles.
 */
export function shortestPathSlerp(
  out: THREE.Quaternion,
  qA: THREE.Quaternion,
  qB: THREE.Quaternion,
  t: number
): THREE.Quaternion {
  const alpha = THREE.MathUtils.clamp(t, 0, 1);
  const dot = qA.x * qB.x + qA.y * qB.y + qA.z * qB.z + qA.w * qB.w;
  if (dot < 0) {
    _slerpNegB.set(-qB.x, -qB.y, -qB.z, -qB.w);
    return out.copy(qA).slerp(_slerpNegB, alpha).normalize();
  }
  return out.copy(qA).slerp(qB, alpha).normalize();
}

/**
 * Pure quaternion Swing-Twist decomposition (`qLocal = outSwing * outTwist`) around unit `twistAxis`.
 * Returns signed twist angle in radians in `[-PI, +PI]` with zero Euler gimbal lock.
 */
export function decomposeSwingTwist(
  qLocal: THREE.Quaternion,
  twistAxis: THREE.Vector3,
  outSwing: THREE.Quaternion,
  outTwist: THREE.Quaternion
): number {
  // Canonicalize hemisphere (w >= 0) so shortest-path twist angle is continuous
  let qx = qLocal.x;
  let qy = qLocal.y;
  let qz = qLocal.z;
  let qw = qLocal.w;
  if (qw < 0) {
    qx = -qx;
    qy = -qy;
    qz = -qz;
    qw = -qw;
  }

  const proj = qx * twistAxis.x + qy * twistAxis.y + qz * twistAxis.z;
  const px = twistAxis.x * proj;
  const py = twistAxis.y * proj;
  const pz = twistAxis.z * proj;
  const norm = Math.hypot(px, py, pz, qw);

  let twistRad = 0;
  if (norm > 1e-7) {
    outTwist.set(px / norm, py / norm, pz / norm, qw / norm);
    twistRad = 2 * Math.atan2(proj, qw);
  } else {
    outTwist.set(0, 0, 0, 1);
  }

  // qLocal = outSwing * outTwist  =>  outSwing = qLocal * conjugate(outTwist)
  _quatD.set(qx, qy, qz, qw);
  _quatC.copy(outTwist).invert();
  outSwing.copy(_quatD).multiply(_quatC).normalize();
  if (outSwing.w < 0) {
    outSwing.set(-outSwing.x, -outSwing.y, -outSwing.z, -outSwing.w);
  }

  return twistRad;
}

function setQuatFromPitchYawRollAxes(
  out: THREE.Quaternion,
  pitchX: number,
  yawY: number,
  rollZ: number
): THREE.Quaternion {
  out.set(0, 0, 0, 1);
  if (Math.abs(pitchX) > 1e-6) {
    _quatC.setFromAxisAngle(_AXIS_X, pitchX);
    out.multiply(_quatC);
  }
  if (Math.abs(yawY) > 1e-6) {
    _quatC.setFromAxisAngle(_AXIS_Y, yawY);
    out.multiply(_quatC);
  }
  if (Math.abs(rollZ) > 1e-6) {
    _quatC.setFromAxisAngle(_AXIS_Z, rollZ);
    out.multiply(_quatC);
  }
  return out.normalize();
}

/**
 * Critically damped 1D spring step (`smoothTime` in seconds, e.g. 0.10s).
 * Unconditionally stable across variable frame rates.
 */
function stepCriticallyDamped1D(
  current: number,
  target: number,
  vel: number,
  smoothTime: number,
  dt: number
): [number, number] {
  const tau = Math.max(0.001, smoothTime);
  const omega = 2 / tau;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (vel + omega * change) * dt;
  const nextVel = (vel - omega * temp) * exp;
  const nextVal = target + (change + temp) * exp;
  return [nextVal, nextVel];
}

// ============================================================================
// ANATOMICAL HAND PRESETS & CLIP COMPILER (MAKEHUMAN 53-BONE A-POSE AXES)
// ============================================================================

type HandPreset = 'RELAXED' | 'SETTER_DIAMOND' | 'DIG_CLASP' | 'OPEN_SPREAD' | 'SPIKE_WHIP' | 'FIST';

interface EasedPhaseKeyframe {
  t: number;
  ease?: 'linear' | 'easeIn' | 'fastSnap' | 'easeOut';
  pelvisOffset?: [number, number, number];
  bones: Record<string, [number, number, number]>;
  leftHand?: HandPreset;
  rightHand?: HandPreset;
}

const FINGER_STEMS = ['index', 'middle', 'ring', 'pinky'] as const;
const FINGER_SEGS = ['01', '02', '03'] as const;

/**
 * Populates finger phalanx rotations matching the 53-bone standing A-pose rig:
 * - Finger shafts point downward (-Y); palms face medially (-X on left, +X on right); thumbs point +Z.
 * - Palmar curl is rotation around Z (`-outSign * curl`); finger splay is rotation around X (`spread`).
 */
function applyHandPreset(
  side: 'l' | 'r',
  preset: HandPreset,
  out: Record<string, [number, number, number]>
): void {
  const outSign = side === 'l' ? 1 : -1;
  const flexZ = -outSign;

  if (preset === 'RELAXED') {
    const curls = [0.1, 0.13, 0.16, 0.19];
    FINGER_STEMS.forEach((stem, i) => {
      for (const seg of FINGER_SEGS) out[`${stem}_${seg}_${side}`] = [0, 0, flexZ * curls[i]];
    });
    out[`thumb_01_${side}`] = [-0.04, 0, flexZ * 0.08];
    out[`thumb_02_${side}`] = [0, 0, flexZ * 0.08];
    out[`thumb_03_${side}`] = [0, 0, flexZ * 0.05];
  } else if (preset === 'SETTER_DIAMOND') {
    // Spread fingers forming an overhead setter diamond cradle
    const spreads = [-0.14, -0.04, 0.06, 0.15];
    FINGER_STEMS.forEach((stem, i) => {
      out[`${stem}_01_${side}`] = [spreads[i], 0, flexZ * -0.08];
      out[`${stem}_02_${side}`] = [0, 0, flexZ * 0.18];
      out[`${stem}_03_${side}`] = [0, 0, flexZ * 0.14];
    });
    out[`thumb_01_${side}`] = [-0.26, outSign * 0.16, flexZ * -0.18];
    out[`thumb_02_${side}`] = [0, 0, flexZ * 0.14];
    out[`thumb_03_${side}`] = [0, 0, flexZ * 0.08];
  } else if (preset === 'DIG_CLASP') {
    FINGER_STEMS.forEach((stem) => {
      for (const seg of FINGER_SEGS) out[`${stem}_${seg}_${side}`] = [0, 0, flexZ * 0.46];
    });
    out[`thumb_01_${side}`] = [-0.12, -outSign * 0.12, flexZ * 0.24];
    out[`thumb_02_${side}`] = [0, 0, flexZ * 0.2];
    out[`thumb_03_${side}`] = [0, 0, flexZ * 0.12];
  } else if (preset === 'OPEN_SPREAD') {
    const spreads = [-0.17, -0.05, 0.06, 0.17];
    FINGER_STEMS.forEach((stem, i) => {
      out[`${stem}_01_${side}`] = [spreads[i], 0, flexZ * -0.1];
      out[`${stem}_02_${side}`] = [0, 0, flexZ * -0.04];
      out[`${stem}_03_${side}`] = [0, 0, flexZ * -0.02];
    });
    out[`thumb_01_${side}`] = [-0.24, 0, flexZ * -0.16];
    out[`thumb_02_${side}`] = [0, 0, flexZ * -0.04];
    out[`thumb_03_${side}`] = [0, 0, 0];
  } else if (preset === 'SPIKE_WHIP') {
    const spreads = [-0.08, -0.02, 0.03, 0.08];
    FINGER_STEMS.forEach((stem, i) => {
      out[`${stem}_01_${side}`] = [spreads[i], 0, flexZ * 0.08];
      out[`${stem}_02_${side}`] = [0, 0, flexZ * 0.14];
      out[`${stem}_03_${side}`] = [0, 0, flexZ * 0.12];
    });
    out[`thumb_01_${side}`] = [-0.1, 0, flexZ * 0.1];
    out[`thumb_02_${side}`] = [0, 0, flexZ * 0.1];
    out[`thumb_03_${side}`] = [0, 0, flexZ * 0.06];
  } else if (preset === 'FIST') {
    FINGER_STEMS.forEach((stem) => {
      out[`${stem}_01_${side}`] = [0, 0, flexZ * 0.76];
      out[`${stem}_02_${side}`] = [0, 0, flexZ * 0.86];
      out[`${stem}_03_${side}`] = [0, 0, flexZ * 0.64];
    });
    out[`thumb_01_${side}`] = [-0.12, -outSign * 0.22, flexZ * 0.42];
    out[`thumb_02_${side}`] = [0, 0, flexZ * 0.48];
    out[`thumb_03_${side}`] = [0, 0, flexZ * 0.28];
  }
}

function shapeAlpha(u: number, mode: EasedPhaseKeyframe['ease']): number {
  const c = THREE.MathUtils.clamp(u, 0, 1);
  switch (mode) {
    case 'easeIn':
      return c * c * (0.65 + 0.35 * c);
    case 'fastSnap':
      return 1 - Math.pow(1 - c, 3.4);
    case 'easeOut':
      return 1 - Math.pow(1 - c, 2.35);
    case 'linear':
    default:
      return c * c * (3 - 2 * c);
  }
}

function compileEasedVolleyClip(
  name: string,
  duration: number,
  keyframes: EasedPhaseKeyframe[],
  bones: Record<string, THREE.Bone>,
  restQuats: Map<THREE.Bone, THREE.Quaternion>,
  restPositions: Map<THREE.Bone, THREE.Vector3>
): THREE.AnimationClip {
  // Pre-convert every keyframe's bone offset into unit Quaternions up front (never interpolate Eulers)
  const expanded = keyframes.map((kf) => {
    const map: Record<string, [number, number, number]> = {};
    applyHandPreset('l', kf.leftHand ?? 'RELAXED', map);
    applyHandPreset('r', kf.rightHand ?? 'RELAXED', map);
    for (const [bName, rot] of Object.entries(kf.bones)) {
      map[bName] = rot;
    }
    const quatMap: Record<string, THREE.Quaternion> = {};
    for (const [bName, rot] of Object.entries(map)) {
      _buildEuler.set(rot[0], rot[1], rot[2], 'XYZ');
      quatMap[bName] = new THREE.Quaternion().setFromEuler(_buildEuler).normalize();
    }
    return { ...kf, quatMap };
  });

  const boneKeys = new Set<string>();
  for (const kf of expanded) {
    for (const k of Object.keys(kf.quatMap)) {
      if (bones[k]) boneKeys.add(k);
    }
  }

  const sampleTimes: number[] = [];
  for (let i = 0; i < expanded.length - 1; i++) {
    const t0 = expanded[i].t;
    const t1 = expanded[i + 1].t;
    const steps = 4;
    for (let s = 0; s < steps; s++) {
      sampleTimes.push(t0 + ((t1 - t0) * s) / steps);
    }
  }
  sampleTimes.push(duration);

  const identityQuat = new THREE.Quaternion(0, 0, 0, 1);
  const tracks: THREE.KeyframeTrack[] = [];

  for (const key of boneKeys) {
    const bone = bones[key];
    if (!bone) continue;
    const restQ = restQuats.get(bone) ?? bone.quaternion;
    const values = new Float32Array(sampleTimes.length * 4);

    for (let sIdx = 0; sIdx < sampleTimes.length; sIdx++) {
      const t = sampleTimes[sIdx];
      let seg = 0;
      while (seg < expanded.length - 2 && t >= expanded[seg + 1].t) seg++;
      const kA = expanded[seg];
      const kB = expanded[Math.min(expanded.length - 1, seg + 1)];
      const span = Math.max(1e-4, kB.t - kA.t);
      const alpha = shapeAlpha((t - kA.t) / span, kB.ease);

      const qA = kA.quatMap[key] ?? identityQuat;
      const qB = kB.quatMap[key] ?? identityQuat;
      shortestPathSlerp(_quat, qA, qB, alpha);

      const finalQ = _quatB.copy(restQ).multiply(_quat).normalize();

      // Enforce hemisphere continuity across adjacent track samples so AnimationMixer LinearInterpolant
      // ALWAYS takes the shortest arc on S^3 and never spins 300° the long way.
      if (sIdx > 0) {
        const prevDot =
          values[(sIdx - 1) * 4] * finalQ.x +
          values[(sIdx - 1) * 4 + 1] * finalQ.y +
          values[(sIdx - 1) * 4 + 2] * finalQ.z +
          values[(sIdx - 1) * 4 + 3] * finalQ.w;
        if (prevDot < 0) {
          finalQ.set(-finalQ.x, -finalQ.y, -finalQ.z, -finalQ.w);
        }
      }

      values[sIdx * 4] = finalQ.x;
      values[sIdx * 4 + 1] = finalQ.y;
      values[sIdx * 4 + 2] = finalQ.z;
      values[sIdx * 4 + 3] = finalQ.w;
    }

    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, sampleTimes, values));
  }

  const pelvis = bones['pelvis'];
  if (pelvis) {
    const baseP = restPositions.get(pelvis) ?? pelvis.position;
    const pValues = new Float32Array(sampleTimes.length * 3);
    for (let sIdx = 0; sIdx < sampleTimes.length; sIdx++) {
      const t = sampleTimes[sIdx];
      let seg = 0;
      while (seg < expanded.length - 2 && t >= expanded[seg + 1].t) seg++;
      const kA = expanded[seg];
      const kB = expanded[Math.min(expanded.length - 1, seg + 1)];
      const span = Math.max(1e-4, kB.t - kA.t);
      const alpha = shapeAlpha((t - kA.t) / span, kB.ease);
      const oA = kA.pelvisOffset ?? [0, 0, 0];
      const oB = kB.pelvisOffset ?? [0, 0, 0];
      pValues[sIdx * 3] = baseP.x + oA[0] + (oB[0] - oA[0]) * alpha;
      pValues[sIdx * 3 + 1] = baseP.y + oA[1] + (oB[1] - oA[1]) * alpha;
      pValues[sIdx * 3 + 2] = baseP.z + oA[2] + (oB[2] - oA[2]) * alpha;
    }
    tracks.push(new THREE.VectorKeyframeTrack(`${pelvis.name}.position`, sampleTimes, pValues));
  }

  return new THREE.AnimationClip(name, duration, tracks);
}

/**
 * Generates retargeted, 3-phase eased volleyball `THREE.AnimationClip`s on a humanoid bone map
 * when a character GLB contains 0 embedded clips.
 */
export function buildSynthesizedVolleyClips(
  bones: Record<string, THREE.Bone>,
  restQuats: Map<THREE.Bone, THREE.Quaternion>,
  restPositions: Map<THREE.Bone, THREE.Vector3>
): THREE.AnimationClip[] {
  if (Object.keys(bones).length === 0) return [];

  const mk = (name: string, dur: number, kfs: EasedPhaseKeyframe[]) =>
    compileEasedVolleyClip(name, dur, kfs, bones, restQuats, restPositions);

  const idleBase: Record<string, [number, number, number]> = {
    spine_01: [0.05, 0, 0],
    spine_02: [0.04, 0, 0],
    head: [-0.06, 0, 0],
    upperarm_l: [-0.1, 0, 0.04],
    upperarm_r: [-0.1, 0, -0.04],
    lowerarm_l: [-0.2, 0, 0],
    lowerarm_r: [-0.2, 0, 0],
    hand_l: [0, 0, 0],
    hand_r: [0, 0, 0],
    thigh_l: [-0.1, 0, 0.02],
    thigh_r: [-0.1, 0, -0.02],
    calf_l: [0.2, 0, 0],
    calf_r: [0.2, 0, 0],
    foot_l: [-0.09, 0, 0],
    foot_r: [-0.09, 0, 0],
  };

  return [
    // 1. IDLE
    mk('idle', 2.4, [
      { t: 0, pelvisOffset: [-0.01, -0.03, 0], bones: idleBase },
      {
        t: 1.2,
        ease: 'linear',
        pelvisOffset: [0.012, -0.024, 0.005],
        bones: {
          ...idleBase,
          spine_02: [0.02, 0.02, 0],
          spine_03: [-0.025, 0, 0],
          clavicle_l: [0, 0, 0.02],
          clavicle_r: [0, 0, -0.02],
          head: [-0.04, -0.025, 0],
        },
      },
      { t: 2.4, ease: 'linear', pelvisOffset: [-0.01, -0.03, 0], bones: idleBase },
    ]),

    // 2. READY (Split-step defensive stance)
    mk('ready', 1.2, [
      {
        t: 0,
        pelvisOffset: [-0.02, -0.13, 0],
        bones: {
          spine_01: [0.16, 0, 0],
          spine_02: [0.14, 0, 0],
          head: [-0.2, 0, 0],
          upperarm_l: [-0.46, -0.08, -0.04],
          upperarm_r: [-0.46, 0.08, 0.04],
          lowerarm_l: [-0.44, -0.22, 0],
          lowerarm_r: [-0.44, 0.22, 0],
          hand_l: [0, -0.12, 0.06],
          hand_r: [0, 0.12, -0.06],
          thigh_l: [-0.36, 0.06, 0.07],
          thigh_r: [-0.36, -0.06, -0.07],
          calf_l: [0.66, 0, 0],
          calf_r: [0.66, 0, 0],
          foot_l: [-0.26, 0, 0],
          foot_r: [-0.26, 0, 0],
        },
      },
      {
        t: 0.6,
        ease: 'easeOut',
        pelvisOffset: [0.02, -0.16, 0.01],
        bones: {
          spine_01: [0.18, 0, 0],
          spine_02: [0.16, 0, 0],
          head: [-0.22, 0.02, 0],
          upperarm_l: [-0.52, -0.1, -0.05],
          upperarm_r: [-0.52, 0.1, 0.05],
          lowerarm_l: [-0.4, -0.22, 0],
          lowerarm_r: [-0.4, 0.22, 0],
          hand_l: [0, -0.12, 0.06],
          hand_r: [0, 0.12, -0.06],
          thigh_l: [-0.42, 0.06, 0.08],
          thigh_r: [-0.42, -0.06, -0.08],
          calf_l: [0.74, 0, 0],
          calf_r: [0.74, 0, 0],
          foot_l: [-0.3, 0, 0],
          foot_r: [-0.3, 0, 0],
        },
      },
      {
        t: 1.2,
        ease: 'easeIn',
        pelvisOffset: [-0.02, -0.13, 0],
        bones: {
          spine_01: [0.16, 0, 0],
          spine_02: [0.14, 0, 0],
          head: [-0.2, 0, 0],
          upperarm_l: [-0.46, -0.08, -0.04],
          upperarm_r: [-0.46, 0.08, 0.04],
          lowerarm_l: [-0.44, -0.22, 0],
          lowerarm_r: [-0.44, 0.22, 0],
          hand_l: [0, -0.12, 0.06],
          hand_r: [0, 0.12, -0.06],
          thigh_l: [-0.36, 0.06, 0.07],
          thigh_r: [-0.36, -0.06, -0.07],
          calf_l: [0.66, 0, 0],
          calf_r: [0.66, 0, 0],
          foot_l: [-0.26, 0, 0],
          foot_r: [-0.26, 0, 0],
        },
      },
    ]),

    // 3. APPROACH (Dynamic 3-step court stride)
    mk('approach', 0.68, [
      {
        t: 0,
        pelvisOffset: [0, -0.06, 0],
        leftHand: 'FIST',
        rightHand: 'FIST',
        bones: {
          spine_01: [0.14, 0.08, 0],
          spine_02: [0.12, 0.1, 0],
          head: [-0.18, -0.06, 0],
          upperarm_l: [0.46, 0, 0.08],
          lowerarm_l: [-0.95, 0, 0],
          hand_l: [0, 0, 0],
          upperarm_r: [-0.68, 0, -0.08],
          lowerarm_r: [-1.05, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.62, 0, 0],
          calf_l: [0.46, 0, 0],
          foot_l: [-0.12, 0, 0],
          thigh_r: [0.44, 0, 0],
          calf_r: [0.88, 0, 0],
          foot_r: [0.24, 0, 0],
        },
      },
      {
        t: 0.34,
        ease: 'fastSnap',
        pelvisOffset: [0, -0.02, 0],
        leftHand: 'FIST',
        rightHand: 'FIST',
        bones: {
          spine_01: [0.14, -0.08, 0],
          spine_02: [0.12, -0.1, 0],
          head: [-0.18, 0.06, 0],
          upperarm_l: [-0.68, 0, 0.08],
          lowerarm_l: [-1.05, 0, 0],
          hand_l: [0, 0, 0],
          upperarm_r: [0.46, 0, -0.08],
          lowerarm_r: [-0.95, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [0.44, 0, 0],
          calf_l: [0.88, 0, 0],
          foot_l: [0.24, 0, 0],
          thigh_r: [-0.62, 0, 0],
          calf_r: [0.46, 0, 0],
          foot_r: [-0.12, 0, 0],
        },
      },
      {
        t: 0.68,
        ease: 'easeOut',
        pelvisOffset: [0, -0.06, 0],
        leftHand: 'FIST',
        rightHand: 'FIST',
        bones: {
          spine_01: [0.14, 0.08, 0],
          spine_02: [0.12, 0.1, 0],
          head: [-0.18, -0.06, 0],
          upperarm_l: [0.46, 0, 0.08],
          lowerarm_l: [-0.95, 0, 0],
          hand_l: [0, 0, 0],
          upperarm_r: [-0.68, 0, -0.08],
          lowerarm_r: [-1.05, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.62, 0, 0],
          calf_l: [0.46, 0, 0],
          foot_l: [-0.12, 0, 0],
          thigh_r: [0.44, 0, 0],
          calf_r: [0.88, 0, 0],
          foot_r: [0.24, 0, 0],
        },
      },
    ]),

    // 4. JUMP
    mk('jump', 0.66, [
      { t: 0, pelvisOffset: [0, -0.04, 0], bones: idleBase },
      {
        t: 0.2,
        ease: 'easeIn',
        pelvisOffset: [0, -0.19, -0.03],
        bones: {
          spine_01: [0.24, 0, 0],
          spine_02: [0.18, 0, 0],
          head: [-0.26, 0, 0],
          upperarm_l: [0.62, 0, 0.1],
          upperarm_r: [0.62, 0, -0.1],
          lowerarm_l: [-0.18, 0, 0],
          lowerarm_r: [-0.18, 0, 0],
          hand_l: [0, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.48, 0, 0.04],
          thigh_r: [-0.48, 0, -0.04],
          calf_l: [0.84, 0, 0],
          calf_r: [0.84, 0, 0],
          foot_l: [-0.3, 0, 0],
          foot_r: [-0.3, 0, 0],
        },
      },
      {
        t: 0.42,
        ease: 'fastSnap',
        pelvisOffset: [0, 0.06, 0.02],
        leftHand: 'OPEN_SPREAD',
        rightHand: 'OPEN_SPREAD',
        bones: {
          spine_01: [-0.08, 0, 0],
          spine_02: [-0.12, 0, 0],
          head: [-0.22, 0, 0],
          upperarm_l: [-2.28, 0.08, 0.12],
          upperarm_r: [-2.28, -0.08, -0.12],
          lowerarm_l: [-0.22, 0.28, 0],
          lowerarm_r: [-0.22, -0.28, 0],
          hand_l: [0, 0.18, 0],
          hand_r: [0, -0.18, 0],
          thigh_l: [0.18, 0, 0.02],
          thigh_r: [0.18, 0, -0.02],
          calf_l: [0.46, 0, 0],
          calf_r: [0.46, 0, 0],
          foot_l: [0.24, 0, 0],
          foot_r: [0.24, 0, 0],
        },
      },
      {
        t: 0.66,
        ease: 'easeOut',
        pelvisOffset: [0, -0.12, 0],
        bones: {
          ...idleBase,
          thigh_l: [-0.32, 0, 0.04],
          thigh_r: [-0.32, 0, -0.04],
          calf_l: [0.6, 0, 0],
          calf_r: [0.6, 0, 0],
          foot_l: [-0.22, 0, 0],
          foot_r: [-0.22, 0, 0],
        },
      },
    ]),

    // 5. SPIKE (Bow-draw -> overhead topspin wrist snap -> cross-body follow-through)
    mk('spike', 0.78, [
      { t: 0, pelvisOffset: [0, -0.05, 0], bones: idleBase },
      {
        t: 0.16,
        ease: 'easeIn',
        pelvisOffset: [0, -0.18, -0.04],
        bones: {
          spine_01: [0.22, -0.08, 0],
          spine_02: [0.18, -0.1, 0],
          head: [-0.24, 0.08, 0],
          upperarm_l: [0.58, 0, 0.1],
          upperarm_r: [0.64, 0, -0.1],
          lowerarm_l: [-0.16, 0, 0],
          lowerarm_r: [-0.18, 0, 0],
          hand_l: [0, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.46, 0, 0.03],
          thigh_r: [-0.38, 0, -0.03],
          calf_l: [0.78, 0, 0],
          calf_r: [0.66, 0, 0],
          foot_l: [-0.24, 0, 0],
          foot_r: [-0.2, 0, 0],
        },
      },
      {
        t: 0.33,
        ease: 'easeIn',
        pelvisOffset: [0, 0.06, 0.02],
        leftHand: 'OPEN_SPREAD',
        rightHand: 'SPIKE_WHIP',
        bones: {
          spine_01: [-0.1, -0.16, 0],
          spine_02: [-0.18, -0.3, -0.04],
          spine_03: [-0.16, -0.26, -0.04],
          neck_01: [-0.08, 0.12, 0],
          head: [-0.24, 0.22, 0],
          clavicle_l: [0, 0.06, 0.14],
          clavicle_r: [0, -0.18, -0.14],
          upperarm_l: [-2.18, 0.12, 0.16],
          lowerarm_l: [-0.26, 0.24, 0],
          hand_l: [0, 0.14, 0],
          upperarm_r: [-1.68, -0.46, -0.44],
          lowerarm_r: [-1.22, -0.28, 0],
          hand_r: [0, -0.18, -0.34],
          thigh_l: [0.22, 0, 0.02],
          thigh_r: [0.28, 0, -0.02],
          calf_l: [0.74, 0, 0],
          calf_r: [0.84, 0, 0],
          foot_l: [0.28, 0, 0],
          foot_r: [0.3, 0, 0],
        },
      },
      {
        t: 0.46,
        ease: 'fastSnap',
        pelvisOffset: [0, 0.04, 0.05],
        leftHand: 'FIST',
        rightHand: 'SPIKE_WHIP',
        bones: {
          spine_01: [0.1, 0.14, 0],
          spine_02: [0.16, 0.26, 0.05],
          spine_03: [0.14, 0.22, 0.05],
          head: [-0.1, -0.1, 0],
          clavicle_r: [0, 0.14, -0.18],
          upperarm_l: [-0.72, -0.14, 0.1],
          lowerarm_l: [-0.88, 0, 0],
          hand_l: [0, 0, 0],
          upperarm_r: [-2.48, 0.16, -0.1],
          lowerarm_r: [-0.14, -0.46, 0],
          hand_r: [0.06, -0.3, 0.56],
          thigh_l: [-0.28, 0, 0.02],
          thigh_r: [-0.24, 0, -0.02],
          calf_l: [0.24, 0, 0],
          calf_r: [0.28, 0, 0],
          foot_l: [0.14, 0, 0],
          foot_r: [0.14, 0, 0],
        },
      },
      {
        t: 0.64,
        ease: 'easeOut',
        pelvisOffset: [0, -0.14, 0.04],
        bones: {
          spine_01: [0.18, 0.18, 0],
          spine_02: [0.22, 0.26, 0.06],
          head: [0.02, -0.12, 0],
          upperarm_l: [-0.34, 0, 0.12],
          lowerarm_l: [-0.45, 0, 0],
          hand_l: [0, 0, 0],
          upperarm_r: [-0.48, 0.24, 0.14],
          lowerarm_r: [-0.42, -0.2, 0],
          hand_r: [0, -0.12, 0.22],
          thigh_l: [-0.38, 0, 0.04],
          thigh_r: [-0.36, 0, -0.04],
          calf_l: [0.68, 0, 0],
          calf_r: [0.64, 0, 0],
          foot_l: [-0.24, 0, 0],
          foot_r: [-0.22, 0, 0],
        },
      },
      { t: 0.78, ease: 'easeOut', pelvisOffset: [0, -0.05, 0], bones: idleBase },
    ]),

    // 6. BLOCK (Twin-arm net press with pronated palms facing opponent court)
    mk('block', 0.72, [
      {
        t: 0,
        pelvisOffset: [0, -0.14, 0],
        leftHand: 'OPEN_SPREAD',
        rightHand: 'OPEN_SPREAD',
        bones: {
          spine_01: [0.12, 0, 0],
          head: [-0.18, 0, 0],
          upperarm_l: [-1.42, 0.1, 0.1],
          upperarm_r: [-1.42, -0.1, -0.1],
          lowerarm_l: [-0.92, 0.34, 0],
          lowerarm_r: [-0.92, -0.34, 0],
          hand_l: [0, 0.22, 0.12],
          hand_r: [0, -0.22, -0.12],
          thigh_l: [-0.42, 0, 0.04],
          thigh_r: [-0.42, 0, -0.04],
          calf_l: [0.76, 0, 0],
          calf_r: [0.76, 0, 0],
          foot_l: [-0.26, 0, 0],
          foot_r: [-0.26, 0, 0],
        },
      },
      {
        t: 0.34,
        ease: 'fastSnap',
        pelvisOffset: [0, 0.05, 0.04],
        leftHand: 'OPEN_SPREAD',
        rightHand: 'OPEN_SPREAD',
        bones: {
          spine_01: [0.08, 0, 0],
          spine_02: [0.1, 0, 0],
          head: [-0.18, 0, 0],
          clavicle_l: [0, 0.08, 0.18],
          clavicle_r: [0, -0.08, -0.18],
          upperarm_l: [-2.46, 0.12, 0.08],
          upperarm_r: [-2.46, -0.12, -0.08],
          lowerarm_l: [-0.08, 0.44, 0],
          lowerarm_r: [-0.08, -0.44, 0],
          hand_l: [0.06, 0.28, -0.32],
          hand_r: [0.06, -0.28, 0.32],
          thigh_l: [-0.14, 0, 0.02],
          thigh_r: [-0.14, 0, -0.02],
          calf_l: [0.16, 0, 0],
          calf_r: [0.16, 0, 0],
          foot_l: [0.22, 0, 0],
          foot_r: [0.22, 0, 0],
        },
      },
      {
        t: 0.72,
        ease: 'easeOut',
        pelvisOffset: [0, -0.08, 0],
        bones: {
          ...idleBase,
          thigh_l: [-0.24, 0, 0.03],
          thigh_r: [-0.24, 0, -0.03],
          calf_l: [0.46, 0, 0],
          calf_r: [0.46, 0, 0],
        },
      },
    ]),

    // 7. SET (Overhead diamond hand cradle -> soft wrist extension release)
    mk('set', 0.62, [
      {
        t: 0,
        pelvisOffset: [0, -0.1, 0],
        leftHand: 'SETTER_DIAMOND',
        rightHand: 'SETTER_DIAMOND',
        bones: {
          spine_01: [0.04, 0, 0],
          head: [-0.32, 0, 0],
          upperarm_l: [-1.45, -0.14, 0.1],
          upperarm_r: [-1.45, 0.14, -0.1],
          lowerarm_l: [-0.82, 0.3, 0],
          lowerarm_r: [-0.82, -0.3, 0],
          hand_l: [-0.12, 0.2, 0.24],
          hand_r: [-0.12, -0.2, -0.24],
          thigh_l: [-0.28, 0, 0.03],
          thigh_r: [-0.24, 0, -0.03],
          calf_l: [0.54, 0, 0],
          calf_r: [0.48, 0, 0],
          foot_l: [-0.2, 0, 0],
          foot_r: [-0.18, 0, 0],
        },
      },
      {
        t: 0.2,
        ease: 'easeIn',
        pelvisOffset: [0, -0.14, 0],
        leftHand: 'SETTER_DIAMOND',
        rightHand: 'SETTER_DIAMOND',
        bones: {
          spine_02: [-0.06, 0, 0],
          head: [-0.42, 0, 0],
          upperarm_l: [-1.88, -0.16, 0.14],
          upperarm_r: [-1.88, 0.16, -0.14],
          lowerarm_l: [-0.94, 0.36, 0],
          lowerarm_r: [-0.94, -0.36, 0],
          hand_l: [-0.16, 0.24, 0.36],
          hand_r: [-0.16, -0.24, -0.36],
          thigh_l: [-0.34, 0, 0.03],
          thigh_r: [-0.3, 0, -0.03],
          calf_l: [0.64, 0, 0],
          calf_r: [0.56, 0, 0],
        },
      },
      {
        t: 0.4,
        ease: 'fastSnap',
        pelvisOffset: [0, 0.02, 0.02],
        leftHand: 'OPEN_SPREAD',
        rightHand: 'OPEN_SPREAD',
        bones: {
          spine_02: [-0.1, 0, 0],
          head: [-0.44, 0, 0],
          clavicle_l: [0, 0, 0.14],
          clavicle_r: [0, 0, -0.14],
          upperarm_l: [-2.36, -0.06, 0.1],
          upperarm_r: [-2.36, 0.06, -0.1],
          lowerarm_l: [-0.16, 0.42, 0],
          lowerarm_r: [-0.16, -0.42, 0],
          hand_l: [0.1, 0.28, -0.3],
          hand_r: [0.1, -0.28, 0.3],
          thigh_l: [-0.06, 0, 0],
          thigh_r: [-0.05, 0, 0],
          calf_l: [0.12, 0, 0],
          calf_r: [0.1, 0, 0],
          foot_l: [0.12, 0, 0],
          foot_r: [0.12, 0, 0],
        },
      },
      { t: 0.62, ease: 'easeOut', pelvisOffset: [0, -0.04, 0], bones: idleBase },
    ]),

    // 8. DIG (Locked forearm platform — supinated forearms, zero elbow hyperextension)
    mk('dig', 0.64, [
      {
        t: 0,
        pelvisOffset: [0, -0.12, 0],
        leftHand: 'DIG_CLASP',
        rightHand: 'DIG_CLASP',
        bones: {
          spine_01: [0.18, 0, 0],
          spine_02: [0.16, 0, 0],
          head: [-0.2, 0, 0],
          upperarm_l: [-0.58, -0.14, -0.14],
          upperarm_r: [-0.58, 0.14, 0.14],
          lowerarm_l: [-0.1, -0.36, 0],
          lowerarm_r: [-0.1, 0.36, 0],
          hand_l: [0.16, -0.24, -0.18],
          hand_r: [0.16, 0.24, 0.18],
          thigh_l: [-0.38, 0.08, 0.08],
          thigh_r: [-0.38, -0.08, -0.08],
          calf_l: [0.68, 0, 0],
          calf_r: [0.68, 0, 0],
          foot_l: [-0.24, 0, 0],
          foot_r: [-0.24, 0, 0],
        },
      },
      {
        t: 0.22,
        ease: 'easeIn',
        pelvisOffset: [0, -0.26, -0.03],
        leftHand: 'DIG_CLASP',
        rightHand: 'DIG_CLASP',
        bones: {
          spine_01: [0.26, 0, 0],
          spine_02: [0.24, 0, 0],
          spine_03: [0.18, 0, 0],
          head: [-0.3, 0, 0],
          clavicle_l: [0.12, 0.14, 0.12],
          clavicle_r: [0.12, -0.14, -0.12],
          upperarm_l: [-0.88, -0.18, -0.22],
          upperarm_r: [-0.88, 0.18, 0.22],
          lowerarm_l: [-0.08, -0.44, 0],
          lowerarm_r: [-0.08, 0.44, 0],
          hand_l: [0.22, -0.28, -0.24],
          hand_r: [0.22, 0.28, 0.24],
          thigh_l: [-0.6, 0.12, 0.12],
          thigh_r: [-0.6, -0.12, -0.12],
          calf_l: [0.98, 0, 0],
          calf_r: [0.98, 0, 0],
          foot_l: [-0.34, 0, 0],
          foot_r: [-0.34, 0, 0],
        },
      },
      {
        t: 0.42,
        ease: 'fastSnap',
        pelvisOffset: [0, -0.14, 0.03],
        leftHand: 'DIG_CLASP',
        rightHand: 'DIG_CLASP',
        bones: {
          spine_01: [0.2, 0, 0],
          spine_02: [0.18, 0, 0],
          head: [-0.24, 0, 0],
          clavicle_l: [0.1, 0.12, 0.14],
          clavicle_r: [0.1, -0.12, -0.14],
          upperarm_l: [-1.02, -0.18, -0.22],
          upperarm_r: [-1.02, 0.18, 0.22],
          lowerarm_l: [-0.08, -0.44, 0],
          lowerarm_r: [-0.08, 0.44, 0],
          hand_l: [0.22, -0.28, -0.22],
          hand_r: [0.22, 0.28, 0.22],
          thigh_l: [-0.34, 0.08, 0.08],
          thigh_r: [-0.34, -0.08, -0.08],
          calf_l: [0.62, 0, 0],
          calf_r: [0.62, 0, 0],
          foot_l: [-0.22, 0, 0],
          foot_r: [-0.22, 0, 0],
        },
      },
      { t: 0.64, ease: 'easeOut', pelvisOffset: [0, -0.06, 0], bones: idleBase },
    ]),

    // 9. RECEIVE (Balanced serve-receive angled platform)
    mk('receive', 0.66, [
      {
        t: 0,
        pelvisOffset: [0, -0.13, 0],
        leftHand: 'DIG_CLASP',
        rightHand: 'DIG_CLASP',
        bones: {
          spine_01: [0.18, 0.04, 0],
          spine_02: [0.16, 0.04, 0],
          head: [-0.22, -0.04, 0],
          upperarm_l: [-0.66, -0.15, -0.18],
          upperarm_r: [-0.66, 0.15, 0.18],
          lowerarm_l: [-0.09, -0.38, 0],
          lowerarm_r: [-0.09, 0.38, 0],
          hand_l: [0.18, -0.24, -0.2],
          hand_r: [0.18, 0.24, 0.2],
          thigh_l: [-0.42, 0.08, 0.08],
          thigh_r: [-0.38, -0.08, -0.08],
          calf_l: [0.74, 0, 0],
          calf_r: [0.68, 0, 0],
          foot_l: [-0.26, 0, 0],
          foot_r: [-0.24, 0, 0],
        },
      },
      {
        t: 0.28,
        ease: 'fastSnap',
        pelvisOffset: [0, -0.2, 0.02],
        leftHand: 'DIG_CLASP',
        rightHand: 'DIG_CLASP',
        bones: {
          spine_01: [0.22, 0.06, 0],
          spine_02: [0.2, 0.06, 0],
          head: [-0.26, -0.05, 0],
          clavicle_l: [0.1, 0.12, 0.12],
          clavicle_r: [0.1, -0.12, -0.12],
          upperarm_l: [-0.94, -0.18, -0.22],
          upperarm_r: [-0.94, 0.18, 0.22],
          lowerarm_l: [-0.08, -0.44, 0],
          lowerarm_r: [-0.08, 0.44, 0],
          hand_l: [0.2, -0.28, -0.22],
          hand_r: [0.2, 0.28, 0.22],
          thigh_l: [-0.48, 0.1, 0.1],
          thigh_r: [-0.44, -0.1, -0.1],
          calf_l: [0.84, 0, 0],
          calf_r: [0.78, 0, 0],
          foot_l: [-0.28, 0, 0],
          foot_r: [-0.26, 0, 0],
        },
      },
      { t: 0.66, ease: 'easeOut', pelvisOffset: [0, -0.06, 0], bones: idleBase },
    ]),

    // 10. DIVE (Layout pancake floor reach — pronated hand flat to court)
    mk('dive', 0.88, [
      {
        t: 0,
        pelvisOffset: [0, -0.22, 0.04],
        bones: {
          spine_01: [0.34, 0, 0],
          spine_02: [0.24, 0, 0],
          head: [-0.34, 0, 0],
          upperarm_l: [-0.9, 0, 0.1],
          upperarm_r: [-1.1, 0, -0.1],
          lowerarm_l: [-0.28, 0, 0],
          lowerarm_r: [-0.24, 0, 0],
          hand_l: [0, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.72, 0, 0.04],
          thigh_r: [-0.3, 0, -0.04],
          calf_l: [1.05, 0, 0],
          calf_r: [0.68, 0, 0],
        },
      },
      {
        t: 0.34,
        ease: 'fastSnap',
        pelvisOffset: [0, -0.58, 0.22],
        leftHand: 'OPEN_SPREAD',
        rightHand: 'OPEN_SPREAD',
        bones: {
          pelvis: [0.96, 0, 0],
          spine_01: [0.14, 0, 0],
          spine_02: [-0.14, 0.08, 0],
          head: [-0.62, 0, 0],
          clavicle_r: [0, -0.1, -0.2],
          upperarm_r: [-2.42, 0.08, -0.08],
          lowerarm_r: [-0.08, -0.44, 0],
          hand_r: [0.06, -0.28, -0.26],
          upperarm_l: [-1.85, -0.16, 0.22],
          lowerarm_l: [-0.42, 0.3, 0],
          hand_l: [0, 0.2, 0.18],
          thigh_l: [0.24, 0, 0.05],
          thigh_r: [0.18, 0, -0.05],
          calf_l: [0.34, 0, 0],
          calf_r: [0.46, 0, 0],
        },
      },
      {
        t: 0.64,
        ease: 'easeOut',
        pelvisOffset: [0, -0.36, 0.14],
        bones: {
          pelvis: [0.42, 0, 0],
          spine_01: [0.22, 0, 0],
          head: [-0.38, 0, 0],
          upperarm_l: [-1.15, 0, 0.14],
          upperarm_r: [-1.15, 0, -0.14],
          lowerarm_l: [-0.68, 0.25, 0],
          lowerarm_r: [-0.68, -0.25, 0],
          hand_l: [0, 0.15, 0.24],
          hand_r: [0, -0.15, -0.24],
          thigh_l: [-0.68, 0, 0.04],
          thigh_r: [-0.46, 0, -0.04],
          calf_l: [1.12, 0, 0],
          calf_r: [0.88, 0, 0],
        },
      },
      { t: 0.88, ease: 'easeOut', pelvisOffset: [0, -0.08, 0], bones: idleBase },
    ]),

    // 11. SERVE (High left-hand toss -> torque wind-up -> overhead topspin snap)
    mk('serve', 0.88, [
      {
        t: 0,
        pelvisOffset: [0, -0.04, 0],
        leftHand: 'OPEN_SPREAD',
        bones: {
          spine_01: [0.06, 0.06, 0],
          head: [-0.14, 0, 0],
          upperarm_l: [-0.88, -0.1, 0.08],
          lowerarm_l: [-0.52, -0.32, 0],
          hand_l: [0, -0.2, -0.14],
          upperarm_r: [-0.36, 0.1, -0.08],
          lowerarm_r: [-0.62, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.18, 0, 0],
          thigh_r: [0.08, 0, 0],
          calf_l: [0.26, 0, 0],
          calf_r: [0.16, 0, 0],
        },
      },
      {
        t: 0.34,
        ease: 'easeIn',
        pelvisOffset: [0, -0.12, -0.02],
        leftHand: 'OPEN_SPREAD',
        rightHand: 'SPIKE_WHIP',
        bones: {
          spine_01: [-0.08, -0.16, 0],
          spine_02: [-0.14, -0.26, 0],
          head: [-0.36, 0.14, 0],
          upperarm_l: [-2.18, 0.08, 0.12],
          lowerarm_l: [-0.16, 0.24, 0],
          hand_l: [0, 0.14, 0],
          upperarm_r: [-1.58, -0.44, -0.4],
          lowerarm_r: [-1.18, -0.26, 0],
          hand_r: [0, -0.16, -0.3],
          thigh_l: [-0.34, 0, 0],
          thigh_r: [-0.28, 0, 0],
          calf_l: [0.62, 0, 0],
          calf_r: [0.54, 0, 0],
        },
      },
      {
        t: 0.56,
        ease: 'fastSnap',
        pelvisOffset: [0, 0.04, 0.04],
        leftHand: 'FIST',
        rightHand: 'SPIKE_WHIP',
        bones: {
          spine_01: [0.1, 0.14, 0],
          spine_02: [0.14, 0.24, 0.04],
          head: [-0.14, -0.08, 0],
          upperarm_l: [-0.68, -0.14, 0.08],
          lowerarm_l: [-0.82, 0, 0],
          hand_l: [0, 0, 0],
          upperarm_r: [-2.46, 0.16, -0.08],
          lowerarm_r: [-0.12, -0.44, 0],
          hand_r: [0.06, -0.28, 0.5],
          thigh_l: [-0.18, 0, 0],
          thigh_r: [-0.14, 0, 0],
          calf_l: [0.22, 0, 0],
          calf_r: [0.24, 0, 0],
        },
      },
      { t: 0.88, ease: 'easeOut', pelvisOffset: [0, -0.04, 0], bones: idleBase },
    ]),

    // 12. CELEBRATE
    mk('celebrate', 1.35, [
      { t: 0, pelvisOffset: [0, -0.04, 0], leftHand: 'FIST', rightHand: 'FIST', bones: idleBase },
      {
        t: 0.35,
        ease: 'fastSnap',
        pelvisOffset: [0, 0.03, 0],
        leftHand: 'FIST',
        rightHand: 'FIST',
        bones: {
          spine_01: [-0.08, 0, 0],
          spine_02: [-0.12, 0.06, 0],
          head: [-0.18, 0.05, 0],
          clavicle_l: [0, 0, 0.16],
          clavicle_r: [0, 0, -0.16],
          upperarm_l: [-2.28, 0.2, 0.24],
          upperarm_r: [-2.34, -0.2, -0.24],
          lowerarm_l: [-0.52, 0.22, 0],
          lowerarm_r: [-0.48, -0.22, 0],
          hand_l: [0, 0.14, 0],
          hand_r: [0, -0.14, 0],
          thigh_l: [-0.08, 0, 0.04],
          thigh_r: [-0.08, 0, -0.04],
          calf_l: [0.16, 0, 0],
          calf_r: [0.16, 0, 0],
        },
      },
      {
        t: 0.72,
        ease: 'easeIn',
        pelvisOffset: [0, -0.05, 0],
        leftHand: 'FIST',
        rightHand: 'FIST',
        bones: {
          spine_01: [0.04, -0.05, 0],
          spine_02: [0.02, -0.06, 0],
          head: [-0.08, -0.05, 0],
          upperarm_l: [-1.45, 0.16, 0.18],
          upperarm_r: [-1.52, -0.16, -0.18],
          lowerarm_l: [-1.22, 0, 0],
          lowerarm_r: [-1.22, 0, 0],
          hand_l: [0, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.18, 0, 0.04],
          thigh_r: [-0.18, 0, -0.04],
          calf_l: [0.34, 0, 0],
          calf_r: [0.34, 0, 0],
        },
      },
      {
        t: 1.04,
        ease: 'fastSnap',
        pelvisOffset: [0, 0.02, 0],
        leftHand: 'OPEN_SPREAD',
        rightHand: 'FIST',
        bones: {
          spine_01: [-0.06, 0.04, 0],
          head: [-0.16, 0.04, 0],
          upperarm_l: [-2.18, 0.18, 0.2],
          upperarm_r: [-2.38, -0.18, -0.2],
          lowerarm_l: [-0.3, 0.24, 0],
          lowerarm_r: [-0.42, -0.2, 0],
          hand_l: [0, 0.16, 0],
          hand_r: [0, -0.12, 0],
          thigh_l: [-0.08, 0, 0.03],
          thigh_r: [-0.08, 0, -0.03],
          calf_l: [0.16, 0, 0],
          calf_r: [0.16, 0, 0],
        },
      },
      { t: 1.35, ease: 'easeOut', pelvisOffset: [0, -0.03, 0], bones: idleBase },
    ]),

    // 13. DISAPPOINTED
    mk('disappointed', 1.3, [
      { t: 0, pelvisOffset: [0, -0.04, 0], bones: idleBase },
      {
        t: 0.42,
        ease: 'easeOut',
        pelvisOffset: [0, -0.13, 0],
        bones: {
          spine_01: [0.24, 0, 0],
          spine_02: [0.22, 0, 0],
          spine_03: [0.14, 0, 0],
          clavicle_l: [0.08, 0, -0.08],
          clavicle_r: [0.08, 0, 0.08],
          neck_01: [0.18, 0, 0],
          head: [0.28, 0.08, 0],
          upperarm_l: [-0.38, 0.1, -0.04],
          upperarm_r: [-0.38, -0.1, 0.04],
          lowerarm_l: [-0.46, 0, 0],
          lowerarm_r: [-0.46, 0, 0],
          hand_l: [0, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.34, 0, 0.04],
          thigh_r: [-0.34, 0, -0.04],
          calf_l: [0.64, 0, 0],
          calf_r: [0.64, 0, 0],
          foot_l: [-0.24, 0, 0],
          foot_r: [-0.24, 0, 0],
        },
      },
      {
        t: 0.88,
        ease: 'linear',
        pelvisOffset: [0, -0.11, 0],
        bones: {
          spine_01: [0.2, 0, 0],
          spine_02: [0.18, 0, 0],
          clavicle_l: [0.06, 0, -0.06],
          clavicle_r: [0.06, 0, 0.06],
          neck_01: [0.14, 0, 0],
          head: [0.24, -0.08, 0],
          upperarm_l: [-0.34, 0.08, -0.04],
          upperarm_r: [-0.34, -0.08, 0.04],
          lowerarm_l: [-0.42, 0, 0],
          lowerarm_r: [-0.42, 0, 0],
          hand_l: [0, 0, 0],
          hand_r: [0, 0, 0],
          thigh_l: [-0.28, 0, 0.04],
          thigh_r: [-0.28, 0, -0.04],
          calf_l: [0.54, 0, 0],
          calf_r: [0.54, 0, 0],
          foot_l: [-0.2, 0, 0],
          foot_r: [-0.2, 0, 0],
        },
      },
      { t: 1.3, ease: 'easeOut', pelvisOffset: [0, -0.04, 0], bones: idleBase },
    ]),

    // 14. MEDIA_PORTRAIT (Showcase portrait pose — relaxed symmetrical athletic stance, elbows gently bent, weight on one leg)
    mk('media_portrait', 2.8, [
      {
        t: 0,
        pelvisOffset: [0.012, -0.008, 0],
        leftHand: 'RELAXED',
        rightHand: 'RELAXED',
        bones: {
          spine_01: [-0.01, 0.012, -0.008],
          spine_02: [-0.015, 0.015, 0],
          head: [-0.01, -0.01, 0],
          clavicle_l: [0, -0.02, 0.02],
          clavicle_r: [0, 0.02, -0.02],
          upperarm_l: [-0.08, 0.04, 0.12],
          upperarm_r: [-0.08, -0.04, -0.12],
          lowerarm_l: [-0.20, 0.02, 0],
          lowerarm_r: [-0.20, -0.02, 0],
          hand_l: [0.05, 0.02, 0.04],
          hand_r: [0.05, -0.02, -0.04],
          thigh_l: [-0.02, 0.04, 0.06],
          thigh_r: [-0.04, -0.02, -0.03],
          calf_l: [0.05, 0, 0],
          calf_r: [0.06, 0, 0],
          foot_l: [-0.02, 0.04, 0],
          foot_r: [-0.03, -0.04, 0],
        },
      },
      {
        t: 1.4,
        ease: 'linear',
        pelvisOffset: [0.014, -0.004, 0.003],
        leftHand: 'RELAXED',
        rightHand: 'RELAXED',
        bones: {
          spine_01: [-0.016, 0.014, -0.008],
          spine_02: [-0.022, 0.018, 0],
          head: [-0.008, -0.008, 0],
          clavicle_l: [0, -0.02, 0.025],
          clavicle_r: [0, 0.02, -0.025],
          upperarm_l: [-0.09, 0.04, 0.13],
          upperarm_r: [-0.09, -0.04, -0.13],
          lowerarm_l: [-0.22, 0.02, 0],
          lowerarm_r: [-0.22, -0.02, 0],
          hand_l: [0.05, 0.02, 0.04],
          hand_r: [0.05, -0.02, -0.04],
          thigh_l: [-0.02, 0.04, 0.06],
          thigh_r: [-0.04, -0.02, -0.03],
          calf_l: [0.05, 0, 0],
          calf_r: [0.06, 0, 0],
          foot_l: [-0.02, 0.04, 0],
          foot_r: [-0.03, -0.04, 0],
        },
      },
      {
        t: 2.8,
        ease: 'linear',
        pelvisOffset: [0.012, -0.008, 0],
        leftHand: 'RELAXED',
        rightHand: 'RELAXED',
        bones: {
          spine_01: [-0.01, 0.012, -0.008],
          spine_02: [-0.015, 0.015, 0],
          head: [-0.01, -0.01, 0],
          clavicle_l: [0, -0.02, 0.02],
          clavicle_r: [0, 0.02, -0.02],
          upperarm_l: [-0.08, 0.04, 0.12],
          upperarm_r: [-0.08, -0.04, -0.12],
          lowerarm_l: [-0.20, 0.02, 0],
          lowerarm_r: [-0.20, -0.02, 0],
          hand_l: [0.05, 0.02, 0.04],
          hand_r: [0.05, -0.02, -0.04],
          thigh_l: [-0.02, 0.04, 0.06],
          thigh_r: [-0.04, -0.02, -0.03],
          calf_l: [0.05, 0, 0],
          calf_r: [0.06, 0, 0],
          foot_l: [-0.02, 0.04, 0],
          foot_r: [-0.03, -0.04, 0],
        },
      },
    ]),
  ];
}

// ============================================================================
// ORTHONORMAL LIMB AXES & PROCEDURAL RESET KEYS
// ============================================================================

interface LimbOrthonormalAxes {
  /** Longitudinal shaft axis of upperarm (`normalize(lowerarm.restPos)`). */
  upperShaft: THREE.Vector3;
  /** Longitudinal shaft axis of forearm (`normalize(hand.restPos)`). */
  forearmShaft: THREE.Vector3;
  /** Elbow hinge / wrist radial-ulnar deviation axis strictly orthogonal to `forearmShaft`. */
  hingeDevAxis: THREE.Vector3;
  /** Wrist flexion/extension axis (`forearmShaft x hingeDevAxis`), strictly orthogonal to both. */
  wristFlexAxis: THREE.Vector3;
}

const PROCEDURAL_RESET_BONE_KEYS = [
  'pelvis',
  'spine_01',
  'spine_02',
  'spine_03',
  'neck_01',
  'head',
  'clavicle_l',
  'clavicle_r',
  'upperarm_l',
  'upperarm_r',
  'upperarm_twist_l',
  'upperarm_twist_r',
  'lowerarm_l',
  'lowerarm_r',
  'lowerarm_twist_l',
  'lowerarm_twist_r',
  'hand_l',
  'hand_r',
  'thigh_l',
  'thigh_r',
  'calf_l',
  'calf_r',
  'foot_l',
  'foot_r',
] as const;

/**
 * Pure TypeScript skeletal animation controller bridging match game state onto a GLTF humanoid rig.
 * Zero React dependencies; one `THREE.AnimationMixer` per character.
 */
export class GLTFAnimationController {
  public readonly mixer: THREE.AnimationMixer;

  private readonly modelRoot: THREE.Object3D;
  private readonly bones: Record<string, THREE.Bone>;
  private readonly restQuats: Map<THREE.Bone, THREE.Quaternion>;
  private readonly restPositions: Map<THREE.Bone, THREE.Vector3>;
  private readonly clipPoseQuats = new Map<THREE.Bone, THREE.Quaternion>();
  private readonly clipPosePelvisPos = new THREE.Vector3();
  private clipPelvisPosInitialized = false;
  private readonly clipTrackKeysCache = new WeakMap<THREE.AnimationClip, Set<string>>();
  private readonly limbAxes: Record<'l' | 'r', LimbOrthonormalAxes>;
  private readonly morphMeshes: THREE.Mesh[];
  private clips: THREE.AnimationClip[];
  private actionCache = new Map<THREE.AnimationClip, THREE.AnimationAction>();

  private config: ControllerConfig;
  private context: ControllerRuntimeContext = {};

  private currentAction: VolleyAction = 'idle';
  private previousAction: VolleyAction | null = null;
  private activeShowcaseId: VolleyballClipId = 'idle';
  private activeAnimAction: THREE.AnimationAction | null = null;
  private currentIsLooping = true;
  private pendingOnComplete: (() => void) | undefined;

  private warnedMissingActions = new Set<string>();

  private readonly phaseOffset: number;
  private elapsedSec = 0;
  private queuedReaction: {
    action: VolleyAction;
    options?: PlayActionOptions;
    delayRemaining: number;
  } | null = null;

  // Procedural layer smoothed state
  private gazeYaw = 0;
  private gazePitch = 0;
  private leanPitch = 0;
  private leanRoll = 0;
  private wasAirborne = false;
  private landingSquashTimer = 0;
  private landingSquashDuration = 0.2;
  private impactJiggleTimer = 0;
  private hairBounceAngle = 0;
  private hairBounceVel = 0;
  private morphWeights: [number, number, number] = [0, 0, 0];

  // Critically damped Hand IK state (~0.10s target smoothing + 0.15s weight ramp)
  private handIkWeight = 0;
  private handIkInitialized = false;
  private handIkSmoothedLocal = new THREE.Vector3(0, 0.2, 0.45);
  private handIkVelLocal = new THREE.Vector3(0, 0, 0);

  // Latest per-frame bone rotation telemetry
  private lastBoneRotations: BoneRotationDebugEntry[] = [];
  private usedForearmTwistBones = false;

  private readonly onMixerFinished = (e: { action: THREE.AnimationAction }) => {
    if (e.action !== this.activeAnimAction || this.currentIsLooping) return;

    const completedAction = this.currentAction;
    const cb = this.pendingOnComplete;
    this.pendingOnComplete = undefined;

    if (
      completedAction === 'jump' ||
      completedAction === 'spike' ||
      completedAction === 'block'
    ) {
      this.landingSquashDuration = 0.2;
      this.landingSquashTimer = 0.2;
      this.impactJiggleTimer = 0.22;
    }

    if (cb) {
      cb();
    }

    if (e.action === this.activeAnimAction) {
      const returnTarget: VolleyAction = this.config.inRally ? 'ready' : 'idle';
      this.play(returnTarget, { force: true });
    }
  };

  constructor(
    target: THREE.Object3D | RigBindingTarget,
    gltfClips?: THREE.AnimationClip[],
    initialConfig?: Partial<ControllerConfig>
  ) {
    if ('modelRoot' in target) {
      this.modelRoot = target.modelRoot;
      this.bones = target.bones ?? {};
      this.morphMeshes = target.morphMeshes ?? [];
      this.restQuats = new Map();
      this.restPositions = new Map();
      if (target.restQuats) {
        target.restQuats.forEach((q, b) => this.restQuats.set(b, q.clone()));
      }
      if (target.restPositions) {
        target.restPositions.forEach((p, b) => this.restPositions.set(b, p.clone()));
      }
      for (const b of Object.values(this.bones)) {
        if (!this.restQuats.has(b)) this.restQuats.set(b, b.quaternion.clone());
        if (!this.restPositions.has(b)) this.restPositions.set(b, b.position.clone());
      }
      const providedClips = gltfClips ?? target.clips ?? [];
      this.clips =
        providedClips.length > 0
          ? [...providedClips]
          : buildSynthesizedVolleyClips(this.bones, this.restQuats, this.restPositions);
    } else {
      this.modelRoot = target;
      this.bones = {};
      this.morphMeshes = [];
      this.restQuats = new Map();
      this.restPositions = new Map();
      target.traverse((obj) => {
        if ((obj as THREE.Bone).isBone) {
          const bone = obj as THREE.Bone;
          this.bones[obj.name] = bone;
          this.restQuats.set(bone, bone.quaternion.clone());
          this.restPositions.set(bone, bone.position.clone());
        }
        if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).morphTargetInfluences) {
          this.morphMeshes.push(obj as THREE.Mesh);
        }
      });
      this.clips = gltfClips ? [...gltfClips] : [];
    }

    this.limbAxes = {
      l: this.buildLimbAxes('l'),
      r: this.buildLimbAxes('r'),
    };
    this.usedForearmTwistBones = Boolean(
      this.bones['lowerarm_twist_l'] || this.bones['lowerarm_twist_r']
    );

    this.config = { ...DEFAULT_CONTROLLER_CONFIG, ...initialConfig };
    this.phaseOffset = Math.random() * Math.PI * 2;
    this.mixer = new THREE.AnimationMixer(this.modelRoot);
    this.mixer.addEventListener('finished', this.onMixerFinished);

    if (this.clips.length > 0) {
      this.play('idle', { blendTime: 0, force: true });
      this.resetProceduralBonesToRest();
      this.mixer.update(0);
      this.snapshotClipPoseQuats();
      this.enforceArmJointLimitsAndInspect();
    }
  }

  private buildLimbAxes(side: 'l' | 'r'): LimbOrthonormalAxes {
    const lowerBone = this.bones[`lowerarm_${side}`];
    const handBone = this.bones[`hand_${side}`];

    const upperShaft = new THREE.Vector3(0, -1, 0);
    if (lowerBone) {
      const p = this.restPositions.get(lowerBone) ?? lowerBone.position;
      if (p.lengthSq() > 1e-5) upperShaft.copy(p).normalize();
    }

    const forearmShaft = new THREE.Vector3(0, -1, 0);
    if (handBone) {
      const p = this.restPositions.get(handBone) ?? handBone.position;
      if (p.lengthSq() > 1e-5) forearmShaft.copy(p).normalize();
    }

    // Orthonormalize elbow hinge / wrist deviation axis from +X orthogonal to forearmShaft
    const hingeDevAxis = new THREE.Vector3(1, 0, 0).addScaledVector(
      forearmShaft,
      -forearmShaft.x
    );
    if (hingeDevAxis.lengthSq() < 1e-5) {
      hingeDevAxis.set(0, 0, 1).addScaledVector(forearmShaft, -forearmShaft.z);
    }
    hingeDevAxis.normalize();

    const wristFlexAxis = new THREE.Vector3().crossVectors(forearmShaft, hingeDevAxis).normalize();

    return {
      upperShaft,
      forearmShaft,
      hingeDevAxis,
      wristFlexAxis,
    };
  }

  private getClipTrackSet(clip: THREE.AnimationClip): Set<string> {
    let cached = this.clipTrackKeysCache.get(clip);
    if (!cached) {
      cached = new Set<string>();
      for (const tr of clip.tracks) {
        const dotIdx = tr.name.lastIndexOf('.');
        if (dotIdx > 0) {
          const leaf = tr.name.slice(0, dotIdx).split('/').pop() ?? tr.name.slice(0, dotIdx);
          const prop = tr.name.slice(dotIdx + 1);
          cached.add(`${leaf}.${prop}`);
        }
      }
      this.clipTrackKeysCache.set(clip, cached);
    }
    return cached;
  }

  private isTrackDrivenByRunningClip(boneName: string, prop: 'quaternion' | 'position'): boolean {
    const key = `${boneName}.${prop}`;
    for (const [clip, act] of this.actionCache.entries()) {
      if (act.isRunning() && act.getEffectiveWeight() > 0.0001) {
        if (this.getClipTrackSet(clip).has(key)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Restores procedurally touched bones BEFORE `mixer.update()`:
   * - Bones with an active track in a running clip restore their last evaluated clip pose
   *   (preventing Three.js `PropertyMixer` constant-track dirty-skip from losing constant poses,
   *   while wiping 100% of procedural & clamping offsets from the previous frame).
   * - Bones WITHOUT an active track restore their bind/rest pose so procedural offsets never accumulate.
   */
  private resetProceduralBonesToRest(): void {
    for (const key of PROCEDURAL_RESET_BONE_KEYS) {
      const bone = this.bones[key];
      if (!bone) continue;
      if (this.isTrackDrivenByRunningClip(bone.name, 'quaternion')) {
        const cq = this.clipPoseQuats.get(bone) ?? this.restQuats.get(bone);
        if (cq) bone.quaternion.copy(cq);
      } else {
        const rq = this.restQuats.get(bone);
        if (rq) bone.quaternion.copy(rq);
      }
    }
    const pelvis = this.bones['pelvis'];
    if (pelvis) {
      if (
        this.clipPelvisPosInitialized &&
        this.isTrackDrivenByRunningClip(pelvis.name, 'position')
      ) {
        pelvis.position.copy(this.clipPosePelvisPos);
      } else {
        const rp = this.restPositions.get(pelvis);
        if (rp) pelvis.position.copy(rp);
      }
    }
  }

  private snapshotClipPoseQuats(): void {
    for (const key of PROCEDURAL_RESET_BONE_KEYS) {
      const bone = this.bones[key];
      if (!bone) continue;
      let stored = this.clipPoseQuats.get(bone);
      if (!stored) {
        stored = new THREE.Quaternion();
        this.clipPoseQuats.set(bone, stored);
      }
      stored.copy(bone.quaternion);
    }
    const pelvis = this.bones['pelvis'];
    if (pelvis) {
      this.clipPosePelvisPos.copy(pelvis.position);
      this.clipPelvisPosInitialized = true;
    }
  }

  public registerClips(extraClips: THREE.AnimationClip[]): void {
    if (!extraClips || extraClips.length === 0) return;
    this.clips.push(...extraClips);
  }

  public setConfig(config: Partial<ControllerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  public getConfig(): Readonly<ControllerConfig> {
    return this.config;
  }

  public setContext(ctx: ControllerRuntimeContext): void {
    this.context = { ...this.context, ...ctx };
    if (ctx.inRally !== undefined) {
      this.config.inRally = ctx.inRally;
    }
  }

  public getCurrentAction(): VolleyAction {
    return this.currentAction;
  }

  public getMissingClipWarnings(): string[] {
    return Array.from(this.warnedMissingActions);
  }

  public getBoneRotationReport(): BoneRotationDebugEntry[] {
    return this.lastBoneRotations;
  }

  public play(action: VolleyAction, options?: PlayActionOptions): void {
    const mapEntry = ANIMATION_MAP[action] ?? ANIMATION_MAP.idle;
    const requestedLoop = options?.loop ?? mapEntry.loop;

    if (
      !options?.force &&
      action === this.currentAction &&
      this.activeShowcaseId === action &&
      requestedLoop &&
      this.currentIsLooping &&
      this.activeAnimAction?.isRunning()
    ) {
      if (options?.speed !== undefined) {
        this.activeAnimAction.setEffectiveTimeScale(options.speed);
      }
      return;
    }

    if (
      !options?.force &&
      this.activeAnimAction &&
      !this.currentIsLooping &&
      this.activeAnimAction.isRunning()
    ) {
      const currentPriority = ANIMATION_MAP[this.currentAction]?.priority ?? 0;
      if (mapEntry.priority < currentPriority) {
        return;
      }
    }

    let resolvedAction: VolleyAction = action;
    if (!hasDirectClipMatch(this.clips, action)) {
      if (!this.warnedMissingActions.has(action)) {
        this.warnedMissingActions.add(action);
        console.warn(
          `[GLTFAnimationController] Missing animation clip for action "${action}"; falling back to "idle".`
        );
      }
      resolvedAction = 'idle';
    }

    const clip = resolveClip(this.clips, resolvedAction);
    const effectiveMap = ANIMATION_MAP[resolvedAction];
    const effectiveLoop = options?.loop ?? effectiveMap.loop;
    const speed =
      options?.speed ?? getActionSpeed(resolvedAction, this.context.playerSpec ?? null);
    const blendTime = Math.max(
      0,
      options?.blendTime ?? mapEntry.blendTime ?? this.config.defaultBlendTime
    );

    this.previousAction = this.currentAction;
    this.currentAction = resolvedAction;
    this.activeShowcaseId = resolvedAction;
    this.currentIsLooping = effectiveLoop;
    this.pendingOnComplete = !effectiveLoop ? options?.onComplete : undefined;

    if (
      resolvedAction === 'spike' ||
      resolvedAction === 'dive' ||
      resolvedAction === 'dig' ||
      resolvedAction === 'block'
    ) {
      this.impactJiggleTimer = 0.24;
    }

    if (!clip) {
      if (!effectiveLoop && options?.onComplete) {
        const cb = options.onComplete;
        this.pendingOnComplete = undefined;
        cb();
      }
      return;
    }

    this.crossfadeToClip(clip, effectiveLoop, speed, blendTime);
  }

  public triggerMatchEvent(
    eventName: string,
    options?: PlayActionOptions & { immediate?: boolean }
  ): void {
    const action = mapMatchEventToAction(eventName);
    if (this.config.reactionDelay && !options?.immediate && action !== 'idle') {
      const reactionRating = this.context.playerSpec?.attributes?.reactionTime ?? 80;
      const ratingFactor = THREE.MathUtils.clamp((99 - reactionRating) / 45, 0, 1);
      const minMs = 0.08 + ratingFactor * 0.035;
      const maxMs = 0.135 + ratingFactor * 0.065;
      const delaySec = minMs + Math.random() * (maxMs - minMs);
      this.queuedReaction = { action, options, delayRemaining: delaySec };
      return;
    }
    this.queuedReaction = null;
    this.play(action, options);
  }

  public playClip(
    clipId: VolleyballClipId,
    options?: {
      crossfadeSec?: number;
      timeScale?: number;
      loopOverride?: 'REPEAT' | 'ONCE';
    }
  ): void {
    if (clipId === 'media_portrait') {
      const portraitClip =
        this.clips.find((c) => c.name === 'media_portrait') ?? resolveClip(this.clips, 'idle');
      if (!portraitClip) return;
      const loop = (options?.loopOverride ?? 'REPEAT') === 'REPEAT';
      const speed = options?.timeScale ?? 1.0;
      if (
        this.activeShowcaseId === 'media_portrait' &&
        loop &&
        this.currentIsLooping &&
        this.activeAnimAction?.isRunning()
      ) {
        this.activeAnimAction.setEffectiveTimeScale(speed);
        return;
      }
      this.previousAction = this.currentAction;
      this.currentAction = 'idle';
      this.activeShowcaseId = 'media_portrait';
      this.currentIsLooping = loop;
      this.pendingOnComplete = undefined;
      this.crossfadeToClip(portraitClip, loop, speed, options?.crossfadeSec ?? 0.2);
      return;
    }

    this.play(clipId, {
      speed: options?.timeScale,
      blendTime: options?.crossfadeSec,
      loop: options?.loopOverride ? options.loopOverride === 'REPEAT' : undefined,
    });
  }

  private crossfadeToClip(
    clip: THREE.AnimationClip,
    loop: boolean,
    speed: number,
    blendTime: number
  ): void {
    let nextAnim = this.actionCache.get(clip);
    if (!nextAnim) {
      nextAnim = this.mixer.clipAction(clip);
      this.actionCache.set(clip, nextAnim);
    }

    const prevAnim = this.activeAnimAction;
    this.activeAnimAction = nextAnim;

    nextAnim.enabled = true;
    nextAnim.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    nextAnim.clampWhenFinished = !loop;
    nextAnim.setEffectiveTimeScale(speed);
    nextAnim.setEffectiveWeight(1);

    if (prevAnim && prevAnim !== nextAnim) {
      nextAnim.reset();
      if (blendTime > 0.001) {
        prevAnim.fadeOut(blendTime);
        nextAnim.fadeIn(blendTime);
      } else {
        prevAnim.stop();
      }
      nextAnim.play();
    } else {
      nextAnim.reset();
      if (blendTime > 0.001 && !prevAnim) {
        nextAnim.fadeIn(blendTime);
      }
      nextAnim.play();
    }
  }

  /**
   * Resets untracked bones to rest, advances `AnimationMixer`, snapshots clip pose,
   * applies additive procedural layers, and enforces 60/40 forearm twist & joint limits.
   */
  public update(dt: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    this.elapsedSec += safeDt;

    if (this.queuedReaction && safeDt > 0) {
      this.queuedReaction.delayRemaining -= safeDt;
      if (this.queuedReaction.delayRemaining <= 0) {
        const q = this.queuedReaction;
        this.queuedReaction = null;
        this.play(q.action, q.options);
      }
    }

    // 1. Reset procedurally touched bones to rest BEFORE mixer.update() so untracked bones never accumulate
    this.resetProceduralBonesToRest();
    this.mixer.update(safeDt);
    this.snapshotClipPoseQuats();

    const realism = THREE.MathUtils.clamp(this.config.realism, 0, 1);

    if (safeDt > 0) {
      // 2. Subtle chest & clavicle breathing (additive from clip pose)
      if (this.config.breathing) {
        const breathScale = Math.max(0.25, realism);
        const phase = this.elapsedSec * 2.25 + this.phaseOffset;
        const inhale = Math.sin(phase) * 0.022 * breathScale;
        const spine2 = this.bones['spine_02'];
        const spine3 = this.bones['spine_03'];
        const clavL = this.bones['clavicle_l'];
        const clavR = this.bones['clavicle_r'];
        if (spine2) {
          spine2.quaternion.multiply(_quat.setFromAxisAngle(_AXIS_X, -inhale * 0.65)).normalize();
        }
        if (spine3) {
          spine3.quaternion.multiply(_quat.setFromAxisAngle(_AXIS_X, -inhale * 0.5)).normalize();
        }
        if (clavL && clavR) {
          clavL.quaternion.multiply(_quat.setFromAxisAngle(_AXIS_Z, inhale * 0.45)).normalize();
          clavR.quaternion.multiply(_quat.setFromAxisAngle(_AXIS_Z, -inhale * 0.45)).normalize();
        }
      }

      if (realism > 0.001) {
        if (this.config.weightAndPosture) {
          this.applyWeightAndLandingLayer(safeDt, realism);
        }
        if (this.config.torsoLean) {
          this.applyTorsoLeanLayer(safeDt, realism);
        }
        if (this.config.headLookAt) {
          this.applyHeadLookAtLayer(safeDt, realism);
        }
        if (this.config.handIK || this.handIkWeight > 1e-4) {
          this.applyHandIKLayer(safeDt, realism);
        }
        if (this.config.secondaryMotion) {
          this.applySecondaryMotionAndMorphs(safeDt, realism);
        }
        if (this.config.rootMotion) {
          this.applyRootMotionAndFootPlanting(realism);
        }
      } else if (this.handIkWeight > 1e-4) {
        this.applyHandIKLayer(safeDt, 0);
      }
    }

    // 3. Enforce joint limits, 60/40 forearm-hand twist split & per-frame bone rotation telemetry
    this.enforceArmJointLimitsAndInspect();
  }

  private applyWeightAndLandingLayer(dt: number, realism: number): void {
    const pelvis = this.bones['pelvis'];
    const thighL = this.bones['thigh_l'];
    const thighR = this.bones['thigh_r'];
    const calfL = this.bones['calf_l'];
    const calfR = this.bones['calf_r'];
    const head = this.bones['head'];

    const curY = this.context.y ?? 0;
    const airborneNow = curY > 0.07;
    if (this.wasAirborne && !airborneNow) {
      this.landingSquashDuration = 0.19;
      this.landingSquashTimer = 0.19;
      this.impactJiggleTimer = 0.2;
    }
    this.wasAirborne = airborneNow;

    const role = this.context.playerSpec?.role;
    const roleCrouch =
      role === PlayerRole.LIBERO ? -0.045 : role === PlayerRole.MIDDLE_BLOCKER ? 0.012 : 0;
    const roleSpread = role === PlayerRole.LIBERO ? 0.045 : 0;

    if (
      (this.currentAction === 'idle' || this.currentAction === 'ready') &&
      this.activeShowcaseId !== 'media_portrait'
    ) {
      const sway = Math.sin(this.elapsedSec * 1.35 + this.phaseOffset) * 0.018 * realism;
      const microHeadYaw =
        Math.sin(this.elapsedSec * 0.85 + this.phaseOffset * 1.7) * 0.035 * realism;
      if (pelvis) {
        pelvis.position.x += sway;
        pelvis.position.y += roleCrouch * realism;
      }
      if (thighL && thighR && roleSpread > 0) {
        thighL.quaternion
          .multiply(setQuatFromPitchYawRollAxes(_quat, -0.05 * realism, 0, roleSpread * realism))
          .normalize();
        thighR.quaternion
          .multiply(setQuatFromPitchYawRollAxes(_quat, -0.05 * realism, 0, -roleSpread * realism))
          .normalize();
      }
      if (head) {
        head.quaternion.multiply(_quat.setFromAxisAngle(_AXIS_Y, microHeadYaw)).normalize();
      }
    }

    if (this.landingSquashTimer > 0) {
      this.landingSquashTimer = Math.max(0, this.landingSquashTimer - dt);
      const u = 1 - this.landingSquashTimer / Math.max(0.05, this.landingSquashDuration);
      const squashCurve = u < 0.35 ? u / 0.35 : 1 - Math.pow((u - 0.35) / 0.65, 1.8);
      const squashAmt = squashCurve * realism;

      if (pelvis) pelvis.position.y -= 0.11 * squashAmt;
      if (thighL && thighR) {
        _quat.setFromAxisAngle(_AXIS_X, -0.24 * squashAmt);
        thighL.quaternion.multiply(_quat).normalize();
        thighR.quaternion.multiply(_quat).normalize();
      }
      if (calfL && calfR) {
        _quat.setFromAxisAngle(_AXIS_X, 0.46 * squashAmt);
        calfL.quaternion.multiply(_quat).normalize();
        calfR.quaternion.multiply(_quat).normalize();
      }
    }
  }

  private applyTorsoLeanLayer(dt: number, realism: number): void {
    const spine1 = this.bones['spine_01'];
    if (!spine1) return;

    const vx = this.context.vx ?? 0;
    const vz = this.context.vz ?? 0;
    const yaw = this.context.facingYaw ?? 0;
    const cosY = Math.cos(-yaw);
    const sinY = Math.sin(-yaw);
    const localForwardV = vx * -sinY + vz * cosY;
    const localSideV = vx * cosY + vz * sinY;

    const targetPitch = THREE.MathUtils.clamp(localForwardV * 0.032 * realism, -0.18, 0.22);
    const targetRoll = THREE.MathUtils.clamp(-localSideV * 0.026 * realism, -0.15, 0.15);

    const damp = 1 - Math.exp(-10 * dt);
    this.leanPitch += (targetPitch - this.leanPitch) * damp;
    this.leanRoll += (targetRoll - this.leanRoll) * damp;

    if (Math.abs(this.leanPitch) > 0.002 || Math.abs(this.leanRoll) > 0.002) {
      spine1.quaternion
        .multiply(setQuatFromPitchYawRollAxes(_quat, this.leanPitch, 0, this.leanRoll))
        .normalize();
    }
  }

  private applyHeadLookAtLayer(dt: number, realism: number): void {
    const headBone = this.bones['head'];
    const neckBone = this.bones['neck_01'];
    if (!headBone) return;

    let desiredYaw = 0;
    let desiredPitch = 0;

    if (
      this.context.ballWorldPos &&
      this.context.athleteWorldPos &&
      this.currentAction !== 'dive' &&
      this.currentAction !== 'celebrate' &&
      this.currentAction !== 'disappointed'
    ) {
      const dx = this.context.ballWorldPos.x - this.context.athleteWorldPos.x;
      const dz = this.context.ballWorldPos.z - this.context.athleteWorldPos.z;
      const dy = this.context.ballWorldPos.y - (this.context.athleteWorldPos.y + 1.72);
      const horiz = Math.hypot(dx, dz);

      if (horiz > 0.22 && horiz < 16) {
        const worldAngle = Math.atan2(dx, dz);
        let relYaw = worldAngle - (this.context.facingYaw ?? 0);
        while (relYaw > Math.PI) relYaw -= Math.PI * 2;
        while (relYaw < -Math.PI) relYaw += Math.PI * 2;

        if (Math.abs(relYaw) < 2.1) {
          desiredYaw = THREE.MathUtils.clamp(relYaw * 0.55 * realism, -0.58, 0.58);
          const elev = Math.atan2(dy, horiz);
          desiredPitch = THREE.MathUtils.clamp(-elev * 0.48 * realism, -0.52, 0.28);
        }
      }
    }

    const damp = 1 - Math.exp(-9.5 * dt);
    this.gazeYaw += (desiredYaw - this.gazeYaw) * damp;
    this.gazePitch += (desiredPitch - this.gazePitch) * damp;

    if (Math.abs(this.gazeYaw) > 0.003 || Math.abs(this.gazePitch) > 0.003) {
      if (neckBone) {
        neckBone.quaternion
          .multiply(
            setQuatFromPitchYawRollAxes(_quat, this.gazePitch * 0.35, this.gazeYaw * 0.35, 0)
          )
          .normalize();
      }
      headBone.quaternion
        .multiply(
          setQuatFromPitchYawRollAxes(_quat, this.gazePitch * 0.65, this.gazeYaw * 0.65, 0)
        )
        .normalize();
    }
  }

  /**
   * Critically damped Hand IK (`tau = 0.10s`) with smooth `0.15s` weight blend in/out
   * and smooth distance falloff to 0 when the ball is far away, slerping via `shortestPathSlerp`.
   */
  private applyHandIKLayer(dt: number, realism: number): void {
    const upperL = this.bones['upperarm_l'];
    const upperR = this.bones['upperarm_r'];
    const lowerL = this.bones['lowerarm_l'];
    const lowerR = this.bones['lowerarm_r'];
    if (!upperL || !upperR) return;

    let desiredWeight = 0;
    let rawTargetX = this.handIkSmoothedLocal.x;
    let rawTargetY = this.handIkSmoothedLocal.y;
    let rawTargetZ = this.handIkSmoothedLocal.z;

    if (this.config.handIK && realism > 0.001 && this.activeShowcaseId !== 'media_portrait') {
      if (this.currentAction === 'block') {
        const netH = this.context.netHeightMeters ?? 2.43;
        const athleteY = this.context.y ?? 0;
        const shoulderWorldY = athleteY + 1.56;
        rawTargetX = 0;
        rawTargetY = THREE.MathUtils.clamp(netH + 0.22 - shoulderWorldY, -0.25, 0.95);
        rawTargetZ = 0.22;
        desiredWeight = realism;
      } else if (
        (this.currentAction === 'set' ||
          this.currentAction === 'dig' ||
          this.currentAction === 'receive') &&
        this.context.ballWorldPos &&
        this.context.athleteWorldPos
      ) {
        const dx = this.context.ballWorldPos.x - this.context.athleteWorldPos.x;
        const dz = this.context.ballWorldPos.z - this.context.athleteWorldPos.z;
        const dy = this.context.ballWorldPos.y - (this.context.athleteWorldPos.y + 1.42);
        const dist = Math.hypot(dx, dy, dz);

        if (dist >= 0.08 && dist < 2.35) {
          const yaw = this.context.facingYaw ?? 0;
          const localX = dx * Math.cos(-yaw) + dz * Math.sin(-yaw);
          const localZ = -dx * Math.sin(-yaw) + dz * Math.cos(-yaw);
          rawTargetX = localX;
          rawTargetY = dy;
          rawTargetZ = localZ;

          // Smooth distance falloff: full inside 1.35m -> Hermite ease to 0 at 2.35m
          const farU = THREE.MathUtils.clamp((2.35 - dist) / (2.35 - 1.35), 0, 1);
          const nearU = THREE.MathUtils.clamp((dist - 0.08) / 0.14, 0, 1);
          const distFade = farU * farU * (3 - 2 * farU) * nearU;
          desiredWeight = distFade * realism;
        }
      }
    }

    if (!this.handIkInitialized) {
      this.handIkSmoothedLocal.set(rawTargetX, rawTargetY, rawTargetZ);
      this.handIkVelLocal.set(0, 0, 0);
      this.handIkInitialized = true;
    } else {
      const [nx, vx] = stepCriticallyDamped1D(
        this.handIkSmoothedLocal.x,
        rawTargetX,
        this.handIkVelLocal.x,
        0.1,
        dt
      );
      const [ny, vy] = stepCriticallyDamped1D(
        this.handIkSmoothedLocal.y,
        rawTargetY,
        this.handIkVelLocal.y,
        0.1,
        dt
      );
      const [nz, vz] = stepCriticallyDamped1D(
        this.handIkSmoothedLocal.z,
        rawTargetZ,
        this.handIkVelLocal.z,
        0.1,
        dt
      );
      this.handIkSmoothedLocal.set(nx, ny, nz);
      this.handIkVelLocal.set(vx, vy, vz);
    }

    // Smooth blend weight in and out over 0.15s so hands ease seamlessly back to clip pose
    const maxWeightDelta = dt / 0.15;
    if (this.handIkWeight < desiredWeight) {
      this.handIkWeight = Math.min(desiredWeight, this.handIkWeight + maxWeightDelta);
    } else if (this.handIkWeight > desiredWeight) {
      this.handIkWeight = Math.max(desiredWeight, this.handIkWeight - maxWeightDelta);
    }

    if (this.handIkWeight <= 1e-4) return;

    const w = this.handIkWeight;
    const baseUpperL = this.clipPoseQuats.get(upperL) ?? upperL.quaternion;
    const baseUpperR = this.clipPoseQuats.get(upperR) ?? upperR.quaternion;

    if (this.currentAction === 'block') {
      const neededReach = THREE.MathUtils.clamp(this.handIkSmoothedLocal.y * 0.28, -0.08, 0.18);
      _quat.setFromAxisAngle(_AXIS_X, -neededReach);
      _quatB.copy(baseUpperL).multiply(_quat).normalize();
      shortestPathSlerp(upperL.quaternion, upperL.quaternion, _quatB, w);
      _quatB.copy(baseUpperR).multiply(_quat).normalize();
      shortestPathSlerp(upperR.quaternion, upperR.quaternion, _quatB, w);
      return;
    }

    const steerYaw = THREE.MathUtils.clamp(this.handIkSmoothedLocal.x * 0.24, -0.22, 0.22);
    const steerPitch = THREE.MathUtils.clamp(-this.handIkSmoothedLocal.y * 0.18, -0.24, 0.18);
    setQuatFromPitchYawRollAxes(_quat, steerPitch, steerYaw, 0);

    _quatB.copy(baseUpperL).multiply(_quat).normalize();
    shortestPathSlerp(upperL.quaternion, upperL.quaternion, _quatB, w);

    _quatB.copy(baseUpperR).multiply(_quat).normalize();
    shortestPathSlerp(upperR.quaternion, upperR.quaternion, _quatB, w);

    if (this.currentAction === 'set' && lowerL && lowerR) {
      const baseLowerL = this.clipPoseQuats.get(lowerL) ?? lowerL.quaternion;
      const baseLowerR = this.clipPoseQuats.get(lowerR) ?? lowerR.quaternion;
      _quat.setFromAxisAngle(_AXIS_X, steerPitch * 0.3);
      _quatB.copy(baseLowerL).multiply(_quat).normalize();
      shortestPathSlerp(lowerL.quaternion, lowerL.quaternion, _quatB, w);
      _quatB.copy(baseLowerR).multiply(_quat).normalize();
      shortestPathSlerp(lowerR.quaternion, lowerR.quaternion, _quatB, w);
    }
  }

  private applySecondaryMotionAndMorphs(dt: number, realism: number): void {
    const vy = this.context.vy ?? 0;
    const head = this.bones['head'];
    const spine2 = this.bones['spine_02'];

    const targetBounce = THREE.MathUtils.clamp(-vy * 0.035 * realism, -0.12, 0.12);
    const springForce = (targetBounce - this.hairBounceAngle) * 65 - this.hairBounceVel * 9;
    this.hairBounceVel += springForce * dt;
    this.hairBounceAngle += this.hairBounceVel * dt;

    if (head && Math.abs(this.hairBounceAngle) > 0.002) {
      head.quaternion
        .multiply(_quat.setFromAxisAngle(_AXIS_X, this.hairBounceAngle * 0.45))
        .normalize();
    }

    if (this.impactJiggleTimer > 0) {
      this.impactJiggleTimer = Math.max(0, this.impactJiggleTimer - dt);
      const jiggle =
        Math.sin(this.impactJiggleTimer * 44) * (this.impactJiggleTimer / 0.24) * 0.024 * realism;
      if (spine2) {
        spine2.quaternion
          .multiply(setQuatFromPitchYawRollAxes(_quat, jiggle, 0, jiggle * 0.5))
          .normalize();
      }
    }

    if (this.morphMeshes.length > 0) {
      const targetEffort =
        this.currentAction === 'spike' ||
        this.currentAction === 'dive' ||
        this.currentAction === 'block' ||
        this.currentAction === 'jump'
          ? 0.85 * realism
          : 0;
      const targetCelebrate = this.currentAction === 'celebrate' ? 0.9 * realism : 0;
      const targetFrustrated = this.currentAction === 'disappointed' ? 0.85 * realism : 0;

      const mDamp = 1 - Math.exp(-8 * dt);
      this.morphWeights[0] += (targetEffort - this.morphWeights[0]) * mDamp;
      this.morphWeights[1] += (targetCelebrate - this.morphWeights[1]) * mDamp;
      this.morphWeights[2] += (targetFrustrated - this.morphWeights[2]) * mDamp;

      for (const m of this.morphMeshes) {
        const inf = m.morphTargetInfluences;
        if (inf && inf.length >= 4) {
          inf[1] = this.morphWeights[0];
          inf[2] = this.morphWeights[1];
          inf[3] = this.morphWeights[2];
        }
      }
    }
  }

  private applyRootMotionAndFootPlanting(realism: number): void {
    const pelvis = this.bones['pelvis'];
    const footL = this.bones['foot_l'];
    const footR = this.bones['foot_r'];
    if (!pelvis) return;

    if (this.currentAction === 'approach' || this.currentAction === 'jump') {
      pelvis.position.z *= 1 - 0.85 * realism;
    }

    const athleteY = this.context.y ?? 0;
    if (athleteY <= 0.05 && footL && footR) {
      this.modelRoot.updateMatrixWorld(true);
      footL.getWorldPosition(_vecA);
      footR.getWorldPosition(_vecB);
      const minFootWorldY = Math.min(_vecA.y, _vecB.y);
      const soleFloorY = (this.context.athleteWorldPos?.y ?? 0) + 0.052;
      if (minFootWorldY < soleFloorY) {
        pelvis.position.y += (soleFloorY - minFootWorldY) * realism;
      }

      // IK foot leveling against floor/sand to eliminate toe-dip or sliding
      if (_vecA.y <= soleFloorY + 0.045) {
        _quat.setFromAxisAngle(_AXIS_X, 0.02 * realism);
        footL.quaternion.multiply(_quat).normalize();
      }
      if (_vecB.y <= soleFloorY + 0.045) {
        _quat.setFromAxisAngle(_AXIS_X, 0.02 * realism);
        footR.quaternion.multiply(_quat).normalize();
      }
    }
  }

  /**
   * Evaluates local quaternion swing-twist angles on `upperarm`, `lowerarm` (+ optional twist bone),
   * and `hand` for both arms; enforces `ARM_JOINT_LIMITS_DEG` + 60/40 forearm-hand twist distribution
   * when `jointLimits` is enabled; and populates `lastBoneRotations` (+ optional console debug log).
   */
  private enforceArmJointLimitsAndInspect(): void {
    const report: BoneRotationDebugEntry[] = [];
    const applyClamping = this.config.jointLimits;
    const lim = ARM_JOINT_LIMITS_DEG;

    for (const side of ['l', 'r'] as const) {
      const outSign = side === 'l' ? 1 : -1;
      const axes = this.limbAxes[side];

      const upperBone = this.bones[`upperarm_${side}`];
      const lowerBone = this.bones[`lowerarm_${side}`];
      const twistBone = this.bones[`lowerarm_twist_${side}`];
      const handBone = this.bones[`hand_${side}`];

      // ----------------------------------------------------------------------
      // 1. SHOULDER (`upperarm_l` / `upperarm_r`)
      // ----------------------------------------------------------------------
      if (upperBone) {
        const restQ = this.restQuats.get(upperBone) ?? upperBone.quaternion;
        _invRestQ.copy(restQ).invert();
        _quat.copy(_invRestQ).multiply(upperBone.quaternion).normalize();

        const rawTwistRad = decomposeSwingTwist(_quat, axes.upperShaft, _swingQ, _twistQ);
        const rawTwistDeg = rawTwistRad * RAD_TO_DEG;

        // Measure swung arm shaft vector in parent (clavicle/chest) space
        _vecA.copy(axes.upperShaft).applyQuaternion(_swingQ).normalize();
        const rawElevDeg =
          Math.acos(THREE.MathUtils.clamp(_vecA.dot(axes.upperShaft), -1, 1)) * RAD_TO_DEG;
        // Cross-body medial penetration (+deg when crossing inward across torso)
        const medialCrossDeg = Math.asin(THREE.MathUtils.clamp(-outSign * _vecA.x, -1, 1)) * RAD_TO_DEG;
        const backExtDeg = Math.asin(THREE.MathUtils.clamp(-_vecA.z, -1, 1)) * RAD_TO_DEG;

        const rawFlags: string[] = [];
        if (rawElevDeg > lim.shoulder.elevationMax + 0.05) rawFlags.push('shoulder_elev');
        if (medialCrossDeg > lim.shoulder.crossBodyAdductionMax + 0.05) rawFlags.push('torso_clip');
        if (backExtDeg > lim.shoulder.backExtensionMax + 0.05) rawFlags.push('behind_back');
        if (rawTwistDeg < lim.shoulder.twistMin - 0.05 || rawTwistDeg > lim.shoulder.twistMax + 0.05) {
          rawFlags.push('shoulder_twist');
        }

        let finalElevDeg = rawElevDeg;
        let finalSecondaryDeg = Math.max(medialCrossDeg, backExtDeg);
        let finalTwistDeg = rawTwistDeg;
        const postFlags: string[] = [];

        if (applyClamping) {
          // Clamp target arm direction vector so arm cannot pass through torso or behind back
          _vecB.copy(_vecA);
          const maxSinCross = Math.sin(lim.shoulder.crossBodyAdductionMax * DEG_TO_RAD);
          // Stricter anti-torso penetration when arm is down along ribcage (_vecB.y < 0.15)
          const torsoGuardSin =
            _vecB.y < 0.15
              ? THREE.MathUtils.lerp(0.05, maxSinCross, THREE.MathUtils.clamp((_vecB.y + 0.85) / 1.0, 0, 1))
              : maxSinCross;
          if (-outSign * _vecB.x > torsoGuardSin) {
            _vecB.x = -outSign * torsoGuardSin;
          }

          const maxSinBack = Math.sin(lim.shoulder.backExtensionMax * DEG_TO_RAD);
          if (-_vecB.z > maxSinBack) {
            _vecB.z = -maxSinBack;
          }

          if (_vecB.lengthSq() < 1e-5) {
            _vecB.copy(axes.upperShaft);
          } else {
            _vecB.normalize();
          }

          // Clamp maximum overhead cone angle (prevents 180° antipodal flip)
          const coneRad = Math.acos(THREE.MathUtils.clamp(_vecB.dot(axes.upperShaft), -1, 1));
          const maxConeRad = lim.shoulder.elevationMax * DEG_TO_RAD;
          _quatC.setFromUnitVectors(axes.upperShaft, _vecB);
          if (coneRad > maxConeRad && coneRad > 1e-5) {
            shortestPathSlerp(_quatC, _quatD.set(0, 0, 0, 1), _quatC, maxConeRad / coneRad);
          }

          const clampedTwistRad =
            THREE.MathUtils.clamp(rawTwistDeg, lim.shoulder.twistMin, lim.shoulder.twistMax) *
            DEG_TO_RAD;
          _twistQ.setFromAxisAngle(axes.upperShaft, clampedTwistRad);

          upperBone.quaternion.copy(restQ).multiply(_quatC).multiply(_twistQ).normalize();

          // Re-measure post-clamp
          _quat.copy(_invRestQ).multiply(upperBone.quaternion).normalize();
          finalTwistDeg = decomposeSwingTwist(_quat, axes.upperShaft, _swingQ, _twistQ) * RAD_TO_DEG;
          _vecC.copy(axes.upperShaft).applyQuaternion(_swingQ).normalize();
          finalElevDeg =
            Math.acos(THREE.MathUtils.clamp(_vecC.dot(axes.upperShaft), -1, 1)) * RAD_TO_DEG;
          const postCross = Math.asin(THREE.MathUtils.clamp(-outSign * _vecC.x, -1, 1)) * RAD_TO_DEG;
          const postBack = Math.asin(THREE.MathUtils.clamp(-_vecC.z, -1, 1)) * RAD_TO_DEG;
          finalSecondaryDeg = Math.max(postCross, postBack);

          if (finalElevDeg > lim.shoulder.elevationMax + 0.25) postFlags.push('shoulder_elev');
          if (postCross > lim.shoulder.crossBodyAdductionMax + 0.25) postFlags.push('torso_clip');
          if (postBack > lim.shoulder.backExtensionMax + 0.25) postFlags.push('behind_back');
          if (
            finalTwistDeg < lim.shoulder.twistMin - 0.25 ||
            finalTwistDeg > lim.shoulder.twistMax + 0.25
          ) {
            postFlags.push('shoulder_twist');
          }
        } else {
          postFlags.push(...rawFlags);
        }

        report.push({
          bone: `upperarm_${side}`,
          primaryDeg: Number(finalElevDeg.toFixed(1)),
          secondaryDeg: Number(finalSecondaryDeg.toFixed(1)),
          twistDeg: Number(finalTwistDeg.toFixed(1)),
          rawPrimaryDeg: Number(rawElevDeg.toFixed(1)),
          rawSecondaryDeg: Number(Math.max(medialCrossDeg, backExtDeg).toFixed(1)),
          rawTwistDeg: Number(rawTwistDeg.toFixed(1)),
          exceededLimit: postFlags.length > 0,
          clampedThisFrame: applyClamping && rawFlags.length > 0,
          flags: postFlags,
        });
      }

      // ----------------------------------------------------------------------
      // 2 & 3. FOREARM (`lowerarm_l/r` + twist bone) & WRIST (`hand_l/r`)
      // ----------------------------------------------------------------------
      if (lowerBone && handBone) {
        const restLowerQ = this.restQuats.get(lowerBone) ?? lowerBone.quaternion;
        const restHandQ = this.restQuats.get(handBone) ?? handBone.quaternion;

        // Decompose lowerarm relative to rest around forearmShaft
        _invRestQ.copy(restLowerQ).invert();
        _quat.copy(_invRestQ).multiply(lowerBone.quaternion).normalize();
        const rawLowerTwistRad = decomposeSwingTwist(_quat, axes.forearmShaft, _swingQ, _twistQ);

        // Optional rig twist bone contribution
        let rawTwistBoneRad = 0;
        if (twistBone) {
          const restTwistQ = this.restQuats.get(twistBone) ?? twistBone.quaternion;
          _invRestQ.copy(restTwistQ).invert();
          _quatB.copy(_invRestQ).multiply(twistBone.quaternion).normalize();
          rawTwistBoneRad = decomposeSwingTwist(_quatB, axes.forearmShaft, _quatC, _quatD);
        }

        // Extract elbow hinge flexion & non-hinge lateral bend from _swingQ
        const lowerSinHalf = Math.hypot(_swingQ.x, _swingQ.y, _swingQ.z);
        let rawElbowFlexDeg = 0;
        let rawElbowLateralDeg = 0;
        if (lowerSinHalf > 1e-6) {
          const swingAngDeg = 2 * Math.atan2(lowerSinHalf, _swingQ.w) * RAD_TO_DEG;
          _swingAxis.set(_swingQ.x / lowerSinHalf, _swingQ.y / lowerSinHalf, _swingQ.z / lowerSinHalf);
          // Flexion is negative rotation around hingeDevAxis (+X)
          rawElbowFlexDeg = -_swingAxis.dot(axes.hingeDevAxis) * swingAngDeg;
          rawElbowLateralDeg = _swingAxis.dot(axes.wristFlexAxis) * swingAngDeg;
        }

        // Decompose hand relative to rest around forearmShaft: q_hand_local = q_hand_twist * q_hand_swing
        // Note: decomposeSwingTwist computes q = swing * twist; to extract left-multiplied twist
        // (q = twist * swing <=> inv(q) = inv(swing) * inv(twist)), both share exact same axial atan2!
        _invRestQ.copy(restHandQ).invert();
        _quatB.copy(_invRestQ).multiply(handBone.quaternion).normalize();
        const rawHandTwistRad = decomposeSwingTwist(_quatB, axes.forearmShaft, _quatC, _handTwistQ);
        // Right-factor swing so q_hand_local = _handTwistQ * _handSwingQ:
        _quatD.copy(_handTwistQ).invert();
        _handSwingQ.copy(_quatD).multiply(_quatB).normalize();
        if (_handSwingQ.w < 0) {
          _handSwingQ.set(-_handSwingQ.x, -_handSwingQ.y, -_handSwingQ.z, -_handSwingQ.w);
        }

        const handSinHalf = Math.hypot(_handSwingQ.x, _handSwingQ.y, _handSwingQ.z);
        let rawWristFlexExtDeg = 0;
        let rawWristDevDeg = 0;
        if (handSinHalf > 1e-6) {
          const wSwingDeg = 2 * Math.atan2(handSinHalf, _handSwingQ.w) * RAD_TO_DEG;
          _swingAxis.set(
            _handSwingQ.x / handSinHalf,
            _handSwingQ.y / handSinHalf,
            _handSwingQ.z / handSinHalf
          );
          rawWristFlexExtDeg = -outSign * _swingAxis.dot(axes.wristFlexAxis) * wSwingDeg;
          rawWristDevDeg = _swingAxis.dot(axes.hingeDevAxis) * wSwingDeg;
        }

        const rawLowerTwistDeg = (rawLowerTwistRad + rawTwistBoneRad) * RAD_TO_DEG;
        const rawHandTwistDeg = rawHandTwistRad * RAD_TO_DEG;
        const rawCombinedTwistDeg = rawLowerTwistDeg + rawHandTwistDeg;

        const rawLowerFlags: string[] = [];
        if (rawElbowFlexDeg < lim.elbow.flexMin - 0.05 || rawElbowFlexDeg > lim.elbow.flexMax + 0.05) {
          rawLowerFlags.push('elbow_flex');
        }
        if (Math.abs(rawElbowLateralDeg) > 1.0) {
          rawLowerFlags.push('elbow_non_hinge');
        }
        if (
          rawCombinedTwistDeg < lim.forearmTwist.min - 0.05 ||
          rawCombinedTwistDeg > lim.forearmTwist.max + 0.05
        ) {
          rawLowerFlags.push('forearm_twist');
        }

        const rawHandFlags: string[] = [];
        if (
          rawWristFlexExtDeg < lim.wrist.flexExtMin - 0.05 ||
          rawWristFlexExtDeg > lim.wrist.flexExtMax + 0.05
        ) {
          rawHandFlags.push('wrist_flex_ext');
        }
        if (
          rawWristDevDeg < lim.wrist.sideToSideMin - 0.05 ||
          rawWristDevDeg > lim.wrist.sideToSideMax + 0.05
        ) {
          rawHandFlags.push('wrist_deviation');
        }
        if (
          rawCombinedTwistDeg < lim.forearmTwist.min - 0.05 ||
          rawCombinedTwistDeg > lim.forearmTwist.max + 0.05
        ) {
          rawHandFlags.push('forearm_twist');
        }

        let finalElbowFlexDeg = rawElbowFlexDeg;
        let finalElbowLateralDeg = rawElbowLateralDeg;
        let finalLowerTwistDeg = rawLowerTwistDeg;
        let finalWristFlexExtDeg = rawWristFlexExtDeg;
        let finalWristDevDeg = rawWristDevDeg;
        let finalHandTwistDeg = rawHandTwistDeg;
        let finalCombinedTwistDeg = rawCombinedTwistDeg;
        const postLowerFlags: string[] = [];
        const postHandFlags: string[] = [];

        if (applyClamping) {
          // 1. Clamp total forearm+hand pronation/supination twist to [-80°, +80°]
          //    and distribute 60% to forearm (or twist bone) and 40% to hand!
          const clampedTotalTwistDeg = THREE.MathUtils.clamp(
            rawCombinedTwistDeg,
            lim.forearmTwist.min,
            lim.forearmTwist.max
          );
          const forearmShareDeg = clampedTotalTwistDeg * lim.forearmTwist.forearmShare;
          const handShareDeg = clampedTotalTwistDeg * lim.forearmTwist.handShare;

          // 2. Clamp elbow strictly to 1-DOF hinge [0°, 145°] (zero lateral abduction)
          const clampedElbowFlexDeg = THREE.MathUtils.clamp(
            rawElbowFlexDeg,
            lim.elbow.flexMin,
            lim.elbow.flexMax
          );
          _quatC.setFromAxisAngle(axes.hingeDevAxis, -clampedElbowFlexDeg * DEG_TO_RAD);

          if (twistBone) {
            const restTwistQ = this.restQuats.get(twistBone) ?? twistBone.quaternion;
            lowerBone.quaternion.copy(restLowerQ).multiply(_quatC).normalize();
            _quatD.setFromAxisAngle(axes.forearmShaft, forearmShareDeg * DEG_TO_RAD);
            twistBone.quaternion.copy(restTwistQ).multiply(_quatD).normalize();
          } else {
            _quatD.setFromAxisAngle(axes.forearmShaft, forearmShareDeg * DEG_TO_RAD);
            lowerBone.quaternion.copy(restLowerQ).multiply(_quatC).multiply(_quatD).normalize();
          }

          // 3. Clamp wrist flexion/extension [-70°, +70°] and side-to-side [-30°, +30°]
          const clampedFlexDeg = THREE.MathUtils.clamp(
            rawWristFlexExtDeg,
            lim.wrist.flexExtMin,
            lim.wrist.flexExtMax
          );
          const clampedDevDeg = THREE.MathUtils.clamp(
            rawWristDevDeg,
            lim.wrist.sideToSideMin,
            lim.wrist.sideToSideMax
          );

          const flexRad = -outSign * clampedFlexDeg * DEG_TO_RAD;
          const devRad = clampedDevDeg * DEG_TO_RAD;
          const swingMagRad = Math.hypot(flexRad, devRad);
          if (swingMagRad > 1e-6) {
            _swingAxis
              .copy(axes.wristFlexAxis)
              .multiplyScalar(flexRad / swingMagRad)
              .addScaledVector(axes.hingeDevAxis, devRad / swingMagRad)
              .normalize();
            _handSwingQ.setFromAxisAngle(_swingAxis, swingMagRad);
          } else {
            _handSwingQ.set(0, 0, 0, 1);
          }

          _handTwistQ.setFromAxisAngle(axes.forearmShaft, handShareDeg * DEG_TO_RAD);
          handBone.quaternion
            .copy(restHandQ)
            .multiply(_handTwistQ)
            .multiply(_handSwingQ)
            .normalize();

          finalElbowFlexDeg = clampedElbowFlexDeg;
          finalElbowLateralDeg = 0;
          finalLowerTwistDeg = forearmShareDeg;
          finalWristFlexExtDeg = clampedFlexDeg;
          finalWristDevDeg = clampedDevDeg;
          finalHandTwistDeg = handShareDeg;
          finalCombinedTwistDeg = clampedTotalTwistDeg;

          if (
            finalElbowFlexDeg < lim.elbow.flexMin - 0.1 ||
            finalElbowFlexDeg > lim.elbow.flexMax + 0.1
          ) {
            postLowerFlags.push('elbow_flex');
          }
          if (
            finalWristFlexExtDeg < lim.wrist.flexExtMin - 0.1 ||
            finalWristFlexExtDeg > lim.wrist.flexExtMax + 0.1
          ) {
            postHandFlags.push('wrist_flex_ext');
          }
          if (
            finalWristDevDeg < lim.wrist.sideToSideMin - 0.1 ||
            finalWristDevDeg > lim.wrist.sideToSideMax + 0.1
          ) {
            postHandFlags.push('wrist_deviation');
          }
          if (
            finalCombinedTwistDeg < lim.forearmTwist.min - 0.1 ||
            finalCombinedTwistDeg > lim.forearmTwist.max + 0.1
          ) {
            postLowerFlags.push('forearm_twist');
            postHandFlags.push('forearm_twist');
          }
        } else {
          postLowerFlags.push(...rawLowerFlags);
          postHandFlags.push(...rawHandFlags);
        }

        report.push({
          bone: `lowerarm_${side}`,
          primaryDeg: Number(finalElbowFlexDeg.toFixed(1)),
          secondaryDeg: Number(finalElbowLateralDeg.toFixed(1)),
          twistDeg: Number(finalLowerTwistDeg.toFixed(1)),
          combinedForearmTwistDeg: Number(finalCombinedTwistDeg.toFixed(1)),
          rawPrimaryDeg: Number(rawElbowFlexDeg.toFixed(1)),
          rawSecondaryDeg: Number(rawElbowLateralDeg.toFixed(1)),
          rawTwistDeg: Number(rawLowerTwistDeg.toFixed(1)),
          exceededLimit: postLowerFlags.length > 0,
          clampedThisFrame: applyClamping && rawLowerFlags.length > 0,
          flags: postLowerFlags,
        });

        report.push({
          bone: `hand_${side}`,
          primaryDeg: Number(finalWristFlexExtDeg.toFixed(1)),
          secondaryDeg: Number(finalWristDevDeg.toFixed(1)),
          twistDeg: Number(finalHandTwistDeg.toFixed(1)),
          combinedForearmTwistDeg: Number(finalCombinedTwistDeg.toFixed(1)),
          rawPrimaryDeg: Number(rawWristFlexExtDeg.toFixed(1)),
          rawSecondaryDeg: Number(rawWristDevDeg.toFixed(1)),
          rawTwistDeg: Number(rawHandTwistDeg.toFixed(1)),
          exceededLimit: postHandFlags.length > 0,
          clampedThisFrame: applyClamping && rawHandFlags.length > 0,
          flags: postHandFlags,
        });
      }
    }

    this.lastBoneRotations = report;

    if (this.config.debugLogBoneRotations && report.length > 0) {
      const summary = report
        .map((r) => {
          const tag = r.exceededLimit
            ? ` [LIMIT EXCEEDED: ${r.flags.join(',')}]`
            : r.clampedThisFrame
            ? ' [CLAMPED]'
            : '';
          return `${r.bone}(p=${r.primaryDeg}°, s=${r.secondaryDeg}°, tw=${r.twistDeg}°${tag})`;
        })
        .join(' | ');
      console.debug(`[GLTFAnimationController][${this.activeShowcaseId}] ${summary}`);
    }
  }

  public syncFromGameState(state: GameStateAnimationInput, dt: number): void {
    const horizSpeed = Math.hypot(state.vx ?? 0, state.vz ?? 0);
    const inRally =
      state.rallyPhase === RallyPhase.IN_PLAY || state.rallyPhase === RallyPhase.SERVE_TOSS;

    this.setContext({
      ballWorldPos: state.ballWorldPos,
      athleteWorldPos: state.athleteWorldPos,
      vx: state.vx,
      vy: state.vy,
      vz: state.vz,
      y: state.y,
      facingYaw: state.facingYaw,
      inRally,
      playerSpec: state.playerSpec,
      expression: state.expression,
    });

    const desiredAction = mapPoseStateToAction(state.pose, state.rallyPhase, horizSpeed);
    const desiredSpeed = getActionSpeed(desiredAction, state.playerSpec ?? null);

    const cadenceSpeed =
      desiredAction === 'approach'
        ? THREE.MathUtils.clamp(desiredSpeed * (0.82 + horizSpeed * 0.06), 0.85, 1.35)
        : desiredSpeed;

    this.play(desiredAction, { speed: cadenceSpeed });
    this.update(dt);
  }

  public step(dt: number, loopAllInStudio: boolean = false): void {
    if (loopAllInStudio && this.activeAnimAction && this.activeAnimAction.loop !== THREE.LoopRepeat) {
      this.activeAnimAction.setLoop(THREE.LoopRepeat, Infinity);
      this.activeAnimAction.clampWhenFinished = false;
      this.currentIsLooping = true;
    }
    this.update(dt);
  }

  public seekNormalized(progress01: number): void {
    if (!this.activeAnimAction) return;
    const clip = this.activeAnimAction.getClip();
    const clamped = THREE.MathUtils.clamp(progress01, 0, 0.9999);
    this.activeAnimAction.paused = false;
    this.activeAnimAction.enabled = true;
    this.activeAnimAction.setEffectiveWeight(1);
    this.activeAnimAction.play();
    this.activeAnimAction.time = clamped * clip.duration;
    this.resetProceduralBonesToRest();
    this.mixer.update(0);
    this.snapshotClipPoseQuats();
    this.enforceArmJointLimitsAndInspect();
  }

  public getDiagnostics(): AnimationControllerDiagnostics {
    const meta = VOLLEYBALL_CLIP_CATALOG[this.activeShowcaseId] ?? VOLLEYBALL_CLIP_CATALOG.idle;
    const clip = this.activeAnimAction?.getClip();
    const duration = Math.max(0.001, clip?.duration ?? meta.duration);
    const rawTime = this.activeAnimAction ? this.activeAnimAction.time : 0;
    const clipTime = this.currentIsLooping ? rawTime % duration : Math.min(duration, rawTime);

    return {
      activeClipId: this.activeShowcaseId,
      currentAction: this.currentAction,
      previousAction: this.previousAction,
      clipLabel: meta.label,
      category: meta.category,
      clipTime: Math.max(0, clipTime),
      clipDuration: duration,
      normalizedProgress: THREE.MathUtils.clamp(clipTime / duration, 0, 1),
      timeScale: this.activeAnimAction?.getEffectiveTimeScale() ?? 1,
      trackCount: clip?.tracks.length ?? 0,
      totalClips: this.clips.length,
      missingClips: this.getMissingClipWarnings(),
      handIkWeight: Number(this.handIkWeight.toFixed(3)),
      usedForearmTwistBones: this.usedForearmTwistBones,
      boneRotations: this.lastBoneRotations,
    };
  }

  public dispose(): void {
    this.mixer.removeEventListener('finished', this.onMixerFinished);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.modelRoot);
    this.actionCache.clear();
    this.clipPoseQuats.clear();
    this.queuedReaction = null;
    this.pendingOnComplete = undefined;
  }
}

export { GLTFAnimationController as GLTFVolleyballAnimationController };
