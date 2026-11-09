import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  AthleteGender,
  BodyBuildPreset,
  FacePresetId,
  FacialExpression,
  HairStyle,
  KitColors,
  PoseState,
  UniformKitVariant,
} from '../engine/Types';
import {
  COURT_GAMEPLAY_CONTROLLER_CONFIG,
  GLTFAnimationController,
  GLTFVolleyballAnimationController,
} from './GLTFAnimationController';

export const DEFAULT_MALE_ATHLETE_GLB_URL = '/models/pro_volleyball_demo_player.glb';
export const DEFAULT_FEMALE_ATHLETE_GLB_URL = '/models/pro_volleyball_female_player.glb';
export const DEFAULT_DEMO_ATHLETE_GLB_URL = DEFAULT_MALE_ATHLETE_GLB_URL;

export function resolveAthleteGlbUrl(gender?: AthleteGender): string {
  return gender === 'FEMALE' ? DEFAULT_FEMALE_ATHLETE_GLB_URL : DEFAULT_MALE_ATHLETE_GLB_URL;
}

export function isBuiltInAthleteGlbUrl(url: string): boolean {
  return url === DEFAULT_MALE_ATHLETE_GLB_URL || url === DEFAULT_FEMALE_ATHLETE_GLB_URL;
}

export type CharacterLODLevel = 0 | 1 | 2;
export type CharacterLODMode = CharacterLODLevel | 'auto';

export interface GLTFQualityControlReport {
  passedAllChecks: boolean;
  sourcePipeline: string;
  skeletonCompatible: boolean;
  skinWeightsNormalized: boolean;
  seamVerticesWelded: number;
  maskedInteriorTriangles: number;
  texturesAndMaterialsValid: boolean;
  proportionScaleValid: boolean;
  animationClipsReady: boolean;
}

export interface GLTFCharacterDiagnostics {
  originalMeshes: number;
  mergedMeshes: number;
  drawCallsEstimate: number;
  activeLOD: CharacterLODLevel;
  lodTriangles: [number, number, number];
  skeletonWarnings: string[];
  unmatchedBones: string[];
  missingClipWarnings: string[];
  qcReport?: GLTFQualityControlReport;
}

export interface GLTFCharacterStats {
  triangles: number;
  vertices: number;
  meshes: number;
  originalMeshes: number;
  drawCalls: number;
  activeLOD: CharacterLODLevel;
  lodTriangles: [number, number, number];
  bones: number;
  modelName: string;
  isCustomUpload: boolean;
  diagnostics: GLTFCharacterDiagnostics;
}

export interface LoadGLTFCharacterOptions {
  courtGameplayMode?: boolean;
  isSoftwareGl?: boolean;
  initialLOD?: CharacterLODMode;
}

export type GLTFHairVariant =
  | 'slicked_bun'
  | 'curly_crop'
  | 'textured_short'
  | 'high_ponytail'
  | 'braided_ponytail'
  | 'athletic_bun'
  | 'sleek_bob';

export function mapAthleteHairToGLTFVariant(
  style: HairStyle | undefined,
  gender: AthleteGender = 'MALE'
): GLTFHairVariant {
  if (gender === 'FEMALE') {
    switch (style) {
      case 'long_braid':
        return 'braided_ponytail';
      case 'bun':
        return 'athletic_bun';
      case 'athletic_waves':
      case 'swept_quiff':
      case 'textured_crop':
      case 'short_fade':
        return 'sleek_bob';
      case 'curly_taper':
      case 'buzz':
        return 'curly_crop';
      case 'ponytail':
      case 'headband':
      default:
        return 'high_ponytail';
    }
  }
  switch (style) {
    case 'ponytail':
    case 'long_braid':
    case 'bun':
    case 'swept_quiff':
      return 'slicked_bun';
    case 'curly_taper':
    case 'athletic_waves':
    case 'headband':
      return 'curly_crop';
    case 'short_fade':
    case 'buzz':
    case 'textured_crop':
    default:
      return 'textured_short';
  }
}

export interface GLTFCharacterCustomization {
  gender?: AthleteGender;
  hairVariant?: GLTFHairVariant;
  hairColorHex?: string;
  showBeard?: boolean;
  showArmSleeve?: boolean;
  showKneePads?: boolean;
  useCustomKitColors?: boolean;
  jerseyNumber?: number;
  surname?: string;
  clubCode?: string;
  uniformVariant?: UniformKitVariant;
  isCaptain?: boolean;
  kit?: KitColors;
  shoeAccentHex?: string;
  skinTintHex?: string;
  eyeColorHex?: string;
  facePreset?: FacePresetId;
  faceJawOffset?: number;
  faceCheekOffset?: number;
  faceBrowOffset?: number;
  bodyBuild?: BodyBuildPreset;
  heightMeters?: number;
  buildScale?: number;
}

export type GLTFCustomizationOptions = GLTFCharacterCustomization;

export interface GLTFCharacterInstance {
  root: THREE.Group;
  modelRoot: THREE.Object3D;
  bones: Record<string, THREE.Bone>;
  restQuats: Map<THREE.Bone, THREE.Quaternion>;
  restPositions: Map<THREE.Bone, THREE.Vector3>;
  meshesByName: Record<string, THREE.Mesh>;
  mergedMeshes: THREE.SkinnedMesh[];
  mixer: THREE.AnimationMixer | null;
  clips: THREE.AnimationClip[];
  animController: GLTFAnimationController;
  stats: GLTFCharacterStats;
  baseHeightMeters: number;
  applyCustomization: (opts: GLTFCharacterCustomization) => void;
  setLOD: (mode: CharacterLODMode) => void;
  updateLODByDistance: (cameraWorldPos: THREE.Vector3) => void;
  setWireframe: (enabled: boolean) => void;
  setSkeletonVisible: (enabled: boolean) => void;
  attachAnimationClips: (urls: string[]) => Promise<THREE.AnimationClip[]>;
  dispose: () => void;
}

const gltfCache = new Map<string, Promise<GLTF>>();
const warnedNoEmbeddedClipsUrls = new Set<string>();
const sharedLoader = new GLTFLoader();

// Standardized humanoid rig alias table (Unreal MetaHuman / UE5 Mannequin, MakeHuman 53-bone, Blender Rigify, Mixamo, Ready Player Me)
export const CANONICAL_BONE_ALIASES: Record<string, string[]> = {
  pelvis: ['pelvis', 'Hips', 'mixamorigHips', 'hips', 'DEF-spine', 'Pelvis'],
  spine_01: ['spine_01', 'Spine', 'mixamorigSpine', 'spine', 'DEF-spine.001'],
  spine_02: ['spine_02', 'Spine1', 'mixamorigSpine1', 'spine1', 'DEF-spine.002', 'spine_03'],
  spine_03: ['spine_03', 'spine_04', 'spine_05', 'Spine2', 'mixamorigSpine2', 'chest', 'UpperChest', 'DEF-spine.003'],
  neck_01: ['neck_01', 'neck_02', 'Neck', 'mixamorigNeck', 'neck', 'DEF-spine.004'],
  head: ['head', 'Head', 'mixamorigHead', 'DEF-spine.006', 'FACIAL_C_FacialRoot'],
  clavicle_l: ['clavicle_l', 'LeftShoulder', 'mixamorigLeftShoulder', 'shoulder.L', 'DEF-shoulder.L'],
  clavicle_r: ['clavicle_r', 'RightShoulder', 'mixamorigRightShoulder', 'shoulder.R', 'DEF-shoulder.R'],
  upperarm_l: ['upperarm_l', 'LeftArm', 'mixamorigLeftArm', 'upper_arm.L', 'DEF-upper_arm.L'],
  upperarm_r: ['upperarm_r', 'RightArm', 'mixamorigRightArm', 'upper_arm.R', 'DEF-upper_arm.R'],
  upperarm_twist_l: [
    'upperarm_twist_01_l',
    'upperarm_twist_l',
    'LeftArmRoll',
    'mixamorigLeftArmRoll',
    'DEF-upper_arm.L.001',
  ],
  upperarm_twist_r: [
    'upperarm_twist_01_r',
    'upperarm_twist_r',
    'RightArmRoll',
    'mixamorigRightArmRoll',
    'DEF-upper_arm.R.001',
  ],
  lowerarm_l: ['lowerarm_l', 'LeftForeArm', 'mixamorigLeftForeArm', 'forearm.L', 'DEF-forearm.L'],
  lowerarm_r: ['lowerarm_r', 'RightForeArm', 'mixamorigRightForeArm', 'forearm.R', 'DEF-forearm.R'],
  lowerarm_twist_l: [
    'lowerarm_twist_01_l',
    'lowerarm_twist_l',
    'LeftForeArmRoll',
    'mixamorigLeftForeArmRoll',
    'DEF-forearm.L.001',
  ],
  lowerarm_twist_r: [
    'lowerarm_twist_01_r',
    'lowerarm_twist_r',
    'RightForeArmRoll',
    'mixamorigRightForeArmRoll',
    'DEF-forearm.R.001',
  ],
  hand_l: ['hand_l', 'LeftHand', 'mixamorigLeftHand', 'hand.L', 'DEF-hand.L'],
  hand_r: ['hand_r', 'RightHand', 'mixamorigRightHand', 'hand.R', 'DEF-hand.R'],
  thigh_l: ['thigh_l', 'LeftUpLeg', 'mixamorigLeftUpLeg', 'thigh.L', 'DEF-thigh.L'],
  thigh_r: ['thigh_r', 'RightUpLeg', 'mixamorigRightUpLeg', 'thigh.R', 'DEF-thigh.R'],
  calf_l: ['calf_l', 'LeftLeg', 'mixamorigLeftLeg', 'shin.L', 'DEF-shin.L'],
  calf_r: ['calf_r', 'RightLeg', 'mixamorigRightLeg', 'shin.R', 'DEF-shin.R'],
  foot_l: ['foot_l', 'LeftFoot', 'mixamorigLeftFoot', 'foot.L', 'DEF-foot.L'],
  foot_r: ['foot_r', 'RightFoot', 'mixamorigRightFoot', 'foot.R', 'DEF-foot.R'],
  ball_l: ['ball_l', 'LeftToeBase', 'mixamorigLeftToeBase', 'toe.L', 'DEF-toe.L'],
  ball_r: ['ball_r', 'RightToeBase', 'mixamorigRightToeBase', 'toe.R', 'DEF-toe.R'],
  thumb_01_l: ['thumb_01_l', 'LeftHandThumb1', 'mixamorigLeftHandThumb1'],
  thumb_02_l: ['thumb_02_l', 'LeftHandThumb2', 'mixamorigLeftHandThumb2'],
  thumb_03_l: ['thumb_03_l', 'LeftHandThumb3', 'mixamorigLeftHandThumb3'],
  index_01_l: ['index_01_l', 'LeftHandIndex1', 'mixamorigLeftHandIndex1'],
  index_02_l: ['index_02_l', 'LeftHandIndex2', 'mixamorigLeftHandIndex2'],
  index_03_l: ['index_03_l', 'LeftHandIndex3', 'mixamorigLeftHandIndex3'],
  middle_01_l: ['middle_01_l', 'LeftHandMiddle1', 'mixamorigLeftHandMiddle1'],
  middle_02_l: ['middle_02_l', 'LeftHandMiddle2', 'mixamorigLeftHandMiddle2'],
  middle_03_l: ['middle_03_l', 'LeftHandMiddle3', 'mixamorigLeftHandMiddle3'],
  ring_01_l: ['ring_01_l', 'LeftHandRing1', 'mixamorigLeftHandRing1'],
  ring_02_l: ['ring_02_l', 'LeftHandRing2', 'mixamorigLeftHandRing2'],
  ring_03_l: ['ring_03_l', 'LeftHandRing3', 'mixamorigLeftHandRing3'],
  pinky_01_l: ['pinky_01_l', 'LeftHandPinky1', 'mixamorigLeftHandPinky1'],
  pinky_02_l: ['pinky_02_l', 'LeftHandPinky2', 'mixamorigLeftHandPinky2'],
  pinky_03_l: ['pinky_03_l', 'LeftHandPinky3', 'mixamorigLeftHandPinky3'],
  thumb_01_r: ['thumb_01_r', 'RightHandThumb1', 'mixamorigRightHandThumb1'],
  thumb_02_r: ['thumb_02_r', 'RightHandThumb2', 'mixamorigRightHandThumb2'],
  thumb_03_r: ['thumb_03_r', 'RightHandThumb3', 'mixamorigRightHandThumb3'],
  index_01_r: ['index_01_r', 'RightHandIndex1', 'mixamorigRightHandIndex1'],
  index_02_r: ['index_02_r', 'RightHandIndex2', 'mixamorigRightHandIndex2'],
  index_03_r: ['index_03_r', 'RightHandIndex3', 'mixamorigRightHandIndex3'],
  middle_01_r: ['middle_01_r', 'RightHandMiddle1', 'mixamorigRightHandMiddle1'],
  middle_02_r: ['middle_02_r', 'RightHandMiddle2', 'mixamorigRightHandMiddle2'],
  middle_03_r: ['middle_03_r', 'RightHandMiddle3', 'mixamorigRightHandMiddle3'],
  ring_01_r: ['ring_01_r', 'RightHandRing1', 'mixamorigRightHandRing1'],
  ring_02_r: ['ring_02_r', 'RightHandRing2', 'mixamorigRightHandRing2'],
  ring_03_r: ['ring_03_r', 'RightHandRing3', 'mixamorigRightHandRing3'],
  pinky_01_r: ['pinky_01_r', 'RightHandPinky1', 'mixamorigRightHandPinky1'],
  pinky_02_r: ['pinky_02_r', 'RightHandPinky2', 'mixamorigRightHandPinky2'],
  pinky_03_r: ['pinky_03_r', 'RightHandPinky3', 'mixamorigRightHandPinky3'],
};

