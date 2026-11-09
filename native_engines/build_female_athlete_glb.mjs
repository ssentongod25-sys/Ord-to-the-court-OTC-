import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC_GLB = path.resolve('public/models/pro_volleyball_demo_player.glb');
const OUT_GLB = path.resolve('public/models/pro_volleyball_female_player.glb');

// ============================================================================
// Minimal Pure-Node PNG Decoder / Encoder (for Skin & Kit PBR Texture Polish)
// ============================================================================
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(typeStr, dataBuf) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length, 0);
  const typeBuf = Buffer.from(typeStr, 'ascii');
  const crcInput = Buffer.concat([typeBuf, dataBuf]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngRGBA(pngBuf) {
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  const idatParts = [];

  while (offset < pngBuf.length) {
    const len = pngBuf.readUInt32BE(offset);
    const type = pngBuf.slice(offset + 4, offset + 8).toString('ascii');
    const chunkData = pngBuf.slice(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8];
      colorType = chunkData[9];
    } else if (type === 'IDAT') {
      idatParts.push(chunkData);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }

  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
    return null;
  }
  const channels = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idatParts));
  const stride = width * channels;
  const rgba = new Uint8Array(width * height * 4);
  const prevRow = new Uint8Array(stride);
  const curRow = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    for (let x = 0; x < stride; x++) {
      const byte = raw[rowStart + 1 + x];
      const a = x >= channels ? curRow[x - channels] : 0;
      const b = prevRow[x];
      const c = x >= channels ? prevRow[x - channels] : 0;
      let recon = byte;
      if (filter === 1) recon = (byte + a) & 0xff;
      else if (filter === 2) recon = (byte + b) & 0xff;
      else if (filter === 3) recon = (byte + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (byte + paethPredictor(a, b, c)) & 0xff;
      curRow[x] = recon;
    }
    for (let px = 0; px < width; px++) {
      const di = (y * width + px) * 4;
      const si = px * channels;
      rgba[di] = curRow[si];
      rgba[di + 1] = curRow[si + 1];
      rgba[di + 2] = curRow[si + 2];
      rgba[di + 3] = channels === 4 ? curRow[si + 3] : 255;
    }
    prevRow.set(curRow);
  }
  return { width, height, rgba };
}

