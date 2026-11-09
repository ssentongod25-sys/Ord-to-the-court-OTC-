package com.volleyworld.server;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * VOLLEYWORLD PRO — Java 17 Authoritative Ranked Elo Matchmaker & Progression Validator
 * Validates match results server-side, prevents XP farming, and manages 8 Ranked Divisions.
 */
public final class VolleyMatchmakingEngine {

    public enum RankedDivision {
        BRONZE(0, "Bronze"),
        SILVER(1200, "Silver"),
        GOLD(1410, "Gold"),
        PLATINUM(1620, "Platinum"),
        DIAMOND(1830, "Diamond"),
        MASTER(2050, "Master"),
        GRANDMASTER(2200, "Grandmaster"),
        WORLD_CHAMPION(2380, "World Champion");

        public final int minElo;
        public final String displayName;

        RankedDivision(int minElo, String displayName) {
            this.minElo = minElo;
            this.displayName = displayName;
        }

        public static RankedDivision fromElo(int elo) {
            RankedDivision current = BRONZE;
            for (RankedDivision div : values()) {
                if (elo >= div.minElo) {
                    current = div;
                }
            }
            return current;
        }
    }

    public record PlayerQueueTicket(String playerId, String displayName, int eloRating, long queuedAtMs) {}

    private final Map<String, Integer> authoritativeRatings = new ConcurrentHashMap<>();
    private final List<PlayerQueueTicket> activeQueue = new ArrayList<>();

    public static int computeEloDelta(int selfElo, int opponentElo, boolean won, int kFactor) {
        double expected = 1.0 / (1.0 + Math.pow(10.0, (opponentElo - selfElo) / 400.0));
        double actual = won ? 1.0 : 0.0;
        return (int) Math.round(kFactor * (actual - expected));
    }

    public static int xpRequiredForAccountLevel(int currentLevel) {
        if (currentLevel >= 100) {
            return 0;
        }
        return (int) Math.round(210.0 + currentLevel * 26.0 + Math.pow(currentLevel, 1.48) * 1.9);
    }

    public static int validateMatchXpAward(boolean wonMatch, int teamKills, int teamBlocks, int teamAces) {
        int baseXp = 95 + (wonMatch ? 110 : 0);
        // Server-side anti-farming action cap
        int cappedSkillXp = Math.min(260, teamKills * 10 + teamBlocks * 14 + teamAces * 14);
        return baseXp + cappedSkillXp;
    }

    public synchronized List<PlayerQueueTicket> matchClosestPair(int baseToleranceElo) {
        if (activeQueue.size() < 2) {
            return List.of();
        }
        activeQueue.sort(Comparator.comparingInt(PlayerQueueTicket::eloRating));
        long now = System.currentTimeMillis();

        for (int i = 0; i < activeQueue.size() - 1; i++) {
            PlayerQueueTicket a = activeQueue.get(i);
            PlayerQueueTicket b = activeQueue.get(i + 1);
            long waitSec = Math.max(0L, (now - Math.min(a.queuedAtMs(), b.queuedAtMs())) / 1000L);
            int dynamicWindow = baseToleranceElo + (int) (waitSec * 12L);

            if (Math.abs(a.eloRating() - b.eloRating()) <= dynamicWindow) {
                activeQueue.remove(i + 1);
                activeQueue.remove(i);
                return List.of(a, b);
            }
        }
        return List.of();
    }

    public void recordVerifiedMatch(String winnerId, String loserId) {
        int winnerElo = authoritativeRatings.getOrDefault(winnerId, 1200);
        int loserElo = authoritativeRatings.getOrDefault(loserId, 1200);
        int deltaW = computeEloDelta(winnerElo, loserElo, true, 32);
        int deltaL = computeEloDelta(loserElo, winnerElo, false, 32);

        authoritativeRatings.put(winnerId, Math.max(800, winnerElo + deltaW));
        authoritativeRatings.put(loserId, Math.max(800, loserElo + deltaL));
    }
}
