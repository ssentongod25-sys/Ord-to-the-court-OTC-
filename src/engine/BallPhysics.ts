import { BallState, CourtFormat, PhysicsConfig } from './Types';

export const COURT_HALF_LENGTH = 9.0; // 18m total length (-9 to +9) for 6v6 Indoor
export const COURT_HALF_WIDTH = 4.5;  // 9m total width (-4.5 to +4.5) for 6v6 Indoor
export const BEACH_COURT_HALF_LENGTH = 8.0; // Official FIVB Beach 16m total length (-8 to +8)
export const BEACH_COURT_HALF_WIDTH = 4.0;  // Official FIVB Beach 8m total width (-4 to +4)
export const ATTACK_LINE_DIST = 3.0;  // 3m line from net
export const BALL_RADIUS = 0.14;      // Enhanced visual/contact radius for crisp broadcast readability
export const GRAVITY = -9.81;
export const AIR_DRAG_COEFF = 0.038;  // Quadratic air drag per m^-1
export const MAGNUS_COEFF = 0.014;    // Spin lift/dip factor

export interface PhysicsStepOptions {
  courtFormat?: CourtFormat;
  config?: PhysicsConfig;
  wind?: { x: number; y: number; z: number };
}

export interface PhysicsStepEvents {
  hitFloor: boolean;
  isInBounds: boolean;
  hitNetCord: boolean;
  hitNetMesh: boolean;
  antennaFault: boolean;
  crossedNetToTeam: 0 | 1 | null;
}

export function getCourtHalfDimensions(courtFormat: CourtFormat = 'INDOOR_6V6'): {
  halfLength: number;
  halfWidth: number;
} {
  if (courtFormat === 'BEACH_2V2') {
    return { halfLength: BEACH_COURT_HALF_LENGTH, halfWidth: BEACH_COURT_HALF_WIDTH };
  }
  return { halfLength: COURT_HALF_LENGTH, halfWidth: COURT_HALF_WIDTH };
}

export function isPointInCourt(
  x: number,
  z: number,
  courtFormat: CourtFormat = 'INDOOR_6V6'
): boolean {
  // FIVB rule: if any part of the compressed ball footprint touches the 5cm boundary line/ribbon, it is IN
  const margin = 0.09;
  const { halfLength, halfWidth } = getCourtHalfDimensions(courtFormat);
  return Math.abs(x) <= halfLength + margin && Math.abs(z) <= halfWidth + margin;
}

/**
 * Integrates aerodynamic volleyball physics by dt seconds using sub-stepping for frame-rate-independent
 * net cord, mesh deflection, antenna space, and Magnus spin accuracy.
 */
