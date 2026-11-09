import * as THREE from 'three';
import {
  ArmSleeveOption,
  AthletePersonality,
  AthleteSpec,
  CharacterQualityTier,
  FacePresetId,
  FacialExpression,
  FacialHairStyle,
  HairStyle,
  KitColors,
  PlayerRole,
  PoseState,
  SockLengthStyle,
} from '../engine/Types';

/**
 * Multi-tier LOD profiles matching PC Ultra / Balanced / Mobile targets:
 * - LOD0 (`high_pc`): Full 3D anatomical face (cornea + fibrous iris eyes, eyelids + curved eyelashes,
 *   sculpted nose/nostrils, outer ears, lips, 3D upper/lower teeth), strand-bumped hair with spring
 *   secondary motion, 5-digit articulated fingers + fingernails + finger tape, compression sleeves,
 *   multi-panel court shoes, and dynamic jersey hem.
 * - LOD1 (`medium`): Gameplay broadcast camera tier with optimized segments, 3D face + teeth + hair,
 *   mitt + thumb hands, full uniform/sleeves/shoes, and identical skeleton/IK rig.
 * - LOD2 (`mobile_opt`): Distant / mobile-optimized tier with streamlined limb/head primitives and zero
 *   wasted sub-millimeter polygons while maintaining silhouette, kit numbers, and animation fidelity.
 */
export type AthleteLODTier = 0 | 1 | 2;

export interface LODDetailProfile {
  tier: AthleteLODTier;
  qualityTier: CharacterQualityTier;
  label: string;
  limbRadialSegs: number;
  sphereSegs: number;
  detailed3DFace: boolean;
  eyelashesAndNails: boolean;
  individualFingers: boolean;
  shoePanels: boolean;
  targetTriBudget: string;
}

export const ATHLETE_LOD_PROFILES: Record<AthleteLODTier, LODDetailProfile> = {
  0: {
    tier: 0,
    qualityTier: 'high_pc',
    label: 'LOD0 · AAA Close-Up / PC Ultra',
    limbRadialSegs: 16,
    sphereSegs: 20,
    detailed3DFace: true,
    eyelashesAndNails: true,
    individualFingers: true,
    shoePanels: true,
    targetTriBudget: '4.8k – 6.8k tris',
  },
  1: {
    tier: 1,
    qualityTier: 'medium',
    label: 'LOD1 · Broadcast Match Gameplay',
    limbRadialSegs: 10,
    sphereSegs: 12,
    detailed3DFace: true,
    eyelashesAndNails: false,
    individualFingers: false,
    shoePanels: true,
    targetTriBudget: '2.2k – 3.1k tris',
  },
  2: {
    tier: 2,
    qualityTier: 'mobile_opt',
    label: 'LOD2 · Mobile High-FPS / Distant',
    limbRadialSegs: 6,
    sphereSegs: 8,
    detailed3DFace: false,
    eyelashesAndNails: false,
    individualFingers: false,
    shoePanels: false,
    targetTriBudget: '900 – 1.3k tris',
  },
};

export function qualityTierToLod(q: CharacterQualityTier): AthleteLODTier {
  if (q === 'high_pc') return 0;
  if (q === 'medium') return 1;
  return 2;
}

export interface ArticulatedAthleteRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  jerseyHem: THREE.Mesh;
  neck: THREE.Group;
  head: THREE.Group;
  hairDynamicNode: THREE.Group | null;
  // Facial expression & gaze rig nodes (populated on LOD0 & LOD1)
  leftEyeBall: THREE.Group | null;
  rightEyeBall: THREE.Group | null;
  leftUpperLid: THREE.Mesh | null;
  rightUpperLid: THREE.Mesh | null;
  leftBrow: THREE.Mesh | null;
  rightBrow: THREE.Mesh | null;
  jawGroup: THREE.Group | null;
  mouthGroup: THREE.Group | null;
  upperLip: THREE.Mesh | null;
  lowerLip: THREE.Mesh | null;
  upperTeeth: THREE.Mesh | null;
  lowerTeeth: THREE.Mesh | null;
  // Upper limbs + hands
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist: THREE.Group;
  leftFingerCurlGroup: THREE.Group | null;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist: THREE.Group;
  rightFingerCurlGroup: THREE.Group | null;
  // Lower limbs + ankles
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  // Court overlays (including aliases used by VolleyViewport & PlayerShowcase3D)
  selectionRing: THREE.Mesh;
  activeRing: THREE.Mesh;
  mineRing: THREE.Object3D;
  shadowDisc: THREE.Mesh;
  roleHaloRing: THREE.Mesh;
  callMineBadge: THREE.Sprite;
  // Rig biomechanical constants & telemetry
  upperArmLen: number;
  forearmLen: number;
  hipBaseY: number;
  lodTier: AthleteLODTier;
  qualityTier: CharacterQualityTier;
  triangleEstimate: number;
  triangleCount: number;
  meshCount: number;
  personality: AthletePersonality;
  // Smoothed procedural animation state (zero per-frame allocations)
  animState: {
    prevX: number;
    prevZ: number;
    smoothedSpeed: number;
    gaitPhase: number;
    leanPitch: number;
    leanRoll: number;
    hairSwingPitch: number;
    hairSwingRoll: number;
    blinkTimer: number;
    nextBlinkAt: number;
    activeExpression: FacialExpression;
  };
  disposables: Array<{ dispose: () => void }>;
  dispose: () => void;
}

// ============================================================================
// HEADLESS-SAFE PROCEDURAL PBR MICRO-TEXTURES (Cached globally)
// ============================================================================

function makeHeadlessFallbackTexture(r = 128, g = 128, b = 128): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  tex.needsUpdate = true;
  return tex;
}

let sharedSkinBumpTex: THREE.Texture | null = null;
let sharedHairBumpTex: THREE.Texture | null = null;
let sharedFabricBumpTex: THREE.Texture | null = null;
const cachedIrisTextures = new Map<string, THREE.Texture>();

