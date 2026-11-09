import React, { useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../audio/SoundEngine';
import {
  AAA_REFERENCE_ATHLETE_FEMALE,
  ARM_SLEEVE_CATALOG,
  computeOverallRating,
  DEFAULT_TEAMS,
  resolveKitVariantColors,
  UNIFORM_VARIANT_CATALOG,
} from '../engine/TeamsData';
import {
  ArenaId,
  AthleteSpec,
  FacialExpression,
  KitColors,
  PlayerRole,
  PoseState,
  RallyPhase,
  SaveFileSchema,
  UniformKitVariant,
} from '../engine/Types';
import {
  ALL_VOLLEY_ACTIONS,
  AnimationControllerDiagnostics,
  ControllerConfig,
  GameStateAnimationInput,
  ORDERED_VOLLEYBALL_CLIP_IDS,
  VOLLEYBALL_CLIP_CATALOG,
  VolleyballClipId,
} from '../rendering/GLTFAnimationController';
import {
  CharacterLODMode,
  GLTFHairVariant,
  resolveAthleteGlbUrl,
} from '../rendering/GLTFCharacterLoader';
import {
  PlayerShowcase3D,
  ShowcaseCameraFraming,
  ShowcaseQualityMode,
  ShowcaseRigStatsPayload,
  ShowcaseViewAngle,
} from './PlayerShowcase3D';
import { StadiumCrowdPreview3D } from './StadiumCrowdPreview3D';
import { JerseyKitPreviewSvg, MaterialIcon, TeamCrestSvg } from './VisualAssets';

export interface CharacterStudioProps {
  save: SaveFileSchema;
  goldKitUnlocked?: boolean;
  onUpdateSave: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onToast?: (headline: string, detail: string) => void;
  onTestAthleteInMatch?: (teamId: string, athleteId: string) => void;
  onCloseModal?: () => void;
  embedded?: boolean;
}

type StudioTab =
  | 'REALISM_INSPECTOR'
  | 'UNIFORM_GEAR'
  | 'SKELETAL_POSES'
  | 'CROWD_SHOWCASE'
  | 'ASSET_PIPELINE';

const QUICK_ACTION_CLIPS: Array<{ id: VolleyballClipId; shortLabel: string }> = [
  { id: 'idle', shortLabel: 'Idle' },
  { id: 'ready', shortLabel: 'Ready' },
  { id: 'spike', shortLabel: 'Spike' },
  { id: 'set', shortLabel: 'Set' },
  { id: 'dig', shortLabel: 'Dig' },
  { id: 'dive', shortLabel: 'Dive' },
  { id: 'block', shortLabel: 'Block' },
  { id: 'media_portrait', shortLabel: 'Media #6' },
];

function evaluateSimulatedRallyState(cycleSec: number): {
  phaseLabel: string;
  input: GameStateAnimationInput;
} {
  const t = cycleSec % 9.2;
  if (t < 1.2) {
    return {
      phaseLabel: 'PRE_SERVE -> serve_ready',
      input: {
        pose: PoseState.SERVE_READY,
        rallyPhase: RallyPhase.PRE_SERVE,
        isServer: true,
        vx: 0,
        vz: 0,
        y: 0,
        ballWorldPos: { x: -0.22, y: 1.12, z: 0.38 },
      },
    };
  }
  if (t < 2.15) {
    const p = (t - 1.2) / 0.95;
    return {
      phaseLabel: 'SERVE_TOSS -> serve_toss',
      input: {
        pose: PoseState.SERVE_TOSS,
        rallyPhase: RallyPhase.SERVE_TOSS,
        isServer: true,
        vx: 0,
        vz: 0.8,
        y: p > 0.45 ? Math.sin(((p - 0.45) / 0.55) * Math.PI) * 0.28 : 0,
        ballWorldPos: { x: -0.05, y: 1.35 + Math.sin(p * Math.PI) * 1.45, z: 0.42 },
      },
    };
  }
  if (t < 3.35) {
    const p = (t - 2.15) / 1.2;
    return {
      phaseLabel: 'IN_PLAY Lateral Read -> shuffle',
      input: {
        pose: PoseState.SHUFFLE,
        rallyPhase: RallyPhase.IN_PLAY,
        vx: Math.cos(p * Math.PI * 2) * 2.15,
        vz: 0.15,
        y: 0,
        ballWorldPos: { x: Math.sin(p * Math.PI * 2) * 0.65, y: 2.35 - p * 0.75, z: 1.35 - p * 0.6 },
      },
    };
  }
  if (t < 4.55) {
    const p = (t - 3.35) / 1.2;
    return {
      phaseLabel: 'BUMP_PASS (Dig) -> dig_platform',
      input: {
        pose: PoseState.BUMP_PASS,
        rallyPhase: RallyPhase.IN_PLAY,
        recentAction: 'DIG',
        vx: 0.2,
        vz: 0.1,
        y: 0,
        ballWorldPos: { x: 0.0, y: 0.92 + p * 1.65, z: 0.48 + p * 0.35 },
      },
    };
  }
  if (t < 5.75) {
    const p = (t - 4.55) / 1.2;
    return {
      phaseLabel: 'OVERHEAD_SET (Set) -> set',
      input: {
        pose: PoseState.OVERHEAD_SET,
        rallyPhase: RallyPhase.IN_PLAY,
        recentAction: 'HIT',
        vx: 0,
        vz: 0.1,
        y: p > 0.25 && p < 0.75 ? 0.08 : 0,
        ballWorldPos: { x: 0.02, y: 2.18 + Math.sin(p * Math.PI) * 0.95, z: 0.26 + p * 0.3 },
      },
    };
  }
  if (t < 6.15) {
    return {
      phaseLabel: 'JUMP_PREP -> spike (Load)',
      input: {
        pose: PoseState.JUMP_PREP,
        rallyPhase: RallyPhase.IN_PLAY,
        vx: 0,
        vz: 2.2,
        vy: 0,
        y: 0,
        ballWorldPos: { x: 0.14, y: 2.95, z: 0.55 },
      },
    };
  }
  if (t < 6.65) {
    const p = (t - 6.15) / 0.5;
    return {
      phaseLabel: 'JUMP_CHARGE -> spike (Bow Draw)',
      input: {
        pose: PoseState.JUMP_CHARGE,
        rallyPhase: RallyPhase.IN_PLAY,
        vx: 0,
        vz: 1.4,
        vy: 3.1 * (1 - p),
        y: Math.sin(p * Math.PI * 0.5) * 0.56,
        ballWorldPos: { x: 0.16, y: 2.72, z: 0.42 },
      },
    };
  }
  if (t < 7.45) {
    const p = (t - 6.65) / 0.8;
    return {
      phaseLabel: 'SPIKE_SWING (Spike) -> spike (Whip)',
      input: {
        pose: PoseState.SPIKE_SWING,
        rallyPhase: RallyPhase.IN_PLAY,
        recentAction: 'SPIKE',
        vx: 0,
        vz: 0.6,
        vy: -2.4 * p,
        y: Math.max(0, Math.cos(p * Math.PI * 0.5) * 0.56),
        ballWorldPos: { x: 0.18, y: Math.max(0.12, 2.58 - p * 2.3), z: 0.36 + p * 1.45 },
      },
    };
  }
  if (t < 7.95) {
    return {
      phaseLabel: 'LAND_RECOVERY -> land_recovery',
      input: {
        pose: PoseState.LAND_RECOVERY,
        rallyPhase: RallyPhase.IN_PLAY,
        vx: 0,
        vz: 0,
        y: 0,
        ballWorldPos: { x: 0.25, y: 0.105, z: 1.65 },
      },
    };
  }
  return {
    phaseLabel: 'POINT_SCORED -> celebrate',
    input: {
      pose: PoseState.CELEBRATE,
      rallyPhase: RallyPhase.POINT_SCORED,
      vx: 0,
      vz: 0,
      y: 0,
      ballWorldPos: { x: 0.44, y: 0.105, z: 0.24 },
    },
  };
}

const DEMO_FLAGSHIP_ATHLETE: AthleteSpec = {
  id: 'demo_glb_athlete_6',
  firstName: 'Luka',
  lastName: 'Kovacevic',
  gender: 'MALE',
  jerseyNumber: 6,
  role: PlayerRole.OPPOSITE,
  heightMeters: 1.99,
  buildScale: 1.02,
  skinHex: '#DFAC8E',
  hairHex: '#181412',
  eyeHex: '#3B2818',
  facePreset: 'chiseled_athletic',
  hairStyle: 'bun',
  facialHair: 'short_boxed_beard',
  personality: 'confident_captain',
  bodyBuild: 'balanced_pro',
  kneePads: false,
  sockLength: 'mid_crew',
  armSleeve: 'none',
  fingerTape: false,
  captainBand: true,
  visorAccessory: false,
  uniformVariant: 'HOME',
  attributes: {
    servingPower: 93,
    servingAccuracy: 89,
    passing: 85,
    setting: 76,
    spikingPower: 95,
    spikingAccuracy: 92,
    blocking: 88,
    digging: 84,
    jumpReach: 94,
    movementSpeed: 88,
    reactionTime: 89,
    stamina: 92,
    tacticalAwareness: 90,
    consistency: 91,
  },
};

export const CharacterStudio: React.FC<CharacterStudioProps> = ({
  save,
  goldKitUnlocked = true,
  onUpdateSave,
  onToast,
  onTestAthleteInMatch,
  onCloseModal,
  embedded = false,
}) => {
  const [studioTab, setStudioTab] = useState<StudioTab>('REALISM_INSPECTOR');
  const [showcaseQuality, setShowcaseQuality] = useState<ShowcaseQualityMode>('high');
  const [cameraFraming, setCameraFraming] = useState<ShowcaseCameraFraming>('full');
  const [viewAngle, setViewAngle] = useState<ShowcaseViewAngle>('front');
  const [autoRotate360, setAutoRotate360] = useState<boolean>(false);
  const [activePose, setActivePose] = useState<PoseState>(PoseState.IDLE);
  const [activeClipId, setActiveClipId] = useState<VolleyballClipId>('media_portrait');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [loopClip, setLoopClip] = useState<boolean>(true);
  const [replayNonce, setReplayNonce] = useState<number>(0);
  const [realismPercent, setRealismPercent] = useState<number>(85);
  const [proceduralToggles, setProceduralToggles] = useState<Partial<ControllerConfig>>({
    breathing: true,
    weightAndPosture: true,
    headLookAt: true,
    handIK: true,
    jointLimits: true,
    debugLogBoneRotations: false,
    torsoLean: true,
    rootMotion: true,
    secondaryMotion: true,
    reactionDelay: false,
    inRally: true,
  });
  const [lodMode, setLodMode] = useState<CharacterLODMode>(0);
  const [showSkeleton, setShowSkeleton] = useState<boolean>(false);
  const [showWireframe, setShowWireframe] = useState<boolean>(false);
  const [showActionDebugLabel, setShowActionDebugLabel] = useState<boolean>(true);
  const [showBoneRotationsOverlay, setShowBoneRotationsOverlay] = useState<boolean>(false);
  const [demoGender, setDemoGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [scrubProgress, setScrubProgress] = useState<number | null>(null);
  const [simulateRallyBridge, setSimulateRallyBridge] = useState<boolean>(false);
  const [simRallyPhaseLabel, setSimRallyPhaseLabel] = useState<string>('PRE_SERVE -> ready');
  const [simGameStateInput, setSimGameStateInput] = useState<GameStateAnimationInput | null>(null);
  const [animDiag, setAnimDiag] = useState<AnimationControllerDiagnostics | null>(null);
  const [activeExpression] = useState<FacialExpression>('CONCENTRATION');
  const [animateClip, setAnimateClip] = useState<boolean>(true);

  // Flagship GLB Demonstration Athlete Controls matching #6 SV.League Media-Day Reference
  const [hairVariant, setHairVariant] = useState<GLTFHairVariant>('slicked_bun');
  const [showBeard, setShowBeard] = useState<boolean>(true);
  const [showArmSleeve, setShowArmSleeve] = useState<boolean>(false);
  const [showKneePads, setShowKneePads] = useState<boolean>(false);
  const [useCustomKitOverlay, setUseCustomKitOverlay] = useState<boolean>(false);

  useEffect(() => {
    if (!simulateRallyBridge) {
      setSimGameStateInput(null);
      return;
    }
    let raf = 0;
    const startMs = performance.now();
    const tickSim = (now: number) => {
      const elapsedSec = ((now - startMs) / 1000) * playbackSpeed;
      const evaluated = evaluateSimulatedRallyState(elapsedSec);
      setSimRallyPhaseLabel(evaluated.phaseLabel);
      setSimGameStateInput(evaluated.input);
      raf = requestAnimationFrame(tickSim);
    };
    raf = requestAnimationFrame(tickSim);
    return () => cancelAnimationFrame(raf);
  }, [simulateRallyBridge, playbackSpeed]);

  // Custom .GLB / .GLTF Upload (MakeHuman / Blender / Ready Player Me) + External Animation Clips
  const [customGlbUrl, setCustomGlbUrl] = useState<string | undefined>(undefined);
  const [customGlbName, setCustomGlbName] = useState<string | undefined>(undefined);
  const [externalAnimUrls, setExternalAnimUrls] = useState<string[]>([]);
  const [externalAnimNames, setExternalAnimNames] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const animClipInputRef = useRef<HTMLInputElement | null>(null);

  const [rigStats, setRigStats] = useState<ShowcaseRigStatsPayload>({
    triangles: 45526,
    meshes: 3,
    originalMeshes: 16,
    drawCalls: 7,
    activeLOD: 0,
    lodTriangles: [45526, 9100, 2520],
    vertices: 27800,
    bones: 53,
    modelName: 'SV.League Pro Athlete #6',
  });

  useEffect(() => {
    return () => {
      if (customGlbUrl) {
        URL.revokeObjectURL(customGlbUrl);
      }
      externalAnimUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [customGlbUrl, externalAnimUrls]);

  const clubId = save.career.clubTeamId || DEFAULT_TEAMS[0].id;
  const baseTeam = useMemo(
    () => DEFAULT_TEAMS.find((t) => t.id === clubId) ?? DEFAULT_TEAMS[0],
    [clubId]
  );

  const careerAthlete = save.career.athlete;
  const activeAthlete: AthleteSpec = useMemo(() => {
    const baseDemo =
      demoGender === 'FEMALE' ? AAA_REFERENCE_ATHLETE_FEMALE : DEMO_FLAGSHIP_ATHLETE;
    const effectiveGender = useCustomKitOverlay ? careerAthlete.gender : demoGender;
    return {
      ...baseDemo,
      gender: effectiveGender,
      firstName: useCustomKitOverlay ? careerAthlete.firstName : baseDemo.firstName,
      lastName: useCustomKitOverlay ? careerAthlete.lastName : baseDemo.lastName,
      jerseyNumber: useCustomKitOverlay ? careerAthlete.jerseyNumber : baseDemo.jerseyNumber,
      heightMeters: useCustomKitOverlay
        ? careerAthlete.heightMeters || baseDemo.heightMeters
        : baseDemo.heightMeters,
      buildScale: useCustomKitOverlay
        ? careerAthlete.buildScale || baseDemo.buildScale
        : baseDemo.buildScale,
      facialHair:
        effectiveGender === 'FEMALE' ? 'none' : showBeard ? 'short_boxed_beard' : 'none',
      armSleeve: showArmSleeve ? 'left' : 'none',
      kneePads: showKneePads,
      uniformVariant: careerAthlete.uniformVariant ?? 'HOME',
    };
  }, [careerAthlete, demoGender, useCustomKitOverlay, showBeard, showArmSleeve, showKneePads]);

  const baseClubKit: KitColors = save.customKits[baseTeam.id] ?? baseTeam.homeKit;
  const activeKitVariant: UniformKitVariant = careerAthlete.uniformVariant ?? 'HOME';
  const resolvedPreviewKit = useMemo(
    () => resolveKitVariantColors(baseTeam, activeKitVariant, save.customKits[baseTeam.id]),
    [baseTeam, activeKitVariant, save.customKits]
  );

  const ovr = computeOverallRating(activeAthlete.attributes, activeAthlete.role);

  const mutateCareerAthlete = (patch: Partial<AthleteSpec>) => {
    onUpdateSave((prev) => ({
      ...prev,
      playerName:
        patch.firstName !== undefined || patch.lastName !== undefined
          ? `${patch.firstName ?? prev.career.athlete.firstName} ${
              patch.lastName ?? prev.career.athlete.lastName
            }`.trim()
          : prev.playerName,
      career: {
        ...prev.career,
        athlete: {
          ...prev.career.athlete,
          ...patch,
        },
      },
    }));
  };

  const mutateClubKit = (kitPatch: Partial<KitColors>) => {
    setUseCustomKitOverlay(true);
    onUpdateSave((prev) => ({
      ...prev,
      customKits: {
        ...prev.customKits,
        [baseTeam.id]: {
          ...(prev.customKits[baseTeam.id] ?? baseTeam.homeKit),
          ...kitPatch,
        },
      },
    }));
  };

  const handleImportGlbFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customGlbUrl) {
      URL.revokeObjectURL(customGlbUrl);
    }
    const blobUrl = URL.createObjectURL(file);
    setCustomGlbUrl(blobUrl);
    setCustomGlbName(file.name);
    setCameraFraming('full');
    setViewAngle('front');
    setAutoRotate360(false);
    soundEngine.playMenuClick();
    onToast?.('Loaded Custom 3D GLB Character', `${file.name} loaded via Three.js GLTFLoader`);
    e.target.value = '';
  };

  const handleImportAnimClips = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    const urls = files.map((f) => URL.createObjectURL(f));
    const names = files.map((f) => f.name);
    setExternalAnimUrls((prev) => [...prev, ...urls]);
    setExternalAnimNames((prev) => [...prev, ...names]);
    soundEngine.playMenuClick();
    onToast?.(
      'Attached External Animation Clips',
      `Retargeting ${names.join(', ')} onto unified 53-bone skeleton`
    );
    e.target.value = '';
  };

  const resetToBuiltInDemoGlb = () => {
    if (customGlbUrl) {
      URL.revokeObjectURL(customGlbUrl);
    }
    setCustomGlbUrl(undefined);
    setCustomGlbName(undefined);
    setUseCustomKitOverlay(false);
    setCameraFraming('full');
    setViewAngle('front');
    soundEngine.playMenuClick();
    onToast?.(
      'Restored SV.League Pro Athlete #6',
      'Loaded /models/pro_volleyball_demo_player.glb (#6 Luka Kovacevic)'
    );
  };

  return (
    <div className={embedded ? 'space-y-5' : 'max-w-7xl mx-auto p-4 sm:p-6 space-y-5 animate-page-enter'}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        onChange={handleImportGlbFile}
        className="hidden"
      />
      <input
        ref={animClipInputRef}
        type="file"
        accept=".glb,.gltf"
        multiple
        onChange={handleImportAnimClips}
        className="hidden"
      />

      {/* Top Header: Single Demonstration Volleyball Player Quality Test */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0B1528] border border-sky-400/30 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
            <MaterialIcon name="view_in_ar" className="text-[24px]" />
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-amber-300">
              SINGLE DEMONSTRATION PLAYER · GLB / GLTFLOADER REALISM TEST
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-white leading-none mt-0.5">
              PRO VOLLEYBALL HUMAN 3D CHARACTER
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              MakeHuman HM08 sculpted anatomy · Dual-layer cornea/iris eyes · 5-fingered hands · 53-bone rig · Fitted 3D uniform
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg bg-[#112445] hover:bg-[#17315D] border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <MaterialIcon name="upload_file" className="text-[16px]" />
            <span>Import .GLB / .GLTF</span>
          </button>

          {customGlbUrl && (
            <button
              type="button"
              onClick={resetToBuiltInDemoGlb}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
            >
              Reset Demo #17 GLB
            </button>
          )}

          {onTestAthleteInMatch && (
            <button
              type="button"
              onClick={() => onTestAthleteInMatch(baseTeam.id, save.career.athlete.id)}
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Test on Court
            </button>
          )}

          {onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-white/15 whitespace-nowrap shrink-0"
            >
              Done
            </button>
          )}
        </div>
      </div>

      {/* Main Split Grid: Left Large 360° GLB Demonstration Viewport (6 Cols) | Right Inspector Controls (6 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (6 Cols): Full-Body + Close-Up Multi-Angle GLB Showcase */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-[#0B1528] border border-sky-400/25 rounded-2xl p-4 space-y-3">
            {/* Athlete Identity Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <TeamCrestSvg
                  shortCode={useCustomKitOverlay ? baseTeam.shortCode : 'OSA'}
                  primary={useCustomKitOverlay ? resolvedPreviewKit.primary : '#056CF2'}
                  secondary={useCustomKitOverlay ? resolvedPreviewKit.secondary : '#D4FF00'}
                  size={36}
                />
                <div className="min-w-0">
                  <div className="text-lg font-display font-bold text-white leading-tight truncate">
                    {customGlbName
                      ? customGlbName
                      : `#${activeAthlete.jerseyNumber} ${activeAthlete.firstName} ${activeAthlete.lastName}`}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-tabular">
                    {activeAthlete.gender === 'FEMALE' ? 'Female OH' : 'Male OPP'} ·{' '}
                    {activeAthlete.heightMeters.toFixed(2)}m · {ovr} OVR · GLTF 2.0 SkinnedMesh
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="flex items-center p-0.5 bg-[#070E1C] rounded-lg border border-white/15">
                  {(['MALE', 'FEMALE'] as const).map((g) => {
                    const selected = activeAthlete.gender === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          soundEngine.playMenuClick();
                          setDemoGender(g);
                          if (useCustomKitOverlay) {
                            mutateCareerAthlete({ gender: g });
                          }
                          if (g === 'FEMALE') {
                            setShowBeard(false);
                          }
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                          selected
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {g === 'MALE' ? 'Male #6' : 'Female #8'}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setShowcaseQuality((q) => (q === 'high' ? 'low' : 'high'));
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                    showcaseQuality === 'high'
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-300 hover:bg-amber-500/30'
                      : 'bg-[#070E1C] border-white/15 text-slate-400 hover:text-white'
                  }`}
                  title="Toggle Showcase Quality (HIGH = 2048px textures, 16x anisotropy, shadows; LOW = fast performance)"
                >
                  <MaterialIcon name="tune" className="text-[14px]" />
                  <span>{showcaseQuality === 'high' ? 'Quality: HIGH' : 'Quality: LOW'}</span>
                </button>

                <a
                  href={customGlbUrl || resolveAthleteGlbUrl(activeAthlete.gender)}
                  download={
                    customGlbName ||
                    (activeAthlete.gender === 'FEMALE'
                      ? 'pro_volleyball_female_player.glb'
                      : 'pro_volleyball_demo_player.glb')
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-[#070E1C] hover:bg-[#10203D] border border-white/15 text-[11px] font-semibold text-sky-300 flex items-center gap-1 shrink-0 transition-colors"
                  title="Download the standalone binary .glb model to inspect in Blender"
                >
                  <MaterialIcon name="download" className="text-[15px]" />
                  <span>.GLB</span>
                </a>
              </div>
            </div>

            {/* Mandatory Camera Angle Presets: Front · 3/4 · Side · Back · Smooth 360° Rotation */}
            <div className="grid grid-cols-5 gap-1.5 p-1 bg-[#070E1C] rounded-xl border border-white/10">
              {(
                [
                  ['front', 'Front View'],
                  ['three_quarter', '3/4 View'],
                  ['side', 'Side View'],
                  ['back', 'Back View'],
                ] as const
              ).map(([angKey, lbl]) => (
                <button
                  key={angKey}
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setAutoRotate360(false);
                    setViewAngle(angKey);
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    !autoRotate360 && viewAngle === angKey
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setAutoRotate360((s) => !s);
                }}
                className={`py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  autoRotate360
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-amber-300 hover:text-amber-200'
                }`}
              >
                360° Orbit
              </button>
            </div>

            {/* Camera Framing Selector: Full Body · Upper Kit · Close-Up Face · Hands · Shoes */}
            <div className="grid grid-cols-5 gap-1.5 p-1 bg-[#070E1C] rounded-xl border border-white/10">
              {(
                [
                  ['full', 'Full Body'],
                  ['face', 'Face Close-Up'],
                  ['upper', 'Upper Kit'],
                  ['hands', 'Hands & Arms'],
                  ['shoes', 'Shoes & Knees'],
                ] as const
              ).map(([frameKey, label]) => (
                <button
                  key={frameKey}
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setCameraFraming(frameKey);
                    if (frameKey === 'face') {
                      setAutoRotate360(false);
                      setViewAngle('front');
                    }
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    cameraFraming === frameKey
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Interactive 3D GLTF Athlete Viewport */}
            <PlayerShowcase3D
              athlete={activeAthlete}
              kit={resolvedPreviewKit}
              pose={activePose}
              expression={activeExpression}
              cameraFraming={cameraFraming}
              viewAngle={viewAngle}
              autoRotate360={autoRotate360}
              showcaseQuality={showcaseQuality}
              onQualityChange={setShowcaseQuality}
              animateClip={animateClip}
              clipOverride={simulateRallyBridge ? null : activeClipId}
              playbackSpeed={playbackSpeed}
              loopClip={loopClip}
              replayNonce={replayNonce}
              realism={realismPercent / 100}
              controllerConfig={proceduralToggles}
              lodMode={lodMode}
              showSkeleton={showSkeleton}
              showWireframe={showWireframe}
              showActionDebugLabel={showActionDebugLabel}
              showBoneRotationsOverlay={showBoneRotationsOverlay}
              externalAnimationUrls={externalAnimUrls}
              scrubNormalized={simulateRallyBridge ? null : scrubProgress}
              simulatedGameState={simGameStateInput}
              customGlbUrl={customGlbUrl}
              customGlbLabel={customGlbName}
              useCustomKitOverlay={useCustomKitOverlay}
              hairVariant={hairVariant}
              showBeard={showBeard}
              showKneePads={showKneePads}
              onRigStats={setRigStats}
              onAnimDiagnostics={setAnimDiag}
              className="h-[490px]"
            />

            {/* Hand Fix Controls: Joint Limits · Hand IK · Show Bone Rotations · Speed 0.5x / 1.0x / 1.5x */}
            <div className="bg-[#070E1C] border border-sky-400/30 rounded-xl p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
                  <MaterialIcon name="pan_tool" className="text-[15px] text-amber-300" />
                  <span>Hand Fix Controls</span>
                  <span className="text-[10px] font-mono-tabular text-slate-400">
                    (60/40 Twist · Quat Slerp · Clamped Wrists)
                  </span>
                </div>

                <div className="flex items-center gap-1 font-mono-tabular text-[10px]">
                  <span className="text-slate-400 mr-0.5">Speed:</span>
                  {([0.5, 1.0, 1.5] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setPlaybackSpeed(spd);
                      }}
                      className={`px-2 py-0.5 rounded border font-semibold transition-colors ${
                        Math.abs(playbackSpeed - spd) < 0.02
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-[#0B1528] text-slate-300 border-white/10 hover:text-white'
                      }`}
                    >
                      {spd.toFixed(1)}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setProceduralToggles((prev) => ({
                      ...prev,
                      jointLimits: prev.jointLimits === false,
                    }));
                  }}
                  className={`py-1.5 px-2 rounded-lg border font-semibold transition-colors ${
                    proceduralToggles.jointLimits !== false
                      ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                  }`}
                >
                  Joint Limits: {proceduralToggles.jointLimits !== false ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setProceduralToggles((prev) => ({
                      ...prev,
                      handIK: !prev.handIK,
                    }));
                  }}
                  className={`py-1.5 px-2 rounded-lg border font-semibold transition-colors ${
                    proceduralToggles.handIK
                      ? 'bg-sky-500/20 border-sky-400/55 text-sky-200'
                      : 'bg-[#0B1528] border-white/15 text-slate-400'
                  }`}
                >
                  Hand IK: {proceduralToggles.handIK ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setShowBoneRotationsOverlay((v) => !v);
                  }}
                  className={`py-1.5 px-2 rounded-lg border font-semibold transition-colors ${
                    showBoneRotationsOverlay
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-[#0B1528] border-white/15 text-slate-300 hover:text-white'
                  }`}
                >
                  Show Bone Rotations: {showBoneRotationsOverlay ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setProceduralToggles((prev) => ({
                      ...prev,
                      debugLogBoneRotations: !prev.debugLogBoneRotations,
                    }));
                  }}
                  className={`py-1.5 px-2 rounded-lg border font-semibold transition-colors ${
                    proceduralToggles.debugLogBoneRotations
                      ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                      : 'bg-[#0B1528] border-white/15 text-slate-400 hover:text-white'
                  }`}
                  title="Logs per-frame hand/forearm/upper-arm local degrees to browser console and flags limit violations"
                >
                  Console Log: {proceduralToggles.debugLogBoneRotations ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Quick Keyframe Action Strip (Idle · Ready · Spike · Set · Dig · Dive · Block · Media · Rally Sim) */}
            <div className="space-y-2 pt-0.5">
              <div className="grid grid-cols-5 sm:grid-cols-9 gap-1 p-1 bg-[#070E1C] rounded-xl border border-white/10">
                {QUICK_ACTION_CLIPS.map((clipBtn) => {
                  const isActive = !simulateRallyBridge && activeClipId === clipBtn.id;
                  return (
                    <button
                      key={clipBtn.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setSimulateRallyBridge(false);
                        setScrubProgress(null);
                        setAnimateClip(true);
                        setActiveClipId(clipBtn.id);
                        setReplayNonce((n) => n + 1);
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {clipBtn.shortLabel}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setScrubProgress(null);
                    setAnimateClip(true);
                    setCameraFraming('full');
                    setSimulateRallyBridge((v) => !v);
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    simulateRallyBridge
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-emerald-300 hover:text-emerald-200'
                  }`}
                  title="Simulate live match state transitions (Serve -> Ready -> Dig -> Set -> Spike -> Celebrate)"
                >
                  Rally Sim
                </button>
              </div>

              {/* Debug Toggles (Action Label · Skeleton · Wireframe) + Automatic / Manual LOD Selector */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 p-1.5 bg-[#070E1C] rounded-xl border border-white/10 text-[11px]">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setShowActionDebugLabel((v) => !v);
                    }}
                    className={`px-2 py-1 rounded-lg font-semibold border transition-colors ${
                      showActionDebugLabel
                        ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                        : 'bg-[#0B1528] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Action Label
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setShowSkeleton((v) => !v);
                    }}
                    className={`px-2 py-1 rounded-lg font-semibold border transition-colors ${
                      showSkeleton
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-[#0B1528] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    Skeleton
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setShowWireframe((v) => !v);
                    }}
                    className={`px-2 py-1 rounded-lg font-semibold border transition-colors ${
                      showWireframe
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-[#0B1528] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    Wireframe
                  </button>
                </div>

                <div className="flex items-center gap-1 bg-[#0B1528] p-0.5 rounded-lg border border-white/10 font-mono-tabular">
                  {(
                    [
                      ['auto', 'Auto LOD'],
                      [0, 'LOD0'],
                      [1, 'LOD1'],
                      [2, 'LOD2'],
                    ] as const
                  ).map(([lvl, text]) => (
                    <button
                      key={String(lvl)}
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setLodMode(lvl);
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                        lodMode === lvl
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Verified Unified SkinnedMesh, LOD, Draw Calls & AnimationMixer Metrics */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] font-mono-tabular text-slate-300">
              <div>
                <span className="text-sky-300 font-semibold">
                  {rigStats.triangles.toLocaleString()}
                </span>{' '}
                tris ·{' '}
                <span className="text-emerald-300 font-semibold">
                  {rigStats.meshes} SkinnedMeshes
                </span>{' '}
                (merged from {rigStats.originalMeshes ?? 16}) ·{' '}
                <span className="text-sky-200">{rigStats.drawCalls ?? 4} draws</span> ·{' '}
                <span className="text-amber-300 font-semibold">{rigStats.bones ?? 53}</span> bones
              </div>
              <div>
                Action:{' '}
                <span className="text-emerald-300 font-semibold">
                  {animDiag?.currentAction ?? activeClipId}
                </span>{' '}
                ({animDiag ? `${animDiag.clipTime.toFixed(2)}s/${animDiag.clipDuration.toFixed(2)}s` : 'ready'})
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (6 Cols): Realism Test Checklist, Uniform/Gear Customization, Animation Controller & Pipeline */}
        <div className="lg:col-span-6 bg-[#0B1528] border border-sky-400/25 rounded-2xl p-4 sm:p-5 space-y-5">
          {/* 5-Tab Navigation (Includes 3D Spectators Demonstration Section!) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-[#070E1C] rounded-xl border border-white/10">
            {(
              [
                ['REALISM_INSPECTOR', 'verified', 'Player Check'],
                ['UNIFORM_GEAR', 'checkroom', 'Kit & Shoes'],
                ['SKELETAL_POSES', 'accessibility_new', 'Rig & Clips'],
                ['CROWD_SHOWCASE', 'groups', '3D Crowd'],
                ['ASSET_PIPELINE', 'view_in_ar', 'GLB Tools'],
              ] as const
            ).map(([tabKey, icon, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setStudioTab(tabKey);
                }}
                className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                  studioTab === tabKey
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MaterialIcon name={icon} className="text-[15px]" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: DEMONSTRATION PLAYER REALISM INSPECTOR */}
          {studioTab === 'REALISM_INSPECTOR' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-xl bg-[#070E1C] border border-sky-400/25 space-y-2">
                <div className="text-xs font-semibold text-white">
                  SV.League / FIVB Pro Athlete #6 — Sculpted MakeHuman GLB Architecture
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Crafted from MakeHuman HM08 sculpted human anatomy into a binary{' '}
                  <span className="text-sky-300 font-mono-tabular">.glb</span> model loaded via{' '}
                  <span className="text-sky-300 font-mono-tabular">GLTFLoader</span>: sleek pulled-back
                  pro hair + contoured 3D beard, electric-blue diagonal-slash #6 kit, white crew socks,
                  coral-orange 3-stripe court shoes, and Mikasa-style volleyball on hip.
                </p>
              </div>

              {/* 1-Click Guided Anatomy & Uniform Inspection Checkpoints */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-white block">
                  Click Any Checkpoint to Inspect in 3D
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        title: '1. Media-Day Portrait (#6 + Ball)',
                        detail: '1.99m pro athlete cradling yellow/blue volleyball on right hip',
                        framing: 'full' as ShowcaseCameraFraming,
                        angle: 'front' as ShowcaseViewAngle,
                        clip: 'media_portrait' as VolleyballClipId,
                      },
                      {
                        title: '2. Face, Slicked Hair & 3D Beard',
                        detail: 'Wet cornea + iris eyes, 3D brows/lashes, jawline beard & man-bun',
                        framing: 'face' as ShowcaseCameraFraming,
                        angle: 'front' as ShowcaseViewAngle,
                        clip: 'media_portrait' as VolleyballClipId,
                      },
                      {
                        title: '3. Sublimated #6 Jersey & Chevrons',
                        detail: 'Electric-blue diagonal slashes, neon-volt pinstripes & shoulder chevrons',
                        framing: 'upper' as ShowcaseCameraFraming,
                        angle: 'front' as ShowcaseViewAngle,
                        clip: 'media_portrait' as VolleyballClipId,
                      },
                      {
                        title: '4. 5-Fingered Hands & Forearms',
                        detail: 'Articulated thumb, index, middle, ring & pinky phalanges + tattoo detail',
                        framing: 'hands' as ShowcaseCameraFraming,
                        angle: 'three_quarter' as ShowcaseViewAngle,
                        clip: 'idle' as VolleyballClipId,
                      },
                      {
                        title: '5. Fitted Back Kit (#6 KOVACEVIC)',
                        detail: 'Tailored 3D garment mesh with normal-mapped fabric folds & back number',
                        framing: 'upper' as ShowcaseCameraFraming,
                        angle: 'back' as ShowcaseViewAngle,
                        clip: 'idle' as VolleyballClipId,
                      },
                      {
                        title: '6. Coral 3-Stripe Court Shoes & Socks',
                        detail: 'Neon coral-orange volleyball shoes, 3 white stripes, EVA heel & crew socks',
                        framing: 'shoes' as ShowcaseCameraFraming,
                        angle: 'three_quarter' as ShowcaseViewAngle,
                        clip: 'media_portrait' as VolleyballClipId,
                      },
                    ]
                  ).map((cp) => (
                    <button
                      key={cp.title}
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setAutoRotate360(false);
                        setSimulateRallyBridge(false);
                        setScrubProgress(null);
                        setActivePose(PoseState.IDLE);
                        setActiveClipId(cp.clip);
                        setCameraFraming(cp.framing);
                        setViewAngle(cp.angle);
                      }}
                      className="p-3 rounded-xl bg-[#070E1C] hover:bg-[#0F1E3A] border border-white/10 hover:border-sky-400/50 text-left transition-colors space-y-1"
                    >
                      <div className="text-xs font-semibold text-sky-200">{cp.title}</div>
                      <div className="text-[11px] text-slate-400 leading-snug">{cp.detail}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick 3D Hair, Beard & Stature Toggles on the GLB */}
              <div className="space-y-3 bg-[#070E1C] border border-white/10 rounded-xl p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">3D Sculpted Hairstyle & Facial Grooming</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCameraFraming('face');
                      setViewAngle('front');
                    }}
                    className="text-[11px] text-sky-300 hover:text-sky-200"
                  >
                    Focus Face
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setHairVariant('slicked_bun');
                    }}
                    className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      hairVariant === 'slicked_bun'
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-[#0B1528] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    Slicked Bun
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setHairVariant('curly_crop');
                    }}
                    className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      hairVariant === 'curly_crop'
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-[#0B1528] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    Curly Taper
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setHairVariant('textured_short');
                    }}
                    className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      hairVariant === 'textured_short'
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-[#0B1528] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    Short Crop
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMenuClick();
                      setShowBeard((b) => !b);
                      setCameraFraming('face');
                    }}
                    className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      showBeard
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-[#0B1528] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {showBeard ? 'Beard: ON' : 'Clean Shaven'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="block space-y-1 text-xs font-mono-tabular">
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-300">Athlete Height</span>
                      <span className="text-sky-300">{activeAthlete.heightMeters.toFixed(2)}m</span>
                    </div>
                    <input
                      type="range"
                      min={1.78}
                      max={2.1}
                      step={0.01}
                      value={activeAthlete.heightMeters}
                      onChange={(e) => mutateCareerAthlete({ heightMeters: Number(e.target.value) })}
                      className="w-full accent-sky-400"
                    />
                  </label>

                  <label className="block space-y-1 text-xs font-mono-tabular">
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-300">Muscular Build Morph</span>
                      <span className="text-amber-300">{activeAthlete.buildScale.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.94}
                      max={1.14}
                      step={0.01}
                      value={activeAthlete.buildScale}
                      onChange={(e) => mutateCareerAthlete({ buildScale: Number(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FITTED 3D VOLLEYBALL UNIFORM & PROTECTIVE GEAR */}
          {studioTab === 'UNIFORM_GEAR' && (
            <div className="space-y-5">
              {/* Toggle between Default Baked #17 MOREAU GLB Kit vs Custom Club Kit Overlay */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#070E1C] rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setUseCustomKitOverlay(false);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    !useCustomKitOverlay
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Flagship #6 SV.League Kit (GLB Baked)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setUseCustomKitOverlay(true);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    useCustomKitOverlay
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Custom Club Kit ({baseTeam.shortCode})
                </button>
              </div>

              {/* 3D Garment Equipment Toggles */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setShowArmSleeve((v) => !v);
                    setCameraFraming('upper');
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    showArmSleeve
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                      : 'bg-[#070E1C] border-white/10 text-slate-400'
                  }`}
                >
                  <div className="text-xs font-semibold">3D Compression Arm Sleeve</div>
                  <div className="text-[11px] font-mono-tabular text-emerald-300 mt-0.5">
                    {showArmSleeve ? 'LEFT LEAD ARM EQUIPPED' : 'BARE ARMS'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    setShowKneePads((v) => !v);
                    setCameraFraming('shoes');
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    showKneePads
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                      : 'bg-[#070E1C] border-white/10 text-slate-400'
                  }`}
                >
                  <div className="text-xs font-semibold">3D Molded Volleyball Knee Pads</div>
                  <div className="text-[11px] font-mono-tabular text-emerald-300 mt-0.5">
                    {showKneePads ? 'EQUIPPED' : 'HIDDEN'}
                  </div>
                </button>
              </div>

              {/* Custom Club Kit Editor */}
              <div className="bg-[#070E1C] border border-white/10 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <JerseyKitPreviewSvg
                      kit={resolvedPreviewKit}
                      number={careerAthlete.jerseyNumber}
                      isLibero={careerAthlete.role === PlayerRole.LIBERO}
                      size={56}
                    />
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Custom Jersey Surname, Number & Team Colors
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Dynamically re-textures the fitted 3D GLB jersey & shorts meshes
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-400">First Name</span>
                    <input
                      type="text"
                      maxLength={14}
                      value={careerAthlete.firstName}
                      onChange={(e) => {
                        setUseCustomKitOverlay(true);
                        mutateCareerAthlete({ firstName: e.target.value });
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1528] border border-white/15 text-white outline-none focus:border-sky-400"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Jersey Surname</span>
                    <input
                      type="text"
                      maxLength={12}
                      value={careerAthlete.lastName}
                      onChange={(e) => {
                        setUseCustomKitOverlay(true);
                        mutateCareerAthlete({ lastName: e.target.value });
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1528] border border-white/15 text-white outline-none focus:border-sky-400"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Jersey #</span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={careerAthlete.jerseyNumber}
                      onChange={(e) => {
                        setUseCustomKitOverlay(true);
                        mutateCareerAthlete({
                          jerseyNumber: Math.max(1, Math.min(99, Number(e.target.value) || 1)),
                        });
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1528] border border-white/15 text-white text-center font-mono-tabular outline-none focus:border-sky-400"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {UNIFORM_VARIANT_CATALOG.map((uv) => {
                    const active = useCustomKitOverlay && activeKitVariant === uv.id;
                    return (
                      <button
                        key={uv.id}
                        type="button"
                        onClick={() => {
                          setUseCustomKitOverlay(true);
                          setCameraFraming('upper');
                          mutateCareerAthlete({ uniformVariant: uv.id });
                        }}
                        className={`p-2 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-sky-500 text-slate-950 border-sky-300 font-semibold'
                            : 'bg-[#0B1528] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs">{uv.label}</div>
                        <div className={`text-[10px] ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                          {uv.id === 'TOURNAMENT' && goldKitUnlocked ? 'Gold Edition' : uv.id}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  {(
                    [
                      ['primary', 'Jersey Primary'],
                      ['secondary', 'Collar & Trim'],
                      ['shorts', 'Shorts'],
                    ] as const
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="p-2 rounded-lg bg-[#0B1528] border border-white/10 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="text-[11px] text-slate-300 truncate">{label}</span>
                      <input
                        type="color"
                        value={baseClubKit[field]}
                        onChange={(e) => mutateClubKit({ [field]: e.target.value })}
                        className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 shrink-0"
                      />
                    </label>
                  ))}
                </div>

                <div className="hidden">
                  {ARM_SLEEVE_CATALOG.length}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: GLTF ANIMATION CONTROLLER — DATA-DRIVEN ACTIONS, REALISM SLIDER & DIAGNOSTICS */}
          {studioTab === 'SKELETAL_POSES' && (
            <div className="space-y-4">
              {/* Animation Dropdown, Speed Slider (0.5x-1.5x), Loop Toggle & Rally State Bridge */}
              <div className="bg-[#070E1C] border border-sky-400/25 rounded-xl p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                  {/* Animation Dropdown */}
                  <label className="sm:col-span-5 space-y-1 text-xs">
                    <span className="text-slate-400 block">Animation Action (VolleyAction)</span>
                    <select
                      value={activeClipId}
                      onChange={(e) => {
                        const chosen = e.target.value as VolleyballClipId;
                        soundEngine.playMenuClick();
                        setSimulateRallyBridge(false);
                        setScrubProgress(null);
                        setAnimateClip(true);
                        setActiveClipId(chosen);
                        setReplayNonce((n) => n + 1);
                        setActivePose(VOLLEYBALL_CLIP_CATALOG[chosen]?.mappedStates[0] ?? PoseState.IDLE);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1528] border border-white/15 text-sky-200 font-mono-tabular text-xs outline-none focus:border-sky-400"
                    >
                      {ALL_VOLLEY_ACTIONS.map((act) => (
                        <option key={act} value={act}>
                          {act} — {VOLLEYBALL_CLIP_CATALOG[act].label.split('—')[1]?.trim() ?? act}
                        </option>
                      ))}
                      <option value="media_portrait">
                        media_portrait — Ball on Hip (#6)
                      </option>
                    </select>
                  </label>

                  {/* Speed Slider 0.5x - 1.5x */}
                  <label className="sm:col-span-4 space-y-1 text-xs font-mono-tabular">
                    <div className="flex items-center justify-between">
                      <span className="font-sans text-slate-400">Speed (0.5x–1.5x)</span>
                      <span className="text-sky-300 font-semibold">{playbackSpeed.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.05}
                      value={playbackSpeed}
                      onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                      className="w-full accent-sky-400"
                    />
                  </label>

                  {/* Loop Toggle + Replay Once */}
                  <div className="sm:col-span-3 flex items-center gap-1.5 pt-3 sm:pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setLoopClip((v) => !v);
                        setReplayNonce((n) => n + 1);
                      }}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                        loopClip
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-[#0B1528] border-white/15 text-amber-300'
                      }`}
                      title="When Loop is OFF, one-shot actions play once and return to 'ready' (in rally) or 'idle'"
                    >
                      {loopClip ? 'Loop: ON' : 'One-Shot'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setSimulateRallyBridge(false);
                        setScrubProgress(null);
                        setAnimateClip(true);
                        setReplayNonce((n) => n + 1);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-[#0B1528] hover:bg-[#132548] border border-white/15 text-xs font-semibold text-sky-300"
                      title="Trigger selected clip from frame 0"
                    >
                      Replay
                    </button>
                  </div>
                </div>

                {/* Play/Pause, One-Shot Return Mode & Live Rally Bridge */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setScrubProgress(null);
                        setAnimateClip((a) => !a);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                        animateClip && scrubProgress === null
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0B1528] text-slate-200 border border-white/15'
                      }`}
                    >
                      <MaterialIcon
                        name={animateClip && scrubProgress === null ? 'pause' : 'play_arrow'}
                        className="text-[15px]"
                      />
                      <span>{animateClip && scrubProgress === null ? 'Playing' : 'Paused'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setProceduralToggles((prev) => ({ ...prev, inRally: !prev.inRally }));
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0B1528] border border-white/15 text-[11px] font-mono-tabular text-slate-300 hover:text-white"
                      title="Controls whether one-shot actions return to 'ready' (in rally) or 'idle' (between points)"
                    >
                      Return → {proceduralToggles.inRally ? 'ready' : 'idle'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setScrubProgress(null);
                        setAnimateClip(true);
                        setCameraFraming('full');
                        setSimulateRallyBridge((s) => !s);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        simulateRallyBridge
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#0B1528] text-emerald-300 border border-emerald-400/35 hover:border-emerald-300'
                      }`}
                    >
                      {simulateRallyBridge ? 'Live Rally Bridge: ON' : 'Simulate Rally Bridge'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => animClipInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0B1528] hover:bg-[#132548] border border-sky-400/35 text-[11px] font-semibold text-sky-200"
                    title="Load external .glb animation clips and retarget onto the unified skeleton"
                  >
                    + Load Anim .GLB
                  </button>
                </div>

                {/* Normalized Keyframe Timeline Scrubber */}
                {!simulateRallyBridge && (
                  <label className="block space-y-1 text-xs font-mono-tabular">
                    <div className="flex items-center justify-between">
                      <span className="font-sans text-slate-300">
                        Scrub Keyframe Timeline ({activeClipId})
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-sky-300">
                          {Math.round(
                            (scrubProgress ?? animDiag?.normalizedProgress ?? 0) * 100
                          )}
                          %
                        </span>
                        {scrubProgress !== null && (
                          <button
                            type="button"
                            onClick={() => {
                              setScrubProgress(null);
                              setAnimateClip(true);
                            }}
                            className="text-[10px] text-amber-300 hover:underline font-sans"
                          >
                            Resume
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(
                        (scrubProgress ?? animDiag?.normalizedProgress ?? 0) * 100
                      )}
                      onChange={(e) => {
                        setSimulateRallyBridge(false);
                        setScrubProgress(Number(e.target.value) / 100);
                      }}
                      className="w-full accent-sky-400"
                    />
                  </label>
                )}
              </div>

              {/* Realism Slider (0-100%) & Toggleable Procedural Athlete Layers */}
              <div className="bg-[#070E1C] border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <label className="block space-y-1 text-xs font-mono-tabular">
                  <div className="flex items-center justify-between">
                    <span className="font-sans font-semibold text-white">
                      Athlete Realism Layer Intensity (0–100%)
                    </span>
                    <span className="text-amber-300 font-semibold">{realismPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={realismPercent}
                    onChange={(e) => setRealismPercent(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                  {(
                    [
                      ['jointLimits', 'Joint Limits'],
                      ['handIK', 'Hand IK (Ball/Net)'],
                      ['breathing', 'Breathing'],
                      ['weightAndPosture', 'Weight & Squash'],
                      ['headLookAt', 'Head Look-At'],
                      ['torsoLean', 'Torso Lean'],
                      ['rootMotion', 'Foot Plant'],
                      ['secondaryMotion', 'Hair & Morphs'],
                      ['reactionDelay', '80–200ms Delay'],
                      ['debugLogBoneRotations', 'Console Bone Log'],
                    ] as const
                  ).map(([cfgKey, label]) => {
                    const enabled = Boolean(proceduralToggles[cfgKey]);
                    return (
                      <button
                        key={cfgKey}
                        type="button"
                        onClick={() => {
                          soundEngine.playMenuClick();
                          setProceduralToggles((prev) => ({
                            ...prev,
                            [cfgKey]: !prev[cfgKey],
                          }));
                        }}
                        className={`py-1.5 px-2 rounded-lg border text-left font-medium transition-colors truncate ${
                          enabled
                            ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                            : 'bg-[#0B1528] border-white/10 text-slate-400'
                        }`}
                      >
                        {enabled ? '✓ ' : '○ '}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Readable Skeleton, Mesh Merge, LOD & Missing-Clip Diagnostics Panel */}
              <div className="bg-[#070E1C] border border-white/10 rounded-xl p-3 space-y-2 text-[11px] font-mono-tabular">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-sans font-semibold text-white">
                    Rig &amp; Animation Diagnostics
                  </span>
                  <span className="text-emerald-300">
                    LOD{rigStats.activeLOD ?? 0} · {rigStats.meshes} Merged SkinnedMeshes ·{' '}
                    {rigStats.drawCalls ?? 4} Draw Calls
                  </span>
                </div>

                {rigStats.lodTriangles && (
                  <div className="text-slate-400">
                    LOD Budgets: LOD0={rigStats.lodTriangles[0].toLocaleString()} · LOD1=
                    {rigStats.lodTriangles[1].toLocaleString()} · LOD2=
                    {rigStats.lodTriangles[2].toLocaleString()} tris
                  </div>
                )}

                {externalAnimNames.length > 0 && (
                  <div className="text-sky-300">
                    External Anim .GLBs: {externalAnimNames.join(', ')}
                  </div>
                )}

                {(() => {
                  const missing = animDiag?.missingClips ?? [];
                  const loaderClipNotes = rigStats.diagnostics?.missingClipWarnings ?? [];
                  const unmatched = rigStats.diagnostics?.unmatchedBones ?? [];
                  const skelWarns = rigStats.diagnostics?.skeletonWarnings ?? [];
                  if (
                    missing.length === 0 &&
                    loaderClipNotes.length === 0 &&
                    unmatched.length === 0 &&
                    skelWarns.length === 0
                  ) {
                    return (
                      <div className="text-emerald-300">
                        ✓ Zero skeleton/bone mismatches · All 13 VolleyActions resolved cleanly
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-1 text-amber-200">
                      {loaderClipNotes.map((note, idx) => (
                        <div key={`clipnote-${idx}`}>• {note}</div>
                      ))}
                      {missing.length > 0 && (
                        <div>• Missing clip fallbacks (→ idle): {missing.join(', ')}</div>
                      )}
                      {unmatched.length > 0 && (
                        <div>• Unmatched rig bones: {unmatched.join(', ')}</div>
                      )}
                      {skelWarns.map((w, idx) => (
                        <div key={idx}>• {w}</div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Complete 14-Clip Volleyball Action Catalog */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
                {ORDERED_VOLLEYBALL_CLIP_IDS.map((clipId) => {
                  const meta = VOLLEYBALL_CLIP_CATALOG[clipId];
                  const selected = !simulateRallyBridge && activeClipId === clipId;
                  return (
                    <button
                      key={clipId}
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setSimulateRallyBridge(false);
                        setScrubProgress(null);
                        setAnimateClip(true);
                        setActiveClipId(clipId);
                        setReplayNonce((n) => n + 1);
                        setActivePose(meta.mappedStates[0] ?? PoseState.IDLE);
                        setCameraFraming('full');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'bg-sky-500 text-slate-950 border-sky-300 font-semibold'
                          : 'bg-[#070E1C] text-slate-200 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs truncate">{meta.label}</span>
                        <span
                          className={`text-[10px] font-mono-tabular shrink-0 ${
                            selected ? 'text-slate-900' : 'text-sky-300'
                          }`}
                        >
                          {meta.duration.toFixed(2)}s
                        </span>
                      </div>
                      <div
                        className={`text-[10px] font-mono-tabular mt-0.5 truncate ${
                          selected ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {meta.loop === 'ONCE' ? 'One-Shot' : 'Loop'} → &apos;{meta.id}&apos;
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: SCULPTED 3D STADIUM SPECTATOR SECTION DEMONSTRATION */}
          {studioTab === 'CROWD_SHOWCASE' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#070E1C] border border-sky-400/25 space-y-1.5">
                <div className="text-xs font-semibold text-white">
                  3D Human Stadium Spectators — MakeHuman GLB Pack + Event Intelligence
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Every grandstand section renders sculpted 3D human meshes from{' '}
                  <span className="text-sky-300 font-mono-tabular">/models/stadium_spectators_pack.glb</span>{' '}
                  with distinct faces, 3D hairstyles &amp; supporter caps, jerseys/polos, bare human arms,
                  scarves, waving flags, courtside camera operators, timeout cheer performers, and a live
                  Giant Stadium Jumbotron.
                </p>
              </div>

              <StadiumCrowdPreview3D
                arenaId={ArenaId.METRO_DOME}
                graphicsPreset={save.settings.graphicsPreset}
                highContrastLines={save.settings.highContrastLines}
                defaultCameraAngle="SPECTATOR_CLOSEUP"
                className="h-[400px]"
              />
            </div>
          )}

          {/* TAB 5: MAKEHUMAN / BLENDER / READY PLAYER ME GLTF WORKFLOW */}
          {studioTab === 'ASSET_PIPELINE' && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-[#070E1C] border border-sky-400/25 space-y-2.5">
                <div className="font-semibold text-white">
                  Supported Professional 3D Character Asset Workflow (GLB / GLTF 2.0)
                </div>
                <p className="text-slate-300 leading-relaxed">
                  The character renderer loads binary <span className="text-sky-300 font-mono-tabular">.glb</span>{' '}
                  humanoid models via Three.js <span className="text-sky-300 font-mono-tabular">GLTFLoader</span>{' '}
                  and automatically maps MakeHuman GameEngine, Blender Rigify, Mixamo, and Ready Player Me
                  humanoid skeletons.
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    tool: '1. MakeHuman / MPFB2 (Built-In Flagship Source)',
                    desc: 'Used to build /models/pro_volleyball_demo_player.glb (CC0 HM08 sculpted base mesh + athletic male morph targets + GameEngine 53-bone weights + fitted 3D volleyball uniform).',
                  },
                  {
                    tool: '2. Blender (.blend -> Export glTF 2.0 .glb)',
                    desc: 'Download the active .GLB above, customize sculpt/cloth/rig in Blender, and export with Include: Selected Objects, Mesh: Apply Modifiers + Skinning, Format: glTF Binary (.glb).',
                  },
                  {
                    tool: '3. Ready Player Me / Custom Humanoid Avatars',
                    desc: 'Export any full-body humanoid .glb avatar and click "Import .GLB / .GLTF" in the top bar to preview and animate it immediately on the turntable.',
                  },
                ].map((row) => (
                  <div
                    key={row.tool}
                    className="p-3.5 rounded-xl bg-[#070E1C] border border-white/10 space-y-1"
                  >
                    <div className="font-semibold text-amber-300">{row.tool}</div>
                    <div className="text-slate-400 leading-relaxed">{row.desc}</div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <MaterialIcon name="upload_file" className="text-[17px]" />
                  <span>Import Custom .GLB / .GLTF</span>
                </button>

                <button
                  type="button"
                  onClick={() => animClipInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-xl bg-[#070E1C] hover:bg-[#10203D] border border-sky-400/35 text-sky-200 font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <MaterialIcon name="animation" className="text-[17px]" />
                  <span>Attach Animation .GLB</span>
                </button>

                <a
                  href={resolveAthleteGlbUrl(activeAthlete.gender)}
                  download={
                    activeAthlete.gender === 'FEMALE'
                      ? 'pro_volleyball_female_player.glb'
                      : 'pro_volleyball_demo_player.glb'
                  }
                  className="px-4 py-2.5 rounded-xl bg-[#070E1C] hover:bg-[#10203D] border border-white/15 text-slate-200 font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <MaterialIcon name="download" className="text-[17px] text-sky-300" />
                  <span>Download Demo Player .GLB</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
