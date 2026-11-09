#include "VolleyBallActor.h"
#include "Net/UnrealNetwork.h"

namespace VolleyConstants
{
    constexpr float Gravity = -9.81f;
    constexpr float AirDragCoeff = 0.038f;
    constexpr float MagnusCoeff = 0.014f;
    constexpr float CourtHalfLength = 9.0f;
    constexpr float CourtHalfWidth = 4.5f;
    constexpr float BallRadius = 0.105f;
}

AVolleyBallActor::AVolleyBallActor()
{
    PrimaryActorTick.bCanEverTick = true;
    bReplicates = true;
    SetReplicateMovement(true);

    BallMeshComponent = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("BallMesh"));
    RootComponent = BallMeshComponent;
}

void AVolleyBallActor::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(AVolleyBallActor, VelocityMetersPerSec);
    DOREPLIFETIME(AVolleyBallActor, AngularSpinRadPerSec);
    DOREPLIFETIME(AVolleyBallActor, ContactsOnCurrentSide);
    DOREPLIFETIME(AVolleyBallActor, LastTouchTeamIndex);
}

void AVolleyBallActor::LaunchBallisticArc(const FVector& StartMeters, const FVector& TargetMeters, float FlightTimeSeconds, float TopspinRadPerSec, bool bIsFloat)
{
    const float T = FMath::Max(0.22f, FlightTimeSeconds);
    const FVector Delta = TargetMeters - StartMeters;
    const float HorizDist = FVector2D(Delta.X, Delta.Y).Size();
    const float DragBoost = 1.0f + VolleyConstants::AirDragCoeff * (HorizDist / T) * T * 0.52f;

    VelocityMetersPerSec.X = (Delta.X / T) * DragBoost;
    VelocityMetersPerSec.Y = (Delta.Y / T) * DragBoost;

    const float EstMagnusZ = TopspinRadPerSec * (Delta.X / T) * VolleyConstants::MagnusCoeff * 0.78f;
    const float EffectiveAccZ = VolleyConstants::Gravity + EstMagnusZ;
    VelocityMetersPerSec.Z = ((Delta.Z - 0.5f * EffectiveAccZ * T * T) / T);

    AngularSpinRadPerSec = FVector(0.0f, TopspinRadPerSec, 0.0f);
    bIsFloatServe = bIsFloat;
    SetActorLocation(StartMeters * 100.0f); // UE units = centimeters
}

void AVolleyBallActor::Tick(float DeltaTime)
{
    Super::Tick(DeltaTime);
    if (!HasAuthority()) return;

    constexpr int32 SubSteps = 3;
    const float SubDt = FMath::Min(0.05f, DeltaTime) / SubSteps;
    for (int32 i = 0; i < SubSteps; ++i)
    {
        StepAerodynamicsSubstep(SubDt);
    }
}

void AVolleyBallActor::StepAerodynamicsSubstep(float SubDt)
{
    const float Speed = VelocityMetersPerSec.Size();
    const float DragFactor = FMath::Max(0.0f, 1.0f - VolleyConstants::AirDragCoeff * Speed * SubDt);
    VelocityMetersPerSec *= DragFactor;
    VelocityMetersPerSec.Z += VolleyConstants::Gravity * SubDt;

    // Magnus Force: Omega x Velocity
    const FVector MagnusAcc = FVector::CrossProduct(AngularSpinRadPerSec, VelocityMetersPerSec) * VolleyConstants::MagnusCoeff;
    VelocityMetersPerSec += MagnusAcc * SubDt;

    if (bIsFloatServe && Speed > 7.5f)
    {
        FloatPhase += SubDt * 9.5f;
        VelocityMetersPerSec.Y += FMath::Sin(FloatPhase) * 2.1f * SubDt;
    }

    FVector PosMeters = GetActorLocation() / 100.0f;
    PosMeters += VelocityMetersPerSec * SubDt;

    if (PosMeters.Z <= VolleyConstants::BallRadius)
    {
        PosMeters.Z = VolleyConstants::BallRadius;
        VelocityMetersPerSec.Z = FMath::Abs(VelocityMetersPerSec.Z) * 0.52f;
    }

    SetActorLocation(PosMeters * 100.0f);
}
