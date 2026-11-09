import * as THREE from 'three';
import { WindSystem, globalWindSystem } from './WindSystem';

export interface BeachEnvironmentController {
  update: (time: number, dt: number, wind: WindSystem) => void;
  addFootprint: (x: number, z: number, angle: number, isDive?: boolean) => void;
  emitSandBurst: (x: number, z: number, intensity?: number, count?: number) => void;
  dispose: () => void;
}

export interface BeachEnvironmentBuildOptions {
  isSoftwareGl?: boolean;
  quality?: 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
  sunsetMode?: boolean;
  nightMode?: boolean;
}

/**
 * Generates high-resolution procedural sand normal map with microscopic grain details.
 */
export function createProceduralSandNormalTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const imgData = ctx.createImageData(512, 512);
  const data = imgData.data;

  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const idx = (y * 512 + x) * 4;
      // Procedural fine-grain sand noise with gentle ripple waves
      const ripple = Math.sin(x * 0.08 + y * 0.04) * 0.22;
      const grain1 = ((Math.random() - 0.5) * 0.35);
      const grain2 = Math.sin(x * 0.45) * Math.cos(y * 0.45) * 0.15;
      const nx = 128 + Math.floor((ripple + grain1 + grain2) * 90);
      const ny = 128 + Math.floor((ripple * 0.5 + grain1) * 70);

      data[idx] = THREE.MathUtils.clamp(nx, 0, 255);     // Red (Normal X)
      data[idx + 1] = THREE.MathUtils.clamp(ny, 0, 255); // Green (Normal Y)
      data[idx + 2] = 230;                               // Blue (Normal Z outward)
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates an alpha-cut palm frond texture with individual leaflets and natural translucent green gradient.
 */
function createPalmFrondAlphaTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([34, 139, 34, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 512);

  // Central stem
  ctx.strokeStyle = '#65A30D';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 512);
  ctx.quadraticCurveTo(128, 256, 128, 16);
  ctx.stroke();

  // Individual leaflets on both sides
  ctx.fillStyle = '#15803D';
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 1.5;

  const pairs = 36;
  for (let i = 0; i < pairs; i++) {
    const py = 480 - i * 12;
    const len = Math.sin((i / pairs) * Math.PI) * 110 + 12;
    const droop = (i / pairs) * 22;

    // Left leaflet
    ctx.beginPath();
    ctx.moveTo(128, py);
    ctx.quadraticCurveTo(128 - len * 0.6, py - 10 + droop, 128 - len, py + 14 + droop);
    ctx.lineTo(128, py + 6);
    ctx.fill();
    ctx.stroke();

    // Right leaflet
    ctx.beginPath();
    ctx.moveTo(128, py);
    ctx.quadraticCurveTo(128 + len * 0.6, py - 10 + droop, 128 + len, py + 14 + droop);
    ctx.lineTo(128, py + 6);
    ctx.fill();
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds realistic AAA palm trees with curved ring-textured trunks,
 * layered fronds, coconut clusters, and wind animation.
 */
export function buildRealisticPalmTree(
  variety: number,
  trunkTex: THREE.Texture,
  frondTex: THREE.Texture,
  disposables: { dispose: () => void }[]
): { group: THREE.Group; updateWind: (time: number, wind: WindSystem) => void } {
  const treeGroup = new THREE.Group();

  const segments = 9;
  const baseRadius = 0.28;
  const topRadius = 0.16;
  const height = 6.8 + (variety % 3) * 0.6;
  const curveAngle = ((variety % 4) - 1.5) * 0.18; // Natural lean towards sunlight

  const trunkGeo = new THREE.CylinderGeometry(topRadius, baseRadius, height, 10, segments);
  // Curve the trunk along Y
  const posAttr = trunkGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const normH = y / height;
    const bend = Math.pow(normH, 1.8) * curveAngle * 2.2;
    posAttr.setX(i, posAttr.getX(i) + bend);
  }
  trunkGeo.computeVertexNormals();
  disposables.push(trunkGeo);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#8A5A36',
    roughness: 0.88,
    bumpMap: trunkTex,
    bumpScale: 0.04,
  });
  disposables.push(trunkMat);

  const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
  trunkMesh.position.y = height / 2;
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  treeGroup.add(trunkMesh);

  // Crown Position at top of trunk
  const crownTopX = Math.pow(1.0, 1.8) * curveAngle * 2.2;
  const crownGroup = new THREE.Group();
  crownGroup.position.set(crownTopX, height - 0.2, 0);
  treeGroup.add(crownGroup);

  // Coconuts cluster
  const coconutGeo = new THREE.SphereGeometry(0.14, 6, 6);
  const coconutMat = new THREE.MeshStandardMaterial({ color: '#573E22', roughness: 0.9 });
  disposables.push(coconutGeo, coconutMat);
  for (let c = 0; c < 5; c++) {
    const coconut = new THREE.Mesh(coconutGeo, coconutMat);
    const ca = (c / 5) * Math.PI * 2;
    coconut.position.set(Math.cos(ca) * 0.22, -0.15, Math.sin(ca) * 0.22);
    coconut.castShadow = true;
    crownGroup.add(coconut);
  }

  // Layered fronds (12 to 14 fronds in 2 tiers)
  const frondCount = 13;
  const frondGeo = new THREE.PlaneGeometry(1.4, 3.8, 4, 8);
  frondGeo.translate(0, 1.8, 0); // Pivot at frond base
  // Curve the frond downward
  const fPos = frondGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const y = fPos.getY(i);
    const droop = Math.pow(y / 3.8, 2) * 0.85;
    fPos.setZ(i, fPos.getZ(i) - droop);
  }
  frondGeo.computeVertexNormals();
  disposables.push(frondGeo);

  const frondMat = new THREE.MeshStandardMaterial({
    map: frondTex,
    alphaTest: 0.35,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.55,
  });
  disposables.push(frondMat);

  const frondMeshes: THREE.Mesh[] = [];

  for (let f = 0; f < frondCount; f++) {
    const frondMesh = new THREE.Mesh(frondGeo, frondMat);
    const tier = f % 2 === 0 ? 0 : 1;
    const angle = (f / frondCount) * Math.PI * 2 + (tier * 0.2);
    const pitch = tier === 0 ? 0.75 : 0.45; // Lower tier droops more

    frondMesh.rotation.y = angle;
    frondMesh.rotation.x = pitch;
    frondMesh.castShadow = true;
    crownGroup.add(frondMesh);
    frondMeshes.push(frondMesh);
  }

  // Wind animation callback for this tree
  const updateWind = (time: number, wind: WindSystem) => {
    const windVec = wind.getWindAt(treeGroup.position, time);
    const windSpeed = windVec.length();

    // Trunk sway
    const swayAngle = Math.sin(time * 1.4 + variety * 1.1) * 0.03 * (windSpeed / 5);
    trunkMesh.rotation.z = swayAngle;

    // Fronds flutter with higher frequency
    const flutter = Math.sin(time * 3.5 + variety * 0.7) * 0.06 * (windSpeed / 5);
    crownGroup.rotation.z = swayAngle * 1.2;
    for (let i = 0; i < frondMeshes.length; i++) {
      const f = frondMeshes[i];
      f.rotation.z = flutter * Math.sin(time * 2.2 + i);
    }
  };

  return { group: treeGroup, updateWind };
}

/**
 * Creates dynamic Footprint & Dive Mark Decals on the sand court.
 */
class FootprintSystem {
  private meshPool: THREE.Mesh[] = [];
  private activeDecals: { mesh: THREE.Mesh; alpha: number; decayRate: number }[] = [];
  private group: THREE.Group;
  private footprintMat: THREE.MeshStandardMaterial;

