using System;
using System.Collections.Generic;
using UnityEngine;

namespace VolleyWorldPro.AI
{
    public enum AIDifficultyTier
    {
        Beginner = 0,
        Amateur = 1,
        Intermediate = 2,
        Professional = 3,
        WorldClass = 4
    }

    public enum SetOptionCall
    {
        OutsideHighBall,
        QuickMiddleFirstTempo,
        OppositeRightPin,
        BackRowPipe,
        SetterDump
    }

    public enum AttackZoneBucket
    {
        LeftPin,
        CenterSeam,
        RightPin
    }

    public struct AdaptiveCoachReportItem
    {
        public string Area;
        public string Severity; // "STRENGTH" | "FOCUS"
        public string Summary;
        public string MetricLabel;
        public string RecommendedDrillId;
    }

    /// <summary>
    /// Coordinated 6-Player & 2-Player Beach Tactical AI + Adaptive Post-Match Coach for Unity 6 LTS.
    /// AI difficulty scales strictly via reaction latency, anticipation quality, set variety, and
    /// aim scatter — NEVER by cheating physics or reading hidden player controller inputs before release.
    /// </summary>
    public sealed class VolleyTacticalTeamAI
    {
        public AIDifficultyTier Difficulty { get; set; }
        public float TeamChemistry { get; set; } = 78f;

        private readonly Queue<AttackZoneBucket> _observedOpponentAttacks = new();
        private const int MaxPatternMemory = 12;

        public VolleyTacticalTeamAI(AIDifficultyTier difficulty)
        {
            Difficulty = difficulty;
        }

        public (float ReactionDelaySec, float AimScatterMeters, float BlockReadAccuracy) GetFairDifficultyParameters()
        {
            return Difficulty switch
            {
                AIDifficultyTier.Beginner => (0.34f, 1.45f, 0.22f),
                AIDifficultyTier.Amateur => (0.25f, 1.08f, 0.38f),
                AIDifficultyTier.Intermediate => (0.17f, 0.78f, 0.56f),
                AIDifficultyTier.Professional => (0.08f, 0.36f, 0.84f),
                AIDifficultyTier.WorldClass => (0.03f, 0.18f, 0.94f),
                _ => (0.17f, 0.78f, 0.56f)
            };
        }

        /// <summary>
        /// Records completed opponent attacks AFTER ball contact so blockers can adapt fairly to repetitive tendencies.
        /// </summary>
        public void ObserveCompletedOpponentAttack(float attackOriginZ)
        {
            AttackZoneBucket bucket = attackOriginZ < -1.4f
                ? AttackZoneBucket.LeftPin
                : attackOriginZ > 1.4f
                    ? AttackZoneBucket.RightPin
                    : AttackZoneBucket.CenterSeam;

            _observedOpponentAttacks.Enqueue(bucket);
            while (_observedOpponentAttacks.Count > MaxPatternMemory)
            {
                _observedOpponentAttacks.Dequeue();
            }
        }

        /// <summary>
        /// Computes fair middle-blocker pre-shift Z bias [-1.2m .. +1.2m] when opponent spams one pin >= 65% of swings.
        /// </summary>
        public float ComputeAdaptiveBlockerShiftZ()
        {
            if (_observedOpponentAttacks.Count < 4) return 0f;
            var (_, _, readAcc) = GetFairDifficultyParameters();

            int left = 0, center = 0, right = 0;
            foreach (var z in _observedOpponentAttacks)
            {
                if (z == AttackZoneBucket.LeftPin) left++;
                else if (z == AttackZoneBucket.RightPin) right++;
                else center++;
            }

            float total = _observedOpponentAttacks.Count;
            if (left / total >= 0.65f) return -1.15f * readAcc;
            if (right / total >= 0.65f) return 1.15f * readAcc;
            return 0f;
        }

        /// <summary>
        /// Chooses tactical set distribution based on pass quality [0..1], team chemistry, and blocker position.
        /// </summary>
        public SetOptionCall ChooseSetterDistribution(float passQuality01, float opponentMiddleBlockerZ, float random01)
        {
            float chemBonus = (TeamChemistry - 50f) * 0.003f;
            float effectiveInSystem = Mathf.Clamp01(passQuality01 + chemBonus);

            // Out-of-system emergency high ball to Outside or Opposite pin
            if (effectiveInSystem < 0.48f)
            {
                return random01 < 0.68f ? SetOptionCall.OutsideHighBall : SetOptionCall.OppositeRightPin;
            }

            // World-Class / Pro setters exploit over-committed middle blockers with quick 1st-tempo or pipe attacks
            if (Difficulty >= AIDifficultyTier.Professional)
            {
                if (random01 < 0.07f && effectiveInSystem > 0.82f) return SetOptionCall.SetterDump;
                if (Mathf.Abs(opponentMiddleBlockerZ) > 1.3f && random01 < 0.45f) return SetOptionCall.QuickMiddleFirstTempo;
                if (opponentMiddleBlockerZ < -0.6f) return SetOptionCall.OppositeRightPin;
                if (opponentMiddleBlockerZ > 0.6f) return SetOptionCall.OutsideHighBall;
            }

            if (random01 < 0.34f) return SetOptionCall.OutsideHighBall;
            if (random01 < 0.62f) return SetOptionCall.QuickMiddleFirstTempo;
            if (random01 < 0.84f) return SetOptionCall.OppositeRightPin;
            return SetOptionCall.BackRowPipe;
        }