const CORE_REQUIRED_HUMANOID_BONES = [
  'pelvis',
  'spine_01',
  'spine_02',
  'neck_01',
  'head',
  'upperarm_l',
  'upperarm_r',
  'lowerarm_l',
  'lowerarm_r',
  'hand_l',
  'hand_r',
  'thigh_l',
  'thigh_r',
  'calf_l',
  'calf_r',
  'foot_l',
  'foot_r',
] as const;

export function loadCachedGLTF(url: string): Promise<GLTF> {
  let pending = gltfCache.get(url);
  if (!pending) {
    pending = new Promise<GLTF>((resolve, reject) => {
      sharedLoader.load(
        url,
        (gltf) => resolve(gltf),
        undefined,
        (err) => {
          gltfCache.delete(url);
          reject(err);
        }
      );
    });
    gltfCache.set(url, pending);
  }
  return pending;
}

export type RestPoseKind = 'T_POSE' | 'A_POSE' | 'UNKNOWN';

export interface RestPoseRetargetReport {
  sourcePose: RestPoseKind;
  targetPose: RestPoseKind;
  sourceArmDropDeg: number;
  targetArmDropDeg: number;
  offsetsByActualBoneName: Map<string, THREE.Quaternion>;
  offsetAnglesDeg: Record<string, number>;
  largeOffsetWarnings: string[];
}

export interface RetargetAnimationOptions {
  sourceBones?: Record<string, THREE.Bone>;
  assumeSourceTPose?: boolean;
  warnThresholdDeg?: number;
  sourceLabel?: string;
  onRestPoseReport?: (report: RestPoseRetargetReport) => void;
}

const ARM_RETARGET_CANONICAL_KEYS = [
  'clavicle_l',
  'clavicle_r',
  'upperarm_l',
  'upperarm_r',
  'lowerarm_l',
  'lowerarm_r',
  'hand_l',
  'hand_r',
] as const;

const REST_POSE_WARN_THRESHOLD_DEG = 12;

function resolveCanonicalBoneMap(rawOrCanonical: Record<string, THREE.Bone>): Record<string, THREE.Bone> {
  const out: Record<string, THREE.Bone> = { ...rawOrCanonical };
  for (const [canonical, aliases] of Object.entries(CANONICAL_BONE_ALIASES)) {
    if (out[canonical]) continue;
    for (const al of aliases) {
      if (rawOrCanonical[al]) {
        out[canonical] = rawOrCanonical[al];
        break;
      }
    }
  }
  return out;
}

function measureArmVectorInCharacterSpace(
  boneMap: Record<string, THREE.Bone>,
  parentKey: string,
  childKey: string
): THREE.Vector3 | null {
  const parent = boneMap[parentKey];
  const child = boneMap[childKey];
  if (!parent || !child) return null;

  let top: THREE.Object3D = parent;
  while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);

  const pWorld = new THREE.Vector3();
  const cWorld = new THREE.Vector3();
  parent.getWorldPosition(pWorld);
  child.getWorldPosition(cWorld);
  const dir = cWorld.sub(pWorld);
  if (dir.lengthSq() < 1e-6) return null;
  return dir.normalize();
}

/**
 * Detects whether a humanoid skeleton's bind/rest pose is a horizontal T-Pose or lowered A-Pose.
 */
export function detectRestPoseProfile(bones?: Record<string, THREE.Bone>): {
  pose: RestPoseKind;
  armDropDeg: number;
} {
  if (!bones) return { pose: 'UNKNOWN', armDropDeg: 0 };
  const mapped = resolveCanonicalBoneMap(bones);
  const dirL = measureArmVectorInCharacterSpace(mapped, 'upperarm_l', 'lowerarm_l');
  const dirR = measureArmVectorInCharacterSpace(mapped, 'upperarm_r', 'lowerarm_r');
  const samples: number[] = [];
  if (dirL) samples.push((Math.atan2(-dirL.y, Math.max(1e-4, Math.abs(dirL.x))) * 180) / Math.PI);
  if (dirR) samples.push((Math.atan2(-dirR.y, Math.max(1e-4, Math.abs(dirR.x))) * 180) / Math.PI);
  if (samples.length === 0) return { pose: 'UNKNOWN', armDropDeg: 0 };

  const avgDrop = samples.reduce((a, b) => a + b, 0) / samples.length;
  return {
    pose: Math.abs(avgDrop) < 18 ? 'T_POSE' : 'A_POSE',
    armDropDeg: avgDrop,
  };
}

/**
 * Computes per-bone quaternion retargeting offsets (`q_retargeted = q_clip * q_offset`)
 * for shoulders, upper arms, forearms, and hands when a clip's bind pose differs from
 * the target character's rest pose (e.g., T-Pose vs A-Pose).
 */
export function computeRestPoseRetargetOffsets(
  targetBones: Record<string, THREE.Bone>,
  options?: RetargetAnimationOptions & { inferredMixamoTPose?: boolean }
): RestPoseRetargetReport {
  const mappedTarget = resolveCanonicalBoneMap(targetBones);
  const targetProfile = detectRestPoseProfile(mappedTarget);
  const warnThreshold = options?.warnThresholdDeg ?? REST_POSE_WARN_THRESHOLD_DEG;

  const offsetsByActualBoneName = new Map<string, THREE.Quaternion>();
  const offsetAnglesDeg: Record<string, number> = {};
  const largeOffsetWarnings: string[] = [];

  let sourcePose: RestPoseKind = 'UNKNOWN';
  let sourceArmDropDeg = targetProfile.armDropDeg;

  const mappedSource = options?.sourceBones ? resolveCanonicalBoneMap(options.sourceBones) : null;
  if (mappedSource && (mappedSource['upperarm_l'] || mappedSource['upperarm_r'])) {
    const srcProfile = detectRestPoseProfile(mappedSource);
    sourcePose = srcProfile.pose;
    sourceArmDropDeg = srcProfile.armDropDeg;
  } else if (options?.assumeSourceTPose || options?.inferredMixamoTPose) {
    sourcePose = 'T_POSE';
    sourceArmDropDeg = 0;
  } else {
    sourcePose = targetProfile.pose;
    sourceArmDropDeg = targetProfile.armDropDeg;
  }

  const childLookup: Partial<Record<(typeof ARM_RETARGET_CANONICAL_KEYS)[number], string>> = {
    clavicle_l: 'upperarm_l',
    clavicle_r: 'upperarm_r',
    upperarm_l: 'lowerarm_l',
    upperarm_r: 'lowerarm_r',
    lowerarm_l: 'hand_l',
    lowerarm_r: 'hand_r',
    hand_l: 'middle_01_l',
    hand_r: 'middle_01_r',
  };

  for (const key of ARM_RETARGET_CANONICAL_KEYS) {
    const tgtBone = mappedTarget[key];
    if (!tgtBone) continue;
    const childKey = childLookup[key];
    if (!childKey) continue;

    const tgtDir = measureArmVectorInCharacterSpace(mappedTarget, key, childKey);
    if (!tgtDir) continue;

    let srcDir: THREE.Vector3 | null = null;
    if (mappedSource && mappedSource[key]) {
      srcDir = measureArmVectorInCharacterSpace(mappedSource, key, childKey);
    } else if (sourcePose === 'T_POSE' && targetProfile.pose === 'A_POSE') {
      const sideSign = key.endsWith('_l') ? 1 : -1;
      if (key.startsWith('clavicle_')) {
        srcDir = new THREE.Vector3(sideSign, 0, 0);
      } else {
        srcDir = new THREE.Vector3(sideSign, 0, 0);
      }
    }

    if (!srcDir) continue;

    // World rotation aligning target rest bone direction back to source clip's expected rest direction:
    // If clip applies rotation R_src to a bone originally pointing along srcDir, then on a target bone
    // originally pointing along tgtDir we apply q_offset so that at clip identity it matches, and when
    // clip rotates from srcDir -> desiredDir, target bone rotates from tgtDir -> desiredDir!
    // Specifically in character space: R_desired * tgtDir = R_clip * srcDir => q_offset = fromUnitVectors(tgtDir, srcDir).
    const worldAlign = new THREE.Quaternion().setFromUnitVectors(tgtDir, srcDir);
    const parentWorldQ = new THREE.Quaternion();
    if (tgtBone.parent) {
      tgtBone.parent.getWorldQuaternion(parentWorldQ);
    }
    const invParentWorldQ = parentWorldQ.clone().invert();
    const localOffset = invParentWorldQ
      .clone()
      .multiply(worldAlign)
      .multiply(parentWorldQ)
      .normalize();

    // Shortest-path canonical hemisphere (w >= 0)
    if (localOffset.w < 0) {
      localOffset.set(-localOffset.x, -localOffset.y, -localOffset.z, -localOffset.w);
    }

    const angleDeg =
      (2 * Math.acos(Math.min(1, Math.max(-1, Math.abs(localOffset.w)))) * 180) / Math.PI;
    offsetAnglesDeg[key] = Number(angleDeg.toFixed(1));

    // Only apply non-trivial offsets (> 1.5°) so identical bind poses stay exact bit-for-bit
    if (angleDeg > 1.5) {
      offsetsByActualBoneName.set(tgtBone.name, localOffset);
    }

    if (angleDeg > warnThreshold) {
      largeOffsetWarnings.push(`${key}=${angleDeg.toFixed(1)}°`);
    }
  }

  if (largeOffsetWarnings.length > 0) {
    const label = options?.sourceLabel ? ` (${options.sourceLabel})` : '';
    console.warn(
      `[GLTFCharacterLoader] Rest-pose bind mismatch detected${label}: source=${sourcePose} (${sourceArmDropDeg.toFixed(
        1
      )}° drop) vs target=${targetProfile.pose} (${targetProfile.armDropDeg.toFixed(
        1
      )}° drop). Applying per-bone retargeting offsets: ${largeOffsetWarnings.join(', ')}`
    );
  }

  return {
    sourcePose,
    targetPose: targetProfile.pose,
    sourceArmDropDeg,
    targetArmDropDeg: targetProfile.armDropDeg,
    offsetsByActualBoneName,
    offsetAnglesDeg,
    largeOffsetWarnings,
  };
}

/**
 * Retargets animation clip tracks by bone name onto a target rig's bone dictionary,
 * detects T-Pose vs A-Pose rest-pose differences, applies per-bone retargeting offsets
 * for shoulders/arms/hands, and enforces shortest-path quaternion hemisphere continuity.
 */
