#include "VolleyAnimInstance.h"
#include "VolleyCharacter.h"
#include "GameFramework/CharacterMovementComponent.h"

void UVolleyAnimInstance::NativeInitializeAnimation()
{
    Super::NativeInitializeAnimation();
    if (const AVolleyCharacter* VolleyChar = Cast<AVolleyCharacter>(TryGetPawnOwner()))
    {
        AthleteStyleSeed01 = VolleyChar->GetDeterministicStyleSeed();
        StrideCyclePhase01 = AthleteStyleSeed01;
    }
}

void UVolleyAnimInstance::NativeThreadSafeUpdateAnimation(float DeltaSeconds)
{
    Super::NativeThreadSafeUpdateAnimation(DeltaSeconds);
    if (DeltaSeconds <= KINDA_SMALL_NUMBER)
    {
        return;
    }

    const AVolleyCharacter* VolleyChar = Cast<AVolleyCharacter>(TryGetPawnOwner());
    if (!VolleyChar)
    {
        return;
    }

    // Unreal units are centimeters (100 cm = 1 m)
    const FVector VelocityCm = VolleyChar->GetVelocity();
    const FVector VelocityMeters = VelocityCm * 0.01f;
    PlanarSpeedMetersPerSec = FVector2D(VelocityMeters.X, VelocityMeters.Y).Size();

    if (const UCharacterMovementComponent* MoveComp = VolleyChar->GetCharacterMovement())
    {
        bIsAirborne = MoveComp->IsFalling();
    }

    // Acceleration lean in character local space to convey momentum & ground push-off
    const FVector WorldAccel = ((VelocityMeters - PreviousVelocity) / DeltaSeconds).GetClampedToMaxSize(18.0f);
    PreviousVelocity = VelocityMeters;

    const FVector LocalAccel = VolleyChar->GetActorTransform().InverseTransformVectorNoScale(WorldAccel);
    const float InterpAlpha = 1.0f - FMath::Exp(-10.0f * DeltaSeconds);
    SmoothedLocalAccel = FMath::Lerp(SmoothedLocalAccel, FVector2D(LocalAccel.X, LocalAccel.Y), InterpAlpha);

    ForwardLeanDegrees = FMath::Clamp(SmoothedLocalAccel.X * 1.45f, -14.0f, 16.0f);
    LateralBankDegrees = FMath::Clamp(SmoothedLocalAccel.Y * 1.15f, -12.0f, 12.0f);

    // Distance-matched stride cycle prevents foot skating across walk, defensive shuffle & sprint
    if (PlanarSpeedMetersPerSec > 0.08f && !bIsAirborne)
    {
        const float CadenceScale = 0.94f + AthleteStyleSeed01 * 0.12f;
        const float HeightRatio = VolleyChar->GetAppearanceConfig().HeightMeters / 1.93f;
        const float StrideLengthM = FMath::Lerp(1.15f, 2.05f, FMath::Clamp((PlanarSpeedMetersPerSec - 1.2f) / 5.2f, 0.0f, 1.0f))
                                    * HeightRatio * CadenceScale;
        StrideCyclePhase01 = FMath::Fmod(StrideCyclePhase01 + (PlanarSpeedMetersPerSec / FMath::Max(0.5f, StrideLengthM)) * DeltaSeconds, 1.0f);
    }

    ActionState = VolleyChar->GetCurrentActionState();
    BallLookAtWorldPos = VolleyChar->GetTrackedBallLocation();
}

void UVolleyAnimInstance::SetBallContactIKTarget(const FVector& WorldContactPoint, bool bSymmetricTwoHands, float BlendAlpha)
{
    const float ClampedAlpha = FMath::Clamp(BlendAlpha, 0.0f, 1.0f);
    if (bSymmetricTwoHands)
    {
        const AActor* OwnerActor = GetOwningActor();
        const FVector RightOffset = OwnerActor ? OwnerActor->GetActorRightVector() * 9.5f : FVector(0.0f, 9.5f, 0.0f);
        RightHandContactWorldPos = WorldContactPoint + RightOffset;
        LeftHandContactWorldPos = WorldContactPoint - RightOffset;
        RightHandIKAlpha = ClampedAlpha;
        LeftHandIKAlpha = ClampedAlpha;
    }
    else
    {
        RightHandContactWorldPos = WorldContactPoint;
        RightHandIKAlpha = ClampedAlpha;
        LeftHandIKAlpha = 0.0f;
    }
}
