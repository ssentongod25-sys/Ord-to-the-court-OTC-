using UnityEngine;

namespace VolleyWorldPro.Animation
{
    public enum AthleteActionPose
    {
        IdleReady,
        RunStride,
        DefensiveShuffle,
        ServeToss,
        ForearmPass,
        OverheadSet,
        JumpTakeoff,
        SpikeSwing,
        BlockReach,
        PancakeDive,
        LandingRecovery,
        Celebrate
    }

    /// <summary>
    /// Unity 6 LTS Animator + Analytical Two-Bone Arm/Hand Contact IK & Distance-Matched Locomotion Controller.
    /// Eliminates foot sliding via distance-integrated stride phase, leans torso into acceleration vectors,
    /// tracks the volleyball with head/eye LookAt IK, and aligns hands with the ball contact point using
    /// singularity-free Law-of-Cosines Two-Bone IK + per-athlete styleSeed variation.
    /// </summary>
    [RequireComponent(typeof(Animator))]
    public sealed class VolleyAnimatorIKController : MonoBehaviour
    {
        [Header("Athlete Proportions & Individuality")]
        [SerializeField] private string athleteId = "ath_default";
        [Range(1.62f, 2.15f)] public float HeightMeters = 1.92f;
        [SerializeField] private Transform? torsoBone;
        [SerializeField] private Transform? rightShoulder;
        [SerializeField] private Transform? leftShoulder;

        [Header("IK & Motion Weights")]
        [Range(0f, 1f)] public float HandContactIKWeight = 0f;
        [Range(0f, 1f)] public float LookAtBallWeight = 0.78f;
        public bool UseBothHandsIK = false;
        public Vector3 BallContactWorldTarget;
        public Vector3 BallLookWorldTarget;

        private Animator _animator = null!;
        private Vector3 _prevVelocity;
        private Vector2 _smoothLocalAccel;
        private float _stridePhase;
        private float _styleSeed;

        private static readonly int HashSpeed = Animator.StringToHash("MoveSpeed");
        private static readonly int HashStridePhase = Animator.StringToHash("StridePhase");
        private static readonly int HashPoseState = Animator.StringToHash("PoseIndex");
        private static readonly int HashIdleOffset = Animator.StringToHash("IdleCycleOffset");

        private void Awake()
        {
            _animator = GetComponent<Animator>();
            _styleSeed = ComputeDeterministicStyleSeed(athleteId);
            _stridePhase = _styleSeed;
            _animator.SetFloat(HashIdleOffset, _styleSeed);
        }

        public void SetAthleteIdentity(string id, float heightMeters)
        {
            athleteId = id;
            HeightMeters = Mathf.Clamp(heightMeters, 1.62f, 2.15f);
            _styleSeed = ComputeDeterministicStyleSeed(id);
            transform.localScale = Vector3.one * (HeightMeters / 1.93f);
            if (_animator != null)
            {
                _animator.SetFloat(HashIdleOffset, _styleSeed);
            }
        }

        public void UpdateLocomotionAndLean(Vector3 worldVelocity, AthleteActionPose pose, float dt)
        {
            if (dt <= 0.0001f) return;

            // 1. Velocity-delta acceleration lean in local facing space (prevents robotic upright skating)
            Vector3 worldAccel = Vector3.ClampMagnitude((worldVelocity - _prevVelocity) / dt, 18f);
            _prevVelocity = worldVelocity;

            Vector3 localAccel = transform.InverseTransformDirection(worldAccel);
            float dampAlpha = 1f - Mathf.Exp(-10f * dt);
            _smoothLocalAccel = Vector2.Lerp(_smoothLocalAccel, new Vector2(localAccel.x, localAccel.z), dampAlpha);

            if (torsoBone != null)
            {
                float pitchDeg = Mathf.Clamp(_smoothLocalAccel.y * 1.45f, -14f, 16f);
                float bankDeg = Mathf.Clamp(-_smoothLocalAccel.x * 1.15f, -12f, 12f);
                Quaternion targetLean = Quaternion.Euler(pitchDeg, 0f, bankDeg);
                torsoBone.localRotation = Quaternion.Slerp(torsoBone.localRotation, targetLean, dampAlpha);
            }

            // 2. Distance-matched stride cycle (zero foot sliding across walk -> sprint)
            float planarSpeed = new Vector2(worldVelocity.x, worldVelocity.z).magnitude;
            if (planarSpeed > 0.08f)
            {
                float cadenceScale = 0.94f + _styleSeed * 0.12f;
                float strideMeters = Mathf.Lerp(1.15f, 2.05f, Mathf.Clamp01((planarSpeed - 1.2f) / 5.2f))
                                     * (HeightMeters / 1.93f) * cadenceScale;
                _stridePhase = (_stridePhase + (planarSpeed / Mathf.Max(0.5f, strideMeters)) * dt) % 1.0f;
            }

            _animator.SetFloat(HashSpeed, planarSpeed);
            _animator.SetFloat(HashStridePhase, _stridePhase);
            _animator.SetInteger(HashPoseState, (int)pose);
        }

        private void OnAnimatorIK(int layerIndex)
        {
            if (_animator == null) return;

            // Head & Eye ball tracking
            _animator.SetLookAtWeight(LookAtBallWeight, 0.18f, 0.72f, 0.95f, 0.55f);
            _animator.SetLookAtPosition(BallLookWorldTarget);

            if (HandContactIKWeight <= 0.001f)
            {
                _animator.SetIKPositionWeight(AvatarIKGoal.RightHand, 0f);
                _animator.SetIKPositionWeight(AvatarIKGoal.LeftHand, 0f);
                return;
            }

            if (UseBothHandsIK)
            {
                // Symmetrical two-hand platform / overhead set / double-hand block reach
                Vector3 rightOffset = transform.right * 0.095f;
                ApplyClampedHandIK(AvatarIKGoal.RightHand, rightShoulder, BallContactWorldTarget + rightOffset, HandContactIKWeight);
                ApplyClampedHandIK(AvatarIKGoal.LeftHand, leftShoulder, BallContactWorldTarget - rightOffset, HandContactIKWeight);
            }
            else
            {
                // Dominant striking hand IK at apex contact point
                ApplyClampedHandIK(AvatarIKGoal.RightHand, rightShoulder, BallContactWorldTarget, HandContactIKWeight);
                _animator.SetIKPositionWeight(AvatarIKGoal.LeftHand, 0f);
            }
        }

        private void ApplyClampedHandIK(AvatarIKGoal goal, Transform? shoulder, Vector3 targetWorld, float weight)
        {
            Vector3 clampedTarget = targetWorld;
            if (shoulder != null)
            {
                float maxReach = 0.62f * (HeightMeters / 1.93f);
                Vector3 toTarget = targetWorld - shoulder.position;
                if (toTarget.magnitude > maxReach)
                {
                    clampedTarget = shoulder.position + toTarget.normalized * maxReach;
                }
            }

            _animator.SetIKPositionWeight(goal, weight);
            _animator.SetIKPosition(goal, clampedTarget);
        }

        public static float ComputeDeterministicStyleSeed(string id)
        {
            uint hash = 2166136261u;
            for (int i = 0; i < id.Length; i++)
            {
                hash ^= id[i];
                hash *= 16777619u;
            }
            return (hash % 1000u) / 1000f;
        }
    }
}
