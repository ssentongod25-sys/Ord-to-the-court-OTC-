import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/SoundEngine';
import { BALL_RADIUS } from '../engine/BallPhysics';
import {
  extractTacticalMoments,
  resolveMatchReplaysForStudio,
} from '../engine/ReplayArchive';
import { ARENAS, DEFAULT_TEAMS } from '../engine/TeamsData';
import {
  ArenaId,
  CameraPreset,
  DrillId,
  FacialExpression,
  PoseState,
  ReplayFrame,
  ReplayHighlightMarker,
  SavedMatchReplay,
  SaveFileSchema,
  TacticalMomentEntry,
  TeamSpec,
} from '../engine/Types';
import { buildArenaGroup, createVolleyballTexture } from '../rendering/ArenaBuilder';
import {
  CourtGLTFPlayerActor,
  createCourtGLTFPlayerActor,
} from '../rendering/CourtGLTFPlayerActor';
import { MatchHistoryRecord } from '../engine/Types';
import { MatchCourtHeatmapD3 } from './MatchCourtHeatmapD3';
import { MaterialIcon, TeamCrestSvg } from './VisualAssets';

export interface ReplayStudioProps {
  save: SaveFileSchema;
  findTeamById?: (teamId: string) => TeamSpec;
  onLaunchRecommendedDrill?: (drillId: DrillId) => void;
  compact?: boolean;
}

type HighlightFilter = 'ALL' | 'SPIKE' | 'BLOCK' | 'ACE' | 'RALLY';
type StudioViewMode = '3D_ARENA' | '2D_TACTICAL' | 'COURT_HEATMAP';

const _studioCamTargetPos = new THREE.Vector3();
const _studioCamLookAt = new THREE.Vector3();
const _studioCurrentLookAt = new THREE.Vector3(0, 1.5, 0);
const _studioBallWorldVec = new THREE.Vector3();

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

function formatRelativeMatchDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Recent';
  const diffHours = Math.max(0, Math.round((Date.now() - ts) / 3600000));
  if (diffHours < 1) return 'Just Played';
  if (diffHours < 24) return `${diffHours}h ago`;
  const days = Math.round(diffHours / 24);
  return `${days}d ago`;
}