function encodePngRGBA(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowLen = width * 4 + 1;
  const raw = Buffer.alloc(rowLen * height);
  for (let y = 0; y < height; y++) {
    const rOff = y * rowLen;
    raw[rOff] = 1; // Sub filter for good compression
    for (let x = 0; x < width * 4; x++) {
      const cur = rgba[y * width * 4 + x];
      const left = x >= 4 ? rgba[y * width * 4 + x - 4] : 0;
      raw[rOff + 1 + x] = (cur - left) & 0xff;
    }
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ============================================================================
// Smooth Math Helpers & Anatomical Female Displacement Field
// ============================================================================
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function gaussian(x, mu, sigma) {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

const STATURE_Y = 0.936; // 1.985m -> ~1.858m pro female athlete stature
const SHOULDER_NARROW_X = 0.865; // Narrower female biacromial span

/**
 * Maps an original Male HM08 world coordinate (x, y, z) to a sculpted Female athlete coordinate.
 * Carefully preserves joint continuity, eye socket alignment, ground plane Y=0, and natural proportions.
 */
function mapMalePointToFemale(x, y, z, options = {}) {
  const { isEyeOrOral = false, isGarment = false, garmentPush = 0 } = options;
  const ax = Math.abs(x);
  const sx = x >= 0 ? 1 : -1;

  // 1. Base vertical stature curve (slightly longer relative leg line, refined torso)
  let ny = y * STATURE_Y;

  // 2. Craniofacial & Neck Region (y > 1.63)
  if (y > 1.62) {
    const headBlend = smoothstep(1.62, 1.73, y);
    const neckWeight = gaussian(y, 1.695, 0.042);

    let nx = x;
    let nz = z;

    // Slender female neck & smooth throat (no laryngeal prominence)
    nx *= 1 - 0.135 * neckWeight;
    nz *= 1 - 0.11 * neckWeight;
    if (z > 0.03) {
      nz -= 0.0028 * neckWeight * smoothstep(0.02, 0.09, z);
    }

    if (!isEyeOrOral) {
      // Jawline & chin refinement (y in 1.72..1.83)
      const jawBand = gaussian(y, 1.772, 0.036) * headBlend;
      nx *= 1 - 0.125 * jawBand;
      // Lift chin/jaw contour subtly
      ny += 0.0028 * gaussian(y, 1.748, 0.024) * smoothstep(0.06, 0.16, z);
      // Soften square lateral mandible corners
      if (ax > 0.032 && z > 0.05) {
        nz -= 0.0026 * jawBand * smoothstep(0.032, 0.075, ax);
      }

      // Malar cheekbone sculpt (y ~ 1.832, |x| ~ 0.048, z > 0.10)
      const cheekBand = gaussian(y, 1.832, 0.021) * gaussian(ax, 0.048, 0.018) * smoothstep(0.08, 0.15, z);
      nx += sx * 0.0018 * cheekBand;
      nz += 0.0032 * cheekBand;

      // Smooth supraorbital brow ridge (y ~ 1.874, z > 0.135)
      const browBand = gaussian(y, 1.875, 0.016) * smoothstep(0.125, 0.175, z);
      nz -= 0.0025 * browBand;

      // Refined feminine nasal bridge & alar width (y in 1.805..1.86, |x| < 0.024, z > 0.16)
      const noseBand = gaussian(y, 1.828, 0.022) * (1 - smoothstep(0.006, 0.024, ax)) * smoothstep(0.155, 0.195, z);
      nx *= 1 - 0.14 * noseBand;
      ny += 0.0012 * gaussian(y, 1.812, 0.012) * smoothstep(0.175, 0.21, z);

      // Natural fuller upper/lower lips (y in 1.768..1.796, |x| < 0.026, z > 0.162)
      const lipBand = gaussian(y, 1.782, 0.010) * (1 - smoothstep(0.008, 0.026, ax)) * smoothstep(0.158, 0.19, z);
      nz += 0.0018 * lipBand;

      // Slightly narrower cranial temple width
      nx *= 1 - 0.045 * smoothstep(1.80, 1.94, y);
    } else {
      // Eyes & oral cavity: apply clean cranial width alignment so eyeballs stay spherical & flush in sockets
      nx *= 1 - 0.045 * smoothstep(1.80, 1.94, y);
    }

    return [nx, ny, nz];
  }

  // 3. Arms, Forearms & 5-Fingered Hands (lateral to trunk: ax > 0.185 and y > 0.94)
  const armMask = smoothstep(0.182, 0.225, ax) * smoothstep(0.93, 1.03, y);
  if (armMask > 0.001) {
    // Estimate arm centerline in bind pose from y
    const tArm = clamp((1.58 - y) / 0.56, 0, 1);
    const armAxisX = sx * (0.221 + tArm * 0.085);
    const armAxisZ = -0.020 - (tArm > 0.5 ? (tArm - 0.5) * 0.20 : tArm * 0.036);

    // Shift shoulder & arm inward to narrower female clavicle/glenoid position
    const inwardShift = sx * -0.029;
    const dx = x - armAxisX;
    const dz = z - armAxisZ;
    // Slim bicep/forearm/wrist cross-section by 15% (preserving delicate hand length)
    const radialScale = y < 1.08 ? 0.90 : 0.84;

    const armX = armAxisX + inwardShift + dx * radialScale;
    const armZ = armAxisZ + dz * radialScale;

    if (armMask >= 0.999) {
      return [armX, ny, armZ];
    }
    // Smooth blend at shoulder/axilla transition
    const torsoPt = mapTorsoAndLegs(x, y, z, ny, isGarment, garmentPush);
    return [
      torsoPt[0] * (1 - armMask) + armX * armMask,
      torsoPt[1] * (1 - armMask) + ny * armMask,
      torsoPt[2] * (1 - armMask) + armZ * armMask,
    ];
  }

  return mapTorsoAndLegs(x, y, z, ny, isGarment, garmentPush);
}

function mapTorsoAndLegs(x, y, z, ny, isGarment, garmentPush) {
  const ax = Math.abs(x);
  const sx = x >= 0 ? 1 : -1;
  let nx = x;
  let nz = z;

  // Upper ribcage & shoulder span narrowing (y in 1.30..1.64)
  const shoulderBand = smoothstep(1.26, 1.54, y) * (1 - smoothstep(1.62, 1.70, y));
  nx *= 1 - (1 - SHOULDER_NARROW_X) * shoulderBand;
  nz *= 1 - 0.06 * shoulderBand;

  // Tapered athletic female waist (centered at y = 1.21)
  const waistBand = gaussian(y, 1.21, 0.075);
  nx *= 1 - 0.145 * waistBand;
  nz *= 1 - 0.105 * waistBand;

  // Female pelvic / hip flare & toned gluteal curve (centered at y = 1.00)
  const hipBand = gaussian(y, 1.00, 0.085);
  nx *= 1 + 0.048 * hipBand;
  if (z < -0.02) {
    // Subtle athletic gluteal contour
    nz -= 0.0095 * gaussian(y, 0.965, 0.068) * smoothstep(-0.01, -0.09, z);
  }

  // Anatomically contoured female athletic chest / sports-bra silhouette (y in 1.33..1.51, z > 0.02)
  if (y > 1.30 && y < 1.54 && z > 0.01) {
    const bustY = gaussian(y, 1.422, 0.046);
    // Dual anatomical lobes at |x| ~ 0.068 with soft sport-compression bridge across sternum
    const lobeX = gaussian(ax, 0.068, 0.042) + (isGarment ? 0.36 * gaussian(ax, 0.0, 0.038) : 0.14 * gaussian(ax, 0.0, 0.032));
    const frontMask = smoothstep(0.01, 0.085, z);
    const bustProj = (isGarment ? 0.0225 : 0.0195) * bustY * lobeX * frontMask;
    nz += bustProj;
    ny += 0.002 * bustY * lobeX * frontMask;
  }

  // Legs, Knees, Calves & Court Shoes (y < 0.96)
  if (y < 0.96) {
    const legBlend = smoothstep(0.96, 0.80, y);
    // Leg axis X goes from +-0.124 at hip to +-0.145 at knee to +-0.168 at ankle
    const legCenterMag = y > 0.58
      ? 0.124 + ((0.96 - y) / 0.38) * 0.021
      : 0.145 + ((0.58 - Math.max(0.08, y)) / 0.50) * 0.023;
    const targetLegCenterMag = legCenterMag * 0.915; // Slightly narrower female hip/stance track
    const localDx = x - sx * legCenterMag;

    // Toned feminine thigh -> slender knee -> sculpted calf -> sleek shoe
    const crossScale =
      y > 0.62
        ? 0.91 // toned athletic upper/mid thigh
        : y > 0.44
        ? 0.86 // slender knee joint
        : y > 0.22
        ? 0.87 // sculpted athletic calf
        : 0.89; // sleek court shoe width

    const legX = sx * targetLegCenterMag + localDx * crossScale;
    const legZ = z * (y < 0.22 ? 0.93 : crossScale);

    nx = nx * (1 - legBlend) + legX * legBlend;
    nz = nz * (1 - legBlend) + legZ * legBlend;
  }

  if (garmentPush > 0) {
    const radial = Math.hypot(nx, nz);
    if (radial > 1e-4) {
      nx += (nx / radial) * garmentPush;
      nz += (nz / radial) * garmentPush;
    }
  }

  // Preserve exact floor contact at y = 0
  if (y <= 0.002) ny = 0;

  return [nx, ny, nz];
}

// ============================================================================
// Recompute Smooth Vertex Normals (with Spatial Seam Welding)
// ============================================================================
function recomputeSmoothNormals(positions, indices) {
  const vCount = positions.length / 3;
  const normals = new Float32Array(positions.length);

  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;

    const abx = positions[b] - positions[a];
    const aby = positions[b + 1] - positions[a + 1];
    const abz = positions[b + 2] - positions[a + 2];

    const acx = positions[c] - positions[a];
    const acy = positions[c + 1] - positions[a + 1];
    const acz = positions[c + 2] - positions[a + 2];

    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;

    normals[a] += nx;
    normals[a + 1] += ny;
    normals[a + 2] += nz;
    normals[b] += nx;
    normals[b + 1] += ny;
    normals[b + 2] += nz;
    normals[c] += nx;
    normals[c + 1] += ny;
    normals[c + 2] += nz;
  }

  // Weld coincident UV-seam vertices so normals are seamless
  const buckets = new Map();
  const inv = 1 / 0.0012;
  for (let v = 0; v < vCount; v++) {
    const key = `${Math.round(positions[v * 3] * inv)}_${Math.round(positions[v * 3 + 1] * inv)}_${Math.round(positions[v * 3 + 2] * inv)}`;
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(v);
  }

  for (const list of buckets.values()) {
    let sx = 0, sy = 0, sz = 0;
    for (const v of list) {
      sx += normals[v * 3];
      sy += normals[v * 3 + 1];
      sz += normals[v * 3 + 2];
    }
    const len = Math.hypot(sx, sy, sz) || 1;
    sx /= len;
    sy /= len;
    sz /= len;
    for (const v of list) {
      normals[v * 3] = sx;
      normals[v * 3 + 1] = sy;
      normals[v * 3 + 2] = sz;
    }
  }

  return normals;
}

// ============================================================================
// Procedural 3D Female Hairstyle Mesh Builders (Skinned to head/neck/spine)
// ============================================================================
function createCrownCapGeometry(headCenterY, headCenterZ) {
  const pos = [];
  const uvs = [];
  const joints = [];
  const weights = [];
  const idx = [];

  const rings = 14;
  const segs = 28;
  const rx = 0.084;
  const ry = 0.098;
  const rz = 0.098;

  for (let r = 0; r <= rings; r++) {
    const v = r / rings; // 0 = crown top, 1 = hairline rim
    const phi = v * Math.PI * 0.58;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = u * Math.PI * 2; // 0 = +Z front, PI = -Z back
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Higher hairline across front face (cosT > 0.25) so forehead & face stay clean & open!
      const frontCut = Math.max(0, cosT);
      const effectivePhi = phi * (1 - 0.36 * Math.pow(frontCut, 1.5));
      const sp = Math.sin(effectivePhi);
      const cp = Math.cos(effectivePhi);

      // Subtle strand ridge micro-relief
      const strandWave = 1 + 0.018 * Math.sin(theta * 18);
      const px = rx * sp * sinT * strandWave;
      const py = headCenterY + ry * cp + 0.008;
      const pz = headCenterZ + rz * sp * cosT * strandWave - 0.006;

      pos.push(px, py, pz);
      uvs.push(u, v * 0.5);
      joints.push(18, 13, 0, 0); // joint 18 = head
      weights.push(1, 0, 0, 0);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + segs + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  return { pos, uvs, joints, weights, idx };
}

function appendTubeSweep(target, spinePts, segs = 18) {
  const baseVert = target.pos.length / 3;
  for (let i = 0; i < spinePts.length; i++) {
    const pt = spinePts[i];
    const prev = spinePts[Math.max(0, i - 1)];
    const next = spinePts[Math.min(spinePts.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    let tz = next.z - prev.z;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen; ty /= tLen; tz /= tLen;

    // Orthonormal frame (right = X-aligned, bitangent = cross)
    let rx = 1, ry = 0, rz = 0;
    const dot = rx * tx + ry * ty + rz * tz;
    rx -= dot * tx; ry -= dot * ty; rz -= dot * tz;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    rx /= rLen; ry /= rLen; rz /= rLen;

    const bx = ty * rz - tz * ry;
    const by = tz * rx - tx * rz;
    const bz = tx * ry - ty * rx;

    const vCoord = i / (spinePts.length - 1);
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const ang = u * Math.PI * 2;
      const lobe = 1 + (pt.lobeAmp || 0.04) * Math.sin(ang * (pt.lobes || 8) + i * 0.45);
      const radX = pt.rx * lobe;
      const radB = (pt.rz ?? pt.rx) * lobe;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);

      const px = pt.x + rx * ca * radX + bx * sa * radB;
      const py = pt.y + ry * ca * radX + by * sa * radB;
      const pz = pt.z + rz * ca * radX + bz * sa * radB;

      target.pos.push(px, py, pz);
      target.uvs.push(u, 0.5 + vCoord * 0.5);
      target.joints.push(18, 13, 4, 0); // head (18), neck_01 (13), spine_03 (4)
      const wHead = pt.wHead ?? 1;
      const wNeck = pt.wNeck ?? 0;
      const wSpine = Math.max(0, 1 - wHead - wNeck);
      target.joints.length; // keep aligned
      target.weights.push(wHead, wNeck, wSpine, 0);
    }
  }

  for (let i = 0; i < spinePts.length - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const a = baseVert + i * (segs + 1) + s;
      const b = a + segs + 1;
      target.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

function finalizeHairGeometry(g) {
  const positions = new Float32Array(g.pos);
  const indices = new Uint32Array(g.idx);
  const normals = recomputeSmoothNormals(positions, indices);
  return {
    positions,
    normals,
    uvs: new Float32Array(g.uvs),
    joints: new Uint8Array(g.joints),
    weights: new Float32Array(g.weights),
    indices,
  };
}

function buildFemaleHairMeshes(headY, headZ) {
  // 1. Hair_HighPonytail: Crown cap + elastic wrap + dynamic sweeping high ponytail
  const pony = createCrownCapGeometry(headY, headZ);
  const ponyPts = [];
  const totalP = 18;
  for (let i = 0; i <= totalP; i++) {
    const t = i / totalP;
    const archY = headY + 0.055 + Math.sin(t * Math.PI * 0.32) * 0.024 - Math.pow(t, 1.48) * 0.34;
    const archZ = headZ - 0.088 - Math.sin(t * Math.PI * 0.65) * 0.082 - t * 0.032;
    const rx = t < 0.08 ? 0.022 : Math.sin(Math.min(0.96, t * 0.92 + 0.12) * Math.PI) * 0.038 + 0.004 * (1 - t);
    const rz = rx * 0.82;
    const wHead = clamp(1 - t * 0.42, 0.56, 1.0);
    const wNeck = (1 - wHead) * 0.78;
    ponyPts.push({ x: 0, y: archY, z: archZ, rx, rz, lobes: 10, lobeAmp: 0.06, wHead, wNeck });
  }
  appendTubeSweep(pony, ponyPts, 20);

  // 2. Hair_BraidedPonytail: Crown cap + 3-strand sinusoidal sculpted braid cascading down back
  const braid = createCrownCapGeometry(headY, headZ);
  const braidPts = [];
  const totalB = 22;
  for (let i = 0; i <= totalB; i++) {
    const t = i / totalB;
    const by = headY + 0.028 - t * 0.38;
    const bz = headZ - 0.092 - Math.sin(t * Math.PI * 0.75) * 0.046;
    const bx = Math.sin(t * Math.PI * 7) * 0.0055 * (1 - t * 0.5);
    const rad = (1 - Math.pow(t, 1.6) * 0.78) * 0.026 + 0.004;
    const wHead = clamp(1 - t * 0.48, 0.50, 1.0);
    const wNeck = (1 - wHead) * 0.72;
    braidPts.push({ x: bx, y: by, z: bz, rx: rad * 1.12, rz: rad * 0.85, lobes: 3, lobeAmp: 0.16, wHead, wNeck });
  }
  appendTubeSweep(braid, braidPts, 16);

  // 3. Hair_AthleticBun: Crown cap + full sculpted high crown chignon bun
  const bun = createCrownCapGeometry(headY, headZ);
  const bunPts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const rad = Math.sin(t * Math.PI) * 0.044 + 0.005;
    bunPts.push({
      x: 0,
      y: headY + 0.058 + (t - 0.5) * 0.068,
      z: headZ - 0.088 - Math.sin(t * Math.PI) * 0.022,
      rx: rad,
      rz: rad * 0.92,
      lobes: 7,
      lobeAmp: 0.05,
      wHead: 1,
      wNeck: 0,
    });
  }
  appendTubeSweep(bun, bunPts, 18);

  // 4. Hair_SleekBob: Crown cap + sculpted tucked athletic bob drapes along sides & nape
  const bob = createCrownCapGeometry(headY, headZ);
  for (const side of [-1, 1]) {
    const sidePts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      sidePts.push({
        x: side * (0.068 + Math.sin(t * Math.PI) * 0.010 - t * 0.008),
        y: headY + 0.032 - t * 0.165,
        z: headZ - 0.018 - t * 0.022,
        rx: (1 - t * 0.55) * 0.022 + 0.004,
        rz: 0.038 * (1 - t * 0.35),
        lobes: 6,
        lobeAmp: 0.04,
        wHead: clamp(1 - t * 0.25, 0.75, 1),
        wNeck: clamp(t * 0.25, 0, 0.25),
      });
    }
    appendTubeSweep(bob, sidePts, 14);
  }
  const napePts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    napePts.push({
      x: 0,
      y: headY + 0.028 - t * 0.17,
      z: headZ - 0.084 - Math.sin(t * Math.PI) * 0.014,
      rx: 0.066 * (1 - t * 0.28),
      rz: 0.022 * (1 - t * 0.45),
      lobes: 8,
      lobeAmp: 0.04,
      wHead: clamp(1 - t * 0.28, 0.72, 1),
      wNeck: clamp(t * 0.28, 0, 0.28),
    });
  }
  appendTubeSweep(bob, napePts, 16);

  return {
    Hair_HighPonytail: finalizeHairGeometry(pony),
    Hair_BraidedPonytail: finalizeHairGeometry(braid),
    Hair_AthleticBun: finalizeHairGeometry(bun),
    Hair_SleekBob: finalizeHairGeometry(bob),
  };
}

// ============================================================================
// Build Female GLB Asset from MakeHuman HM08 Base
// ============================================================================
const srcBuf = fs.readFileSync(SRC_GLB);
const jsonLen = srcBuf.readUInt32LE(12);
const gltf = JSON.parse(srcBuf.slice(20, 20 + jsonLen).toString('utf8'));
const binStart = 28 + jsonLen;
const srcBin = srcBuf.slice(binStart);

function readAccessorTyped(accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
  const len = acc.count * comps;

  if (acc.componentType === 5126) {
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = srcBin.readFloatLE(off + i * 4);
    return out;
  }
  if (acc.componentType === 5123) {
    const out = new Uint16Array(len);
    for (let i = 0; i < len; i++) out[i] = srcBin.readUInt16LE(off + i * 2);
    return out;
  }
  if (acc.componentType === 5125) {
    const out = new Uint32Array(len);
    for (let i = 0; i < len; i++) out[i] = srcBin.readUInt32LE(off + i * 4);
    return out;
  }
  if (acc.componentType === 5121) {
    return new Uint8Array(srcBin.buffer, srcBin.byteOffset + off, len).slice();
  }
  throw new Error(`Unsupported componentType ${acc.componentType}`);
}

// 1. Recompute 53-joint Female Skeleton World Positions, Node Local Translations & InverseBindMatrices
const skin = gltf.skins[0];
const oldIbm = readAccessorTyped(skin.inverseBindMatrices);
const parentOfNode = new Map();
gltf.nodes.forEach((n, pIdx) => {
  (n.children || []).forEach((cIdx) => parentOfNode.set(cIdx, pIdx));
});

const oldJointWorld = new Map();
const newJointWorld = new Map();

for (let k = 0; k < skin.joints.length; k++) {
  const nIdx = skin.joints[k];
  const wx = -oldIbm[k * 16 + 12];
  const wy = -oldIbm[k * 16 + 13];
  const wz = -oldIbm[k * 16 + 14];
  oldJointWorld.set(nIdx, [wx, wy, wz]);

  if (k === 0) {
    newJointWorld.set(nIdx, [0, 0, 0]);
  } else {
    const mapped = mapMalePointToFemale(wx, wy, wz);
    newJointWorld.set(nIdx, mapped);
  }
}

// Update local translations of all skeleton nodes so forward kinematics === newJointWorld
for (let k = 1; k < skin.joints.length; k++) {
  const nIdx = skin.joints[k];
  const pIdx = parentOfNode.get(nIdx);
  const curW = newJointWorld.get(nIdx);
  const parW = pIdx !== undefined && newJointWorld.has(pIdx) ? newJointWorld.get(pIdx) : [0, 0, 0];
  gltf.nodes[nIdx].translation = [
    Number((curW[0] - parW[0]).toFixed(6)),
    Number((curW[1] - parW[1]).toFixed(6)),
    Number((curW[2] - parW[2]).toFixed(6)),
  ];
}

const newIbm = new Float32Array(skin.joints.length * 16);
for (let k = 0; k < skin.joints.length; k++) {
  const nIdx = skin.joints[k];
  const [wx, wy, wz] = newJointWorld.get(nIdx);
  const base = k * 16;
  newIbm[base + 0] = 1;
  newIbm[base + 5] = 1;
  newIbm[base + 10] = 1;
  newIbm[base + 12] = -wx;
  newIbm[base + 13] = -wy;
  newIbm[base + 14] = -wz;
  newIbm[base + 15] = 1;
}

// 2. Process Images (Clean Female Skin Albedo + Flagship Women's Championship #10 Kit)
const imageBuffers = gltf.images.map((im) => {
  const bv = gltf.bufferViews[im.bufferView];
  return Buffer.from(srcBin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength));
});

// Polish Img 0 (Tex_Skin_Albedo): brighten any lower-face beard shadow & add subtle natural lip/cheek warmth
const skinDecoded = decodePngRGBA(imageBuffers[0]);
if (skinDecoded) {
  const { width, height, rgba } = skinDecoded;
  // Sample clean mid-forehead/cheek skin reference tone by computing median warm skin RGB across upper-bright skin pixels
  let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
  for (let i = 0; i < rgba.length; i += 16) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    if (r > 165 && g > 120 && b > 95 && r > g && g > b) {
      sumR += r; sumG += g; sumB += b; cnt++;
    }
  }
  const refR = cnt > 0 ? sumR / cnt : 224;
  const refG = cnt > 0 ? sumG / cnt : 174;
  const refB = cnt > 0 ? sumB / cnt : 146;

  for (let p = 0; p < width * height; p++) {
    const i = p * 4;
    let r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    // Lift cool/desaturated stubble-like grey-brown pixels toward smooth luminous skin tone
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const warmth = r - b;
    if (lum > 45 && lum < 168 && warmth < 34) {
      const lift = clamp((168 - lum) / 125, 0, 0.72);
      r = Math.round(r * (1 - lift) + refR * lift);
      g = Math.round(g * (1 - lift) + refG * lift);
      b = Math.round(b * (1 - lift) + refB * lift);
    }
    // Slight overall soft warm radiance (+3% brightness, natural rosy undertone)
    rgba[i] = clamp(Math.round(r * 1.035), 0, 255);
    rgba[i + 1] = clamp(Math.round(g * 1.025), 0, 255);
    rgba[i + 2] = clamp(Math.round(b * 1.02), 0, 255);
  }
  imageBuffers[0] = encodePngRGBA(width, height, rgba);
}