function getSharedSkinMicroPoreTexture(): THREE.Texture {
  if (sharedSkinBumpTex) return sharedSkinBumpTex;
  if (typeof document === 'undefined') {
    sharedSkinBumpTex = makeHeadlessFallbackTexture(128, 128, 128);
    return sharedSkinBumpTex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 1900; i++) {
      const x = nextRand() * 128;
      const y = nextRand() * 128;
      const r = 0.55 + nextRand() * 1.1;
      const shade = nextRand() > 0.45 ? 108 : 146;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  sharedSkinBumpTex = tex;
  return tex;
}

function getSharedHairStrandBumpTexture(): THREE.Texture {
  if (sharedHairBumpTex) return sharedHairBumpTex;
  if (typeof document === 'undefined') {
    sharedHairBumpTex = makeHeadlessFallbackTexture(128, 128, 128);
    return sharedHairBumpTex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    let seed = 4201;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 420; i++) {
      const x = nextRand() * 128;
      const v = Math.round(90 + nextRand() * 75);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 0.8 + nextRand() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (nextRand() - 0.5) * 6, 42, x + (nextRand() - 0.5) * 6, 86, x, 128);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  sharedHairBumpTex = tex;
  return tex;
}

function getSharedFabricWeaveBumpTexture(): THREE.Texture {
  if (sharedFabricBumpTex) return sharedFabricBumpTex;
  if (typeof document === 'undefined') {
    sharedFabricBumpTex = makeHeadlessFallbackTexture(128, 128, 128);
    return sharedFabricBumpTex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) {
      for (let x = 0; x < 64; x += 2) {
        const isMeshHole = (x + y) % 4 === 0;
        ctx.fillStyle = isMeshHole ? '#686868' : '#969696';
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  sharedFabricBumpTex = tex;
  return tex;
}

function getCachedIrisTexture(eyeHex: string): THREE.Texture {
  const key = (eyeHex || '#3B2818').toUpperCase();
  const existing = cachedIrisTextures.get(key);
  if (existing) return existing;

  if (typeof document === 'undefined') {
    const fallback = makeHeadlessFallbackTexture(180, 160, 140);
    cachedIrisTextures.set(key, fallback);
    return fallback;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const scleraGrad = ctx.createRadialGradient(64, 64, 34, 64, 64, 64);
    scleraGrad.addColorStop(0, '#F8FAFC');
    scleraGrad.addColorStop(0.82, '#F1F5F9');
    scleraGrad.addColorStop(1, '#E5D5D0');
    ctx.fillStyle = scleraGrad;
    ctx.fillRect(0, 0, 128, 128);

    const baseCol = new THREE.Color(key);
    const limbalHex = '#' + baseCol.clone().multiplyScalar(0.38).getHexString();
    const innerColHex = '#' + baseCol.clone().lerp(new THREE.Color('#FDE68A'), 0.18).getHexString();

    ctx.fillStyle = limbalHex;
    ctx.beginPath();
    ctx.arc(64, 64, 35, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createRadialGradient(64, 64, 10, 64, 64, 33);
    irisGrad.addColorStop(0, innerColHex);
    irisGrad.addColorStop(0.55, key);
    irisGrad.addColorStop(1, limbalHex);
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(64, 64, 32.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(64, 64);
    for (let i = 0; i < 56; i++) {
      const ang = (i / 56) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(15,10,5,0.22)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 12, Math.sin(ang) * 12);
      ctx.lineTo(Math.cos(ang) * 31, Math.sin(ang) * 31);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(64, 64, 12.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(54, 53, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(73, 73, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedIrisTextures.set(key, tex);
  return tex;
}

function createJerseyNumberTexture(
  num: number,
  bgHex: string,
  trimHex: string,
  textHex: string,
  lastName: string,
  maxAniso = 1,
  captainBand?: boolean
): THREE.Texture {
  if (typeof document === 'undefined') {
    const c = new THREE.Color(bgHex);
    return makeHeadlessFallbackTexture(
      Math.round(c.r * 255),
      Math.round(c.g * 255),
      Math.round(c.b * 255)
    );
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 256);

    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
    grad.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 0, 18, 256);
    ctx.fillRect(238, 0, 18, 256);
    ctx.fillRect(54, 0, 148, 12);

    ctx.fillStyle = textHex;
    ctx.font = '700 26px "Teko", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lastName.toUpperCase().slice(0, 11), 128, 44);

    ctx.font = '800 120px "JetBrains Mono", "Inter", system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.strokeText(String(num), 128, 146);
    ctx.fillStyle = textHex;
    ctx.fillText(String(num), 128, 146);

    if (captainBand) {
      ctx.fillStyle = trimHex;
      ctx.fillRect(88, 206, 80, 10);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(88, 206, 80, 10);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createCalloutTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeHeadlessFallbackTexture(56, 189, 248);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 192, 64);
    ctx.fillStyle = 'rgba(11, 15, 23, 0.90)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(6, 8, 180, 48, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MINE!', 96, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// ANATOMY & ROLE PROPORTIONS
// ============================================================================

interface FaceShapeMultipliers {
  headWidth: number;
  headHeight: number;
  jawWidth: number;
  chinProminence: number;
  browDepth: number;
  noseLength: number;
  noseWidth: number;
  lipFullness: number;
}

const FACE_PRESET_SHAPES: Record<FacePresetId, FaceShapeMultipliers> = {
  classic_oval: {
    headWidth: 1.0,
    headHeight: 1.03,
    jawWidth: 0.96,
    chinProminence: 1.0,
    browDepth: 1.0,
    noseLength: 1.0,
    noseWidth: 0.98,
    lipFullness: 1.0,
  },
  chiseled_athletic: {
    headWidth: 1.03,
    headHeight: 1.02,
    jawWidth: 1.09,
    chinProminence: 1.12,
    browDepth: 1.14,
    noseLength: 1.06,
    noseWidth: 1.02,
    lipFullness: 0.94,
  },
  sharp_angular: {
    headWidth: 0.96,
    headHeight: 1.05,
    jawWidth: 0.9,
    chinProminence: 1.06,
    browDepth: 1.04,
    noseLength: 1.05,
    noseWidth: 0.91,
    lipFullness: 0.96,
  },
  broad_power: {
    headWidth: 1.07,
    headHeight: 0.98,
    jawWidth: 1.14,
    chinProminence: 1.05,
    browDepth: 1.08,
    noseLength: 0.96,
    noseWidth: 1.1,
    lipFullness: 1.06,
  },
  lean_defined: {
    headWidth: 0.95,
    headHeight: 1.04,
    jawWidth: 0.92,
    chinProminence: 1.02,
    browDepth: 0.98,
    noseLength: 1.04,
    noseWidth: 0.94,
    lipFullness: 0.98,
  },
  youthful_striker: {
    headWidth: 1.04,
    headHeight: 0.97,
    jawWidth: 0.95,
    chinProminence: 0.92,
    browDepth: 0.92,
    noseLength: 0.93,
    noseWidth: 0.98,
    lipFullness: 1.1,
  },
};

interface RoleSomatotype {
  shoulderScale: number;
  chestDepthScale: number;
  waistScale: number;
  pelvisScale: number;
  legLenBonus: number;
  armReachBonus: number;
  calfMuscleScale: number;
}

const ROLE_SOMATOTYPES: Record<PlayerRole, RoleSomatotype> = {
  [PlayerRole.MIDDLE_BLOCKER]: {
    shoulderScale: 1.04,
    chestDepthScale: 0.98,
    waistScale: 0.95,
    pelvisScale: 0.97,
    legLenBonus: 1.04,
    armReachBonus: 1.05,
    calfMuscleScale: 0.98,
  },
  [PlayerRole.OPPOSITE]: {
    shoulderScale: 1.07,
    chestDepthScale: 1.06,
    waistScale: 0.99,
    pelvisScale: 1.01,
    legLenBonus: 1.01,
    armReachBonus: 1.03,
    calfMuscleScale: 1.06,
  },
  [PlayerRole.OUTSIDE_HITTER]: {
    shoulderScale: 1.03,
    chestDepthScale: 1.02,
    waistScale: 0.97,
    pelvisScale: 1.0,
    legLenBonus: 1.01,
    armReachBonus: 1.02,
    calfMuscleScale: 1.04,
  },
  [PlayerRole.SETTER]: {
    shoulderScale: 0.99,
    chestDepthScale: 0.99,
    waistScale: 0.96,
    pelvisScale: 0.98,
    legLenBonus: 1.0,
    armReachBonus: 1.0,
    calfMuscleScale: 1.02,
  },
  [PlayerRole.LIBERO]: {
    shoulderScale: 0.98,
    chestDepthScale: 1.0,
    waistScale: 0.98,
    pelvisScale: 1.02,
    legLenBonus: 0.98,
    armReachBonus: 0.99,
    calfMuscleScale: 1.08,
  },
  [PlayerRole.DEFENSIVE_SPECIALIST]: {
    shoulderScale: 0.99,
    chestDepthScale: 1.0,
    waistScale: 0.97,
    pelvisScale: 1.01,
    legLenBonus: 0.99,
    armReachBonus: 0.99,
    calfMuscleScale: 1.05,
  },
};

function computeSkinLipHex(skinHex: string, isFemale: boolean): string {
  const c = new THREE.Color(skinHex);
  const lipTint = new THREE.Color(isFemale ? '#B8545B' : '#9E4F52');
  c.lerp(lipTint, isFemale ? 0.44 : 0.34);
  return '#' + c.getHexString();
}

function computeSkinWarmShadowHex(skinHex: string): string {
  const c = new THREE.Color(skinHex);
  c.lerp(new THREE.Color('#7C2D12'), 0.16);
  return '#' + c.getHexString();
}

function countGroupTelemetry(obj: THREE.Object3D): { triangles: number; meshes: number } {
  let triangles = 0;
  let meshes = 0;
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshes++;
      const geom = (child as THREE.Mesh).geometry;
      if (geom) {
        if (geom.index) {
          triangles += Math.round(geom.index.count / 3);
        } else if (geom.attributes.position) {
          triangles += Math.round(geom.attributes.position.count / 3);
        }
      }
    }
  });
  return { triangles, meshes };
}

// ============================================================================
// TWO-BONE ANALYTICAL ARM IK SOLVER (Pure & Allocation-Controlled)
// ============================================================================

export interface TwoBoneArmIKSolution {
  shoulderQuat: THREE.Quaternion;
  elbowQuat: THREE.Quaternion;
  elbowFlexAngle: number;
  clampedDistance: number;
  reachable: boolean;
}

const _ikDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikOrtho = new THREE.Vector3();
const _ikElbowPos = new THREE.Vector3();
const _ikBasisY = new THREE.Vector3();
const _ikBasisX = new THREE.Vector3();
const _ikBasisZ = new THREE.Vector3();
const _ikRotMat = new THREE.Matrix4();
const _ikForeDir = new THREE.Vector3();
const _ikInvShoulder = new THREE.Quaternion();

/**
 * Pure analytical 2-bone arm IK solver in parent (chest) local coordinates.
 * Used directly by unit tests (`simTests.ts`) and by `applyTwoBoneArmIKToLimb`.
 */
export function solveTwoBoneArmIK(
  shoulderPosLocal: THREE.Vector3,
  targetPosLocal: THREE.Vector3,
  upperLen: number,
  foreLen: number,
  sideSign: -1 | 1 = 1,
  poleHintLocal?: THREE.Vector3
): TwoBoneArmIKSolution {
  _ikDir.copy(targetPosLocal).sub(shoulderPosLocal);
  const rawDist = _ikDir.length();
  const maxElbowFlexRad = (145 * Math.PI) / 180;
  const minDistFor145 = Math.sqrt(
    Math.max(
      0.0036,
      upperLen * upperLen +
        foreLen * foreLen -
        2 * upperLen * foreLen * Math.cos(Math.PI - maxElbowFlexRad)
    )
  );
  const minReach = Math.max(0.06, Math.abs(upperLen - foreLen) + 0.015, minDistFor145);
  const maxReach = (upperLen + foreLen) * 0.992;
  const clampedDistance = Math.max(minReach, Math.min(maxReach, rawDist));
  const reachable = rawDist <= (upperLen + foreLen) * 1.05 && rawDist >= minReach * 0.5;

  const shoulderQuat = new THREE.Quaternion();
  const elbowQuat = new THREE.Quaternion();

  if (rawDist < 1e-5) {
    return {
      shoulderQuat,
      elbowQuat,
      elbowFlexAngle: 0,
      clampedDistance,
      reachable: false,
    };
  }

  _ikDir.divideScalar(rawDist);

  const cosShoulder =
    (upperLen * upperLen + clampedDistance * clampedDistance - foreLen * foreLen) /
    (2 * upperLen * clampedDistance);
  const clampedCosS = Math.max(-1, Math.min(1, cosShoulder));
  const shoulderAngle = Math.acos(clampedCosS);

  const cosElbowInternal =
    (upperLen * upperLen + foreLen * foreLen - clampedDistance * clampedDistance) /
    (2 * upperLen * foreLen);
  const elbowFlexAngle = Math.max(
    0,
    Math.min(maxElbowFlexRad, Math.PI - Math.acos(Math.max(-1, Math.min(1, cosElbowInternal))))
  );

  if (poleHintLocal) {
    _ikPole.copy(poleHintLocal).normalize();
  } else {
    _ikPole.set(sideSign * 0.36, -0.35, 0.85).normalize();
  }

  _ikOrtho.copy(_ikPole).addScaledVector(_ikDir, -_ikPole.dot(_ikDir));
  if (_ikOrtho.lengthSq() < 1e-5) {
    _ikOrtho.set(0, 0, 1).addScaledVector(_ikDir, -_ikDir.z);
  }
  if (_ikOrtho.lengthSq() < 1e-5) {
    _ikOrtho.set(1, 0, 0);
  } else {
    _ikOrtho.normalize();
  }

  _ikElbowPos
    .copy(_ikDir)
    .multiplyScalar(Math.cos(shoulderAngle) * upperLen)
    .addScaledVector(_ikOrtho, Math.sin(shoulderAngle) * upperLen);

  _ikBasisY.copy(_ikElbowPos).normalize().negate();
  _ikBasisX.crossVectors(_ikOrtho, _ikBasisY);
  if (_ikBasisX.lengthSq() < 1e-5) {
    _ikBasisX.set(1, 0, 0);
  } else {
    _ikBasisX.normalize();
  }
  _ikBasisZ.crossVectors(_ikBasisX, _ikBasisY).normalize();

  _ikRotMat.makeBasis(_ikBasisX, _ikBasisY, _ikBasisZ);
  shoulderQuat.setFromRotationMatrix(_ikRotMat).normalize();

  _ikForeDir
    .copy(_ikDir)
    .multiplyScalar(clampedDistance)
    .sub(_ikElbowPos)
    .normalize();

  _ikInvShoulder.copy(shoulderQuat).invert();
  _ikForeDir.applyQuaternion(_ikInvShoulder);

  const elbowNegY = _ikBasisY.copy(_ikForeDir).negate();
  const elbowX = _ikBasisX.set(1, 0, 0);
  const elbowZ = _ikBasisZ.crossVectors(elbowX, elbowNegY);
  if (elbowZ.lengthSq() < 1e-5) {
    elbowZ.set(0, 0, 1);
  } else {
    elbowZ.normalize();
  }
  elbowX.crossVectors(elbowNegY, elbowZ).normalize();

  _ikRotMat.makeBasis(elbowX, elbowNegY, elbowZ);
  elbowQuat.setFromRotationMatrix(_ikRotMat).normalize();

  return {
    shoulderQuat,
    elbowQuat,
    elbowFlexAngle,
    clampedDistance,
    reachable,
  };
}

const _ikLocalTarget = new THREE.Vector3();
const _ikSlerpQuat = new THREE.Quaternion();
const _poleLeftPlatform = new THREE.Vector3(-0.35, -0.5, 0.85);
const _poleRightPlatform = new THREE.Vector3(0.35, -0.5, 0.85);
const _poleOverheadL = new THREE.Vector3(-0.45, 0.25, 0.75);
const _poleOverheadR = new THREE.Vector3(0.45, 0.25, 0.75);
const _ballContactOffsetL = new THREE.Vector3();
const _ballContactOffsetR = new THREE.Vector3();
const _gazeLocalScratch = new THREE.Vector3();
const _unitX = new THREE.Vector3(1, 0, 0);

function applyTwoBoneArmIKToLimb(
  shoulder: THREE.Group,
  elbow: THREE.Group,
  upperLen: number,
  foreLen: number,
  chestGroup: THREE.Group,
  worldBallTarget: THREE.Vector3,
  sideSign: -1 | 1,
  poleHintLocal: THREE.Vector3,
  blendWeight: number
): void {
  if (blendWeight <= 0.001) return;
  chestGroup.updateWorldMatrix(true, false);
  _ikLocalTarget.copy(worldBallTarget);
  chestGroup.worldToLocal(_ikLocalTarget);

  const sol = solveTwoBoneArmIK(
    shoulder.position,
    _ikLocalTarget,
    upperLen,
    foreLen,
    sideSign,
    poleHintLocal
  );
  if (blendWeight >= 0.999) {
    shoulder.quaternion.copy(sol.shoulderQuat);
    elbow.quaternion.copy(sol.elbowQuat);
  } else {
    _ikSlerpQuat.copy(sol.shoulderQuat);
    if (shoulder.quaternion.dot(_ikSlerpQuat) < 0) {
      _ikSlerpQuat.set(-_ikSlerpQuat.x, -_ikSlerpQuat.y, -_ikSlerpQuat.z, -_ikSlerpQuat.w);
    }
    shoulder.quaternion.slerp(_ikSlerpQuat, blendWeight).normalize();

    _ikSlerpQuat.copy(sol.elbowQuat);
    if (elbow.quaternion.dot(_ikSlerpQuat) < 0) {
      _ikSlerpQuat.set(-_ikSlerpQuat.x, -_ikSlerpQuat.y, -_ikSlerpQuat.z, -_ikSlerpQuat.w);
    }
    elbow.quaternion.slerp(_ikSlerpQuat, blendWeight).normalize();
  }
}

// ============================================================================
// BUILD ARTICULATED AAA 3D VOLLEYBALL ATHLETE
// ============================================================================

export function buildArticulatedAthlete(
  spec: AthleteSpec,
  kit: KitColors,
  maxAnisotropyOrLibero: number | boolean = 1,
  qualityOrOptions:
    | CharacterQualityTier
    | { lodTier?: AthleteLODTier; castShadows?: boolean; isLibero?: boolean } = 'high_pc'
): ArticulatedAthleteRig {
  const maxAniso = typeof maxAnisotropyOrLibero === 'number' ? maxAnisotropyOrLibero : 1;
  const explicitLibero =
    typeof maxAnisotropyOrLibero === 'boolean'
      ? maxAnisotropyOrLibero
      : typeof qualityOrOptions === 'object' && qualityOrOptions.isLibero !== undefined
      ? qualityOrOptions.isLibero
      : spec.role === PlayerRole.LIBERO;

  let lodTier: AthleteLODTier = 0;
  let enableShadow = true;
  if (typeof qualityOrOptions === 'string') {
    lodTier = qualityTierToLod(qualityOrOptions);
    enableShadow = lodTier <= 1;
  } else if (qualityOrOptions) {
    lodTier = qualityOrOptions.lodTier ?? 0;
    enableShadow = qualityOrOptions.castShadows ?? lodTier <= 1;
  }

  const profile = ATHLETE_LOD_PROFILES[lodTier];
  const qualityTier = profile.qualityTier;

  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material | THREE.Texture>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const root = new THREE.Group();
  const isFemale = spec.gender === 'FEMALE';
  const roleSoma = ROLE_SOMATOTYPES[spec.role] ?? ROLE_SOMATOTYPES[PlayerRole.OUTSIDE_HITTER];
  const personality: AthletePersonality = spec.personality ?? 'disciplined_pro';

  const hScale = spec.heightMeters / 1.88;
  const presetBuildOffset =
    spec.bodyBuild === 'broad_muscular'
      ? 0.08
      : spec.bodyBuild === 'lean_agile'
      ? -0.055
      : spec.bodyBuild === 'tall_rangy'
      ? -0.025
      : 0;
  const buildFactor = presetBuildOffset + ((spec.buildScale ?? 1.0) - 1.0) * 0.65;
  const genderShoulder = isFemale ? 0.905 : 1.02;
  const genderPelvis = isFemale ? 1.045 : 0.985;
  const genderWaist = isFemale ? 0.89 : 0.98;

  const shoulderMult =
    (1 + buildFactor) * (spec.shoulderWidthRatio ?? 1.0) * roleSoma.shoulderScale * genderShoulder;
  const torsoLenMult = spec.torsoLengthRatio ?? 1.0;
  const armLenMult = (spec.armLengthRatio ?? 1.0) * roleSoma.armReachBonus;
  const legLenMult = roleSoma.legLenBonus;
  const limbThick = (1 + buildFactor * 0.72) * (isFemale ? 0.92 : 1.0);

  const jerseyColor = explicitLibero ? kit.liberoPrimary : kit.primary;
  const trimColor = explicitLibero ? kit.primary : kit.secondary;
  const sockLength: SockLengthStyle =
    spec.sockLength ?? (isFemale ? 'high_compression' : 'mid_crew');
  const armSleeve: ArmSleeveOption = spec.armSleeve ?? 'none';

  const resolvedSkinHex = spec.skinHex || '#E2AC85';
  const resolvedHairHex = spec.hairHex || '#27272A';

  // PBR Materials: Subsurface-warm epidermal micro-pore skin (non-plastic)
  const skinBumpMap = getSharedSkinMicroPoreTexture();
  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: resolvedSkinHex,
      roughness: 0.56,
      metalness: 0.0,
      bumpMap: lodTier <= 1 ? skinBumpMap : null,
      bumpScale: lodTier === 0 ? 0.0022 : 0.0012,
      sheen: 0.34,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(computeSkinWarmShadowHex(resolvedSkinHex)),
      clearcoat: 0.08,
      clearcoatRoughness: 0.52,
    })
  );

  const hairBumpMap = getSharedHairStrandBumpTexture();
  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: resolvedHairHex,
      roughness: 0.44,
      metalness: 0.04,
      bumpMap: lodTier <= 1 ? hairBumpMap : null,
      bumpScale: 0.0038,
      sheen: 0.48,
      sheenRoughness: 0.36,
      sheenColor: new THREE.Color(resolvedHairHex).lerp(new THREE.Color('#FFFFFF'), 0.25),
      clearcoat: 0.1,
      clearcoatRoughness: 0.45,
    })
  );

  const facialHairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(resolvedHairHex).multiplyScalar(0.84),
      roughness: 0.72,
      bumpMap: lodTier <= 1 ? hairBumpMap : null,
      bumpScale: 0.0025,
    })
  );

  const jerseyNumTex = trackMat(
    createJerseyNumberTexture(
      spec.jerseyNumber,
      jerseyColor,
      trimColor,
      '#FFFFFF',
      spec.lastName,
      maxAniso,
      spec.captainBand
    )
  );
  const fabricBump = getSharedFabricWeaveBumpTexture();

  const jerseyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: jerseyNumTex,
      bumpMap: lodTier <= 1 ? fabricBump : null,
      bumpScale: 0.0018,
      roughness: 0.64,
      metalness: 0.02,
      sheen: 0.22,
      sheenRoughness: 0.68,
    })
  );

  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.48,
      metalness: 0.06,
    })
  );

  const shortsMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: kit.shorts,
      bumpMap: lodTier <= 1 ? fabricBump : null,
      bumpScale: 0.0015,
      roughness: 0.68,
      metalness: 0.02,
      sheen: 0.16,
    })
  );

  const compressionSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      roughness: 0.52,
      bumpMap: lodTier <= 1 ? fabricBump : null,
      bumpScale: 0.001,
    })
  );

  const shoeUpperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: kit.shoes,
      roughness: 0.38,
      metalness: 0.08,
    })
  );

  const shoeMidsoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      roughness: 0.46,
    })
  );

  const shoeGumSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#B45309',
      roughness: 0.74,
    })
  );

  const kneePadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#18181B',
      roughness: 0.62,
      bumpMap: lodTier <= 1 ? fabricBump : null,
      bumpScale: 0.0012,
    })
  );

  const sockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      roughness: 0.76,
      bumpMap: lodTier <= 1 ? fabricBump : null,
      bumpScale: 0.0014,
    })
  );

  const fingerTapeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F1F5F9',
      roughness: 0.82,
    })
  );

  // --------------------------------------------------------------------------
  // 1. PELVIS, SPINE, SCULPTED CHEST & DYNAMIC JERSEY HEM
  // --------------------------------------------------------------------------
  const hipBaseY = 0.97 * hScale * legLenMult;
  const hips = new THREE.Group();
  hips.position.set(0, hipBaseY, 0);
  root.add(hips);

  const pelvisW = 0.315 * hScale * shoulderMult * roleSoma.pelvisScale * genderPelvis;
  const pelvisD = 0.21 * hScale * (1 + buildFactor * 0.45) * (isFemale ? 1.03 : 0.98);
  const pelvisGeo = trackGeo(
    new THREE.CylinderGeometry(
      pelvisW * 0.46,
      pelvisW * 0.5,
      0.175 * hScale,
      profile.limbRadialSegs
    )
  );
  pelvisGeo.scale(1.0, 1.0, pelvisD / Math.max(0.08, pelvisW));
  const pelvisMesh = new THREE.Mesh(pelvisGeo, shortsMat);
  pelvisMesh.castShadow = enableShadow;
  hips.add(pelvisMesh);

  const spine = new THREE.Group();
  spine.position.set(0, 0.085 * hScale, 0);
  hips.add(spine);

  const waistRadiusTop = 0.146 * hScale * shoulderMult * roleSoma.waistScale;
  const waistRadiusBot = 0.132 * hScale * shoulderMult * genderWaist;
  const waistGeo = trackGeo(
    new THREE.CylinderGeometry(
      waistRadiusTop,
      waistRadiusBot,
      0.19 * hScale * torsoLenMult,
      profile.limbRadialSegs
    )
  );
  waistGeo.scale(1.0, 1.0, 0.68);
  const waistMesh = new THREE.Mesh(waistGeo, jerseyMat);
  waistMesh.position.set(0, 0.095 * hScale * torsoLenMult, 0);
  waistMesh.castShadow = enableShadow;
  spine.add(waistMesh);

  const jerseyHemGeo = trackGeo(
    new THREE.CylinderGeometry(
      waistRadiusBot * 1.03,
      waistRadiusBot * 1.09,
      0.065 * hScale,
      profile.limbRadialSegs,
      1,
      false
    )
  );
  jerseyHemGeo.scale(1.0, 1.0, 0.72);
  const jerseyHem = new THREE.Mesh(jerseyHemGeo, trimMat);
  jerseyHem.position.set(0, 0.01 * hScale, 0);
  spine.add(jerseyHem);

  const chest = new THREE.Group();
  chest.position.set(0, 0.17 * hScale * torsoLenMult, 0);
  spine.add(chest);

  const chestHeight = 0.345 * hScale * torsoLenMult;
  const chestTopR = 0.185 * hScale * shoulderMult;
  const chestBotR = waistRadiusTop * 1.01;
  const chestGeo = trackGeo(
    new THREE.CylinderGeometry(chestTopR, chestBotR, chestHeight, profile.limbRadialSegs)
  );
  chestGeo.scale(1.0, 1.0, 0.66 * roleSoma.chestDepthScale);
  const chestMesh = new THREE.Mesh(chestGeo, jerseyMat);
  chestMesh.position.set(0, chestHeight * 0.5, 0);
  chestMesh.castShadow = enableShadow;
  chest.add(chestMesh);

  if (lodTier <= 1) {
    const pecGeo = trackGeo(
      new THREE.SphereGeometry(
        0.082 * hScale * (isFemale ? 0.96 : 1.04),
        profile.limbRadialSegs,
        10
      )
    );
    [-1, 1].forEach((side) => {
      const pec = new THREE.Mesh(pecGeo, jerseyMat);
      pec.scale.set(1.08, isFemale ? 0.92 : 0.78, isFemale ? 0.76 : 0.58);
      pec.position.set(
        side * 0.068 * hScale * shoulderMult,
        chestHeight * 0.66,
        0.072 * hScale * roleSoma.chestDepthScale
      );
      chest.add(pec);
    });
  }

  const collarGeo = trackGeo(
    new THREE.TorusGeometry(0.088 * hScale, 0.013 * hScale, 8, profile.limbRadialSegs)
  );
  const collarMesh = new THREE.Mesh(collarGeo, trimMat);
  collarMesh.rotation.x = Math.PI / 2 + 0.16;
  collarMesh.scale.set(1.02, 0.85, 1.0);
  collarMesh.position.set(0, chestHeight + 0.004 * hScale, 0.012 * hScale);
  chest.add(collarMesh);

  // --------------------------------------------------------------------------
  // 2. NECK, REALISTIC 3D CRANIUM, EYES, EYELASHES, TEETH, BEARD & 10 HAIRS
  // --------------------------------------------------------------------------
  const neck = new THREE.Group();
  neck.position.set(0, chestHeight + 0.012 * hScale, 0);
  chest.add(neck);

  const neckRadius = 0.052 * hScale * (isFemale ? 0.88 : 1.02);
  const neckGeo = trackGeo(
    new THREE.CylinderGeometry(
      neckRadius * 0.92,
      neckRadius * 1.12,
      0.095 * hScale,
      profile.limbRadialSegs
    )
  );
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.set(0, 0.042 * hScale, -0.004 * hScale);
  neck.add(neckMesh);

  if (lodTier === 0) {
    const clavicleGeo = trackGeo(
      new THREE.CapsuleGeometry(0.011 * hScale, 0.09 * hScale, 4, 8)
    );
    [-1, 1].forEach((side) => {
      const clav = new THREE.Mesh(clavicleGeo, skinMat);
      clav.position.set(side * 0.058 * hScale, -0.004 * hScale, 0.048 * hScale);
      clav.rotation.z = side * (Math.PI / 2 - 0.18);
      neck.add(clav);
    });
  }

  const head = new THREE.Group();
  head.position.set(0, 0.086 * hScale, 0.006 * hScale);
  neck.add(head);

  const faceShape =
    FACE_PRESET_SHAPES[spec.facePreset ?? 'classic_oval'] ?? FACE_PRESET_SHAPES.classic_oval;
  const headR = 0.108 * hScale * (isFemale ? 0.96 : 1.0);

  const craniumGeo = trackGeo(
    new THREE.SphereGeometry(headR, profile.sphereSegs, profile.sphereSegs)
  );
  const craniumMesh = new THREE.Mesh(craniumGeo, skinMat);
  craniumMesh.scale.set(faceShape.headWidth * 0.95, faceShape.headHeight * 1.06, 1.01);
  craniumMesh.position.set(0, headR * 0.96, 0);
  craniumMesh.castShadow = enableShadow;
  head.add(craniumMesh);

  let leftEyeBall: THREE.Group | null = null;
  let rightEyeBall: THREE.Group | null = null;
  let leftUpperLid: THREE.Mesh | null = null;
  let rightUpperLid: THREE.Mesh | null = null;
  let leftBrow: THREE.Mesh | null = null;
  let rightBrow: THREE.Mesh | null = null;
  let jawGroup: THREE.Group | null = null;
  let mouthGroup: THREE.Group | null = null;
  let upperLip: THREE.Mesh | null = null;
  let lowerLip: THREE.Mesh | null = null;
  let upperTeeth: THREE.Mesh | null = null;
  let lowerTeeth: THREE.Mesh | null = null;

  if (profile.detailed3DFace) {
    jawGroup = new THREE.Group();
    jawGroup.position.set(0, headR * 0.62, headR * 0.05);
    head.add(jawGroup);

    const jawScaleW = faceShape.jawWidth * (isFemale ? 0.91 : 1.0);
    const jawGeo = trackGeo(
      new THREE.CylinderGeometry(
        headR * 0.72 * jawScaleW,
        headR * 0.45 * jawScaleW,
        headR * 0.68,
        profile.limbRadialSegs
      )
    );
    const jawMesh = new THREE.Mesh(jawGeo, skinMat);
    jawMesh.scale.set(0.95, 1.0, 0.9 * faceShape.chinProminence);
    jawMesh.position.set(0, -headR * 0.12, headR * 0.08);
    jawGroup.add(jawMesh);

    const chinGeo = trackGeo(new THREE.SphereGeometry(headR * 0.25, 12, 10));
    const chinMesh = new THREE.Mesh(chinGeo, skinMat);
    chinMesh.scale.set(
      jawScaleW * (isFemale ? 0.94 : 1.08),
      0.76,
      1.04 * faceShape.chinProminence
    );
    chinMesh.position.set(0, -headR * 0.37, headR * 0.56 * faceShape.chinProminence);
    jawGroup.add(chinMesh);

    const cheekGeo = trackGeo(new THREE.SphereGeometry(headR * 0.28, 10, 10));
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(cheekGeo, skinMat);
      cheek.scale.set(0.92, 0.76, 0.86);
      cheek.position.set(side * headR * 0.52 * faceShape.headWidth, headR * 0.76, headR * 0.58);
      head.add(cheek);
    });

    const browRidgeGeo = trackGeo(
      new THREE.CapsuleGeometry(headR * 0.105, headR * 0.66, 4, 8)
    );
    const browRidge = new THREE.Mesh(browRidgeGeo, skinMat);
    browRidge.rotation.z = Math.PI / 2;
    browRidge.scale.set(1.0, 1.0, (isFemale ? 0.72 : 0.95) * faceShape.browDepth);
    browRidge.position.set(0, headR * 1.08, headR * 0.78);
    head.add(browRidge);

    const noseBridgeGeo = trackGeo(
      new THREE.CapsuleGeometry(
        headR * 0.072 * faceShape.noseWidth,
        headR * 0.28 * faceShape.noseLength,
        4,
        10
      )
    );
    const noseBridge = new THREE.Mesh(noseBridgeGeo, skinMat);
    noseBridge.position.set(0, headR * 0.87, headR * 0.92);
    noseBridge.rotation.x = -0.27;
    head.add(noseBridge);

    const noseTipGeo = trackGeo(
      new THREE.SphereGeometry(headR * 0.108 * faceShape.noseWidth, 12, 10)
    );
    const noseTip = new THREE.Mesh(noseTipGeo, skinMat);
    noseTip.scale.set(1.06, 0.84, 1.12);
    noseTip.position.set(0, headR * 0.71, headR * 1.02);
    head.add(noseTip);

    if (lodTier === 0) {
      const nostrilMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#27130E', roughness: 0.9 })
      );
      const alaGeo = trackGeo(new THREE.SphereGeometry(headR * 0.068, 8, 8));
      const nostrilGeo = trackGeo(new THREE.SphereGeometry(headR * 0.032, 6, 6));
      [-1, 1].forEach((side) => {
        const ala = new THREE.Mesh(alaGeo, skinMat);
        ala.scale.set(0.95, 0.78, 0.95);
        ala.position.set(side * headR * 0.095 * faceShape.noseWidth, headR * 0.695, headR * 0.955);
        head.add(ala);

        const nostril = new THREE.Mesh(nostrilGeo, nostrilMat);
        nostril.scale.set(1.1, 0.52, 1.2);
        nostril.position.set(
          side * headR * 0.068 * faceShape.noseWidth,
          headR * 0.655,
          headR * 0.975
        );
        head.add(nostril);
      });
    }

    const earOuterGeo = trackGeo(
      new THREE.TorusGeometry(headR * 0.145, headR * 0.042, 7, 14, Math.PI * 1.38)
    );
    const earPlateGeo = trackGeo(new THREE.SphereGeometry(headR * 0.135, 8, 8));
    [-1, 1].forEach((side) => {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * headR * 0.89 * faceShape.headWidth, headR * 0.83, -headR * 0.04);
      earGrp.rotation.y = side * 0.34;
      earGrp.rotation.z = side * -0.1;

      const plate = new THREE.Mesh(earPlateGeo, skinMat);
      plate.scale.set(0.32, 1.15, 0.76);
      earGrp.add(plate);

      const helix = new THREE.Mesh(earOuterGeo, skinMat);
      helix.rotation.y = Math.PI / 2;
      helix.rotation.z = side > 0 ? -0.9 : 2.2;
      earGrp.add(helix);

      head.add(earGrp);
    });

    const irisTex = getCachedIrisTexture(spec.eyeHex ?? '#3B2818');
    const eyeballMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: irisTex,
        roughness: 0.08,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        ior: 1.38,
      })
    );

    const lashMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#111115',
        roughness: 0.55,
      })
    );

    const eyeRadius = headR * 0.132;
    const eyeSphereGeo = trackGeo(new THREE.SphereGeometry(eyeRadius, 16, 14));
    eyeSphereGeo.rotateY(-Math.PI / 2);

    const upperLidGeo = trackGeo(
      new THREE.SphereGeometry(eyeRadius * 1.09, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)
    );
    const lowerLidGeo = trackGeo(
      new THREE.SphereGeometry(
        eyeRadius * 1.07,
        12,
        6,
        0,
        Math.PI * 2,
        Math.PI * 0.62,
        Math.PI * 0.38
      )
    );
    const lashArcGeo = profile.eyelashesAndNails
      ? trackGeo(
          new THREE.TorusGeometry(
            eyeRadius * 1.05,
            headR * (isFemale ? 0.016 : 0.011),
            5,
            12,
            Math.PI * 0.82
          )
        )
      : null;

    const buildEyeUnit = (side: -1 | 1) => {
      const socket = new THREE.Group();
      socket.position.set(side * headR * 0.335 * faceShape.headWidth, headR * 0.955, headR * 0.77);

      const ballGroup = new THREE.Group();
      const scleraIrisMesh = new THREE.Mesh(eyeSphereGeo, eyeballMat);
      ballGroup.add(scleraIrisMesh);
      socket.add(ballGroup);

      const uLid = new THREE.Mesh(upperLidGeo, skinMat);
      uLid.rotation.x = -0.34;
      socket.add(uLid);

      if (lashArcGeo) {
        const lash = new THREE.Mesh(lashArcGeo, lashMat);
        lash.rotation.x = Math.PI * 0.42;
        lash.rotation.z = Math.PI * 0.09;
        lash.position.set(0, eyeRadius * 0.04, eyeRadius * 0.22);
        uLid.add(lash);
      }

      const lLid = new THREE.Mesh(lowerLidGeo, skinMat);
      lLid.rotation.x = 0.14;
      socket.add(lLid);

      head.add(socket);
      return { ballGroup, uLid };
    };

    const leftEye = buildEyeUnit(-1);
    const rightEye = buildEyeUnit(1);
    leftEyeBall = leftEye.ballGroup;
    rightEyeBall = rightEye.ballGroup;
    leftUpperLid = leftEye.uLid;
    rightUpperLid = rightEye.uLid;

    const browThickness = headR * (isFemale ? 0.025 : 0.034);
    const browGeo = trackGeo(new THREE.CapsuleGeometry(browThickness, headR * 0.23, 4, 8));
    leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.rotation.z = Math.PI / 2 - 0.08;
    leftBrow.position.set(-headR * 0.345 * faceShape.headWidth, headR * 1.115, headR * 0.875);
    head.add(leftBrow);

    rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.rotation.z = Math.PI / 2 + 0.08;
    rightBrow.position.set(headR * 0.345 * faceShape.headWidth, headR * 1.115, headR * 0.875);
    head.add(rightBrow);

    mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, headR * 0.515, headR * 0.855);
    head.add(mouthGroup);

    const lipMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: computeSkinLipHex(resolvedSkinHex, isFemale),
        roughness: 0.42,
        clearcoat: isFemale ? 0.22 : 0.12,
        clearcoatRoughness: 0.38,
      })
    );
    const oralCavityMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#3B0D11', roughness: 0.88 })
    );
    const teethMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#F8FAFC',
        roughness: 0.22,
        clearcoat: 0.45,
        clearcoatRoughness: 0.2,
      })
    );

    const oralBackGeo = trackGeo(new THREE.BoxGeometry(headR * 0.32, headR * 0.14, headR * 0.08));
    const oralBack = new THREE.Mesh(oralBackGeo, oralCavityMat);
    oralBack.position.set(0, 0, -headR * 0.045);
    mouthGroup.add(oralBack);

    const teethArchGeo = trackGeo(
      new THREE.CylinderGeometry(
        headR * 0.145,
        headR * 0.145,
        headR * 0.046,
        12,
        1,
        true,
        -Math.PI * 0.42,
        Math.PI * 0.84
      )
    );
    upperTeeth = new THREE.Mesh(teethArchGeo, teethMat);
    upperTeeth.position.set(0, headR * 0.018, -headR * 0.11);
    upperTeeth.visible = false;
    mouthGroup.add(upperTeeth);

    lowerTeeth = new THREE.Mesh(teethArchGeo, teethMat);
    lowerTeeth.position.set(0, -headR * 0.024, -headR * 0.115);
    lowerTeeth.visible = false;
    mouthGroup.add(lowerTeeth);

    const lipRadius = headR * 0.036 * faceShape.lipFullness * (isFemale ? 1.08 : 1.0);
    const upperLipGeo = trackGeo(new THREE.CapsuleGeometry(lipRadius * 0.9, headR * 0.25, 4, 10));
    upperLip = new THREE.Mesh(upperLipGeo, lipMat);
    upperLip.rotation.z = Math.PI / 2;
    upperLip.scale.set(1.0, 1.0, 0.72);
    upperLip.position.set(0, headR * 0.025, 0.004);
    mouthGroup.add(upperLip);

    const lowerLipGeo = trackGeo(new THREE.CapsuleGeometry(lipRadius * 1.04, headR * 0.22, 4, 10));
    lowerLip = new THREE.Mesh(lowerLipGeo, lipMat);
    lowerLip.rotation.z = Math.PI / 2;
    lowerLip.scale.set(1.0, 1.0, 0.8);
    lowerLip.position.set(0, -headR * 0.026, 0);
    mouthGroup.add(lowerLip);

    const facialHair: FacialHairStyle = spec.facialHair ?? 'none';
    if (facialHair !== 'none' && !isFemale) {
      if (
        facialHair === 'athletic_mustache' ||
        facialHair === 'goatee' ||
        facialHair === 'short_boxed_beard'
      ) {
        const stacheGeo = trackGeo(new THREE.CapsuleGeometry(headR * 0.034, headR * 0.24, 4, 8));
        const stache = new THREE.Mesh(stacheGeo, facialHairMat);
        stache.rotation.z = Math.PI / 2;
        stache.position.set(0, headR * 0.068, headR * 0.015);
        mouthGroup.add(stache);
      }

      if (facialHair === 'goatee' || facialHair === 'short_boxed_beard') {
        const chinBeardGeo = trackGeo(new THREE.SphereGeometry(headR * 0.265, 12, 10));
        const chinBeard = new THREE.Mesh(chinBeardGeo, facialHairMat);
        chinBeard.scale.set(0.95, 0.78, 1.06);
        chinBeard.position.set(0, -headR * 0.38, headR * 0.56 * faceShape.chinProminence);
        jawGroup.add(chinBeard);
      }

      if (facialHair === 'short_boxed_beard' || facialHair === 'light_stubble') {
        const beardMatChoice =
          facialHair === 'light_stubble'
            ? trackMat(
                new THREE.MeshStandardMaterial({
                  color: new THREE.Color(resolvedSkinHex).lerp(
                    new THREE.Color(resolvedHairHex),
                    0.38
                  ),
                  roughness: 0.78,
                  bumpMap: hairBumpMap,
                  bumpScale: 0.002,
                })
              )
            : facialHairMat;

        const jawStrapGeo = trackGeo(
          new THREE.CylinderGeometry(
            headR * 0.735 * jawScaleW,
            headR * 0.47 * jawScaleW,
            headR * 0.44,
            profile.limbRadialSegs,
            1,
            false,
            -Math.PI * 0.65,
            Math.PI * 1.3
          )
        );
        const jawStrap = new THREE.Mesh(jawStrapGeo, beardMatChoice);
        jawStrap.scale.set(0.96, 1.0, 0.93 * faceShape.chinProminence);
        jawStrap.position.set(0, -headR * 0.22, headR * 0.09);
        jawGroup.add(jawStrap);
      }
    }
  } else {
    const simpleEyeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.3 })
    );
    const eyeDotGeo = trackGeo(new THREE.SphereGeometry(headR * 0.09, 6, 6));
    [-1, 1].forEach((side) => {
      const eyeDot = new THREE.Mesh(eyeDotGeo, simpleEyeMat);
      eyeDot.position.set(side * headR * 0.32, headR * 0.96, headR * 0.88);
      head.add(eyeDot);
    });
  }

  if (spec.visorAccessory) {
    const visorLensMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: trimColor,
        roughness: 0.12,
        metalness: 0.35,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.82,
      })
    );
    const visorGeo = trackGeo(
      new THREE.CylinderGeometry(
        headR * 0.96 * faceShape.headWidth,
        headR * 0.96 * faceShape.headWidth,
        headR * 0.28,
        14,
        1,
        true,
        -Math.PI * 0.38,
        Math.PI * 0.76
      )
    );
    const visor = new THREE.Mesh(visorGeo, visorLensMat);
    visor.position.set(0, headR * 0.96, headR * 0.06);
    head.add(visor);
  }

  // --------------------------------------------------------------------------
  // 3. 10 VOLLEYBALL HAIRSTYLES + SPRING SECONDARY MOTION
  // --------------------------------------------------------------------------
  let hairDynamicNode: THREE.Group | null = null;
  const hairCapGeo = trackGeo(
    new THREE.SphereGeometry(
      headR * 1.035,
      profile.sphereSegs,
      Math.max(8, Math.floor(profile.sphereSegs * 0.75)),
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.62
    )
  );
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.scale.set(faceShape.headWidth * 0.96, faceShape.headHeight * 1.05, 1.03);
  hairCap.position.set(0, headR * 1.02, -0.005 * hScale);
  hairCap.rotation.x = -0.15;
  head.add(hairCap);

  const napeGeo = trackGeo(
    new THREE.SphereGeometry(
      headR * 0.95,
      12,
      10,
      Math.PI * 0.65,
      Math.PI * 1.7,
      Math.PI * 0.28,
      Math.PI * 0.5
    )
  );
  const napeHair = new THREE.Mesh(napeGeo, hairMat);
  napeHair.scale.set(faceShape.headWidth * 0.95, 1.0, 1.02);
  napeHair.position.set(0, headR * 0.94, -0.012 * hScale);
  head.add(napeHair);

  const hairStyle: HairStyle = spec.hairStyle;

  if (hairStyle === 'swept_quiff') {
    hairDynamicNode = new THREE.Group();
    hairDynamicNode.position.set(0, headR * 1.78, headR * 0.56);
    head.add(hairDynamicNode);

    const quiffGeo = trackGeo(new THREE.CapsuleGeometry(headR * 0.25, headR * 0.44, 5, 10));
    const quiff = new THREE.Mesh(quiffGeo, hairMat);
    quiff.rotation.z = Math.PI / 2 - 0.14;
    quiff.rotation.x = -0.36;
    hairDynamicNode.add(quiff);
  } else if (hairStyle === 'textured_crop') {
    const fringeGeo = trackGeo(new THREE.CapsuleGeometry(headR * 0.19, headR * 0.52, 5, 10));
    const fringe = new THREE.Mesh(fringeGeo, hairMat);
    fringe.rotation.z = Math.PI / 2;
    fringe.position.set(0, headR * 1.62, headR * 0.66);
    head.add(fringe);
  } else if (hairStyle === 'curly_taper' || hairStyle === 'athletic_waves') {
    hairDynamicNode = new THREE.Group();
    hairDynamicNode.position.set(0, headR * 1.72, headR * 0.08);
    head.add(hairDynamicNode);

    const puffCount = lodTier === 2 ? 4 : hairStyle === 'athletic_waves' ? 9 : 7;
    const curlGeo = trackGeo(
      new THREE.SphereGeometry(
        headR * (hairStyle === 'athletic_waves' ? 0.27 : 0.31),
        8,
        8
      )
    );
    for (let i = 0; i < puffCount; i++) {
      const ang = (i / puffCount) * Math.PI * 2;
      const puff = new THREE.Mesh(curlGeo, hairMat);
      puff.position.set(
        Math.cos(ang) * headR * 0.42,
        (i % 2) * headR * 0.08,
        Math.sin(ang) * headR * 0.44
      );
      if (hairStyle === 'athletic_waves') {
        puff.scale.set(1.18, 0.78, 1.22);
      }
      hairDynamicNode.add(puff);
    }
  } else if (hairStyle === 'ponytail') {
    hairDynamicNode = new THREE.Group();
    hairDynamicNode.position.set(0, headR * 1.24, -headR * 0.92);
    head.add(hairDynamicNode);

    const tieGeo = trackGeo(new THREE.TorusGeometry(headR * 0.14, headR * 0.04, 6, 12));
    const tie = new THREE.Mesh(tieGeo, trimMat);
    hairDynamicNode.add(tie);

    const tailUpperGeo = trackGeo(new THREE.CapsuleGeometry(headR * 0.17, headR * 0.48, 5, 10));
    const tailUpper = new THREE.Mesh(tailUpperGeo, hairMat);
    tailUpper.position.set(0, -headR * 0.24, -headR * 0.24);
    tailUpper.rotation.x = 0.62;
    hairDynamicNode.add(tailUpper);

    const tailTipGeo = trackGeo(new THREE.ConeGeometry(headR * 0.15, headR * 0.42, 10));
    const tailTip = new THREE.Mesh(tailTipGeo, hairMat);
    tailTip.position.set(0, -headR * 0.56, -headR * 0.42);
    tailTip.rotation.x = Math.PI - 0.45;
    hairDynamicNode.add(tailTip);
  } else if (hairStyle === 'long_braid') {
    hairDynamicNode = new THREE.Group();
    hairDynamicNode.position.set(0, headR * 1.15, -headR * 0.92);
    head.add(hairDynamicNode);

    const braidTieGeo = trackGeo(new THREE.TorusGeometry(headR * 0.13, headR * 0.036, 6, 10));
    const braidTie = new THREE.Mesh(braidTieGeo, trimMat);
    hairDynamicNode.add(braidTie);

    const knotCount = lodTier === 2 ? 4 : 6;
    const braidKnotGeo = trackGeo(new THREE.SphereGeometry(headR * 0.145, 8, 8));
    for (let k = 0; k < knotCount; k++) {
      const knot = new THREE.Mesh(braidKnotGeo, hairMat);
      const shrink = 1 - k * 0.09;
      knot.scale.set(shrink * 1.05, shrink * 0.85, shrink);
      knot.position.set(
        (k % 2 === 0 ? 1 : -1) * headR * 0.025,
        -headR * (0.14 + k * 0.19),
        -headR * (0.08 + k * 0.05)
      );
      hairDynamicNode.add(knot);
    }
  } else if (hairStyle === 'bun') {
    hairDynamicNode = new THREE.Group();
    hairDynamicNode.position.set(0, headR * 1.48, -headR * 0.88);
    head.add(hairDynamicNode);

    const bunTieGeo = trackGeo(new THREE.TorusGeometry(headR * 0.18, headR * 0.035, 6, 12));
    const bunTie = new THREE.Mesh(bunTieGeo, trimMat);
    hairDynamicNode.add(bunTie);

    const bunGeo = trackGeo(new THREE.SphereGeometry(headR * 0.34, 12, 12));
    const bun = new THREE.Mesh(bunGeo, hairMat);
    bun.position.set(0, headR * 0.06, -headR * 0.14);
    hairDynamicNode.add(bun);
  } else if (hairStyle === 'headband') {
    const bandGeo = trackGeo(
      new THREE.CylinderGeometry(
        headR * 1.06 * faceShape.headWidth,
        headR * 1.06 * faceShape.headWidth,
        0.044 * hScale,
        profile.sphereSegs,
        1,
        true
      )
    );
    const band = new THREE.Mesh(bandGeo, trimMat);
    band.position.set(0, headR * 1.22, 0.004 * hScale);
    band.rotation.x = -0.08;
    head.add(band);
  } else if (hairStyle === 'buzz') {
    hairCap.scale.multiplyScalar(0.985);
  }

  // --------------------------------------------------------------------------
  // 4. ARMS, COMPRESSION SLEEVES & 5-DIGIT ARTICULATED HANDS + NAILS + TAPE
  // --------------------------------------------------------------------------
  const upperArmLen = 0.295 * hScale * armLenMult;
  const forearmLen = 0.265 * hScale * armLenMult;

  const deltoidGeo = trackGeo(
    new THREE.SphereGeometry(0.062 * hScale * limbThick, profile.limbRadialSegs, 10)
  );
  const upperArmGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.049 * hScale * limbThick,
      0.041 * hScale * limbThick,
      upperArmLen,
      profile.limbRadialSegs
    )
  );
  const elbowJointGeo = trackGeo(
    new THREE.SphereGeometry(0.041 * hScale * limbThick, profile.limbRadialSegs, 8)
  );
  const forearmGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.041 * hScale * limbThick,
      0.031 * hScale * limbThick,
      forearmLen,
      profile.limbRadialSegs
    )
  );
  const wristBandGeo = trackGeo(
    new THREE.CylinderGeometry(0.034 * hScale, 0.033 * hScale, 0.032 * hScale, 10)
  );

  const nailMat = profile.eyelashesAndNails
    ? trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#F3D2C8',
          roughness: 0.28,
          clearcoat: 0.65,
        })
      )
    : null;

  const buildHand = (
    side: -1 | 1
  ): { wristGroup: THREE.Group; fingerCurlGroup: THREE.Group | null } => {
    const wristGroup = new THREE.Group();
    wristGroup.position.set(0, -forearmLen, 0);

    const palmGeo = trackGeo(
      new THREE.BoxGeometry(0.072 * hScale, 0.084 * hScale, 0.025 * hScale)
    );
    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.position.set(0, -0.042 * hScale, 0);
    palm.castShadow = enableShadow;
    wristGroup.add(palm);

    const thumbGeo = trackGeo(
      new THREE.CapsuleGeometry(0.0095 * hScale, 0.044 * hScale, 4, 8)
    );
    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(side * -0.042 * hScale, -0.042 * hScale, 0.015 * hScale);
    thumb.rotation.z = side * 0.48;
    thumb.rotation.x = 0.24;
    wristGroup.add(thumb);

    let fingerCurlGroup: THREE.Group | null = null;

    if (profile.individualFingers) {
      fingerCurlGroup = new THREE.Group();
      fingerCurlGroup.position.set(0, -0.082 * hScale, 0);
      wristGroup.add(fingerCurlGroup);

      const fingerSpecs = [
        { x: -0.025, len: 0.056, r: 0.0076, taped: Boolean(spec.fingerTape) },
        { x: -0.008, len: 0.064, r: 0.008, taped: Boolean(spec.fingerTape) },
        { x: 0.009, len: 0.058, r: 0.0075, taped: false },
        { x: 0.025, len: 0.046, r: 0.0066, taped: false },
      ];
      fingerSpecs.forEach((f) => {
        const fGeo = trackGeo(new THREE.CapsuleGeometry(f.r * hScale, f.len * hScale, 4, 8));
        const fingerMesh = new THREE.Mesh(fGeo, skinMat);
        const fx = f.x * side * -1 * hScale;
        fingerMesh.position.set(fx, -f.len * 0.52 * hScale, 0.002 * hScale);
        fingerMesh.rotation.x = 0.12;
        fingerCurlGroup!.add(fingerMesh);

        if (f.taped) {
          const tapeGeo = trackGeo(
            new THREE.CylinderGeometry(
              f.r * 1.16 * hScale,
              f.r * 1.14 * hScale,
              0.016 * hScale,
              8
            )
          );
          const tapeMesh = new THREE.Mesh(tapeGeo, fingerTapeMat);
          tapeMesh.position.set(fx, -f.len * 0.42 * hScale, 0.002 * hScale);
          tapeMesh.rotation.x = 0.12;
          fingerCurlGroup!.add(tapeMesh);
        }

        if (nailMat) {
          const nailGeo = trackGeo(
            new THREE.BoxGeometry(f.r * 1.35 * hScale, 0.009 * hScale, 0.0025 * hScale)
          );
          const nailMesh = new THREE.Mesh(nailGeo, nailMat);
          nailMesh.position.set(fx, -f.len * 0.92 * hScale, -f.r * 0.85 * hScale);
          fingerCurlGroup!.add(nailMesh);
        }
      });
    } else {
      const mittGeo = trackGeo(
        new THREE.BoxGeometry(0.068 * hScale, 0.058 * hScale, 0.02 * hScale)
      );
      const mitt = new THREE.Mesh(mittGeo, skinMat);
      mitt.position.set(0, -0.108 * hScale, 0.003 * hScale);
      mitt.rotation.x = 0.12;
      wristGroup.add(mitt);
    }

    return { wristGroup, fingerCurlGroup };
  };

  const buildArm = (side: -1 | 1) => {
    const hasSleeve =
      armSleeve === 'both' ||
      (side === -1 && armSleeve === 'left') ||
      (side === 1 && armSleeve === 'right');

    const limbMat = hasSleeve ? compressionSleeveMat : skinMat;

    const shoulder = new THREE.Group();
    shoulder.position.set(
      side * 0.214 * hScale * shoulderMult,
      chestHeight - 0.036 * hScale,
      0
    );
    chest.add(shoulder);

    const deltoid = new THREE.Mesh(deltoidGeo, skinMat);
    deltoid.scale.set(0.95, 1.12, 0.95);
    deltoid.castShadow = enableShadow;
    shoulder.add(deltoid);

    const upperMesh = new THREE.Mesh(upperArmGeo, limbMat);
    upperMesh.position.set(0, -upperArmLen * 0.5, 0);
    upperMesh.castShadow = enableShadow;
    shoulder.add(upperMesh);

    if (hasSleeve) {
      const sleeveCuffGeo = trackGeo(
        new THREE.TorusGeometry(0.049 * hScale * limbThick, 0.006 * hScale, 6, 12)
      );
      const sleeveCuff = new THREE.Mesh(sleeveCuffGeo, trimMat);
      sleeveCuff.rotation.x = Math.PI / 2;
      sleeveCuff.position.set(0, -0.05 * hScale, 0);
      shoulder.add(sleeveCuff);
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperArmLen, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(elbowJointGeo, limbMat);
    elbow.add(elbowCap);

    const foreMesh = new THREE.Mesh(forearmGeo, limbMat);
    foreMesh.position.set(0, -forearmLen * 0.5, 0);
    foreMesh.castShadow = enableShadow;
    elbow.add(foreMesh);

    if (side === 1 || spec.kneePads || hasSleeve) {
      const band = new THREE.Mesh(wristBandGeo, trimMat);
      band.position.set(0, -forearmLen + 0.025 * hScale, 0);
      elbow.add(band);
    }

    const { wristGroup, fingerCurlGroup } = buildHand(side);
    elbow.add(wristGroup);

    return { shoulder, elbow, wrist: wristGroup, fingerCurlGroup };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // --------------------------------------------------------------------------
  // 5. LEGS, KNEE PADS, 3 SOCK LENGTHS & MULTI-PANEL VOLLEYBALL COURT SHOES
  // --------------------------------------------------------------------------
  const thighLen = 0.44 * hScale * legLenMult;
  const shinLen = 0.43 * hScale * legLenMult;

  const thighGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.08 * hScale * limbThick,
      0.059 * hScale * limbThick,
      thighLen,
      profile.limbRadialSegs
    )
  );
  const shortsLegGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.088 * hScale * limbThick,
      0.083 * hScale * limbThick,
      thighLen * (isFemale ? 0.42 : 0.56),
      profile.limbRadialSegs
    )
  );
  const kneeJointGeo = trackGeo(
    new THREE.SphereGeometry(0.056 * hScale * limbThick, profile.limbRadialSegs, 10)
  );
  const kneePadGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.064 * hScale * limbThick,
      0.06 * hScale * limbThick,
      0.118 * hScale,
      profile.limbRadialSegs
    )
  );
  const shinGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.056 * hScale * limbThick * roleSoma.calfMuscleScale,
      0.039 * hScale * limbThick,
      shinLen,
      profile.limbRadialSegs
    )
  );

  const sockRatio =
    sockLength === 'high_compression' ? 0.72 : sockLength === 'low_ankle' ? 0.22 : 0.46;
  const sockH = shinLen * sockRatio;
  const sockGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.049 * hScale * limbThick,
      0.041 * hScale * limbThick,
      sockH,
      profile.limbRadialSegs
    )
  );

  const shoeBodyGeo = trackGeo(
    new THREE.BoxGeometry(0.104 * hScale, 0.064 * hScale, 0.252 * hScale)
  );
  const shoeToeGeo = profile.shoePanels
    ? trackGeo(new THREE.SphereGeometry(0.052 * hScale, 10, 8))
    : null;
  const shoeMidsoleGeo = profile.shoePanels
    ? trackGeo(new THREE.BoxGeometry(0.112 * hScale, 0.024 * hScale, 0.264 * hScale))
    : null;
  const shoeGumGeo = profile.shoePanels
    ? trackGeo(new THREE.BoxGeometry(0.114 * hScale, 0.011 * hScale, 0.268 * hScale))
    : null;
  const shoeLateralCageGeo = profile.shoePanels
    ? trackGeo(new THREE.BoxGeometry(0.11 * hScale, 0.022 * hScale, 0.12 * hScale))
    : null;
  const shoeTongueGeo = profile.shoePanels
    ? trackGeo(new THREE.BoxGeometry(0.062 * hScale, 0.034 * hScale, 0.075 * hScale))
    : null;

  const buildLeg = (side: -1 | 1) => {
    const hipJoint = new THREE.Group();
    hipJoint.position.set(side * 0.102 * hScale * genderPelvis, -0.04 * hScale, 0);
    hips.add(hipJoint);

    const shortsLeg = new THREE.Mesh(shortsLegGeo, shortsMat);
    const shortH = thighLen * (isFemale ? 0.21 : 0.28);
    shortsLeg.position.set(0, -shortH, 0);
    shortsLeg.castShadow = enableShadow;
    hipJoint.add(shortsLeg);

    const thighMesh = new THREE.Mesh(thighGeo, skinMat);
    thighMesh.position.set(0, -thighLen * 0.5, 0);
    thighMesh.castShadow = enableShadow;
    hipJoint.add(thighMesh);

    const kneeJoint = new THREE.Group();
    kneeJoint.position.set(0, -thighLen, 0);
    hipJoint.add(kneeJoint);

    const kneeCap = new THREE.Mesh(kneeJointGeo, skinMat);
    kneeJoint.add(kneeCap);

    if (spec.kneePads) {
      const pad = new THREE.Mesh(kneePadGeo, kneePadMat);
      pad.position.set(0, -0.01 * hScale, 0.008 * hScale);
      kneeJoint.add(pad);
    }

    const shinMesh = new THREE.Mesh(shinGeo, skinMat);
    shinMesh.position.set(0, -shinLen * 0.5, 0);
    shinMesh.castShadow = enableShadow;
    kneeJoint.add(shinMesh);

    const sockMesh = new THREE.Mesh(sockGeo, sockMat);
    sockMesh.position.set(0, -shinLen + sockH * 0.5, 0);
    kneeJoint.add(sockMesh);

    if (sockLength !== 'low_ankle' && lodTier <= 1) {
      const sockStripeGeo = trackGeo(
        new THREE.CylinderGeometry(
          0.0505 * hScale * limbThick,
          0.0502 * hScale * limbThick,
          0.02 * hScale,
          profile.limbRadialSegs
        )
      );
      const sockStripe = new THREE.Mesh(sockStripeGeo, trimMat);
      sockStripe.position.set(0, -shinLen + sockH - 0.015 * hScale, 0);
      kneeJoint.add(sockStripe);
    }

    const ankleJoint = new THREE.Group();
    ankleJoint.position.set(0, -shinLen, 0);
    kneeJoint.add(ankleJoint);

    const shoeUpper = new THREE.Mesh(shoeBodyGeo, shoeUpperMat);
    shoeUpper.position.set(0, -0.044 * hScale, 0.044 * hScale);
    shoeUpper.castShadow = enableShadow;
    ankleJoint.add(shoeUpper);

    if (
      profile.shoePanels &&
      shoeToeGeo &&
      shoeMidsoleGeo &&
      shoeGumGeo &&
      shoeLateralCageGeo &&
      shoeTongueGeo
    ) {
      const toeCap = new THREE.Mesh(shoeToeGeo, shoeUpperMat);
      toeCap.scale.set(1.0, 0.62, 1.15);
      toeCap.position.set(0, -0.052 * hScale, 0.158 * hScale);
      ankleJoint.add(toeCap);

      const lateralCage = new THREE.Mesh(shoeLateralCageGeo, trimMat);
      lateralCage.position.set(0, -0.046 * hScale, 0.038 * hScale);
      ankleJoint.add(lateralCage);

      const tongue = new THREE.Mesh(shoeTongueGeo, trimMat);
      tongue.rotation.x = -0.35;
      tongue.position.set(0, -0.012 * hScale, 0.055 * hScale);
      ankleJoint.add(tongue);

      const midsole = new THREE.Mesh(shoeMidsoleGeo, shoeMidsoleMat);
      midsole.position.set(0, -0.074 * hScale, 0.044 * hScale);
      ankleJoint.add(midsole);

      const gumSole = new THREE.Mesh(shoeGumGeo, shoeGumSoleMat);
      gumSole.position.set(0, -0.088 * hScale, 0.044 * hScale);
      ankleJoint.add(gumSole);
    }

    return { hipJoint, kneeJoint, ankleJoint };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // --------------------------------------------------------------------------
  // 6. GROUND CONTACT SHADOW, ACTIVE RING, ROLE HALO & CALLOUT SPRITE
  // --------------------------------------------------------------------------
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.45, 24));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.008;
  root.add(shadowDisc);

  const ringGeo = trackGeo(new THREE.RingGeometry(0.46, 0.56, 32));
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
  );
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.015;
  selectionRing.visible = false;
  root.add(selectionRing);

  const haloColor =
    spec.role === PlayerRole.SETTER
      ? '#38BDF8'
      : spec.role === PlayerRole.LIBERO
      ? '#FACC15'
      : '#94A3B8';
  const roleHaloGeo = trackGeo(new THREE.RingGeometry(0.36, 0.4, 24));
  const roleHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: haloColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: spec.role === PlayerRole.SETTER || spec.role === PlayerRole.LIBERO ? 0.5 : 0.18,
    })
  );
  const roleHaloRing = new THREE.Mesh(roleHaloGeo, roleHaloMat);
  roleHaloRing.rotation.x = -Math.PI / 2;
  roleHaloRing.position.y = 0.011;
  root.add(roleHaloRing);

  const callTex = trackMat(createCalloutTexture());
  const callMat = trackMat(
    new THREE.SpriteMaterial({
      map: callTex,
      transparent: true,
      depthTest: false,
    })
  );
  const callMineBadge = new THREE.Sprite(callMat);
  callMineBadge.scale.set(0.88, 0.3, 1);
  callMineBadge.position.set(0, 2.28 * hScale, 0);
  callMineBadge.visible = false;
  root.add(callMineBadge);

  const telemetry = countGroupTelemetry(root);

  return {
    root,
    hips,
    spine,
    chest,
    jerseyHem,
    neck,
    head,
    hairDynamicNode,
    leftEyeBall,
    rightEyeBall,
    leftUpperLid,
    rightUpperLid,
    leftBrow,
    rightBrow,
    jawGroup,
    mouthGroup,
    upperLip,
    lowerLip,
    upperTeeth,
    lowerTeeth,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftWrist: leftArm.wrist,
    leftFingerCurlGroup: leftArm.fingerCurlGroup,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightWrist: rightArm.wrist,
    rightFingerCurlGroup: rightArm.fingerCurlGroup,
    leftHip: leftLeg.hipJoint,
    leftKnee: leftLeg.kneeJoint,
    leftAnkle: leftLeg.ankleJoint,
    rightHip: rightLeg.hipJoint,
    rightKnee: rightLeg.kneeJoint,
    rightAnkle: rightLeg.ankleJoint,
    selectionRing,
    activeRing: selectionRing,
    mineRing: callMineBadge,
    shadowDisc,
    roleHaloRing,
    callMineBadge,
    upperArmLen,
    forearmLen,
    hipBaseY,
    lodTier,
    qualityTier,
    triangleEstimate: telemetry.triangles,
    triangleCount: telemetry.triangles,
    meshCount: telemetry.meshes,
    personality,
    animState: {
      prevX: 0,
      prevZ: 0,
      smoothedSpeed: 0,
      gaitPhase: 0,
      leanPitch: 0,
      leanRoll: 0,
      hairSwingPitch: 0,
      hairSwingRoll: 0,
      blinkTimer: 0,
      nextBlinkAt: 2.4 + (spec.jerseyNumber % 5) * 0.45,
      activeExpression: 'CONCENTRATION',
    },
    disposables,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

// ============================================================================
// BIOMECHANICAL POSE SYNTHESIS + TWO-BONE IK + 10 EMOTIONS + 6 PERSONALITIES
// ============================================================================

export interface AthletePoseUpdateInput {
  pose: PoseState;
  poseTimer?: number;
  elapsedTime: number;
  speed?: number;
  dt?: number;
  worldX?: number;
  worldY?: number;
  worldZ?: number;
  facingYaw?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  ballWorldPos?: THREE.Vector3 | null;
  ikStrengthMultiplier?: number;
  expression?: FacialExpression | null;
  expressionOverride?: FacialExpression | null;
  personalityOverride?: AthletePersonality | null;
}

export interface LegacyPoseExtraOptions {
  vx?: number;
  vy?: number;
  vz?: number;
  ballWorldPos?: THREE.Vector3 | null;
  ikStrengthMultiplier?: number;
  expression?: FacialExpression | null;
  personalityOverride?: AthletePersonality | null;
}

interface EmotionTargets {
  browTilt: number;
  browLiftY: number;
  lidOpen: number;
  jawOpen: number;
  mouthSmile: number;
  mouthWidth: number;
  showTeeth: boolean;
}

const EMOTION_PRESETS: Record<FacialExpression, EmotionTargets> = {
  CONCENTRATION: {
    browTilt: 0.08,
    browLiftY: -0.002,
    lidOpen: -0.31,
    jawOpen: 0.0,
    mouthSmile: 0.0,
    mouthWidth: 0.98,
    showTeeth: false,
  },
  DETERMINATION: {
    browTilt: 0.2,
    browLiftY: -0.005,
    lidOpen: -0.26,
    jawOpen: 0.001,
    mouthSmile: -0.03,
    mouthWidth: 1.02,
    showTeeth: false,
  },
  EFFORT: {
    browTilt: 0.25,
    browLiftY: -0.006,
    lidOpen: -0.21,
    jawOpen: 0.011,
    mouthSmile: -0.04,
    mouthWidth: 1.08,
    showTeeth: true,
  },
  EXCITEMENT: {
    browTilt: -0.05,
    browLiftY: 0.007,
    lidOpen: -0.46,
    jawOpen: 0.01,
    mouthSmile: 0.14,
    mouthWidth: 1.12,
    showTeeth: true,
  },
  HAPPINESS: {
    browTilt: -0.04,
    browLiftY: 0.005,
    lidOpen: -0.34,
    jawOpen: 0.0045,
    mouthSmile: 0.16,
    mouthWidth: 1.15,
    showTeeth: true,
  },
  FRUSTRATION: {
    browTilt: 0.24,
    browLiftY: -0.006,
    lidOpen: -0.22,
    jawOpen: 0.004,
    mouthSmile: -0.12,
    mouthWidth: 0.94,
    showTeeth: true,
  },
  DISAPPOINTMENT: {
    browTilt: -0.16,
    browLiftY: -0.004,
    lidOpen: -0.2,
    jawOpen: 0.001,
    mouthSmile: -0.1,
    mouthWidth: 0.92,
    showTeeth: false,
  },
  CELEBRATION: {
    browTilt: -0.06,
    browLiftY: 0.008,
    lidOpen: -0.45,
    jawOpen: 0.014,
    mouthSmile: 0.18,
    mouthWidth: 1.18,
    showTeeth: true,
  },
  COMMUNICATION: {
    browTilt: 0.06,
    browLiftY: 0.005,
    lidOpen: -0.4,
    jawOpen: 0.012,
    mouthSmile: 0.02,
    mouthWidth: 0.92,
    showTeeth: true,
  },
  POST_MATCH: {
    browTilt: -0.03,
    browLiftY: 0.003,
    lidOpen: -0.32,
    jawOpen: 0.003,
    mouthSmile: 0.1,
    mouthWidth: 1.06,
    showTeeth: false,
  },
};

function inferFacialExpression(pose: PoseState): FacialExpression {
  switch (pose) {
    case PoseState.SPIKE_SWING:
    case PoseState.JUMP_CHARGE:
    case PoseState.DIVE:
      return 'EFFORT';
    case PoseState.BLOCK_REACH:
    case PoseState.JUMP_PREP:
    case PoseState.SPRINT:
      return 'DETERMINATION';
    case PoseState.CELEBRATE:
      return 'CELEBRATION';
    case PoseState.COMMUNICATE:
    case PoseState.OVERHEAD_SET:
      return 'COMMUNICATION';
    case PoseState.MISTAKE_REACT:
      return 'FRUSTRATION';
    case PoseState.SERVE_TOSS:
      return 'EXCITEMENT';
    default:
      return 'CONCENTRATION';
  }
}

export function updateAthleteRigPose(
  rig: ArticulatedAthleteRig,
  poseOrInput: PoseState | AthletePoseUpdateInput,
  elapsedOrPoseTimer = 0,
  speedOrElapsed = 0,
  dtArg = 1 / 60,
  extraOptions?: LegacyPoseExtraOptions
): void {
  const input: AthletePoseUpdateInput =
    typeof poseOrInput === 'string'
      ? {
          pose: poseOrInput,
          elapsedTime: elapsedOrPoseTimer,
          speed: speedOrElapsed,
          dt: dtArg,
          vx: extraOptions?.vx,
          vy: extraOptions?.vy,
          vz: extraOptions?.vz,
          ballWorldPos: extraOptions?.ballWorldPos,
          ikStrengthMultiplier: extraOptions?.ikStrengthMultiplier ?? 1,
          expression: extraOptions?.expression,
          personalityOverride: extraOptions?.personalityOverride,
        }
      : poseOrInput;

  const pose = input.pose;
  const poseTimer = input.poseTimer ?? 0.22;
  const elapsedTime = input.elapsedTime;
  const dt = Math.min(0.05, Math.max(0.001, input.dt ?? 1 / 60));
  const ikMult = input.ikStrengthMultiplier ?? 1;
  const personality = input.personalityOverride ?? rig.personality;

  let vx = input.vx ?? 0;
  let vz = input.vz ?? 0;
  if (input.vx === undefined && input.worldX !== undefined && input.worldZ !== undefined) {
    vx = (input.worldX - rig.animState.prevX) / dt;
    vz = (input.worldZ - rig.animState.prevZ) / dt;
    rig.animState.prevX = input.worldX;
    rig.animState.prevZ = input.worldZ;
  }
  const rawHorizSpeed = Math.min(
    9.5,
    input.speed !== undefined ? Math.max(input.speed, Math.hypot(vx, vz)) : Math.hypot(vx, vz)
  );
  rig.animState.smoothedSpeed +=
    (rawHorizSpeed - rig.animState.smoothedSpeed) * Math.min(1, dt * 12);
  const speed = rig.animState.smoothedSpeed;

  const yaw = input.facingYaw ?? rig.root.rotation.y;
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const localForwardSpeed = vx * fwdX + vz * fwdZ;
  const localStrafeSpeed = vx * rightX + vz * rightZ;

  const strideFreq =
    pose === PoseState.SPRINT
      ? 11.2
      : speed > 0.35
      ? 3.8 + speed * 1.18
      : pose === PoseState.WALK
      ? 4.6
      : pose === PoseState.RUN
      ? 8.4
      : pose === PoseState.SHUFFLE
      ? 7.2
      : 2.2;
  rig.animState.gaitPhase = (rig.animState.gaitPhase + dt * strideFreq) % (Math.PI * 2);
  const gPhase = rig.animState.gaitPhase;

  rig.hips.position.set(0, rig.hipBaseY, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.spine.rotation.set(0, 0, 0);
  rig.chest.rotation.set(0, 0, 0);
  rig.neck.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);

  rig.leftShoulder.rotation.set(0, 0, 0);
  rig.leftElbow.rotation.set(0, 0, 0);
  rig.leftWrist.rotation.set(0, 0, 0);
  rig.rightShoulder.rotation.set(0, 0, 0);
  rig.rightElbow.rotation.set(0, 0, 0);
  rig.rightWrist.rotation.set(0, 0, 0);

  if (rig.leftFingerCurlGroup) rig.leftFingerCurlGroup.rotation.set(0.18, 0, 0);
  if (rig.rightFingerCurlGroup) rig.rightFingerCurlGroup.rotation.set(0.18, 0, 0);

  rig.leftHip.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.leftAnkle.rotation.set(0, 0, 0);
  rig.rightHip.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);
  rig.rightAnkle.rotation.set(0, 0, 0);

  const targetLeanPitch = Math.max(-0.22, Math.min(0.32, localForwardSpeed * 0.048));
  const targetLeanRoll = Math.max(-0.22, Math.min(0.22, -localStrafeSpeed * 0.042));
  rig.animState.leanPitch += (targetLeanPitch - rig.animState.leanPitch) * Math.min(1, dt * 10);
  rig.animState.leanRoll += (targetLeanRoll - rig.animState.leanRoll) * Math.min(1, dt * 10);

  const personalityCadence =
    personality === 'energetic_attacker' || personality === 'passionate_competitor'
      ? 1.25
      : personality === 'calm_setter'
      ? 0.82
      : 1.0;

  let activePose = pose;
  if (activePose === PoseState.IDLE && speed > 0.45) {
    if (Math.abs(localStrafeSpeed) > Math.abs(localForwardSpeed) * 1.15) {
      activePose = PoseState.SHUFFLE;
    } else if (speed > 4.6) {
      activePose = PoseState.SPRINT;
    } else if (speed > 2.3) {
      activePose = PoseState.RUN;
    } else {
      activePose = PoseState.WALK;
    }
  }

  let fingerCurlL = 0.22;
  let fingerCurlR = 0.22;

  switch (activePose) {
    case PoseState.IDLE: {
      const breath = Math.sin(elapsedTime * 2.8 * personalityCadence);
      const splitShift = Math.sin(elapsedTime * 1.65 * personalityCadence);
      const readyCrouch = personality === 'defensive_specialist' ? 0.085 : 0.055;
      rig.hips.position.y = rig.hipBaseY - readyCrouch + breath * 0.012;
      rig.hips.position.x = splitShift * 0.018;
      rig.spine.rotation.x = personality === 'defensive_specialist' ? 0.24 : 0.17;
      rig.chest.rotation.x = 0.08 + breath * 0.015;
      rig.head.rotation.x = -0.2;

      rig.leftHip.rotation.x = -0.34;
      rig.leftHip.rotation.z = -0.11;
      rig.leftKnee.rotation.x = 0.56;
      rig.leftAnkle.rotation.x = -0.22;

      rig.rightHip.rotation.x = -0.34;
      rig.rightHip.rotation.z = 0.11;
      rig.rightKnee.rotation.x = 0.56;
      rig.rightAnkle.rotation.x = -0.22;

      const armReadyLift = personality === 'calm_setter' ? -0.58 : -0.44;
      rig.leftShoulder.rotation.set(armReadyLift, 0, -0.22);
      rig.leftElbow.rotation.x = -0.58;
      rig.rightShoulder.rotation.set(armReadyLift, 0, 0.22);
      rig.rightElbow.rotation.x = -0.58;
      break;
    }

    case PoseState.WALK: {
      const s = Math.sin(gPhase);
      const c = Math.cos(gPhase);
      rig.hips.position.y = rig.hipBaseY - 0.02 + Math.abs(c) * 0.024;
      rig.hips.rotation.y = s * 0.08;
      rig.spine.rotation.x = 0.08 + rig.animState.leanPitch * 0.5;
      rig.chest.rotation.y = -s * 0.1;

      rig.leftHip.rotation.x = s * 0.42;
      rig.leftKnee.rotation.x = Math.max(0.08, -c * 0.52);
      rig.leftAnkle.rotation.x = -s * 0.18;

      rig.rightHip.rotation.x = -s * 0.42;
      rig.rightKnee.rotation.x = Math.max(0.08, c * 0.52);
      rig.rightAnkle.rotation.x = s * 0.18;

      rig.leftShoulder.rotation.set(-s * 0.36, 0, -0.12);
      rig.leftElbow.rotation.x = -0.38;
      rig.rightShoulder.rotation.set(s * 0.36, 0, 0.12);
      rig.rightElbow.rotation.x = -0.38;
      break;
    }

    case PoseState.RUN: {
      const s = Math.sin(gPhase);
      const c = Math.cos(gPhase);
      rig.hips.position.y = rig.hipBaseY - 0.05 + Math.abs(s) * 0.052;
      rig.hips.rotation.z = rig.animState.leanRoll;
      rig.hips.rotation.y = s * 0.12;
      rig.spine.rotation.x = 0.22 + rig.animState.leanPitch;
      rig.chest.rotation.y = -s * 0.16;
      rig.head.rotation.x = -0.22;

      rig.leftHip.rotation.x = s * 0.78 - 0.12;
      rig.leftKnee.rotation.x = Math.max(0.18, (-c + 0.5) * 0.72);
      rig.leftAnkle.rotation.x = -0.25 + s * 0.25;

      rig.rightHip.rotation.x = -s * 0.78 - 0.12;
      rig.rightKnee.rotation.x = Math.max(0.18, (c + 0.5) * 0.72);
      rig.rightAnkle.rotation.x = -0.25 - s * 0.25;

      rig.leftShoulder.rotation.set(-s * 0.72 - 0.15, 0, -0.16);
      rig.leftElbow.rotation.x = -1.15;
      rig.rightShoulder.rotation.set(s * 0.72 - 0.15, 0, 0.16);
      rig.rightElbow.rotation.x = -1.15;
      fingerCurlL = 0.72;
      fingerCurlR = 0.72;
      break;
    }

    case PoseState.SPRINT: {
      const s = Math.sin(gPhase);
      const c = Math.cos(gPhase);
      rig.hips.position.y = rig.hipBaseY - 0.075 + Math.abs(s) * 0.068;
      rig.hips.rotation.z = rig.animState.leanRoll * 1.15;
      rig.hips.rotation.y = s * 0.16;
      rig.spine.rotation.x = 0.34 + rig.animState.leanPitch;
      rig.chest.rotation.x = 0.1;
      rig.chest.rotation.y = -s * 0.22;
      rig.head.rotation.x = -0.34;

      rig.leftHip.rotation.x = s * 1.02 - 0.16;
      rig.leftKnee.rotation.x = Math.max(0.22, (-c + 0.55) * 0.95);
      rig.leftAnkle.rotation.x = -0.3 + s * 0.32;

      rig.rightHip.rotation.x = -s * 1.02 - 0.16;
      rig.rightKnee.rotation.x = Math.max(0.22, (c + 0.55) * 0.95);
      rig.rightAnkle.rotation.x = -0.3 - s * 0.32;

      rig.leftShoulder.rotation.set(-s * 0.98 - 0.2, 0, -0.18);
      rig.leftElbow.rotation.x = -1.35;
      rig.rightShoulder.rotation.set(s * 0.98 - 0.2, 0, 0.18);
      rig.rightElbow.rotation.x = -1.35;
      fingerCurlL = 0.85;
      fingerCurlR = 0.85;
      break;
    }

    case PoseState.SHUFFLE: {
      const s = Math.sin(gPhase);
      rig.hips.position.y = rig.hipBaseY - 0.15 + Math.abs(s) * 0.032;
      rig.hips.rotation.z = rig.animState.leanRoll * 0.9;
      rig.spine.rotation.x = 0.28;
      rig.chest.rotation.x = 0.1;
      rig.head.rotation.x = -0.34;

      rig.leftHip.rotation.set(-0.52, 0, -0.26 - Math.max(0, s) * 0.2);
      rig.leftKnee.rotation.x = 0.88;
      rig.leftAnkle.rotation.x = -0.34;

      rig.rightHip.rotation.set(-0.52, 0, 0.26 + Math.max(0, -s) * 0.2);
      rig.rightKnee.rotation.x = 0.88;
      rig.rightAnkle.rotation.x = -0.34;

      rig.leftShoulder.rotation.set(-0.62, 0.15, -0.3);
      rig.leftElbow.rotation.x = -0.52;
      rig.rightShoulder.rotation.set(-0.62, -0.15, 0.3);
      rig.rightElbow.rotation.x = -0.52;
      break;
    }

    case PoseState.JUMP_PREP: {
      rig.hips.position.y = rig.hipBaseY - 0.24;
      rig.spine.rotation.x = 0.36;
      rig.chest.rotation.x = 0.14;
      rig.head.rotation.x = -0.44;

      rig.leftShoulder.rotation.set(0.88, 0, -0.16);
      rig.leftElbow.rotation.x = -0.22;
      rig.rightShoulder.rotation.set(0.88, 0, 0.16);
      rig.rightElbow.rotation.x = -0.22;

      rig.leftHip.rotation.x = -0.88;
      rig.leftKnee.rotation.x = 1.48;
      rig.leftAnkle.rotation.x = -0.55;
      rig.rightHip.rotation.x = -0.82;
      rig.rightKnee.rotation.x = 1.42;
      rig.rightAnkle.rotation.x = -0.52;
      break;
    }

    case PoseState.SERVE_READY: {
      const sway = Math.sin(elapsedTime * 2.2) * 0.03;
      rig.hips.position.y = rig.hipBaseY - 0.04;
      rig.spine.rotation.x = 0.14;
      rig.leftShoulder.rotation.set(-0.98 + sway, 0.22, -0.08);
      rig.leftElbow.rotation.x = -0.45;
      rig.rightShoulder.rotation.set(-0.72, -0.2, 0.08);
      rig.rightElbow.rotation.x = -0.68;
      rig.leftHip.rotation.x = -0.24;
      rig.leftKnee.rotation.x = 0.34;
      rig.rightHip.rotation.x = 0.16;
      rig.rightKnee.rotation.x = 0.22;
      fingerCurlL = 0.12;
      break;
    }

    case PoseState.SERVE_TOSS: {
      rig.hips.position.y = rig.hipBaseY - 0.03;
      rig.spine.rotation.x = -0.1;
      rig.chest.rotation.y = -0.34;
      rig.head.rotation.x = -0.46;
      rig.leftShoulder.rotation.set(-2.55, 0, -0.1);
      rig.leftElbow.rotation.x = -0.14;
      rig.rightShoulder.rotation.set(-2.15, 0, 0.48);
      rig.rightElbow.rotation.x = -1.48;
      fingerCurlL = 0.05;
      break;
    }

    case PoseState.BUMP_PASS: {
      rig.hips.position.y = rig.hipBaseY - 0.24;
      rig.spine.rotation.x = 0.36;
      rig.chest.rotation.x = 0.12;
      rig.head.rotation.x = -0.32;

      rig.leftShoulder.rotation.set(-1.18, 0.36, 0.16);
      rig.leftElbow.rotation.x = -0.05;
      rig.rightShoulder.rotation.set(-1.18, -0.36, -0.16);
      rig.rightElbow.rotation.x = -0.05;
      fingerCurlL = 0.88;
      fingerCurlR = 0.88;

      if (input.ballWorldPos && ikMult > 0) {
        const ikWeight = Math.min(1, Math.max(0.25, poseTimer * 3.2)) * 0.72 * ikMult;
        _ballContactOffsetL.copy(input.ballWorldPos).addScaledVector(_unitX, -0.05);
        _ballContactOffsetR.copy(input.ballWorldPos).addScaledVector(_unitX, 0.05);
        applyTwoBoneArmIKToLimb(
          rig.leftShoulder,
          rig.leftElbow,
          rig.upperArmLen,
          rig.forearmLen,
          rig.chest,
          _ballContactOffsetL,
          -1,
          _poleLeftPlatform,
          ikWeight
        );
        applyTwoBoneArmIKToLimb(
          rig.rightShoulder,
          rig.rightElbow,
          rig.upperArmLen,
          rig.forearmLen,
          rig.chest,
          _ballContactOffsetR,
          1,
          _poleRightPlatform,
          ikWeight
        );
      }

      rig.leftHip.rotation.set(-0.74, 0, -0.16);
      rig.leftKnee.rotation.x = 1.24;
      rig.leftAnkle.rotation.x = -0.42;
      rig.rightHip.rotation.set(-0.74, 0, 0.16);
      rig.rightKnee.rotation.x = 1.24;
      rig.rightAnkle.rotation.x = -0.42;
      break;
    }

    case PoseState.OVERHEAD_SET: {
      rig.hips.position.y = rig.hipBaseY - 0.06;
      rig.spine.rotation.x = -0.12;
      rig.head.rotation.x = -0.54;
      rig.leftShoulder.rotation.set(-2.58, 0.25, -0.22);
      rig.leftElbow.rotation.x = -0.58;
      rig.rightShoulder.rotation.set(-2.58, -0.25, 0.22);
      rig.rightElbow.rotation.x = -0.58;
      rig.leftWrist.rotation.x = -0.42;
      rig.rightWrist.rotation.x = -0.42;
      fingerCurlL = -0.14;
      fingerCurlR = -0.14;

      if (input.ballWorldPos && ikMult > 0) {
        const ikWeight = Math.min(1, Math.max(0.3, poseTimer * 3.0)) * 0.76 * ikMult;
        _ballContactOffsetL.copy(input.ballWorldPos).addScaledVector(_unitX, -0.09);
        _ballContactOffsetR.copy(input.ballWorldPos).addScaledVector(_unitX, 0.09);
        applyTwoBoneArmIKToLimb(
          rig.leftShoulder,
          rig.leftElbow,
          rig.upperArmLen,
          rig.forearmLen,
          rig.chest,
          _ballContactOffsetL,
          -1,
          _poleOverheadL,
          ikWeight
        );
        applyTwoBoneArmIKToLimb(
          rig.rightShoulder,
          rig.rightElbow,
          rig.upperArmLen,
          rig.forearmLen,
          rig.chest,
          _ballContactOffsetR,
          1,
          _poleOverheadR,
          ikWeight
        );
      }

      rig.leftHip.rotation.x = -0.28;
      rig.leftKnee.rotation.x = 0.52;
      rig.rightHip.rotation.x = -0.22;
      rig.rightKnee.rotation.x = 0.44;
      break;
    }

    case PoseState.JUMP_CHARGE: {
      rig.spine.rotation.x = -0.24;
      rig.chest.rotation.x = -0.16;
      rig.chest.rotation.y = -0.48;
      rig.head.rotation.x = -0.35;

      rig.leftShoulder.rotation.set(-2.65, 0, -0.2);
      rig.leftElbow.rotation.x = -0.24;
      rig.rightShoulder.rotation.set(-2.22, 0, 0.64);
      rig.rightElbow.rotation.x = -1.78;
      fingerCurlR = 0.1;

      rig.leftHip.rotation.x = 0.34;
      rig.leftKnee.rotation.x = 0.96;
      rig.rightHip.rotation.x = 0.42;
      rig.rightKnee.rotation.x = 1.06;
      break;
    }

    case PoseState.SPIKE_SWING: {
      const progress = Math.max(0, Math.min(1, 1 - poseTimer / 0.36));
      rig.spine.rotation.x = -0.2 + progress * 0.62;
      rig.chest.rotation.y = -0.42 + progress * 0.78;
      rig.leftShoulder.rotation.set(-1.35 + progress * 1.45, 0, -0.28);
      rig.leftElbow.rotation.x = -0.78;
      rig.rightShoulder.rotation.set(-2.95 + progress * 2.55, 0, 0.16);
      rig.rightElbow.rotation.x = -0.32 * (1 - progress);
      rig.rightWrist.rotation.x = progress * 0.68;
      fingerCurlR = 0.08;

      if (input.ballWorldPos && ikMult > 0 && progress < 0.62) {
        applyTwoBoneArmIKToLimb(
          rig.rightShoulder,
          rig.rightElbow,
          rig.upperArmLen,
          rig.forearmLen,
          rig.chest,
          input.ballWorldPos,
          1,
          _poleOverheadR,
          (1 - progress / 0.62) * 0.84 * ikMult
        );
      }

      rig.leftHip.rotation.x = 0.24 - progress * 0.42;
      rig.leftKnee.rotation.x = 0.68 - progress * 0.36;
      rig.rightHip.rotation.x = 0.3 - progress * 0.48;
      rig.rightKnee.rotation.x = 0.74 - progress * 0.38;
      break;
    }

    case PoseState.BLOCK_REACH: {
      rig.spine.rotation.x = 0.14;
      rig.head.rotation.x = -0.28;
      rig.leftShoulder.rotation.set(-2.96, 0.08, -0.07);
      rig.leftElbow.rotation.x = -0.04;
      rig.leftWrist.rotation.x = 0.34;
      rig.rightShoulder.rotation.set(-2.96, -0.08, 0.07);
      rig.rightElbow.rotation.x = -0.04;
      rig.rightWrist.rotation.x = 0.34;
      fingerCurlL = -0.16;
      fingerCurlR = -0.16;

      if (input.ballWorldPos && ikMult > 0) {
        _ballContactOffsetL.copy(input.ballWorldPos).addScaledVector(_unitX, -0.1);
        _ballContactOffsetR.copy(input.ballWorldPos).addScaledVector(_unitX, 0.1);
        applyTwoBoneArmIKToLimb(
          rig.leftShoulder,
          rig.leftElbow,
          rig.upperArmLen,
          rig.forearmLen,
          rig.chest,
          _ballContactOffsetL,
          -1,
          _poleOverheadL,
          0.45 * ikMult
        );
        applyTwoBoneArmIKToLimb(
          rig.rightShoulder,
          rig.rightElbow,
          rig.upperArmLen,
          rig.forearmLen,
          rig.chest,
          _ballContactOffsetR,
          1,
          _poleOverheadR,
          0.45 * ikMult
        );
      }

      rig.leftHip.rotation.x = -0.12;
      rig.leftKnee.rotation.x = 0.24;
      rig.rightHip.rotation.x = -0.12;
      rig.rightKnee.rotation.x = 0.24;
      break;
    }

    case PoseState.DIVE: {
      rig.hips.position.y = rig.hipBaseY * 0.34;
      rig.hips.rotation.x = 1.24;
      rig.spine.rotation.x = -0.18;
      rig.head.rotation.x = -0.68;
      rig.leftShoulder.rotation.set(-2.78, 0, -0.15);
      rig.leftElbow.rotation.x = -0.06;
      rig.rightShoulder.rotation.set(-2.88, 0, 0.1);
      rig.rightElbow.rotation.x = -0.04;
      fingerCurlL = 0.04;
      fingerCurlR = 0.04;

      if (input.ballWorldPos && ikMult > 0) {
        applyTwoBoneArmIKToLimb(
          rig.rightShoulder,
          rig.rightElbow,
          rig.upperArmLen,
          rig.forearmLen,
          rig.chest,
          input.ballWorldPos,
          1,
          _poleOverheadR,
          0.68 * ikMult
        );
      }

      rig.leftHip.rotation.x = 0.24;
      rig.leftKnee.rotation.x = 0.42;
      rig.rightHip.rotation.x = 0.18;
      rig.rightKnee.rotation.x = 0.34;
      break;
    }

    case PoseState.ROLL_RECOVERY: {
      const t = Math.max(0, Math.min(1, 1 - poseTimer / 0.55));
      rig.hips.position.y = rig.hipBaseY * (0.42 + t * 0.52);
      rig.hips.rotation.x = (1 - t) * 0.85;
      rig.hips.rotation.z = Math.sin(t * Math.PI) * 0.42;
      rig.spine.rotation.x = 0.42 * (1 - t * 0.5);
      rig.head.rotation.x = -0.38;

      rig.leftShoulder.rotation.set(-1.1 + t * 0.65, 0, -0.28);
      rig.leftElbow.rotation.x = -0.95 + t * 0.35;
      rig.rightShoulder.rotation.set(-0.85 + t * 0.4, 0, 0.32);
      rig.rightElbow.rotation.x = -1.1 + t * 0.5;

      rig.leftHip.rotation.x = -1.05 + t * 0.68;
      rig.leftKnee.rotation.x = 1.65 - t * 1.05;
      rig.rightHip.rotation.x = -0.68 + t * 0.34;
      rig.rightKnee.rotation.x = 1.25 - t * 0.68;
      break;
    }

    case PoseState.LAND_RECOVERY: {
      const shock = Math.min(1, Math.max(0, poseTimer / 0.28));
      rig.hips.position.y = rig.hipBaseY - 0.22 * shock;
      rig.spine.rotation.x = 0.32 * shock;
      rig.chest.rotation.x = 0.1 * shock;
      rig.head.rotation.x = -0.28 * shock;

      rig.leftHip.rotation.x = -0.78 * shock;
      rig.leftKnee.rotation.x = 1.38 * shock;
      rig.leftAnkle.rotation.x = -0.48 * shock;
      rig.rightHip.rotation.x = -0.78 * shock;
      rig.rightKnee.rotation.x = 1.38 * shock;
      rig.rightAnkle.rotation.x = -0.48 * shock;

      rig.leftShoulder.rotation.set(-0.36, 0, -0.34 * shock - 0.12);
      rig.leftElbow.rotation.x = -0.58;
      rig.rightShoulder.rotation.set(-0.36, 0, 0.34 * shock + 0.12);
      rig.rightElbow.rotation.x = -0.58;
      break;
    }

    case PoseState.CELEBRATE: {
      const pump = Math.sin(elapsedTime * 9.5);
      if (personality === 'calm_setter' || personality === 'disciplined_pro') {
        rig.hips.position.y = rig.hipBaseY + Math.max(0, pump) * 0.03;
        rig.spine.rotation.x = -0.06;
        rig.leftShoulder.rotation.set(-0.75, 0.45, 0.2);
        rig.leftElbow.rotation.x = -1.65;
        rig.rightShoulder.rotation.set(-2.35 + pump * 0.18, 0, 0.24);
        rig.rightElbow.rotation.x = -0.45;
      } else if (personality === 'confident_captain') {
        rig.hips.position.y = rig.hipBaseY + Math.abs(pump) * 0.05;
        rig.spine.rotation.x = -0.14;
        rig.head.rotation.x = -0.22;
        rig.leftShoulder.rotation.set(-2.3, 0, -0.52);
        rig.leftElbow.rotation.x = -0.22;
        rig.rightShoulder.rotation.set(-2.55, 0, 0.48);
        rig.rightElbow.rotation.x = -0.18;
      } else {
        rig.hips.position.y = rig.hipBaseY + Math.abs(pump) * 0.085;
        rig.spine.rotation.x = -0.16;
        rig.chest.rotation.y = pump * 0.12;
        rig.leftShoulder.rotation.set(-2.5 + pump * 0.28, 0, -0.35);
        rig.leftElbow.rotation.x = -0.52;
        rig.rightShoulder.rotation.set(-2.5 - pump * 0.28, 0, 0.35);
        rig.rightElbow.rotation.x = -0.52;
        rig.leftKnee.rotation.x = 0.22;
        rig.rightKnee.rotation.x = 0.22;
      }
      fingerCurlL = 0.92;
      fingerCurlR = 0.92;
      break;
    }

    case PoseState.MISTAKE_REACT: {
      const sigh = Math.sin(elapsedTime * 3.0) * 0.02;
      if (personality === 'passionate_competitor') {
        rig.hips.position.y = rig.hipBaseY - 0.08;
        rig.spine.rotation.x = 0.22 + sigh;
        rig.head.rotation.x = 0.34;
        rig.head.rotation.y = Math.sin(elapsedTime * 5.2) * 0.14;
        rig.leftShoulder.rotation.set(-2.1, 0.35, 0.12);
        rig.leftElbow.rotation.x = -1.85;
        rig.rightShoulder.rotation.set(-2.1, -0.35, -0.12);
        rig.rightElbow.rotation.x = -1.85;
      } else {
        rig.hips.position.y = rig.hipBaseY - 0.11;
        rig.spine.rotation.x = 0.32 + sigh;
        rig.head.rotation.x = 0.26;
        rig.leftShoulder.rotation.set(-0.55, 0.18, -0.15);
        rig.leftElbow.rotation.x = -0.52;
        rig.rightShoulder.rotation.set(-0.55, -0.18, 0.15);
        rig.rightElbow.rotation.x = -0.52;
        rig.leftHip.rotation.x = -0.42;
        rig.leftKnee.rotation.x = 0.72;
        rig.rightHip.rotation.x = -0.42;
        rig.rightKnee.rotation.x = 0.72;
      }
      break;
    }

    case PoseState.COMMUNICATE: {
      const pulse = Math.sin(elapsedTime * 6.0) * 0.06;
      rig.hips.position.y = rig.hipBaseY - 0.04;
      rig.spine.rotation.x = 0.08;
      rig.head.rotation.y = Math.sin(elapsedTime * 2.4) * 0.18;
      rig.rightShoulder.rotation.set(-2.28 + pulse, 0, 0.22);
      rig.rightElbow.rotation.x = -0.35;
      rig.leftShoulder.rotation.set(-1.15, 0.25, -0.32);
      rig.leftElbow.rotation.x = -0.42;
      fingerCurlR = -0.08;
      fingerCurlL = 0.45;
      rig.leftHip.rotation.x = -0.22;
      rig.leftKnee.rotation.x = 0.4;
      rig.rightHip.rotation.x = -0.22;
      rig.rightKnee.rotation.x = 0.4;
      break;
    }
  }

  if (rig.leftFingerCurlGroup) rig.leftFingerCurlGroup.rotation.x = fingerCurlL;
  if (rig.rightFingerCurlGroup) rig.rightFingerCurlGroup.rotation.x = fingerCurlR;

  const vy = input.vy ?? 0;
  const hemScaleFlare = 1 + Math.max(-0.04, Math.min(0.1, -vy * 0.018 + speed * 0.008));
  rig.jerseyHem.scale.set(hemScaleFlare, 1.0, 0.72 * hemScaleFlare);

  if (rig.hairDynamicNode) {
    const targetHairPitch = Math.max(-0.48, Math.min(0.68, -vy * 0.095 + speed * 0.068));
    const targetHairRoll = Math.max(-0.38, Math.min(0.38, -localStrafeSpeed * 0.062));
    rig.animState.hairSwingPitch +=
      (targetHairPitch - rig.animState.hairSwingPitch) * Math.min(1, dt * 11);
    rig.animState.hairSwingRoll +=
      (targetHairRoll - rig.animState.hairSwingRoll) * Math.min(1, dt * 11);
    rig.hairDynamicNode.rotation.set(
      rig.animState.hairSwingPitch,
      0,
      rig.animState.hairSwingRoll
    );
  }

  if (
    input.ballWorldPos &&
    activePose !== PoseState.DIVE &&
    activePose !== PoseState.MISTAKE_REACT
  ) {
    rig.neck.updateWorldMatrix(true, false);
    _gazeLocalScratch.copy(input.ballWorldPos);
    rig.neck.worldToLocal(_gazeLocalScratch);

    const lookYaw = Math.max(
      -0.56,
      Math.min(0.56, Math.atan2(_gazeLocalScratch.x, Math.max(0.25, _gazeLocalScratch.z)))
    );
    const horizDist = Math.hypot(_gazeLocalScratch.x, _gazeLocalScratch.z);
    const lookPitch = Math.max(
      -0.62,
      Math.min(0.35, -Math.atan2(_gazeLocalScratch.y - 0.12, Math.max(0.3, horizDist)))
    );

    rig.head.rotation.y += lookYaw * 0.56;
    rig.head.rotation.x = rig.head.rotation.x * 0.45 + lookPitch * 0.55;

    if (rig.leftEyeBall && rig.rightEyeBall) {
      const eyeYaw = Math.max(-0.26, Math.min(0.26, lookYaw * 0.42));
      const eyePitch = Math.max(-0.22, Math.min(0.22, lookPitch * 0.36));
      rig.leftEyeBall.rotation.set(eyePitch, eyeYaw, 0);
      rig.rightEyeBall.rotation.set(eyePitch, eyeYaw, 0);
    }
  } else if (rig.leftEyeBall && rig.rightEyeBall) {
    const microYaw = Math.sin(elapsedTime * 1.15) * 0.045;
    const microPitch = Math.cos(elapsedTime * 0.85) * 0.025;
    rig.leftEyeBall.rotation.set(microPitch, microYaw, 0);
    rig.rightEyeBall.rotation.set(microPitch, microYaw, 0);
  }

  rig.animState.blinkTimer += dt;
  let blinkFactor = 0;
  if (rig.animState.blinkTimer >= rig.animState.nextBlinkAt) {
    const bPhase = (rig.animState.blinkTimer - rig.animState.nextBlinkAt) / 0.13;
    if (bPhase <= 1) {
      blinkFactor = Math.sin(bPhase * Math.PI);
    } else {
      rig.animState.blinkTimer = 0;
      rig.animState.nextBlinkAt = 2.5 + ((elapsedTime * 1.7) % 2.4);
    }
  }

  const expr: FacialExpression =
    input.expressionOverride ?? input.expression ?? inferFacialExpression(activePose);
  rig.animState.activeExpression = expr;
  const emo = EMOTION_PRESETS[expr] ?? EMOTION_PRESETS.CONCENTRATION;

  if (rig.leftUpperLid && rig.rightUpperLid) {
    const lidRot = emo.lidOpen + blinkFactor * 0.62;
    rig.leftUpperLid.rotation.x = lidRot;
    rig.rightUpperLid.rotation.x = lidRot;
  }

  if (rig.leftBrow && rig.rightBrow) {
    rig.leftBrow.rotation.z = Math.PI / 2 - 0.08 - emo.browTilt;
    rig.rightBrow.rotation.z = Math.PI / 2 + 0.08 + emo.browTilt;
  }

  if (rig.jawGroup) {
    rig.jawGroup.rotation.x = emo.jawOpen * 7.5;
  }

  if (rig.upperLip && rig.lowerLip && rig.mouthGroup) {
    rig.upperLip.position.y = 0.0028 + emo.jawOpen * 0.35;
    rig.lowerLip.position.y = -0.0028 - emo.jawOpen * 0.85;
    rig.mouthGroup.scale.set(emo.mouthWidth, 1.0, 1.0);
    rig.upperLip.rotation.x = -emo.mouthSmile;
    rig.lowerLip.rotation.x = emo.mouthSmile;

    if (rig.upperTeeth && rig.lowerTeeth) {
      const teethVis = emo.showTeeth && emo.jawOpen >= 0.003;
      rig.upperTeeth.visible = teethVis;
      rig.lowerTeeth.visible = teethVis && emo.jawOpen >= 0.007;
    }
  }
}