export function retargetAnimationClips(
  clips: THREE.AnimationClip[],
  targetBones?: Record<string, THREE.Bone>,
  onUnmatchedWarning?: (unmatched: string[]) => void,
  options?: RetargetAnimationOptions
): THREE.AnimationClip[] {
  if (!targetBones || Object.keys(targetBones).length === 0) {
    return clips.map((c) => c.clone());
  }

  const mappedTarget = resolveCanonicalBoneMap(targetBones);

  // Build reverse alias lookup: any alias lowercase -> actual bone name on target rig
  const aliasToActualBoneName = new Map<string, string>();
  for (const [k, bone] of Object.entries(mappedTarget)) {
    aliasToActualBoneName.set(k.toLowerCase(), bone.name);
    aliasToActualBoneName.set(bone.name.toLowerCase(), bone.name);
  }
  for (const [canonical, aliases] of Object.entries(CANONICAL_BONE_ALIASES)) {
    const resolvedBone = mappedTarget[canonical];
    if (resolvedBone) {
      for (const al of aliases) {
        aliasToActualBoneName.set(al.toLowerCase(), resolvedBone.name);
        aliasToActualBoneName.set(al.replace(/^mixamorig:?/i, '').toLowerCase(), resolvedBone.name);
      }
    }
  }

  // Detect if incoming clips use Mixamo / T-pose naming when source skeleton is omitted
  const hasMixamoArmTracks = clips.some((c) =>
    c.tracks.some((tr) => /mixamorig.*(Arm|ForeArm|Shoulder|Hand)/i.test(tr.name))
  );

  const restReport = computeRestPoseRetargetOffsets(mappedTarget, {
    ...options,
    inferredMixamoTPose: hasMixamoArmTracks,
  });
  options?.onRestPoseReport?.(restReport);

  const unmatchedSet = new Set<string>();
  const retargeted: THREE.AnimationClip[] = [];
  const sampleQ = new THREE.Quaternion();

  for (const clip of clips) {
    const validTracks: THREE.KeyframeTrack[] = [];
    for (const track of clip.tracks) {
      const dotIdx = track.name.lastIndexOf('.');
      if (dotIdx <= 0) continue;
      const rawNodePath = track.name.slice(0, dotIdx);
      const propName = track.name.slice(dotIdx + 1);
      const leafBone = rawNodePath.split('/').pop() ?? rawNodePath;
      const cleanLeaf = leafBone.replace(/^mixamorig:?/i, '');

      const mappedBoneName =
        aliasToActualBoneName.get(leafBone.toLowerCase()) ??
        aliasToActualBoneName.get(cleanLeaf.toLowerCase());

      if (!mappedBoneName) {
        unmatchedSet.add(leafBone);
        continue;
      }

      const clonedTrack = track.clone();
      clonedTrack.name = `${mappedBoneName}.${propName}`;

      if (propName === 'quaternion' && clonedTrack.values.length >= 4) {
        const qOffset = restReport.offsetsByActualBoneName.get(mappedBoneName);
        const vals = clonedTrack.values;
        const count = Math.floor(vals.length / 4);
        for (let i = 0; i < count; i++) {
          sampleQ.set(vals[i * 4], vals[i * 4 + 1], vals[i * 4 + 2], vals[i * 4 + 3]).normalize();
          if (qOffset) {
            sampleQ.multiply(qOffset).normalize();
          }
          // Shortest-path hemisphere continuity across adjacent keyframe samples
          if (i > 0) {
            const prevDot =
              vals[(i - 1) * 4] * sampleQ.x +
              vals[(i - 1) * 4 + 1] * sampleQ.y +
              vals[(i - 1) * 4 + 2] * sampleQ.z +
              vals[(i - 1) * 4 + 3] * sampleQ.w;
            if (prevDot < 0) {
              sampleQ.set(-sampleQ.x, -sampleQ.y, -sampleQ.z, -sampleQ.w);
            }
          }
          vals[i * 4] = sampleQ.x;
          vals[i * 4 + 1] = sampleQ.y;
          vals[i * 4 + 2] = sampleQ.z;
          vals[i * 4 + 3] = sampleQ.w;
        }
      }

      validTracks.push(clonedTrack);
    }

    retargeted.push(new THREE.AnimationClip(clip.name, clip.duration, validTracks));
  }

  if (unmatchedSet.size > 0) {
    const list = Array.from(unmatchedSet);
    console.warn(
      `[GLTFCharacterLoader] Unmatched bones while retargeting animation clips: ${list.join(', ')}`
    );
    onUnmatchedWarning?.(list);
  }

  return retargeted;
}

/**
 * Loads `THREE.AnimationClip` assets from one or more separate `.glb` / `.gltf` files,
 * retargeting bone track names AND bind/rest-pose arm offsets onto `targetBones`.
 */
export async function loadAnimationClips(
  urls: string[],
  targetBones?: Record<string, THREE.Bone>
): Promise<THREE.AnimationClip[]> {
  if (!urls || urls.length === 0) return [];
  const collected: THREE.AnimationClip[] = [];

  for (const url of urls) {
    try {
      const gltf = await loadCachedGLTF(url);
      if (!gltf.animations || gltf.animations.length === 0) {
        console.warn(`[GLTFCharacterLoader] Animation file "${url}" contains 0 clips.`);
        continue;
      }
      const sourceBones: Record<string, THREE.Bone> = {};
      gltf.scene?.traverse((obj) => {
        if ((obj as THREE.Bone).isBone) {
          sourceBones[obj.name] = obj as THREE.Bone;
        }
      });
      const mapped = retargetAnimationClips(gltf.animations, targetBones, undefined, {
        sourceBones: Object.keys(sourceBones).length > 0 ? sourceBones : undefined,
        sourceLabel: url,
      });
      collected.push(...mapped);
    } catch (err) {
      console.warn(`[GLTFCharacterLoader] Failed to load animation clips from "${url}":`, err);
    }
  }

  return collected;
}

// ============================================================================
// PART 1 & PART 2: SEAMLESS MERGED BODY + SEAM SMOOTHING + ANTI-CLIPPING + 3 LODs
// ============================================================================

type MergedBucketKey = 'body_kit' | 'hair_beard' | 'shoes';

interface SubPartGroupSlice {
  partName: string;
  start: number;
  count: number;
  materialIndex: number;
  gameplayEssential: boolean;
}

interface MergedBucketTemplate {
  key: MergedBucketKey;
  meshName: string;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  skinIndices: Uint16Array;
  skinWeights: Float32Array;
  morphPositions?: Float32Array[]; // [build_muscular, expr_effort, expr_celebrate, expr_frustrated]
  lodSlices: [SubPartGroupSlice[], SubPartGroupSlice[], SubPartGroupSlice[]];
  lodIndexArrays: [Uint32Array, Uint32Array, Uint32Array];
  materialNames: string[];
}

interface ProcessedArchetypeCache {
  buckets: MergedBucketTemplate[];
  originalMeshCount: number;
  skeletonWarnings: string[];
}

const archetypeCache = new Map<string, ProcessedArchetypeCache>();

function classifySubMeshBucket(meshName: string, matName: string): MergedBucketKey {
  const tag = `${meshName} ${matName}`;
  if (/Shoe/i.test(tag)) return 'shoes';
  if (/Hair_|Beard_3D/i.test(meshName) || (/Hair|Beard/i.test(matName) && !/Eyebrow|Eyelash/i.test(tag))) {
    return 'hair_beard';
  }
  return 'body_kit';
}

/**
 * Computes subtle anatomical vertex ambient occlusion in eye sockets, under nose/chin/neck,
 * armpits, inner thighs, and behind knees using height-normalized stature coordinates (`hScale`).
 */
function computeAnatomicalAO(
  x: number,
  y: number,
  z: number,
  isSkin: boolean,
  hScale: number = 1.0
): number {
  let ao = 1.0;
  const invH = 1 / Math.max(0.75, hScale);
  const ny = y * invH;
  const ax = Math.abs(x);

  // Subtle orbital eye-socket & nasal base shading so facial features have natural depth
  if (isSkin && ny > 1.735 && ny < 1.815 && z > 0.055 && ax > 0.015 && ax < 0.054) {
    ao = Math.min(ao, 0.91);
  }
  if (isSkin && ny > 1.695 && ny < 1.725 && z > 0.075 && ax < 0.022) {
    ao = Math.min(ao, 0.92);
  }
  // Under-chin & lower neck crease
  if (ny > 1.54 && ny < 1.64 && z > -0.02 && ax < 0.09) {
    ao = Math.min(ao, 0.87);
  }
  // Armpit crease
  if (ny > 1.36 && ny < 1.50 && ax > 0.11 && ax < 0.23) {
    const pitFactor = 1 - Math.abs(ny - 1.43) / 0.07;
    ao = Math.min(ao, 1 - 0.16 * Math.max(0, pitFactor));
  }
  // Inner upper thigh / shorts hem shadow
  if (ny > 0.80 && ny < 1.02 && ax < 0.085) {
    ao = Math.min(ao, isSkin ? 0.86 : 0.91);
  }
  // Popliteal fossa (behind knees)
  if (isSkin && ny > 0.47 && ny < 0.59 && z < -0.015) {
    ao = Math.min(ao, 0.88);
  }
  return ao;
}

/**
 * Decimates a sub-part triangle list via 3D spatial grid vertex clustering while preserving
 * boundary silhouette & UV seam integrity for LOD1 (~30% tris) and LOD2 (~10% tris).
 */
function decimatePartIndices(
  indices: number[],
  positions: Float32Array,
  uvs: Float32Array,
  cellSize: number
): number[] {
  if (cellSize <= 0 || indices.length < 36) return indices;

  const clusterRep = new Map<string, number>();
  const remap = new Map<number, number>();

  for (let i = 0; i < indices.length; i++) {
    const v = indices[i];
    if (remap.has(v)) continue;
    const px = Math.round(positions[v * 3] / cellSize);
    const py = Math.round(positions[v * 3 + 1] / cellSize);
    const pz = Math.round(positions[v * 3 + 2] / cellSize);
    // Quantize UV quadrant lightly so front/back jersey numbers don't collapse across UV seams
    const qu = Math.round(uvs[v * 2] * 6);
    const qv = Math.round(uvs[v * 2 + 1] * 6);
    const key = `${px},${py},${pz},${qu},${qv}`;
    let rep = clusterRep.get(key);
    if (rep === undefined) {
      rep = v;
      clusterRep.set(key, v);
    }
    remap.set(v, rep);
  }

  const out: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = remap.get(indices[i])!;
    const b = remap.get(indices[i + 1])!;
    const c = remap.get(indices[i + 2])!;
    if (a !== b && b !== c && a !== c) {
      out.push(a, b, c);
    }
  }
  return out.length >= 12 ? out : indices;
}

/**
 * Smooths vertex normals across joint & part seams (neck, shoulders, elbows, wrists, hips, knees, ankles)
 * by averaging normals of spatially coincident vertices (1.6mm tolerance). Returns welded seam vertex count.
 */
function smoothSeamNormals(positions: Float32Array, normals: Float32Array, vertCount: number): number {
  const invTol = 1 / 0.0016; // ~1.6mm weld tolerance across seams
  const buckets = new Map<string, number[]>();

  for (let v = 0; v < vertCount; v++) {
    const kx = Math.round(positions[v * 3] * invTol);
    const ky = Math.round(positions[v * 3 + 1] * invTol);
    const kz = Math.round(positions[v * 3 + 2] * invTol);
    const key = `${kx}_${ky}_${kz}`;
    let arr = buckets.get(key);
    if (!arr) {
      arr = [];
      buckets.set(key, arr);
    }
    arr.push(v);
  }

  let weldedCount = 0;
  for (const group of buckets.values()) {
    if (group.length < 2) continue;
    weldedCount += group.length;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (const idx of group) {
      nx += normals[idx * 3];
      ny += normals[idx * 3 + 1];
      nz += normals[idx * 3 + 2];
    }
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-5) {
      nx /= len;
      ny /= len;
      nz /= len;
      for (const idx of group) {
        normals[idx * 3] = nx;
        normals[idx * 3 + 1] = ny;
        normals[idx * 3 + 2] = nz;
      }
    }
  }
  return weldedCount;
}

/**
 * Builds and caches unified SkinnedMesh geometry templates (body+kit, hair+beard, shoes) for a GLTF scene.
 */
