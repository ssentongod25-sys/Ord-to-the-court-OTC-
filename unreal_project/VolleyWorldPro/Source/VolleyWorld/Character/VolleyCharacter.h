#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "VolleyCharacterAppearance.h"
#include "VolleyAnimInstance.h"
#include "VolleyCharacter.generated.h"

/**
 * Unreal Engine 5.4 C++ Volleyball Athlete Character with modular dynamic materials,
 * scalable PC/Mobile LOD management (LOD0..LOD2), realistic acceleration/landing recovery,
 * and analytical ball-contact IK coordination.
 */
UCLASS()
class VOLLEYWORLD_API AVolleyCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    AVolleyCharacter();

    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;

    UFUNCTION(BlueprintCallable, Category = "Volley|Appearance")
    void ApplyAppearanceConfiguration(const FVolleyAppearanceConfig& NewConfig, EVolleyCharacterLODTier QualityTier);

    UFUNCTION(BlueprintCallable, Category = "Volley|Gameplay")
    void TriggerVolleyballAction(EVolleyAnimActionState NewAction, const FVector& ContactPointCm, bool bTwoHandAction);

    const FVolleyAppearanceConfig& GetAppearanceConfig() const { return ActiveAppearance; }
    EVolleyAnimActionState GetCurrentActionState() const { return CurrentActionState; }
    FVector GetTrackedBallLocation() const { return TrackedBallWorldCm; }
    float GetDeterministicStyleSeed() const { return StyleSeed01; }

protected:
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Volley|Appearance")
    FVolleyAppearanceConfig ActiveAppearance;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Volley|Performance")
    EVolleyCharacterLODTier CurrentLODTier = EVolleyCharacterLODTier::LOD0_HighPC;

    UPROPERTY(Transient)
    TObjectPtr<UMaterialInstanceDynamic> SkinDynamicMaterial;

    UPROPERTY(Transient)
    TObjectPtr<UMaterialInstanceDynamic> KitDynamicMaterial;

private:
    EVolleyAnimActionState CurrentActionState = EVolleyAnimActionState::IdleReady;
    FVector TrackedBallWorldCm = FVector(0.0f, 0.0f, 220.0f);
    float ActionRecoveryTimer = 0.0f;
    float StyleSeed01 = 0.25f;

    static float HashAthleteStyleSeed(const FString& Id);
};
