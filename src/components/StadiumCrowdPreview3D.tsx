import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CrowdAudioReactionKind, soundEngine } from '../audio/SoundEngine';
import { ARENAS, DEFAULT_TEAMS } from '../engine/TeamsData';
import { ArenaId } from '../engine/Types';
import {
  buildArenaGroup,
  CrowdReactionMode,
  CrowdSectionSummary,
  CrowdSystemController,
} from '../rendering/ArenaBuilder';

export type StadiumCameraAngle =
  | 'SPECTATOR_CLOSEUP'
  | 'WIDE_BOWL'
  | 'HOME_SUPPORTERS'
  | 'VIP_PRESS'
  | 'ORBIT_DOME';

export interface StadiumCrowdPreview3DProps {
  arenaId: ArenaId;
  graphicsPreset: 'low' | 'medium' | 'balanced' | 'high' | 'ultra';
  highContrastLines: boolean;
  defaultCameraAngle?: StadiumCameraAngle;
  className?: string;
}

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

const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _curLook = new THREE.Vector3(0, 2, -4);

export const StadiumCrowdPreview3D: React.FC<StadiumCrowdPreview3DProps> = ({
  arenaId,
  graphicsPreset,
  highContrastLines,
  defaultCameraAngle = 'SPECTATOR_CLOSEUP',
  className = 'h-[380px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const crowdCtrlRef = useRef<CrowdSystemController | null>(null);

  const [camAngle, setCamAngle] = useState<StadiumCameraAngle>(defaultCameraAngle);
  const camAngleRef = useRef<StadiumCameraAngle>(camAngle);
  const [activeReaction, setActiveReaction] = useState<CrowdReactionMode>('HOME_CHANT');
  const [spectatorCount, setSpectatorCount] = useState<number>(0);
  const [summary, setSummary] = useState<CrowdSectionSummary>({
    vipCount: 0,
    homeSupportersCount: 0,
    awaySupportersCount: 0,
    generalBowlCount: 0,
    flagsCount: 0,
    scarvesCount: 0,
  });

  useEffect(() => {
    camAngleRef.current = camAngle;
  }, [camAngle]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const arenaSpec = ARENAS.find((a) => a.id === arenaId) ?? ARENAS[0];
    const isBeach = arenaSpec.id === ArenaId.BEACH_PRO;
    const isSoftwareGl = detectSoftwareWebGL();
    const isLow = graphicsPreset === 'low';

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isLow,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isBeach ? 1.12 : 1.08;
    renderer.setPixelRatio(isSoftwareGl || isLow ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = isBeach ? '#38BDF8' : arenaSpec.wallHex;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isBeach ? 0.008 : 0.015);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(
      isBeach ? 0xbae6fd : 0x93c5fd,
      isBeach ? 0xd6b07a : 0x1e293b,
      isBeach ? 0.9 : 0.78
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, isBeach ? 1.85 : 1.55);
    keyLight.position.set(10, 22, 12);
    scene.add(keyLight);

    const homeTeam = DEFAULT_TEAMS[0];
    const awayTeam = DEFAULT_TEAMS[1];

    const { group, disposables, crowdController } = buildArenaGroup(
      arenaSpec,
      2.43,
      highContrastLines,
      graphicsPreset,
      renderer.capabilities.getMaxAnisotropy(),
      isBeach ? 'BEACH_2V2' : 'INDOOR_6V6',
      {
        homePrimaryHex: homeTeam.homeKit.primary,
        homeSecondaryHex: homeTeam.homeKit.secondary,
        awayPrimaryHex: awayTeam.homeKit.primary,
        awaySecondaryHex: awayTeam.homeKit.secondary,
        homeShortCode: homeTeam.shortCode,
        awayShortCode: awayTeam.shortCode,
        isSoftwareGl,
      }
    );
    scene.add(group);
    crowdCtrlRef.current = crowdController;
    crowdController.triggerReaction('HOME_CHANT', 0, 8.0);
    crowdController.updateJumbotron({
      scores: [24, 22],
      setsWon: [2, 1],
      setNumber: 4,
      bannerHeadline: 'SET POINT · MAKE SOME NOISE!',
      lastSpikeKmh: 118,
      featuredPlayerLine: '#6 PRO OPPOSITE · 118 KM/H KILL',
    });
    setSpectatorCount(crowdController.getSpectatorCount());
    setSummary(crowdController.getSectionSummary());

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 140);
    camera.position.set(-4.2, 1.85, -8.2);
    camera.lookAt(-4.6, 1.35, -11.4);

    const clock = new THREE.Clock();
    let frameId = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (gl.flush) gl.flush();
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

      const simulatedBallX = Math.sin(elapsed * 1.4) * 7.2;
      crowdController.update(elapsed, dt, {
        ballX: simulatedBallX,
        rallyContacts: 4,
      });

      const angleMode = camAngleRef.current;
      if (angleMode === 'SPECTATOR_CLOSEUP') {
        // Close-up demonstration angle inspecting sculpted MakeHuman 3D faces, jerseys, bare arms & scarves
        _camPosTarget.set(-4.4 + Math.sin(elapsed * 0.25) * 0.7, 1.72, -8.45);
        _camLookTarget.set(-4.8, 1.32, -11.65);
      } else if (angleMode === 'HOME_SUPPORTERS') {
        _camPosTarget.set(-12.2, 2.55, 2.8);
        _camLookTarget.set(-16.2, 2.15, -1.6);
      } else if (angleMode === 'VIP_PRESS') {
        _camPosTarget.set(3.2, 1.68, -7.8);
        _camLookTarget.set(2.4, 1.25, -10.4);
      } else if (angleMode === 'ORBIT_DOME') {
        const ang = elapsed * 0.28;
        _camPosTarget.set(Math.cos(ang) * 21, 9.8, Math.sin(ang) * 18);
        _camLookTarget.set(0, 2.4, -2);
      } else {
        _camPosTarget.set(Math.sin(elapsed * 0.2) * 3.0, 12.2, 22.2);
        _camLookTarget.set(0, 2.8, -4.5);
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 5.5, dt);
      _curLook.x = THREE.MathUtils.damp(_curLook.x, _camLookTarget.x, 6.5, dt);
      _curLook.y = THREE.MathUtils.damp(_curLook.y, _camLookTarget.y, 6.5, dt);
      _curLook.z = THREE.MathUtils.damp(_curLook.z, _camLookTarget.z, 6.5, dt);
      camera.lookAt(_curLook);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      crowdCtrlRef.current = null;
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, [arenaId, graphicsPreset, highContrastLines]);

  const fireReaction = (
    mode: CrowdReactionMode,
    audioKind: CrowdAudioReactionKind,
    team: 0 | 1 | null = 0,
    jumboTitle?: string
  ) => {
    setActiveReaction(mode);
    crowdCtrlRef.current?.triggerReaction(mode, team, mode === 'MATCH_VICTORY' ? 9.0 : 5.0);
    crowdCtrlRef.current?.updateJumbotron({
      scores: team === 1 ? [24, 23] : [25, 22],
      setsWon: mode === 'MATCH_VICTORY' ? [3, 1] : [2, 1],
      setNumber: 4,
      bannerHeadline: jumboTitle ?? mode.replace('_', ' '),
      lastSpikeKmh: mode === 'SPIKE_EXCITEMENT' ? 124 : 112,
      isReplay: mode === 'BLOCK_ROAR',
    });
    soundEngine.playCrowdReaction(audioKind, 0.95);
  };

  return (
    <div className={`relative rounded-2xl overflow-hidden bg-[#060D1A] border border-sky-400/30 ${className}`}>
      <div ref={mountRef} className="w-full h-full" />

      {/* Top Overlay: Camera Preset Selector + Instanced Spectator Telemetry */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1 p-1 bg-[#070E1C]/92 border border-white/15 rounded-lg pointer-events-auto">
          {(
            [
              ['SPECTATOR_CLOSEUP', '3D Fan Close-Up'],
              ['HOME_SUPPORTERS', 'Supporter Wall'],
              ['VIP_PRESS', 'VIP & Courtside'],
              ['WIDE_BOWL', 'Full Stadium'],
              ['ORBIT_DOME', '360° Orbit'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setCamAngle(key)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                camAngle === key ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="px-3 py-1.5 bg-[#070E1C]/92 border border-white/15 rounded-lg text-[11px] font-mono-tabular text-slate-200">
          <span className="text-amber-300 font-semibold">{spectatorCount.toLocaleString()}</span> GLB 3D Fans · VIP {summary.vipCount} · Supporters {summary.homeSupportersCount + summary.awaySupportersCount} · Scarves/Flags {summary.scarvesCount + summary.flagsCount}
        </div>
      </div>

      {/* Bottom Overlay: Interactive Crowd Reaction Triggers */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#070E1C]/94 border border-white/15 rounded-xl pointer-events-auto">
          {(
            [
              ['SPIKE_EXCITEMENT', 'spike_roar', 'Spike Roar', 0, 'MONSTER KILL · 124 KM/H!'],
              ['BLOCK_ROAR', 'block_cheer', 'Monster Block', 0, 'STUFF BLOCK · INSTANT REPLAY'],
              ['HOME_CHANT', 'home_chant', 'Team Chant', 0, 'HOME SUPPORTERS CHANT'],
              ['TIMEOUT_ENTERTAINMENT', 'home_chant', 'Timeout Show', 0, 'TIMEOUT CHEER SHOWTIME'],
              ['DISAPPOINTMENT', 'disappointment_groan', 'Away Score', 1, 'AWAY BREAK POINT'],
              ['MATCH_VICTORY', 'match_victory', 'Stadium Wave', 0, 'CHAMPIONSHIP VICTORY!'],
            ] as const
          ).map(([mode, soundKey, label, team, headline]) => (
            <button
              key={mode}
              onClick={() => fireReaction(mode, soundKey, team, headline)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeReaction === mode
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1A33] text-slate-200 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
