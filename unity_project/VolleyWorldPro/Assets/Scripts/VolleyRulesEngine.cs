using System;
using System.Collections.Generic;
using UnityEngine;

namespace VolleyWorldPro.Core
{
    public enum CourtFormat
    {
        Indoor6v6 = 0,
        Beach2v2 = 1
    }

    public enum RallyPhase
    {
        PreServe,
        ServeToss,
        InPlay,
        PointScored,
        SetIntermission,
        MatchOver
    }

    public enum PlayerRole
    {
        Setter,
        OutsideHitter,
        OppositeHitter,
        MiddleBlocker,
        Libero,
        DefensiveSpecialist
    }

    public enum FaultType
    {
        None,
        BallOut,
        FourHits,
        ConsecutiveDoubleTouch,
        IllegalBackRowAttack,
        IllegalLiberoAttack,
        NetTouchFault,
        AntennaCrossingFault,
        ServiceFootFault,
        OutOfRotation
    }

    [Serializable]
    public struct MatchRulesConfig
    {
        public CourtFormat Format;
        public int SetsToWin;
        public int PointsPerSet;
        public int DecidingSetPoints;
        public float NetHeightMeters;
        public bool EnableLibero;
        public bool EnableRotationFaults;

        public static MatchRulesConfig CreateIndoorStandard() => new MatchRulesConfig
        {
            Format = CourtFormat.Indoor6v6,
            SetsToWin = 3,
            PointsPerSet = 25,
            DecidingSetPoints = 15,
            NetHeightMeters = 2.43f,
            EnableLibero = true,
            EnableRotationFaults = true
        };

        public static MatchRulesConfig CreateBeachFivb() => new MatchRulesConfig
        {
            Format = CourtFormat.Beach2v2,
            SetsToWin = 2,
            PointsPerSet = 21,
            DecidingSetPoints = 15,
            NetHeightMeters = 2.43f,
            EnableLibero = false,
            EnableRotationFaults = true
        };
    }

    /// <summary>
    /// Pure, UI-independent FIVB Indoor 6v6 & Beach 2v2 Rules Engine for Unity 6 LTS.
    /// Enforces rally-point scoring, win-by-two set/match point progression, 3-hit limits
    /// (with Beach block = 1st contact vs Indoor block = 0 contacts), clockwise 6-zone
    /// rotation, Libero back-row substitution rules, and back-row 3m attack restrictions.
    /// </summary>
    public sealed class VolleyRulesEngine
    {
        public MatchRulesConfig Rules { get; private set; }
        public RallyPhase Phase { get; private set; } = RallyPhase.PreServe;
        public int CurrentSet { get; private set; } = 1;
        public int ServingTeam { get; private set; } = 0;

        private readonly int[] _scores = { 0, 0 };
        private readonly int[] _setsWon = { 0, 0 };
        private readonly List<(int Home, int Away)> _setHistory = new();

        private int _currentTouchTeam = -1;
        private int _contactsOnSide = 0;
        private string _lastTouchPlayerId = string.Empty;
        private bool _lastTouchWasBlock = false;

        // Zone tracking: Indoor maps 6 players to zones 1..6; Beach maps 2 players to alternating serve order [0..1]
        private readonly int[,] _indoorZones = new int[2, 6];
        private readonly int[] _beachServerCursor = { 0, 0 };

        public event Action<int, int, FaultType>? OnPointAwarded;
        public event Action<int, int, int>? OnSetConcluded;
        public event Action<int>? OnMatchConcluded;

        public VolleyRulesEngine(MatchRulesConfig rules)
        {
            Rules = rules;
            if (rules.Format == CourtFormat.Beach2v2)
            {
                var copy = Rules;
                copy.EnableLibero = false;
                Rules = copy;
            }
            InitializeRotations();
        }

        public int GetScore(int team) => _scores[Mathf.Clamp(team, 0, 1)];
        public int GetSetsWon(int team) => _setsWon[Mathf.Clamp(team, 0, 1)];
        public IReadOnlyList<(int Home, int Away)> SetHistory => _setHistory;
        public int ContactsOnCurrentSide => _contactsOnSide;

        public int TargetPointsForCurrentSet
        {
            get
            {
                int maxSets = Rules.SetsToWin * 2 - 1;
                return CurrentSet >= maxSets ? Rules.DecidingSetPoints : Rules.PointsPerSet;
            }
        }

