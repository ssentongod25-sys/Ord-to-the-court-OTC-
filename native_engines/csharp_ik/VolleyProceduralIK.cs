using System;

namespace VolleyWorldPro.Animation
{
    /// <summary>
    /// VOLLEYWORLD PRO — C# 11 Procedural Two-Bone Inverse Kinematics & Spike Contact Solver
    /// Computes analytical elbow/knee joint bend angles and hand-to-ball strike windows
    /// for cross-platform companion tools and runtime animation rigs.
    /// </summary>
    public readonly struct Vec3
    {
        public readonly float X, Y, Z;
        public Vec3(float x, float y, float z) { X = x; Y = y; Z = z; }

        public float Length => MathF.Sqrt(X * X + Y * Y + Z * Z);
        public static Vec3 operator -(Vec3 a, Vec3 b) => new(a.X - b.X, a.Y - b.Y, a.Z - b.Z);
        public static Vec3 operator +(Vec3 a, Vec3 b) => new(a.X + b.X, a.Y + b.Y, a.Z + b.Z);
        public static Vec3 operator *(Vec3 v, float s) => new(v.X * s, v.Y * s, v.Z * s);
    }

    public static class VolleyProceduralIK
    {
        /// <summary>
        /// Law-of-Cosines Analytical Two-Bone IK solver for volleyball spike contact & forearm platform alignment.
        /// Returns (shoulderFlexRad, elbowFlexRad) clamped to human anatomical limits.
        /// </summary>
        public static (float UpperAngleRad, float LowerBendRad) SolveTwoBoneArmIK(
            Vec3 shoulderWorld,
            Vec3 ballContactTarget,
            float upperArmLen = 0.305f,
            float forearmLen = 0.285f)
        {
            float dist = (ballContactTarget - shoulderWorld).Length;
            float maxReach = (upperArmLen + forearmLen) * 0.995f;
            float minReach = MathF.Abs(upperArmLen - forearmLen) + 0.02f;
            float clampedDist = Math.Clamp(dist, minReach, maxReach);

            // Law of cosines for interior elbow angle
            float cosElbow = (upperArmLen * upperArmLen + forearmLen * forearmLen - clampedDist * clampedDist)
                             / (2.0f * upperArmLen * forearmLen);
            cosElbow = Math.Clamp(cosElbow, -1.0f, 1.0f);
            float interiorElbow = MathF.Acos(cosElbow);
            float elbowFlex = MathF.PI - interiorElbow;

            // Shoulder elevation offset
            float cosShoulder = (upperArmLen * upperArmLen + clampedDist * clampedDist - forearmLen * forearmLen)
                                / (2.0f * upperArmLen * clampedDist);
            cosShoulder = Math.Clamp(cosShoulder, -1.0f, 1.0f);
            float shoulderOffset = MathF.Acos(cosShoulder);

            return (shoulderOffset, elbowFlex);
        }

        /// <summary>
        /// Computes vertical jump takeoff impulse required to intercept a set at peak standing + vertical reach.
        /// </summary>
        public static (float TakeoffVelocityMs, float TimeToApexSec) ComputeSpikeJumpTiming(
            float standingReachMeters,
            float targetContactHeightMeters,
            float gravity = 9.81f)
        {
            float verticalDelta = MathF.Max(0.15f, targetContactHeightMeters - standingReachMeters);
            float v0 = MathF.Sqrt(2.0f * gravity * verticalDelta);
            float timeToApex = v0 / gravity;
            return (v0, timeToApex);
        }
    }
}