export const ReplayStudio: React.FC<ReplayStudioProps> = ({
  save,
  findTeamById,
  onLaunchRecommendedDrill,
  compact = false,
}) => {
  const resolveTeam = (idOrCode: string, fallbackIdx = 0): TeamSpec => {
    if (findTeamById) {
      return findTeamById(idOrCode);
    }
    return (
      DEFAULT_TEAMS.find(
        (t) => t.id === idOrCode || t.shortCode.toUpperCase() === idOrCode.toUpperCase()
      ) ?? DEFAULT_TEAMS[fallbackIdx % DEFAULT_TEAMS.length]
    );
  };

  const replays = useMemo(
    () =>
      resolveMatchReplaysForStudio({
        savedReplays: save.savedReplays,
        matchHistory: save.matchHistory,
        clubTeamId: save.career.clubTeamId,
        careerAthlete: save.career.athlete,
      }),
    [save.savedReplays, save.matchHistory, save.career.clubTeamId, save.career.athlete]
  );

  const [selectedReplayId, setSelectedReplayId] = useState<string>(() => replays[0]?.id ?? '');
  const activeReplay: SavedMatchReplay | undefined =
    replays.find((r) => r.id === selectedReplayId) ?? replays[0];

  const [viewMode, setViewMode] = useState<StudioViewMode>('3D_ARENA');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(CameraPreset.BROADCAST);
  const [playing, setPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.25 | 0.5 | 1>(0.5);
  const [frameCursor, setFrameCursor] = useState<number>(0);
  const [highlightFilter, setHighlightFilter] = useState<HighlightFilter>('ALL');
  const [selectedMomentId, setSelectedMomentId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'HIGHLIGHTS' | 'TACTICAL' | 'COACH'>(
    'HIGHLIGHTS'
  );

  const tacticalMoments = useMemo(
    () => (activeReplay ? extractTacticalMoments(activeReplay) : []),
    [activeReplay]
  );

  // Reset cursor when switching matches
  useEffect(() => {
    if (!activeReplay) return;
    const firstSpike = activeReplay.highlights[0]?.frameIndex ?? 0;
    setFrameCursor(Math.max(0, firstSpike - 8));
    setSelectedMomentId(null);
  }, [activeReplay?.id]);

  const totalFrames = activeReplay?.frames.length ?? 0;
  const clampedIdx = Math.max(0, Math.min(Math.max(0, totalFrames - 1), Math.floor(frameCursor)));
  const currentFrame: ReplayFrame | undefined = activeReplay?.frames[clampedIdx];

  const activeMoment: TacticalMomentEntry | undefined = useMemo(() => {
    if (selectedMomentId) {
      const found = tacticalMoments.find((m) => m.id === selectedMomentId);
      if (found) return found;
    }
    return tacticalMoments.find(
      (m) => clampedIdx >= m.leadInFrame && clampedIdx <= m.leadOutFrame
    );
  }, [selectedMomentId, tacticalMoments, clampedIdx]);

  const filteredHighlights = useMemo(() => {
    if (!activeReplay) return [];
    if (highlightFilter === 'ALL') return activeReplay.highlights;
    return activeReplay.highlights.filter((h) => h.category === highlightFilter);
  }, [activeReplay, highlightFilter]);

  const homeTeam = activeReplay ? resolveTeam(activeReplay.homeTeamId, 0) : DEFAULT_TEAMS[0];
  const awayTeam = activeReplay ? resolveTeam(activeReplay.awayTeamId, 1) : DEFAULT_TEAMS[1];
  const arenaSpec =
    ARENAS.find((a) => a.id === activeReplay?.arenaId) ?? ARENAS[0];

  // ==========================================================================
  // PLAYBACK TICKER (Works identically in both 3D Arena & 2D Tactical modes)
  // ==========================================================================
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const speedRef = useRef(playbackSpeed);
  speedRef.current = playbackSpeed;
  const frameCursorRef = useRef(frameCursor);
  frameCursorRef.current = frameCursor;

  useEffect(() => {
    if (!playing || totalFrames <= 1) return;
    let raf = 0;
    let lastTs = performance.now();

    const stepLoop = (now: number) => {
      raf = requestAnimationFrame(stepLoop);
      const dtSec = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      // Compact archive frames represent ~18 fps match action
      const advance = dtSec * 18 * speedRef.current;
      setFrameCursor((prev) => {
        const next = prev + advance;
        return next >= totalFrames - 1 ? 0 : next;
      });
    };

    raf = requestAnimationFrame(stepLoop);
    return () => cancelAnimationFrame(raf);
  }, [playing, totalFrames]);

  // ==========================================================================
  // 3D BROADCAST REPLAY CANVAS
  // ==========================================================================
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const cameraPresetRef = useRef(cameraPreset);
  cameraPresetRef.current = cameraPreset;
  const activeReplayRef = useRef(activeReplay);
  activeReplayRef.current = activeReplay;
  const crowdReactionQueueRef = useRef<{
    mode: 'SPIKE_EXCITEMENT' | 'BLOCK_ROAR' | 'HOME_CHANT';
    team: 0 | 1;
  } | null>(null);

  useEffect(() => {
    if (viewMode !== '3D_ARENA' || !activeReplay) return;
    const container = canvasHostRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, container.clientWidth || 640);
    const initH = Math.max(240, container.clientHeight || 360);
    renderer.setSize(initW, initH, false);
    renderer.domElement.className = 'w-full h-full block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(arenaSpec.ambientSkyHex);
    scene.fog = new THREE.FogExp2(
      arenaSpec.wallHex,
      arenaSpec.id === ArenaId.BEACH_PRO ? 0.008 : 0.012
    );

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.15, 160);
    camera.position.set(0, 8.8, 16.4);
    camera.lookAt(0, 1.5, 0);

    const hemi = new THREE.HemisphereLight('#F8FAFC', '#1E293B', 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(
      '#FFFBEB',
      arenaSpec.id === ArenaId.BEACH_PRO ? 1.85 : 1.55
    );
    keyLight.position.set(8, 18, 11);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    // Build Arena + GPU-Instanced Crowd
    const courtFormat = activeReplay.finalSnapshot.courtFormat ?? 'INDOOR_6V6';
    const builtArena = buildArenaGroup(
      arenaSpec,
      2.43,
      save.settings.highContrastLines,
      isSoftwareGl ? 'low' : 'balanced',
      1,
      courtFormat,
      {
        homePrimaryHex: homeTeam.homeKit.primary,
        homeSecondaryHex: homeTeam.homeKit.secondary,
        awayPrimaryHex: awayTeam.awayKit.primary,
        awaySecondaryHex: awayTeam.awayKit.secondary,
        homeShortCode: homeTeam.shortCode,
        awayShortCode: awayTeam.shortCode,
        isSoftwareGl,
      }
    );
    scene.add(builtArena.group);

    // Build Real 53-Bone GLTF Athletes for all players in the replay snapshot
    const rigMap = new Map<string, CourtGLTFPlayerActor>();
    for (const pState of activeReplay.finalSnapshot.players) {
      const kit = pState.teamIndex === 0 ? homeTeam.homeKit : awayTeam.awayKit;
      const clubCode = pState.teamIndex === 0 ? homeTeam.shortCode : awayTeam.shortCode;
      const rig = createCourtGLTFPlayerActor({
        spec: pState.spec,
        baseKit: kit,
        clubCode,
        teamIndex: pState.teamIndex,
        initialIsLibero: pState.isLiberoOnCourt,
        maxAnisotropy: 1,
        isSoftwareGl,
      });
      rig.root.position.set(pState.x, pState.y, pState.z);
      rig.root.rotation.y = pState.facingYaw;
      scene.add(rig.root);
      rigMap.set(pState.spec.id, rig);
    }

    builtArena.crowdController.updateJumbotron({
      homeCode: homeTeam.shortCode,
      awayCode: awayTeam.shortCode,
      homePrimaryHex: homeTeam.homeKit.primary,
      awayPrimaryHex: awayTeam.awayKit.primary,
      scores: activeReplay.finalSnapshot.scores,
      setsWon: activeReplay.finalSnapshot.setsWon,
      setNumber: activeReplay.finalSnapshot.currentSet,
      lastSpikeKmh: activeReplay.finalSnapshot.ball.lastSpeedKmh,
      bannerHeadline: 'REPLAY STUDIO · ARCHIVE',
      isReplay: true,
    });

    // Build 18-panel Volleyball + Flight Trail Ribbon
    const ballTex = createVolleyballTexture(1);
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 24, 20);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTex,
      roughness: 0.36,
      metalness: 0.04,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = !isSoftwareGl;
    scene.add(ballMesh);

    const trailPointsCount = 18;
    const trailPositions = new Float32Array(trailPointsCount * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailMat = new THREE.LineBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.78,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    scene.add(trailLine);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, Math.floor(entry.contentRect.width));
      const h = Math.max(220, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    const gl = renderer.getContext() as WebGL2RenderingContext;
    let pendingFence: WebGLSync | null = null;
    let rafId = 0;
    let disposed = false;
    let clockSec = 0;
    let prevTs = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);

      if (isSoftwareGl && gl && typeof gl.fenceSync === 'function') {
        if (pendingFence) {
          const status = gl.clientWaitSync(pendingFence, 0, 0);
          if (status === gl.TIMEOUT_EXPIRED || status === gl.WAIT_FAILED) {
            return;
          }
          gl.deleteSync(pendingFence);
          pendingFence = null;
        }
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
      prevTs = now;
      clockSec += dt;

      const rep = activeReplayRef.current;
      if (rep && rep.frames.length > 0) {
        const fCount = rep.frames.length;
        const rawCur = Math.max(0, Math.min(fCount - 1, frameCursorRef.current));
        const idxA = Math.floor(rawCur);
        const idxB = Math.min(fCount - 1, idxA + 1);
        const alpha = rawCur - idxA;
        const fA = rep.frames[idxA];
        const fB = rep.frames[idxB] ?? fA;

        const bx = fA.ball.x + (fB.ball.x - fA.ball.x) * alpha;
        const by = fA.ball.y + (fB.ball.y - fA.ball.y) * alpha;
        const bz = fA.ball.z + (fB.ball.z - fA.ball.z) * alpha;
        ballMesh.position.set(bx, by, bz);
        ballMesh.rotation.z += fA.ball.spinZ * dt * 0.65;
        ballMesh.rotation.x += 2.2 * dt;

        // Update trailing trajectory ribbon behind the ball
        const posAttr = trailGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let t = 0; t < trailPointsCount; t++) {
          const histIdx = Math.max(0, idxA - t);
          const hf = rep.frames[histIdx] ?? fA;
          posAttr.setXYZ(t, hf.ball.x, hf.ball.y, hf.ball.z);
        }
        posAttr.needsUpdate = true;
        trailGeo.setDrawRange(0, trailPointsCount);

        // Interpolate all 12/4 players and drive their 53-bone GLTF skeletal animations
        for (let pIdx = 0; pIdx < fA.players.length; pIdx++) {
          const pA = fA.players[pIdx];
          const pB = fB.players.find((cand) => cand.id === pA.id) ?? pA;
          const rig = rigMap.get(pA.id);
          if (!rig) continue;

          const px = pA.x + (pB.x - pA.x) * alpha;
          const py = pA.y + (pB.y - pA.y) * alpha;
          const pz = pA.z + (pB.z - pA.z) * alpha;
          rig.root.position.set(px, py, pz);
          rig.root.rotation.y = pA.facingYaw;

          const vx = pA.vx ?? (pB.x - pA.x) * 18;
          const vz = pA.vz ?? (pB.z - pA.z) * 18;

          rig.updateAnimation(
            {
              pose: pA.pose as PoseState,
              poseTimer: (clockSec * 1.6) % 0.65,
              vx,
              vz,
              vy: py > 0.04 ? 1.2 : 0,
              y: py,
              facingYaw: pA.facingYaw,
              ballWorldPos: _studioBallWorldVec.set(bx, by, bz),
              athleteWorldPos: { x: px, y: py, z: pz },
              expression: (pA.expression as FacialExpression | undefined) ?? 'CONCENTRATION',
            },
            dt * speedRef.current
          );
        }

        // Trigger queued crowd reactions when scrubbing onto highlights
        if (crowdReactionQueueRef.current) {
          builtArena.crowdController.triggerReaction(
            crowdReactionQueueRef.current.mode,
            crowdReactionQueueRef.current.team,
            2.6
          );
          crowdReactionQueueRef.current = null;
        }
        builtArena.crowdController.update(clockSec, dt, {
          ballX: bx,
          rallyContacts: 3,
          isSetOrMatchPoint: false,
        });

        // Camera framing presets
        const preset = cameraPresetRef.current;
        if (preset === CameraPreset.TACTICAL) {
          _studioCamTargetPos.set(0, 21.5, 0.01);
          _studioCamLookAt.set(0, 0.6, 0);
        } else if (preset === CameraPreset.ENDLINE_FOLLOW) {
          _studioCamTargetPos.set(-14.6, 4.9, bz * 0.25);
          _studioCamLookAt.set(2.2, 2.0, bz * 0.35);
        } else if (preset === CameraPreset.STADIUM_WIDE) {
          _studioCamTargetPos.set(Math.sin(clockSec * 0.16) * 20, 13.5, 22.5);
          _studioCamLookAt.set(0, 2.5, 0);
        } else if (preset === CameraPreset.CROWD_REACTION) {
          _studioCamTargetPos.set(-6.5, 3.6, 6.2);
          _studioCamLookAt.set(-4.0, 4.2, -13.5);
        } else if (preset === CameraPreset.REPLAY_ORBIT) {
          const orbitAng = clockSec * 0.55;
          _studioCamTargetPos.set(
            bx + Math.cos(orbitAng) * 8.2,
            4.2,
            bz + Math.sin(orbitAng) * 8.2
          );
          _studioCamLookAt.set(bx, Math.max(1.4, by), bz);
        } else {
          // Default TV Broadcast angle tracking ball horizontally
          _studioCamTargetPos.set(bx * 0.32, 8.6, 15.8);
          _studioCamLookAt.set(bx * 0.45, 1.65, bz * 0.25);
        }

        camera.position.lerp(_studioCamTargetPos, 0.12);
        _studioCurrentLookAt.lerp(_studioCamLookAt, 0.15);
        camera.lookAt(_studioCurrentLookAt);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl && gl && typeof gl.fenceSync === 'function') {
        pendingFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (pendingFence && gl && typeof gl.deleteSync === 'function') {
        gl.deleteSync(pendingFence);
      }
      builtArena.disposables.forEach((d) => d.dispose());
      rigMap.forEach((r) => r.dispose());
      ballTex.dispose();
      ballGeo.dispose();
      ballMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [viewMode, activeReplay?.id, save.settings.highContrastLines]);

  const jumpToHighlight = (marker: ReplayHighlightMarker) => {
    soundEngine.playMenuClick();
    setFrameCursor(Math.max(0, marker.frameIndex - 8));
    setPlaying(true);
    setSelectedMomentId(null);

    if (marker.category === 'SPIKE') {
      crowdReactionQueueRef.current = { mode: 'SPIKE_EXCITEMENT', team: 0 };
      soundEngine.playCrowdReaction('spike_roar', 0.85);
    } else if (marker.category === 'BLOCK') {
      crowdReactionQueueRef.current = { mode: 'BLOCK_ROAR', team: 0 };
      soundEngine.playCrowdReaction('block_cheer', 0.85);
    } else if (marker.category === 'ACE') {
      crowdReactionQueueRef.current = { mode: 'HOME_CHANT', team: 0 };
      soundEngine.playCrowdReaction('ace_eruption', 0.9);
    }
  };

  const jumpToTacticalMoment = (moment: TacticalMomentEntry) => {
    soundEngine.playMenuClick();
    setSelectedMomentId(moment.id);
    setFrameCursor(moment.leadInFrame);
    setPlaying(true);
    if (moment.category === 'ATTACK_APEX') {
      crowdReactionQueueRef.current = { mode: 'SPIKE_EXCITEMENT', team: 0 };
    } else if (moment.category === 'BLOCK_DEFENSE') {
      crowdReactionQueueRef.current = { mode: 'BLOCK_ROAR', team: 0 };
    }
  };

  if (!activeReplay) {
    return null;
  }

  const isBeach = (activeReplay.finalSnapshot.courtFormat ?? 'INDOOR_6V6') === 'BEACH_2V2';
  const courtHalfX = isBeach ? 8.0 : 9.0;
  const courtHalfZ = isBeach ? 4.0 : 4.5;

  return (
    <section className="bg-[#0B1528] border border-sky-400/25 rounded-2xl p-4 sm:p-5 space-y-4">
      {/* ====================================================================
          TOP HEADER & RECENT MATCHES SELECTOR STRIP
         ==================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
            <MaterialIcon name="Subscriptions" className="text-[20px] hidden" />
            <MaterialIcon name="videocam" className="text-[20px]" filled />
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-sky-300">
              BROADCAST MATCH ARCHIVE · TELESTRATOR & HIGHLIGHTS
            </div>
            <h2 className="text-2xl font-display font-bold text-white leading-none mt-0.5">
              REPLAY STUDIO
            </h2>
          </div>
        </div>

        {/* Viewport Mode Switcher: 3D Broadcast Arena vs 2D Tactical Telestrator vs D3 Court Heatmap */}
        <div className="flex items-center gap-1.5 p-1 bg-[#070E1C] border border-white/10 rounded-lg overflow-x-auto">
          {(
            [
              ['3D_ARENA', '3D Broadcast Replay', '3d_rotation'],
              ['2D_TACTICAL', '2D Tactical Court', 'grid_on'],
              ['COURT_HEATMAP', 'Court Heatmap (D3)', 'analytics'],
            ] as const
          ).map(([modeKey, label, icon]) => (
            <button
              key={modeKey}
              onClick={() => {
                soundEngine.playMenuClick();
                setViewMode(modeKey);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === modeKey
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MaterialIcon name={icon} className="text-[15px]" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Match Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {replays.slice(0, compact ? 3 : 6).map((rep) => {
          const isSelected = rep.id === activeReplay.id;
          const rHome = resolveTeam(rep.homeTeamId, 0);
          const rAway = resolveTeam(rep.awayTeamId, 1);
          return (
            <button
              key={rep.id}
              onClick={() => {
                soundEngine.playMenuClick();
                setSelectedReplayId(rep.id);
              }}
              className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                isSelected
                  ? 'bg-[#102242] border-amber-400 shadow-md'
                  : 'bg-[#070E1C] border-white/10 hover:border-sky-400/40'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] text-slate-400 truncate">
                  <span className={rep.userWon ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                    {rep.userWon ? 'WIN' : 'LOSS'}
                  </span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span>{rep.mode}</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span>{formatRelativeMatchDate(rep.dateIso)}</span>
                </div>

                <div className="flex items-center gap-2">
                  <TeamCrestSvg
                    shortCode={rHome.shortCode}
                    primary={rHome.homeKit.primary}
                    secondary={rHome.homeKit.secondary}
                    size={22}
                  />
                  <span className="font-display font-bold text-base text-white">
                    {rep.homeTeamCode}
                  </span>
                  <span className="font-mono-tabular font-bold text-sm text-amber-300 px-1.5 py-0.5 rounded bg-[#050A14]">
                    {rep.setsScore[0]}–{rep.setsScore[1]}
                  </span>
                  <span className="font-display font-bold text-base text-white">
                    {rep.awayTeamCode}
                  </span>
                  <TeamCrestSvg
                    shortCode={rAway.shortCode}
                    primary={rAway.awayKit.primary}
                    secondary={rAway.awayKit.secondary}
                    size={22}
                  />
                </div>
              </div>

              <div className="text-right shrink-0 font-mono-tabular">
                <div className="text-xs font-semibold text-sky-300">
                  {rep.highlights.length} Clips
                </div>
                <div className="text-[10px] text-slate-400">
                  {rep.frames.length}f
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ====================================================================
          D3 COURT ACTIVITY HEATMAP MODE OR 3D/2D REPLAY VIEWPORT
         ==================================================================== */}
      {viewMode === 'COURT_HEATMAP' ? (
        <MatchCourtHeatmapD3
          record={
            save.matchHistory.find((m) => m.id === activeReplay.id) ??
            ({
              id: activeReplay.id,
              dateIso: activeReplay.dateIso,
              mode: activeReplay.mode,
              homeTeamCode: activeReplay.homeTeamCode,
              awayTeamCode: activeReplay.awayTeamCode,
              setsScore: activeReplay.setsScore,
              userWon: activeReplay.userWon,
              arenaId: activeReplay.arenaId,
              courtFormat: activeReplay.finalSnapshot.courtFormat,
              setBreakdown: activeReplay.finalSnapshot.setHistory,
              boxScorePlayers: activeReplay.finalSnapshot.players.map((p) => ({
                playerId: p.spec.id,
                playerName: `${p.spec.firstName} ${p.spec.lastName}`,
                jerseyNumber: p.spec.jerseyNumber,
                role: p.spec.role,
                teamIndex: p.teamIndex,
                teamCode:
                  p.teamIndex === 0 ? activeReplay.homeTeamCode : activeReplay.awayTeamCode,
                isUserPlayer: p.spec.id === save.career.athlete.id,
                points: Math.max(
                  p.stats.points,
                  p.stats.kills + p.stats.blocks + p.stats.aces
                ),
                kills: p.stats.kills,
                blocks: p.stats.blocks,
                aces: p.stats.aces,
                digs: p.stats.digs,
                assists: p.stats.assists,
              })),
              courtActivity: activeReplay.finalSnapshot.courtActivity,
            } satisfies MatchHistoryRecord)
          }
          save={save}
          onLaunchRecommendedDrill={onLaunchRecommendedDrill}
          onOpenReplayStudio={() => setViewMode('3D_ARENA')}
          compact={compact}
        />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: 3D Broadcast Viewport OR 2D Tactical Telestrator + Scrubber */}
        <div className="lg:col-span-7 bg-[#060C18] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between">
          {/* Viewport Canvas Stage */}
          <div className={`relative w-full ${compact ? 'h-72 sm:h-80' : 'h-80 sm:h-96'} bg-[#050A14]`}>
            {viewMode === '3D_ARENA' ? (
              <>
                <div ref={canvasHostRef} className="w-full h-full" />

                {/* Clean Top-Left Broadcast Scorebug (Opaque, Zero Backdrop Blur) */}
                <div className="absolute top-3 left-3 bg-[#070F1E] border border-sky-400/35 rounded-lg px-3 py-1.5 flex items-center gap-2.5 text-xs pointer-events-none">
                  <span className="font-display font-bold text-amber-400 tracking-wider">
                    REPLAY
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="font-display font-bold text-white">
                    {activeReplay.homeTeamCode} {activeReplay.setsScore[0]}–{activeReplay.setsScore[1]}{' '}
                    {activeReplay.awayTeamCode}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="font-mono-tabular text-sky-300">{playbackSpeed}x</span>
                </div>

                {/* Camera Angle Selector Bar */}
                <div className="absolute top-3 right-3 flex flex-wrap items-center gap-1 bg-[#070F1E] border border-white/15 rounded-lg p-1">
                  {(
                    [
                      [CameraPreset.BROADCAST, 'TV'],
                      [CameraPreset.REPLAY_ORBIT, 'Orbit'],
                      [CameraPreset.TACTICAL, '2D Top'],
                      [CameraPreset.STADIUM_WIDE, 'Stadium'],
                      [CameraPreset.CROWD_REACTION, 'Crowd'],
                    ] as const
                  ).map(([preset, shortLabel]) => (
                    <button
                      key={preset}
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setCameraPreset(preset);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        cameraPreset === preset
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              /* 2D TACTICAL COURT TELESTRATOR DIAGRAM */
              <div className="w-full h-full p-3 flex flex-col justify-between bg-[#060E1C]">
                <div className="flex items-center justify-between text-xs px-1">
                  <div className="text-slate-300">
                    <span className="font-semibold text-sky-300">FIVB TACTICAL TELESTRATOR</span>
                    <span className="mx-1.5 text-slate-600">·</span>
                    <span>{isBeach ? '16m × 8m Beach Sand' : '18m × 9m Maple Court'}</span>
                  </div>
                  {currentFrame && (
                    <div className="font-mono-tabular text-slate-300">
                      Ball Ht: <span className="text-amber-300 font-semibold">{currentFrame.ball.y.toFixed(2)}m</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 flex items-center justify-center my-1">
                  <svg
                    viewBox="-11.5 -6.2 23 12.4"
                    className="w-full h-full max-h-72 select-none"
                    aria-label="2D Tactical Volleyball Court Replay"
                  >
                    {/* Free Zone Apron */}
                    <rect
                      x={-11.2}
                      y={-5.9}
                      width={22.4}
                      height={11.8}
                      rx={0.4}
                      fill="#0B1930"
                      stroke="#1E3A5F"
                      strokeWidth={0.08}
                    />

                    {/* Playing Court Surface */}
                    <rect
                      x={-courtHalfX}
                      y={-courtHalfZ}
                      width={courtHalfX * 2}
                      height={courtHalfZ * 2}
                      fill={isBeach ? '#C29B61' : '#1D3557'}
                      stroke="#F8FAFC"
                      strokeWidth={0.11}
                    />

                    {/* 3m Attack Lines (Indoor 6v6) */}
                    {!isBeach && (
                      <>
                        <line
                          x1={-3}
                          y1={-courtHalfZ}
                          x2={-3}
                          y2={courtHalfZ}
                          stroke="#E2E8F0"
                          strokeWidth={0.07}
                          strokeDasharray="0.22 0.16"
                        />
                        <line
                          x1={3}
                          y1={-courtHalfZ}
                          x2={3}
                          y2={courtHalfZ}
                          stroke="#E2E8F0"
                          strokeWidth={0.07}
                          strokeDasharray="0.22 0.16"
                        />
                      </>
                    )}

                    {/* Center Net Line */}
                    <line
                      x1={0}
                      y1={-courtHalfZ - 0.55}
                      x2={0}
                      y2={courtHalfZ + 0.55}
                      stroke="#F59E0B"
                      strokeWidth={0.16}
                    />

                    {/* Zone Watermarks (Home Side Z1-Z6) */}
                    {!isBeach &&
                      (
                        [
                          [-6.2, 2.8, 'Z1'],
                          [-1.5, 2.8, 'Z2'],
                          [-1.5, 0.1, 'Z3'],
                          [-1.5, -2.6, 'Z4'],
                          [-6.2, -2.6, 'Z5'],
                          [-6.2, 0.1, 'Z6'],
                        ] as const
                      ).map(([zx, zz, zLabel]) => (
                        <text
                          key={zLabel}
                          x={zx}
                          y={zz}
                          textAnchor="middle"
                          fontSize={0.55}
                          fill="rgba(226,232,240,0.22)"
                          fontWeight="700"
                        >
                          {zLabel}
                        </text>
                      ))}

                    {/* Ball Trajectory Trail (last 18 frames) */}
                    {currentFrame && activeReplay.frames.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth={0.11}
                        strokeLinecap="round"
                        points={Array.from({ length: 16 }, (_, idx) => {
                          const f =
                            activeReplay.frames[Math.max(0, clampedIdx - idx)] ?? currentFrame;
                          return `${f.ball.x},${f.ball.z}`;
                        }).join(' ')}
                      />
                    )}

                    {/* Player Tokens + Velocity Vectors */}
                    {currentFrame?.players.map((p) => {
                      const snapPlayer = activeReplay.finalSnapshot.players.find(
                        (sp) => sp.spec.id === p.id
                      );
                      const jersey = snapPlayer?.spec.jerseyNumber ?? 1;
                      const isFocus = activeMoment?.focusPlayerId === p.id;
                      const fillHex =
                        p.teamIndex === 0 ? homeTeam.homeKit.primary : awayTeam.awayKit.primary;
                      const vx = p.vx ?? 0;
                      const vz = p.vz ?? 0;
                      const vMag = Math.hypot(vx, vz);

                      return (
                        <g key={p.id} transform={`translate(${p.x}, ${p.z})`}>
                          {isFocus && (
                            <circle
                              r={0.68}
                              fill="none"
                              stroke="#FBBF24"
                              strokeWidth={0.09}
                            />
                          )}
                          {vMag > 0.35 && (
                            <line
                              x1={0}
                              y1={0}
                              x2={Math.max(-1.4, Math.min(1.4, vx * 0.22))}
                              y2={Math.max(-1.4, Math.min(1.4, vz * 0.22))}
                              stroke="#BAE6FD"
                              strokeWidth={0.08}
                            />
                          )}
                          <circle
                            r={0.44}
                            fill={fillHex}
                            stroke="#FFFFFF"
                            strokeWidth={0.08}
                          />
                          <text
                            y={0.16}
                            textAnchor="middle"
                            fontSize={0.44}
                            fill="#FFFFFF"
                            fontWeight="700"
                          >
                            {jersey}
                          </text>
                        </g>
                      );
                    })}

                    {/* Live Ball Position */}
                    {currentFrame && (
                      <g transform={`translate(${currentFrame.ball.x}, ${currentFrame.ball.z})`}>
                        <circle
                          r={0.34 + Math.min(0.22, currentFrame.ball.y * 0.04)}
                          fill="#FACC15"
                          stroke="#0F172A"
                          strokeWidth={0.08}
                        />
                      </g>
                    )}
                  </svg>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                  <span>
                    Home ({activeReplay.homeTeamCode}): Left Court · Away ({activeReplay.awayTeamCode}): Right Court
                  </span>
                  <span className="font-mono-tabular">
                    Frame {clampedIdx + 1}/{totalFrames}
                  </span>
                </div>
              </div>
            )}

            {/* Active Tactical Moment Callout Overlay */}
            {activeMoment && (
              <div className="absolute bottom-3 left-3 right-3 bg-[#070F1E] border border-amber-400/45 rounded-lg px-3.5 py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold tracking-wider text-amber-300">
                    {activeMoment.phaseLabel} · ZONE {activeMoment.zone}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {activeMoment.title}
                  </div>
                </div>
                <div className="text-right font-mono-tabular shrink-0 text-xs">
                  <span className="text-sky-300 font-bold">{activeMoment.ballSpeedKmh} km/h</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span className="text-slate-300">{activeMoment.contactHeightM.toFixed(2)}m</span>
                </div>
              </div>
            )}
          </div>

          {/* Transport Bar + Timeline Scrubber with Highlight Pins */}
          <div className="p-3.5 bg-[#081122] border-t border-white/10 space-y-2.5">
            {/* Scrubber Track + Clickable Highlight Markers */}
            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, totalFrames - 1)}
                step={1}
                value={clampedIdx}
                onChange={(e) => {
                  setPlaying(false);
                  setFrameCursor(Number(e.target.value));
                }}
                aria-label="Replay timeline scrubber"
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeReplay.highlights.slice(0, 4).map((hl, idx) => (
                    <button
                      key={`${hl.frameIndex}_${idx}`}
                      onClick={() => jumpToHighlight(hl)}
                      className="px-2 py-0.5 rounded bg-[#0E1E38] hover:bg-[#162E54] border border-sky-400/30 text-[10px] font-semibold text-sky-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      {hl.category} · f{hl.frameIndex}
                    </button>
                  ))}
                </div>
                <span className="font-mono-tabular text-slate-400">
                  Frame {clampedIdx + 1} / {totalFrames}
                </span>
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setPlaying((p) => !p);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                >
                  <MaterialIcon name={playing ? 'pause' : 'play_arrow'} className="text-[17px]" filled />
                  <span>{playing ? 'Pause' : 'Play'}</span>
                </button>

                <button
                  onClick={() => {
                    setPlaying(false);
                    setFrameCursor((c) => Math.max(0, Math.floor(c) - 1));
                  }}
                  title="Previous Frame"
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1E38] hover:bg-[#162E54] border border-white/10 text-xs font-mono-tabular text-slate-200 whitespace-nowrap shrink-0"
                >
                  -1f
                </button>
                <button
                  onClick={() => {
                    setPlaying(false);
                    setFrameCursor((c) => Math.min(Math.max(0, totalFrames - 1), Math.floor(c) + 1));
                  }}
                  title="Next Frame"
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1E38] hover:bg-[#162E54] border border-white/10 text-xs font-mono-tabular text-slate-200 whitespace-nowrap shrink-0"
                >
                  +1f
                </button>
              </div>

              {/* Speed Multipliers */}
              <div className="flex items-center gap-1 bg-[#050B16] border border-white/10 rounded-lg p-1">
                {([0.25, 0.5, 1] as const).map((spd) => (
                  <button
                    key={spd}
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setPlaybackSpeed(spd);
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      playbackSpeed === spd
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Highlights Reel, Key Tactical Moments & Coach Review (5 COLS) */}
        <div className="lg:col-span-5 bg-[#081122] border border-white/10 rounded-xl p-4 flex flex-col justify-between space-y-3.5">
          <div className="space-y-3">
            {/* Inspector Sub-Tabs */}
            <div className="flex items-center gap-1 p-1 bg-[#050B16] border border-white/10 rounded-lg">
              {(
                [
                  ['HIGHLIGHTS', `Highlights (${activeReplay.highlights.length})`],
                  ['TACTICAL', `Tactical (${tacticalMoments.length})`],
                  ['COACH', 'Coach Notes'],
                ] as const
              ).map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setInspectorTab(tabKey);
                  }}
                  className={`flex-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    inspectorTab === tabKey
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tabLabel}
                </button>
              ))}
            </div>

            {/* TAB 1: MATCH HIGHLIGHTS REEL */}
            {inspectorTab === 'HIGHLIGHTS' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1">
                  {(['ALL', 'SPIKE', 'BLOCK', 'ACE', 'RALLY'] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setHighlightFilter(cat)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        highlightFilter === cat
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0D1A32] text-slate-300 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {filteredHighlights.map((hl, idx) => {
                    const isNearCursor = Math.abs(clampedIdx - hl.frameIndex) <= 12;
                    return (
                      <button
                        key={`${hl.label}_${idx}`}
                        onClick={() => jumpToHighlight(hl)}
                        className={`w-full p-3 rounded-lg border text-left transition-all flex items-center justify-between gap-3 ${
                          isNearCursor
                            ? 'bg-[#12264A] border-amber-400/70'
                            : 'bg-[#0B162B] border-white/10 hover:border-sky-400/45'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-amber-300">
                            {hl.category} · Frame {hl.frameIndex}
                          </div>
                          <div className="text-xs font-semibold text-white truncate mt-0.5">
                            {hl.label}
                          </div>
                        </div>
                        <div className="text-right font-mono-tabular shrink-0">
                          {hl.speedKmh ? (
                            <div className="text-xs font-bold text-sky-300">{hl.speedKmh} km/h</div>
                          ) : null}
                          <div className="text-[10px] text-slate-400">Watch Clip</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: KEY TACTICAL MOMENTS BREAKDOWN */}
            {inspectorTab === 'TACTICAL' && (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {tacticalMoments.map((tm) => {
                  const isActive = activeMoment?.id === tm.id;
                  return (
                    <button
                      key={tm.id}
                      onClick={() => jumpToTacticalMoment(tm)}
                      className={`w-full p-3 rounded-lg border text-left transition-all space-y-1.5 ${
                        isActive
                          ? 'bg-[#12264A] border-amber-400/75'
                          : 'bg-[#0B162B] border-white/10 hover:border-sky-400/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-sky-300">
                          {tm.phaseLabel} · Z{tm.zone}
                        </span>
                        <span className="font-mono-tabular text-amber-300 font-semibold">
                          {tm.ballSpeedKmh} km/h · {tm.contactHeightM.toFixed(2)}m
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white">{tm.title}</div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{tm.summary}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TAB 3: ADAPTIVE POST-MATCH COACH INSIGHTS */}
            {inspectorTab === 'COACH' && (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {(activeReplay.finalSnapshot.coachingInsights ?? []).map((ins, idx) => (
                  <div
                    key={`${ins.area}_${idx}`}
                    className="p-3 rounded-lg bg-[#0B162B] border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-amber-300">
                        {ins.area} · {ins.severity}
                      </span>
                      <span className="font-mono-tabular text-sky-300 font-semibold">
                        {ins.metricLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{ins.summary}</p>
                    {onLaunchRecommendedDrill && (
                      <button
                        onClick={() => onLaunchRecommendedDrill(ins.recommendedDrillId)}
                        className="px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] font-semibold text-sky-200 transition-colors whitespace-nowrap shrink-0"
                      >
                        Train Recommended Drill →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Match Summary Footer Strip */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono-tabular">
            <span>
              Set Scores:{' '}
              {activeReplay.finalSnapshot.setHistory
                .map(([a, b]) => `${a}–${b}`)
                .join(' · ')}
            </span>
            <span className="text-slate-300">{arenaSpec.name}</span>
          </div>
        </div>
      </div>
      )}
    </section>
  );
};