// 3. Transform & Tailor Meshes (Removing Beard_3D & Replacing Male Hair with 4 Female Hairstyles + CurlyCrop)
const headJointWorld = newJointWorld.get(skin.joints[18]);
const femaleHair = buildFemaleHairMeshes(headJointWorld[1] + 0.042, headJointWorld[2] + 0.068);

const keptMeshes = [];

for (const m of gltf.meshes) {
  if (m.name === 'Beard_3D' || m.name === 'Hair_TexturedShort' || m.name === 'Hair_SlickedBun') {
    continue;
  }

  const prim = m.primitives[0];
  const srcPos = readAccessorTyped(prim.attributes.POSITION);
  const srcUv = readAccessorTyped(prim.attributes.TEXCOORD_0);
  const srcJoints = readAccessorTyped(prim.attributes.JOINTS_0);
  const srcWeights = readAccessorTyped(prim.attributes.WEIGHTS_0);
  const srcIndices = readAccessorTyped(prim.indices);

  const vCount = srcPos.length / 3;
  const newPos = new Float32Array(srcPos.length);

  const isEyeOrOral = m.name === 'Eyes_IrisSclera' || m.name === 'Eyes_Cornea' || m.name === 'Teeth_Oral';
  const isEyebrow = m.name === 'Eyebrows_3D';
  const isEyelash = m.name === 'Eyelashes_3D';
  const isJersey = m.name === 'Volleyball_Jersey';
  const isShorts = m.name === 'Volleyball_Shorts';
  const isKnee = m.name === 'Knee_Pads';
  const isSleeve = m.name === 'Compression_Arm_Sleeve';

  for (let v = 0; v < vCount; v++) {
    let x = srcPos[v * 3];
    let y = srcPos[v * 3 + 1];
    let z = srcPos[v * 3 + 2];

    if (isShorts) {
      // Tailor shorts in-seam to authentic FIVB women's stretch mid-thigh cut (raise hem from 0.652 -> 0.805)
      if (y < 0.96) {
        const tHem = clamp((0.96 - y) / (0.96 - 0.652), 0, 1);
        y = 0.96 - tHem * 0.165;
      }
    }

    if (isJersey) {
      // Tailor women's jersey into sleek athletic cap-sleeves & contoured waist/hip hem
      const ax = Math.abs(x);
      if (ax > 0.195 && y > 1.38) {
        const sleeveTrim = smoothstep(0.195, 0.31, ax);
        x *= 1 - 0.22 * sleeveTrim;
        y += 0.048 * sleeveTrim;
      }
    }

    const garmentPush = isJersey ? 0.0018 : isShorts ? 0.0015 : isKnee ? 0.0018 : isSleeve ? 0.0015 : 0;
    let [nx, ny, nz] = mapMalePointToFemale(x, y, z, {
      isEyeOrOral,
      isGarment: isJersey || isShorts || isKnee || isSleeve,
      garmentPush,
    });

    if (isEyebrow) {
      // Refined feminine outer brow arch
      const outer = smoothstep(0.022, 0.062, Math.abs(x));
      ny += 0.0024 * outer;
      nz += 0.0008;
    } else if (isEyelash) {
      // Curled fuller upper lashes
      ny += 0.0011;
      nz += 0.0015;
    }

    newPos[v * 3] = nx;
    newPos[v * 3 + 1] = ny;
    newPos[v * 3 + 2] = nz;
  }

  const newNormals = recomputeSmoothNormals(newPos, srcIndices);

  keptMeshes.push({
    name: m.name,
    material: prim.material,
    positions: newPos,
    normals: newNormals,
    uvs: srcUv,
    joints: srcJoints,
    weights: srcWeights,
    indices: new Uint32Array(srcIndices),
  });
}