  constructor(parent: THREE.Group, disposables: { dispose: () => void }[]) {
    this.group = new THREE.Group();
    parent.add(this.group);

    const geo = new THREE.PlaneGeometry(0.32, 0.46);
    geo.rotateX(-Math.PI / 2);
    disposables.push(geo);

    this.footprintMat = new THREE.MeshStandardMaterial({
      color: '#B08850', // Darker compressed sand impression
      roughness: 0.98,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposables.push(this.footprintMat);

    // Pre-allocate 36 decal planes to prevent allocation in runtime
    for (let i = 0; i < 36; i++) {
      const mat = this.footprintMat.clone();
      disposables.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.meshPool.push(mesh);
    }
  }

  public addFootprint(x: number, z: number, angle: number, isDive = false): void {
    const mesh = this.meshPool.pop();
    if (!mesh) {
      // Recycle oldest active
      const oldest = this.activeDecals.shift();
      if (!oldest) return;
      this.meshPool.push(oldest.mesh);
      return;
    }

    mesh.position.set(x, 0.003, z);
    mesh.rotation.y = angle;
    mesh.scale.set(isDive ? 2.4 : 1.0, 1.0, isDive ? 3.2 : 1.0);
    mesh.visible = true;

    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.opacity = isDive ? 0.65 : 0.45;

    this.activeDecals.push({
      mesh,
      alpha: mat.opacity,
      decayRate: isDive ? 0.035 : 0.055, // Fades over ~18 - 25 seconds
    });
  }

  public update(dt: number): void {
    for (let i = this.activeDecals.length - 1; i >= 0; i--) {
      const item = this.activeDecals[i];
      item.alpha -= item.decayRate * dt;
      if (item.alpha <= 0.02) {
        item.mesh.visible = false;
        this.meshPool.push(item.mesh);
        this.activeDecals.splice(i, 1);
      } else {
        (item.mesh.material as THREE.MeshStandardMaterial).opacity = item.alpha;
      }
    }
  }
}

/**
 * Sand Particle System for puffs during dives, spikes, and jumps.
 */
class SandParticleSystem {
  private particles: THREE.InstancedMesh;
  private particleCount = 140;
  private dummy = new THREE.Object3D();
  private states: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; maxLife: number; scale: number }[] = [];

  constructor(parent: THREE.Group, disposables: { dispose: () => void }[]) {
    const geo = new THREE.DodecahedronGeometry(0.045, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: '#D8B27E',
      roughness: 0.92,
      transparent: true,
      opacity: 0.85,
    });
    disposables.push(geo, mat);

    this.particles = new THREE.InstancedMesh(geo, mat, this.particleCount);
    this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(this.particles);

    for (let i = 0; i < this.particleCount; i++) {
      this.states.push({
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0.001,
      });
      this.dummy.position.set(0, -10, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.particles.setMatrixAt(i, this.dummy.matrix);
    }
    this.particles.instanceMatrix.needsUpdate = true;
  }

  public emit(x: number, z: number, intensity = 1.0, count = 16): void {
    let spawned = 0;
    for (let i = 0; i < this.particleCount && spawned < count; i++) {
      const p = this.states[i];
      if (p.life <= 0) {
        p.x = x + (Math.random() - 0.5) * 0.4;
        p.y = 0.05;
        p.z = z + (Math.random() - 0.5) * 0.4;
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.8 + Math.random() * 1.4) * intensity;
        p.vx = Math.cos(angle) * speed;
        p.vy = (1.5 + Math.random() * 2.2) * intensity;
        p.vz = Math.sin(angle) * speed;
        p.life = 0.5 + Math.random() * 0.5;
        p.maxLife = p.life;
        p.scale = (0.04 + Math.random() * 0.06) * intensity;
        spawned++;
      }
    }
  }

  public update(dt: number, wind: WindSystem): void {
    let needsUpdate = false;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.states[i];
      if (p.life > 0) {
        needsUpdate = true;
        p.life -= dt;
        p.vy -= 9.8 * dt; // Gravity

        // Wind drift
        const windVec = wind.getWindAt(this.dummy.position.set(p.x, p.y, p.z), 0);
        p.vx += windVec.x * 0.05 * dt;
        p.vz += windVec.z * 0.05 * dt;

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        if (p.y <= 0.01) {
          p.y = 0.01;
          p.vx *= 0.4;
          p.vz *= 0.4;
          p.vy = 0;
        }

        const normLife = Math.max(0, p.life / p.maxLife);
        const curScale = p.scale * normLife;

        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.scale.setScalar(curScale);
        this.dummy.updateMatrix();
        this.particles.setMatrixAt(i, this.dummy.matrix);
      } else if (p.y > -9) {
        p.y = -10;
        this.dummy.position.set(0, -10, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.particles.setMatrixAt(i, this.dummy.matrix);
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      this.particles.instanceMatrix.needsUpdate = true;
    }
  }
}

/**
 * Animated Flying Seagulls for coastal realism.
 */
class SeagullsFlock {
  private mesh: THREE.InstancedMesh;
  private count = 6;
  private dummy = new THREE.Object3D();
  private gulls: { x: number; y: number; z: number; heading: number; speed: number; flapPhase: number }[] = [];

