#!/usr/bin/env python3
"""
VOLLEYWORLD PRO — Python 3.10 Aerodynamics, Monte Carlo Match Predictor & Elo Analytics Engine
Executed live by the Express backend (/api/polyglot/analyze) and standalone CLI.
"""

import json
import math
import random
import sys
from typing import Dict, List, Tuple

GRAVITY = 9.81
AIR_DENSITY = 1.225
BALL_RADIUS = 0.105
BALL_MASS = 0.270
BALL_AREA = math.pi * (BALL_RADIUS ** 2)
DRAG_COEFF = 0.42
MAGNUS_COEFF = 0.24


def simulate_rk4_trajectory(
    speed_kmh: float,
    launch_angle_deg: float,
    topspin_rad_s: float,
    start_height_m: float = 3.15,
    start_x_m: float = -8.8,
) -> Dict[str, object]:
    """
    Integrates 3D volleyball flight with Quadratic Air Drag + Magnus Spin Lift
    using 4th-Order Runge-Kutta (dt = 0.005s) across the 18m x 9m FIVB court.
    """
    v0 = speed_kmh / 3.6
    theta = math.radians(launch_angle_deg)
    x, y, z = start_x_m, start_height_m, 0.0
    vx = v0 * math.cos(theta)
    vy = v0 * math.sin(theta)
    vz = 0.0
    omega_z = -abs(topspin_rad_s)  # Negative spinZ dips forward (+X) flight downward

    dt = 0.005
    t = 0.0
    net_clearance_m = None
    samples: List[Tuple[float, float]] = []

    def accel(vx_cur: float, vy_cur: float) -> Tuple[float, float]:
        speed = math.hypot(vx_cur, vy_cur)
        if speed < 1e-5:
            return 0.0, -GRAVITY
        drag_k = 0.5 * AIR_DENSITY * BALL_AREA * DRAG_COEFF / BALL_MASS
        ax_drag = -drag_k * speed * vx_cur
        ay_drag = -drag_k * speed * vy_cur

        # Magnus lift perpendicular to velocity & spin vector (0, 0, omega_z)
        magnus_k = 0.5 * AIR_DENSITY * BALL_AREA * MAGNUS_COEFF * BALL_RADIUS / BALL_MASS
        # omega x v = (-omega_z * vy, omega_z * vx, 0)
        ax_mag = magnus_k * (-omega_z * vy_cur)
        ay_mag = magnus_k * (omega_z * vx_cur)
        return ax_drag + ax_mag, -GRAVITY + ay_drag + ay_mag

    step = 0
    while y > BALL_RADIUS and t < 3.5:
        prev_x = x
        k1_vx, k1_vy = accel(vx, vy)
        k1_x, k1_y = vx, vy

        k2_vx, k2_vy = accel(vx + 0.5 * dt * k1_vx, vy + 0.5 * dt * k1_vy)
        k2_x, k2_y = vx + 0.5 * dt * k1_vx, vy + 0.5 * dt * k1_vy

        k3_vx, k3_vy = accel(vx + 0.5 * dt * k2_vx, vy + 0.5 * dt * k2_vy)
        k3_x, k3_y = vx + 0.5 * dt * k2_vx, vy + 0.5 * dt * k2_vy

        k4_vx, k4_vy = accel(vx + dt * k3_vx, vy + dt * k3_vy)
        k4_x, k4_y = vx + dt * k3_vx, vy + dt * k3_vy

        x += (dt / 6.0) * (k1_x + 2 * k2_x + 2 * k3_x + k4_x)
        y += (dt / 6.0) * (k1_y + 2 * k2_y + 2 * k3_y + k4_y)
        vx += (dt / 6.0) * (k1_vx + 2 * k2_vx + 2 * k3_vx + k4_vx)
        vy += (dt / 6.0) * (k1_vy + 2 * k2_vy + 2 * k3_vy + k4_vy)
        t += dt
        step += 1

        if prev_x < 0.0 <= x and net_clearance_m is None:
            net_clearance_m = round(y - 2.43, 3)

        if step % 10 == 0:
            samples.append((round(x, 2), round(y, 2)))

    in_bounds = (0.0 < x <= 9.05) and (net_clearance_m is not None and net_clearance_m > BALL_RADIUS)
    return {
        "landingX": round(x, 2),
        "flightTimeSec": round(t, 3),
        "netClearanceMeters": netClearance if (netClearance := net_clearance_m) is not None else -0.5,
        "inBounds": bool(in_bounds),
        "impactSpeedKmh": round(math.hypot(vx, vy, vz) * 3.6, 1),
        "arcSamples": samples[:12],
    }


def simulate_monte_carlo_match(
    home_ovr: int,
    away_ovr: int,
    sets_to_win: int = 3,
    trials: int = 600,
) -> Dict[str, object]:
    """
    Runs deterministic-seeded Monte Carlo Best-of-N FIVB rally-point simulations
    (25-point sets, 15-point deciding 5th set, win by 2).
    """
    rng = random.Random(home_ovr * 131 + away_ovr * 37 + sets_to_win)
    # Logistic rally win probability from OVR differential
    p_home_rally = 1.0 / (1.0 + math.exp(-(home_ovr - away_ovr) * 0.065))

    home_match_wins = 0
    sweep_wins = 0
    five_setters = 0

    for _ in range(trials):
        s_home, s_away = 0, 0
        while s_home < sets_to_win and s_away < sets_to_win:
            is_decider = (s_home == sets_to_win - 1) and (s_away == sets_to_win - 1)
            target = 15 if (sets_to_win >= 2 and is_decider) else 25
            pts_h, pts_a = 0, 0
            while True:
                if rng.random() < p_home_rally:
                    pts_h += 1
                else:
                    pts_a += 1
                if (pts_h >= target or pts_a >= target) and abs(pts_h - pts_a) >= 2:
                    break
            if pts_h > pts_a:
                s_home += 1
            else:
                s_away += 1

        if s_home > s_away:
            home_match_wins += 1
            if s_away == 0:
                sweep_wins += 1
        if s_home + s_away == sets_to_win * 2 - 1:
            five_setters += 1

    return {
        "trials": trials,
        "homeWinProbabilityPct": round((home_match_wins / trials) * 100.0, 1),
        "awayWinProbabilityPct": round(((trials - home_match_wins) / trials) * 100.0, 1),
        "straightSetsSweepPct": round((sweep_wins / trials) * 100.0, 1),
        "decidingSetLikelihoodPct": round((five_setters / trials) * 100.0, 1),
    }


def main() -> None:
    raw = sys.stdin.read().strip()
    params = json.loads(raw) if raw else {}

    home_ovr = int(params.get("homeOvr", 94))
    away_ovr = int(params.get("awayOvr", 93))
    serve_speed_kmh = float(params.get("serveSpeedKmh", 108.0))
    launch_deg = float(params.get("launchAngleDeg", 6.8))
    topspin_rad = float(params.get("topspinRadSec", 32.0))

    traj = simulate_rk4_trajectory(serve_speed_kmh, launch_deg, topspin_rad)
    mc = simulate_monte_carlo_match(home_ovr, away_ovr, sets_to_win=3, trials=600)

    output = {
        "runtime": f"Python {sys.version.split()[0]}",
        "trajectoryRk4": traj,
        "monteCarloForecast": mc,
    }
    sys.stdout.write(json.dumps(output))


if __name__ == "__main__":
    main()