export function stepBallPhysics(
  ball: BallState,
  netHeight: number,
  dt: number,
  options?: PhysicsStepOptions
): PhysicsStepEvents {
  const events: PhysicsStepEvents = {
    hitFloor: false,
    isInBounds: false,
    hitNetCord: false,
    hitNetMesh: false,
    antennaFault: false,
    crossedNetToTeam: null,
  };

  if (!ball.inPlay || dt <= 0) return events;

  const courtFormat = options?.courtFormat ?? 'INDOOR_6V6';
  const { halfWidth } = getCourtHalfDimensions(courtFormat);
  const cfg = options?.config;
  const gEff = GRAVITY * (cfg?.gravityScale ?? 1.0);
  const dragEff = AIR_DRAG_COEFF * (cfg?.dragScale ?? 1.0);
  const magnusEff = MAGNUS_COEFF * (cfg?.magnusScale ?? 1.0);
  const bounceEff = cfg?.bounciness ?? 1.0;
  const floorRestitution = (courtFormat === 'BEACH_2V2' ? 0.28 : 0.52) * bounceEff;

  // Dynamic high-precision sub-stepping (~240Hz max slice) so 30fps, 60fps & 144fps match identically
  const subSteps = Math.max(3, Math.ceil(dt / 0.0042));
  const subDt = dt / subSteps;
  const netBottom = Math.max(1.0, netHeight - 1.0);

  for (let s = 0; s < subSteps; s++) {
    const prevX = ball.x;
    const speed = Math.hypot(ball.vx, ball.vy, ball.vz);

    // Quadratic aerodynamic drag
    const dragFactor = Math.max(0, 1 - dragEff * speed * subDt);
    ball.vx *= dragFactor;
    ball.vy *= dragFactor;
    ball.vz *= dragFactor;

    // Gravity
    ball.vy += gEff * subDt;

    // Magnus effect: omega x v
    const magnusX = (ball.spinY * ball.vz - ball.spinZ * ball.vy) * magnusEff;
    const magnusY = (ball.spinZ * ball.vx - ball.spinX * ball.vz) * magnusEff;
    const magnusZ = (ball.spinX * ball.vy - ball.spinY * ball.vx) * magnusEff;

    ball.vx += magnusX * subDt;
    ball.vy += magnusY * subDt;
    ball.vz += magnusZ * subDt;

    // Aerodynamic wind drift
    if (options?.wind) {
      ball.vx += options.wind.x * 0.045 * subDt;
      ball.vy += options.wind.y * 0.02 * subDt;
      ball.vz += options.wind.z * 0.045 * subDt;
    }

    // Float-serve aerodynamic knuckle flutter when spin is minimal
    if (ball.isFloatServe && speed > 7.5) {
      ball.floatPhase += subDt * 9.5;
      ball.vz += Math.sin(ball.floatPhase) * 2.1 * subDt;
      ball.vy += Math.cos(ball.floatPhase * 1.3) * 0.9 * subDt;
    }

    // Decay spin slightly in air
    const spinDecay = Math.max(0, 1 - 0.35 * subDt);
    ball.spinX *= spinDecay;
    ball.spinY *= spinDecay;
    ball.spinZ *= spinDecay;

    // Integrate position
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;
    ball.z += ball.vz * subDt;

    // Detect crossing net plane X = 0
    if ((prevX < 0 && ball.x >= 0) || (prevX > 0 && ball.x <= 0)) {
      // Check FIVB crossing space: must pass within antennae |Z| <= halfWidth and above net!
      if (Math.abs(ball.z) > halfWidth + 0.05) {
        events.antennaFault = true;
      } else if (ball.y >= netHeight - 0.04) {
        events.crossedNetToTeam = ball.x >= 0 ? 1 : 0;
        ball.crossedNetSinceTouch = true;
      }
    }

    // Net & Antenna collision check near X = 0
    if (Math.abs(ball.x) < BALL_RADIUS + 0.05 && Math.abs(ball.z) <= halfWidth + 0.35) {
      if (
        Math.abs(Math.abs(ball.z) - halfWidth) < 0.16 &&
        ball.y >= netBottom &&
        ball.y <= netHeight + 0.82
      ) {
        events.antennaFault = true;
      } else if (ball.y >= netHeight - 0.11 && ball.y <= netHeight + BALL_RADIUS * 0.85) {
        // Net top tape (cord trickle or pop-up!)
        events.hitNetCord = true;
        ball.y = netHeight + BALL_RADIUS * 0.85;
        ball.vy = (Math.abs(ball.vy) * 0.35 + 1.1) * bounceEff;
        ball.vx *= 0.42;
        ball.isFloatServe = false;
      } else if (ball.y >= netBottom && ball.y < netHeight - 0.11) {
        // Net mesh body rebound (dampened elastic absorption so teammates can dig off the net!)
        events.hitNetMesh = true;
        const pushSign = prevX <= 0 ? -1 : 1;
        ball.x = pushSign * (BALL_RADIUS + 0.06);
        ball.vx = pushSign * Math.max(1.4, Math.abs(ball.vx) * 0.32 * bounceEff);
        ball.vy *= 0.55;
        ball.vz *= 0.72;
        ball.isFloatServe = false;
      }
    }

    // Floor / Sand contact check
    if (ball.y <= BALL_RADIUS) {
      ball.y = BALL_RADIUS;
      events.hitFloor = true;
      events.isInBounds = isPointInCourt(ball.x, ball.z, courtFormat);
      ball.vy = Math.abs(ball.vy) * floorRestitution;
      const surfaceFriction = courtFormat === 'BEACH_2V2' ? 0.45 : 0.7;
      ball.vx *= surfaceFriction;
      ball.vz *= surfaceFriction;
      break;
    }
  }

  return events;
}

