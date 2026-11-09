import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/SoundEngine';
import { BALL_RADIUS, sampleBallTrajectoryPoints } from '../engine/BallPhysics';
import { ARENAS } from '../engine/TeamsData';
import { formatTimerMMSS } from '../engine/DailyChallenges';
import {
  AIDifficulty,
  ArenaId,
  CameraPreset,
  ControlMode,
  DailyChallengeSpec,
  DrillId,
  KitColors,
  MatchRulesConfig,
  MatchSnapshot,
  PhysicsConfig,
  PlayerInputState,
  PoseState,
  RallyPhase,
  ReplayFrame,
  TeamSpec,
  UserSettings,
} from '../engine/Types';
import { VolleySim } from '../engine/VolleySim';
import { MaterialIcon, TeamCrestSvg } from '../components/VisualAssets';
import { buildArenaGroup, createVolleyballTexture } from './ArenaBuilder';
import { globalWindSystem } from '../environment/WindSystem';
import { BeachEnvironmentController } from '../environment/BeachEnvironmentBuilder';
import {
  CourtGLTFPlayerActor,
  createCourtGLTFPlayerActor,
} from './CourtGLTFPlayerActor';
import {
  Activity,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Users,
  Video,
} from 'lucide-react';
import { MatchPerformanceChart } from '../components/MatchPerformanceChart';

// Reusable module-scope math vectors to guarantee zero per-frame GC allocations
const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3(0, 1.5, 0);
const _velDir = new THREE.Vector3(1, 0, 0);

const MAX_TRAJ_POINTS = 72;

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

const triggerHapticPulse = (enabled: boolean, ms = 14) => {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported environments
    }
  }
};

export interface VolleyViewportProps {
  homeTeam: TeamSpec;
  awayTeam: TeamSpec;
  homeKitOverride?: KitColors;
  awayKitOverride?: KitColors;
  arenaId: ArenaId;
  rules: MatchRulesConfig;
  controlMode: ControlMode;
  difficulty: AIDifficulty;
  settings: UserSettings;
  careerPlayerId?: string;
  drillId?: DrillId;
  dailyChallenge?: DailyChallengeSpec;
  teamChemistry?: [number, number];
  onlineRemoteSnapshot?: MatchSnapshot | null;
  onOnlineSendInput?: (inp: PlayerInputState) => void;
  onMatchComplete?: (snapshot: MatchSnapshot, replayFrames?: ReplayFrame[]) => void;
  onLaunchRecommendedDrill?: (drillId: DrillId) => void;
  onOpenNotes?: () => void;
  onExitToMenu: () => void;
}

