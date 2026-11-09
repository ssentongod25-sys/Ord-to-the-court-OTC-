import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AthleteSpec,
  CharacterQualityTier,
  FacialExpression,
  KitColors,
  PoseState,
} from '../engine/Types';
import { createVolleyballTexture } from '../rendering/ArenaBuilder';
import { ALL_VOLLEY_ACTIONS, type VolleyAction } from '../rendering/animationMap';
import {
  AnimationControllerDiagnostics,
  BoneRotationDebugEntry,
  ControllerConfig,
  GameStateAnimationInput,
  VolleyballClipId,
} from '../rendering/GLTFAnimationController';
import {
  CharacterLODLevel,
  CharacterLODMode,
  GLTFCharacterCustomization,
  GLTFCharacterDiagnostics,
  GLTFCharacterInstance,
  GLTFCharacterStats,
  GLTFHairVariant,
  loadAnimationClips,
  loadGLTFVolleyballCharacter,
  mapAthleteHairToGLTFVariant,
  resolveAthleteGlbUrl,
} from '../rendering/GLTFCharacterLoader';

const detectSoftwareWebGL = (): boolean => {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
};

export type ShowcaseCameraFraming =
  | 'full'
  | 'head'
  | 'face'
  | 'upper'
  | 'waist'
  | 'hands'
  | 'legs'
  | 'shoes';

export type ShowcaseViewAngle =
  | 'front'
  | 'three_quarter'
  | 'side_left'
  | 'side_right'
  | 'side'
  | 'back';

export type ShowcaseQualityMode = 'low' | 'high';

export interface ShowcaseRigStatsPayload {
  triangles: number;
  meshes: number;
  originalMeshes?: number;
  drawCalls?: number;
  activeLOD?: CharacterLODLevel;
  lodTriangles?: [number, number, number];
  vertices?: number;
  bones?: number;
  modelName?: string;
  diagnostics?: GLTFCharacterDiagnostics;
}

export interface PlayerShowcase3DProps {
  athlete: AthleteSpec;
  kit: KitColors;
  pose?: PoseState;
  expression?: FacialExpression;
  quality?: CharacterQualityTier;
  cameraFraming?: ShowcaseCameraFraming;
  viewAngle?: ShowcaseViewAngle;
  showcaseQuality?: ShowcaseQualityMode;
  onQualityChange?: (quality: ShowcaseQualityMode) => void;
  autoRotate360?: boolean;
  animateClip?: boolean;
  clipOverride?: VolleyballClipId | null;
  playbackSpeed?: number;
  loopClip?: boolean;
  replayNonce?: number;
  realism?: number;
  controllerConfig?: Partial<ControllerConfig>;
  lodMode?: CharacterLODMode;
  showSkeleton?: boolean;
  showWireframe?: boolean;
  showActionDebugLabel?: boolean;
  showBoneRotationsOverlay?: boolean;
  showAnimationControls?: boolean;
  externalAnimationUrls?: string[];
  scrubNormalized?: number | null;
  simulatedGameState?: GameStateAnimationInput | null;
  enableBallIK?: boolean;
  ballOffset?: [number, number, number];
  customGlbUrl?: string;
  customGlbLabel?: string;
  useCustomKitOverlay?: boolean;
  hairVariant?: GLTFHairVariant;
  showBeard?: boolean;
  showKneePads?: boolean;
  showQuickAngleBar?: boolean;
  onRigStats?: (stats: ShowcaseRigStatsPayload) => void;
  onAnimDiagnostics?: (diag: AnimationControllerDiagnostics) => void;
  className?: string;
}

const ANGLE_TO_YAW: Record<ShowcaseViewAngle, number> = {
  front: 0,
  three_quarter: 0.56,
  side: Math.PI * 0.5,
  side_right: Math.PI * 0.5,
  side_left: -Math.PI * 0.5,
  back: Math.PI,
};

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _curLookAt = new THREE.Vector3(0, 1.0, 0);
const _headWorldPos = new THREE.Vector3();
const _hipBallPos = new THREE.Vector3();

function createCycloramaBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 215, 28, 256, 256, 360);
  grad.addColorStop(0, '#1D4AE8');
  grad.addColorStop(0.48, '#1335BA');
  grad.addColorStop(1, '#091B73');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const PlayerShowcase3D: React.FC<PlayerShowcase3DProps> = ({
  athlete,
  kit,
  pose = PoseState.IDLE,
  expression = 'CONCENTRATION',
  cameraFraming = 'full',
  viewAngle = 'front',
  autoRotate360 = false,
  animateClip = true,
  clipOverride = null,
  playbackSpeed = 1.0,
  loopClip = true,
  replayNonce = 0,
  realism = 0.85,
  controllerConfig,
  lodMode = 0,
  showSkeleton = false,
  showWireframe = false,
  showActionDebugLabel = false,
  showBoneRotationsOverlay = false,
  showAnimationControls = false,
  showcaseQuality = 'high',
  onQualityChange,
  externalAnimationUrls,
  scrubNormalized = null,
  simulatedGameState = null,
  enableBallIK = false,
  ballOffset = [0.34, 0.105, 0.26],
  customGlbUrl,
  customGlbLabel,
  useCustomKitOverlay = false,
  hairVariant,
  showBeard,
  showKneePads,
  showQuickAngleBar = false,
  onRigStats,
  onAnimDiagnostics,
  className = 'h-72',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [internalFraming, setInternalFraming] = useState<ShowcaseCameraFraming>(cameraFraming);
  const [internalAngle, setInternalAngle] = useState<ShowcaseViewAngle>(viewAngle);
  const [internalSpin, setInternalSpin] = useState<boolean>(autoRotate360);
  const [internalQuality, setInternalQuality] = useState<ShowcaseQualityMode>(showcaseQuality);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorDetail, setErrorDetail] = useState<string>('');
  const [loadedStats, setLoadedStats] = useState<GLTFCharacterStats | null>(null);

  // Local interactive controls when `showAnimationControls` is enabled standalone
  const [localAction, setLocalAction] = useState<VolleyballClipId>(clipOverride ?? 'idle');
  const [localSpeed, setLocalSpeed] = useState<number>(playbackSpeed);
  const [localLoop, setLocalLoop] = useState<boolean>(loopClip);
  const [debugVisible, setDebugVisible] = useState<boolean>(showActionDebugLabel);
  const [liveActionName, setLiveActionName] = useState<string>(clipOverride ?? 'idle');
  const [liveBoneRotations, setLiveBoneRotations] = useState<BoneRotationDebugEntry[]>([]);
  const [liveHandIkWeight, setLiveHandIkWeight] = useState<number>(0);
  const [liveUsedTwistBones, setLiveUsedTwistBones] = useState<boolean>(false);

  const effectiveClipOverride = showAnimationControls ? localAction : clipOverride;
  const effectiveSpeed = showAnimationControls ? localSpeed : playbackSpeed;
  const effectiveLoop = showAnimationControls ? localLoop : loopClip;

  const targetYawRef = useRef<number>(ANGLE_TO_YAW[viewAngle]);
  const currentYawRef = useRef<number>(ANGLE_TO_YAW[viewAngle]);
  const snapCameraNextFrameRef = useRef<boolean>(false);
  const zoomMulRef = useRef<number>(1.0);
  const draggingRef = useRef<boolean>(false);
  const prevXRef = useRef<number>(0);
  const rootBaseYRef = useRef<number>(0);

  const poseRef = useRef(pose);
  const expressionRef = useRef(expression);
  const framingRef = useRef<ShowcaseCameraFraming>(cameraFraming);
  const spinRef = useRef<boolean>(autoRotate360);
  const animateRef = useRef(animateClip);
  const clipOverrideRef = useRef<VolleyballClipId | null>(effectiveClipOverride);
  const playbackSpeedRef = useRef<number>(effectiveSpeed);
  const loopClipRef = useRef<boolean>(effectiveLoop);
  const replayNonceRef = useRef<number>(replayNonce);
  const appliedOverrideKeyRef = useRef<string>('');
  const scrubRef = useRef<number | null>(scrubNormalized);
  const simGameStateRef = useRef<GameStateAnimationInput | null>(simulatedGameState);
  const ballIKRef = useRef(enableBallIK);
  const ballOffsetRef = useRef<[number, number, number]>(ballOffset);
  const lodModeRef = useRef<CharacterLODMode>(lodMode);
  const onRigStatsRef = useRef(onRigStats);
  const onAnimDiagnosticsRef = useRef(onAnimDiagnostics);
  const instanceRef = useRef<GLTFCharacterInstance | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const reframeAndGroundRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setDebugVisible(showActionDebugLabel);
  }, [showActionDebugLabel]);

  useEffect(() => {
    if (clipOverride) {
      setLocalAction(clipOverride);
    }
  }, [clipOverride]);

  useEffect(() => {
    onRigStatsRef.current = onRigStats;
    onAnimDiagnosticsRef.current = onAnimDiagnostics;
  }, [onRigStats, onAnimDiagnostics]);

  useEffect(() => {
    setInternalFraming(cameraFraming);
    framingRef.current = cameraFraming;
    if (cameraFraming === 'face') {
      targetYawRef.current = 0;
      setInternalAngle('front');
    }
    zoomMulRef.current = 1.0;
    snapCameraNextFrameRef.current = true;
    requestRenderRef.current?.();
  }, [cameraFraming]);

  useEffect(() => {
    setInternalAngle(viewAngle);
    targetYawRef.current = ANGLE_TO_YAW[viewAngle];
    snapCameraNextFrameRef.current = true;
    requestRenderRef.current?.();
  }, [viewAngle]);

  useEffect(() => {
    setInternalSpin(autoRotate360);
    spinRef.current = autoRotate360;
    requestRenderRef.current?.();
  }, [autoRotate360]);

  useEffect(() => {
    poseRef.current = pose;
    expressionRef.current = expression;
    animateRef.current = animateClip;
    clipOverrideRef.current = effectiveClipOverride;
    playbackSpeedRef.current = effectiveSpeed;
    loopClipRef.current = effectiveLoop;
    replayNonceRef.current = replayNonce;
    scrubRef.current = scrubNormalized;
    simGameStateRef.current = simulatedGameState;
    ballIKRef.current = enableBallIK;
    ballOffsetRef.current = ballOffset;
    requestRenderRef.current?.();
  }, [
    pose,
    expression,
    animateClip,
    effectiveClipOverride,
    effectiveSpeed,
    effectiveLoop,
    replayNonce,
    scrubNormalized,
    simulatedGameState,
    enableBallIK,
    ballOffset,
  ]);

  // Attach any externally uploaded .GLB animation clips via retargeting
  useEffect(() => {
    const inst = instanceRef.current;
    if (!inst || !externalAnimationUrls || externalAnimationUrls.length === 0) return;
    let active = true;
    loadAnimationClips(externalAnimationUrls, inst.bones).then((clips) => {
      if (!active || clips.length === 0) return;
      inst.animController.registerClips(clips);
      appliedOverrideKeyRef.current = '';
      onAnimDiagnosticsRef.current?.(inst.animController.getDiagnostics());
      requestRenderRef.current?.();
    });
    return () => {
      active = false;
    };
  }, [externalAnimationUrls]);

  // Sync Realism slider & ControllerConfig toggles live onto the controller
  useEffect(() => {
    const inst = instanceRef.current;
    if (!inst) return;
    inst.animController.setConfig({
      ...controllerConfig,
      realism,
    });
    requestRenderRef.current?.();
  }, [realism, controllerConfig]);

  // Sync LOD mode, wireframe & skeleton debug helpers live
  useEffect(() => {
    lodModeRef.current = lodMode;
    const inst = instanceRef.current;
    if (!inst) return;
    inst.setLOD(lodMode);
    inst.setSkeletonVisible(showSkeleton);
    inst.setWireframe(showWireframe);
    setLoadedStats({ ...inst.stats });
    onRigStatsRef.current?.({
      triangles: inst.stats.triangles,
      meshes: inst.stats.meshes,
      originalMeshes: inst.stats.originalMeshes,
      drawCalls: inst.stats.drawCalls,
      activeLOD: inst.stats.activeLOD,
      lodTriangles: inst.stats.lodTriangles,
      vertices: inst.stats.vertices,
      bones: inst.stats.bones,
      modelName: inst.stats.modelName,
      diagnostics: inst.stats.diagnostics,
    });
    requestRenderRef.current?.();
  }, [lodMode, showSkeleton, showWireframe]);

  // Apply live uniform/hair/gear customization onto the unified SkinnedMeshes
  useEffect(() => {
    const inst = instanceRef.current;
    if (!inst) return;
    const resolvedHair: GLTFHairVariant =
      hairVariant ?? mapAthleteHairToGLTFVariant(athlete.hairStyle, athlete.gender);

    const resolvedBeard =
      showBeard !== undefined
        ? showBeard && athlete.gender !== 'FEMALE'
        : athlete.gender !== 'FEMALE' && athlete.facialHair !== 'none';
    const resolvedKneePads = showKneePads !== undefined ? showKneePads : athlete.kneePads ?? false;

    const customOpts: GLTFCharacterCustomization = {
      gender: athlete.gender,
      hairVariant: resolvedHair,
      hairColorHex: useCustomKitOverlay ? athlete.hairHex : undefined,
      showBeard: resolvedBeard,
      showArmSleeve: athlete.armSleeve !== 'none' && Boolean(athlete.armSleeve),
      showKneePads: resolvedKneePads,
      useCustomKitColors: useCustomKitOverlay,
      jerseyNumber: athlete.jerseyNumber,
      surname: athlete.lastName,
      clubCode: 'OSA',
      kit,
      skinTintHex: useCustomKitOverlay ? athlete.skinHex : undefined,
      eyeColorHex: useCustomKitOverlay ? athlete.eyeHex : undefined,
      facePreset: useCustomKitOverlay ? athlete.facePreset : undefined,
      faceJawOffset: useCustomKitOverlay ? athlete.faceJawOffset : undefined,
      faceCheekOffset: useCustomKitOverlay ? athlete.faceCheekOffset : undefined,
      faceBrowOffset: useCustomKitOverlay ? athlete.faceBrowOffset : undefined,
      heightMeters: athlete.heightMeters,
      buildScale: athlete.buildScale,
    };
    inst.applyCustomization(customOpts);
    reframeAndGroundRef.current?.();
    setLoadedStats({ ...inst.stats });
    onRigStatsRef.current?.({
      triangles: inst.stats.triangles,
      meshes: inst.stats.meshes,
      originalMeshes: inst.stats.originalMeshes,
      drawCalls: inst.stats.drawCalls,
      activeLOD: inst.stats.activeLOD,
      lodTriangles: inst.stats.lodTriangles,
      vertices: inst.stats.vertices,
      bones: inst.stats.bones,
      modelName: inst.stats.modelName,
      diagnostics: inst.stats.diagnostics,
    });
    requestRenderRef.current?.();
  }, [athlete, kit, useCustomKitOverlay, hairVariant, showBeard, showKneePads]);

  const activeUrl = customGlbUrl || resolveAthleteGlbUrl(athlete.gender);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    setLoadState('loading');
    setErrorDetail('');

    const isSoftwareGl = detectSoftwareWebGL();
    const isHighQuality = internalQuality === 'high' && !isSoftwareGl;
    const width = Math.max(240, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: isHighQuality,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isHighQuality ? Math.min(window.devicePixelRatio, 2) : 1);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = isHighQuality;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const cycTex = createCycloramaBackdropTexture();
    scene.background = cycTex;
    scene.fog = new THREE.Fog('#0C248E', 8.5, 24);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.68;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(26, width / height, 0.06, 30);
    camera.position.set(0, 1.0, 5.05);
    _curLookAt.set(0, 0.98, 0);
    camera.lookAt(_curLookAt);

    // =========================================================================
    // STUDIO THREE-POINT LIGHTING + BACK FILL + STRONG REAR RIM LIGHT
    // =========================================================================
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0c1e5b, 0.82);
    scene.add(hemi);

    // 1. Front-Right Key Light (warm, casts crisp soft shadow on floor disc)
    const keyLight = new THREE.DirectionalLight(0xfff8f0, 2.35);
    keyLight.position.set(2.2, 3.6, 3.2);
    keyLight.castShadow = isHighQuality;
    keyLight.shadow.mapSize.set(isHighQuality ? 2048 : 1024, isHighQuality ? 2048 : 1024);
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    // 2. Front-Left Fill Light (cool sky tone, softens facial & torso shadows)
    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.92);
    fillLight.position.set(-2.2, 2.2, 2.8);
    scene.add(fillLight);

    // 3. Dedicated Rear Fill Light: Directly illuminates back of jersey, surname, number & shorts in Back View
    const backFillLight = new THREE.DirectionalLight(0xe2e8f0, 1.25);
    backFillLight.position.set(1.4, 2.4, -3.2);
    scene.add(backFillLight);

    // 4. Strong Rear Rim / Kicker Light: Clean silhouette edge separation against dark blue cyclorama
    const rimLight = new THREE.DirectionalLight(0x93c5fd, 2.85);
    rimLight.position.set(-2.6, 3.4, -3.2);
    scene.add(rimLight);

    // =========================================================================
    // GROUNDING: SHOWCASE PEDESTAL DISC + SOFT CONTACT SHADOW BLOB (y = 0.000)
    // =========================================================================
    const plinthGroup = new THREE.Group();
    scene.add(plinthGroup);

    // Main Cylindrical Showcase Stage (0.95m radius, sits just below y=0 so top face is at y=0)
    const podiumGeo = new THREE.CylinderGeometry(0.95, 0.98, 0.04, 64);
    podiumGeo.translate(0, -0.02, 0); // top face at y = 0
    const podiumMat = new THREE.MeshStandardMaterial({
      color: '#081028',
      roughness: 0.32,
      metalness: 0.28,
    });
    const podiumMesh = new THREE.Mesh(podiumGeo, podiumMat);
    podiumMesh.receiveShadow = true;
    plinthGroup.add(podiumMesh);

    // Glowing subtle neon-cyan edge ring
    const ringGeo = new THREE.RingGeometry(0.93, 0.96, 64).rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const edgeRing = new THREE.Mesh(ringGeo, ringMat);
    edgeRing.position.y = 0.001;
    plinthGroup.add(edgeRing);

    // Concentric court ring
    const innerRingGeo = new THREE.RingGeometry(0.58, 0.595, 48).rotateX(-Math.PI / 2);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const innerCourtRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerCourtRing.position.y = 0.0015;
    plinthGroup.add(innerCourtRing);

    // Soft Radial Contact Shadow Blob directly under athlete's shoe soles
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 256;
    contactCanvas.height = 256;
    const cCtx = contactCanvas.getContext('2d')!;
    const cGrad = cCtx.createRadialGradient(128, 128, 18, 128, 128, 124);
    cGrad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
    cGrad.addColorStop(0.35, 'rgba(0, 0, 0, 0.62)');
    cGrad.addColorStop(0.72, 'rgba(0, 0, 0, 0.22)');
    cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    cCtx.fillStyle = cGrad;
    cCtx.fillRect(0, 0, 256, 256);

    const contactTex = new THREE.CanvasTexture(contactCanvas);
    const contactGeo = new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const contactShadowMesh = new THREE.Mesh(contactGeo, contactMat);
    contactShadowMesh.position.set(0, 0.002, 0);
    plinthGroup.add(contactShadowMesh);

    // Volleyball resting cleanly on pedestal stage next to athlete
    const maxAniso = isHighQuality ? Math.max(8, renderer.capabilities.getMaxAnisotropy()) : 1;
    const ballTex = createVolleyballTexture(maxAniso);
    const ballGeo = new THREE.SphereGeometry(0.105, 28, 22);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: ballTex,
      roughness: 0.36,
      clearcoat: 0.32,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.position.set(0.48, 0.105, 0.22);
    ballMesh.rotation.set(0.25, -0.45, 0.18);
    ballMesh.castShadow = isHighQuality;
    scene.add(ballMesh);

    const ballContactGeo = new THREE.PlaneGeometry(0.24, 0.24).rotateX(-Math.PI / 2);
    const ballContactMesh = new THREE.Mesh(ballContactGeo, contactMat);
    ballContactMesh.position.set(0.48, 0.002, 0.22);
    plinthGroup.add(ballContactMesh);

    const clock = new THREE.Clock();
    let frameId = 0;
    let timerId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let diagTimer = 0;

    // Helper: Align lowest vertex of shoes exactly to y = 0.000 so athlete is perfectly grounded
    const alignAthleteFeetToFloor = (root: THREE.Object3D): number => {
      root.position.y = 0;
      root.updateMatrixWorld(true);
      const bbox = new THREE.Box3().setFromObject(root);
      if (isFinite(bbox.min.y)) {
        const deltaY = -bbox.min.y;
        root.position.y = deltaY;
        rootBaseYRef.current = deltaY;
        root.updateMatrixWorld(true);
        return deltaY;
      }
      return 0;
    };

    // Camera Framing: in Full Body mode, auto-fit camera to character bounding box (head to shoes)
    // with 8-10% padding for every height from 1.60m to 2.10m, keeping entire body visible in all 5 view presets
    const computeDesiredFraming = () => {
      const inst = instanceRef.current;
      const mode = framingRef.current;
      const zMul = zoomMulRef.current;
      const aspect = camera.aspect || (width / Math.max(1, height));

      let totalH = 1.98;
      let eyeY = 1.805;
      if (inst) {
        totalH = inst.baseHeightMeters * inst.root.scale.y;
        const headBone = inst.bones['head'];
        if (headBone) {
          inst.root.updateMatrixWorld(true);
          headBone.getWorldPosition(_headWorldPos);
          eyeY = _headWorldPos.y + 0.072 * inst.root.scale.y;
        } else {
          eyeY = totalH * 0.91;
        }
      }

      if (mode === 'face') {
        camera.fov = 18;
        _camTargetPos.set(0, eyeY + 0.006, 0.88 * zMul);
        _camTargetLook.set(0, eyeY - 0.012, 0.02);
      } else if (mode === 'head') {
        camera.fov = 22;
        _camTargetPos.set(0, eyeY + 0.02, 1.45 * zMul);
        _camTargetLook.set(0, eyeY - 0.02, 0);
      } else if (mode === 'upper') {
        camera.fov = 24;
        _camTargetPos.set(0, totalH * 0.73, 2.2 * zMul);
        _camTargetLook.set(0, totalH * 0.70, 0);
      } else if (mode === 'waist') {
        camera.fov = 23;
        _camTargetPos.set(0, totalH * 0.55, 1.85 * zMul);
        _camTargetLook.set(0, totalH * 0.53, 0);
      } else if (mode === 'hands') {
        camera.fov = 22;
        _camTargetPos.set(0, totalH * 0.50, 1.75 * zMul);
        _camTargetLook.set(0, totalH * 0.49, 0.04);
      } else if (mode === 'legs') {
        camera.fov = 24;
        _camTargetPos.set(0, totalH * 0.35, 2.1 * zMul);
        _camTargetLook.set(0, totalH * 0.33, 0);
      } else if (mode === 'shoes') {
        camera.fov = 23;
        _camTargetPos.set(0, totalH * 0.16, 1.8 * zMul);
        _camTargetLook.set(0, totalH * 0.12, 0);
      } else {
        // FULL BODY AUTO-FIT:
        // Automatically calculates distance based on height and aspect ratio with 9% padding top and bottom
        camera.fov = 26;
        const boxH = Math.max(1.5, Math.min(2.2, totalH));
        const targetViewH = boxH * 1.18; // 9% padding top + 9% bottom
        const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
        const distV = (targetViewH * 0.5) / Math.tan(halfFovRad);
        const targetViewW = Math.max(0.88, boxH * 0.52) * 1.25;
        const distH = (targetViewW * 0.5) / (Math.tan(halfFovRad) * aspect);
        const autoDist = Math.max(distV, distH) * zMul;

        const centerY = boxH * 0.49;
        _camTargetPos.set(0, centerY, autoDist);
        _camTargetLook.set(0, centerY - 0.02, 0);
      }
      camera.updateProjectionMatrix();
    };

    reframeAndGroundRef.current = () => {
      const currentInst = instanceRef.current;
      if (currentInst) {
        alignAthleteFeetToFloor(currentInst.root);
      }
      computeDesiredFraming();
      requestRender();
    };

    const stepScene = (dt: number) => {
      const isAnimating = animateRef.current;
      const isSpinning = spinRef.current && !draggingRef.current;
      const speed = playbackSpeedRef.current;
      const loopOn = loopClipRef.current;
      const scrub = scrubRef.current;
      const simState = simGameStateRef.current;
      const overrideClip = clipOverrideRef.current;

      if (isSpinning) {
        targetYawRef.current += dt * 0.62;
      }

      if (snapCameraNextFrameRef.current && isSoftwareGl) {
        currentYawRef.current = targetYawRef.current;
      } else {
        currentYawRef.current = THREE.MathUtils.damp(
          currentYawRef.current,
          targetYawRef.current,
          isSoftwareGl ? 24 : 11,
          dt
        );
      }
      const yawDiff = targetYawRef.current - currentYawRef.current;

      const inst = instanceRef.current;
      if (inst) {
        inst.root.rotation.y = currentYawRef.current;
        if (lodModeRef.current === 'auto') {
          inst.updateLODByDistance(camera.position);
        }

        if (simState) {
          appliedOverrideKeyRef.current = '';
          inst.root.position.y = Math.max(0, simState.y ?? 0) + rootBaseYRef.current;
          inst.animController.syncFromGameState(
            {
              ...simState,
              facingYaw: currentYawRef.current,
              athleteWorldPos: { x: 0, y: inst.root.position.y, z: 0 },
              playerSpec: athlete,
            },
            isAnimating ? dt * speed : 0
          );
          if (simState.ballWorldPos) {
            ballMesh.position.set(
              simState.ballWorldPos.x,
              simState.ballWorldPos.y,
              simState.ballWorldPos.z
            );
            ballMesh.rotation.x += dt * 6;
          }
        } else {
          inst.root.position.y = rootBaseYRef.current;
          inst.animController.setContext({
            playerSpec: athlete,
            athleteWorldPos: { x: 0, y: rootBaseYRef.current, z: 0 },
            facingYaw: currentYawRef.current,
            ballWorldPos: {
              x: ballMesh.position.x,
              y: ballMesh.position.y,
              z: ballMesh.position.z,
            },
          });

          if (overrideClip) {
            const desiredKey = `${overrideClip}|${loopOn ? 'REPEAT' : 'ONCE'}|${speed.toFixed(3)}|${replayNonceRef.current}`;
            if (appliedOverrideKeyRef.current !== desiredKey) {
              appliedOverrideKeyRef.current = desiredKey;
              inst.animController.playClip(overrideClip, {
                loopOverride: loopOn ? 'REPEAT' : 'ONCE',
                timeScale: speed,
              });
            }
            if (scrub !== null && scrub !== undefined) {
              inst.animController.seekNormalized(scrub);
            } else {
              inst.animController.step(isAnimating ? dt : 0, loopOn);
            }
          } else {
            appliedOverrideKeyRef.current = '';
            inst.animController.syncFromGameState(
              {
                pose: poseRef.current,
                expression: expressionRef.current,
                playerSpec: athlete,
              },
              isAnimating ? dt * speed : 0
            );
            if (scrub !== null && scrub !== undefined) {
              inst.animController.seekNormalized(scrub);
            }
          }

          if (overrideClip === 'media_portrait') {
            inst.root.updateMatrixWorld(true);
            _hipBallPos.set(-0.215, 1.115, 0.145);
            inst.root.localToWorld(_hipBallPos);
            ballMesh.position.copy(_hipBallPos);
            ballMesh.rotation.set(0.28, currentYawRef.current - 0.52, 0.16);
          } else if (overrideClip === 'set') {
            ballMesh.position.set(0, 2.38, 0.24);
          } else if (overrideClip === 'dig' || overrideClip === 'receive') {
            ballMesh.position.set(0, 1.02, 0.48);
          } else if (overrideClip === 'spike' || overrideClip === 'serve') {
            ballMesh.position.set(0.14, 2.35, 0.34);
          } else if (ballIKRef.current) {
            const [bx, by, bz] = ballOffsetRef.current;
            ballMesh.position.set(bx, by, bz);
          } else {
            ballMesh.position.set(0.46, 0.105, 0.24);
          }
        }

        diagTimer += dt;
        if (diagTimer >= 0.08 || scrub !== null) {
          diagTimer = 0;
          const diag = inst.animController.getDiagnostics();
          setLiveActionName(
            diag.activeClipId === 'media_portrait' ? 'media_portrait' : diag.currentAction
          );
          setLiveBoneRotations(diag.boneRotations ?? []);
          setLiveHandIkWeight(diag.handIkWeight ?? 0);
          setLiveUsedTwistBones(Boolean(diag.usedForearmTwistBones));
          onAnimDiagnosticsRef.current?.(diag);
        }
      }

      computeDesiredFraming();
      if (snapCameraNextFrameRef.current && isSoftwareGl) {
        camera.position.copy(_camTargetPos);
        _curLookAt.copy(_camTargetLook);
        snapCameraNextFrameRef.current = false;
      } else {
        const camLambda = isSoftwareGl ? 28 : 11;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, camLambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, camLambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, camLambda, dt);
        _curLookAt.x = THREE.MathUtils.damp(_curLookAt.x, _camTargetLook.x, camLambda, dt);
        _curLookAt.y = THREE.MathUtils.damp(_curLookAt.y, _camTargetLook.y, camLambda, dt);
        _curLookAt.z = THREE.MathUtils.damp(_curLookAt.z, _camTargetLook.z, camLambda, dt);
        snapCameraNextFrameRef.current = false;
      }
      camera.lookAt(_curLookAt);

      const camDistRemaining =
        camera.position.distanceToSquared(_camTargetPos) +
        _curLookAt.distanceToSquared(_camTargetLook) +
        yawDiff * yawDiff;
      return camDistRemaining > 0.0002;
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (gl.flush) gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 75);
        }
      };
      timerId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (cancelled || renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (cancelled) return;
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.008, clock.getDelta()));
        const needsMoreDamping = stepScene(dt);
        renderer.render(scene, camera);
        const keepLooping =
          renderDirty ||
          (animateRef.current && scrubRef.current === null) ||
          spinRef.current ||
          simGameStateRef.current !== null ||
          needsMoreDamping;
        const done = () => {
          renderBusy = false;
          if (!cancelled && keepLooping) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;

    loadGLTFVolleyballCharacter(activeUrl, maxAniso, !isSoftwareGl, customGlbLabel, {
      initialLOD: lodModeRef.current,
    })
      .then((inst) => {
        if (cancelled) {
          inst.dispose();
          return;
        }
        instanceRef.current = inst;
        inst.setLOD(lodModeRef.current);
        inst.setSkeletonVisible(showSkeleton);
        inst.setWireframe(showWireframe);
        inst.animController.setConfig({
          ...controllerConfig,
          realism,
        });
        inst.applyCustomization({
          gender: athlete.gender,
          hairVariant:
            hairVariant ?? mapAthleteHairToGLTFVariant(athlete.hairStyle, athlete.gender),
          hairColorHex: useCustomKitOverlay ? athlete.hairHex : undefined,
          showBeard:
            showBeard !== undefined
              ? showBeard && athlete.gender !== 'FEMALE'
              : athlete.gender !== 'FEMALE' && athlete.facialHair !== 'none',
          showArmSleeve: athlete.armSleeve !== 'none' && Boolean(athlete.armSleeve),
          showKneePads: showKneePads !== undefined ? showKneePads : athlete.kneePads ?? false,
          useCustomKitColors: useCustomKitOverlay,
          jerseyNumber: athlete.jerseyNumber,
          surname: athlete.lastName,
          clubCode: 'OSA',
          kit,
          skinTintHex: useCustomKitOverlay ? athlete.skinHex : undefined,
          eyeColorHex: useCustomKitOverlay ? athlete.eyeHex : undefined,
          facePreset: useCustomKitOverlay ? athlete.facePreset : undefined,
          faceJawOffset: useCustomKitOverlay ? athlete.faceJawOffset : undefined,
          faceCheekOffset: useCustomKitOverlay ? athlete.faceCheekOffset : undefined,
          faceBrowOffset: useCustomKitOverlay ? athlete.faceBrowOffset : undefined,
          heightMeters: athlete.heightMeters,
          buildScale: athlete.buildScale,
        });
        inst.root.rotation.y = currentYawRef.current;
        scene.add(inst.root);
        alignAthleteFeetToFloor(inst.root);

        computeDesiredFraming();
        camera.position.copy(_camTargetPos);
        _curLookAt.copy(_camTargetLook);
        camera.lookAt(_curLookAt);

        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }

        setLoadedStats({ ...inst.stats });
        setLoadState('ready');
        onRigStatsRef.current?.({
          triangles: inst.stats.triangles,
          meshes: inst.stats.meshes,
          originalMeshes: inst.stats.originalMeshes,
          drawCalls: inst.stats.drawCalls,
          activeLOD: inst.stats.activeLOD,
          lodTriangles: inst.stats.lodTriangles,
          vertices: inst.stats.vertices,
          bones: inst.stats.bones,
          modelName: inst.stats.modelName,
          diagnostics: inst.stats.diagnostics,
        });
        const diag = inst.animController.getDiagnostics();
        setLiveActionName(diag.activeClipId);
        setLiveBoneRotations(diag.boneRotations ?? []);
        setLiveHandIkWeight(diag.handIkWeight ?? 0);
        setLiveUsedTwistBones(Boolean(diag.usedForearmTwistBones));
        onAnimDiagnosticsRef.current?.(diag);
        requestRender();
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadState('error');
        setErrorDetail(
          err instanceof Error
            ? err.message
            : `Unable to load GLB character asset at ${activeUrl}`
        );
      });

    const onPointerDown = (e: PointerEvent) => {
      draggingRef.current = true;
      prevXRef.current = e.clientX;
      if (spinRef.current) {
        spinRef.current = false;
        setInternalSpin(false);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - prevXRef.current;
      prevXRef.current = e.clientX;
      targetYawRef.current += dx * 0.012;
      currentYawRef.current = targetYawRef.current;
      requestRender();
    };
    const onPointerUp = () => {
      draggingRef.current = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomMulRef.current = Math.max(0.58, Math.min(1.48, zoomMulRef.current + e.deltaY * 0.0008));
      requestRender();
    };
    const onResize = () => {
      if (!container) return;
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      requestRenderRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      if (instanceRef.current) {
        scene.remove(instanceRef.current.root);
        instanceRef.current.dispose();
        instanceRef.current = null;
      }
      reframeAndGroundRef.current = null;
      podiumGeo.dispose();
      podiumMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      contactTex.dispose();
      ballContactGeo.dispose();
      ballTex.dispose();
      ballGeo.dispose();
      ballMat.dispose();
      cycTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [activeUrl, customGlbLabel, internalQuality]);

  const selectAngle = (ang: ShowcaseViewAngle) => {
    setInternalAngle(ang);
    setInternalSpin(false);
    spinRef.current = false;
    targetYawRef.current = ANGLE_TO_YAW[ang];
    snapCameraNextFrameRef.current = true;
    requestRenderRef.current?.();
  };

  const toggleSpin = () => {
    const next = !internalSpin;
    setInternalSpin(next);
    spinRef.current = next;
    requestRenderRef.current?.();
  };

  const toggleQuality = () => {
    const nextQ = internalQuality === 'high' ? 'low' : 'high';
    setInternalQuality(nextQ);
    onQualityChange?.(nextQ);
    requestRenderRef.current?.();
  };

  const selectQuickFraming = (fr: ShowcaseCameraFraming) => {
    setInternalFraming(fr);
    framingRef.current = fr;
    zoomMulRef.current = 1.0;
    snapCameraNextFrameRef.current = true;
    if (fr === 'face') {
      selectAngle('front');
    }
    requestRenderRef.current?.();
  };

  return (
    <div className={`relative rounded-xl overflow-hidden bg-[#102FA8] border border-sky-400/35 ${className}`}>
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {loadState === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#0C2284]/90 text-center p-4">
          <div className="text-xs font-semibold text-sky-200 tracking-wide">
            LOADING UNIFIED 3D HUMAN GLB CHARACTER...
          </div>
          <div className="text-[11px] text-sky-100/80 mt-1 font-mono-tabular">
            3 Merged SkinnedMeshes · Seam-Smoothed · 53-Bone Rig · 3 Auto LODs
          </div>
        </div>
      )}

      {loadState === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#091324] text-center p-5 space-y-2">
          <div className="text-xs font-bold text-rose-400">
            GLB CHARACTER ASSET FAILED TO LOAD
          </div>
          <div className="text-[11px] text-slate-300 max-w-xs leading-relaxed">
            {errorDetail || `Missing GLTF/GLB human model at ${activeUrl}.`}
          </div>
        </div>
      )}

      {/* Optional Standalone Animation Dropdown, Speed Slider (0.5x-1.5x), Loop & Debug Toggle */}
      {showAnimationControls && loadState === 'ready' && (
        <div className="absolute top-11 left-2.5 right-2.5 flex flex-wrap items-center gap-2 bg-[#060E24]/90 border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200 pointer-events-auto">
          <label className="flex items-center gap-1.5">
            <span className="text-slate-400">Animation</span>
            <select
              value={localAction}
              onChange={(e) => setLocalAction(e.target.value as VolleyAction)}
              className="bg-[#0B1528] border border-white/15 rounded px-1.5 py-0.5 text-sky-200 font-mono-tabular"
            >
              {ALL_VOLLEY_ACTIONS.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
              <option value="media_portrait">media_portrait</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 font-mono-tabular">
            <span className="text-slate-400 font-sans">Speed</span>
            <input
              type="range"
              min={0.5}
              max={1.5}
              step={0.05}
              value={localSpeed}
              onChange={(e) => setLocalSpeed(Number(e.target.value))}
              className="w-20 accent-sky-400"
            />
            <span className="text-sky-300">{localSpeed.toFixed(2)}x</span>
          </label>

          <button
            type="button"
            onClick={() => setLocalLoop((v) => !v)}
            className={`px-2 py-0.5 rounded border font-semibold ${
              localLoop
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-[#0B1528] border-white/15 text-slate-400'
            }`}
          >
            Loop: {localLoop ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => setDebugVisible((v) => !v)}
            className="ml-auto px-2 py-0.5 rounded bg-[#0B1528] border border-white/15 text-slate-300 hover:text-white"
          >
            {debugVisible ? 'Hide Debug' : 'Debug'}
          </button>
        </div>
      )}

      {/* Top Overlay Bar: Presets (Front, 3/4, Side, Left, Back, 360° Spin), Quality Toggle, Framing */}
      {showQuickAngleBar && loadState === 'ready' && (
        <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-1.5 pointer-events-auto z-10">
          <div className="flex items-center gap-1 bg-[#060E24]/90 border border-white/15 rounded-lg p-1 shadow-lg">
            {(
              [
                ['front', 'Front'],
                ['three_quarter', '3/4'],
                ['side', 'Side'],
                ['side_left', 'Left'],
                ['back', 'Back'],
              ] as const
            ).map(([angKey, lbl]) => (
              <button
                key={angKey}
                type="button"
                onClick={() => selectAngle(angKey)}
                className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                  !internalSpin && internalAngle === angKey
                    ? 'bg-sky-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={toggleSpin}
              className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                internalSpin
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-amber-300 hover:text-amber-200'
              }`}
            >
              360° Spin
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Showcase Quality Toggle (Low / High) */}
            <button
              type="button"
              onClick={toggleQuality}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-colors shadow-sm ${
                internalQuality === 'high'
                  ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/35'
                  : 'bg-amber-500/25 border-amber-400/50 text-amber-200 hover:bg-amber-500/35'
              }`}
              title="Toggle Showcase Quality: High (2K textures, PCF shadows, 8x anisotropy) vs Low"
            >
              Quality: {internalQuality === 'high' ? 'HIGH' : 'LOW'}
            </button>

            <button
              type="button"
              onClick={() => selectQuickFraming(internalFraming === 'face' ? 'full' : 'face')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-colors shadow-sm ${
                internalFraming === 'face'
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-[#060E24]/90 text-sky-200 border-sky-400/35 hover:border-sky-300'
              }`}
            >
              {internalFraming === 'face' ? 'Full Body' : 'Face Zoom'}
            </button>
          </div>
        </div>
      )}

      {/* Live Bone Rotations HUD ("Hand Fix" Show Bone Rotations Toggle) */}
      {showBoneRotationsOverlay && loadState === 'ready' && liveBoneRotations.length > 0 && (
        <div className="pointer-events-none absolute top-12 right-2.5 max-w-[330px] bg-[#060E24]/92 border border-sky-400/45 rounded-lg p-2.5 text-[10px] font-mono-tabular text-slate-200 space-y-1.5 z-10">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1">
            <span className="font-sans font-bold text-sky-200 tracking-wide">
              HAND FIX · BONE ROTATIONS (DEG)
            </span>
            <span className="text-[9px] text-amber-300">
              IK {(liveHandIkWeight * 100).toFixed(0)}% ·{' '}
              {liveUsedTwistBones ? 'Twist Bone' : '60/40 Twist'}
            </span>
          </div>
          <div className="grid grid-cols-12 gap-1 text-[9px] text-slate-400">
            <span className="col-span-4">Bone</span>
            <span className="col-span-2 text-right">Flex</span>
            <span className="col-span-2 text-right">Side</span>
            <span className="col-span-2 text-right">Twist</span>
            <span className="col-span-2 text-right">State</span>
          </div>
          {liveBoneRotations.map((entry) => (
            <div
              key={entry.bone}
              className={`grid grid-cols-12 gap-1 items-center ${
                entry.exceededLimit
                  ? 'text-rose-300 font-semibold'
                  : entry.clampedThisFrame
                  ? 'text-amber-200'
                  : 'text-slate-200'
              }`}
            >
              <span className="col-span-4 truncate">{entry.bone}</span>
              <span className="col-span-2 text-right">{entry.primaryDeg.toFixed(0)}°</span>
              <span className="col-span-2 text-right">{entry.secondaryDeg.toFixed(0)}°</span>
              <span className="col-span-2 text-right">{entry.twistDeg.toFixed(0)}°</span>
              <span className="col-span-2 text-right">
                {entry.exceededLimit ? (
                  <span className="text-rose-400 font-bold">LIMIT</span>
                ) : entry.clampedThisFrame ? (
                  <span className="text-amber-300">CLAMP</span>
                ) : (
                  <span className="text-emerald-300">OK</span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Discrete Corner Toggle at 60% opacity to expand info bar if collapsed (never overlaps feet) */}
      {!debugVisible && loadState === 'ready' && (
        <button
          type="button"
          onClick={() => setDebugVisible(true)}
          className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-[#060E24]/60 hover:bg-[#060E24]/90 border border-white/10 text-[9px] font-mono-tabular text-slate-300 hover:text-white pointer-events-auto transition-colors z-10"
        >
          Stats ▲
        </button>
      )}

      {/* Clean Collapsible Status Strip BELOW Canvas — Leaves 3D Viewport 100% free over feet & body */}
      {(debugVisible || showActionDebugLabel) && loadState === 'ready' && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#070E1C] border-t border-white/10 text-[10px] font-mono-tabular text-sky-200 z-10">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Action: <strong className="text-amber-300">{liveActionName}</strong>
            </span>
            <span className="text-slate-500">|</span>
            <span>
              LOD{loadedStats?.activeLOD ?? 0} · {(loadedStats?.triangles ?? 0).toLocaleString()} tris
            </span>
            <span className="text-slate-500">|</span>
            <span>{loadedStats?.meshes ?? 3} SkinnedMeshes</span>
            <span className="text-slate-500">|</span>
            <span className="text-emerald-400 font-semibold">Grounded: y = 0.000m</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-400">Quality: {internalQuality.toUpperCase()}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-sans truncate max-w-[220px]">
              {loadedStats?.isCustomUpload
                ? loadedStats.modelName
                : `#${athlete.jerseyNumber} ${athlete.firstName} ${athlete.lastName}`}
            </span>
            <button
              type="button"
              onClick={() => setDebugVisible(false)}
              className="text-slate-400 hover:text-white px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px]"
              title="Collapse info bar"
            >
              Hide ▼
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
