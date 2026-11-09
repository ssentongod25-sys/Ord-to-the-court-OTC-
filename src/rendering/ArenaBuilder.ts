import * as THREE from 'three';
import { ArenaId, ArenaSpec, CourtFormat } from '../engine/Types';
import { loadCachedGLTF } from './GLTFCharacterLoader';
import {
  BeachEnvironmentController,
  buildBeachVolleyballEnvironment,
} from '../environment/BeachEnvironmentBuilder';
import { globalWindSystem } from '../environment/WindSystem';

export const DEFAULT_SPECTATORS_PACK_GLB_URL = '/models/stadium_spectators_pack.glb';

export type CrowdReactionMode =
  | 'IDLE_WATCH'
  | 'RALLY_TENSION'
  | 'CLAPPING'
  | 'SPIKE_EXCITEMENT'
  | 'BLOCK_ROAR'
  | 'HOME_CHANT'
  | 'DISAPPOINTMENT'
  | 'TIMEOUT_ENTERTAINMENT'
  | 'MATCH_VICTORY';

export type StadiumSectionKind = 'VIP' | 'HOME_SUPPORTERS' | 'AWAY_SUPPORTERS' | 'GENERAL_BOWL';

export interface CrowdReactionContext {
  ballX?: number;
  ballY?: number;
  ballZ?: number;
  rallyContacts?: number;
  isSetOrMatchPoint?: boolean;
  isTimeout?: boolean;
  isMatchOver?: boolean;
  winningTeamIndex?: 0 | 1 | null;
}

export interface JumbotronBroadcastState {
  homeCode?: string;
  awayCode?: string;
  homePrimaryHex?: string;
  awayPrimaryHex?: string;
  scores?: [number, number];
  setsWon?: [number, number];
  setNumber?: number;
  bannerHeadline?: string;
  lastSpikeKmh?: number;
  featuredPlayerLine?: string;
  isReplay?: boolean;
}

export interface ArenaCrowdBuildOptions {
  homePrimaryHex?: string;
  homeSecondaryHex?: string;
  awayPrimaryHex?: string;
  awaySecondaryHex?: string;
  homeShortCode?: string;
  awayShortCode?: string;
  isSoftwareGl?: boolean;
}

export interface CrowdSectionSummary {
  vipCount: number;
  homeSupportersCount: number;
  awaySupportersCount: number;
  generalBowlCount: number;
  flagsCount: number;
  scarvesCount: number;
}

export interface CrowdSystemController {
  getSpectatorCount: () => number;
  getSectionSummary: () => CrowdSectionSummary;
  getActiveReaction: () => CrowdReactionMode;
  triggerReaction: (
    mode: CrowdReactionMode,
    scoringTeam?: 0 | 1 | null,
    durationSec?: number
  ) => void;
  updateJumbotron: (state: JumbotronBroadcastState) => void;
  update: (elapsedTime: number, dt: number, context?: CrowdReactionContext) => void;
}