        /// <summary>
        /// Generates actionable post-match coaching diagnostics linked directly to playable training drills.
        /// </summary>
        public static List<AdaptiveCoachReportItem> GeneratePostMatchCoachingReport(
            int aces,
            int serveErrors,
            int kills,
            int attackAttempts,
            int blocks,
            int opponentKills,
            int digs,
            IReadOnlyList<AttackZoneBucket> userAttackZones)
        {
            var insights = new List<AdaptiveCoachReportItem>(3);

            if (serveErrors >= 2 && serveErrors > aces)
            {
                insights.Add(new AdaptiveCoachReportItem
                {
                    Area = "Serving",
                    Severity = "FOCUS",
                    Summary = "High service error rate — strike inside the gold apex window (56%-80%) or mix in safe float serves.",
                    MetricLabel = $"{aces} Aces / {serveErrors} Errors",
                    RecommendedDrillId = "serve_targets"
                });
            }
            else if (aces >= 2)
            {
                insights.Add(new AdaptiveCoachReportItem
                {
                    Area = "Serving",
                    Severity = "STRENGTH",
                    Summary = "Strong service pressure disrupted opponent first-ball side-out rhythm.",
                    MetricLabel = $"{aces} Service Aces",
                    RecommendedDrillId = "serve_targets"
                });
            }

            int hitPct = attackAttempts > 0 ? Mathf.RoundToInt((kills / (float)attackAttempts) * 100f) : 0;
            if (attackAttempts >= 3 && hitPct < 38)
            {
                insights.Add(new AdaptiveCoachReportItem
                {
                    Area = "Attacking",
                    Severity = "FOCUS",
                    Summary = "Attack efficiency below 38% — jump slightly earlier and mix cut/roll shots away from the double block.",
                    MetricLabel = $"{kills}/{attackAttempts} Kills ({hitPct}%)",
                    RecommendedDrillId = "spike_timing"
                });
            }

            if (userAttackZones.Count >= 4)
            {
                int l = 0, c = 0, r = 0;
                foreach (var z in userAttackZones)
                {
                    if (z == AttackZoneBucket.LeftPin) l++;
                    else if (z == AttackZoneBucket.RightPin) r++;
                    else c++;
                }
                int maxBucket = Mathf.Max(l, Mathf.Max(c, r));
                int ratioPct = Mathf.RoundToInt((maxBucket / (float)userAttackZones.Count) * 100f);
                if (ratioPct >= 72)
                {
                    insights.Add(new AdaptiveCoachReportItem
                    {
                        Area = "Shot Variety",
                        Severity = "FOCUS",
                        Summary = "Predictable attack zone distribution allowed blockers to pre-shift — mix quick middle & opposite sets.",
                        MetricLabel = $"{ratioPct}% Same Zone",
                        RecommendedDrillId = "setter_precision"
                    });
                }
            }

            if (opponentKills >= 3 && blocks == 0 && insights.Count < 3)
            {
                insights.Add(new AdaptiveCoachReportItem
                {
                    Area = "Blocking",
                    Severity = "FOCUS",
                    Summary = "Opposing hitters found open net seams — read the setter release and time block jump with hitter swing.",
                    MetricLabel = $"{blocks} Blocks vs {opponentKills} Opp Kills",
                    RecommendedDrillId = "net_blocking"
                });
            }

            if (insights.Count == 0)
            {
                insights.Add(new AdaptiveCoachReportItem
                {
                    Area = "Passing & Defense",
                    Severity = digs >= 2 ? "STRENGTH" : "FOCUS",
                    Summary = digs >= 2
                        ? "Balanced back-court platform kept rallies alive for transition scoring."
                        : "Square your platform early behind incoming serves to feed in-system sets.",
                    MetricLabel = $"{digs} Digs",
                    RecommendedDrillId = "serve_receive"
                });
            }

            return insights;
        }
    }
}
