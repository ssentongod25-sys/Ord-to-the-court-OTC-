#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "VolleyBallActor.generated.h"

UENUM(BlueprintType)
enum class EVolleyServeType : uint8
{
    FloatServe,
    TopspinServe,
    JumpPowerServe
};

/**
 * Replicated authoritative 3D Volleyball Actor with quadratic drag, Magnus spin,
 * float-serve aerodynamic flutter, net-cord trickle, and FIVB antenna fault checks.
 */
UCLASS()
class VOLLEYWORLD_API AVolleyBallActor : public AActor
{
    GENERATED_BODY()

public:
    AVolleyBallActor();

    virtual void Tick(float DeltaTime) override;
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

    UFUNCTION(BlueprintCallable, Category = "Volleyball|Physics")
    void LaunchBallisticArc(const FVector& StartMeters, const FVector& TargetMeters, float FlightTimeSeconds, float TopspinRadPerSec, bool bIsFloat);

    UPROPERTY(Replicated, BlueprintReadOnly, Category = "Volleyball|State")
    FVector VelocityMetersPerSec = FVector::ZeroVector;

    UPROPERTY(Replicated, BlueprintReadOnly, Category = "Volleyball|State")
    FVector AngularSpinRadPerSec = FVector::ZeroVector;

    UPROPERTY(Replicated, BlueprintReadOnly, Category = "Volleyball|State")
    int32 ContactsOnCurrentSide = 0;

    UPROPERTY(Replicated, BlueprintReadOnly, Category = "Volleyball|State")
    int32 LastTouchTeamIndex = -1;

    UPROPERTY(EditDefaultsOnly, Category = "Volleyball|Rules")
    float NetHeightMeters = 2.43f;

protected:
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
    UStaticMeshComponent* BallMeshComponent;

    bool bIsFloatServe = false;
    float FloatPhase = 0.0f;

    void StepAerodynamicsSubstep(float SubDt);
};