function makeHeadlessDataTex(r: number, g: number, b: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a high-resolution procedural 18-panel swirling tri-color volleyball texture.
 */
export function createVolleyballTexture(maxAniso = 1): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeHeadlessDataTex(250, 204, 21);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#1D4ED8';
  for (let i = 0; i < 4; i++) {
    const x0 = i * 128;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + 48, 85, x0 + 80, 170, x0 + 128, 256);
    ctx.lineTo(x0 + 68, 256);
    ctx.bezierCurveTo(x0 + 30, 170, x0 + 10, 85, x0 - 20, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#F8FAFC';
  for (let i = 0; i < 4; i++) {
    const x0 = i * 128 + 42;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + 35, 90, x0 + 55, 165, x0 + 92, 256);
    ctx.lineTo(x0 + 58, 256);
    ctx.bezierCurveTo(x0 + 25, 165, x0 + 5, 90, x0 - 28, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const x0 = i * 64;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + 28, 90, x0 + 44, 165, x0 + 72, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp FIVB 18m x 9m (Indoor) or 16m x 8m (Beach 2v2) court floor texture.
 */
function createCourtFloorTexture(
  arena: ArenaSpec,
  highContrastLines: boolean,
  maxAniso: number,
  courtFormat: CourtFormat
): THREE.Texture {
  if (typeof document === 'undefined') {
    const col = new THREE.Color(arena.courtInnerHex);
    return makeHeadlessDataTex(
      Math.round(col.r * 255),
      Math.round(col.g * 255),
      Math.round(col.b * 255)
    );
  }
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1365;
  const ctx = canvas.getContext('2d')!;

  const pxPerMeterX = canvas.width / 30;
  const pxPerMeterZ = canvas.height / 20;
  const cx = canvas.width / 2;
  const cz = canvas.height / 2;

  const isBeachSand = arena.id === ArenaId.BEACH_PRO || courtFormat === 'BEACH_2V2';
  const courtLengthMeters = courtFormat === 'BEACH_2V2' ? 16 : 18;
  const courtWidthMeters = courtFormat === 'BEACH_2V2' ? 8 : 9;

  if (isBeachSand) {
    const sandGrad = ctx.createRadialGradient(cx, cz, 80, cx, cz, 1150);
    sandGrad.addColorStop(0, '#E8C58E');
    sandGrad.addColorStop(0.65, '#DEC089');
    sandGrad.addColorStop(1, '#CFA56A');
    ctx.fillStyle = sandGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(146, 98, 45, 0.08)';
    ctx.lineWidth = 3;
    for (let y = 8; y < canvas.height; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(canvas.width * 0.33, y + 4, canvas.width * 0.66, y - 4, canvas.width, y);
      ctx.stroke();
    }

    for (let i = 0; i < 4200; i++) {
      const sx = (i * 7919) % 2048;
      const sy = (i * 6271) % 1365;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,230,0.16)' : 'rgba(120,78,34,0.12)';
      ctx.fillRect(sx, sy, 2, 2);
    }

    const courtW = courtLengthMeters * pxPerMeterX;
    const courtH = courtWidthMeters * pxPerMeterZ;

    ctx.fillStyle = 'rgba(255, 245, 224, 0.08)';
    ctx.fillRect(cx - courtW / 2, cz - courtH / 2, courtW, courtH);

    ctx.strokeStyle = highContrastLines ? '#0F172A' : '#1D4ED8';
    ctx.lineWidth = Math.max(6, 0.065 * pxPerMeterX);
    ctx.strokeRect(cx - courtW / 2, cz - courtH / 2, courtW, courtH);

    [
      [cx - courtW / 2, cz - courtH / 2],
      [cx + courtW / 2, cz - courtH / 2],
      [cx - courtW / 2, cz + courtH / 2],
      [cx + courtW / 2, cz + courtH / 2],
    ].forEach(([px, py]) => {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    if (courtFormat === 'INDOOR_6V6') {
      ctx.beginPath();
      ctx.moveTo(cx, cz - courtH / 2);
      ctx.lineTo(cx, cz + courtH / 2);
      ctx.stroke();
      [-3, 3].forEach((xMeters) => {
        const lx = cx + xMeters * pxPerMeterX;
        ctx.beginPath();
        ctx.moveTo(lx, cz - courtH / 2);
        ctx.lineTo(lx, cz + courtH / 2);
        ctx.stroke();
      });
    }
  } else {
    ctx.fillStyle = arena.courtOuterHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 2;
    for (let y = 0; y < canvas.height; y += 18) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    const courtW = courtLengthMeters * pxPerMeterX;
    const courtH = courtWidthMeters * pxPerMeterZ;

    ctx.fillStyle = arena.courtInnerHex;
    ctx.fillRect(cx - courtW / 2, cz - courtH / 2, courtW, courtH);

    ctx.strokeStyle = 'rgba(0,0,0,0.055)';
    ctx.lineWidth = 1.5;
    for (let y = cz - courtH / 2; y <= cz + courtH / 2; y += 12) {
      ctx.beginPath();
      ctx.moveTo(cx - courtW / 2, y);
      ctx.lineTo(cx + courtW / 2, y);
      ctx.stroke();
    }

    const lineW = Math.max(5, 0.055 * pxPerMeterX * (highContrastLines ? 1.45 : 1.0));
    ctx.strokeStyle = highContrastLines ? '#FEF08A' : '#FFFFFF';
    ctx.lineWidth = lineW;

    ctx.strokeRect(cx - courtW / 2, cz - courtH / 2, courtW, courtH);

    ctx.beginPath();
    ctx.moveTo(cx, cz - courtH / 2);
    ctx.lineTo(cx, cz + courtH / 2);
    ctx.stroke();

    [-3, 3].forEach((xMeters) => {
      const lx = cx + xMeters * pxPerMeterX;
      ctx.beginPath();
      ctx.moveTo(lx, cz - courtH / 2);
      ctx.lineTo(lx, cz + courtH / 2);
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([12, 12]);
      ctx.beginPath();
      ctx.moveTo(lx, cz - courtH / 2 - 1.75 * pxPerMeterZ);
      ctx.lineTo(lx, cz - courtH / 2);
      ctx.moveTo(lx, cz + courtH / 2);
      ctx.lineTo(lx, cz + courtH / 2 + 1.75 * pxPerMeterZ);
      ctx.stroke();
      ctx.restore();
    });

    [-courtLengthMeters / 2, courtLengthMeters / 2].forEach((endX) => {
      const ex = cx + endX * pxPerMeterX;
      const dir = endX < 0 ? -1 : 1;
      [courtH / 2, -courtH / 2].forEach((halfZ) => {
        ctx.beginPath();
        ctx.moveTo(ex + dir * 8, cz + halfZ);
        ctx.lineTo(ex + dir * 28, cz + halfZ);
        ctx.stroke();
      });
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createNetMeshTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeHeadlessDataTex(24, 24, 28);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(20, 24, 32, 0.85)';
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(95, 10);
  tex.needsUpdate = true;
  return tex;
}

function createAntennaStripeTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeHeadlessDataTex(220, 38, 38);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#F8FAFC';
    ctx.fillRect(0, i * (256 / 18), 32, 256 / 18 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLedSponsorTexture(
  arenaName: string,
  homeCode: string,
  awayCode: string
): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeHeadlessDataTex(15, 23, 42);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#09152B');
  grad.addColorStop(0.5, '#0F294E');
  grad.addColorStop(1, '#09152B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 128);

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, 1024, 8);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(0, 120, 1024, 8);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 38px "Teko", "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `ORD TO THE COURT (OTC)  ·  ${arenaName.toUpperCase()}  ·  ${homeCode} VS ${awayCode}`,
    512,
    66
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawJumbotronCanvas(
  ctx: CanvasRenderingContext2D,
  arenaName: string,
  homeCode: string,
  awayCode: string,
  homeHex: string,
  awayHex: string,
  state?: JumbotronBroadcastState
): void {
  const scores = state?.scores ?? [0, 0];
  const setsWon = state?.setsWon ?? [0, 0];
  const setNum = state?.setNumber ?? 1;
  const headline =
    state?.bannerHeadline ||
    (state?.isReplay ? 'INSTANT REPLAY · SLOW MOTION' : `${arenaName.toUpperCase()} · LIVE FIVB`);
  const spikeKmh = state?.lastSpikeKmh ?? 0;
  const playerLine =
    state?.featuredPlayerLine ||
    (spikeKmh > 10 ? `LAST ATTACK SPEED: ${Math.round(spikeKmh)} KM/H` : 'MAKE SOME NOISE · PRO SERIES');

  ctx.fillStyle = '#050C1A';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = state?.isReplay ? '#F59E0B' : '#38BDF8';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  // Top Broadcast Header
  ctx.fillStyle = state?.isReplay ? '#451A03' : '#0E2448';
  ctx.fillRect(12, 12, 488, 46);
  ctx.fillStyle = state?.isReplay ? '#FDE047' : '#38BDF8';
  ctx.font = '800 19px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(headline.slice(0, 38).toUpperCase(), 256, 41);

  // Home Team Score Block
  ctx.fillStyle = homeHex;
  ctx.fillRect(26, 72, 184, 118);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText(`${homeCode.slice(0, 3).toUpperCase()} (${setsWon[0]})`, 118, 104);
  ctx.font = '900 58px Teko, Impact, system-ui, sans-serif';
  ctx.fillText(String(scores[0]), 118, 166);

  // Center Set Indicator
  ctx.fillStyle = '#F59E0B';
  ctx.font = '800 20px Inter, system-ui, sans-serif';
  ctx.fillText(`SET ${setNum}`, 256, 126);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 15px Inter, system-ui, sans-serif';
  ctx.fillText('LIVE', 256, 152);

  // Away Team Score Block
  ctx.fillStyle = awayHex;
  ctx.fillRect(302, 72, 184, 118);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText(`${awayCode.slice(0, 3).toUpperCase()} (${setsWon[1]})`, 394, 104);
  ctx.font = '900 58px Teko, Impact, system-ui, sans-serif';
  ctx.fillText(String(scores[1]), 394, 166);

  // Bottom Stats / Telemetry Ticker
  ctx.fillStyle = '#0B1933';
  ctx.fillRect(14, 198, 484, 42);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  ctx.fillText(playerLine.slice(0, 44).toUpperCase(), 256, 224);
}

function createJumbotronScreenController(
  arenaName: string,
  homeCode: string,
  awayCode: string,
  homeHex: string,
  awayHex: string
): {
  texture: THREE.Texture;
  redraw: (state: JumbotronBroadcastState) => void;
} {
  if (typeof document === 'undefined') {
    return {
      texture: makeHeadlessDataTex(14, 30, 58),
      redraw: () => {},
    };
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  drawJumbotronCanvas(ctx, arenaName, homeCode, awayCode, homeHex, awayHex);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  let lastSig = '';

  return {
    texture: tex,
    redraw: (state: JumbotronBroadcastState) => {
      const hCode = state.homeCode ?? homeCode;
      const aCode = state.awayCode ?? awayCode;
      const hHex = state.homePrimaryHex ?? homeHex;
      const aHex = state.awayPrimaryHex ?? awayHex;
      const sig = `${hCode}-${aCode}|${hHex}-${aHex}|${state.scores?.[0] ?? 0}-${state.scores?.[1] ?? 0}|${state.setsWon?.[0] ?? 0}-${state.setsWon?.[1] ?? 0}|${state.setNumber ?? 1}|${state.bannerHeadline ?? ''}|${Math.round(state.lastSpikeKmh ?? 0)}|${state.featuredPlayerLine ?? ''}|${Boolean(state.isReplay)}`;
      if (sig === lastSig) return;
      lastSig = sig;
      drawJumbotronCanvas(ctx, arenaName, hCode, aCode, hHex, aHex, state);
      tex.needsUpdate = true;
    },
  };
}

// ============================================================================
// PRE-ALLOCATED CROWD MATRIX SCRATCH OBJECTS (Zero Per-Frame Heap Allocations)
// ============================================================================

const _crowdDummy = new THREE.Object3D();
_crowdDummy.rotation.order = 'YXZ';
const _armDummy = new THREE.Object3D();
_armDummy.rotation.order = 'YXZ';
const _scarfDummy = new THREE.Object3D();
_scarfDummy.rotation.order = 'YXZ';
const _flagDummy = new THREE.Object3D();
_flagDummy.rotation.order = 'YXZ';

interface SpectatorAgentSeed {
  x: number;
  y: number;
  z: number;
  baseYaw: number;
  section: StadiumSectionKind;
  teamAffiliation: 0 | 1 | -1; // 0 = Home supporter, 1 = Away supporter, -1 = Neutral/International
  scaleW: number;
  scaleH: number;
  phaseOffset: number;
  energyBias: number; // 0.65 (calm family viewer) -> 1.35 (ultra passionate supporter)
  detailTier: 0 | 1; // 0 = near-court articulated arms, 1 = upper-bowl streamlined
  scarfIndex: number; // >=0 if holding supporter scarf
}

interface SupporterFlagSeed {
  x: number;
  y: number;
  z: number;
  yaw: number;
  teamIndex: 0 | 1;
  phase: number;
}

const HUMAN_SKIN_PALETTE = [
  '#F6D5BE',
  '#ECC09E',
  '#DFAA82',
  '#C98E63',
  '#AE7248',
  '#8D5632',
  '#683B21',
  '#492816',
];

const HUMAN_HAIR_HAT_PALETTE = [
  '#141210',
  '#2C1E14',
  '#4A321F',
  '#7C522B',
  '#C89D54',
  '#8C3B28',
  '#52525B',
  '#1E3A8A', // Supporter cap
  '#DC2626', // Supporter cap
  '#F8FAFC', // Sun hat / cap
];

const CASUAL_OUTFIT_PALETTE = [
  '#E2E8F0',
  '#334155',
  '#0284C7',
  '#0D9488',
  '#D97706',
  '#E11D48',
  '#4F46E5',
  '#16A34A',
  '#F8FAFC',
  '#475569',
];

/**
 * Builds the complete 3D Volleyball Arena, Multi-Section Stadium Bowl, Broadcast Props,
 * and GPU-Instanced Event-Reactive 3D Spectator Crowd System.
 */
export function buildArenaGroup(
  arena: ArenaSpec,
  netHeight: number,
  highContrastLines: boolean,
  graphicsPreset: 'low' | 'medium' | 'balanced' | 'high' | 'ultra',
  maxAniso: number,
  courtFormat: CourtFormat = 'INDOOR_6V6',
  crowdOptions?: ArenaCrowdBuildOptions
): {
  group: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
  crowdController: CrowdSystemController;
  beachEnvController?: BeachEnvironmentController;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const homePrimaryHex = crowdOptions?.homePrimaryHex ?? '#0284C7';
  const homeSecondaryHex = crowdOptions?.homeSecondaryHex ?? '#38BDF8';
  const awayPrimaryHex = crowdOptions?.awayPrimaryHex ?? '#DC2626';
  const awaySecondaryHex = crowdOptions?.awaySecondaryHex ?? '#FACC15';
  const homeCode = crowdOptions?.homeShortCode ?? 'HOM';
  const awayCode = crowdOptions?.awayShortCode ?? 'AWY';
  const isSoftwareGl = Boolean(crowdOptions?.isSoftwareGl);

  const isBeachArena = arena.id === ArenaId.BEACH_PRO;
  const isBeachSandSurface = isBeachArena || courtFormat === 'BEACH_2V2';
  const halfCourtZ = courtFormat === 'BEACH_2V2' ? 4.0 : 4.5;
  let beachEnvController: BeachEnvironmentController | undefined;

  // --------------------------------------------------------------------------
  // 1. COURT FLOOR & COASTAL BEACH / INDOOR STADIUM APRON
  // --------------------------------------------------------------------------
  const floorTex = createCourtFloorTexture(arena, highContrastLines, maxAniso, courtFormat);
  disposables.push(floorTex);
  const floorGeo = new THREE.PlaneGeometry(30, 20);
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: floorTex,
    roughness: isBeachSandSurface ? 0.92 : 0.24,
    metalness: isBeachSandSurface ? 0.0 : 0.04,
    clearcoat: isBeachSandSurface ? 0.0 : 0.42,
    clearcoatRoughness: isBeachSandSurface ? 1.0 : 0.28,
  });
  disposables.push(floorGeo, floorMat);

  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  if (isBeachArena) {
    const outerSandGeo = new THREE.PlaneGeometry(130, 110);
    const outerSandMat = new THREE.MeshStandardMaterial({
      color: '#D6B07A',
      roughness: 0.95,
    });
    disposables.push(outerSandGeo, outerSandMat);
    const outerSand = new THREE.Mesh(outerSandGeo, outerSandMat);
    outerSand.rotation.x = -Math.PI / 2;
    outerSand.position.y = -0.015;
    outerSand.receiveShadow = true;
    group.add(outerSand);

    const oceanGeo = new THREE.PlaneGeometry(160, 55);
    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: '#0284C7',
      roughness: 0.16,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    });
    disposables.push(oceanGeo, oceanMat);
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(0, -0.008, -42);
    group.add(oceanMesh);

    const foamGeo = new THREE.PlaneGeometry(160, 2.2);
    const foamMat = new THREE.MeshBasicMaterial({
      color: '#E0F2FE',
      transparent: true,
      opacity: 0.72,
    });
    disposables.push(foamGeo, foamMat);
    const foamMesh = new THREE.Mesh(foamGeo, foamMat);
    foamMesh.rotation.x = -Math.PI / 2;
    foamMesh.position.set(0, 0.002, -14.8);
    group.add(foamMesh);

    const wallGeo = new THREE.BoxGeometry(36, 0.85, 0.45);
    const wallMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.72 });
    disposables.push(wallGeo, wallMat);
    const promenadeWall = new THREE.Mesh(wallGeo, wallMat);
    promenadeWall.position.set(0, 0.42, -12.6);
    promenadeWall.castShadow = true;
    group.add(promenadeWall);

    // Initialize AAA Realistic Beach Environment (Curved Palm Trees with frond wind animation, ocean waves, shoreline foam, footprints, sand particles, referee stand, seagulls)
    beachEnvController = buildBeachVolleyballEnvironment(group, disposables, {
      isSoftwareGl,
    });
  } else {
    const subFloorGeo = new THREE.PlaneGeometry(96, 86);
    const subFloorMat = new THREE.MeshStandardMaterial({
      color: arena.wallHex,
      roughness: 0.9,
      metalness: 0.05,
    });
    disposables.push(subFloorGeo, subFloorMat);
    const subFloor = new THREE.Mesh(subFloorGeo, subFloorMat);
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.y = -0.015;
    group.add(subFloor);
  }

  // --------------------------------------------------------------------------
  // 2. OFFICIAL FIVB NET SYSTEM, PADDED POSTS, ANTENNAS & REFEREE STAND
  // --------------------------------------------------------------------------
  const postMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    metalness: 0.72,
    roughness: 0.25,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: isBeachArena ? '#0284C7' : '#1E3A8A',
    roughness: 0.65,
  });
  const postGeo = new THREE.CylinderGeometry(0.055, 0.055, netHeight + 0.12, 16);
  const padGeo = new THREE.CylinderGeometry(0.095, 0.095, 1.85, 16);
  disposables.push(postMat, padMat, postGeo, padGeo);

  const postZOffset = halfCourtZ + 0.55;
  [-postZOffset, postZOffset].forEach((zPos) => {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(0, (netHeight + 0.12) / 2, zPos);
    post.castShadow = true;
    group.add(post);

    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(0, 0.925, zPos);
    group.add(pad);
  });

  const netSpanWidth = halfCourtZ * 2 + 0.5;
  const netTex = createNetMeshTexture();
  const netGeo = new THREE.PlaneGeometry(netSpanWidth, 1.0);
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  disposables.push(netTex, netGeo, netMat);

  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.rotation.y = Math.PI / 2;
  netMesh.position.set(0, netHeight - 0.5, 0);
  netMesh.castShadow = graphicsPreset !== 'low';
  group.add(netMesh);

  const tapeMat = new THREE.MeshStandardMaterial({
    color: isBeachArena ? '#FACC15' : '#F8FAFC',
    roughness: 0.5,
  });
  const topTapeGeo = new THREE.BoxGeometry(0.045, 0.07, netSpanWidth + 0.1);
  const botTapeGeo = new THREE.BoxGeometry(0.035, 0.05, netSpanWidth + 0.1);
  const sideBandGeo = new THREE.BoxGeometry(0.05, 1.02, 0.055);
  disposables.push(tapeMat, topTapeGeo, botTapeGeo, sideBandGeo);

  const topTape = new THREE.Mesh(topTapeGeo, tapeMat);
  topTape.position.set(0, netHeight - 0.035, 0);
  group.add(topTape);

  const botTape = new THREE.Mesh(botTapeGeo, tapeMat);
  botTape.position.set(0, netHeight - 0.98, 0);
  group.add(botTape);

  [-halfCourtZ, halfCourtZ].forEach((zSide) => {
    const band = new THREE.Mesh(sideBandGeo, tapeMat);
    band.position.set(0, netHeight - 0.5, zSide);
    group.add(band);
  });

  const antTex = createAntennaStripeTexture();
  const antMat = new THREE.MeshStandardMaterial({ map: antTex, roughness: 0.4 });
  const antGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.8, 10);
  disposables.push(antTex, antMat, antGeo);

  [-halfCourtZ, halfCourtZ].forEach((zSide) => {
    const ant = new THREE.Mesh(antGeo, antMat);
    ant.position.set(0, netHeight - 0.1, zSide);
    group.add(ant);
  });

  // Official Referee Stand + 1st Referee Figure (at z = -(halfCourtZ + 0.95))
  const refStandGeo = new THREE.BoxGeometry(0.65, 1.45, 0.65);
  const refPlatformMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7 });
  const refSuitMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.6 });
  const refPantsMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.75 });
  const refSkinMat = new THREE.MeshStandardMaterial({ color: '#D9A17C', roughness: 0.6 });
  const refTorsoGeo = new THREE.CapsuleGeometry(0.14, 0.36, 4, 8);
  const refHeadGeo = new THREE.SphereGeometry(0.1, 10, 10);
  disposables.push(
    refStandGeo,
    refPlatformMat,
    refSuitMat,
    refPantsMat,
    refSkinMat,
    refTorsoGeo,
    refHeadGeo
  );

  const refZ = -(halfCourtZ + 0.95);
  const refStand = new THREE.Mesh(refStandGeo, refPlatformMat);
  refStand.position.set(0, 0.725, refZ);
  refStand.castShadow = true;
  group.add(refStand);

  const refFigure = new THREE.Group();
  refFigure.position.set(0, 1.45, refZ);
  const refLegs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.16), refPantsMat);
  disposables.push(refLegs.geometry);
  refLegs.position.y = 0.36;
  refFigure.add(refLegs);
  const refTorso = new THREE.Mesh(refTorsoGeo, refSuitMat);
  refTorso.position.y = 0.92;
  refFigure.add(refTorso);
  const refHead = new THREE.Mesh(refHeadGeo, refSkinMat);
  refHead.position.y = 1.28;
  refFigure.add(refHead);
  group.add(refFigure);

  // --------------------------------------------------------------------------
  // 3. LED PERIMETER BOARDS, TEAM BENCHES & MEDIA/BROADCAST CAMERA SECTION
  // --------------------------------------------------------------------------
  const ledTex = createLedSponsorTexture(arena.name, homeCode, awayCode);
  const ledMat = new THREE.MeshStandardMaterial({
    map: ledTex,
    emissive: new THREE.Color(arena.courtOuterHex),
    emissiveMap: ledTex,
    emissiveIntensity: isBeachArena ? 0.2 : 0.42,
    roughness: 0.32,
  });
  const longBoardGeo = new THREE.BoxGeometry(24, 0.92, 0.25);
  const endBoardGeo = new THREE.BoxGeometry(0.25, 0.92, 14);
  disposables.push(ledTex, ledMat, longBoardGeo, endBoardGeo);

  const northBoard = new THREE.Mesh(longBoardGeo, ledMat);
  northBoard.position.set(0, 0.46, -9.2);
  northBoard.castShadow = true;
  group.add(northBoard);

  [-14.2, 14.2].forEach((xEnd) => {
    const board = new THREE.Mesh(endBoardGeo, ledMat);
    board.position.set(xEnd, 0.46, 0);
    board.castShadow = true;
    group.add(board);
  });

  // Scorer & Media Broadcast Press Table + Laptop Screens + TV Broadcast Camera Operators
  const tableGeo = new THREE.BoxGeometry(3.4, 0.76, 0.82);
  const seatMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.52 });
  const chairGeo = new THREE.BoxGeometry(0.5, 0.55, 0.5);
  const monitorMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    emissive: new THREE.Color('#38BDF8'),
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const monitorGeo = new THREE.BoxGeometry(0.42, 0.26, 0.04);
  disposables.push(tableGeo, seatMat, chairGeo, monitorMat, monitorGeo);

  const scorerTable = new THREE.Mesh(tableGeo, refPlatformMat);
  scorerTable.position.set(0, 0.38, 8.2);
  group.add(scorerTable);

  [-1.0, 0, 1.0].forEach((mx) => {
    const mon = new THREE.Mesh(monitorGeo, monitorMat);
    mon.position.set(mx, 0.89, 8.12);
    mon.rotation.x = 0.22;
    group.add(mon);
  });

  // Broadcast Tripod TV Cameras + Courtside Camera Operators + Timeout Cheer Squad
  const cheerPerformers: THREE.Group[] = [];
  if (!isBeachArena || arena.spectatorDensity > 0.3) {
    const camBodyGeo = new THREE.BoxGeometry(0.32, 0.26, 0.58);
    const camLensGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.24, 10);
    const tripodPoleGeo = new THREE.CylinderGeometry(0.04, 0.18, 1.25, 8);
    const camDarkMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      metalness: 0.55,
      roughness: 0.35,
    });
    const opVestMat = new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.55 });
    const pomGoldMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      roughness: 0.4,
      metalness: 0.25,
    });
    const pomGeo = new THREE.DodecahedronGeometry(0.11, 0);
    disposables.push(
      camBodyGeo,
      camLensGeo,
      tripodPoleGeo,
      camDarkMat,
      opVestMat,
      pomGoldMat,
      pomGeo
    );

    [
      [-3.4, 8.8, -0.18],
      [3.4, 8.8, 0.18],
    ].forEach(([cxPos, czPos, yawCam]) => {
      const camRig = new THREE.Group();
      camRig.position.set(cxPos, 0, czPos);
      camRig.rotation.y = Math.PI + yawCam;

      const tripod = new THREE.Mesh(tripodPoleGeo, camDarkMat);
      tripod.position.y = 0.625;
      camRig.add(tripod);

      const body = new THREE.Mesh(camBodyGeo, camDarkMat);
      body.position.set(0, 1.34, 0);
      camRig.add(body);

      const lens = new THREE.Mesh(camLensGeo, postMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 1.34, 0.36);
      camRig.add(lens);

      // Broadcast Camera Operator standing behind viewfinder
      const opLegs = new THREE.Mesh(refLegs.geometry, refPantsMat);
      opLegs.position.set(0, 0.38, -0.46);
      camRig.add(opLegs);
      const opTorso = new THREE.Mesh(refTorsoGeo, opVestMat);
      opTorso.position.set(0, 0.96, -0.46);
      camRig.add(opTorso);
      const opHead = new THREE.Mesh(refHeadGeo, refSkinMat);
      opHead.position.set(0, 1.34, -0.44);
      camRig.add(opHead);

      group.add(camRig);
    });

    // Courtside Timeout & Victory Cheer/Entertainment Performers (Corners outside free zone)
    if (!isBeachArena && arena.spectatorDensity >= 0.4) {
      const cheerOutfitMat = new THREE.MeshStandardMaterial({
        color: homePrimaryHex,
        roughness: 0.45,
      });
      disposables.push(cheerOutfitMat);
      [
        [-11.8, -7.8, 0.35],
        [-10.4, -7.8, 0.25],
        [10.4, -7.8, -0.25],
        [11.8, -7.8, -0.35],
      ].forEach(([px, pz, ry]) => {
        const perf = new THREE.Group();
        perf.position.set(px, 0, pz);
        perf.rotation.y = ry;

        const cLegs = new THREE.Mesh(refLegs.geometry, refSkinMat);
        cLegs.position.y = 0.38;
        perf.add(cLegs);
        const cTorso = new THREE.Mesh(refTorsoGeo, cheerOutfitMat);
        cTorso.position.y = 0.95;
        perf.add(cTorso);
        const cHead = new THREE.Mesh(refHeadGeo, refSkinMat);
        cHead.position.y = 1.32;
        perf.add(cHead);

        const pomL = new THREE.Mesh(pomGeo, pomGoldMat);
        pomL.name = 'pom_l';
        pomL.position.set(-0.26, 1.18, 0.14);
        perf.add(pomL);

        const pomR = new THREE.Mesh(pomGeo, pomGoldMat);
        pomR.name = 'pom_r';
        pomR.position.set(0.26, 1.18, 0.14);
        perf.add(pomR);

        cheerPerformers.push(perf);
        group.add(perf);
      });
    }
  }

  // Team Benches
  const chairCount = courtFormat === 'BEACH_2V2' ? 2 : 6;
  [-6.4, 6.4].forEach((benchX, bSideIdx) => {
    const benchSeatMat = new THREE.MeshStandardMaterial({
      color: bSideIdx === 0 ? homePrimaryHex : awayPrimaryHex,
      roughness: 0.5,
    });
    disposables.push(benchSeatMat);

    for (let chairIdx = 0; chairIdx < chairCount; chairIdx++) {
      const chair = new THREE.Mesh(chairGeo, benchSeatMat);
      chair.position.set(benchX + (chairIdx - (chairCount - 1) / 2) * 0.66, 0.275, 8.45);
      group.add(chair);
    }

    if (isBeachArena) {
      const umbPoleGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.55, 10);
      const umbCanopyGeo = new THREE.ConeGeometry(1.45, 0.48, 12);
      disposables.push(umbPoleGeo, umbCanopyGeo);
      const pole = new THREE.Mesh(umbPoleGeo, postMat);
      pole.position.set(benchX, 1.275, 8.65);
      group.add(pole);
      const canopy = new THREE.Mesh(umbCanopyGeo, tapeMat);
      canopy.position.set(benchX, 2.58, 8.65);
      canopy.castShadow = true;
      group.add(canopy);
    }
  });

  // --------------------------------------------------------------------------
  // 4. MULTI-SECTION STADIUM BOWL, VIP SEATING, TUNNELS, STAIRS & RAILINGS
  // --------------------------------------------------------------------------
  const tierMat = new THREE.MeshStandardMaterial({
    color: isBeachArena ? '#E2E8F0' : arena.wallHex,
    roughness: isBeachArena ? 0.65 : 0.84,
    metalness: 0.12,
  });
  const stairMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.72,
  });
  const aisleStripeMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });
  const railingMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    metalness: 0.75,
    roughness: 0.28,
  });
  const tunnelDarkMat = new THREE.MeshBasicMaterial({ color: '#030712' });
  const vipSeatMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.36,
    metalness: 0.15,
  });
  disposables.push(tierMat, stairMat, aisleStripeMat, railingMat, tunnelDarkMat, vipSeatMat);

  const agents: SpectatorAgentSeed[] = [];
  const flagSeeds: SupporterFlagSeed[] = [];
  const density = arena.spectatorDensity;

  // Quality scaling so both PC Ultra and Mobile/Software-GL maintain smooth 60 FPS
  const presetColStride =
    isSoftwareGl || graphicsPreset === 'low' ? 1.55 : graphicsPreset === 'balanced' ? 0.92 : 0.62;
  const tierSteps = isBeachArena ? 4 : arena.id === ArenaId.OLYMPIC_GRAND ? 9 : 7;

  // 4A. VIP Courtside Row (North Sideline behind LED board, Indoor Arenas)
  if (!isBeachArena && density >= 0.25) {
    const vipPlinthGeo = new THREE.BoxGeometry(22, 0.24, 1.15);
    const vipChairGeo = new THREE.BoxGeometry(0.58, 0.56, 0.56);
    const vipRailGeo = new THREE.BoxGeometry(22.4, 0.06, 0.06);
    disposables.push(vipPlinthGeo, vipChairGeo, vipRailGeo);

    const vipPlinth = new THREE.Mesh(vipPlinthGeo, stairMat);
    vipPlinth.position.set(0, 0.12, -10.25);
    group.add(vipPlinth);

    const vipRail = new THREE.Mesh(vipRailGeo, railingMat);
    vipRail.position.set(0, 0.86, -9.66);
    group.add(vipRail);

    const vipCount = isSoftwareGl || graphicsPreset === 'low' ? 10 : 18;
    for (let v = 0; v < vipCount; v++) {
      const vxPos = -9.6 + (v / Math.max(1, vipCount - 1)) * 19.2;
      if (Math.abs(vxPos) < 1.1) continue; // Keep referee sightline clear

      const vipSeat = new THREE.Mesh(vipChairGeo, vipSeatMat);
      vipSeat.position.set(vxPos, 0.42, -10.32);
      group.add(vipSeat);

      if (((v * 29 + 11) % 100) / 100 <= density) {
        agents.push({
          x: vxPos,
          y: 0.68,
          z: -10.22,
          baseYaw: 0,
          section: 'VIP',
          teamAffiliation: vxPos < -2 ? 0 : vxPos > 2 ? 1 : -1,
          scaleW: 0.96 + (v % 3) * 0.05,
          scaleH: 0.94 + ((v * 5) % 4) * 0.04,
          phaseOffset: v * 0.67,
          energyBias: 0.82,
          detailTier: 0,
          scarfIndex: -1,
        });
      }
    }
  }

  // 4B. Stadium Entrance Vomitoria Tunnels & Concrete Stairways (North Bowl)
  if (!isBeachArena) {
    const tunnelFrameGeo = new THREE.BoxGeometry(2.6, 2.35, 1.4);
    const tunnelVoidGeo = new THREE.PlaneGeometry(2.1, 1.95);
    disposables.push(tunnelFrameGeo, tunnelVoidGeo);

    [-8.2, 8.2].forEach((tx) => {
      const frame = new THREE.Mesh(tunnelFrameGeo, stairMat);
      frame.position.set(tx, 1.55, -12.35);
      group.add(frame);

      const voidPlane = new THREE.Mesh(tunnelVoidGeo, tunnelDarkMat);
      voidPlane.position.set(tx, 1.48, -11.63);
      group.add(voidPlane);
    });
  }

  // 4C. Tiered North Bowl + West (Home Supporter) & East (Away Supporter) Grandstands
  let scarfCounter = 0;

  for (let step = 0; step < tierSteps; step++) {
    const yH = 0.78 + step * 0.74;
    const isNearTier = step <= 2;

    // North Main Broadcast Bowl (Visible directly behind the court in Broadcast & Stadium cameras!)
    if (!isBeachArena) {
      const zBack = -11.65 - step * 1.28;
      const bowlWidth = 31 + step * 2.1;
      const backBleacherGeo = new THREE.BoxGeometry(bowlWidth, 0.76, 1.26);
      disposables.push(backBleacherGeo);
      const stepBleacher = new THREE.Mesh(backBleacherGeo, tierMat);
      stepBleacher.position.set(0, yH - 0.38, zBack);
      group.add(stepBleacher);

      // Stairway steps & safety aisle yellow markers at x = -8.2, 0, +8.2
      [-8.2, 0, 8.2].forEach((aisleX) => {
        if (step <= 1 && Math.abs(aisleX) > 4) return; // Vomitoria tunnel mouth
        const stairBlockGeo = new THREE.BoxGeometry(1.15, 0.78, 1.3);
        const stripeGeo = new THREE.BoxGeometry(1.05, 0.03, 0.12);
        disposables.push(stairBlockGeo, stripeGeo);
        const stBlock = new THREE.Mesh(stairBlockGeo, stairMat);
        stBlock.position.set(aisleX, yH - 0.37, zBack);
        group.add(stBlock);
        const stStripe = new THREE.Mesh(stripeGeo, aisleStripeMat);
        stStripe.position.set(aisleX, yH + 0.025, zBack + 0.56);
        group.add(stStripe);
      });

      if (density > 0) {
        const halfSpan = bowlWidth * 0.46;
        for (let sx = -halfSpan; sx <= halfSpan; sx += presetColStride) {
          // Keep stairways & lower tunnel mouths clear of spectators!
          if (Math.abs(sx) < 0.7 || Math.abs(Math.abs(sx) - 8.2) < (step <= 2 ? 1.35 : 0.72)) {
            continue;
          }
          const hash = Math.abs(Math.round(sx * 17 + step * 43));
          if ((hash % 100) / 100 > density) continue;

          // Left North-West wing = Home Supporters, Right North-East wing = Away Supporters, Center = General/Families
          const section: StadiumSectionKind =
            sx < -8.8 ? 'HOME_SUPPORTERS' : sx > 8.8 ? 'AWAY_SUPPORTERS' : 'GENERAL_BOWL';
          const teamAff: 0 | 1 | -1 =
            section === 'HOME_SUPPORTERS'
              ? 0
              : section === 'AWAY_SUPPORTERS'
              ? 1
              : hash % 5 === 0
              ? 0
              : hash % 5 === 1
              ? 1
              : -1;

          const hasScarf =
            (section === 'HOME_SUPPORTERS' || section === 'AWAY_SUPPORTERS') &&
            step <= 4 &&
            hash % 4 === 0;
          const sIdx = hasScarf ? scarfCounter++ : -1;

          agents.push({
            x: sx + ((hash % 5) - 2) * 0.03,
            y: yH + 0.08,
            z: zBack + 0.32,
            baseYaw: Math.atan2(-sx * 0.25, Math.abs(zBack)),
            section,
            teamAffiliation: teamAff,
            scaleW: 0.88 + (hash % 5) * 0.06,
            scaleH: (hash % 9 === 0 ? 0.78 : 0.92) + ((hash * 3) % 5) * 0.04,
            phaseOffset: (hash % 31) * 0.21,
            energyBias:
              section === 'HOME_SUPPORTERS' || section === 'AWAY_SUPPORTERS' ? 1.28 : 0.92,
            detailTier: isNearTier ? 0 : 1,
            scarfIndex: sIdx,
          });
        }
      }
    }

    // West Endline = Dedicated HOME SUPPORTER WALL; East Endline = Dedicated AWAY SUPPORTER WALL
    [-15.8 - step * 1.28, 15.8 + step * 1.28].forEach((xSide, sideIdx) => {
      const zSpan = (isBeachArena ? 16 : 19) + step * 1.3;
      const sideBleacherGeo = new THREE.BoxGeometry(1.26, 0.76, zSpan);
      disposables.push(sideBleacherGeo);
      const sideBleacher = new THREE.Mesh(sideBleacherGeo, tierMat);
      sideBleacher.position.set(xSide, yH - 0.38, -0.4);
      group.add(sideBleacher);

      // Center endline aisle stairway
      const sideStairGeo = new THREE.BoxGeometry(1.3, 0.78, 1.15);
      disposables.push(sideStairGeo);
      const sideStair = new THREE.Mesh(sideStairGeo, stairMat);
      sideStair.position.set(xSide, yH - 0.37, -0.4);
      group.add(sideStair);

      if (step === 0) {
        // Safety handrail at front of supporter wall
        const frontRailGeo = new THREE.BoxGeometry(0.06, 0.55, zSpan * 0.94);
        disposables.push(frontRailGeo);
        const frontRail = new THREE.Mesh(frontRailGeo, railingMat);
        frontRail.position.set(xSide + (sideIdx === 0 ? 0.62 : -0.62), yH + 0.26, -0.4);
        group.add(frontRail);
      }

      if (density > 0) {
        const halfZ = zSpan * 0.44;
        for (let sz = -halfZ; sz <= halfZ; sz += presetColStride * 1.05) {
          if (Math.abs(sz + 0.4) < 0.75) continue; // Center stairway clear
          const hash = Math.abs(Math.round((sz + 20) * 19 + step * 29 + sideIdx * 13));
          if ((hash % 100) / 100 > density) continue;

          const section: StadiumSectionKind =
            sideIdx === 0 ? 'HOME_SUPPORTERS' : 'AWAY_SUPPORTERS';
          const teamAff: 0 | 1 = sideIdx === 0 ? 0 : 1;
          const hasScarf = step <= 3 && hash % 4 === 0 && !isBeachArena;
          const sIdx = hasScarf ? scarfCounter++ : -1;

          agents.push({
            x: xSide + (sideIdx === 0 ? 0.32 : -0.32),
            y: yH + 0.08,
            z: sz - 0.4,
            baseYaw: sideIdx === 0 ? Math.PI / 2 : -Math.PI / 2,
            section,
            teamAffiliation: teamAff,
            scaleW: 0.9 + (hash % 5) * 0.055,
            scaleH: 0.92 + ((hash * 7) % 5) * 0.04,
            phaseOffset: (hash % 29) * 0.23,
            energyBias: 1.32,
            detailTier: isNearTier ? 0 : 1,
            scarfIndex: sIdx,
          });
        }

        // Large Waving Team Supporter Flags in Tiers 1 & 3
        if ((step === 1 || step === 3) && density >= 0.45) {
          [-4.2, 3.6].forEach((fz, fIdx) => {
            flagSeeds.push({
              x: xSide + (sideIdx === 0 ? 0.22 : -0.22),
              y: yH + 0.75,
              z: fz,
              yaw: sideIdx === 0 ? Math.PI / 2 : -Math.PI / 2,
              teamIndex: sideIdx === 0 ? 0 : 1,
              phase: step * 1.1 + fIdx * 2.1 + sideIdx * 0.9,
            });
          });
        }
      }
    });
  }

  // --------------------------------------------------------------------------
  // 5. GPU-INSTANCED SCULPTED MAKEHUMAN 3D SPECTATORS, WAVING ARMS, SCARVES & FLAGS
  // --------------------------------------------------------------------------
  const totalSpectators = agents.length;
  let torsoJerseyInst: THREE.InstancedMesh | null = null;
  let torsoPoloInst: THREE.InstancedMesh | null = null;
  let legsInst: THREE.InstancedMesh | null = null;
  let sneakersInst: THREE.InstancedMesh | null = null;
  let headAInst: THREE.InstancedMesh | null = null;
  let headBInst: THREE.InstancedMesh | null = null;
  let eyesInst: THREE.InstancedMesh | null = null;
  let browsInst: THREE.InstancedMesh | null = null;
  let hairShortInst: THREE.InstancedMesh | null = null;
  let hairCurlyInst: THREE.InstancedMesh | null = null;
  let hairCapInst: THREE.InstancedMesh | null = null;
  let leftArmInst: THREE.InstancedMesh | null = null;
  let rightArmInst: THREE.InstancedMesh | null = null;
  let scarfInst: THREE.InstancedMesh | null = null;
  let flagPoleInst: THREE.InstancedMesh | null = null;
  let flagClothInst: THREE.InstancedMesh | null = null;

  // Sub-batch index lookup per agent so each fan renders distinct MakeHuman face/hair/outfit meshes
  const agentTorsoVariant: number[] = [];
  const agentTorsoSlot: number[] = [];
  const agentHeadVariant: number[] = [];
  const agentHeadSlot: number[] = [];
  const agentHairVariant: number[] = [];
  const agentHairSlot: number[] = [];
  const agentEyeSlot: number[] = [];

  if (totalSpectators > 0) {
    // Lightweight initial geometries for synchronous Node/headless startup; immediately upgraded
    // in browser via loadCachedGLTF('/models/stadium_spectators_pack.glb') sculpted human meshes!
    const fallbackTorsoGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.52, 8);
    fallbackTorsoGeo.translate(0, 0.26, 0);
    const fallbackLegsGeo = new THREE.BoxGeometry(0.3, 0.24, 0.36);
    fallbackLegsGeo.translate(0, -0.04, 0.14);
    const fallbackShoesGeo = new THREE.BoxGeometry(0.28, 0.1, 0.22);
    fallbackShoesGeo.translate(0, -0.44, 0.28);
    const fallbackHeadGeo = new THREE.SphereGeometry(0.105, 8, 8);
    fallbackHeadGeo.translate(0, 0.09, 0);
    const fallbackEyesGeo = new THREE.SphereGeometry(0.02, 6, 6);
    fallbackEyesGeo.translate(0, 0.1, 0.09);
    const fallbackHairGeo = new THREE.SphereGeometry(0.112, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6);
    fallbackHairGeo.translate(0, 0.1, 0);
    const fallbackArmGeo = new THREE.CylinderGeometry(0.036, 0.028, 0.56, 6);
    fallbackArmGeo.translate(0, 0.28, 0);

    const jerseyMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02 });
    const poloMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.03 });
    const pantsDarkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.84 });
    const shoesInstMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.58 });
    const skinAMat = new THREE.MeshStandardMaterial({ roughness: 0.56, metalness: 0.0 });
    const skinBMat = new THREE.MeshStandardMaterial({ roughness: 0.56, metalness: 0.0 });
    const armSkinMat = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.0 });
    const eyesMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.18 });
    const browsMat = new THREE.MeshStandardMaterial({ color: '#1F1A17', roughness: 0.78 });
    const hairShortMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
    const hairCurlyMat = new THREE.MeshStandardMaterial({ roughness: 0.76 });
    const hairCapMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });

    disposables.push(
      fallbackTorsoGeo,
      fallbackLegsGeo,
      fallbackShoesGeo,
      fallbackHeadGeo,
      fallbackEyesGeo,
      fallbackHairGeo,
      fallbackArmGeo,
      jerseyMat,
      poloMat,
      pantsDarkMat,
      shoesInstMat,
      skinAMat,
      skinBMat,
      armSkinMat,
      eyesMat,
      browsMat,
      hairShortMat,
      hairCurlyMat,
      hairCapMat
    );

    let jerseyCount = 0;
    let poloCount = 0;
    let headACount = 0;
    let headBCount = 0;
    let hair0Count = 0;
    let hair1Count = 0;
    let hair2Count = 0;
    let eyeDetailCount = 0;

    agents.forEach((ag, i) => {
      const usePolo = ag.section === 'VIP' || (ag.section === 'GENERAL_BOWL' && i % 2 === 1);
      if (usePolo) {
        agentTorsoVariant[i] = 1;
        agentTorsoSlot[i] = poloCount++;
      } else {
        agentTorsoVariant[i] = 0;
        agentTorsoSlot[i] = jerseyCount++;
      }

      if (i % 2 === 0) {
        agentHeadVariant[i] = 0;
        agentHeadSlot[i] = headACount++;
      } else {
        agentHeadVariant[i] = 1;
        agentHeadSlot[i] = headBCount++;
      }

      const hv =
        ag.section === 'HOME_SUPPORTERS' || ag.section === 'AWAY_SUPPORTERS'
          ? i % 3
          : (i * 5) % 3 === 2 && ag.section === 'VIP'
          ? 0
          : i % 3;
      agentHairVariant[i] = hv;
      if (hv === 0) agentHairSlot[i] = hair0Count++;
      else if (hv === 1) agentHairSlot[i] = hair1Count++;
      else agentHairSlot[i] = hair2Count++;

      agentEyeSlot[i] = ag.detailTier === 0 ? eyeDetailCount++ : -1;
    });

    torsoJerseyInst = new THREE.InstancedMesh(fallbackTorsoGeo, jerseyMat, Math.max(1, jerseyCount));
    torsoPoloInst = new THREE.InstancedMesh(fallbackTorsoGeo, poloMat, Math.max(1, poloCount));
    legsInst = new THREE.InstancedMesh(fallbackLegsGeo, pantsDarkMat, totalSpectators);
    sneakersInst = new THREE.InstancedMesh(fallbackShoesGeo, shoesInstMat, totalSpectators);
    headAInst = new THREE.InstancedMesh(fallbackHeadGeo, skinAMat, Math.max(1, headACount));
    headBInst = new THREE.InstancedMesh(fallbackHeadGeo, skinBMat, Math.max(1, headBCount));
    eyesInst =
      eyeDetailCount > 0
        ? new THREE.InstancedMesh(fallbackEyesGeo, eyesMat, eyeDetailCount)
        : null;
    browsInst =
      eyeDetailCount > 0
        ? new THREE.InstancedMesh(fallbackEyesGeo, browsMat, eyeDetailCount)
        : null;
    hairShortInst = new THREE.InstancedMesh(fallbackHairGeo, hairShortMat, Math.max(1, hair0Count));
    hairCurlyInst = new THREE.InstancedMesh(fallbackHairGeo, hairCurlyMat, Math.max(1, hair1Count));
    hairCapInst = new THREE.InstancedMesh(fallbackHairGeo, hairCapMat, Math.max(1, hair2Count));
    leftArmInst = new THREE.InstancedMesh(fallbackArmGeo, armSkinMat, totalSpectators);
    rightArmInst = new THREE.InstancedMesh(fallbackArmGeo, armSkinMat, totalSpectators);

    const homePrimaryCol = new THREE.Color(homePrimaryHex);
    const homeSecondaryCol = new THREE.Color(homeSecondaryHex);
    const awayPrimaryCol = new THREE.Color(awayPrimaryHex);
    const awaySecondaryCol = new THREE.Color(awaySecondaryHex);
    const vipSuitCol = new THREE.Color('#1E293B');
    const colorScratch = new THREE.Color();
    const whiteRef = new THREE.Color(0xffffff);

    if (scarfCounter > 0) {
      const scarfGeo = new THREE.BoxGeometry(0.56, 0.12, 0.03);
      const scarfMat = new THREE.MeshStandardMaterial({ roughness: 0.62 });
      disposables.push(scarfGeo, scarfMat);
      scarfInst = new THREE.InstancedMesh(scarfGeo, scarfMat, scarfCounter);
    }

    const pantsPalette = ['#1E293B', '#0F172A', '#334155', '#1D4ED8', '#3F3F46'];
    const shoePalette = ['#F8FAFC', '#FF471A', '#38BDF8', '#FACC15', '#1E293B'];

    agents.forEach((ag, i) => {
      // Outfit color assignment (Supporters wear team kits; General/VIP wear varied outfits)
      if (ag.section === 'VIP') {
        colorScratch.copy(i % 3 === 0 ? homePrimaryCol : vipSuitCol);
      } else if (ag.teamAffiliation === 0) {
        colorScratch.copy(i % 4 === 0 ? homeSecondaryCol : homePrimaryCol);
      } else if (ag.teamAffiliation === 1) {
        colorScratch.copy(i % 4 === 0 ? awaySecondaryCol : awayPrimaryCol);
      } else {
        colorScratch.set(CASUAL_OUTFIT_PALETTE[i % CASUAL_OUTFIT_PALETTE.length]);
      }

      if (agentTorsoVariant[i] === 0) {
        torsoJerseyInst!.setColorAt(agentTorsoSlot[i], colorScratch);
      } else {
        torsoPoloInst!.setColorAt(agentTorsoSlot[i], colorScratch);
      }

      // Diverse natural human skin tone on both sculpted head AND bare sculpted arms/hands!
      colorScratch.set(HUMAN_SKIN_PALETTE[(i * 3 + 1) % HUMAN_SKIN_PALETTE.length]);
      colorScratch.lerp(whiteRef, 0.35);
      if (agentHeadVariant[i] === 0) {
        headAInst!.setColorAt(agentHeadSlot[i], colorScratch);
      } else {
        headBInst!.setColorAt(agentHeadSlot[i], colorScratch);
      }
      leftArmInst!.setColorAt(i, colorScratch);
      rightArmInst!.setColorAt(i, colorScratch);

      // Hair or supporter baseball cap color
      const hv = agentHairVariant[i];
      if (hv === 2) {
        if (ag.teamAffiliation === 0) colorScratch.copy(homePrimaryCol);
        else if (ag.teamAffiliation === 1) colorScratch.copy(awayPrimaryCol);
        else colorScratch.set(HUMAN_HAIR_HAT_PALETTE[(i * 7 + 2) % HUMAN_HAIR_HAT_PALETTE.length]);
        hairCapInst!.setColorAt(agentHairSlot[i], colorScratch);
      } else {
        colorScratch.set(HUMAN_HAIR_HAT_PALETTE[(i * 5) % 7]);
        if (hv === 0) hairShortInst!.setColorAt(agentHairSlot[i], colorScratch);
        else hairCurlyInst!.setColorAt(agentHairSlot[i], colorScratch);
      }

      colorScratch.set(pantsPalette[i % pantsPalette.length]);
      legsInst!.setColorAt(i, colorScratch);
      colorScratch.set(shoePalette[(i * 3) % shoePalette.length]);
      sneakersInst!.setColorAt(i, colorScratch);

      // Seated trousers & sneakers static initial matrix at HIP_ANCHOR
      _crowdDummy.position.set(ag.x, ag.y, ag.z);
      _crowdDummy.rotation.set(0, ag.baseYaw, 0);
      _crowdDummy.scale.set(ag.scaleW, ag.scaleH, ag.scaleW);
      _crowdDummy.updateMatrix();
      legsInst!.setMatrixAt(i, _crowdDummy.matrix);
      sneakersInst!.setMatrixAt(i, _crowdDummy.matrix);

      if (scarfInst && ag.scarfIndex >= 0) {
        colorScratch.copy(ag.teamAffiliation === 1 ? awaySecondaryCol : homeSecondaryCol);
        scarfInst.setColorAt(ag.scarfIndex, colorScratch);
      }
    });

    const allCrowdMeshes: Array<THREE.InstancedMesh | null> = [
      torsoJerseyInst,
      torsoPoloInst,
      legsInst,
      sneakersInst,
      headAInst,
      headBInst,
      eyesInst,
      browsInst,
      hairShortInst,
      hairCurlyInst,
      hairCapInst,
      leftArmInst,
      rightArmInst,
    ];
    allCrowdMeshes.forEach((im) => {
      if (!im) return;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false;
      group.add(im);
    });

    if (scarfInst) {
      scarfInst.instanceMatrix.needsUpdate = true;
      if (scarfInst.instanceColor) scarfInst.instanceColor.needsUpdate = true;
      scarfInst.frustumCulled = false;
      group.add(scarfInst);
    }

    // Asynchronously bind genuine MakeHuman HM08 sculpted 3D spectator meshes & PBR textures
    // from /models/stadium_spectators_pack.glb when running in browser WebGL!
    if (typeof window !== 'undefined') {
      loadCachedGLTF(DEFAULT_SPECTATORS_PACK_GLB_URL)
        .then((gltf) => {
          const byName: Record<string, THREE.Mesh> = {};
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              byName[obj.name] = obj as THREE.Mesh;
            }
          });

          const bindPart = (
            inst: THREE.InstancedMesh | null,
            partName: string,
            targetMat: THREE.MeshStandardMaterial,
            resetBaseColorHex?: number
          ) => {
            const src = byName[partName];
            if (!inst || !src) return;
            inst.geometry = src.geometry;
            const srcMat = (
              Array.isArray(src.material) ? src.material[0] : src.material
            ) as THREE.MeshStandardMaterial;
            if (srcMat?.map) {
              srcMat.map.colorSpace = THREE.SRGBColorSpace;
              targetMat.map = srcMat.map;
            }
            if (srcMat?.normalMap && !isSoftwareGl) {
              targetMat.normalMap = srcMat.normalMap;
            }
            if (resetBaseColorHex !== undefined) {
              targetMat.color.setHex(resetBaseColorHex);
            }
            targetMat.side = THREE.DoubleSide;
            targetMat.needsUpdate = true;
          };

          bindPart(torsoJerseyInst, 'Torso_Jersey', jerseyMat, 0xffffff);
          bindPart(torsoPoloInst, 'Torso_Polo', poloMat, 0xffffff);
          bindPart(legsInst, 'Legs_Trousers', pantsDarkMat, 0xffffff);
          bindPart(sneakersInst, 'Legs_Sneakers', shoesInstMat, 0xffffff);
          bindPart(headAInst, 'Head_Face_A', skinAMat, 0xffffff);
          bindPart(headBInst, 'Head_Face_B', skinBMat, 0xffffff);
          bindPart(eyesInst, 'Head_Eyes', eyesMat, 0xffffff);
          bindPart(browsInst, 'Head_Eyebrows', browsMat, 0x231b15);
          bindPart(hairShortInst, 'Hair_Short', hairShortMat, 0xffffff);
          bindPart(hairCurlyInst, 'Hair_Curly', hairCurlyMat, 0xffffff);
          bindPart(hairCapInst, 'Hair_Cap', hairCapMat, 0xffffff);
          bindPart(leftArmInst, 'Arm_Left', armSkinMat, 0xffffff);
          bindPart(rightArmInst, 'Arm_Right', armSkinMat, 0xffffff);
        })
        .catch(() => {
          // Graceful fallback if offline test runner intercepts fetch
        });
    }
  }

  // Waving Supporter Flags in Home & Away Sections
  if (flagSeeds.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.95, 6);
    const clothGeo = new THREE.BoxGeometry(0.03, 0.72, 1.18);
    clothGeo.translate(0, 0.42, 0.58);
    const flagClothMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    disposables.push(poleGeo, clothGeo, flagClothMat);

    flagPoleInst = new THREE.InstancedMesh(poleGeo, postMat, flagSeeds.length);
    flagClothInst = new THREE.InstancedMesh(clothGeo, flagClothMat, flagSeeds.length);

    const homeCol = new THREE.Color(homePrimaryHex);
    const awayCol = new THREE.Color(awayPrimaryHex);
    flagSeeds.forEach((fs, idx) => {
      flagClothInst!.setColorAt(idx, fs.teamIndex === 0 ? homeCol : awayCol);
    });
    if (flagClothInst.instanceColor) flagClothInst.instanceColor.needsUpdate = true;
    flagPoleInst.frustumCulled = false;
    flagClothInst.frustumCulled = false;
    group.add(flagPoleInst, flagClothInst);
  }

  // --------------------------------------------------------------------------
  // 6. OVERHEAD 4-SIDED GIANT STADIUM JUMBOTRON, ROOF TRUSSES & TEAM BANNERS
  // --------------------------------------------------------------------------
  let jumbotronUpdater: (state: JumbotronBroadcastState) => void = () => {};

  if (!isBeachArena) {
    const trussMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      metalness: 0.72,
      roughness: 0.34,
    });
    const beamGeo = new THREE.BoxGeometry(0.35, 0.55, 34);
    disposables.push(trussMat, beamGeo);
    for (let tx = -12; tx <= 12; tx += 6) {
      const beam = new THREE.Mesh(beamGeo, trussMat);
      beam.position.set(tx, 12.8, -1);
      group.add(beam);
    }

    // Hanging Championship & Supporter Identity Banners from Roof Rafters
    if (arena.spectatorDensity >= 0.35) {
      const bannerGeo = new THREE.PlaneGeometry(1.45, 2.35);
      const bannerColors = [
        homePrimaryHex,
        homeSecondaryHex,
        '#0284C7',
        '#F59E0B',
        awaySecondaryHex,
        awayPrimaryHex,
      ];
      disposables.push(bannerGeo);

      bannerColors.forEach((bHex, bIdx) => {
        const bMat = new THREE.MeshStandardMaterial({
          color: bHex,
          roughness: 0.55,
          side: THREE.DoubleSide,
        });
        disposables.push(bMat);
        const banner = new THREE.Mesh(bannerGeo, bMat);
        banner.position.set(-10 + bIdx * 4, 10.95, -9.8);
        group.add(banner);
      });
    }

    if (arena.spectatorDensity >= 0.45) {
      const jumboCtrl = createJumbotronScreenController(
        arena.name,
        homeCode,
        awayCode,
        homePrimaryHex,
        awayPrimaryHex
      );
      jumbotronUpdater = jumboCtrl.redraw;
      const jumboScreenMat = new THREE.MeshStandardMaterial({
        map: jumboCtrl.texture,
        emissive: new THREE.Color('#FFFFFF'),
        emissiveMap: jumboCtrl.texture,
        emissiveIntensity: 0.54,
        roughness: 0.24,
      });
      const jumboCoreGeo = new THREE.BoxGeometry(5.6, 2.45, 3.6);
      const jumboRingGeo = new THREE.BoxGeometry(5.85, 0.24, 3.85);
      disposables.push(jumboCtrl.texture, jumboScreenMat, jumboCoreGeo, jumboRingGeo);

      const jumbo = new THREE.Mesh(jumboCoreGeo, jumboScreenMat);
      jumbo.position.set(0, 10.65, 0);
      group.add(jumbo);

      const jumboTopTrim = new THREE.Mesh(jumboRingGeo, trussMat);
      jumboTopTrim.position.set(0, 11.95, 0);
      group.add(jumboTopTrim);
    }
  }

  // --------------------------------------------------------------------------
  // 7. REAL-TIME EVENT-DRIVEN CROWD & ENTERTAINMENT ANIMATION CONTROLLER
  // --------------------------------------------------------------------------
  let activeReaction: CrowdReactionMode = 'IDLE_WATCH';
  let reactionTimer = 0;
  let lastScoringTeam: 0 | 1 | null = null;
  let frameCounter = 0;

  const sectionSummary: CrowdSectionSummary = {
    vipCount: agents.filter((a) => a.section === 'VIP').length,
    homeSupportersCount: agents.filter((a) => a.section === 'HOME_SUPPORTERS').length,
    awaySupportersCount: agents.filter((a) => a.section === 'AWAY_SUPPORTERS').length,
    generalBowlCount: agents.filter((a) => a.section === 'GENERAL_BOWL').length,
    flagsCount: flagSeeds.length,
    scarvesCount: scarfCounter,
  };

  const updateCrowd = (
    elapsedTime: number,
    dt: number,
    context?: CrowdReactionContext
  ): void => {
    frameCounter++;
    if (reactionTimer > 0) {
      reactionTimer = Math.max(0, reactionTimer - dt);
      if (reactionTimer === 0 && !context?.isMatchOver) {
        activeReaction = 'IDLE_WATCH';
      }
    }

    if (context?.isMatchOver) {
      activeReaction = 'MATCH_VICTORY';
    } else if (context?.isTimeout) {
      activeReaction = 'TIMEOUT_ENTERTAINMENT';
    } else if (reactionTimer <= 0) {
      if ((context?.rallyContacts ?? 0) >= 5 || context?.isSetOrMatchPoint) {
        activeReaction = 'RALLY_TENSION';
      } else {
        activeReaction = 'IDLE_WATCH';
      }
    }

    const ballX = context?.ballX ?? 0;

    // Animate Courtside Timeout / Victory Cheer Entertainment Performers
    if (cheerPerformers.length > 0) {
      const showtime =
        activeReaction === 'TIMEOUT_ENTERTAINMENT' ||
        activeReaction === 'MATCH_VICTORY' ||
        activeReaction === 'SPIKE_EXCITEMENT' ||
        activeReaction === 'HOME_CHANT';
      cheerPerformers.forEach((perf, idx) => {
        const beat = elapsedTime * (showtime ? 8.5 : 3.2) + idx * 0.8;
        perf.position.y = showtime ? Math.max(0, Math.sin(beat)) * 0.22 : 0;
        perf.rotation.z = showtime ? Math.sin(beat * 0.5) * 0.08 : 0;
        const pomL = perf.getObjectByName('pom_l');
        const pomR = perf.getObjectByName('pom_r');
        if (pomL && pomR) {
          pomL.position.y = showtime ? 1.54 + Math.sin(beat) * 0.18 : 1.08;
          pomR.position.y = showtime ? 1.54 + Math.cos(beat) * 0.18 : 1.08;
          pomL.position.x = showtime ? -0.32 - Math.abs(Math.cos(beat)) * 0.1 : -0.24;
          pomR.position.x = showtime ? 0.32 + Math.abs(Math.sin(beat)) * 0.1 : 0.24;
        }
      });
    }

    // Animate waving supporter flags every frame
    if (flagPoleInst && flagClothInst && flagSeeds.length > 0) {
      const flagSpeed =
        activeReaction === 'SPIKE_EXCITEMENT' ||
        activeReaction === 'BLOCK_ROAR' ||
        activeReaction === 'HOME_CHANT' ||
        activeReaction === 'TIMEOUT_ENTERTAINMENT' ||
        activeReaction === 'MATCH_VICTORY'
          ? 7.8
          : 3.4;
      const flagAmp = flagSpeed > 5 ? 0.42 : 0.18;

      for (let f = 0; f < flagSeeds.length; f++) {
        const fs = flagSeeds[f];
        const sway = Math.sin(elapsedTime * flagSpeed + fs.phase) * flagAmp;
        _flagDummy.position.set(fs.x, fs.y, fs.z);
        _flagDummy.rotation.set(sway * 0.45, fs.yaw + sway * 0.65, sway * 0.35);
        _flagDummy.scale.set(1, 1, 1);
        _flagDummy.updateMatrix();
        flagPoleInst.setMatrixAt(f, _flagDummy.matrix);

        _flagDummy.rotation.y = fs.yaw + Math.sin(elapsedTime * flagSpeed * 1.3 + fs.phase) * 0.55;
        _flagDummy.updateMatrix();
        flagClothInst.setMatrixAt(f, _flagDummy.matrix);
      }
      flagPoleInst.instanceMatrix.needsUpdate = true;
      flagClothInst.instanceMatrix.needsUpdate = true;
    }

    if (
      !torsoJerseyInst ||
      !torsoPoloInst ||
      !headAInst ||
      !headBInst ||
      !hairShortInst ||
      !hairCurlyInst ||
      !hairCapInst ||
      !leftArmInst ||
      !rightArmInst ||
      totalSpectators === 0
    ) {
      return;
    }

    const skipDistantThisFrame =
      (isSoftwareGl || graphicsPreset === 'low') && frameCounter % 2 === 1;

    for (let i = 0; i < totalSpectators; i++) {
      const ag = agents[i];
      if (skipDistantThisFrame && ag.detailTier === 1 && frameCounter > 2) continue;

      const phase = elapsedTime * 5.2 + ag.phaseOffset;
      const fastPhase = elapsedTime * 10.5 + ag.phaseOffset;

      let jumpOffset = 0;
      let standOffset = 0;
      let torsoLeanX = 0;
      // Positive X rotation in 'YXZ' order pitches a +Y arm forward toward the court (+Z):
      // +0.24 = raised cheering skyward & forward; +1.36 = clapping forward at chest level; +2.38 = resting forward on lap!
      let armRaiseL = 2.38;
      let armRaiseR = 2.38;
      let armClapSpread = 0.08;
      let scarfRaised = false;

      const isScoringSupporter =
        lastScoringTeam === null ||
        ag.teamAffiliation === -1 ||
        ag.teamAffiliation === lastScoringTeam;

      switch (activeReaction) {
        case 'SPIKE_EXCITEMENT':
        case 'BLOCK_ROAR': {
          if (isScoringSupporter) {
            standOffset = 0.16 * ag.energyBias;
            jumpOffset = Math.max(0, Math.sin(fastPhase)) * 0.18 * ag.energyBias;
            armRaiseL = 0.24 + Math.sin(fastPhase * 1.2) * 0.2;
            armRaiseR = 0.24 + Math.cos(fastPhase * 1.2) * 0.2;
            armClapSpread = 0.26;
            scarfRaised = true;
          } else {
            torsoLeanX = 0.18;
            armRaiseL = 0.85;
            armRaiseR = 0.85;
            armClapSpread = -0.18;
          }
          break;
        }

        case 'HOME_CHANT':
        case 'CLAPPING': {
          const homeSideActive = activeReaction === 'CLAPPING' || ag.teamAffiliation !== 1;
          if (homeSideActive) {
            standOffset = ag.section === 'HOME_SUPPORTERS' ? 0.14 : 0.04;
            jumpOffset = Math.abs(Math.sin(elapsedTime * 6.8)) * 0.07 * ag.energyBias;
            armRaiseL = 1.34;
            armRaiseR = 1.34;
            armClapSpread =
              -0.14 + Math.abs(Math.sin(elapsedTime * 13.6 + (ag.phaseOffset % 0.4))) * 0.36;
            scarfRaised = ag.section === 'HOME_SUPPORTERS';
          }
          break;
        }

        case 'TIMEOUT_ENTERTAINMENT': {
          // Rhythmic synchronized arena clap + supporter wave during timeouts & halftime entertainment
          const rhythm = Math.abs(Math.sin(elapsedTime * 7.5 + ag.x * 0.08));
          standOffset = ag.energyBias > 1.05 ? 0.12 : 0.03;
          jumpOffset = rhythm * 0.08 * ag.energyBias;
          armRaiseL = 0.95 + (1 - rhythm) * 0.45;
          armRaiseR = 0.95 + (1 - rhythm) * 0.45;
          armClapSpread = -0.12 + rhythm * 0.34;
          scarfRaised = ag.scarfIndex >= 0 && i % 2 === 0;
          break;
        }

        case 'DISAPPOINTMENT': {
          if (ag.teamAffiliation === 1) {
            standOffset = 0.15;
            jumpOffset = Math.max(0, Math.sin(fastPhase)) * 0.14;
            armRaiseL = 0.26;
            armRaiseR = 0.26;
            armClapSpread = 0.24;
            scarfRaised = true;
          } else {
            torsoLeanX = 0.22;
            armRaiseL = 0.78;
            armRaiseR = 0.78;
            armClapSpread = -0.22;
          }
          break;
        }

        case 'RALLY_TENSION': {
          torsoLeanX = 0.14;
          if (ag.energyBias > 1.1) {
            standOffset = 0.1;
          }
          if (i % 3 === 0) {
            armRaiseL = 1.42;
            armRaiseR = 1.42;
            armClapSpread = -0.1 + Math.abs(Math.sin(fastPhase * 0.8)) * 0.28;
          }
          break;
        }

        case 'MATCH_VICTORY': {
          const angleAroundCourt = Math.atan2(ag.z, ag.x);
          const wavePulse = Math.max(0, Math.sin(elapsedTime * 4.2 - angleAroundCourt * 2.0));
          standOffset = 0.16;
          jumpOffset = wavePulse * 0.24 * ag.energyBias;
          armRaiseL = 0.22 + (1 - wavePulse) * 0.55;
          armRaiseR = 0.22 + (1 - wavePulse) * 0.55;
          armClapSpread = 0.26;
          scarfRaised = true;
          break;
        }

        case 'IDLE_WATCH':
        default: {
          jumpOffset = Math.sin(phase * 0.45) * 0.008;
          if ((i + Math.floor(elapsedTime * 0.7)) % 19 === 0) {
            armRaiseL = 1.38;
            armRaiseR = 1.38;
            armClapSpread = -0.1 + Math.abs(Math.sin(fastPhase)) * 0.28;
          }
          break;
        }
      }

      const curY = ag.y + standOffset + jumpOffset;
      const ballLookYaw = Math.max(-0.32, Math.min(0.32, (ballX - ag.x) * 0.018));
      const sinYaw = Math.sin(ag.baseYaw);
      const cosYaw = Math.cos(ag.baseYaw);

      // Torso (origin at HIP_ANCHOR)
      _crowdDummy.position.set(ag.x, curY, ag.z);
      _crowdDummy.rotation.set(torsoLeanX, ag.baseYaw, 0);
      _crowdDummy.scale.set(ag.scaleW, ag.scaleH, ag.scaleW);
      _crowdDummy.updateMatrix();
      if (agentTorsoVariant[i] === 0) {
        torsoJerseyInst.setMatrixAt(agentTorsoSlot[i], _crowdDummy.matrix);
      } else {
        torsoPoloInst.setMatrixAt(agentTorsoSlot[i], _crowdDummy.matrix);
      }

      // Sculpted Head, Eyes, Brows & Hair/Cap (origin at NECK_ANCHOR = +0.55m above HIP_ANCHOR, shifted forward when leaning)
      const neckRise = 0.55 * ag.scaleH * Math.cos(torsoLeanX);
      const neckFwd = 0.55 * ag.scaleH * Math.sin(torsoLeanX);
      const headX = ag.x + sinYaw * neckFwd;
      const headY = curY + neckRise;
      const headZ = ag.z + cosYaw * neckFwd;

      _crowdDummy.position.set(headX, headY, headZ);
      _crowdDummy.rotation.set(torsoLeanX * 0.45, ag.baseYaw + ballLookYaw, 0);
      _crowdDummy.scale.set(ag.scaleH, ag.scaleH, ag.scaleH);
      _crowdDummy.updateMatrix();

      if (agentHeadVariant[i] === 0) {
        headAInst.setMatrixAt(agentHeadSlot[i], _crowdDummy.matrix);
      } else {
        headBInst.setMatrixAt(agentHeadSlot[i], _crowdDummy.matrix);
      }

      const eSlot = agentEyeSlot[i];
      if (eSlot >= 0 && eyesInst && browsInst) {
        eyesInst.setMatrixAt(eSlot, _crowdDummy.matrix);
        browsInst.setMatrixAt(eSlot, _crowdDummy.matrix);
      }

      const hv = agentHairVariant[i];
      if (hv === 0) hairShortInst.setMatrixAt(agentHairSlot[i], _crowdDummy.matrix);
      else if (hv === 1) hairCurlyInst.setMatrixAt(agentHairSlot[i], _crowdDummy.matrix);
      else hairCapInst.setMatrixAt(agentHairSlot[i], _crowdDummy.matrix);

      // Left & Right Sculpted Human Arms + 5-Fingered Hands (origin at shoulder = +0.44m above HIP_ANCHOR)
      const shoulderOffset = 0.185 * ag.scaleW;
      const shRise = 0.44 * ag.scaleH * Math.cos(torsoLeanX);
      const shFwd = 0.44 * ag.scaleH * Math.sin(torsoLeanX);
      const shCenterX = ag.x + sinYaw * shFwd;
      const shCenterY = curY + shRise;
      const shCenterZ = ag.z + cosYaw * shFwd;

      // In MakeHuman local space (+X = character LEFT, -X = character RIGHT):
      // World left-shoulder offset along local +X is (+cosYaw * shoulderOffset, 0, -sinYaw * shoulderOffset)
      _armDummy.position.set(
        shCenterX + cosYaw * shoulderOffset,
        shCenterY,
        shCenterZ - sinYaw * shoulderOffset
      );
      _armDummy.rotation.set(armRaiseL, ag.baseYaw, -armClapSpread);
      _armDummy.scale.set(ag.scaleW, ag.scaleH, ag.scaleW);
      _armDummy.updateMatrix();
      leftArmInst.setMatrixAt(i, _armDummy.matrix);

      _armDummy.position.set(
        shCenterX - cosYaw * shoulderOffset,
        shCenterY,
        shCenterZ + sinYaw * shoulderOffset
      );
      _armDummy.rotation.set(armRaiseR, ag.baseYaw, armClapSpread);
      _armDummy.scale.set(ag.scaleW, ag.scaleH, ag.scaleW);
      _armDummy.updateMatrix();
      rightArmInst.setMatrixAt(i, _armDummy.matrix);

      // Supporter Scarf (stretched overhead when chanting/celebrating, draped over chest when seated)
      if (scarfInst && ag.scarfIndex >= 0) {
        if (scarfRaised) {
          _scarfDummy.position.set(headX, headY + 0.36 * ag.scaleH, headZ);
          _scarfDummy.rotation.set(0, ag.baseYaw + Math.sin(fastPhase * 0.5) * 0.18, 0);
          _scarfDummy.scale.set(1.05, 1, 1);
        } else {
          _scarfDummy.position.set(
            shCenterX + sinYaw * 0.13,
            shCenterY - 0.06 * ag.scaleH,
            shCenterZ + cosYaw * 0.13
          );
          _scarfDummy.rotation.set(0.3, ag.baseYaw, 0);
          _scarfDummy.scale.set(0.68, 0.75, 1);
        }
        _scarfDummy.updateMatrix();
        scarfInst.setMatrixAt(ag.scarfIndex, _scarfDummy.matrix);
      }
    }

    torsoJerseyInst.instanceMatrix.needsUpdate = true;
    torsoPoloInst.instanceMatrix.needsUpdate = true;
    headAInst.instanceMatrix.needsUpdate = true;
    headBInst.instanceMatrix.needsUpdate = true;
    if (eyesInst) eyesInst.instanceMatrix.needsUpdate = true;
    if (browsInst) browsInst.instanceMatrix.needsUpdate = true;
    hairShortInst.instanceMatrix.needsUpdate = true;
    hairCurlyInst.instanceMatrix.needsUpdate = true;
    hairCapInst.instanceMatrix.needsUpdate = true;
    leftArmInst.instanceMatrix.needsUpdate = true;
    rightArmInst.instanceMatrix.needsUpdate = true;
    if (scarfInst) scarfInst.instanceMatrix.needsUpdate = true;
  };

  // Run initial frame 0 placement so spectators are immediately posed before first tick
  updateCrowd(0, 1 / 60, { ballX: 0 });

  const crowdController: CrowdSystemController = {
    getSpectatorCount: () => totalSpectators,
    getSectionSummary: () => sectionSummary,
    getActiveReaction: () => activeReaction,
    triggerReaction: (
      mode: CrowdReactionMode,
      scoringTeam: 0 | 1 | null = null,
      durationSec = 2.8
    ) => {
      activeReaction = mode;
      lastScoringTeam = scoringTeam;
      reactionTimer = Math.max(0.5, durationSec);
    },
    updateJumbotron: jumbotronUpdater,
    update: updateCrowd,
  };

  return { group, disposables, crowdController, beachEnvController };
}