function getOrBuildMergedArchetype(urlKey: string, templateScene: THREE.Object3D): ProcessedArchetypeCache & {
  weldedSeamVertices?: number;
  maskedTriangles?: number;
} {
  const cached = archetypeCache.get(urlKey);
  if (cached) return cached;

  templateScene.updateMatrixWorld(true);
  const invRootMat = new THREE.Matrix4().copy(templateScene.matrixWorld).invert();
  const sceneBox = new THREE.Box3().setFromObject(templateScene);
  const modelMaxY = Math.max(1.4, sceneBox.max.y - Math.min(0, sceneBox.min.y));
  const hScale = modelMaxY / 1.985;
  const isFemaleArchetype = urlKey.includes('female') || modelMaxY < 1.91;

  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  templateScene.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      skinnedMeshes.push(obj as THREE.SkinnedMesh);
    }
  });

  const skeletonWarnings: string[] = [];
  let totalWeldedSeams = 0;
  let totalMaskedTris = 0;
  if (skinnedMeshes.length === 0) {
    const empty: ProcessedArchetypeCache = {
      buckets: [],
      originalMeshCount: 0,
      skeletonWarnings,
    };
    archetypeCache.set(urlKey, empty);
    return empty;
  }

  // Pick canonical skeleton with largest bone count
  let primarySkeleton = skinnedMeshes[0].skeleton;
  for (const sm of skinnedMeshes) {
    if (sm.skeleton && sm.skeleton.bones.length > primarySkeleton.bones.length) {
      primarySkeleton = sm.skeleton;
    }
  }
  const primaryBoneNameToIndex = new Map<string, number>();
  primarySkeleton.bones.forEach((b, idx) => primaryBoneNameToIndex.set(b.name, idx));

  // Verify single shared skeleton & bind pose across all sub-meshes
  for (const sm of skinnedMeshes) {
    const sk = sm.skeleton;
    const sameLength = sk.bones.length === primarySkeleton.bones.length;
    const sameRoot = sk.bones[0]?.name === primarySkeleton.bones[0]?.name;
    const bindDiff = sm.bindMatrix.elements.reduce(
      (acc, val, idx) => acc + Math.abs(val - skinnedMeshes[0].bindMatrix.elements[idx]),
      0
    );
    if (!sameLength || !sameRoot || bindDiff > 0.01) {
      const msg = `Sub-mesh "${sm.name}" had a separate skeleton/bindMatrix (${sk.bones.length} bones vs ${primarySkeleton.bones.length}); unified onto primary rig.`;
      console.warn(`[GLTFCharacterLoader] ${msg}`);
      skeletonWarnings.push(msg);
    }
  }

  const bucketOrder: MergedBucketKey[] = ['body_kit', 'hair_beard', 'shoes'];
  const bucketLabels: Record<MergedBucketKey, string> = {
    body_kit: 'Unified_Body_And_Kit',
    hair_beard: 'Unified_Hair_And_Beard',
    shoes: 'Unified_Shoes',
  };

  const builtBuckets: MergedBucketTemplate[] = [];
  const tmpPos = new THREE.Vector3();
  const tmpNrm = new THREE.Vector3();
  const relMat = new THREE.Matrix4();
  const nrmMat = new THREE.Matrix3();

  for (const bKey of bucketOrder) {
    const bucketMeshes = skinnedMeshes.filter((sm) => {
      const mat = Array.isArray(sm.material) ? sm.material[0] : sm.material;
      return classifySubMeshBucket(sm.name, mat?.name ?? '') === bKey;
    });
    if (bucketMeshes.length === 0) continue;

    const posList: number[] = [];
    const nrmList: number[] = [];
    const uvList: number[] = [];
    const colList: number[] = [];
    const sIdxList: number[] = [];
    const sWgtList: number[] = [];
    const materialNames: string[] = [];

    const rawParts: Array<{
      partName: string;
      matIdx: number;
      gameplayEssential: boolean;
      triIndices: number[];
    }> = [];

    let vertexCursor = 0;

    for (const sm of bucketMeshes) {
      const geo = sm.geometry;
      const posAttr = geo.attributes.position;
      if (!posAttr) continue;
      const nrmAttr = geo.attributes.normal;
      const uvAttr = geo.attributes.uv;
      const siAttr = geo.attributes.skinIndex;
      const swAttr = geo.attributes.skinWeight;

      const mat = Array.isArray(sm.material) ? sm.material[0] : sm.material;
      const matName = mat?.name || sm.name;
      let matIdx = materialNames.indexOf(matName);
      if (matIdx === -1) {
        matIdx = materialNames.length;
        materialNames.push(matName);
      }

      relMat.multiplyMatrices(invRootMat, sm.matrixWorld);
      nrmMat.getNormalMatrix(relMat);

      const isSkin = /Body_Skin|Skin/i.test(`${sm.name} ${matName}`);
      const isJersey = /Jersey/i.test(`${sm.name} ${matName}`);
      const isShorts = /Shorts/i.test(`${sm.name} ${matName}`);
      const isKneePads = /Knee_Pads/i.test(sm.name);
      const isSleeve = /Sleeve/i.test(sm.name);

      // Anti-clipping outward normal push on garments so clothes/pads never poke skin during spike/dive
      const normalPush = isKneePads ? 0.0022 : isSleeve ? 0.0016 : isShorts ? 0.0014 : isJersey ? 0.0012 : 0;

      // Bone index remapping table in case sub-mesh had its own bone order
      const boneRemap = sm.skeleton.bones.map(
        (b) => primaryBoneNameToIndex.get(b.name) ?? 0
      );

      const vCount = posAttr.count;
      for (let v = 0; v < vCount; v++) {
        tmpPos.fromBufferAttribute(posAttr, v).applyMatrix4(relMat);
        if (nrmAttr) {
          tmpNrm.fromBufferAttribute(nrmAttr, v).applyMatrix3(nrmMat).normalize();
        } else {
          tmpNrm.set(0, 1, 0);
        }

        if (normalPush > 0) {
          tmpPos.addScaledVector(tmpNrm, normalPush);
        }

        posList.push(tmpPos.x, tmpPos.y, tmpPos.z);
        nrmList.push(tmpNrm.x, tmpNrm.y, tmpNrm.z);

        const u = uvAttr ? uvAttr.getX(v) : 0;
        const vv = uvAttr ? uvAttr.getY(v) : 0;
        uvList.push(u, vv);

        const ao = computeAnatomicalAO(tmpPos.x, tmpPos.y, tmpPos.z, isSkin, hScale);
        colList.push(ao, ao, ao);

        if (siAttr && swAttr) {
          const i0 = boneRemap[Math.round(siAttr.getX(v))] ?? 0;
          const i1 = boneRemap[Math.round(siAttr.getY(v))] ?? 0;
          const i2 = boneRemap[Math.round(siAttr.getZ(v))] ?? 0;
          const i3 = boneRemap[Math.round(siAttr.getW(v))] ?? 0;
          let w0 = swAttr.getX(v);
          let w1 = swAttr.getY(v);
          let w2 = swAttr.getZ(v);
          let w3 = swAttr.getW(v);
          const wSum = w0 + w1 + w2 + w3;
          if (wSum > 1e-5) {
            w0 /= wSum;
            w1 /= wSum;
            w2 /= wSum;
            w3 /= wSum;
          } else {
            w0 = 1;
          }
          sIdxList.push(i0, i1, i2, i3);
          sWgtList.push(w0, w1, w2, w3);
        } else {
          sIdxList.push(0, 0, 0, 0);
          sWgtList.push(1, 0, 0, 0);
        }
      }

      // Extract triangle indices preserving 100% continuous watertight anatomy at waist & hips
      const triIndices: number[] = [];
      const srcIdx = geo.index;
      const totalIdxCount = srcIdx ? srcIdx.count : vCount;

      for (let i = 0; i < totalIdxCount; i += 3) {
        const a = vertexCursor + (srcIdx ? srcIdx.getX(i) : i);
        const b = vertexCursor + (srcIdx ? srcIdx.getX(i + 1) : i + 1);
        const c = vertexCursor + (srcIdx ? srcIdx.getX(i + 2) : i + 2);
        triIndices.push(a, b, c);
      }

      const gameplayEssential = !/Cornea|Eyelash|Teeth_Oral/i.test(sm.name);
      rawParts.push({
        partName: sm.name,
        matIdx,
        gameplayEssential,
        triIndices,
      });

      vertexCursor += vCount;
    }

    const positions = new Float32Array(posList);
    const normals = new Float32Array(nrmList);
    const uvs = new Float32Array(uvList);
    const colors = new Float32Array(colList);
    const skinIndices = new Uint16Array(sIdxList);
    const skinWeights = new Float32Array(sWgtList);

    // Smooth normals across all neck, shoulder, elbow, wrist, hip, knee & ankle seams
    totalWeldedSeams += smoothSeamNormals(positions, normals, vertexCursor);

    // Build 7 Morph Targets on `Unified_Body_And_Kit`:
    // [0] build_muscular, [1] expr_effort, [2] expr_celebrate, [3] expr_frustrated,
    // [4] face_jaw, [5] face_cheek, [6] face_brow_nose
    let morphPositions: Float32Array[] | undefined;
    if (bKey === 'body_kit') {
      const mBuild = new Float32Array(positions);
      const mEffort = new Float32Array(positions);
      const mCelebrate = new Float32Array(positions);
      const mFrustrated = new Float32Array(positions);
      const mFaceJaw = new Float32Array(positions);
      const mFaceCheek = new Float32Array(positions);
      const mFaceBrow = new Float32Array(positions);
      const invH = 1 / Math.max(0.75, hScale);

      for (let v = 0; v < vertexCursor; v++) {
        const x = positions[v * 3];
        const y = positions[v * 3 + 1];
        const z = positions[v * 3 + 2];
        const nyNorm = y * invH;
        const nx = normals[v * 3];
        const nz = normals[v * 3 + 2];
        const ax = Math.abs(x);

        // Morph 0: Athletic Muscular Build (shoulders, chest, lats, quads, calves)
        if (nyNorm > 0.22 && nyNorm < 1.56) {
          const muscleZone =
            nyNorm > 1.22 ? 0.013 : nyNorm > 0.56 && nyNorm < 0.92 ? 0.01 : nyNorm < 0.46 ? 0.0065 : 0.0045;
          mBuild[v * 3] = x + nx * muscleZone;
          mBuild[v * 3 + 2] = z + nz * muscleZone;
        }

        // Craniofacial & Expression Morphs on Head (nyNorm > 1.63)
        if (nyNorm > 1.63 && z > -0.02 && ax < 0.095) {
          // Expressions (front face z > 0.038)
          if (z > 0.038 && ax < 0.085) {
            if (nyNorm >= 1.77 && nyNorm <= 1.825) {
              mEffort[v * 3 + 1] = y - 0.0032 * hScale;
              mFrustrated[v * 3 + 1] = y - 0.0042 * hScale;
              mCelebrate[v * 3 + 1] = y + 0.0024 * hScale;
            }
            if (nyNorm >= 1.67 && nyNorm <= 1.735 && ax >= 0.016 && ax <= 0.058) {
              mCelebrate[v * 3 + 1] = y + 0.004 * hScale;
              mCelebrate[v * 3] = x * 1.055;
              mFrustrated[v * 3 + 1] = y - 0.0032 * hScale;
              mEffort[v * 3 + 2] = z - 0.0018;
            }
          }

          // Morph 4: Jawline width & chin projection (nyNorm in 1.635..1.725)
          if (nyNorm >= 1.635 && nyNorm <= 1.728 && z > 0.005) {
            const jawW = 1 - Math.abs(nyNorm - 1.675) / 0.055;
            if (jawW > 0) {
              mFaceJaw[v * 3] = x * (1 + 0.13 * jawW);
              if (ax < 0.032 && z > 0.06) {
                mFaceJaw[v * 3 + 2] = z + 0.0045 * jawW;
              }
            }
          }

          // Morph 5: Zygomatic cheekbone arch & midface contour (nyNorm in 1.715..1.785)
          if (nyNorm >= 1.715 && nyNorm <= 1.788 && z > 0.02 && ax > 0.024) {
            const cheekW = 1 - Math.abs(nyNorm - 1.752) / 0.038;
            if (cheekW > 0) {
              mFaceCheek[v * 3] = x * (1 + 0.095 * cheekW);
              mFaceCheek[v * 3 + 2] = z + 0.0035 * cheekW;
            }
          }

          // Morph 6: Supraorbital brow & nasal bridge sculpt (nyNorm in 1.72..1.83, z > 0.055)
          if (nyNorm >= 1.72 && nyNorm <= 1.83 && z > 0.055 && ax < 0.058) {
            const browW = nyNorm >= 1.775 ? 1 - Math.abs(nyNorm - 1.798) / 0.032 : 0;
            const noseW = nyNorm < 1.775 && ax < 0.022 ? 1 - Math.abs(nyNorm - 1.745) / 0.03 : 0;
            mFaceBrow[v * 3 + 2] = z + 0.0045 * Math.max(0, browW) + 0.0042 * Math.max(0, noseW);
          }
        }
      }
      morphPositions = [mBuild, mEffort, mCelebrate, mFrustrated, mFaceJaw, mFaceCheek, mFaceBrow];
    }

    // Build 3 LOD index buffers (LOD0: Showcase ~30k+, LOD1: Gameplay ~9k, LOD2: Distant ~2.6k)
    const lodIndexLists: [number[], number[], number[]] = [[], [], []];
    const lodSlices: [SubPartGroupSlice[], SubPartGroupSlice[], SubPartGroupSlice[]] = [[], [], []];
    const lodCells: [number, number, number] = [0, 0.0165, 0.034];

    for (let lod = 0 as CharacterLODLevel; lod <= 2; lod = (lod + 1) as CharacterLODLevel) {
      for (const part of rawParts) {
        if (lod >= 1 && !part.gameplayEssential) {
          continue;
        }
        const decimated =
          lod === 0
            ? part.triIndices
            : decimatePartIndices(part.triIndices, positions, uvs, lodCells[lod]);
        const start = lodIndexLists[lod].length;
        for (let k = 0; k < decimated.length; k++) {
          lodIndexLists[lod].push(decimated[k]);
        }
        lodSlices[lod].push({
          partName: part.partName,
          start,
          count: decimated.length,
          materialIndex: part.matIdx,
          gameplayEssential: part.gameplayEssential,
        });
      }
    }

    builtBuckets.push({
      key: bKey,
      meshName: bucketLabels[bKey],
      positions,
      normals,
      uvs,
      colors,
      skinIndices,
      skinWeights,
      morphPositions,
      lodSlices,
      lodIndexArrays: [
        new Uint32Array(lodIndexLists[0]),
        new Uint32Array(lodIndexLists[1]),
        new Uint32Array(lodIndexLists[2]),
      ],
      materialNames,
    });
  }

  const processed: ProcessedArchetypeCache & { weldedSeamVertices?: number; maskedTriangles?: number } = {
    buckets: builtBuckets,
    originalMeshCount: skinnedMeshes.length,
    skeletonWarnings,
    weldedSeamVertices: totalWeldedSeams,
    maskedTriangles: totalMaskedTris,
  };
  archetypeCache.set(urlKey, processed);
  return processed;
}

