using System;
using System.Collections.Generic;
using UnityEngine;

namespace VolleyWorldPro.Physics
{
    [CreateAssetMenu(fileName = "VolleyPhysicsProfile", menuName = "VolleyWorldPro/Physics Profile")]
    public sealed class VolleyPhysicsProfile : ScriptableObject
    {
        [Header("Standard FIVB Aerodynamics")]
        [Range(0.5f, 1.5f)] public float GravityScale = 1.0f;
        [Range(0.25f, 2.0f)] public float DragScale = 1.0f;
        [Range(0.0f, 2.0f)] public float MagnusScale = 1.0f;
        [Range(0.4f, 1.5f)] public float Bounciness = 1.0f;

        [Header("Physical Constants")]
        public float BallRadiusMeters = 0.14f;
        public float BaseDragCoefficient = 0.038f;
        public float BaseMagnusCoefficient = 0.014f;
        public float IndoorRestitution = 0.52f;
        public float BeachSandRestitution = 0.28f;
    }

    public struct BallPhysicsStepResult
    {
        public bool HitFloor;
        public bool IsInBounds;
        public bool HitNetTape;
        public bool HitNetMesh;
        public bool AntennaFault;
        public int? CrossedNetToTeam;
    }

    /// <summary>
    /// Frame-rate-independent (~240Hz sub-stepped) aerodynamic volleyball solver for Unity 6 LTS.
    /// Models quadratic drag, Magnus spin lift/dip (topspin jump serves, float knuckle wobble, sidespin),
    /// upper net tape deflection, net mesh energy absorption, antenna bounds, and interactive 3D Debug Gizmos.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class VolleyBallPhysicsSolver : MonoBehaviour
    {
        [SerializeField] private VolleyPhysicsProfile? physicsProfile;
        [SerializeField] private bool isBeachSandCourt = false;
        [SerializeField] private float netHeightMeters = 2.43f;

        [Header("3D Physics Debug Overlay (F3)")]
        [SerializeField] private bool enableDebugOverlay = false;
        [SerializeField] private int trajectorySampleSteps = 72;

        public Vector3 Position { get; set; } = new(-8.5f, 1.4f, 2.0f);
        public Vector3 Velocity { get; set; } = Vector3.zero;
        public Vector3 AngularVelocityRad { get; set; } = Vector3.zero;
        public bool IsFloatServe { get; set; }
        public bool InPlay { get; set; }

        public Vector3 LastContactPoint { get; private set; }
        public string LastContactLabel { get; private set; } = "Ready";
        public float LastContactSpeedKmh { get; private set; }

        private float _floatPhase;
        private readonly List<Vector3> _debugArcBuffer = new(80);

        private void Update()
        {
            if (Input.GetKeyDown(KeyCode.F3))
            {
                enableDebugOverlay = !enableDebugOverlay;
            }

            if (InPlay)
            {
                StepSimulation(Time.deltaTime);
                transform.position = Position;
                float spinMag = AngularVelocityRad.magnitude;
                if (spinMag > 0.05f)
                {
                    transform.Rotate(AngularVelocityRad.normalized, spinMag * Mathf.Rad2Deg * Time.deltaTime, Space.World);
                }
            }
        }

        public void RecordContactImpulse(Vector3 newVelocity, Vector3 newSpinRad, string contactLabel, bool floatServe = false)
        {
            Velocity = newVelocity;
            AngularVelocityRad = newSpinRad;
            IsFloatServe = floatServe;
            InPlay = true;
            LastContactPoint = Position;
            LastContactLabel = contactLabel;
            LastContactSpeedKmh = newVelocity.magnitude * 3.6f;
        }

        public BallPhysicsStepResult StepSimulation(float dt)
        {
            var result = new BallPhysicsStepResult();
            if (!InPlay || dt <= 0f) return result;

            float gScale = physicsProfile != null ? physicsProfile.GravityScale : 1.0f;
            float dScale = physicsProfile != null ? physicsProfile.DragScale : 1.0f;
            float mScale = physicsProfile != null ? physicsProfile.MagnusScale : 1.0f;
            float bScale = physicsProfile != null ? physicsProfile.Bounciness : 1.0f;
            float radius = physicsProfile != null ? physicsProfile.BallRadiusMeters : 0.14f;

            float gravity = -9.81f * gScale;
            float dragCoeff = (physicsProfile != null ? physicsProfile.BaseDragCoefficient : 0.038f) * dScale;
            float magnusCoeff = (physicsProfile != null ? physicsProfile.BaseMagnusCoefficient : 0.014f) * mScale;
            float restitution = (isBeachSandCourt ? 0.28f : 0.52f) * bScale;

            float halfLength = isBeachSandCourt ? 8.0f : 9.0f;
            float halfWidth = isBeachSandCourt ? 4.0f : 4.5f;
            float netBottom = Mathf.Max(1.0f, netHeightMeters - 1.0f);

            // ~240Hz sub-stepping ensures identical net-cord & spin behavior at 30fps, 60fps, and 144fps
            int subSteps = Mathf.Max(3, Mathf.CeilToInt(dt / 0.004166f));
            float subDt = dt / subSteps;

            Vector3 pos = Position;
            Vector3 vel = Velocity;
            Vector3 spin = AngularVelocityRad;

            for (int s = 0; s < subSteps; s++)
            {
                float prevX = pos.x;
                float speed = vel.magnitude;

                // 1. Quadratic aerodynamic air drag
                float dragFactor = Mathf.Max(0f, 1f - dragCoeff * speed * subDt);
                vel *= dragFactor;

                // 2. Gravity
                vel.y += gravity * subDt;

                // 3. Magnus spin force: omega x v
                Vector3 magnusAccel = Vector3.Cross(spin, vel) * magnusCoeff;
                vel += magnusAccel * subDt;

                // 4. Knuckle / Float serve boundary-layer lateral & vertical oscillation
                if (IsFloatServe && speed > 7.5f)
                {
                    _floatPhase += subDt * 13.5f;
                    vel.z += Mathf.Sin(_floatPhase) * 2.1f * subDt;
                    vel.y += Mathf.Cos(_floatPhase * 1.37f) * 1.15f * subDt;
                }

                pos += vel * subDt;

                // 5. Net plane crossing & upper tape / mesh interaction at X = 0
                bool crossedPlane = (prevX < 0f && pos.x >= 0f) || (prevX > 0f && pos.x <= 0f);
                if (crossedPlane)
                {
                    if (Mathf.Abs(pos.z) > halfWidth + 0.05f || pos.y < netBottom)
                    {
                        result.AntennaFault = true;
                    }
                    result.CrossedNetToTeam = pos.x >= 0f ? 1 : 0;
                }

                if (Mathf.Abs(pos.x) <= radius + 0.03f && Mathf.Abs(pos.z) <= halfWidth + 0.15f)
                {
                    // Upper net tape band [netHeight - 0.07, netHeight + radius]
                    if (pos.y >= netHeightMeters - 0.07f && pos.y <= netHeightMeters + radius * 0.92f)
                    {
                        result.HitNetTape = true;
                        vel.x *= 0.44f;
                        vel.y = Mathf.Max(vel.y * 0.35f, 1.35f);
                        spin.z -= Mathf.Sign(vel.x == 0 ? 1f : vel.x) * 12f; // Forward tape roll
                        pos.y = Mathf.Max(pos.y, netHeightMeters + radius * 0.65f);
                    }
                    else if (pos.y >= netBottom && pos.y < netHeightMeters - 0.07f)
                    {
                        // Flexible net mesh absorbs horizontal energy and drops ball downward
                        result.HitNetMesh = true;
                        pos.x = Mathf.Sign(prevX == 0f ? -1f : prevX) * (radius + 0.04f);
                        vel.x = -vel.x * 0.24f;
                        vel.y *= 0.55f;
                        vel.z *= 0.72f;
                    }
                }

                // 6. Floor / Sand surface impact
                if (pos.y <= radius)
                {
                    pos.y = radius;
                    result.HitFloor = true;
                    result.IsInBounds = Mathf.Abs(pos.x) <= halfLength + 0.09f &&
                                        Mathf.Abs(pos.z) <= halfWidth + 0.09f;
                    vel.y = Mathf.Abs(vel.y) * restitution;
                    float traction = isBeachSandCourt ? 0.58f : 0.82f;
                    vel.x *= traction;
                    vel.z *= traction;
                    break;
                }
            }

            Position = pos;
            Velocity = vel;
            AngularVelocityRad = spin;
            return result;
        }

        public IReadOnlyList<Vector3> SamplePredictedTrajectory()
        {
            _debugArcBuffer.Clear();
            _debugArcBuffer.Add(Position);
            if (!InPlay) return _debugArcBuffer;

            Vector3 savedPos = Position;
            Vector3 savedVel = Velocity;
            Vector3 savedSpin = AngularVelocityRad;
            float savedPhase = _floatPhase;

            for (int i = 0; i < trajectorySampleSteps; i++)
            {
                var step = StepSimulation(0.025f);
                _debugArcBuffer.Add(Position);
                if (step.HitFloor || step.AntennaFault) break;
            }

            Position = savedPos;
            Velocity = savedVel;
            AngularVelocityRad = savedSpin;
            _floatPhase = savedPhase;
            return _debugArcBuffer;
        }

        private void OnDrawGizmos()
        {
            if (!enableDebugOverlay) return;

            // 1. Predicted 3D Aerodynamic Trajectory Curve (Cyan)
            var pts = SamplePredictedTrajectory();
            Gizmos.color = new Color(0.22f, 0.74f, 0.97f, 0.95f);
            for (int i = 1; i < pts.Count; i++)
            {
                Gizmos.DrawLine(pts[i - 1], pts[i]);
            }
            if (pts.Count > 1)
            {
                Gizmos.DrawWireSphere(pts[pts.Count - 1], 0.16f);
            }

            // 2. Live Velocity Vector Arrow (Amber)
            Gizmos.color = new Color(0.96f, 0.62f, 0.04f, 1.0f);
            Gizmos.DrawRay(Position, Velocity.normalized * Mathf.Clamp(Velocity.magnitude * 0.12f, 0.3f, 2.8f));

            // 3. Last Contact Point Marker (Rose)
            Gizmos.color = new Color(0.96f, 0.25f, 0.37f, 0.9f);
            Gizmos.DrawSphere(LastContactPoint, 0.09f);
        }
    }
}