/**
 * Predicts where and when the ball will reach targetHeight on its downward arc (or hit the floor).
 */
export function predictBallLanding(
  ball: BallState,
  netHeight: number,
  targetHeight = BALL_RADIUS,
  options?: PhysicsStepOptions
): { x: number; z: number; t: number } | null {
  if (!ball.inPlay) return null;

  const sim: BallState = { ...ball };
  const dt = 0.025;
  let elapsed = 0;

  for (let i = 0; i < 160; i++) {
    const prevY = sim.y;
    const ev = stepBallPhysics(sim, netHeight, dt, options);
    elapsed += dt;

    if (
      targetHeight > BALL_RADIUS &&
      prevY >= targetHeight &&
      sim.y <= targetHeight &&
      sim.vy < 0
    ) {
      return { x: sim.x, z: sim.z, t: elapsed };
    }

    if (ev.hitFloor) {
      return { x: sim.x, z: sim.z, t: elapsed };
    }
  }

  return { x: sim.x, z: sim.z, t: elapsed };
}

/**
 * Samples full 3D aerodynamic flight points for the interactive 3D Physics Debug Trajectory Curve.
 */
export function sampleBallTrajectoryPoints(
  ball: BallState,
  netHeight: number,
  options?: PhysicsStepOptions,
  maxSteps = 72
): Array<{ x: number; y: number; z: number }> {
  const pts: Array<{ x: number; y: number; z: number }> = [{ x: ball.x, y: ball.y, z: ball.z }];
  if (!ball.inPlay) return pts;

  const sim: BallState = { ...ball };
  const dt = 0.025;
  for (let i = 0; i < maxSteps; i++) {
    const ev = stepBallPhysics(sim, netHeight, dt, options);
    pts.push({ x: sim.x, y: sim.y, z: sim.z });
    if (ev.hitFloor || ev.antennaFault) break;
  }
  return pts;
}

/**
 * Solves initial velocity vector (vx, vy, vz) to send the ball from (x0, y0, z0)
 * to (tx, ty, tz) in flightTime seconds, compensating for gravity, air drag, and topspin Magnus dip.
 */
export function solveBallisticArc(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  flightTime: number,
  spinZ = 0,
  config?: PhysicsConfig
): { vx: number; vy: number; vz: number } {
  let t = Math.max(0.22, flightTime);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;

  const gEff = GRAVITY * (config?.gravityScale ?? 1.0);
  const dragEff = AIR_DRAG_COEFF * (config?.dragScale ?? 1.0);
  const magnusEff = MAGNUS_COEFF * (config?.magnusScale ?? 1.0);

  // If crossing the net (from.x and to.x on opposite sides of X=0), ensure arc clears 2.65m at X=0!
  if (from.x * to.x < 0 && Math.abs(dx) > 0.5) {
    const fracNet = Math.abs(from.x) / Math.abs(dx);
    const minCrossHeight = 2.68;
    const linearYAtNet = from.y + dy * fracNet;
    const archNeeded = minCrossHeight - linearYAtNet;
    if (archNeeded > 0) {
      const denom = Math.max(0.08, 0.5 * Math.abs(gEff) * fracNet * (1 - fracNet));
      const minTimeForNet = Math.sqrt(archNeeded / denom);
      if (t < minTimeForNet) {
        t = minTimeForNet;
      }
    }
  }

  const horizDist = Math.hypot(dx, dz);
  const approxSpeed = horizDist / t;
  const dragBoost = 1 + dragEff * approxSpeed * t * 0.52;

  const vx = (dx / t) * dragBoost;
  const vz = (dz / t) * dragBoost;

  const estMagnusAccY = spinZ * (dx / t) * magnusEff * 0.78;
  const effectiveAccY = gEff + estMagnusAccY;

  const vy =
    ((dy - 0.5 * effectiveAccY * t * t) / t) *
    (1 + dragEff * Math.abs(dy / t + 4.5) * t * 0.24);

  return { vx, vy, vz };
}