export const VolleyViewport: React.FC<VolleyViewportProps> = ({
  homeTeam,
  awayTeam,
  homeKitOverride,
  awayKitOverride,
  arenaId,
  rules,
  controlMode,
  difficulty,
  settings,
  careerPlayerId,
  drillId,
  dailyChallenge,
  teamChemistry,
  onlineRemoteSnapshot,
  onOnlineSendInput,
  onMatchComplete,
  onLaunchRecommendedDrill,
  onOpenNotes,
  onExitToMenu,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<VolleySim | null>(null);

  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(
    drillId || dailyChallenge ? CameraPreset.ENDLINE_FOLLOW : CameraPreset.BROADCAST
  );
  const [paused, setPaused] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [physicsDebug, setPhysicsDebug] = useState<boolean>(() => Boolean(settings.physicsDebug));
  const [livePhysics, setLivePhysics] = useState<PhysicsConfig>(() => ({
    gravityScale: rules.physicsConfig?.gravityScale ?? 1.0,
    dragScale: rules.physicsConfig?.dragScale ?? 1.0,
    magnusScale: rules.physicsConfig?.magnusScale ?? 1.0,
    bounciness: rules.physicsConfig?.bounciness ?? 0.68,
  }));
  const [replayMode, setReplayMode] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const [replaySpeed, setReplaySpeed] = useState<0.25 | 0.5 | 1>(0.5);
  const [replayPlaying, setReplayPlaying] = useState(true);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [selectedBenchIdx, setSelectedBenchIdx] = useState(0);
  const [showLineupIntro, setShowLineupIntro] = useState(() => !drillId && !dailyChallenge);
  const [webglLost, setWebglLost] = useState(false);
  const [orbitYaw, setOrbitYaw] = useState(0.5);
  const [selectedChartPlayerId, setSelectedChartPlayerId] = useState<string | null>(null);
  const [autoSwitchEnabled, setAutoSwitchEnabled] = useState(true);
  const [showVenueModal, setShowVenueModal] = useState(false);
  const [selectedWeather, setSelectedWeather] = useState<'SUNNY' | 'WINDY' | 'OVERCAST' | 'SUNSET'>('SUNNY');
  const [graphicsQuality, setGraphicsQuality] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA'>('HIGH');

  // Analog Virtual Joystick UI visual knob offset (px)
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyDragRef = useRef<{ active: boolean; centerX: number; centerY: number; radius: number }>({
    active: false,
    centerX: 0,
    centerY: 0,
    radius: 52,
  });
  const spikeSwipeRef = useRef<{ startX: number; startY: number } | null>(null);

  // Mutable refs read inside WebGL animation loop without tearing down canvas
  const cameraPresetRef = useRef(cameraPreset);
  const pausedRef = useRef(paused);
  const physicsDebugRef = useRef(physicsDebug);
  const replayStateRef = useRef({ active: false, index: 0, speed: 0.5, playing: true, yaw: 0.5 });
  const settingsRef = useRef(settings);
  const onlineSnapshotRef = useRef<MatchSnapshot | null>(onlineRemoteSnapshot ?? null);
  const matchCompleteFiredRef = useRef(false);
  const envControlsRef = useRef<{
    scene: THREE.Scene;
    keyLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    isBeach: boolean;
    defaultBg: THREE.Color;
  } | null>(null);

  useEffect(() => {
    if (selectedWeather === 'SUNNY') {
      globalWindSystem.setBaseSpeed(2.2);
      globalWindSystem.setDirection(35);
      globalWindSystem.setGustStrength(1.2);
    } else if (selectedWeather === 'WINDY') {
      globalWindSystem.setBaseSpeed(8.5);
      globalWindSystem.setDirection(65);
      globalWindSystem.setGustStrength(4.8);
    } else if (selectedWeather === 'OVERCAST') {
      globalWindSystem.setBaseSpeed(3.8);
      globalWindSystem.setDirection(120);
      globalWindSystem.setGustStrength(1.8);
    } else if (selectedWeather === 'SUNSET') {
      globalWindSystem.setBaseSpeed(3.0);
      globalWindSystem.setDirection(200);
      globalWindSystem.setGustStrength(1.5);
    }

    const ec = envControlsRef.current;
    if (!ec) return;
    if (selectedWeather === 'SUNSET') {
      ec.keyLight.color.setHex(0xfb923c);
      ec.keyLight.intensity = 1.95;
      ec.hemiLight.color.setHex(0xf43f5e);
      ec.hemiLight.groundColor.setHex(0x78350f);
      if (ec.isBeach) {
        ec.scene.background = new THREE.Color(0xc2410c);
        ec.scene.fog = new THREE.FogExp2(0xc2410c, 0.008);
      }
    } else if (selectedWeather === 'OVERCAST') {
      ec.keyLight.color.setHex(0xe2e8f0);
      ec.keyLight.intensity = 1.15;
      ec.hemiLight.color.setHex(0x94a3b8);
      ec.hemiLight.groundColor.setHex(0x475569);
      if (ec.isBeach) {
        ec.scene.background = new THREE.Color(0x64748b);
        ec.scene.fog = new THREE.FogExp2(0x64748b, 0.012);
      }
    } else if (selectedWeather === 'WINDY') {
      ec.keyLight.color.setHex(0xf8fafc);
      ec.keyLight.intensity = 1.7;
      ec.hemiLight.color.setHex(0x93c5fd);
      ec.hemiLight.groundColor.setHex(0x94a3b8);
      if (ec.isBeach) {
        ec.scene.background = new THREE.Color(0x38bdf8);
        ec.scene.fog = new THREE.FogExp2(0x7dd3fc, 0.009);
      }
    } else {
      ec.keyLight.color.setHex(ec.isBeach ? 0xfff7e6 : 0xfff4e0);
      ec.keyLight.intensity = ec.isBeach ? 1.85 : 1.55;
      ec.hemiLight.color.setHex(ec.isBeach ? 0xbae6fd : 0x93c5fd);
      ec.hemiLight.groundColor.setHex(ec.isBeach ? 0xd6b07a : 0x1e293b);
      if (ec.isBeach) {
        ec.scene.background = ec.defaultBg;
        ec.scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0075);
      }
    }
  }, [selectedWeather]);

  useEffect(() => {
    if (!showLineupIntro) return;
    const t = window.setTimeout(() => setShowLineupIntro(false), 3800);
    return () => window.clearTimeout(t);
  }, [showLineupIntro]);

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    physicsDebugRef.current = physicsDebug;
  }, [physicsDebug]);

  useEffect(() => {
    setPhysicsDebug(Boolean(settings.physicsDebug));
  }, [settings.physicsDebug]);

  useEffect(() => {
    if (simRef.current) {
      simRef.current.rules.physicsConfig = { ...livePhysics };
    }
  }, [livePhysics]);

  useEffect(() => {
    replayStateRef.current = {
      active: replayMode,
      index: replayIndex,
      speed: replaySpeed,
      playing: replayPlaying,
      yaw: orbitYaw,
    };
  }, [replayMode, replayIndex, replaySpeed, replayPlaying, orbitYaw]);

  useEffect(() => {
    settingsRef.current = settings;
    soundEngine.setConfig(settings.masterVolume, settings.sfxVolume, settings.commentaryEnabled);
  }, [settings]);

  useEffect(() => {
    onlineSnapshotRef.current = onlineRemoteSnapshot ?? null;
    if (onlineRemoteSnapshot) {
      setSnapshot(onlineRemoteSnapshot);
    }
  }, [onlineRemoteSnapshot]);

  // Keyboard, Gamepad & Touch Virtual Input State
  const keysDownRef = useRef<Set<string>>(new Set());
  const oneShotKeysRef = useRef<Set<string>>(new Set());
  const touchInputRef = useRef<{
    moveX: number;
    moveZ: number;
    swipeBiasZ: number;
    action: string | null;
  }>({
    moveX: 0,
    moveZ: 0,
    swipeBiasZ: 0,
    action: null,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const code = e.code;
      keysDownRef.current.add(code);
      oneShotKeysRef.current.add(code);

      if (code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (code === 'F3') {
        e.preventDefault();
        setPhysicsDebug((prev) => !prev);
      } else if (code === 'Escape' || code === 'KeyP') {
        setPaused((prev) => !prev);
      } else if (code === 'KeyQ' || code === 'Tab') {
        e.preventDefault();
        simRef.current?.cycleControlledPlayer(0);
      } else if (code === 'Digit1') {
        if (e.shiftKey) setCameraPreset(CameraPreset.BROADCAST);
        else simRef.current?.switchToPlayerIndex(0, 0);
      } else if (code === 'Digit2') {
        if (e.shiftKey) setCameraPreset(CameraPreset.ENDLINE_FOLLOW);
        else simRef.current?.switchToPlayerIndex(0, 1);
      } else if (code === 'Digit3') {
        if (e.shiftKey) setCameraPreset(CameraPreset.TACTICAL);
        else simRef.current?.switchToPlayerIndex(0, 2);
      } else if (code === 'Digit4') {
        if (e.shiftKey) setCameraPreset(CameraPreset.PLAYER_LOCK);
        else simRef.current?.switchToPlayerIndex(0, 3);
      } else if (code === 'Digit5') {
        if (e.shiftKey) setCameraPreset(CameraPreset.STADIUM_WIDE);
        else simRef.current?.switchToPlayerIndex(0, 4);
      } else if (code === 'Digit6') {
        if (e.shiftKey) setCameraPreset(CameraPreset.CROWD_REACTION);
        else simRef.current?.switchToPlayerIndex(0, 5);
      } else if (code === 'KeyT' && simRef.current) {
        simRef.current.requestTimeout(0);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Build input vector adjusted to active camera orientation & custom PC key bindings
  const samplePlayerInputs = (): [PlayerInputState, PlayerInputState] => {
    const kd = keysDownRef.current;
    const os = oneShotKeysRef.current;
    const preset = cameraPresetRef.current;
    const kb = settingsRef.current.keyBindings;

    // P1 raw keyboard / touch axes
    let rawRight = (kd.has('KeyD') ? 1 : 0) - (kd.has('KeyA') ? 1 : 0);
    let rawUp = (kd.has('KeyW') ? 1 : 0) - (kd.has('KeyS') ? 1 : 0);

    if (controlMode !== '2P_LOCAL') {
      rawRight += (kd.has('ArrowRight') ? 1 : 0) - (kd.has('ArrowLeft') ? 1 : 0);
      rawUp += (kd.has('ArrowUp') ? 1 : 0) - (kd.has('ArrowDown') ? 1 : 0);
    }

    // Add Gamepad 0 support if connected
    const pads =
      typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const gp0 = pads[0];
    let gpPass = false,
      gpSet = false,
      gpSpike = false,
      gpJump = false,
      gpBlock = false,
      gpDive = false,
      gpSprint = false,
      gpSwitch = false;
    if (gp0) {
      if (Math.abs(gp0.axes[0]) > 0.16) rawRight += gp0.axes[0];
      if (Math.abs(gp0.axes[1]) > 0.16) rawUp -= gp0.axes[1];
      gpPass = gp0.buttons[0]?.pressed ?? false;
      gpSet = gp0.buttons[1]?.pressed ?? false;
      gpSpike = gp0.buttons[2]?.pressed ?? false;
      gpJump = gp0.buttons[3]?.pressed ?? false;
      gpSwitch = gp0.buttons[4]?.pressed ?? false;
      gpSprint = gp0.buttons[5]?.pressed ?? false;
      gpDive = gp0.buttons[6]?.pressed ?? false;
      gpBlock = gp0.buttons[7]?.pressed ?? false;
    }

    // Add continuous analog touch joystick + swipe aim bias if active
    rawRight += touchInputRef.current.moveX + touchInputRef.current.swipeBiasZ;
    rawUp += touchInputRef.current.moveZ;

    // Map screen-space rawRight / rawUp to world Court (X, Z)
    let moveX = 0;
    let moveZ = 0;
    if (preset === CameraPreset.ENDLINE_FOLLOW || preset === CameraPreset.PLAYER_LOCK) {
      moveX = rawUp;
      moveZ = rawRight;
    } else {
      moveX = rawRight;
      moveZ = -rawUp;
    }

    const touchAct = touchInputRef.current.action;
    const p1: PlayerInputState = {
      moveX: Math.max(-1, Math.min(1, moveX)),
      moveZ: Math.max(-1, Math.min(1, moveZ)),
      passPressed:
        os.has(kb?.pass || 'KeyJ') ||
        os.has('KeyJ') ||
        os.has('KeyZ') ||
        gpPass ||
        touchAct === 'pass',
      setPressed:
        os.has(kb?.set || 'KeyK') ||
        os.has('KeyK') ||
        os.has('KeyX') ||
        gpSet ||
        touchAct === 'set',
      spikePressed:
        os.has(kb?.spike || 'KeyL') ||
        os.has('KeyL') ||
        os.has('KeyC') ||
        gpSpike ||
        touchAct === 'spike',
      jumpPressed:
        os.has(kb?.jump || 'Space') || os.has('Space') || gpJump || touchAct === 'jump',
      blockPressed:
        os.has(kb?.block || 'KeyB') || os.has('KeyB') || gpBlock || touchAct === 'block',
      divePressed:
        os.has(kb?.dive || 'KeyV') || os.has('KeyV') || gpDive || touchAct === 'dive',
      sprintPressed:
        kd.has(kb?.sprint || 'ShiftLeft') ||
        kd.has('ShiftLeft') ||
        kd.has('ShiftRight') ||
        gpSprint,
      switchPressed:
        os.has(kb?.switchPlayer || 'KeyQ') ||
        os.has('Tab') ||
        os.has('KeyQ') ||
        gpSwitch ||
        touchAct === 'switch',
    };

    // P2 Local Multiplayer (Arrows + I/O/P/Enter)
    const p2Right = (kd.has('ArrowRight') ? 1 : 0) - (kd.has('ArrowLeft') ? 1 : 0);
    const p2Up = (kd.has('ArrowUp') ? 1 : 0) - (kd.has('ArrowDown') ? 1 : 0);
    const p2: PlayerInputState = {
      moveX: p2Right,
      moveZ: -p2Up,
      passPressed: os.has('KeyI') || os.has('Numpad1'),
      setPressed: os.has('KeyO') || os.has('Numpad2'),
      spikePressed: os.has('KeyP') || os.has('Numpad3'),
      jumpPressed: os.has('Enter') || os.has('Numpad0'),
      sprintPressed: kd.has('ControlRight'),
      switchPressed: os.has('KeyU'),
    };

    oneShotKeysRef.current.clear();
    touchInputRef.current.action = null;
    touchInputRef.current.swipeBiasZ = 0;

    return [p1, p2];
  };

  // Initialize Three.js WebGL scene & deterministic simulation once on mount
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const effectiveCourtFormat = rules.courtFormat ?? 'INDOOR_6V6';
    const sim = new VolleySim(homeTeam, awayTeam, rules, controlMode, difficulty, {
      careerPlayerId,
      drillId,
      dailyChallenge,
      teamChemistry,
      assistLevel: settingsRef.current.assistLevel,
    });
    simRef.current = sim;
    setSnapshot(sim.getSnapshot());
    matchCompleteFiredRef.current = false;

    const arenaSpec = ARENAS.find((a) => a.id === arenaId) ?? ARENAS[0];
    const isBeachScene = arenaSpec.id === ArenaId.BEACH_PRO;
    soundEngine.startCrowdAmbience(arenaSpec.spectatorDensity);

    const isSoftwareGl = detectSoftwareWebGL();
    const isLowPreset = settingsRef.current.graphicsPreset === 'low';

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isLowPreset,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isBeachScene ? 1.12 : 1.08;
    renderer.setPixelRatio(
      isSoftwareGl || isLowPreset ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl && !isLowPreset;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const skyHex = isBeachScene ? '#38BDF8' : arenaSpec.wallHex;
    const fogHex = isBeachScene ? '#7DD3FC' : arenaSpec.wallHex;
    scene.background = new THREE.Color(skyHex);
    scene.fog = new THREE.FogExp2(fogHex, isBeachScene ? 0.0075 : 0.016);

    // Studio PBR Environment Reflection via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Balanced 3-Point Arena / Coastal Sun Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      isBeachScene ? 0xbae6fd : 0x93c5fd,
      isBeachScene ? 0xd6b07a : 0x1e293b,
      isBeachScene ? 0.88 : 0.72
    );
    hemiLight.position.set(0, 22, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      isBeachScene ? 0xfff7e6 : 0xfff4e0,
      isBeachScene ? 1.85 : 1.55
    );
    keyLight.position.set(isBeachScene ? 12 : 8, 21, 10);
    keyLight.castShadow = !isSoftwareGl && !isLowPreset;
    keyLight.shadow.mapSize.set(isLowPreset ? 512 : 1024, isLowPreset ? 512 : 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 46;
    const d = 15;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, isBeachScene ? 0.52 : 0.65);
    rimLight.position.set(-10, 14, -12);
    scene.add(rimLight);

    envControlsRef.current = {
      scene,
      keyLight,
      hemiLight,
      isBeach: isBeachScene,
      defaultBg: new THREE.Color(skyHex),
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const resolvedHomeKit = homeKitOverride ?? homeTeam.homeKit;
    const resolvedAwayKit = awayKitOverride ?? awayTeam.awayKit;

    // Build 3D Arena, Multi-Section Bowl & GPU-Instanced Crowd System
    const {
      group: arenaGroup,
      disposables: arenaDisposables,
      crowdController,
      beachEnvController,
    } = buildArenaGroup(
      arenaSpec,
      rules.netHeightMeters,
      settingsRef.current.highContrastLines,
      settingsRef.current.graphicsPreset,
      maxAniso,
      effectiveCourtFormat,
      {
        homePrimaryHex: resolvedHomeKit.primary,
        homeSecondaryHex: resolvedHomeKit.secondary,
        awayPrimaryHex: resolvedAwayKit.primary,
        awaySecondaryHex: resolvedAwayKit.secondary,
        homeShortCode: homeTeam.shortCode,
        awayShortCode: awayTeam.shortCode,
        isSoftwareGl,
      }
    );
    scene.add(arenaGroup);

    // Build 18-Panel Volleyball + Ground Shadow + Landing Target Ring + Serve Aim Ring
    const ballTex = createVolleyballTexture(maxAniso);
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 24, 20);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: ballTex,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.25,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    scene.add(ballMesh);

    const ballShadowGeo = new THREE.CircleGeometry(0.22, 20);
    ballShadowGeo.rotateX(-Math.PI / 2);
    const ballShadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const ballShadow = new THREE.Mesh(ballShadowGeo, ballShadowMat);
    ballShadow.position.y = 0.018;
    scene.add(ballShadow);

    // Landing prediction / Serve Aim indicator ring on court
    const targetRingGeo = new THREE.RingGeometry(0.28, 0.38, 32);
    targetRingGeo.rotateX(-Math.PI / 2);
    const targetRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const targetRing = new THREE.Mesh(targetRingGeo, targetRingMat);
    targetRing.position.y = 0.024;
    scene.add(targetRing);

    // Drill target zone ring (for Training Academy drills)
    const drillRingGeo = new THREE.RingGeometry(1.45, 1.65, 40);
    drillRingGeo.rotateX(-Math.PI / 2);
    const drillRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const drillRing = new THREE.Mesh(drillRingGeo, drillRingMat);
    drillRing.position.y = 0.025;
    drillRing.visible = false;
    scene.add(drillRing);

    // Floor IN/OUT call mark
    const markGeo = new THREE.CircleGeometry(0.26, 24);
    markGeo.rotateX(-Math.PI / 2);
    const markMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const markMesh = new THREE.Mesh(markGeo, markMat);
    markMesh.position.y = 0.026;
    markMesh.visible = false;
    scene.add(markMesh);

    // 3D Physics Debug Overlay Objects (Trajectory Curve + Velocity Vector Arrow + Last Contact Sphere)
    const trajPositions = new Float32Array(MAX_TRAJ_POINTS * 3);
    const trajGeo = new THREE.BufferGeometry();
    trajGeo.setAttribute('position', new THREE.BufferAttribute(trajPositions, 3));
    trajGeo.setDrawRange(0, 0);
    const trajMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
    });
    const trajLine = new THREE.Line(trajGeo, trajMat);
    trajLine.frustumCulled = false;
    trajLine.visible = false;
    scene.add(trajLine);

    const velArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      1.2,
      0xf59e0b,
      0.24,
      0.14
    );
    velArrow.visible = false;
    scene.add(velArrow);

    const contactMarkerGeo = new THREE.SphereGeometry(0.11, 16, 12);
    const contactMarkerMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.88,
    });
    const contactMarker = new THREE.Mesh(contactMarkerGeo, contactMarkerMat);
    contactMarker.visible = false;
    scene.add(contactMarker);

    // Build Real 53-Bone GLTF Athletes Map (Keyed by athlete spec.id; clones from cached GLB)
    const athleteRigs = new Map<string, CourtGLTFPlayerActor>();
    const homeKit = homeKitOverride ?? homeTeam.homeKit;
    const awayKit = awayKitOverride ?? awayTeam.awayKit;

    const ensureRig = (specId: string, teamIdx: 0 | 1, isLibero = false) => {
      let rig = athleteRigs.get(specId);
      if (!rig) {
        const allSpecs = [...homeTeam.roster, ...awayTeam.roster];
        const foundSpec =
          sim.players.find((pl) => pl.spec.id === specId)?.spec ??
          allSpecs.find((s) => s.id === specId);
        if (!foundSpec) return null;
        rig = createCourtGLTFPlayerActor({
          spec: foundSpec,
          baseKit: teamIdx === 0 ? homeKit : awayKit,
          clubCode: teamIdx === 0 ? homeTeam.shortCode : awayTeam.shortCode,
          teamIndex: teamIdx,
          initialIsLibero: isLibero,
          maxAnisotropy: maxAniso,
          isSoftwareGl,
        });
        athleteRigs.set(specId, rig);
        scene.add(rig.root);
      } else {
        rig.syncKitAndLibero(isLibero);
      }
      return rig;
    };

    sim.players.forEach((pl) => ensureRig(pl.spec.id, pl.teamIndex, pl.isLiberoOnCourt));

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / container.clientHeight,
      0.2,
      140
    );
    camera.position.set(0, 9.2, 16.8);
    camera.lookAt(0, 1.5, 0);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Canvas tap / click raycaster to directly switch to any athlete on court
    let tapStartPos: { x: number; y: number } | null = null;
    const raycaster = new THREE.Raycaster();
    const mouseVec = new THREE.Vector2();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();

    const onCanvasPointerDown = (e: PointerEvent) => {
      tapStartPos = { x: e.clientX, y: e.clientY };
    };

    const onCanvasPointerUp = (e: PointerEvent) => {
      if (!tapStartPos) return;
      const dist = Math.hypot(e.clientX - tapStartPos.x, e.clientY - tapStartPos.y);
      tapStartPos = null;
      if (dist > 14) return;

      const rect = renderer.domElement.getBoundingClientRect();
      mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseVec, camera);

      if (raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
        const team0Players = sim.players.filter((p) => p.teamIndex === 0);
        let closest = null;
        let closestDistSq = 3.2 * 3.2;
        for (const p of team0Players) {
          const dx = p.x - hitPoint.x;
          const dz = p.z - hitPoint.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < closestDistSq) {
            closestDistSq = dSq;
            closest = p;
          }
        }
        if (closest) {
          sim.switchToPlayerId(0, closest.spec.id);
          triggerHapticPulse(settingsRef.current.hapticsEnabled, 14);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    renderer.domElement.addEventListener('pointerup', onCanvasPointerUp);

    const clock = new THREE.Clock();
    let frameId = 0;
    let uiSyncTimer = 0;
    let lastSpokenCommentary = '';
    let replayAccumulator = 0;
    let prevPhase: RallyPhase = sim.phase;
    let prevTotalPoints = 0;
    let prevHighlightCount = 0;
    let prevActivityCount = sim.getSnapshot().courtActivity?.length ?? 0;
    let rallyContactCounter = 0;
    let prevLastTouchPlayerId: string | null = null;
    const onCourtIdSet = new Set<string>();

    // Software WebGL GPU-fence pacing per Three.js skill directive
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const rState = replayStateRef.current;

      // 1. Advance either Replay playback, Online Snapshot, or Local Deterministic Sim
      if (rState.active && sim.replayBuffer.length > 0) {
        if (rState.playing) {
          replayAccumulator += dt * 60 * rState.speed;
          if (replayAccumulator >= 1) {
            const stepFrames = Math.floor(replayAccumulator);
            replayAccumulator -= stepFrames;
            const nextIdx = (rState.index + stepFrames) % sim.replayBuffer.length;
            rState.index = nextIdx;
            setReplayIndex(nextIdx);
          }
        }
        const frame: ReplayFrame =
          sim.replayBuffer[Math.min(rState.index, sim.replayBuffer.length - 1)];
        ballMesh.position.set(frame.ball.x, frame.ball.y, frame.ball.z);
        ballMesh.rotation.z -= frame.ball.spinZ * dt * rState.speed;
        ballShadow.position.set(frame.ball.x, 0.018, frame.ball.z);

        athleteRigs.forEach((rig) => (rig.root.visible = false));
        frame.players.forEach((fp) => {
          const rig = ensureRig(fp.id, fp.teamIndex);
          if (rig) {
            rig.root.visible = true;
            rig.root.position.set(fp.x, fp.y, fp.z);
            rig.root.rotation.y = fp.facingYaw;
            rig.activeRing.visible = false;
            rig.mineRing.visible = false;
            rig.updateAnimation(
              {
                pose: fp.pose,
                vx: fp.vx ?? 0,
                vz: fp.vz ?? 0,
                y: fp.y,
                facingYaw: fp.facingYaw,
                ballWorldPos: {
                  x: frame.ball.x,
                  y: frame.ball.y,
                  z: frame.ball.z,
                },
                athleteWorldPos: { x: fp.x, y: fp.y, z: fp.z },
                expression: fp.expression,
              },
              dt * rState.speed,
              camera.position,
              sim.rules.netHeightMeters
            );
          }
        });
        targetRing.visible = false;
        trajLine.visible = false;
        velArrow.visible = false;
        contactMarker.visible = false;
        crowdController.update(elapsed, dt * rState.speed, {
          ballX: frame.ball.x,
          ballY: frame.ball.y,
          ballZ: frame.ball.z,
          rallyContacts: 4,
        });
        uiSyncTimer += dt;
        if (uiSyncTimer >= 0.12) {
          uiSyncTimer = 0;
          crowdController.updateJumbotron({
            homeCode: homeTeam.shortCode,
            awayCode: awayTeam.shortCode,
            homePrimaryHex: homeKit.primary,
            awayPrimaryHex: awayKit.primary,
            scores: sim.scores,
            setsWon: sim.setsWon,
            setNumber: sim.currentSet,
            lastSpikeKmh: sim.ball.lastSpeedKmh,
            bannerHeadline: `INSTANT REPLAY · ${rState.speed.toFixed(2)}x`,
            isReplay: true,
          });
        }
      } else {
        // Active Live Gameplay
        const [inp0, inp1] = samplePlayerInputs();

        if (controlMode === 'ONLINE_CLIENT') {
          if (onOnlineSendInput) {
            onOnlineSendInput(inp0);
          }
        } else if (!pausedRef.current) {
          sim.step(dt, inp0, inp1);
          const sounds = sim.consumeSounds();
          sounds.forEach((s) => {
            soundEngine.playTrigger(s);
            if (s.type === 'spike' || s.type === 'block' || s.type === 'pass') {
              triggerHapticPulse(
                settingsRef.current.hapticsEnabled,
                s.type === 'spike' ? 22 : 12
              );
            }
          });

          if (sim.commentaryLine !== lastSpokenCommentary) {
            lastSpokenCommentary = sim.commentaryLine;
            soundEngine.speakCommentary(sim.commentaryLine);
          }
        }

        const activeSource: MatchSnapshot =
          controlMode === 'ONLINE_CLIENT' && onlineSnapshotRef.current
            ? onlineSnapshotRef.current
            : sim.getSnapshot();

        // Update 3D Ball
        ballMesh.position.set(activeSource.ball.x, activeSource.ball.y, activeSource.ball.z);
        ballMesh.rotation.z -= activeSource.ball.spinZ * dt;
        ballMesh.rotation.x += activeSource.ball.spinX * dt;
        ballShadow.position.set(activeSource.ball.x, 0.018, activeSource.ball.z);
        const shadowScale = Math.max(0.35, 1.15 - activeSource.ball.y * 0.14);
        ballShadow.scale.set(shadowScale, shadowScale, 1);

        // Update 3D Physics Debug Visuals (Aerodynamic Trajectory + Velocity Vector + Contact Point)
        if (physicsDebugRef.current) {
          const pts = sampleBallTrajectoryPoints(
            activeSource.ball,
            sim.rules.netHeightMeters,
            {
              courtFormat: sim.courtFormat,
              config: sim.rules.physicsConfig,
            },
            MAX_TRAJ_POINTS - 1
          );
          const posAttr = trajGeo.getAttribute('position') as THREE.BufferAttribute;
          const count = Math.min(MAX_TRAJ_POINTS, pts.length);
          for (let i = 0; i < count; i++) {
            posAttr.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
          }
          posAttr.needsUpdate = true;
          trajGeo.setDrawRange(0, count);
          trajLine.visible = count >= 2;

          const speedMs = Math.hypot(
            activeSource.ball.vx,
            activeSource.ball.vy,
            activeSource.ball.vz
          );
          if (speedMs > 0.25) {
            _velDir
              .set(activeSource.ball.vx, activeSource.ball.vy, activeSource.ball.vz)
              .divideScalar(speedMs);
            velArrow.position.set(activeSource.ball.x, activeSource.ball.y, activeSource.ball.z);
            velArrow.setDirection(_velDir);
            velArrow.setLength(Math.min(3.4, Math.max(0.45, speedMs * 0.14)), 0.24, 0.14);
            velArrow.visible = true;
          } else {
            velArrow.visible = false;
          }

          if (activeSource.lastContactEvent) {
            contactMarker.position.set(
              activeSource.lastContactEvent.x,
              activeSource.lastContactEvent.y,
              activeSource.lastContactEvent.z
            );
            contactMarker.visible = true;
          } else {
            contactMarker.visible = false;
          }
        } else {
          trajLine.visible = false;
          velArrow.visible = false;
          contactMarker.visible = false;
        }

        // Update Serve Aim / Landing Indicator Ring
        if (activeSource.phase === RallyPhase.PRE_SERVE) {
          targetRing.visible = true;
          targetRing.position.set(activeSource.serveAim.x, 0.024, activeSource.serveAim.z);
          targetRingMat.color.setHex(0xf59e0b);
        } else if (
          settingsRef.current.showLandingIndicator &&
          activeSource.predictedLanding &&
          activeSource.phase === RallyPhase.IN_PLAY
        ) {
          targetRing.visible = true;
          targetRing.position.set(
            activeSource.predictedLanding.x,
            0.024,
            activeSource.predictedLanding.z
          );
          targetRingMat.color.setHex(0x38bdf8);
        } else {
          targetRing.visible = false;
        }

        // Update Training Drill or Daily Challenge Target Zone Ring
        const activeTargetZone =
          activeSource.dailyChallenge?.targetZone ?? activeSource.drillFeedback?.targetZone;
        if (activeTargetZone) {
          drillRing.visible = true;
          drillRing.position.set(activeTargetZone.x, 0.025, activeTargetZone.z);
        } else {
          drillRing.visible = false;
        }

        // Update Floor IN/OUT Mark
        if (activeSource.landingMark && activeSource.landingMark.age < 2.2) {
          markMesh.visible = true;
          markMesh.position.set(activeSource.landingMark.x, 0.026, activeSource.landingMark.z);
          markMat.color.setHex(activeSource.landingMark.isIn ? 0x22c55e : 0xef4444);
        } else {
          markMesh.visible = false;
        }

        // Sync Real 53-Bone GLTF Athletes & Dispose Off-Court Substituted Players
        onCourtIdSet.clear();
        activeSource.players.forEach((pl) => onCourtIdSet.add(pl.spec.id));
        athleteRigs.forEach((rig, rigId) => {
          if (!onCourtIdSet.has(rigId)) {
            scene.remove(rig.root);
            rig.dispose();
            athleteRigs.delete(rigId);
          }
        });

        // Dispatch discrete match-engine action events to player animation controllers
        const activityLog = activeSource.courtActivity ?? [];
        if (activityLog.length > prevActivityCount) {
          for (let aIdx = prevActivityCount; aIdx < activityLog.length; aIdx++) {
            const ev = activityLog[aIdx];
            const actorRig = athleteRigs.get(ev.playerId);
            if (actorRig) {
              const detail = ev.detailLabel.toLowerCase();
              let mappedEvent = ev.action.toLowerCase();
              if (detail.includes('serve') || detail.includes('ace')) mappedEvent = 'serve';
              else if (detail.includes('set')) mappedEvent = 'set';
              else if (detail.includes('block')) mappedEvent = 'block';
              else if (detail.includes('dive')) mappedEvent = 'dive';
              else if (detail.includes('receive') || detail.includes('pass')) mappedEvent = 'receive';
              else if (ev.action === 'SPIKE') mappedEvent = 'spike';
              else if (ev.action === 'DIG') mappedEvent = 'dig';
              actorRig.triggerMatchEvent(mappedEvent, true);
            }
          }
          prevActivityCount = activityLog.length;
        } else if (activityLog.length < prevActivityCount) {
          prevActivityCount = activityLog.length;
        }

        activeSource.players.forEach((pl) => {
          const rig = ensureRig(pl.spec.id, pl.teamIndex, pl.isLiberoOnCourt);
          if (!rig) return;
          rig.root.visible = true;
          rig.root.position.set(pl.x, pl.y, pl.z);
          rig.root.rotation.y = pl.facingYaw;
          rig.activeRing.visible =
            pl.spec.id === activeSource.controlledPlayerIds[0] ||
            pl.spec.id === activeSource.controlledPlayerIds[1];
          rig.mineRing.visible = pl.callMineTimer > 0 && !rig.activeRing.visible;

          rig.updateAnimation(
            {
              pose: pl.pose,
              poseTimer: pl.poseTimer,
              vx: pl.vx,
              vy: pl.vy,
              vz: pl.vz,
              y: pl.y,
              facingYaw: pl.facingYaw,
              rallyPhase: activeSource.phase,
              callMineTimer: pl.callMineTimer,
              ballWorldPos: {
                x: activeSource.ball.x,
                y: activeSource.ball.y,
                z: activeSource.ball.z,
              },
              athleteWorldPos: { x: pl.x, y: pl.y, z: pl.z },
              expression: pl.expression,
            },
            dt,
            camera.position,
            sim.rules.netHeightMeters
          );

          if (beachEnvController && isBeachScene) {
            if (pl.pose === PoseState.DIVE && pl.poseTimer > 0.28) {
              beachEnvController.addFootprint(pl.x, pl.z, pl.facingYaw, true);
              beachEnvController.emitSandBurst(pl.x, pl.z, 1.4, 18);
            } else if (pl.y <= 0.02 && Math.hypot(pl.vx, pl.vz) > 2.8) {
              beachEnvController.addFootprint(pl.x, pl.z, pl.facingYaw, false);
              beachEnvController.emitSandBurst(pl.x, pl.z, 0.55, 5);
            }
          }
        });

        if (beachEnvController && isBeachScene) {
          beachEnvController.update(elapsed, dt, globalWindSystem);
          if (activeSource.ball.y <= 0.22 && Math.abs(activeSource.ball.vy) > 1.2) {
            beachEnvController.emitSandBurst(activeSource.ball.x, activeSource.ball.z, 0.85, 14);
          }
        }

        // Live Stadium Crowd Reactions & Dynamic Crowd Soundscape
        if (activeSource.phase === RallyPhase.IN_PLAY) {
          if (activeSource.ball.lastTouchPlayerId !== prevLastTouchPlayerId) {
            prevLastTouchPlayerId = activeSource.ball.lastTouchPlayerId;
            if (prevLastTouchPlayerId) {
              rallyContactCounter++;
              if (rallyContactCounter === 7) {
                crowdController.triggerReaction('HOME_CHANT', 0, 2.2);
                soundEngine.playCrowdReaction('home_chant', 0.85);
              }
            }
          }
        } else if (activeSource.phase === RallyPhase.PRE_SERVE) {
          rallyContactCounter = 0;
          prevLastTouchPlayerId = null;
        }

        const totalPointsNow = activeSource.scores[0] + activeSource.scores[1];
        if (
          activeSource.phase === RallyPhase.POINT_SCORED &&
          (prevPhase !== RallyPhase.POINT_SCORED || totalPointsNow !== prevTotalPoints)
        ) {
          const homeScored = activeSource.servingTeam === 0;
          const scoringTeamIdx: 0 | 1 = homeScored ? 0 : 1;
          athleteRigs.forEach((actorRig) => {
            actorRig.triggerMatchEvent(
              actorRig.teamIndex === scoringTeamIdx ? 'point_won' : 'point_lost'
            );
          });
          const latestHl =
            activeSource.highlights && activeSource.highlights.length > prevHighlightCount
              ? activeSource.highlights[activeSource.highlights.length - 1]
              : null;
          prevHighlightCount = activeSource.highlights?.length ?? 0;

          if (latestHl?.category === 'BLOCK') {
            crowdController.triggerReaction('BLOCK_ROAR', homeScored ? 0 : 1, 3.0);
            soundEngine.playCrowdReaction(homeScored ? 'block_cheer' : 'disappointment_groan', 0.95);
          } else if (latestHl?.category === 'ACE') {
            crowdController.triggerReaction('SPIKE_EXCITEMENT', homeScored ? 0 : 1, 3.2);
            soundEngine.playCrowdReaction(homeScored ? 'ace_eruption' : 'disappointment_groan', 1.0);
          } else if (homeScored) {
            crowdController.triggerReaction('SPIKE_EXCITEMENT', 0, 2.8);
            soundEngine.playCrowdReaction('spike_roar', 0.9);
          } else {
            crowdController.triggerReaction('DISAPPOINTMENT', 1, 2.5);
            soundEngine.playCrowdReaction('disappointment_groan', 0.82);
          }
        } else if (
          activeSource.phase === RallyPhase.TIMEOUT &&
          prevPhase !== RallyPhase.TIMEOUT
        ) {
          crowdController.triggerReaction('TIMEOUT_ENTERTAINMENT', null, 6.0);
          soundEngine.playCrowdReaction('home_chant', 0.9);
        } else if (
          activeSource.phase === RallyPhase.MATCH_OVER &&
          prevPhase !== RallyPhase.MATCH_OVER
        ) {
          const winnerIdx: 0 | 1 = activeSource.setsWon[0] >= activeSource.setsWon[1] ? 0 : 1;
          crowdController.triggerReaction('MATCH_VICTORY', winnerIdx, 12.0);
          soundEngine.playCrowdReaction('match_victory', 1.0);
        }

        prevPhase = activeSource.phase;
        prevTotalPoints = totalPointsNow;

        soundEngine.setCrowdTension(
          rallyContactCounter,
          Boolean(activeSource.isSetPoint || activeSource.isMatchPoint)
        );
        crowdController.update(elapsed, dt, {
          ballX: activeSource.ball.x,
          ballY: activeSource.ball.y,
          ballZ: activeSource.ball.z,
          rallyContacts: rallyContactCounter,
          isSetOrMatchPoint: Boolean(activeSource.isSetPoint || activeSource.isMatchPoint),
          isTimeout: activeSource.phase === RallyPhase.TIMEOUT,
          isMatchOver: activeSource.phase === RallyPhase.MATCH_OVER,
          winningTeamIndex:
            activeSource.phase === RallyPhase.MATCH_OVER
              ? activeSource.setsWon[0] >= activeSource.setsWon[1]
                ? 0
                : 1
              : null,
        });

        // Throttle React HUD + 3D Giant Stadium Jumbotron state sync to ~15Hz
        uiSyncTimer += dt;
        if (uiSyncTimer >= 0.065) {
          uiSyncTimer = 0;
          setSnapshot(activeSource);

          let jumboHeadline = '';
          if (activeSource.phase === RallyPhase.MATCH_OVER) {
            const winName =
              activeSource.setsWon[0] >= activeSource.setsWon[1]
                ? homeTeam.shortCode
                : awayTeam.shortCode;
            jumboHeadline = `${winName} MATCH VICTORY!`;
          } else if (activeSource.phase === RallyPhase.TIMEOUT) {
            jumboHeadline = 'TIMEOUT · ARENA SHOW';
          } else if (activeSource.isMatchPoint) {
            jumboHeadline = 'MATCH POINT';
          } else if (activeSource.isSetPoint) {
            jumboHeadline = 'SET POINT';
          } else if (activeSource.banner) {
            jumboHeadline = activeSource.banner.title;
          }

          crowdController.updateJumbotron({
            homeCode: homeTeam.shortCode,
            awayCode: awayTeam.shortCode,
            homePrimaryHex: homeKit.primary,
            awayPrimaryHex: awayKit.primary,
            scores: activeSource.scores,
            setsWon: activeSource.setsWon,
            setNumber: activeSource.currentSet,
            lastSpikeKmh: activeSource.ball.lastSpeedKmh,
            bannerHeadline: jumboHeadline,
            isReplay: false,
          });

          if (
            activeSource.phase === RallyPhase.MATCH_OVER &&
            !matchCompleteFiredRef.current &&
            onMatchComplete
          ) {
            matchCompleteFiredRef.current = true;
            onMatchComplete(activeSource, [...sim.replayBuffer]);
          }
        }
      }

      // 2. Smooth Exponentially Damped Camera Choreography (8 Presets incl. Stadium & Crowd)
      const preset = rState.active ? CameraPreset.REPLAY_ORBIT : cameraPresetRef.current;
      const sens = settingsRef.current.cameraSensitivity;
      const bx = ballMesh.position.x;
      const bz = ballMesh.position.z;

      switch (preset) {
        case CameraPreset.ENDLINE_FOLLOW: {
          _desiredCamPos.set(-15.6, 6.6, bz * 0.28 * sens);
          _desiredLookAt.set(1.2 + bx * 0.22, 1.8, bz * 0.35);
          break;
        }
        case CameraPreset.TACTICAL: {
          _desiredCamPos.set(0, 21.5, 9.2);
          _desiredLookAt.set(0, 0.5, 0);
          break;
        }
        case CameraPreset.PLAYER_LOCK: {
          const activeP =
            sim.players.find((p) => p.spec.id === sim.controlledPlayerIds[0]) ?? sim.players[0];
          const px = activeP ? activeP.x : -6;
          const pz = activeP ? activeP.z : 0;
          _desiredCamPos.set(px - 5.2, 3.85, pz * 0.85);
          _desiredLookAt.set(bx * 0.5 + 1.5, 2.0, bz * 0.5);
          break;
        }
        case CameraPreset.TRAINING_NET: {
          _desiredCamPos.set(bx * 0.25, 3.6, 11.8);
          _desiredLookAt.set(bx * 0.35, 2.1, 0);
          break;
        }
        case CameraPreset.REPLAY_ORBIT: {
          const angle = rState.yaw + (rState.playing ? elapsed * 0.22 : 0);
          const radius = 14.5;
          _desiredCamPos.set(
            bx * 0.4 + Math.cos(angle) * radius,
            5.8,
            bz * 0.4 + Math.sin(angle) * radius
          );
          _desiredLookAt.set(bx * 0.65, 1.8, bz * 0.65);
          break;
        }
        case CameraPreset.STADIUM_WIDE: {
          // Wide architectural arena camera showcasing multi-tier stands, jumbotron, banners & court
          const slowDrift = Math.sin(elapsed * 0.18) * 2.2;
          _desiredCamPos.set(bx * 0.16 + slowDrift, 12.6, 22.8);
          _desiredLookAt.set(bx * 0.2, 2.6, -2.8);
          break;
        }
        case CameraPreset.CROWD_REACTION: {
          // Dynamic courtside angle framing the supporter wall, VIP row, waving flags & live rally
          const sideFocus = bx >= 0 ? -10.8 : 10.8;
          _desiredCamPos.set(sideFocus, 2.75, 10.4);
          _desiredLookAt.set(-sideFocus * 0.85, 2.65, -7.2);
          break;
        }
        case CameraPreset.BROADCAST:
        default: {
          _desiredCamPos.set(bx * 0.28 * sens, 8.6, 16.4);
          _desiredLookAt.set(bx * 0.35, 1.65, bz * 0.18);
          break;
        }
      }

      const camLambda = 6.5;
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        _desiredCamPos.x,
        camLambda,
        dt
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        _desiredCamPos.y,
        camLambda,
        dt
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        _desiredCamPos.z,
        camLambda,
        dt
      );

      _currentLookAt.x = THREE.MathUtils.damp(
        _currentLookAt.x,
        _desiredLookAt.x,
        camLambda * 1.2,
        dt
      );
      _currentLookAt.y = THREE.MathUtils.damp(
        _currentLookAt.y,
        _desiredLookAt.y,
        camLambda * 1.2,
        dt
      );
      _currentLookAt.z = THREE.MathUtils.damp(
        _currentLookAt.z,
        _desiredLookAt.z,
        camLambda * 1.2,
        dt
      );
      camera.lookAt(_currentLookAt);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener('pointerup', onCanvasPointerUp);
      envControlsRef.current = null;
      soundEngine.stopCrowdAmbience();

      arenaDisposables.forEach((d) => d.dispose());
      ballTex.dispose();
      ballGeo.dispose();
      ballMat.dispose();
      ballShadowGeo.dispose();
      ballShadowMat.dispose();
      targetRingGeo.dispose();
      targetRingMat.dispose();
      drillRingGeo.dispose();
      drillRingMat.dispose();
      markGeo.dispose();
      markMat.dispose();
      trajGeo.dispose();
      trajMat.dispose();
      contactMarkerGeo.dispose();
      contactMarkerMat.dispose();
      athleteRigs.forEach((r) => r.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    homeTeam,
    awayTeam,
    arenaId,
    rules,
    controlMode,
    difficulty,
    careerPlayerId,
    drillId,
    dailyChallenge,
  ]);

  const showTouchPad =
    settings.touchControlsMode === 'always' ||
    (settings.touchControlsMode === 'auto' &&
      typeof window !== 'undefined' &&
      window.innerWidth < 900);

  const activePlayerObj = snapshot?.players.find(
    (p) => p.spec.id === snapshot.controlledPlayerIds[0]
  );

  const touchScale = settings.touchButtonScale ?? 'normal';
  const joyDiameterClass =
    touchScale === 'large'
      ? 'w-40 h-40'
      : touchScale === 'compact'
      ? 'w-28 h-28'
      : 'w-34 h-34';
  const actionBtnSizeClass =
    touchScale === 'large'
      ? 'w-17 h-17 text-xs'
      : touchScale === 'compact'
      ? 'w-13 h-13 text-[10px]'
      : 'w-15 h-15 text-[11px]';

  const handleJoystickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(36, rect.width * 0.38);
    joyDragRef.current = { active: true, centerX: cx, centerY: cy, radius: maxR };
    updateJoystickDelta(e.clientX, e.clientY);
  };

  const updateJoystickDelta = (clientX: number, clientY: number) => {
    const st = joyDragRef.current;
    if (!st.active) return;
    const dx = clientX - st.centerX;
    const dy = clientY - st.centerY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(st.radius, dist);
    const nx = dist > 1e-4 ? (dx / dist) * (clamped / st.radius) : 0;
    const ny = dist > 1e-4 ? (dy / dist) * (clamped / st.radius) : 0;
    touchInputRef.current.moveX = nx;
    touchInputRef.current.moveZ = -ny;
    setJoyKnob({ x: nx * st.radius * 0.72, y: ny * st.radius * 0.72 });
  };

  const resetJoystick = () => {
    joyDragRef.current.active = false;
    touchInputRef.current.moveX = 0;
    touchInputRef.current.moveZ = 0;
    setJoyKnob({ x: 0, y: 0 });
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0B0F17] select-none">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {webglLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0B0F17] text-slate-200">
          <div className="max-w-md p-6 border border-white/10 rounded-lg bg-[#131A26] text-center">
            <h2 className="text-2xl font-display font-bold mb-2">Graphics Context Suspended</h2>
            <p className="text-sm text-slate-400 mb-4">
              Your browser paused WebGL hardware rendering. Restore context or return to the main hub.
            </p>
            <button
              onClick={onExitToMenu}
              className="px-4 py-2 text-sm font-semibold bg-amber-500 text-slate-950 rounded-md"
            >
              Return to Main Hub
            </button>
          </div>
        </div>
      )}

      {/* TOP-LEFT BROADCAST TV SCOREBUG + SET/MATCH POINT TENSION INDICATOR */}
      {snapshot && (
        <div className="absolute top-4 left-4 z-20 flex flex-col items-start gap-1 pointer-events-none">
          <div className="flex items-stretch bg-[#070E1C]/95 border border-sky-400/25 rounded-md overflow-hidden shadow-xl">
            <div className="flex flex-col divide-y divide-white/10 min-w-[168px]">
              <div className="flex items-center justify-between gap-3 px-3 py-1.5">
                <div className="flex items-center gap-2">
                  <TeamCrestSvg
                    shortCode={homeTeam.shortCode}
                    primary={(homeKitOverride ?? homeTeam.homeKit).primary}
                    secondary={(homeKitOverride ?? homeTeam.homeKit).secondary}
                    size={20}
                  />
                  <span className="font-display font-bold text-sm tracking-wide text-white whitespace-nowrap">
                    {homeTeam.name}
                  </span>
                  {snapshot.servingTeam === 0 && (
                    <span className="text-[10px] font-bold text-amber-400 shrink-0">SRV</span>
                  )}
                </div>
                <span className="font-mono-tabular font-bold text-lg text-white">
                  {snapshot.scores[0]}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 px-3 py-1.5">
                <div className="flex items-center gap-2">
                  <TeamCrestSvg
                    shortCode={awayTeam.shortCode}
                    primary={(awayKitOverride ?? awayTeam.awayKit).primary}
                    secondary={(awayKitOverride ?? awayTeam.awayKit).secondary}
                    size={20}
                  />
                  <span className="font-display font-bold text-sm tracking-wide text-slate-200 whitespace-nowrap">
                    {awayTeam.name}
                  </span>
                  {snapshot.servingTeam === 1 && (
                    <span className="text-[10px] font-bold text-amber-400 shrink-0">SRV</span>
                  )}
                </div>
                <span className="font-mono-tabular font-bold text-lg text-white">
                  {snapshot.scores[1]}
                </span>
              </div>
            </div>

            <div className="px-3 py-1.5 bg-[#0D1A33] border-l border-white/10 flex flex-col items-center justify-center font-mono-tabular">
              <span className="text-[11px] font-semibold text-sky-300">SET {snapshot.currentSet}</span>
              <span className="text-xs text-slate-300 mt-0.5">
                {snapshot.setsWon[0]}–{snapshot.setsWon[1]}
              </span>
              {snapshot.courtFormat === 'BEACH_2V2' && (
                <span className="text-[10px] text-amber-300 mt-0.5">2v2</span>
              )}
            </div>
          </div>

          {(snapshot.isMatchPoint || snapshot.isSetPoint) &&
            snapshot.phase !== RallyPhase.MATCH_OVER && (
              <div
                className={`px-2.5 py-0.5 rounded text-[11px] font-display font-bold tracking-wider ${
                  snapshot.isMatchPoint
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-sky-500 text-slate-950'
                }`}
              >
                {snapshot.isMatchPoint ? 'MATCH POINT' : 'SET POINT'}
              </div>
            )}
        </div>
      )}

      {/* TOP-CENTER DAILY CHALLENGE / DRILL PROGRESS & RALLY BANNER */}
      {snapshot && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
          {snapshot.dailyChallenge && (
            <div className="px-4 py-2 bg-[#070E1C]/95 border border-amber-400/40 rounded-md flex items-center gap-4 shadow-lg font-mono-tabular">
              <span className="font-sans text-xs font-semibold text-white whitespace-nowrap">
                {snapshot.dailyChallenge.spec.title}
              </span>
              <span className="text-xs text-amber-400 font-bold whitespace-nowrap">
                {snapshot.dailyChallenge.progress} / {snapshot.dailyChallenge.spec.targetCount}
              </span>
              <span
                className={`text-sm font-bold whitespace-nowrap ${
                  snapshot.dailyChallenge.timeRemainingSec <= 20 ? 'text-rose-400' : 'text-sky-300'
                }`}
              >
                {formatTimerMMSS(snapshot.dailyChallenge.timeRemainingSec)}
              </span>
            </div>
          )}

          {snapshot.drillFeedback && !snapshot.dailyChallenge && (
            <div className="px-4 py-1.5 bg-[#070E1C]/95 border border-sky-400/30 rounded-md text-xs font-mono-tabular text-sky-300 shadow-md whitespace-nowrap">
              {snapshot.drillFeedback.headline} · {snapshot.drillFeedback.completedCount}/
              {snapshot.drillFeedback.targetCount} · Streak {snapshot.drillFeedback.streak}
            </div>
          )}

          {snapshot.banner &&
            (snapshot.phase === RallyPhase.POINT_SCORED ||
              snapshot.phase === RallyPhase.TIMEOUT ||
              snapshot.phase === RallyPhase.MATCH_OVER) && (
              <div className="px-5 py-2 bg-[#070E1C]/95 border border-amber-500/45 rounded-md text-center shadow-lg">
                <div className="font-display font-bold text-xl tracking-wide text-amber-400">
                  {snapshot.banner.title}
                </div>
                <div className="text-xs text-slate-300">{snapshot.banner.subtitle}</div>
              </div>
            )}
        </div>
      )}

      {/* ACTIVE ATHLETE BADGE, TOP PAUSE TRIGGER & OPTIONAL 3D PHYSICS DEBUG (Top-Right) */}
      {snapshot && (
        <div className="flex flex-col items-end gap-1.5 absolute top-4 right-4 z-20 pointer-events-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            {/* Real-time Wind & Atmosphere Indicator */}
            <button
              onClick={() => setShowVenueModal(true)}
              title="Atmosphere, Wind & Weather Settings"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#070E1C]/90 hover:bg-[#0F1F3A] border border-sky-400/35 hover:border-sky-400 rounded-md text-xs font-mono-tabular text-sky-200 shadow-lg transition-colors cursor-pointer"
            >
              <MaterialIcon name="air" className="text-[15px] text-cyan-300" />
              <span>Wind: {globalWindSystem.getEffectiveSpeed(Date.now() / 1000).toFixed(1)} m/s</span>
              <span className="text-slate-400">({globalWindSystem.getDirectionDegrees().toFixed(0)}°)</span>
              <span className="text-[10px] bg-sky-500/20 text-sky-300 px-1 py-0.5 rounded font-sans ml-0.5">
                {selectedWeather}
              </span>
            </button>

            {activePlayerObj && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-[#070E1C]/90 border border-white/15 rounded-md text-xs text-slate-200 shadow-lg">
                <MaterialIcon name="person" className="text-[15px] text-sky-400" />
                <span className="font-mono-tabular text-sky-300 font-semibold">
                  #{activePlayerObj.spec.jerseyNumber}
                </span>
                <span className="font-medium">{activePlayerObj.spec.lastName}</span>
                <span className="text-slate-400">· {activePlayerObj.spec.role}</span>
              </div>
            )}
            <button
              onClick={() => setPaused((p) => !p)}
              title="Pause Match (ESC)"
              className="h-9 px-3 bg-[#070E1C]/92 hover:bg-[#0F1F3A] border border-white/20 rounded-md flex items-center gap-1.5 text-xs font-semibold text-white shadow-lg transition-colors"
            >
              <MaterialIcon name={paused ? 'play_arrow' : 'pause'} className="text-[18px] text-amber-400" />
              <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
            </button>
          </div>

          {physicsDebug && (
            <div className="hidden md:block px-3 py-2 bg-[#070E1C]/95 border border-sky-400/35 rounded-md text-[11px] font-mono-tabular text-slate-200 space-y-0.5 text-right">
              <div className="text-sky-300 font-semibold">
                Ball {snapshot.ball.lastSpeedKmh.toFixed(1)} km/h · Spin{' '}
                {Math.hypot(snapshot.ball.spinX, snapshot.ball.spinZ).toFixed(1)} rad/s
              </div>
              <div className="text-slate-400">
                Pos ({snapshot.ball.x.toFixed(1)}, {snapshot.ball.y.toFixed(2)},{' '}
                {snapshot.ball.z.toFixed(1)})m · 240Hz Sub-Step
              </div>
              {snapshot.lastContactEvent && (
                <div className="text-amber-300">
                  Contact: {snapshot.lastContactEvent.label} ·{' '}
                  {snapshot.lastContactEvent.speedKmh} km/h
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SERVE TOSS POWER TIMING METER */}
      {snapshot?.phase === RallyPhase.SERVE_TOSS && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-20 w-52 bg-[#070E1C]/95 border border-sky-400/30 rounded-md p-2 text-center">
          <div className="relative h-2.5 bg-slate-800 rounded-xs overflow-hidden">
            <div
              className="absolute top-0 bottom-0 bg-amber-500/45"
              style={{ left: '56%', width: '24%' }}
            />
            <div
              className="h-full bg-amber-400 transition-none"
              style={{ width: `${Math.min(100, snapshot.serveAim.tossProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* BROADCAST STARTING LINEUP & PLAYER INTRODUCTION CARD */}
      {showLineupIntro && snapshot && !paused && snapshot.phase !== RallyPhase.MATCH_OVER && (
        <div
          onClick={() => setShowLineupIntro(false)}
          className="absolute top-20 left-1/2 -translate-x-1/2 z-20 w-full max-w-2xl px-4 cursor-pointer"
        >
          <div className="bg-[#070E1C]/95 border border-sky-400/35 rounded-lg p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="text-xs font-semibold text-sky-300">
                Starting Lineups ·{' '}
                {ARENAS.find((a) => a.id === arenaId)?.name ?? 'Championship Arena'}
                {snapshot.courtFormat === 'BEACH_2V2' ? ' · 2v2 Beach Rules' : ' · 6v6 FIVB'}
              </div>
              <span className="text-[11px] text-slate-400">Click to Dismiss</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              {[
                { team: homeTeam, idx: 0 as const, kit: homeKitOverride ?? homeTeam.homeKit },
                { team: awayTeam, idx: 1 as const, kit: awayKitOverride ?? awayTeam.awayKit },
              ].map(({ team, idx, kit }) => (
                <div key={team.id} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TeamCrestSvg
                        shortCode={team.shortCode}
                        primary={kit.primary}
                        secondary={kit.secondary}
                        size={20}
                      />
                      <span className="font-display font-bold text-sm text-white">{team.name}</span>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-amber-300">
                      Chem {snapshot.teamChemistry?.[idx] ?? 78}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 font-mono-tabular text-[11px]">
                    {snapshot.players
                      .filter((p) => p.teamIndex === idx)
                      .map((p) => (
                        <div
                          key={p.spec.id}
                          className="px-2 py-1 bg-[#0C172D] rounded border border-white/5 flex items-center justify-between gap-1"
                        >
                          <span className="font-sans text-slate-200 truncate">
                            #{p.spec.jerseyNumber} {p.spec.lastName}
                          </span>
                          <span className="text-sky-300 shrink-0">{p.spec.role}</span>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CONTINUOUS ANALOG VIRTUAL JOYSTICK & CONTEXTUAL AAA GAMING PAD */}
      {showTouchPad && !replayMode && !paused && snapshot?.phase !== RallyPhase.MATCH_OVER && (
        <div
          className={`absolute inset-x-4 bottom-16 z-20 flex items-end justify-between pointer-events-none ${
            settings.leftHandedTouch ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          {/* Left Analog Movement Joystick */}
          <div
            onPointerDown={handleJoystickDown}
            onPointerMove={(e) => updateJoystickDelta(e.clientX, e.clientY)}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            style={{ touchAction: 'none' }}
            className={`relative ${joyDiameterClass} rounded-full bg-[#070E1C]/80 border-2 border-sky-400/40 flex items-center justify-center pointer-events-auto cursor-grab active:cursor-grabbing shadow-xl`}
          >
            <div className="w-16 h-16 rounded-full border border-sky-400/20 pointer-events-none" />
            <div
              style={{
                transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)`,
              }}
              className="absolute w-12 h-12 rounded-full bg-sky-400/35 border-2 border-sky-300 shadow-md flex items-center justify-center pointer-events-none"
            >
              <MaterialIcon name="open_with" className="text-[16px] text-sky-200" />
            </div>
          </div>

          {/* Right Ergonomic Gaming Action Cluster (Jump, Pass, Set, Spike, Block, Dive, Switch) */}
          {(() => {
            const isPreServe = snapshot?.phase === RallyPhase.PRE_SERVE;
            const isToss = snapshot?.phase === RallyPhase.SERVE_TOSS;
            const ballOnUserCourt = Boolean(snapshot && snapshot.ball.x < 0);
            const contacts = snapshot?.ball.contactsOnCurrentSide ?? 0;
            const highlightPass = !isPreServe && !isToss && ballOnUserCourt && contacts === 0;
            const highlightSet = !isPreServe && !isToss && ballOnUserCourt && contacts === 1;
            const highlightBlock = !isPreServe && !isToss && !ballOnUserCourt;

            return (
              <div
                className={`flex flex-col ${
                  settings.leftHandedTouch ? 'items-start' : 'items-end'
                } gap-2 pointer-events-auto`}
              >
                {/* Top Quick Row: Switch Player + Dive Save */}
                <div className="flex items-center gap-2">
                  {controlMode !== 'CAREER_LOCK' && (
                    <button
                      onClick={() => {
                        triggerHapticPulse(settings.hapticsEnabled, 10);
                        touchInputRef.current.action = 'switch';
                      }}
                      className="h-10 px-3 rounded-full bg-[#070E1C]/85 border border-white/20 flex items-center gap-1.5 text-[11px] font-semibold text-slate-200 active:bg-sky-500 active:text-slate-950 shadow-lg"
                    >
                      <MaterialIcon name="swap_horiz" className="text-[16px] text-sky-300" />
                      <span>Switch</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setShowLineupIntro(false);
                      triggerHapticPulse(settings.hapticsEnabled, 16);
                      touchInputRef.current.action = 'dive';
                    }}
                    className="h-10 px-3 rounded-full bg-[#070E1C]/85 border border-emerald-400/45 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200 active:bg-emerald-400 active:text-slate-950 shadow-lg"
                  >
                    <MaterialIcon name="directions_run" className="text-[16px] text-emerald-300" />
                    <span>Dive</span>
                  </button>
                </div>

                {/* Primary 3x2 Gaming Action Cluster */}
                <div className="grid grid-cols-3 gap-2 items-center">
                  {/* Set / Topspin */}
                  <button
                    onClick={() => {
                      setShowLineupIntro(false);
                      triggerHapticPulse(settings.hapticsEnabled, 14);
                      touchInputRef.current.action = 'set';
                    }}
                    className={`${actionBtnSizeClass} min-w-[52px] min-h-[52px] rounded-full bg-[#070E1C]/88 border-2 ${
                      highlightSet
                        ? 'border-sky-300 ring-2 ring-sky-400/40'
                        : 'border-sky-400/55'
                    } flex flex-col items-center justify-center font-semibold text-white active:bg-sky-500 shadow-lg`}
                  >
                    <MaterialIcon name="pan_tool_alt" className="text-[18px] text-sky-300" />
                    <span className="leading-tight">{isPreServe ? 'Spin' : 'Set'}</span>
                  </button>

                  {/* Block (Dedicated Net Wall Jump) */}
                  <button
                    onClick={() => {
                      setShowLineupIntro(false);
                      triggerHapticPulse(settings.hapticsEnabled, 16);
                      touchInputRef.current.action = 'block';
                    }}
                    className={`${actionBtnSizeClass} min-w-[52px] min-h-[52px] rounded-full bg-[#070E1C]/88 border-2 ${
                      highlightBlock
                        ? 'border-emerald-300 ring-2 ring-emerald-400/40'
                        : 'border-emerald-400/50'
                    } flex flex-col items-center justify-center font-semibold text-white active:bg-emerald-400 active:text-slate-950 shadow-lg`}
                  >
                    <MaterialIcon name="front_hand" className="text-[17px] text-emerald-300" />
                    <span className="leading-tight">Block</span>
                  </button>

                  {/* Spike / Serve Strike (Primary Gold Button with Swipe-to-Aim) */}
                  <button
                    onPointerDown={(e) => {
                      spikeSwipeRef.current = { startX: e.clientX, startY: e.clientY };
                    }}
                    onPointerUp={(e) => {
                      setShowLineupIntro(false);
                      triggerHapticPulse(settings.hapticsEnabled, 22);
                      if (spikeSwipeRef.current) {
                        const dx = e.clientX - spikeSwipeRef.current.startX;
                        if (Math.abs(dx) > 14) {
                          touchInputRef.current.swipeBiasZ = Math.max(-1, Math.min(1, dx / 48));
                        }
                        spikeSwipeRef.current = null;
                      }
                      touchInputRef.current.action = 'spike';
                    }}
                    style={{ touchAction: 'none' }}
                    className={`${actionBtnSizeClass} min-w-[56px] min-h-[56px] rounded-full bg-amber-500 border-2 border-amber-200 flex flex-col items-center justify-center font-bold text-slate-950 active:bg-amber-400 shadow-xl`}
                  >
                    <MaterialIcon
                      name={isPreServe ? 'sports_volleyball' : 'bolt'}
                      className="text-[19px] text-slate-950"
                      filled
                    />
                    <span className="leading-tight">
                      {isPreServe ? 'Toss' : isToss ? 'Hit!' : 'Spike'}
                    </span>
                  </button>

                  {/* Pass / Float Serve */}
                  <button
                    onClick={() => {
                      setShowLineupIntro(false);
                      triggerHapticPulse(settings.hapticsEnabled, 14);
                      touchInputRef.current.action = 'pass';
                    }}
                    className={`${actionBtnSizeClass} min-w-[52px] min-h-[52px] rounded-full bg-[#070E1C]/88 border-2 ${
                      highlightPass
                        ? 'border-sky-300 ring-2 ring-sky-400/40'
                        : 'border-sky-400/55'
                    } flex flex-col items-center justify-center font-semibold text-white active:bg-sky-500 shadow-lg`}
                  >
                    <MaterialIcon name="sports_handball" className="text-[17px] text-sky-300" />
                    <span className="leading-tight">{isPreServe ? 'Float' : 'Pass'}</span>
                  </button>

                  {/* Jump */}
                  <button
                    onClick={() => {
                      setShowLineupIntro(false);
                      triggerHapticPulse(settings.hapticsEnabled, 14);
                      touchInputRef.current.action = 'jump';
                    }}
                    className={`${actionBtnSizeClass} min-w-[52px] min-h-[52px] rounded-full bg-[#070E1C]/88 border-2 border-white/55 flex flex-col items-center justify-center font-semibold text-white active:bg-white active:text-slate-950 shadow-lg col-span-2`}
                  >
                    <MaterialIcon name="arrow_upward" className="text-[18px] text-white" />
                    <span className="leading-tight">Jump</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 6-PLAYER TEAM CONTROL & TACTICAL SWITCHER BAR */}
      {snapshot && !replayMode && snapshot.phase !== RallyPhase.MATCH_OVER && (
        <div className="absolute bottom-16 sm:bottom-14 left-1/2 -translate-x-1/2 z-25 flex items-center gap-1.5 px-3 py-1.5 bg-[#070E1C]/95 border border-sky-400/30 rounded-lg shadow-2xl backdrop-blur-md pointer-events-auto max-w-[95vw] overflow-x-auto">
          <div className="flex items-center gap-1.5 pr-2.5 border-r border-white/15 shrink-0">
            <MaterialIcon name="groups" className="text-[17px] text-sky-400" />
            <span className="text-xs font-bold text-white tracking-wider hidden sm:inline">TEAM</span>
            <button
              onClick={() => {
                const next = !autoSwitchEnabled;
                setAutoSwitchEnabled(next);
                simRef.current?.setAutoSwitch(next);
              }}
              title="Toggle automatic switching to the athlete best positioned for the ball"
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition-all ${
                autoSwitchEnabled
                  ? 'bg-sky-500/25 text-sky-300 border border-sky-400/50 shadow-xs'
                  : 'bg-slate-800 text-slate-400 border border-white/10'
              }`}
            >
              Auto: {autoSwitchEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {snapshot.players
              .filter((p) => p.teamIndex === 0)
              .map((p, idx) => {
                const isControlled = snapshot.controlledPlayerIds[0] === p.spec.id;
                return (
                  <button
                    key={p.spec.id}
                    onClick={() => {
                      simRef.current?.switchToPlayerId(0, p.spec.id);
                      triggerHapticPulse(settingsRef.current.hapticsEnabled, 12);
                    }}
                    title={`Switch Control to #${p.spec.jerseyNumber} ${p.spec.lastName} (${p.spec.role}) [Key ${idx + 1}]`}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-all shrink-0 font-medium ${
                      isControlled
                        ? 'bg-sky-500 text-slate-950 font-bold shadow-lg ring-2 ring-sky-300 ring-offset-1 ring-offset-black scale-102'
                        : 'bg-[#0E1A33] text-slate-200 border border-white/10 hover:border-sky-400/50 hover:bg-[#142344]'
                    }`}
                  >
                    <span
                      className={`font-mono-tabular font-bold ${
                        isControlled ? 'text-slate-950' : 'text-amber-400'
                      }`}
                    >
                      #{p.spec.jerseyNumber}
                    </span>
                    <span className="truncate max-w-[65px] sm:max-w-[85px]">{p.spec.lastName}</span>
                    <span
                      className={`text-[10px] px-1 py-0.2 rounded font-mono font-semibold ${
                        isControlled ? 'bg-black/25 text-white' : 'bg-white/10 text-sky-300'
                      }`}
                    >
                      {p.spec.role}
                    </span>
                    {isControlled && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-950 animate-ping" />
                    )}
                  </button>
                );
              })}
          </div>

          <div className="hidden md:flex items-center gap-1 pl-2 border-l border-white/15 text-[10px] text-slate-400 shrink-0 font-mono">
            <span>Keys 1–6 · Q/Tab</span>
          </div>
        </div>
      )}

      {/* COMPACT ICON-FIRST BOTTOM DOCK */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center w-full max-w-[840px] px-3 pointer-events-none">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto flex items-center gap-1 px-2.5 py-0.5 bg-[#070E1C] border border-b-0 border-white/15 rounded-t-md text-[11px] text-slate-300 hover:text-white transition-colors whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          <span>{dockCollapsed ? 'HUD' : 'Hide'}</span>
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full bg-[#070E1C]/95 border border-white/15 rounded-lg p-2 shadow-xl flex flex-wrap items-center justify-between gap-2">
            {/* Camera Selector */}
            <div className="flex items-center gap-1 bg-[#0D1A33] p-1 rounded-md overflow-x-auto">
              <Camera className="w-3.5 h-3.5 text-sky-400 mx-1.5 shrink-0" />
              {[
                CameraPreset.BROADCAST,
                CameraPreset.ENDLINE_FOLLOW,
                CameraPreset.TACTICAL,
                CameraPreset.PLAYER_LOCK,
                CameraPreset.STADIUM_WIDE,
                CameraPreset.CROWD_REACTION,
              ].map((cam) => (
                <button
                  key={cam}
                  onClick={() => {
                    setReplayMode(false);
                    setCameraPreset(cam);
                  }}
                  className={`px-2 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                    !replayMode && cameraPreset === cam
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cam}
                </button>
              ))}
            </div>

            {/* Replay Scrubber + Slow-Motion Speeds + Highlight Bookmarks when Replay active */}
            {replayMode && simRef.current && (
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px] px-2">
                <button
                  onClick={() => setReplayPlaying((p) => !p)}
                  className="px-2 py-1 text-xs bg-[#0D1A33] border border-white/10 rounded text-white whitespace-nowrap shrink-0"
                >
                  {replayPlaying ? 'Pause' : 'Play'}
                </button>
                <div className="flex items-center gap-0.5 bg-[#0D1A33] p-0.5 rounded border border-white/10 font-mono-tabular">
                  {([0.25, 0.5, 1] as const).map((spd) => (
                    <button
                      key={spd}
                      onClick={() => setReplaySpeed(spd)}
                      className={`px-1.5 py-0.5 text-[11px] rounded whitespace-nowrap ${
                        replaySpeed === spd
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, simRef.current.replayBuffer.length - 1)}
                  value={replayIndex}
                  onChange={(e) => {
                    setReplayPlaying(false);
                    setReplayIndex(Number(e.target.value));
                  }}
                  className="flex-1 min-w-[90px] accent-sky-400"
                />
                <button
                  onClick={() => setOrbitYaw((y) => y + 0.55)}
                  className="px-2 py-1 text-xs bg-[#0D1A33] border border-white/10 rounded text-slate-200 whitespace-nowrap shrink-0"
                >
                  Orbit
                </button>
                {snapshot?.highlights && snapshot.highlights.length > 0 && (
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {snapshot.highlights.slice(-2).map((hl, idx) => (
                      <button
                        key={`${hl.frameIndex}_${idx}`}
                        onClick={() => {
                          setReplayIndex(hl.frameIndex);
                          setReplaySpeed(0.25);
                          setReplayPlaying(true);
                        }}
                        className="px-2 py-0.5 text-[11px] bg-amber-500/20 border border-amber-400/40 rounded text-amber-300 hover:bg-amber-500/30 whitespace-nowrap shrink-0"
                      >
                        {hl.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Match Tactical, 3D Physics Arc & Sidebar Notes Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setPhysicsDebug((p) => !p)}
                title="Toggle 3D Aerodynamic Trajectory & Velocity Vectors (F3)"
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  physicsDebug
                    ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                    : 'bg-[#0D1A33] text-slate-200 border-white/10 hover:border-white/25'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Arc</span>
              </button>

              {controlMode !== 'ONLINE_CLIENT' && (
                <>
                  <button
                    onClick={() => {
                      if (!replayMode && simRef.current && simRef.current.replayBuffer.length > 0) {
                        setReplayIndex(0);
                        setReplayPlaying(true);
                        setReplayMode(true);
                      } else {
                        setReplayMode(false);
                      }
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      replayMode
                        ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                        : 'bg-[#0D1A33] text-slate-200 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>{replayMode ? 'Live' : 'Replay'}</span>
                  </button>

                  {!drillId && !dailyChallenge && snapshot?.courtFormat !== 'BEACH_2V2' && (
                    <>
                      <button
                        onClick={() => simRef.current?.requestTimeout(0)}
                        disabled={(snapshot?.timeoutsRemaining[0] ?? 0) <= 0}
                        className="px-2.5 py-1.5 text-xs font-medium bg-[#0D1A33] text-slate-200 border border-white/10 rounded-md hover:border-white/25 disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        TO ({snapshot?.timeoutsRemaining[0] ?? 2})
                      </button>

                      <button
                        onClick={() => setSubModalOpen(true)}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#0D1A33] text-slate-200 border border-white/10 rounded-md hover:border-white/25 whitespace-nowrap shrink-0"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Subs</span>
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => setPaused((p) => !p)}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#0D1A33] text-slate-200 border border-white/10 rounded-md hover:border-white/25 whitespace-nowrap shrink-0"
                  >
                    {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{paused ? 'Play' : 'Pause'}</span>
                  </button>
                </>
              )}

              {onOpenNotes && (
                <button
                  onClick={() => {
                    setPaused(true);
                    onOpenNotes();
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#0D1A33] text-sky-300 border border-sky-400/25 rounded-md hover:border-sky-400 whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Notes</span>
                </button>
              )}

              <button
                onClick={() => setShowVenueModal(true)}
                title="Weather, Wind and Atmosphere"
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#0D1A33] text-sky-200 border border-white/10 hover:border-sky-400 rounded-md whitespace-nowrap shrink-0"
              >
                <MaterialIcon name="air" className="text-[15px] text-cyan-300" />
                <span>Atmosphere</span>
              </button>

              <button
                onClick={onExitToMenu}
                className="px-3 py-1.5 text-xs font-semibold bg-slate-800 text-slate-100 border border-white/15 rounded-md hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Exit
              </button>
            </div>
          </div>
        )}
      </div>

      {/* VENUE & WEATHER / ATMOSPHERE SIMULATION MODAL */}
      {showVenueModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl bg-[#0F172A] border border-sky-400/35 rounded-xl p-6 shadow-2xl space-y-5 animate-page-enter">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <MaterialIcon name="wb_sunny" className="text-[22px] text-amber-400" />
                <h3 className="text-xl font-display font-bold text-white">Atmosphere & Weather Simulation</h3>
              </div>
              <button
                onClick={() => setShowVenueModal(false)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-white/5"
              >
                Close (ESC)
              </button>
            </div>

            {/* Weather Preset Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                <MaterialIcon name="filter_drama" className="text-[15px]" />
                <span>Weather Conditions</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    ['SUNNY', 'Sunny Clear', 'wb_sunny', 'Gentle coastal breeze (2.2 m/s)'],
                    ['WINDY', 'Ocean Gusts', 'air', 'Challenging crosswinds (8.5 m/s)'],
                    ['OVERCAST', 'Overcast', 'cloud', 'Diffuse lighting (3.8 m/s)'],
                    ['SUNSET', 'Sunset Glow', 'nights_stay', 'Golden hour dusk (3.0 m/s)'],
                  ] as const
                ).map(([key, label, icon, desc]) => (
                  <button
                    key={key}
                    onClick={() => setSelectedWeather(key)}
                    className={`p-2.5 rounded-lg border text-left flex flex-col justify-between transition-all ${
                      selectedWeather === key
                        ? 'bg-sky-500/20 border-sky-400 text-white shadow-md'
                        : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <MaterialIcon
                        name={icon}
                        className={`text-[18px] ${selectedWeather === key ? 'text-sky-300' : 'text-slate-400'}`}
                      />
                      {selectedWeather === key && (
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                      )}
                    </div>
                    <div className="mt-2 font-semibold text-xs text-white">{label}</div>
                    <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Interactive Wind Dynamics Tuning */}
            <div className="space-y-3 bg-[#0B0F17] border border-white/10 rounded-lg p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <MaterialIcon name="air" className="text-[16px] text-cyan-300" />
                  <span>Real-Time Wind Speed & Aerodynamic Drift</span>
                </span>
                <span className="font-mono-tabular text-sky-300">
                  {globalWindSystem.getEffectiveSpeed(Date.now() / 1000).toFixed(1)} m/s ({globalWindSystem.getDirectionDegrees().toFixed(0)}°)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-tabular">
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Base Speed</span>
                    <span>{globalWindSystem.baseSpeed.toFixed(1)} m/s</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={15}
                    step={0.5}
                    value={globalWindSystem.baseSpeed}
                    onChange={(e) => globalWindSystem.setBaseSpeed(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Direction</span>
                    <span>{globalWindSystem.getDirectionDegrees().toFixed(0)}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={5}
                    value={globalWindSystem.getDirectionDegrees()}
                    onChange={(e) => globalWindSystem.setDirection(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              </div>
            </div>

            {/* Graphics & Simulation Quality */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                <MaterialIcon name="tune" className="text-[15px]" />
                <span>Simulation & Visual Pipeline</span>
              </label>
              <div className="grid grid-cols-4 gap-2 text-xs font-semibold">
                {(['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => setGraphicsQuality(q)}
                    className={`py-2 rounded-md border text-center transition-all ${
                      graphicsQuality === q
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-md'
                        : 'bg-[#0B0F17] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowVenueModal(false)}
                className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-md shadow-lg"
              >
                Apply & Return to Court
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBSTITUTION MODAL */}
      {subModalOpen && snapshot && simRef.current && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg bg-[#131A26] border border-white/15 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-display font-bold text-white">
                Lineup & Substitutions ({snapshot.subsRemaining[0]} Remaining)
              </h3>
              <button
                onClick={() => setSubModalOpen(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>

            {snapshot.benchPlayers[0].length === 0 ? (
              <p className="text-sm text-slate-400">No available bench substitutes.</p>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-400">1. Choose Bench Athlete to Enter:</div>
                  <div className="flex flex-wrap gap-2">
                    {snapshot.benchPlayers[0].map((bp, bIdx) => {
                      const activeIdx = Math.min(
                        selectedBenchIdx,
                        snapshot.benchPlayers[0].length - 1
                      );
                      return (
                        <button
                          key={bp.id}
                          onClick={() => setSelectedBenchIdx(bIdx)}
                          className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                            activeIdx === bIdx
                              ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                              : 'bg-[#0B0F17] text-slate-200 border-white/15 hover:border-white/30'
                          }`}
                        >
                          #{bp.jerseyNumber} {bp.firstName} {bp.lastName} · {bp.role}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="text-xs text-slate-400 pt-1">
                  2. Select On-Court Athlete to Replace:
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {snapshot.players
                    .filter((p) => p.teamIndex === 0)
                    .map((p) => (
                      <div
                        key={p.spec.id}
                        className="flex items-center justify-between p-2.5 bg-[#0B0F17] border border-white/10 rounded-md"
                      >
                        <div className="text-sm">
                          <span className="font-mono-tabular text-amber-400 mr-2">
                            Z{p.courtZone}
                          </span>
                          <span className="font-semibold text-white">
                            #{p.spec.jerseyNumber} {p.spec.firstName} {p.spec.lastName}
                          </span>
                          <span className="text-xs text-slate-400 ml-2 font-mono-tabular">
                            · {p.spec.role} · Stamina {Math.round(p.staminaCurrent)}%
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            const safeIdx = Math.min(
                              selectedBenchIdx,
                              snapshot.benchPlayers[0].length - 1
                            );
                            const benchTarget = snapshot.benchPlayers[0][safeIdx];
                            if (benchTarget) {
                              simRef.current?.substitutePlayer(0, p.spec.id, benchTarget.id);
                              setSubModalOpen(false);
                            }
                          }}
                          className="px-3 py-1 text-xs font-semibold bg-amber-500 text-slate-950 rounded whitespace-nowrap"
                        >
                          Swap In
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAUSE, FINAL BOX SCORE, LIVE PHYSICS TUNING & ADAPTIVE AI COACH ANALYSIS OVERLAY */}
      {(paused || snapshot?.phase === RallyPhase.MATCH_OVER) && snapshot && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#131A26] border border-white/15 rounded-lg p-5 sm:p-6 my-auto shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-white flex items-center gap-2">
                  <span>{snapshot.phase === RallyPhase.MATCH_OVER ? 'Final Match Box Score' : 'Match Paused'}</span>
                  {snapshot.phase === RallyPhase.MATCH_OVER && (
                    <span className="text-xs font-mono font-normal px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      OFFICIAL FINAL
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {homeTeam.name} vs {awayTeam.name} · Set {snapshot.currentSet} ·{' '}
                  {snapshot.courtFormat === 'BEACH_2V2' ? '2v2 Beach FIVB' : '6v6 Indoor FIVB'}
                </p>
              </div>
              <div className="font-mono-tabular text-2xl font-bold text-amber-400">
                Sets {snapshot.setsWon[0]} – {snapshot.setsWon[1]}
              </div>
            </div>

            {/* Live Player Box Score Table */}
            <div className="mt-4 max-h-44 overflow-y-auto border border-white/10 rounded-md bg-[#0B0F17]/50">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-white/10 sticky top-0 bg-[#0B0F17] z-10">
                  <tr>
                    <th className="py-2 px-2.5">Athlete (Click to Inspect)</th>
                    <th className="py-2">Team</th>
                    <th className="py-2 text-right">PTS</th>
                    <th className="py-2 text-right text-amber-400">KILLS</th>
                    <th className="py-2 text-right">ACES</th>
                    <th className="py-2 text-right text-sky-400">BLK</th>
                    <th className="py-2 text-right text-emerald-400">DIGS</th>
                    <th className="py-2 text-right pr-2.5">AST</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono-tabular">
                  {snapshot.players.map((pl) => {
                    const isSelected = selectedChartPlayerId === pl.spec.id;
                    return (
                      <tr
                        key={pl.spec.id}
                        onClick={() => setSelectedChartPlayerId(pl.spec.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-sky-500/25 text-white font-medium border-l-2 border-l-sky-400'
                            : 'text-slate-200 hover:bg-white/5'
                        }`}
                        title="Click to inspect athlete in Radar Chart"
                      >
                        <td className="py-1.5 px-2.5 font-sans flex items-center gap-1.5">
                          {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />}
                          #{pl.spec.jerseyNumber} {pl.spec.lastName} ({pl.spec.role})
                        </td>
                        <td className="py-1.5 font-sans text-slate-400">
                          {pl.teamIndex === 0 ? homeTeam.shortCode : awayTeam.shortCode}
                        </td>
                        <td className="py-1.5 text-right font-semibold text-white">
                          {pl.stats.points}
                        </td>
                        <td className="py-1.5 text-right font-semibold text-amber-300">{pl.stats.kills}</td>
                        <td className="py-1.5 text-right">{pl.stats.aces}</td>
                        <td className="py-1.5 text-right font-semibold text-sky-300">{pl.stats.blocks}</td>
                        <td className="py-1.5 text-right font-semibold text-emerald-300">{pl.stats.digs}</td>
                        <td className="py-1.5 text-right pr-2.5">{pl.stats.assists}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Recharts Performance Visualizer: Radar & Bar Charts for Kills, Blocks, Digs */}
            <MatchPerformanceChart
              players={snapshot.players}
              homeTeam={homeTeam}
              awayTeam={awayTeam}
              selectedPlayerId={selectedChartPlayerId}
              onSelectPlayer={setSelectedChartPlayerId}
            />

            {/* Configurable Aerodynamic Ball Physics Tuning (Available in Pause Menu) */}
            {snapshot.phase !== RallyPhase.MATCH_OVER && controlMode !== 'ONLINE_CLIENT' && (
              <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-sky-300">
                    Ball Aerodynamics & Physics Parameters (240Hz Sub-Step)
                  </span>
                  <button
                    onClick={() =>
                      setLivePhysics({
                        gravityScale: 1.0,
                        dragScale: 1.0,
                        magnusScale: 1.0,
                        bounciness: 0.68,
                      })
                    }
                    className="text-[11px] text-slate-400 hover:text-white"
                  >
                    Reset FIVB Standard
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] font-mono-tabular">
                  {(
                    [
                      ['gravityScale', 'Gravity', 0.75, 1.25, 0.05],
                      ['dragScale', 'Air Drag', 0.5, 1.5, 0.05],
                      ['magnusScale', 'Magnus Spin', 0.5, 1.6, 0.05],
                      ['bounciness', 'Restitution', 0.45, 0.85, 0.02],
                    ] as const
                  ).map(([field, label, minV, maxV, stepV]) => (
                    <label
                      key={field}
                      className="p-2 bg-[#0B0F17] border border-white/10 rounded space-y-1"
                    >
                      <div className="flex justify-between text-slate-300">
                        <span className="font-sans">{label}</span>
                        <span>{livePhysics[field].toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={minV}
                        max={maxV}
                        step={stepV}
                        value={livePhysics[field]}
                        onChange={(e) =>
                          setLivePhysics((prev) => ({
                            ...prev,
                            [field]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-400"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Adaptive AI Coach Post-Match / Tactical Report */}
            {snapshot.coachingInsights && snapshot.coachingInsights.length > 0 && !drillId && (
              <div className="mt-4 pt-4 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-display font-bold text-sky-300">
                    Adaptive Coach Match Report
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono-tabular">
                    Team Chemistry {snapshot.teamChemistry?.[0] ?? 78}/99
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {snapshot.coachingInsights.slice(0, 2).map((ins, idx) => (
                    <div
                      key={`${ins.area}_${idx}`}
                      className="p-3 bg-[#0B0F17] border border-white/10 rounded-md flex flex-col justify-between gap-2 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-semibold ${
                              ins.severity === 'FOCUS' ? 'text-amber-300' : 'text-emerald-300'
                            }`}
                          >
                            {ins.area} ·{' '}
                            {ins.severity === 'FOCUS' ? 'Priority Focus' : 'Match Strength'}
                          </span>
                          <span className="font-mono-tabular text-slate-300">{ins.metricLabel}</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed">{ins.summary}</p>
                      </div>
                      {onLaunchRecommendedDrill && ins.severity === 'FOCUS' && (
                        <button
                          onClick={() => onLaunchRecommendedDrill(ins.recommendedDrillId)}
                          className="self-start px-2.5 py-1 text-[11px] font-semibold bg-sky-500 text-slate-950 rounded hover:bg-sky-400 whitespace-nowrap"
                        >
                          Practice Recommended Drill
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
              {snapshot.phase === RallyPhase.MATCH_OVER &&
                simRef.current &&
                simRef.current.replayBuffer.length > 0 && (
                  <button
                    onClick={() => {
                      const lastHl = snapshot.highlights?.[snapshot.highlights.length - 1];
                      setReplayIndex(lastHl ? lastHl.frameIndex : 0);
                      setReplaySpeed(0.5);
                      setReplayPlaying(true);
                      setReplayMode(true);
                      setPaused(false);
                    }}
                    className="px-4 py-2 text-sm font-medium bg-[#0D1A33] text-sky-300 border border-sky-400/35 rounded-md hover:border-sky-400 whitespace-nowrap"
                  >
                    Watch Rally Replay
                  </button>
                )}
              {snapshot.phase !== RallyPhase.MATCH_OVER && (
                <button
                  onClick={() => setPaused(false)}
                  className="px-4 py-2 text-sm font-semibold bg-amber-500 text-slate-950 rounded-md hover:bg-amber-400 whitespace-nowrap"
                >
                  Resume Match
                </button>
              )}
              <button
                onClick={() => {
                  if (simRef.current) {
                    const fresh = new VolleySim(
                      homeTeam,
                      awayTeam,
                      { ...rules, physicsConfig: { ...livePhysics } },
                      controlMode,
                      difficulty,
                      {
                        careerPlayerId,
                        drillId,
                        dailyChallenge,
                        teamChemistry,
                        assistLevel: settingsRef.current.assistLevel,
                      }
                    );
                    simRef.current = fresh;
                    matchCompleteFiredRef.current = false;
                    setSnapshot(fresh.getSnapshot());
                    setPaused(false);
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#0B0F17] text-slate-200 border border-white/15 rounded-md hover:border-white/30 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{dailyChallenge ? 'Retry Challenge' : 'Restart Match'}</span>
              </button>
              <button
                onClick={onExitToMenu}
                className="px-4 py-2 text-sm font-medium bg-slate-800 text-white rounded-md hover:bg-slate-700 whitespace-nowrap"
              >
                Return to Hub
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