// Find hair material indices from original gltf
const matIdxCurly = gltf.materials.findIndex((m) => m.name === 'Mat_Hair_Curly');
const matIdxShort = gltf.materials.findIndex((m) => m.name === 'Mat_Hair_Short');
const matIdxBun = gltf.materials.findIndex((m) => m.name === 'Mat_Hair_SlickedBun');

keptMeshes.push(
  {
    name: 'Hair_HighPonytail',
    material: matIdxShort >= 0 ? matIdxShort : 7,
    ...femaleHair.Hair_HighPonytail,
  },
  {
    name: 'Hair_BraidedPonytail',
    material: matIdxCurly >= 0 ? matIdxCurly : 7,
    ...femaleHair.Hair_BraidedPonytail,
  },
  {
    name: 'Hair_AthleticBun',
    material: matIdxBun >= 0 ? matIdxBun : 9,
    ...femaleHair.Hair_AthleticBun,
  },
  {
    name: 'Hair_SleekBob',
    material: matIdxShort >= 0 ? matIdxShort : 8,
    ...femaleHair.Hair_SleekBob,
  }
);

// ============================================================================
// Assemble Clean Binary GLB (JSON + Aligned BIN Chunk)
// ============================================================================
const binParts = [];
let byteCursor = 0;
const newBufferViews = [];
const newAccessors = [];