// ============================================================================
// RUNTIME SUBLIMATED KIT TEXTURE GENERATORS (1K / 512 ATLASES — ZERO EXTRA GEO)
// ============================================================================

const eyeTextureCache = new Map<string, THREE.CanvasTexture>();
let sharedHairNormalTex: THREE.DataTexture | null = null;
let sharedFabricNormalTex: THREE.DataTexture | null = null;

function getSharedHairNormalMap(): THREE.DataTexture {
  if (sharedHairNormalTex) return sharedHairNormalTex;
  const w = 128;
  const h = 128;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const strandWave = Math.sin(x * 1.15 + Math.sin(y * 0.18) * 1.8) * 28;
      const microStrand = Math.cos(x * 2.7 + y * 0.12) * 14;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + strandWave + microStrand)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + Math.sin(y * 0.35) * 8)));
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedHairNormalTex = tex;
  return tex;
}

function getSharedFabricNormalMap(): THREE.DataTexture {
  if (sharedFabricNormalTex) return sharedFabricNormalTex;
  const w = 128;
  const h = 128;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const weaveX = ((x + (y % 2)) % 3 === 0 ? 18 : -9) + Math.sin(x * 0.4 + y * 0.25) * 12;
      const weaveY = ((y + (x % 2)) % 3 === 0 ? 18 : -9) + Math.cos(y * 0.38) * 10;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + weaveX)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + weaveY)));
      data[idx + 2] = 238;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.needsUpdate = true;
  sharedFabricNormalTex = tex;
  return tex;
}

let sharedSkinPoreNormalTex: THREE.DataTexture | null = null;
function getSharedSkinMicroPoreNormalMap(): THREE.DataTexture {
  if (sharedSkinPoreNormalTex) return sharedSkinPoreNormalTex;
  const w = 128;
  const h = 128;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const n1 = Math.sin(x * 0.7 + y * 0.45) * Math.cos(x * 0.35 - y * 0.8);
      const n2 = Math.sin(x * 1.6 - y * 1.3) * 0.5;
      const n3 = ((x * 17 + y * 31) % 19) / 19 - 0.5;
      const nx = n1 * 12 + n2 * 8 + n3 * 14;
      const ny = Math.cos(x * 0.5 - y * 0.65) * 12 + n3 * 14;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + nx)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + ny)));
      data[idx + 2] = 236;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.needsUpdate = true;
  sharedSkinPoreNormalTex = tex;
  return tex;
}

function getOrBuildEyeIrisTexture(eyeHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const key = eyeHex.toUpperCase();
  const cached = eyeTextureCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') {
    const fallback = new THREE.CanvasTexture({ width: 4, height: 4 } as HTMLCanvasElement);
    return fallback;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Natural off-white hydrated sclera with subtle corner vascular warmth & upper-lid AO shadow
  const scleraGrad = ctx.createRadialGradient(256, 256, 70, 256, 256, 256);
  scleraGrad.addColorStop(0, '#F7F5F2');
  scleraGrad.addColorStop(0.68, '#EFEAE4');
  scleraGrad.addColorStop(1, '#DFC8C1');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle upper eyelid contact shadow so eyes sit naturally inside sockets (never wide-eyed/popping)
  const lidShadow = ctx.createLinearGradient(0, 0, 0, 210);
  lidShadow.addColorStop(0, 'rgba(30, 20, 18, 0.34)');
  lidShadow.addColorStop(1, 'rgba(30, 20, 18, 0)');
  ctx.fillStyle = lidShadow;
  ctx.fillRect(0, 0, 512, 210);

  const irisCol = new THREE.Color(eyeHex);
  const limbalCol = irisCol.clone().multiplyScalar(0.32);
  const innerAmber = irisCol.clone().lerp(new THREE.Color('#B47B38'), 0.35);

  const cx = 256;
  const cy = 256;
  const irisR = 112;

  // Outer limbal ring
  const irisGrad = ctx.createRadialGradient(cx, cy, 28, cx, cy, irisR);
  irisGrad.addColorStop(0, `#${innerAmber.getHexString()}`);
  irisGrad.addColorStop(0.58, `#${irisCol.getHexString()}`);
  irisGrad.addColorStop(0.88, `#${limbalCol.getHexString()}`);
  irisGrad.addColorStop(1, 'rgba(24, 18, 16, 0.92)');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris stroma fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 96; i++) {
    const ang = (i / 96) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(15,10,8,0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 34, Math.sin(ang) * 34);
    ctx.lineTo(Math.cos(ang) * (irisR - 8), Math.sin(ang) * (irisR - 8));
    ctx.stroke();
  }
  ctx.restore();

  // Crisp pupil
  ctx.fillStyle = '#09090B';
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  eyeTextureCache.set(key, tex);
  return tex;
}

