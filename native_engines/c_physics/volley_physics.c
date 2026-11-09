/*
 * VOLLEYWORLD PRO — ANSI C11 High-Frequency Aerodynamic & Collision Core
 * Deterministic SIMD-friendly physics solver for 120Hz dedicated server ticks.
 * Compile locally: gcc -O3 -std=c11 -Wall volley_physics.c -lm -o volley_physics
 */

#include <math.h>
#include <stdbool.h>
#include <stdio.h>

#define VW_GRAVITY       9.81f
#define VW_AIR_DENSITY   1.225f
#define VW_BALL_RADIUS   0.105f
#define VW_BALL_MASS     0.270f
#define VW_DRAG_COEFF    0.42f
#define VW_MAGNUS_COEFF  0.24f
#define VW_COURT_HALF_X  9.00f
#define VW_COURT_HALF_Z  4.50f
#define VW_LINE_HALF_W   0.025f

typedef struct {
    float x, y, z;
    float vx, vy, vz;
    float spin_x, spin_y, spin_z;
    bool is_float_serve;
    float float_phase;
} VWBallState;

typedef struct {
    bool floor_hit;
    bool in_bounds;
    bool net_tape_deflected;
    bool antenna_fault;
    float speed_kmh;
} VWStepResult;

static inline bool vw_is_point_in_court(float x, float z) {
    const float margin = VW_BALL_RADIUS * 0.35f + VW_LINE_HALF_W;
    return (fabsf(x) <= VW_COURT_HALF_X + margin) &&
           (fabsf(z) <= VW_COURT_HALF_Z + margin);
}

VWStepResult vw_step_ball_physics(VWBallState *b, float net_height_m, float dt) {
    VWStepResult res = { false, false, false, false, 0.0f };
    const float prev_x = b->x;
    const float area = 3.14159265f * VW_BALL_RADIUS * VW_BALL_RADIUS;
    const float speed = sqrtf(b->vx * b->vx + b->vy * b->vy + b->vz * b->vz);

    float ax = 0.0f;
    float ay = -VW_GRAVITY;
    float az = 0.0f;

    if (speed > 0.001f) {
        /* 1. Quadratic aerodynamic drag */
        const float drag_k = (0.5f * VW_AIR_DENSITY * area * VW_DRAG_COEFF) / VW_BALL_MASS;
        ax -= drag_k * speed * b->vx;
        ay -= drag_k * speed * b->vy;
        az -= drag_k * speed * b->vz;

        /* 2. Magnus spin lift: F_m ~ omega x v */
        const float mag_k = (0.5f * VW_AIR_DENSITY * area * VW_MAGNUS_COEFF * VW_BALL_RADIUS) / VW_BALL_MASS;
        const float cx = b->spin_y * b->vz - b->spin_z * b->vy;
        const float cy = b->spin_z * b->vx - b->spin_x * b->vz;
        const float cz = b->spin_x * b->vy - b->spin_y * b->vx;
        ax += mag_k * cx;
        ay += mag_k * cy;
        az += mag_k * cz;
    }

    /* 3. Knuckle / Float serve lateral boundary-layer shedding */
    if (b->is_float_serve && speed > 7.5f) {
        b->float_phase += dt * 11.5f;
        az += sinf(b->float_phase) * 2.15f;
        ay += cosf(b->float_phase * 1.3f) * 0.85f;
    }

    b->vx += ax * dt;
    b->vy += ay * dt;
    b->vz += az * dt;

    b->x += b->vx * dt;
    b->y += b->vy * dt;
    b->z += b->vz * dt;

    /* 4. Official FIVB Net Crossing & Antenna Space Check (X = 0) */
    if ((prev_x < 0.0f && b->x >= 0.0f) || (prev_x > 0.0f && b->x <= 0.0f)) {
        if (fabsf(b->z) > VW_COURT_HALF_Z) {
            res.antenna_fault = true;
        } else if (b->y <= net_height_m + VW_BALL_RADIUS) {
            if (b->y >= net_height_m - 0.07f) {
                /* Top white net tape pop-up deflection */
                b->vx *= 0.42f;
                b->vy = fabsf(b->vy) * 0.55f + 1.85f;
                res.net_tape_deflected = true;
            } else {
                /* Driven into net mesh */
                b->x = (prev_x < 0.0f) ? -VW_BALL_RADIUS : VW_BALL_RADIUS;
                b->vx = -b->vx * 0.22f;
                b->vy *= 0.65f;
            }
        }
    }

    /* 5. Court Floor Contact */
    if (b->y <= VW_BALL_RADIUS) {
        b->y = VW_BALL_RADIUS;
        res.floor_hit = true;
        res.in_bounds = vw_is_point_in_court(b->x, b->z);
    }

    res.speed_kmh = sqrtf(b->vx * b->vx + b->vy * b->vy + b->vz * b->vz) * 3.6f;
    return res;
}

int main(void) {
    VWBallState serve = { -8.9f, 3.2f, 0.0f, 29.5f, 3.2f, 0.4f, 0.0f, 0.0f, -30.0f, false, 0.0f };
    VWStepResult step_out = { 0 };
    int ticks = 0;

    while (!step_out.floor_hit && ticks < 400) {
        step_out = vw_step_ball_physics(&serve, 2.43f, 1.0f / 120.0f);
        ticks++;
    }

    printf("{\"engine\":\"ANSI_C11\",\"ticks\":%d,\"landingX\":%.2f,\"landingZ\":%.2f,\"inBounds\":%s}\n",
           ticks, serve.x, serve.z, step_out.in_bounds ? "true" : "false");
    return 0;
}