function pushBufferView(buf, target) {
  const pad = (4 - (byteCursor % 4)) % 4;
  if (pad > 0) {
    binParts.push(Buffer.alloc(pad));
    byteCursor += pad;
  }
  const bvIdx = newBufferViews.length;
  const view = { buffer: 0, byteOffset: byteCursor, byteLength: buf.length };
  if (target) view.target = target;
  newBufferViews.push(view);
  binParts.push(buf);
  byteCursor += buf.length;
  return bvIdx;
}

function pushAccessor(typedArr, componentType, typeStr, target) {
  const buf = Buffer.from(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
  const bvIdx = pushBufferView(buf, target);
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[typeStr];
  const count = typedArr.length / comps;
  const acc = {
    bufferView: bvIdx,
    componentType,
    count,
    type: typeStr,
  };
  if (typeStr === 'VEC3') {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 3; c++) {
        const v = typedArr[i * 3 + c];
        if (v < min[c]) min[c] = v;
        if (v > max[c]) max[c] = v;
      }
    }
    acc.min = min;
    acc.max = max;
  }
  const accIdx = newAccessors.length;
  newAccessors.push(acc);
  return accIdx;
}

// 1. Skin InverseBindMatrices accessor
const ibmAccIdx = pushAccessor(newIbm, 5126, 'MAT4');