        public (bool IsSetPoint, bool IsMatchPoint, int AdvantageTeam) EvaluateTensionState()
        {
            int target = TargetPointsForCurrentSet;
            for (int t = 0; t <= 1; t++)
            {
                int opp = 1 - t;
                if (_scores[t] >= target - 1 && _scores[t] - _scores[opp] >= 1)
                {
                    bool isMatch = _setsWon[t] == Rules.SetsToWin - 1;
                    return (true, isMatch, t);
                }
            }
            return (false, false, -1);
        }

        public (float HalfLength, float HalfWidth) GetCourtHalfDimensions()
        {
            return Rules.Format == CourtFormat.Beach2v2
                ? (8.0f, 4.0f)  // Official 16m x 8m FIVB Beach court
                : (9.0f, 4.5f); // Official 18m x 9m FIVB Indoor court
        }

        public bool IsBallFootprintInBounds(float worldX, float worldZ, float footprintMargin = 0.09f)
        {
            var (halfLen, halfWidth) = GetCourtHalfDimensions();
            return Mathf.Abs(worldX) <= halfLen + footprintMargin &&
                   Mathf.Abs(worldZ) <= halfWidth + footprintMargin;
        }

        public void InitializeRotations()
        {
            for (int t = 0; t <= 1; t++)
            {
                for (int slot = 0; slot < 6; slot++)
                {
                    _indoorZones[t, slot] = slot + 1; // Zones 1..6
                }
                _beachServerCursor[t] = 0;
            }
        }

        public int GetPlayerZone(int team, int lineupSlot)
        {
            return _indoorZones[Mathf.Clamp(team, 0, 1), Mathf.Clamp(lineupSlot, 0, 5)];
        }

        public int GetBeachActiveServerSlot(int team)
        {
            return _beachServerCursor[Mathf.Clamp(team, 0, 1)];
        }

        /// <summary>
        /// Rotates a side-out winning team clockwise: Z2->Z1, Z3->Z2, Z4->Z3, Z5->Z4, Z6->Z5, Z1->Z6.
        /// In 2v2 Beach Volleyball, alternates the active server between partner 0 and partner 1.
        /// </summary>
        public void RotateTeamOnSideOut(int team)
        {
            if (Rules.Format == CourtFormat.Beach2v2)
            {
                _beachServerCursor[team] = (_beachServerCursor[team] + 1) % 2;
                return;
            }

            for (int slot = 0; slot < 6; slot++)
            {
                int z = _indoorZones[team, slot];
                _indoorZones[team, slot] = z == 1 ? 6 : z - 1;
            }
        }

        public bool IsFrontRowZone(int zone) => zone == 2 || zone == 3 || zone == 4;

        public void BeginServe(int servingTeam, string serverPlayerId, float serverWorldX)
        {
            var (halfLen, _) = GetCourtHalfDimensions();
            if (Mathf.Abs(serverWorldX) < halfLen - 0.02f)
            {
                AwardRallyPoint(1 - servingTeam, FaultType.ServiceFootFault);
                return;
            }

            ServingTeam = servingTeam;
            Phase = RallyPhase.InPlay;
            _currentTouchTeam = servingTeam;
            _contactsOnSide = 0; // Resets to 0 when crossing net to receiving side
            _lastTouchPlayerId = serverPlayerId;
            _lastTouchWasBlock = false;
        }

        public void NotifyBallCrossedNet(int destinationTeam, float crossingZ, float crossingY)
        {
            var (_, halfWidth) = GetCourtHalfDimensions();
            if (Mathf.Abs(crossingZ) > halfWidth + 0.05f || crossingY < Rules.NetHeightMeters - 0.12f)
            {
                int faultTeam = 1 - destinationTeam;
                AwardRallyPoint(1 - faultTeam, FaultType.AntennaCrossingFault);
                return;
            }

            _currentTouchTeam = destinationTeam;
            _contactsOnSide = 0;
            _lastTouchPlayerId = string.Empty;
            _lastTouchWasBlock = false;
        }

