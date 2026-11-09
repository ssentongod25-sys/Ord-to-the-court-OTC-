import * as THREE from 'three';
import { AthleteSpec, KitColors, PlayerRole } from '../engine/Types';
import { getActionSpeed, mapMatchEventToAction } from './animationMap';
import {
  GameStateAnimationInput,
  GLTFAnimationController,
} from './GLTFAnimationController';
import {
  GLTFCharacterInstance,
  GLTFCustomizationOptions,
  GLTFHairVariant,
  loadGLTFVolleyballCharacter,
  mapAthleteHairToGLTFVariant as mapGenderHairVariant,
  resolveAthleteGlbUrl,
} from './GLTFCharacterLoader';

export interface CourtGLTFPlayerActor {
  root: THREE.Group;
  spec: AthleteSpec;
  teamIndex: 0 | 1;
  activeRing: THREE.Mesh;
  mineRing: THREE.Sprite;
  roleHaloRing: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  getGLTFInstance: () => GLTFCharacterInstance | null;
  getController: () => GLTFAnimationController | null;
  syncKitAndLibero: (isLiberoOnCourt: boolean) => void;
  triggerMatchEvent: (eventName: string, immediate?: boolean) => void;
  updateAnimation: (
    state: GameStateAnimationInput,
    dt: number,
    cameraWorldPos?: THREE.Vector3,
    netHeightMeters?: number
  ) => void;
  dispose: () => void;
}

let _sharedMineTexture: THREE.CanvasTexture | null = null;
let _sharedShadowTexture: THREE.CanvasTexture | null = null;

function getSharedMineCalloutTexture(): THREE.CanvasTexture {
  if (_sharedMineTexture) return _sharedMineTexture;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 88;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 88);

  ctx.fillStyle = 'rgba(11, 23, 46, 0.88)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 68, 34);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 32px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MINE!', 128, 46);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _sharedMineTexture = tex;
  return tex;
}