// 2. Mesh Accessors
const outMeshes = keptMeshes.map((km) => {
  const posAcc = pushAccessor(km.positions, 5126, 'VEC3', 34962);
  const nrmAcc = pushAccessor(km.normals, 5126, 'VEC3', 34962);
  const uvAcc = pushAccessor(km.uvs, 5126, 'VEC2', 34962);
  const jntComp = km.joints instanceof Uint16Array ? 5123 : 5121;
  const jntAcc = pushAccessor(km.joints, jntComp, 'VEC4', 34962);
  const wgtAcc = pushAccessor(km.weights, 5126, 'VEC4', 34962);
  const idxAcc = pushAccessor(km.indices, 5125, 'SCALAR', 34963);

  return {
    name: km.name,
    primitives: [
      {
        attributes: {
          POSITION: posAcc,
          NORMAL: nrmAcc,
          TEXCOORD_0: uvAcc,
          JOINTS_0: jntAcc,
          WEIGHTS_0: wgtAcc,
        },
        indices: idxAcc,
        material: km.material,
        mode: 4,
      },
    ],
  };
});

// 3. Embedded PNG Images
const outImages = gltf.images.map((im, i) => {
  const bvIdx = pushBufferView(imageBuffers[i]);
  return {
    name: im.name,
    mimeType: im.mimeType || 'image/png',
    bufferView: bvIdx,
  };
});