        /// <summary>
        /// Validates a legal ball contact according to FIVB Indoor 6v6 & Beach 2v2 rules.
        /// Returns FaultType.None if legal, or awards point to opponent on fault.
        /// </summary>
        public FaultType RegisterPlayerContact(
            int team,
            string playerId,
            PlayerRole role,
            int playerZone,
            bool isBlockContact,
            bool isAboveNetAttack,
            float takeoffDistanceFromNet)
        {
            if (Phase != RallyPhase.InPlay) return FaultType.None;

            if (_currentTouchTeam != team)
            {
                _currentTouchTeam = team;
                _contactsOnSide = 0;
                _lastTouchPlayerId = string.Empty;
                _lastTouchWasBlock = false;
            }

            if (isBlockContact)
            {
                // FIVB Indoor: block does NOT count as a team hit, and blocker may play first hit after block.
                // FIVB Beach 2v2: block DOES count as 1st team contact, though blocker may still make 2nd touch!
                if (Rules.Format == CourtFormat.Beach2v2)
                {
                    _contactsOnSide = 1;
                }
                _lastTouchPlayerId = playerId;
                _lastTouchWasBlock = true;
                return FaultType.None;
            }

            // Consecutive double touch check (allowed right after own block touch)
            if (_lastTouchPlayerId == playerId && !_lastTouchWasBlock)
            {
                AwardRallyPoint(1 - team, FaultType.ConsecutiveDoubleTouch);
                return FaultType.ConsecutiveDoubleTouch;
            }

            // Libero above-net attack restriction anywhere on court
            if (Rules.EnableLibero && role == PlayerRole.Libero && isAboveNetAttack)
            {
                AwardRallyPoint(1 - team, FaultType.IllegalLiberoAttack);
                return FaultType.IllegalLiberoAttack;
            }

            // Back-row 3m attack line restriction (Indoor 6v6 only; Beach 2v2 has no 3m attack line fault)
            if (Rules.Format == CourtFormat.Indoor6v6 &&
                !IsFrontRowZone(playerZone) &&
                isAboveNetAttack &&
                takeoffDistanceFromNet < 3.0f)
            {
                AwardRallyPoint(1 - team, FaultType.IllegalBackRowAttack);
                return FaultType.IllegalBackRowAttack;
            }

            _contactsOnSide++;
            _lastTouchPlayerId = playerId;
            _lastTouchWasBlock = false;

            if (_contactsOnSide > 3)
            {
                AwardRallyPoint(1 - team, FaultType.FourHits);
                return FaultType.FourHits;
            }

            return FaultType.None;
        }

        public void RegisterFloorImpact(float worldX, float worldZ, int lastTouchTeam)
        {
            if (Phase != RallyPhase.InPlay) return;

            bool inBounds = IsBallFootprintInBounds(worldX, worldZ);
            int landedCourtSide = worldX < 0f ? 0 : 1;

            if (inBounds)
            {
                // Landed IN on landedCourtSide -> opposing team scores
                AwardRallyPoint(1 - landedCourtSide, FaultType.None);
            }
            else
            {
                // Landed OUT -> team that last touched the ball loses the rally
                AwardRallyPoint(1 - lastTouchTeam, FaultType.BallOut);
            }
        }

        public void AwardRallyPoint(int winningTeam, FaultType faultReason)
        {
            if (Phase == RallyPhase.MatchOver) return;

            winningTeam = Mathf.Clamp(winningTeam, 0, 1);
            bool sideOut = winningTeam != ServingTeam;

            _scores[winningTeam]++;
            if (sideOut)
            {
                ServingTeam = winningTeam;
                RotateTeamOnSideOut(winningTeam);
            }

            Phase = RallyPhase.PointScored;
            OnPointAwarded?.Invoke(winningTeam, _scores[winningTeam], faultReason);

            int target = TargetPointsForCurrentSet;
            int opp = 1 - winningTeam;
            if (_scores[winningTeam] >= target && (_scores[winningTeam] - _scores[opp]) >= 2)
            {
                _setsWon[winningTeam]++;
                _setHistory.Add((_scores[0], _scores[1]));
                OnSetConcluded?.Invoke(CurrentSet, _scores[0], _scores[1]);

                if (_setsWon[winningTeam] >= Rules.SetsToWin)
                {
                    Phase = RallyPhase.MatchOver;
                    OnMatchConcluded?.Invoke(winningTeam);
                }
                else
                {
                    CurrentSet++;
                    _scores[0] = 0;
                    _scores[1] = 0;
                    Phase = RallyPhase.SetIntermission;
                }
            }
        }
    }
}
