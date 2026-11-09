#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "VolleyProgressionSubsystem.generated.h"

UENUM(BlueprintType)
enum class EVolleyCompetitionTier : uint8
{
    Tier1_SchoolCommunity = 1,
    Tier2_LocalDistrict   = 2,
    Tier3_RegionalNational = 3,
    Tier4_ProContinental  = 4,
    Tier5_WorldElite      = 5
};

UENUM(BlueprintType)
enum class EVolleyCompetitionFormat : uint8
{
    KnockoutCup,
    RoundRobinLeague,
    GroupPlusKnockout,
    BestOfSeries,
    CustomTournament
};

USTRUCT(BlueprintType)
struct FVolleyDailyChallengeSpec
{
    GENERATED_BODY()

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    FString ChallengeId;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    FString Title;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    int32 TargetCount = 10;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    float TimeLimitSeconds = 90.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    bool bResetStreakOnMiss = true;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    int32 RewardVolleyPoints = 150;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    int32 RewardAccountXP = 280;
};

USTRUCT(BlueprintType)
struct FVolleyAccountProgression
{
    GENERATED_BODY()

    /** Permanent Account Level (1..100, never reset on seasonal rollover) */
    UPROPERTY(SaveGame, BlueprintReadOnly)
    int32 AccountLevel = 1;

    UPROPERTY(SaveGame, BlueprintReadOnly)
    int64 TotalAccountXP = 0;

    /** Server-validated Ranked Elo Rating (Bronze III -> World Champion) */
    UPROPERTY(SaveGame, BlueprintReadOnly)
    int32 RankedEloRating = 1200;

    UPROPERTY(SaveGame, BlueprintReadOnly)
    TArray<FString> UnlockedRewardIds;
};

/**
 * UVolleyProgressionSubsystem
 * Manages the 100-Level Account Curve, 11 Career Reputation Ranks,
 * Daily Challenge streak validation, and 5-Tier Club & National Competitions.
 */
UCLASS()
class VOLLEYWORLD_API UVolleyProgressionSubsystem : public UGameInstanceSubsystem
{
    GENERATED_BODY()

public:
    UFUNCTION(BlueprintPure, Category = "VolleyWorld|Progression")
    static int32 GetXPRequiredForNextLevel(int32 CurrentLevel)
    {
        if (CurrentLevel >= 100) return 0;
        return FMath::RoundToInt(210.0f + CurrentLevel * 26.0f + FMath::Pow(static_cast<float>(CurrentLevel), 1.48f) * 1.9f);
    }

    UFUNCTION(BlueprintPure, Category = "VolleyWorld|Ranked")
    static int32 ComputeAuthoritativeEloDelta(int32 SelfElo, int32 OpponentElo, bool bWonMatch, int32 KFactor = 32)
    {
        const double Expected = 1.0 / (1.0 + FMath::Pow(10.0, static_cast<double>(OpponentElo - SelfElo) / 400.0));
        const double Actual = bWonMatch ? 1.0 : 0.0;
        return FMath::RoundToInt(KFactor * (Actual - Expected));
    }
};