// 4. Rebuild Scene Nodes: Keep skeleton hierarchy nodes cleanly + attach one SkinnedMesh node per keptMesh under Root (node 0)
const jointNodeSet = new Set(skin.joints);
const cleanNodes = [];
const oldToNewNodeIdx = new Map();

// Preserve Root node (0) and all skeleton joint nodes first
const rootOldIdx = gltf.scenes[0].nodes[0];
function cloneSkeletonSubtree(oldIdx) {
  const oldNode = gltf.nodes[oldIdx];
  const newIdx = cleanNodes.length;
  oldToNewNodeIdx.set(oldIdx, newIdx);
  const copy = { name: oldNode.name };
  if (oldNode.translation) copy.translation = oldNode.translation;
  if (oldNode.rotation) copy.rotation = oldNode.rotation;
  if (oldNode.scale) copy.scale = oldNode.scale;
  cleanNodes.push(copy);

  const keptChildren = [];
  for (const ch of oldNode.children || []) {
    if (jointNodeSet.has(ch)) {
      keptChildren.push(cloneSkeletonSubtree(ch));
    }
  }
  if (keptChildren.length > 0) copy.children = keptChildren;
  return newIdx;
}

const newRootIdx = cloneSkeletonSubtree(rootOldIdx);
if (!cleanNodes[newRootIdx].children) cleanNodes[newRootIdx].children = [];