  constructor(parent: THREE.Group, disposables: { dispose: () => void }[]) {
    // V-shaped bird wings geometry
    const geo = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      0, 0, 0.4,   -0.8, 0.1, 0,    0, 0, -0.4,
      0, 0, 0.4,    0, 0, -0.4,     0.8, 0.1, 0,
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    disposables.push(geo);

    const mat = new THREE.MeshBasicMaterial({ color: '#F8FAFC', side: THREE.DoubleSide });
    disposables.push(mat);

    this.mesh = new THREE.InstancedMesh(geo, mat, this.count);
    parent.add(this.mesh);

    for (let i = 0; i < this.count; i++) {
      this.gulls.push({
        x: -25 + Math.random() * 50,
        y: 12 + Math.random() * 8,
        z: -35 + Math.random() * 20,
        heading: Math.random() * Math.PI * 2,
        speed: 4.5 + Math.random() * 2.0,
        flapPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  public update(time: number, dt: number): void {
    for (let i = 0; i < this.count; i++) {
      const g = this.gulls[i];
      g.heading += 0.15 * dt; // Orbit in gentle wide circles
      g.x += Math.cos(g.heading) * g.speed * dt;
      g.z += Math.sin(g.heading) * g.speed * dt;

      // Wing flap animation
      const flap = Math.sin(time * 6.0 + g.flapPhase) * 0.35;

      this.dummy.position.set(g.x, g.y, g.z);
      this.dummy.rotation.set(0, -g.heading + Math.PI / 2, flap);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Builds the complete AAA Beach Environment and attaches it to the parent scene group.
 */
export function buildBeachVolleyballEnvironment(
  parent: THREE.Group,
  disposables: { dispose: () => void }[],
  options?: BeachEnvironmentBuildOptions
): BeachEnvironmentController {
  const container = new THREE.Group();
  parent.add(container);

  // 1. Procedural Trunk & Frond textures
  const trunkTex = createProceduralSandNormalTexture();
  const frondTex = createPalmFrondAlphaTexture();
  disposables.push(trunkTex, frondTex);

  // 2. AAA Palm Trees in realistic coastal groves
  const treeUpdaters: ((time: number, wind: WindSystem) => void)[] = [];
  const treePositions = [
    [-18.5, -16.5, 0],
    [-12.2, -18.0, 1],
    [-6.5, -20.5, 2],
    [6.5, -20.5, 3],
    [12.8, -17.5, 0],
    [19.0, -16.0, 1],
    [-21.0, 6.0, 2],
    [-20.5, 14.0, 3],
    [21.0, 6.0, 0],
    [20.5, 14.0, 1],
  ];

  for (let i = 0; i < treePositions.length; i++) {
    const [tx, tz, variety] = treePositions[i];
    const tree = buildRealisticPalmTree(variety, trunkTex, frondTex, disposables);
    tree.group.position.set(tx, 0, tz);
    tree.group.rotation.y = (i * 1.37) % (Math.PI * 2);
    const scale = 0.85 + (i % 3) * 0.15;
    tree.group.scale.setScalar(scale);
    container.add(tree.group);
    treeUpdaters.push(tree.updateWind);
  }

  // 3. Footprints System
  const footprints = new FootprintSystem(container, disposables);

  // 4. Sand Particle System
  const sandParticles = new SandParticleSystem(container, disposables);

  // 5. Seagulls Flock
  const seagulls = new SeagullsFlock(container, disposables);

  // 6. Coastal Animated Ocean Waves Mesh
  const oceanGeo = new THREE.PlaneGeometry(240, 90, 48, 24);
  oceanGeo.rotateX(-Math.PI / 2);
  disposables.push(oceanGeo);

  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: options?.sunsetMode ? '#9333EA' : options?.nightMode ? '#082F49' : '#0284C7',
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    transmission: 0.15,
  });
  disposables.push(oceanMat);

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(0, -0.012, -55);
  oceanMesh.receiveShadow = true;
  container.add(oceanMesh);

  // 7. Shoreline Foam Strip
  const foamGeo = new THREE.PlaneGeometry(240, 3.5);
  foamGeo.rotateX(-Math.PI / 2);
  disposables.push(foamGeo);

  const foamMat = new THREE.MeshBasicMaterial({
    color: '#F0F9FF',
    transparent: true,
    opacity: 0.78,
  });
  disposables.push(foamMat);

  const foamMesh = new THREE.Mesh(foamGeo, foamMat);
  foamMesh.position.set(0, 0.002, -14.5);
  container.add(foamMesh);

  // 8. Elevated Referee Stand with 3D Referee Figure
  const refStand = buildRefereeStand(disposables);
  refStand.position.set(-5.35, 0, 0); // Positioned beside net at sideline
  container.add(refStand);

  // Controller
  return {
    update: (time: number, dt: number, wind: WindSystem) => {
      // Animate ocean waves vertices
      const pos = oceanGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i);
        const v = pos.getZ(i);
        const wave = Math.sin(u * 0.12 + time * 1.8) * 0.28 + Math.cos(v * 0.15 + time * 1.2) * 0.18;
        pos.setY(i, wave);
      }
      pos.needsUpdate = true;

      // Animate shoreline foam pulsing
      foamMesh.position.z = -14.5 + Math.sin(time * 1.6) * 0.65;
      foamMat.opacity = 0.55 + Math.sin(time * 1.6) * 0.25;

      // Animate trees with WindSystem
      for (const updateTree of treeUpdaters) {
        updateTree(time, wind);
      }

      // Update footprints, particles, seagulls
      footprints.update(dt);
      sandParticles.update(dt, wind);
      seagulls.update(time, dt);
    },
    addFootprint: (x, z, angle, isDive) => {
      footprints.addFootprint(x, z, angle, isDive);
    },
    emitSandBurst: (x, z, intensity, count) => {
      sandParticles.emit(x, z, intensity, count);
    },
    dispose: () => {
      container.parent?.remove(container);
    },
  };
}

/**
 * Elevated official FIVB Referee Stand with padded ladder, platform, and referee figure.
 */
function buildRefereeStand(disposables: { dispose: () => void }[]): THREE.Group {
  const stand = new THREE.Group();

  const metalMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.45, metalness: 0.85 });
  const padMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.55 });
  const refShirtMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.7 });
  const refPantsMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#E2AC85', roughness: 0.65 });
  disposables.push(metalMat, padMat, refShirtMat, refPantsMat, skinMat);

  // Ladder Posts
  const postGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.7, 8);
  disposables.push(postGeo);
  const p1 = new THREE.Mesh(postGeo, metalMat);
  p1.position.set(-0.25, 1.35, -0.25);
  p1.castShadow = true;
  stand.add(p1);

  const p2 = new THREE.Mesh(postGeo, metalMat);
  p2.position.set(0.25, 1.35, -0.25);
  p2.castShadow = true;
  stand.add(p2);

  const p3 = new THREE.Mesh(postGeo, metalMat);
  p3.position.set(-0.25, 1.35, 0.25);
  p3.castShadow = true;
  stand.add(p3);

  const p4 = new THREE.Mesh(postGeo, metalMat);
  p4.position.set(0.25, 1.35, 0.25);
  p4.castShadow = true;
  stand.add(p4);

  // Rungs
  const rungGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6);
  rungGeo.rotateZ(Math.PI / 2);
  disposables.push(rungGeo);
  for (let r = 0; r < 6; r++) {
    const rung = new THREE.Mesh(rungGeo, metalMat);
    rung.position.set(0, 0.4 + r * 0.36, -0.25);
    stand.add(rung);
  }

  // Stand Platform at 2.45m (eye level with 2.43m net cord)
  const platformGeo = new THREE.BoxGeometry(0.7, 0.08, 0.7);
  disposables.push(platformGeo);
  const platform = new THREE.Mesh(platformGeo, padMat);
  platform.position.set(0, 2.45, 0);
  platform.castShadow = true;
  stand.add(platform);

  // Railing
  const railGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6);
  disposables.push(railGeo);
  const r1 = new THREE.Mesh(railGeo, metalMat);
  r1.position.set(-0.32, 2.9, 0.32);
  stand.add(r1);
  const r2 = new THREE.Mesh(railGeo, metalMat);
  r2.position.set(0.32, 2.9, 0.32);
  stand.add(r2);

  // 3D Referee Figure
  const refTorsoGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.65, 8);
  const refHeadGeo = new THREE.SphereGeometry(0.12, 10, 10);
  const refLegGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.7, 6);
  disposables.push(refTorsoGeo, refHeadGeo, refLegGeo);

  const refLegs = new THREE.Mesh(refLegGeo, refPantsMat);
  refLegs.position.set(0, 2.8, 0);
  stand.add(refLegs);

  const refTorso = new THREE.Mesh(refTorsoGeo, refShirtMat);
  refTorso.position.set(0, 3.42, 0);
  refTorso.castShadow = true;
  stand.add(refTorso);

  const refHead = new THREE.Mesh(refHeadGeo, skinMat);
  refHead.position.set(0, 3.88, 0);
  refHead.castShadow = true;
  stand.add(refHead);

  return stand;
}