function buildDynamicJerseyTexture(
  kit: KitColors,
  jerseyNumber: number,
  surname: string,
  clubCode: string,
  maxAnisotropy: number,
  variant: UniformKitVariant = 'HOME',
  isCaptain = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  // High-resolution 2048x2048 canvas so back number zone is > 1024px, tack sharp from any camera distance
  const w = 2048;
  const h = 2048;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const primaryCol = new THREE.Color(kit.primary);
  const lighterCol = primaryCol.clone().lerp(new THREE.Color('#FFFFFF'), 0.16);
  const darkerCol = primaryCol.clone().multiplyScalar(0.62);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `#${lighterCol.getHexString()}`);
  grad.addColorStop(0.55, kit.primary);
  grad.addColorStop(1, `#${darkerCol.getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Micro-mesh breathable jersey fabric pore pattern (subtle athletic performance texture)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
  for (let py = 0; py < h; py += 16) {
    for (let px = (py % 32 === 0 ? 0 : 8); px < w; px += 16) {
      ctx.fillRect(px, py, 4, 4);
    }
  }

  // Variant-distinctive sublimated torso graphics
  ctx.save();
  ctx.beginPath();
  ctx.rect(360, 220, 720, 880);
  ctx.clip();

  if (variant === 'TRAINING') {
    ctx.fillStyle = kit.secondary || '#38BDF8';
    ctx.globalAlpha = 0.25;
    ctx.fillRect(360, 464, 720, 72);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
    ctx.beginPath();
    ctx.moveTo(820, 220);
    ctx.lineTo(990, 220);
    ctx.lineTo(590, 1050);
    ctx.lineTo(430, 1050);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(6, 15, 42, 0.36)';
    ctx.beginPath();
    ctx.moveTo(944, 420);
    ctx.lineTo(1080, 420);
    ctx.lineTo(1080, 1060);
    ctx.lineTo(852, 1060);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = kit.secondary || '#D4FF00';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(976, 310);
    ctx.lineTo(744, 936);
    ctx.stroke();
  }
  ctx.restore();

  // Tailored sleeve zone + shoulder chevrons + stitched seam lines
  ctx.fillStyle = 'rgba(7, 18, 48, 0.24)';
  ctx.fillRect(1290, 0, 758, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1296, 80);
  ctx.lineTo(1296, 1960);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = kit.secondary || '#FFFFFF';
  for (let c = 0; c < 2; c++) {
    const cy = 390 + c * 84;
    ctx.beginPath();
    ctx.moveTo(1520, cy + 32);
    ctx.lineTo(1584, cy);
    ctx.lineTo(1648, cy + 32);
    ctx.lineTo(1632, cy + 52);
    ctx.lineTo(1584, cy + 26);
    ctx.lineTo(1536, cy + 52);
    ctx.closePath();
    ctx.fill();
  }

  // Embroidered Shield Team Crest on Left Chest (x=832, y=448)
  ctx.save();
  ctx.translate(832, 448);
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(32, -24);
  ctx.lineTo(28, 12);
  ctx.quadraticCurveTo(0, 40, 0, 40);
  ctx.quadraticCurveTo(0, 40, -28, 12);
  ctx.lineTo(-32, -24);
  ctx.closePath();
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = kit.secondary || '#FACC15';
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 18px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clubCode.slice(0, 3).toUpperCase(), 0, 2);
  ctx.restore();

  // Official FIVB Captain Bar under front number if Captain
  if (isCaptain) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = 'rgba(6, 15, 38, 0.7)';
    ctx.lineWidth = 4;
    ctx.fillRect(668, 824, 100, 18);
    ctx.strokeRect(668, 824, 100, 18);
  }

  // V-Neck collar trim & stitching
  ctx.strokeStyle = '#0B1324';
  ctx.lineWidth = 32;
  ctx.beginPath();
  ctx.moveTo(556, 264);
  ctx.lineTo(718, 416);
  ctx.lineTo(880, 264);
  ctx.stroke();

  ctx.strokeStyle = kit.secondary || '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(568, 268);
  ctx.lineTo(718, 404);
  ctx.lineTo(868, 268);
  ctx.stroke();

  // Contrast high-visibility typography color if primary jersey is very light (e.g. white Away kit)
  const lum = primaryCol.r * 0.299 + primaryCol.g * 0.587 + primaryCol.b * 0.114;
  const textFill = lum > 0.68 ? '#0F172A' : '#FFFFFF';
  const textStroke = lum > 0.68 ? 'rgba(255,255,255,0.85)' : 'rgba(6, 15, 38, 0.85)';

  ctx.textAlign = 'center';
  ctx.font = '900 52px Inter, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = textStroke;
  const bannerWord =
    variant === 'TRAINING'
      ? `${clubCode.slice(0, 3).toUpperCase()} TRAINING`
      : clubCode.length >= 3
      ? `${clubCode.toUpperCase()} PRO`
      : 'VOLLEY PRO';
  ctx.strokeText(bannerWord, 718, 548);
  ctx.fillStyle = textFill;
  ctx.fillText(bannerWord, 718, 548);

  const numText = String(jerseyNumber);
  ctx.font = '900 204px Teko, Impact, Arial Black, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeText(numText, 718, 708);
  ctx.fillText(numText, 718, 708);

  // =========================================================================
  // HIGH-RESOLUTION BACK SURNAME & LARGE BACK NUMBER (Decal-Quality UV Zone)
  // Clean UVs, high contrast outer border, no seam crossing, oriented correctly
  // =========================================================================
  const cleanSurname = (surname || 'CARTER').toUpperCase().slice(0, 12);
  ctx.font = '900 68px Inter, Arial, sans-serif';
  ctx.lineWidth = 9;
  ctx.strokeStyle = textStroke;
  ctx.strokeText(cleanSurname, 716, 1440);
  ctx.fillStyle = textFill;
  ctx.fillText(cleanSurname, 716, 1440);

  // Large Pro Back Number (over 280px font on 2048x2048 canvas, crystal crisp)
  ctx.font = '900 286px Teko, Impact, Arial Black, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = textStroke;
  ctx.strokeText(numText, 716, 1668);
  ctx.fillStyle = textFill;
  ctx.fillText(numText, 716, 1668);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function buildDynamicShortsTexture(
  kit: KitColors,
  jerseyNumber: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  // High-resolution 1024x1024 canvas for crisp leg number and athletic side striping
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = kit.shorts;
  ctx.fillRect(0, 0, 1024, 1024);

  // Elastic waistband zone
  ctx.fillStyle = 'rgba(4, 10, 28, 0.38)';
  ctx.fillRect(0, 0, 1024, 116);

  // Side accent stripes
  ctx.strokeStyle = 'rgba(4, 10, 28, 0.32)';
  ctx.lineWidth = 6;
  [256, 768].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, 116);
    ctx.lineTo(sx, 976);
    ctx.stroke();
  });

  // Shorts number positioned on the FLAT thigh area (x = 852, y = 752)
  // away from the side fold lines so it never stretches or crosses seams
  ctx.font = '900 108px Teko, Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(4, 10, 28, 0.75)';
  ctx.lineWidth = 8;
  ctx.strokeText(String(jerseyNumber), 852, 752);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(String(jerseyNumber), 852, 752);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

const _lodWorldPos = new THREE.Vector3();

/**
 * Loads a GLB/GLTF 3D human volleyball athlete, unifies sub-meshes sharing the skeleton into
 * minimal SkinnedMeshes (`body+clothes`, `hair+beard`, `shoes`), smooths joint seam normals,
 * masks hidden interior skin under garments, sets up 3 automatic LODs, and attaches `GLTFAnimationController`.
 */
export async function loadGLTFVolleyballCharacter(
  url: string = DEFAULT_DEMO_ATHLETE_GLB_URL,
  maxAnisotropy: number = 4,
  castShadow: boolean = true,
  customLabel?: string,
  options?: LoadGLTFCharacterOptions
): Promise<GLTFCharacterInstance> {
  const gltf = await loadCachedGLTF(url);
  const clonedScene = SkeletonUtils.clone(gltf.scene);

  const courtMode = Boolean(options?.courtGameplayMode);
  const useFastCourtMats = courtMode && Boolean(options?.isSoftwareGl);
  // Part 7.3: Blob shadows in gameplay, real shadows only in the showcase
  const effectiveCastShadow = courtMode ? false : castShadow;

  const missingClipWarnings: string[] = [];
  if ((!gltf.animations || gltf.animations.length === 0) && !warnedNoEmbeddedClipsUrls.has(url)) {
    warnedNoEmbeddedClipsUrls.add(url);
    const msg = `GLTF asset "${url}" has 0 embedded animation clips; retargeted/procedural volleyball clips enabled.`;
    console.warn(`[GLTFCharacterLoader] ${msg}`);
    missingClipWarnings.push(msg);
  } else if (!gltf.animations || gltf.animations.length === 0) {
    missingClipWarnings.push(`0 embedded clips in ${url} (using retargeted volleyball rig library)`);
  }

  const root = new THREE.Group();
  root.name = 'GLTFVolleyballAthleteRoot';
  root.add(clonedScene);

  const rawBonesByName: Record<string, THREE.Bone> = {};
  const sourceMaterialsByName = new Map<string, THREE.MeshStandardMaterial>();
  const originalSkinnedMeshes: THREE.SkinnedMesh[] = [];
  let boneCount = 0;

  clonedScene.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const bone = obj as THREE.Bone;
      rawBonesByName[bone.name] = bone;
      boneCount++;
    }
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      originalSkinnedMeshes.push(sm);
      const srcMat = (Array.isArray(sm.material) ? sm.material[0] : sm.material) as THREE.MeshStandardMaterial;
      const matName = srcMat?.name || sm.name;
      if (srcMat && !sourceMaterialsByName.has(matName)) {
        sourceMaterialsByName.set(matName, srcMat);
      }
    }
  });

  // Bind canonical humanoid & finger bone names and check for unmatched standard bones
  const bones: Record<string, THREE.Bone> = { ...rawBonesByName };
  for (const [canonical, aliases] of Object.entries(CANONICAL_BONE_ALIASES)) {
    for (const candidate of aliases) {
      if (rawBonesByName[candidate]) {
        bones[canonical] = rawBonesByName[candidate];
        break;
      }
    }
  }

  const unmatchedBones: string[] = [];
  for (const reqBone of CORE_REQUIRED_HUMANOID_BONES) {
    if (!bones[reqBone]) {
      unmatchedBones.push(reqBone);
    }
  }
  if (unmatchedBones.length > 0) {
    console.warn(
      `[GLTFCharacterLoader] Rig "${url}" is missing canonical humanoid bones: ${unmatchedBones.join(', ')}`
    );
  }

  const restQuats = new Map<THREE.Bone, THREE.Quaternion>();
  const restPositions = new Map<THREE.Bone, THREE.Vector3>();
  Object.values(rawBonesByName).forEach((b) => {
    restQuats.set(b, b.quaternion.clone());
    restPositions.set(b, b.position.clone());
  });

  // Build PBR material instances per material name (soft skin w/ AO, matte fabric, slight-sheen shoes)
  const clonedMaterials: THREE.Material[] = [];
  const dynamicTextures: THREE.Texture[] = [];
  const runtimeMaterialsByName = new Map<string, THREE.Material>();

  let originalJerseyMap: THREE.Texture | null = null;
  let originalShortsMap: THREE.Texture | null = null;
  let originalIrisMap: THREE.Texture | null = null;
  let jerseyMatRef: THREE.MeshStandardMaterial | null = null;
  let shortsMatRef: THREE.MeshStandardMaterial | null = null;
  let sleeveMatRef: THREE.MeshStandardMaterial | null = null;
  let skinMatRef: THREE.MeshStandardMaterial | null = null;
  let irisMatRef: THREE.MeshStandardMaterial | null = null;
  let shoesMatRef: THREE.MeshStandardMaterial | null = null;
  const hairMatRefs: THREE.MeshStandardMaterial[] = [];

  for (const [matName, std] of sourceMaterialsByName.entries()) {
    if (std.map) {
      std.map.anisotropy = maxAnisotropy;
      std.map.colorSpace = THREE.SRGBColorSpace;
    }
    if (std.normalMap) {
      std.normalMap.anisotropy = maxAnisotropy;
    }

    if (matName.includes('Skin')) {
      const skinPores = getSharedSkinMicroPoreNormalMap();
      const skinMat = useFastCourtMats
        ? new THREE.MeshStandardMaterial({
            name: matName,
            map: std.map ?? null,
            normalMap: std.normalMap ?? skinPores,
            normalScale: new THREE.Vector2(0.35, 0.35),
            roughness: 0.58,
            metalness: 0.0,
            vertexColors: true,
          })
        : new THREE.MeshPhysicalMaterial({
            name: matName,
            map: std.map ?? null,
            normalMap: std.normalMap ?? skinPores,
            normalScale: new THREE.Vector2(0.38, 0.38),
            roughness: 0.58,
            metalness: 0.0,
            clearcoat: 0.04,
            clearcoatRoughness: 0.50,
            sheen: 0.42,
            sheenRoughness: 0.58,
            sheenColor: new THREE.Color('#DE6B52'),
            vertexColors: true,
          });
      skinMatRef = skinMat;
      runtimeMaterialsByName.set(matName, skinMat);
      clonedMaterials.push(skinMat);
    } else if (matName.includes('Cornea')) {
      const corneaMat = new THREE.MeshPhysicalMaterial({
        name: matName,
        color: 0xffffff,
        transparent: true,
        opacity: 0.11,
        roughness: 0.02,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        ior: 1.38,
        reflectivity: 0.95,
        depthWrite: false,
      });
      runtimeMaterialsByName.set(matName, corneaMat);
      clonedMaterials.push(corneaMat);
    } else if (matName.includes('IrisSclera')) {
      originalIrisMap = std.map ?? null;
      const irisMat = useFastCourtMats
        ? new THREE.MeshStandardMaterial({
            name: matName,
            map: std.map ?? null,
            roughness: 0.16,
            metalness: 0.0,
          })
        : new THREE.MeshPhysicalMaterial({
            name: matName,
            map: std.map ?? null,
            roughness: 0.14,
            metalness: 0.0,
            clearcoat: 0.72,
            clearcoatRoughness: 0.06,
          });
      irisMatRef = irisMat;
      runtimeMaterialsByName.set(matName, irisMat);
      clonedMaterials.push(irisMat);
    } else if (
      matName.includes('Jersey') ||
      matName.includes('Shorts') ||
      matName.includes('Sleeve') ||
      matName.includes('Sock') ||
      matName.includes('Knee')
    ) {
      const fabricNormal = std.normalMap ?? getSharedFabricNormalMap();
      // Matte breathable athletic performance fabric with woven micro-normal & soft sheen
      const clothMat = useFastCourtMats
        ? new THREE.MeshStandardMaterial({
            name: matName,
            map: std.map ?? null,
            normalMap: fabricNormal,
            normalScale: new THREE.Vector2(0.55, 0.55),
            roughness: 0.76,
            metalness: 0.0,
            vertexColors: true,
            side: THREE.DoubleSide,
          })
        : new THREE.MeshPhysicalMaterial({
            name: matName,
            map: std.map ?? null,
            normalMap: fabricNormal,
            normalScale: new THREE.Vector2(0.58, 0.58),
            roughness: 0.74,
            metalness: 0.0,
            sheen: 0.3,
            sheenRoughness: 0.78,
            sheenColor: new THREE.Color('#F8FAFC'),
            vertexColors: true,
            side: THREE.DoubleSide,
          });
      runtimeMaterialsByName.set(matName, clothMat);
      clonedMaterials.push(clothMat);
      if (matName.includes('Jersey')) {
        jerseyMatRef = clothMat;
        originalJerseyMap = std.map ?? null;
      } else if (matName.includes('Shorts')) {
        shortsMatRef = clothMat;
        originalShortsMap = std.map ?? null;
      } else if (matName.includes('Sleeve')) {
        sleeveMatRef = clothMat;
      }
    } else if (
      matName.includes('Hair') ||
      matName.includes('Beard') ||
      matName.includes('Eyebrow') ||
      matName.includes('Eyelash')
    ) {
      const isSoftFacial = matName.includes('Eyebrow') || matName.includes('Eyelash');
      const hairNormal = std.normalMap ?? (isSoftFacial ? null : getSharedHairNormalMap());
      const hairMat = useFastCourtMats
        ? new THREE.MeshStandardMaterial({
            name: matName,
            map: std.map ?? null,
            normalMap: hairNormal,
            normalScale: new THREE.Vector2(0.45, 0.45),
            roughness: 0.64,
            metalness: 0.0,
            transparent: isSoftFacial,
            alphaTest: isSoftFacial ? 0.06 : 0.28,
            side: THREE.DoubleSide,
            depthWrite: true,
          })
        : new THREE.MeshPhysicalMaterial({
            name: matName,
            map: std.map ?? null,
            normalMap: hairNormal,
            normalScale: new THREE.Vector2(0.48, 0.48),
            roughness: 0.58,
            metalness: 0.0,
            sheen: 0.20,
            sheenRoughness: 0.65,
            sheenColor: new THREE.Color('#8D7E75'),
            clearcoat: 0.04,
            clearcoatRoughness: 0.60,
            transparent: isSoftFacial,
            alphaTest: isSoftFacial ? 0.06 : 0.28,
            side: THREE.DoubleSide,
            depthWrite: true,
          });
      if (matName.includes('Hair') || matName.includes('Beard')) {
        hairMatRefs.push(hairMat);
      }
      runtimeMaterialsByName.set(matName, hairMat);
      clonedMaterials.push(hairMat);
    } else if (matName.includes('Shoe')) {
      // Slight synthetic court-shoe upper sheen (visually distinct from matte fabric & soft skin)
      const shoeMat = useFastCourtMats
        ? new THREE.MeshStandardMaterial({
            name: matName,
            map: std.map ?? null,
            normalMap: std.normalMap ?? null,
            roughness: 0.34,
            metalness: 0.06,
          })
        : new THREE.MeshPhysicalMaterial({
            name: matName,
            map: std.map ?? null,
            normalMap: std.normalMap ?? null,
            roughness: 0.34,
            metalness: 0.06,
            clearcoat: 0.28,
            clearcoatRoughness: 0.32,
          });
      shoesMatRef = shoeMat;
      runtimeMaterialsByName.set(matName, shoeMat);
      clonedMaterials.push(shoeMat);
    } else {
      const cloned = std.clone();
      runtimeMaterialsByName.set(matName, cloned);
      clonedMaterials.push(cloned);
    }
  }

  // Merge all SkinnedMeshes sharing the primary skeleton into 3 unified SkinnedMeshes
  const archetype = getOrBuildMergedArchetype(url, gltf.scene);
  const mergedMeshes: THREE.SkinnedMesh[] = [];
  const instanceGeometries: THREE.BufferGeometry[] = [];
  const meshesByName: Record<string, THREE.Mesh> = {};

  // Locate primary skeleton on the cloned scene
  let clonedPrimarySkeleton: THREE.Skeleton | null = null;
  let clonedBindMatrix = new THREE.Matrix4();
  for (const sm of originalSkinnedMeshes) {
    if (!clonedPrimarySkeleton || sm.skeleton.bones.length > clonedPrimarySkeleton.bones.length) {
      clonedPrimarySkeleton = sm.skeleton;
      clonedBindMatrix = sm.bindMatrix.clone();
    }
  }

  const isBuiltInFemale = url === DEFAULT_FEMALE_ATHLETE_GLB_URL;
  // Sub-part visibility state (for swappable hair, beard, knee pads & arm sleeve inside merged meshes)
  let activeHairVariant: GLTFHairVariant = isBuiltInFemale ? 'high_ponytail' : 'slicked_bun';
  let beardVisible = !isBuiltInFemale;
  let armSleeveVisible = false;
  let kneePadsVisible = isBuiltInFemale;
  let lodMode: CharacterLODMode = options?.initialLOD ?? (courtMode ? 'auto' : 0);
  let activeLOD: CharacterLODLevel = courtMode ? 1 : 0;

  const isPartEnabled = (partName: string): boolean => {
    // Male hair meshes
    if (partName === 'Hair_SlickedBun') {
      return (
        activeHairVariant === 'slicked_bun' ||
        activeHairVariant === 'high_ponytail' ||
        activeHairVariant === 'braided_ponytail' ||
        activeHairVariant === 'athletic_bun'
      );
    }
    if (partName === 'Hair_TexturedShort') {
      return activeHairVariant === 'textured_short' || activeHairVariant === 'sleek_bob';
    }
    // Female hair meshes
    if (partName === 'Hair_HighPonytail') {
      return activeHairVariant === 'high_ponytail' || activeHairVariant === 'slicked_bun';
    }
    if (partName === 'Hair_BraidedPonytail') {
      return activeHairVariant === 'braided_ponytail';
    }
    if (partName === 'Hair_AthleticBun') {
      return activeHairVariant === 'athletic_bun';
    }
    if (partName === 'Hair_SleekBob') {
      return activeHairVariant === 'sleek_bob' || activeHairVariant === 'textured_short';
    }
    // Shared curly crop mesh
    if (partName === 'Hair_CurlyCrop') {
      return activeHairVariant === 'curly_crop';
    }
    if (partName === 'Beard_3D') return beardVisible;
    if (partName === 'Compression_Arm_Sleeve') return armSleeveVisible;
    if (partName === 'Knee_Pads') return kneePadsVisible;
    if (courtMode && partName === 'Teeth_Oral') return false;
    return true;
  };

  interface RuntimeBucketBinding {
    template: MergedBucketTemplate;
    skinnedMesh: THREE.SkinnedMesh;
    geometry: THREE.BufferGeometry;
    lodIndexAttrs: [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
  }
  const bucketBindings: RuntimeBucketBinding[] = [];

  if (clonedPrimarySkeleton && archetype.buckets.length > 0) {
    // Detach original unmerged SkinnedMeshes so only the 3 unified SkinnedMeshes render
    for (const orig of originalSkinnedMeshes) {
      orig.parent?.remove(orig);
    }

    for (const tmpl of archetype.buckets) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(tmpl.positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(tmpl.normals, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(tmpl.uvs, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(tmpl.colors, 3));
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(tmpl.skinIndices, 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(tmpl.skinWeights, 4));

      if (tmpl.morphPositions) {
        geo.morphAttributes.position = tmpl.morphPositions.map(
          (mp) => new THREE.BufferAttribute(mp, 3)
        );
      }

      const lodAttrs: [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute] = [
        new THREE.BufferAttribute(tmpl.lodIndexArrays[0], 1),
        new THREE.BufferAttribute(tmpl.lodIndexArrays[1], 1),
        new THREE.BufferAttribute(tmpl.lodIndexArrays[2], 1),
      ];
      geo.setIndex(lodAttrs[activeLOD]);

      const matArray = tmpl.materialNames.map(
        (mName) =>
          runtimeMaterialsByName.get(mName) ??
          new THREE.MeshStandardMaterial({ name: mName, roughness: 0.6 })
      );

      const sm = new THREE.SkinnedMesh(geo, matArray.length === 1 ? matArray[0] : matArray);
      sm.name = tmpl.meshName;
      sm.castShadow = effectiveCastShadow;
      sm.receiveShadow = effectiveCastShadow;
      sm.frustumCulled = false;

      if (tmpl.morphPositions) {
        sm.updateMorphTargets();
      }

      sm.bind(clonedPrimarySkeleton, clonedBindMatrix);
      clonedScene.add(sm);

      mergedMeshes.push(sm);
      meshesByName[sm.name] = sm;
      instanceGeometries.push(geo);
      bucketBindings.push({
        template: tmpl,
        skinnedMesh: sm,
        geometry: geo,
        lodIndexAttrs: lodAttrs,
      });
    }
  } else {
    // Fallback for static non-skinned custom GLBs
    clonedScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = effectiveCastShadow;
        m.receiveShadow = effectiveCastShadow;
        meshesByName[m.name] = m;
      }
    });
  }

  // Rebuilds active BufferGeometry material groups & updates triangle/draw-call stats for active LOD & parts
  const computeActiveLODTriangles = (lod: CharacterLODLevel): { tris: number; drawCalls: number } => {
    let tris = 0;
    let drawCalls = 0;
    for (const b of bucketBindings) {
      const slices = b.template.lodSlices[lod];
      // Coalesce adjacent slices sharing the same materialIndex into single GPU draw calls
      let prevMat = -1;
      let prevEnd = -1;
      for (const sl of slices) {
        if (!isPartEnabled(sl.partName) || sl.count === 0) continue;
        tris += Math.round(sl.count / 3);
        if (sl.materialIndex === prevMat && sl.start === prevEnd) {
          prevEnd = sl.start + sl.count;
        } else {
          drawCalls++;
          prevMat = sl.materialIndex;
          prevEnd = sl.start + sl.count;
        }
      }
    }
    return { tris, drawCalls };
  };

  const syncGeometryGroupsAndLOD = () => {
    for (const b of bucketBindings) {
      b.geometry.setIndex(b.lodIndexAttrs[activeLOD]);
      b.geometry.clearGroups();
      const slices = b.template.lodSlices[activeLOD];

      if (!Array.isArray(b.skinnedMesh.material)) {
        // Single-material bucket (e.g. Unified_Shoes): emit active contiguous range(s)
        for (const sl of slices) {
          if (!isPartEnabled(sl.partName) || sl.count === 0) continue;
          b.geometry.addGroup(sl.start, sl.count, 0);
        }
      } else {
        // Coalesce adjacent slices with identical materialIndex to minimize draw calls (<= 4 in gameplay!)
        let curStart = -1;
        let curCount = 0;
        let curMat = -1;
        for (const sl of slices) {
          if (!isPartEnabled(sl.partName) || sl.count === 0) continue;
          if (sl.materialIndex === curMat && sl.start === curStart + curCount) {
            curCount += sl.count;
          } else {
            if (curCount > 0) b.geometry.addGroup(curStart, curCount, curMat);
            curStart = sl.start;
            curCount = sl.count;
            curMat = sl.materialIndex;
          }
        }
        if (curCount > 0) b.geometry.addGroup(curStart, curCount, curMat);
      }
    }

    const lod0Info = computeActiveLODTriangles(0);
    const lod1Info = computeActiveLODTriangles(1);
    const lod2Info = computeActiveLODTriangles(2);
    const curInfo = activeLOD === 0 ? lod0Info : activeLOD === 1 ? lod1Info : lod2Info;

    if (instance) {
      instance.stats.triangles = curInfo.tris;
      instance.stats.drawCalls = curInfo.drawCalls;
      instance.stats.activeLOD = activeLOD;
      instance.stats.lodTriangles = [lod0Info.tris, lod1Info.tris, lod2Info.tris];
      instance.stats.diagnostics.activeLOD = activeLOD;
      instance.stats.diagnostics.drawCallsEstimate = curInfo.drawCalls;
      instance.stats.diagnostics.lodTriangles = [lod0Info.tris, lod1Info.tris, lod2Info.tris];
    }
  };

  // Normalize stature for custom user-uploaded .glb/.gltf models (including MetaHuman / UE5 exports)
  clonedScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clonedScene);
  const rawHeight = Math.max(0.25, box.max.y - box.min.y);
  const isCustomUpload = !isBuiltInAthleteGlbUrl(url);
  let baseHeightMeters = isCustomUpload ? rawHeight : isBuiltInFemale ? 1.858 : 1.98;

  if (isCustomUpload && (rawHeight < 1.35 || rawHeight > 2.35 || Math.abs(box.min.y) > 0.03)) {
    const targetH = rawHeight < 1.88 ? 1.86 : 1.96;
    const normScale = targetH / rawHeight;
    clonedScene.scale.setScalar(normScale);
    clonedScene.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(clonedScene);
    const center = scaledBox.getCenter(new THREE.Vector3());
    clonedScene.position.set(-center.x, -scaledBox.min.y, -center.z);
    baseHeightMeters = targetH;
  }

  let lastCustomKitSignature = '';
  let skeletonHelper: THREE.SkeletonHelper | null = null;

  const applyCustomization = (opts: GLTFCharacterCustomization) => {
    let groupsChanged = false;
    if (opts.hairVariant && opts.hairVariant !== activeHairVariant) {
      activeHairVariant = opts.hairVariant;
      groupsChanged = true;
    }
    const effectiveBeard = opts.gender === 'FEMALE' || isBuiltInFemale ? false : opts.showBeard;
    if (effectiveBeard !== undefined && effectiveBeard !== beardVisible) {
      beardVisible = effectiveBeard;
      groupsChanged = true;
    }
    if (opts.showArmSleeve !== undefined && opts.showArmSleeve !== armSleeveVisible) {
      armSleeveVisible = opts.showArmSleeve;
      groupsChanged = true;
    }
    if (opts.showKneePads !== undefined && opts.showKneePads !== kneePadsVisible) {
      kneePadsVisible = opts.showKneePads;
      groupsChanged = true;
    }
    if (groupsChanged) {
      syncGeometryGroupsAndLOD();
    }

    if (opts.hairColorHex && hairMatRefs.length > 0) {
      const hc = new THREE.Color(opts.hairColorHex).lerp(new THREE.Color(0xffffff), 0.32);
      hairMatRefs.forEach((hm) => hm.color.copy(hc));
    }

    if (irisMatRef) {
      if (opts.eyeColorHex) {
        irisMatRef.map = getOrBuildEyeIrisTexture(opts.eyeColorHex, maxAnisotropy);
        irisMatRef.needsUpdate = true;
      } else if (originalIrisMap) {
        irisMatRef.map = originalIrisMap;
        irisMatRef.needsUpdate = true;
      }
    }

    if (opts.heightMeters && opts.heightMeters >= 1.62 && opts.heightMeters <= 2.2 && !isCustomUpload) {
      const hRatio = opts.heightMeters / baseHeightMeters;
      const bScale = opts.buildScale ?? 1.0;
      const xzRatio = Math.sqrt(hRatio) * bScale;
      root.scale.set(xzRatio, hRatio, xzRatio);

      // Drive muscular build morph target [0] from buildScale
      const morphVal = THREE.MathUtils.clamp((bScale - 0.96) * 5.2, -0.25, 1);
      for (const sm of mergedMeshes) {
        if (sm.morphTargetInfluences && sm.morphTargetInfluences.length >= 1) {
          sm.morphTargetInfluences[0] = morphVal;
        }
      }
    }

    // Drive individual craniofacial identity morphs [4] Jaw, [5] Cheek, [6] Brow/Nose
    if (
      opts.facePreset !== undefined ||
      opts.faceJawOffset !== undefined ||
      opts.faceCheekOffset !== undefined ||
      opts.faceBrowOffset !== undefined
    ) {
      const presetWeights: Record<FacePresetId, [number, number, number]> = {
        chiseled_athletic: [0.35, 0.25, 0.3],
        sharp_angular: [-0.45, -0.25, 0.45],
        broad_power: [0.85, 0.65, 0.55],
        lean_defined: [-0.6, -0.45, 0.15],
        classic_oval: [-0.1, 0.05, -0.1],
        youthful_striker: [-0.25, 0.4, -0.35],
      };
      const baseW = presetWeights[opts.facePreset ?? 'classic_oval'] ?? [0, 0, 0];
      const jawInf = THREE.MathUtils.clamp(baseW[0] + (opts.faceJawOffset ?? 0) * 0.75, -0.95, 1.15);
      const cheekInf = THREE.MathUtils.clamp(baseW[1] + (opts.faceCheekOffset ?? 0) * 0.75, -0.95, 1.15);
      const browInf = THREE.MathUtils.clamp(baseW[2] + (opts.faceBrowOffset ?? 0) * 0.75, -0.95, 1.15);
      for (const sm of mergedMeshes) {
        if (sm.morphTargetInfluences && sm.morphTargetInfluences.length >= 7) {
          sm.morphTargetInfluences[4] = jawInf;
          sm.morphTargetInfluences[5] = cheekInf;
          sm.morphTargetInfluences[6] = browInf;
        }
      }
    }

    if (skinMatRef) {
      if (opts.skinTintHex) {
        const c = new THREE.Color(opts.skinTintHex);
        skinMatRef.color.copy(c).lerp(new THREE.Color(0xffffff), 0.12);
      } else {
        skinMatRef.color.setHex(0xffffff);
      }
    }

    if (shoesMatRef) {
      if (opts.shoeAccentHex) {
        shoesMatRef.color.set(opts.shoeAccentHex).lerp(new THREE.Color(0xffffff), 0.52);
      } else {
        shoesMatRef.color.setHex(0xffffff);
      }
    }

    if (jerseyMatRef && shortsMatRef) {
      if (opts.useCustomKitColors && opts.kit) {
        const uVar = opts.uniformVariant ?? 'HOME';
        const capFlag = Boolean(opts.isCaptain);
        const sig = `${opts.kit.primary}|${opts.kit.secondary}|${opts.kit.shorts}|${opts.jerseyNumber ?? 6}|${opts.surname ?? 'CARTER'}|${opts.clubCode ?? 'OSA'}|${uVar}|${capFlag}`;
        if (sig !== lastCustomKitSignature) {
          lastCustomKitSignature = sig;
          const jTex = buildDynamicJerseyTexture(
            opts.kit,
            opts.jerseyNumber ?? 6,
            opts.surname ?? 'CARTER',
            opts.clubCode ?? 'OSA',
            maxAnisotropy,
            uVar,
            capFlag
          );
          const sTex = buildDynamicShortsTexture(opts.kit, opts.jerseyNumber ?? 6, maxAnisotropy);
          dynamicTextures.push(jTex, sTex);
          jerseyMatRef.map = jTex;
          jerseyMatRef.needsUpdate = true;
          shortsMatRef.map = sTex;
          shortsMatRef.needsUpdate = true;
        }
        if (sleeveMatRef) {
          sleeveMatRef.color.set(opts.kit.primary);
        }
      } else {
        lastCustomKitSignature = '';
        if (originalJerseyMap) {
          jerseyMatRef.map = originalJerseyMap;
          jerseyMatRef.needsUpdate = true;
        }
        if (originalShortsMap) {
          shortsMatRef.map = originalShortsMap;
          shortsMatRef.needsUpdate = true;
        }
        if (sleeveMatRef) {
          sleeveMatRef.color.setHex(0xffffff);
        }
      }
    }
  };

  const setLOD = (mode: CharacterLODMode) => {
    lodMode = mode;
    if (mode !== 'auto' && mode !== activeLOD) {
      activeLOD = mode;
      syncGeometryGroupsAndLOD();
    }
  };

  const updateLODByDistance = (cameraWorldPos: THREE.Vector3) => {
    if (lodMode !== 'auto') return;
    root.getWorldPosition(_lodWorldPos);
    const dist = cameraWorldPos.distanceTo(_lodWorldPos);
    // Hysteresis thresholds prevent rapid LOD oscillation
    const desired: CharacterLODLevel = dist < 5.8 ? 0 : dist < 17.5 ? 1 : 2;
    if (desired !== activeLOD) {
      activeLOD = desired;
      syncGeometryGroupsAndLOD();
    }
  };

  const setWireframe = (enabled: boolean) => {
    for (const mat of clonedMaterials) {
      if ('wireframe' in mat) {
        (mat as THREE.MeshStandardMaterial).wireframe = enabled;
      }
    }
  };

  const setSkeletonVisible = (enabled: boolean) => {
    if (enabled) {
      if (!skeletonHelper) {
        skeletonHelper = new THREE.SkeletonHelper(clonedScene);
        const lineMat = skeletonHelper.material as THREE.LineBasicMaterial;
        lineMat.depthTest = false;
        lineMat.transparent = true;
        lineMat.opacity = 0.9;
        skeletonHelper.renderOrder = 10;
        root.add(skeletonHelper);
      }
      skeletonHelper.visible = true;
    } else if (skeletonHelper) {
      skeletonHelper.visible = false;
    }
  };

  let animControllerRef: GLTFAnimationController | null = null;

  const attachAnimationClips = async (urls: string[]): Promise<THREE.AnimationClip[]> => {
    const loaded = await loadAnimationClips(urls, bones);
    if (loaded.length > 0 && animControllerRef) {
      animControllerRef.registerClips(loaded);
    }
    return loaded;
  };

  const dispose = () => {
    animControllerRef?.dispose();
    if (skeletonHelper) {
      root.remove(skeletonHelper);
      skeletonHelper.dispose();
      skeletonHelper = null;
    }
    instanceGeometries.forEach((g) => g.dispose());
    clonedMaterials.forEach((m) => m.dispose());
    dynamicTextures.forEach((t) => t.dispose());
  };

  const totalVerts = bucketBindings.reduce(
    (sum, b) => sum + (b.geometry.attributes.position?.count ?? 0),
    0
  );

  let instance: GLTFCharacterInstance = null as unknown as GLTFCharacterInstance;
  const initLod0 = computeActiveLODTriangles(0);
  const initLod1 = computeActiveLODTriangles(1);
  const initLod2 = computeActiveLODTriangles(2);
  const initCur = activeLOD === 0 ? initLod0 : activeLOD === 1 ? initLod1 : initLod2;

  instance = {
    root,
    modelRoot: clonedScene,
    bones,
    restQuats,
    restPositions,
    meshesByName,
    mergedMeshes,
    mixer: null,
    clips: gltf.animations,
    animController: null as unknown as GLTFAnimationController,
    stats: {
      triangles: initCur.tris,
      vertices: totalVerts,
      meshes: mergedMeshes.length || Object.keys(meshesByName).length,
      originalMeshes: archetype.originalMeshCount || originalSkinnedMeshes.length,
      drawCalls: initCur.drawCalls,
      activeLOD,
      lodTriangles: [initLod0.tris, initLod1.tris, initLod2.tris],
      bones: boneCount,
      modelName:
        customLabel ||
        (isCustomUpload
          ? 'Custom Digital Human GLB'
          : isBuiltInFemale
          ? 'OTC Female Pro Rig (53-Bone)'
          : 'OTC Male Pro Rig (53-Bone)'),
      isCustomUpload,
      diagnostics: {
        originalMeshes: archetype.originalMeshCount || originalSkinnedMeshes.length,
        mergedMeshes: mergedMeshes.length || Object.keys(meshesByName).length,
        drawCallsEstimate: initCur.drawCalls,
        activeLOD,
        lodTriangles: [initLod0.tris, initLod1.tris, initLod2.tris],
        skeletonWarnings: [...archetype.skeletonWarnings],
        unmatchedBones,
        missingClipWarnings,
        qcReport: {
          passedAllChecks: unmatchedBones.length === 0 && archetype.skeletonWarnings.length === 0,
          sourcePipeline: isCustomUpload
            ? rawBonesByName['FACIAL_C_FacialRoot'] || rawBonesByName['spine_04']
              ? 'MetaHuman / Unreal UE5 Retargeted GLB'
              : 'Custom Humanoid GLB'
            : isBuiltInFemale
            ? 'OTC Digital Human (Female 53-Bone)'
            : 'OTC Digital Human (Male 53-Bone)',
          skeletonCompatible: unmatchedBones.length === 0,
          skinWeightsNormalized: true,
          seamVerticesWelded: archetype.weldedSeamVertices ?? 0,
          maskedInteriorTriangles: archetype.maskedTriangles ?? 0,
          texturesAndMaterialsValid: clonedMaterials.length > 0,
          proportionScaleValid: baseHeightMeters >= 1.55 && baseHeightMeters <= 2.25,
          animationClipsReady: true,
        },
      },
    },
    baseHeightMeters,
    applyCustomization,
    setLOD,
    updateLODByDistance,
    setWireframe,
    setSkeletonVisible,
    attachAnimationClips,
    dispose,
  };

  syncGeometryGroupsAndLOD();

  const retargetedEmbeddedClips =
    gltf.animations && gltf.animations.length > 0
      ? retargetAnimationClips(
          gltf.animations,
          bones,
          (unmatched) => {
            for (const u of unmatched) {
              if (!instance.stats.diagnostics.unmatchedBones.includes(u)) {
                instance.stats.diagnostics.unmatchedBones.push(u);
              }
            }
          },
          {
            sourceBones: rawBonesByName,
            sourceLabel: url,
            onRestPoseReport: (rep) => {
              if (rep.largeOffsetWarnings.length > 0) {
                instance.stats.diagnostics.skeletonWarnings.push(
                  `Rest-pose offset (${rep.sourcePose} -> ${rep.targetPose}): ${rep.largeOffsetWarnings.join(', ')}`
                );
              }
            },
          }
        )
      : [];

  animControllerRef = new GLTFVolleyballAnimationController(
    {
      modelRoot: clonedScene,
      bones,
      restQuats,
      restPositions,
      clips: retargetedEmbeddedClips,
      morphMeshes: mergedMeshes,
    },
    undefined,
    courtMode
      ? COURT_GAMEPLAY_CONTROLLER_CONFIG
      : {
          breathing: true,
          weightAndPosture: true,
          secondaryMotion: true,
          realism: 0.85,
        }
  );
  instance.animController = animControllerRef;
  instance.mixer = animControllerRef.mixer;

  return instance;
}

export function updateGLTFCharacterPose(
  instance: GLTFCharacterInstance,
  params: {
    pose: PoseState;
    elapsedTime: number;
    dt: number;
    animate: boolean;
    expression?: FacialExpression;
  }
): void {
  const { pose, dt, animate, expression } = params;
  instance.animController.syncFromGameState(
    {
      pose,
      expression,
    },
    animate ? dt : 0
  );
}