outMeshes.forEach((m, mIdx) => {
  const meshNodeIdx = cleanNodes.length;
  cleanNodes.push({
    name: m.name,
    mesh: mIdx,
    skin: 0,
  });
  cleanNodes[newRootIdx].children.push(meshNodeIdx);
});

const outSkin = {
  name: 'MakeHuman_Female_53Bone_Skin',
  inverseBindMatrices: ibmAccIdx,
  joints: skin.joints.map((oldJ) => oldToNewNodeIdx.get(oldJ)),
  skeleton: oldToNewNodeIdx.get(skin.joints[0]),
};

const padBin = (4 - (byteCursor % 4)) % 4;
if (padBin > 0) {
  binParts.push(Buffer.alloc(padBin));
  byteCursor += padBin;
}
const finalBin = Buffer.concat(binParts);

const outGltf = {
  asset: {
    version: '2.0',
    generator: 'VolleyWorld Pro — Female Athlete HM08 Sculpted GLB Pipeline',
    copyright: 'CC0 1.0 Universal (MakeHuman Community HM08 Female Anatomy & Garments)',
  },
  scene: 0,
  scenes: [{ name: 'FemaleProVolleyballAthlete', nodes: [newRootIdx] }],
  nodes: cleanNodes,
  skins: [outSkin],
  meshes: outMeshes,
  materials: gltf.materials,
  textures: gltf.textures,
  images: outImages,
  samplers: gltf.samplers,
  accessors: newAccessors,
  bufferViews: newBufferViews,
  buffers: [{ byteLength: finalBin.length }],
};

let jsonBuf = Buffer.from(JSON.stringify(outGltf), 'utf8');
const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
if (jsonPad > 0) {
  jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
}

const totalLength = 12 + 8 + jsonBuf.length + 8 + finalBin.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); // 'glTF'
header.writeUInt32LE(2, 4);
header.writeUInt32LE(totalLength, 8);

const jsonChunkHeader = Buffer.alloc(8);
jsonChunkHeader.writeUInt32LE(jsonBuf.length, 0);
jsonChunkHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

const binChunkHeader = Buffer.alloc(8);
binChunkHeader.writeUInt32LE(finalBin.length, 0);
binChunkHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

const finalGlb = Buffer.concat([header, jsonChunkHeader, jsonBuf, binChunkHeader, finalBin]);
fs.writeFileSync(OUT_GLB, finalGlb);

console.log(
  `Built ${OUT_GLB} (${(finalGlb.length / (1024 * 1024)).toFixed(2)} MB, ${outMeshes.length} skinned meshes, ${outSkin.joints.length} joints)`
);
