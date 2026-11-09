#pragma once

#include "CoreMinimal.h"
#include "Animation/AnimInstance.h"
#include "VolleyAnimInstance.generated.h"

UENUM(BlueprintType)
enum class EVolleyAnimActionState : uint8
{
    IdleReady,
    LocomotionRun,
    DefensiveShuffle,
    ServeToss,
    ForearmPass,
    OverheadSet,
    JumpTakeoff,
    SpikeArmSwing,
    NetBlockReach,
    PancakeDive,
    LandingAbsorption,
    Celebration
};

UENUM(BlueprintType)
enum class EVolleyFacialMood : uint8
{
    Concentration,
    PeakEffort,
    CelebrationJoy,
    TeamCommunication,
    PostMatchComposed
};

/**
 * Unreal Engine 5.4 C++ Animation Blueprint base class driving 2D Blend Spaces,
 * distance-matched zero-sliding footwork, Control Rig / Two-Bone Ball-Contact Hand IK,
 * Look-At ball tracking, and subtle facial expression curves.
 */
UCLASS(Transient, Blueprintable)
class VOLLEYWORLD_API UVolleyAnimInstance : public UAnimInstance
{
    GENERATED_BODY()

public:
    virtual void NativeInitializeAnimation() override;
    virtual void NativeThreadSafeUpdateAnimation(float DeltaSeconds) override;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|Locomotion")
    float PlanarSpeedMetersPerSec = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|Locomotion")
    float StrideCyclePhase01 = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|Locomotion")
    float ForwardLeanDegrees = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|Locomotion")
    float LateralBankDegrees = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|Locomotion")
    bool bIsAirborne = false;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|State")
    EVolleyAnimActionState ActionState = EVolleyAnimActionState::IdleReady;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|State")
    EVolleyFacialMood FacialMood = EVolleyFacialMood::Concentration;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|IK")
    FVector RightHandContactWorldPos = FVector::ZeroVector;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|IK")
    FVector LeftHandContactWorldPos = FVector::ZeroVector;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|IK", meta = (ClampMin = "0.0", ClampMax = "1.0"))
    float RightHandIKAlpha = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|IK", meta = (ClampMin = "0.0", ClampMax = "1.0"))
    float LeftHandIKAlpha = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|IK")
    FVector BallLookAtWorldPos = FVector::ZeroVector;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Volley|Individuality")
    float AthleteStyleSeed01 = 0.25f;

    UFUNCTION(BlueprintCallable, Category = "Volley|IK")
    void SetBallContactIKTarget(const FVector& WorldContactPoint, bool bSymmetricTwoHands, float BlendAlpha);

private:
    FVector PreviousVelocity = FVector::ZeroVector;
    FVector2D SmoothedLocalAccel = FVector2D::ZeroVector;
};