function getSharedContactShadowTexture(): THREE.CanvasTexture {
  if (_sharedShadowTexture) return _sharedShadowTexture;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(4, 9, 20, 0.46)');
  grad.addColorStop(0.55, 'rgba(4, 9, 20, 0.20)');
  grad.addColorStop(1, 'rgba(4, 9, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  _sharedShadowTexture = tex;
  return tex;
}

export function mapAthleteHairToGLTFVariant(spec: AthleteSpec): GLTFHairVariant {
  return mapGenderHairVariant(spec.hairStyle, spec.gender);
}

export function buildCustomizationFromAthleteSpec(
  spec: AthleteSpec,
  baseKit: KitColors,
  clubCode: string,
  isLiberoOnCourt: boolean
): GLTFCustomizationOptions {
  // Position-distinct Libero contrast kit silhouette
  const effectiveKit: KitColors = isLiberoOnCourt
    ? {
        ...baseKit,
        primary: baseKit.liberoPrimary || '#f43f5e',
        secondary: baseKit.primary || '#ffffff',
        shorts: baseKit.shorts || '#0f172a',
      }
    : baseKit;

  const isFemale = spec.gender === 'FEMALE';
  const showBeard =
    !isFemale &&
    (spec.facialHair === 'short_boxed_beard' ||
      spec.facialHair === 'goatee' ||
      spec.facialHair === 'athletic_mustache' ||
      spec.facialHair === 'light_stubble' ||
      (spec.facialHair === undefined && spec.jerseyNumber % 2 === 0));

  const showArmSleeve =
    spec.armSleeve !== undefined
      ? spec.armSleeve !== 'none'
      : spec.role === PlayerRole.LIBERO || spec.jerseyNumber % 5 === 1;

  const showKneePads =
    isLiberoOnCourt ||
    spec.role === PlayerRole.LIBERO ||
    spec.role === PlayerRole.DEFENSIVE_SPECIALIST ||
    (spec.kneePads && spec.jerseyNumber % 3 === 0);

  // Position-distinct stature silhouette (MB taller/leaner reach, Libero compact agile base)
  const roleBuildDelta =
    spec.role === PlayerRole.OPPOSITE || spec.role === PlayerRole.OUTSIDE_HITTER
      ? 0.02
      : spec.role === PlayerRole.LIBERO
      ? -0.02
      : 0;

  return {
    gender: spec.gender,
    hairVariant: mapAthleteHairToGLTFVariant(spec),
    hairColorHex: spec.hairHex || '#1e1612',
    showBeard,
    showArmSleeve,
    showKneePads,
    useCustomKitColors: true,
    jerseyNumber: spec.jerseyNumber,
    surname: spec.lastName || 'PRO',
    clubCode: clubCode || 'PRO',
    kit: effectiveKit,
    shoeAccentHex: effectiveKit.shoes || '#ff471a',
    skinTintHex: spec.skinHex || '#e8bda2',
    eyeColorHex: spec.eyeHex,
    facePreset: spec.facePreset,
    faceJawOffset: spec.faceJawOffset,
    faceCheekOffset: spec.faceCheekOffset,
    faceBrowOffset: spec.faceBrowOffset,
    heightMeters: spec.heightMeters || (isFemale ? 1.86 : 1.94),
    buildScale: (spec.buildScale || 1.0) + roleBuildDelta,
  };
}

export function createCourtGLTFPlayerActor(options: {
  spec: AthleteSpec;
  baseKit: KitColors;
  clubCode: string;
  teamIndex: 0 | 1;
  initialIsLibero?: boolean;
  maxAnisotropy?: number;
  isSoftwareGl?: boolean;
}): CourtGLTFPlayerActor {
  const {
    spec,
    baseKit,
    clubCode,
    teamIndex,
    initialIsLibero = false,
    maxAnisotropy = 4,
    isSoftwareGl = false,
  } = options;

  const root = new THREE.Group();
  root.name = `CourtGLTFPlayer_${teamIndex}_${spec.id}`;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Gameplay blob contact shadow disc (Part 7.3: blob shadows in gameplay)
  const shadowGeo = track(new THREE.PlaneGeometry(0.94, 0.94));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: getSharedContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
    })
  );
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.006;
  root.add(shadowDisc);

  const ringColor = teamIndex === 0 ? 0x38bdf8 : 0xfacc15;
  const activeGeo = track(new THREE.RingGeometry(0.44, 0.56, 36));
  const activeMat = track(
    new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  const activeRing = new THREE.Mesh(activeGeo, activeMat);
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.position.y = 0.015;
  activeRing.visible = false;
  root.add(activeRing);

  const roleColor =
    spec.role === PlayerRole.SETTER
      ? 0x38bdf8
      : spec.role === PlayerRole.LIBERO
      ? 0xf43f5e
      : teamIndex === 0
      ? 0x0ea5e9
      : 0xf59e0b;
  const roleGeo = track(new THREE.RingGeometry(0.35, 0.39, 28));
  const roleMat = track(
    new THREE.MeshBasicMaterial({
      color: roleColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: spec.role === PlayerRole.SETTER || spec.role === PlayerRole.LIBERO ? 0.44 : 0.16,
      depthWrite: false,
    })
  );
  const roleHaloRing = new THREE.Mesh(roleGeo, roleMat);
  roleHaloRing.rotation.x = -Math.PI / 2;
  roleHaloRing.position.y = 0.011;
  root.add(roleHaloRing);

  const mineMat = track(
    new THREE.SpriteMaterial({
      map: getSharedMineCalloutTexture(),
      transparent: true,
      depthTest: false,
    })
  );
  const mineRing = new THREE.Sprite(mineMat);
  const hRatio = (spec.heightMeters || 1.94) / 1.95;
  mineRing.scale.set(0.84, 0.28, 1);
  mineRing.position.set(0, 2.26 * hRatio, 0);
  mineRing.visible = false;
  root.add(mineRing);

  let gltfInstance: GLTFCharacterInstance | null = null;
  let disposed = false;
  let currentIsLibero = initialIsLibero;

  loadGLTFVolleyballCharacter(
    resolveAthleteGlbUrl(spec.gender),
    maxAnisotropy,
    false,
    undefined,
    {
      courtGameplayMode: true,
      isSoftwareGl,
      initialLOD: 'auto',
    }
  )
    .then((inst) => {
      if (disposed) {
        inst.dispose();
        return;
      }
      gltfInstance = inst;
      const custom = buildCustomizationFromAthleteSpec(spec, baseKit, clubCode, currentIsLibero);
      inst.applyCustomization(custom);
      inst.animController.setContext({ playerSpec: spec });
      inst.animController.play('idle', { blendTime: 0, force: true });
      root.add(inst.root);
    })
    .catch((err) => {
      console.error(`[CourtGLTFPlayerActor] Failed to load GLB for ${spec.id}:`, err);
    });

  return {
    root,
    spec,
    teamIndex,
    activeRing,
    mineRing,
    roleHaloRing,
    shadowDisc,
    getGLTFInstance: () => gltfInstance,
    getController: () => gltfInstance?.animController ?? null,
    syncKitAndLibero: (isLiberoOnCourt: boolean) => {
      if (currentIsLibero === isLiberoOnCourt) return;
      currentIsLibero = isLiberoOnCourt;
      if (gltfInstance) {
        const custom = buildCustomizationFromAthleteSpec(spec, baseKit, clubCode, currentIsLibero);
        gltfInstance.applyCustomization(custom);
      }
    },
    triggerMatchEvent: (eventName: string, immediate: boolean = false) => {
      if (!gltfInstance) return;
      const action = mapMatchEventToAction(eventName);
      const speed = getActionSpeed(action, spec);
      if (immediate) {
        gltfInstance.animController.play(action, { speed, force: true });
      } else {
        gltfInstance.animController.triggerMatchEvent(eventName, { speed });
      }
    },
    updateAnimation: (
      state: GameStateAnimationInput,
      dt: number,
      cameraWorldPos?: THREE.Vector3,
      netHeightMeters?: number
    ) => {
      const jumpH = Math.max(0, state.y ?? 0);
      const shadowScale = Math.max(0.5, 1 - jumpH * 0.34);
      shadowDisc.scale.setScalar(shadowScale);
      shadowDisc.position.y = -jumpH + 0.006;
      shadowMat.opacity = Math.max(0.22, 0.8 - jumpH * 0.42);

      if (gltfInstance) {
        if (cameraWorldPos) {
          gltfInstance.updateLODByDistance(cameraWorldPos);
        }
        if (netHeightMeters !== undefined) {
          gltfInstance.animController.setContext({ netHeightMeters });
        }
        gltfInstance.animController.syncFromGameState(
          {
            ...state,
            playerSpec: spec,
          },
          dt
        );
      }
    },
    dispose: () => {
      disposed = true;
      if (gltfInstance) {
        gltfInstance.dispose();
        gltfInstance = null;
      }
      disposables.forEach((d) => d.dispose());
    },
  };
}
