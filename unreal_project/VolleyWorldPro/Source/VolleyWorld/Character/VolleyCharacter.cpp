#include "VolleyCharacter.h"
#include "Components/SkeletalMeshComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Materials/MaterialInstanceDynamic.h"

AVolleyCharacter::AVolleyCharacter()
{
    PrimaryActorTick.bCanEverTick = true;

    // Tuned athletic volleyball locomotion (no instant direction snapping or floaty gravity)
    if (UCharacterMovementComponent* MoveComp = GetCharacterMovement())
    {
        MoveComp->MaxWalkSpeed = 640.0f;          // 6.4 m/s athletic court burst
        MoveComp->MaxAcceleration = 1850.0f;      // Grounded push-off acceleration
        MoveComp->BrakingDecelerationWalking = 2100.0f;
        MoveComp->GroundFriction = 8.5f;
        MoveComp->JumpZVelocity = 760.0f;         // ~3.15m spike reach apex
        MoveComp->GravityScale = 1.15f;
        MoveComp->bOrientRotationToMovement = false;
    }
}

void AVolleyCharacter::BeginPlay()
{
    Super::BeginPlay();
    ApplyAppearanceConfiguration(ActiveAppearance, CurrentLODTier);
}

void AVolleyCharacter::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);

    if (ActionRecoveryTimer > 0.0f)
    {
        ActionRecoveryTimer -= DeltaSeconds;
        if (ActionRecoveryTimer <= 0.0f)
        {
            CurrentActionState = EVolleyAnimActionState::IdleReady;
            if (UVolleyAnimInstance* VolleyAnim = Cast<UVolleyAnimInstance>(GetMesh()->GetAnimInstance()))
            {
                VolleyAnim->SetBallContactIKTarget(FVector::ZeroVector, false, 0.0f);
            }
        }
    }
}

void AVolleyCharacter::ApplyAppearanceConfiguration(const FVolleyAppearanceConfig& NewConfig, EVolleyCharacterLODTier QualityTier)
{
    ActiveAppearance = NewConfig;
    ActiveAppearance.EnforceLicensingCompliance();
    CurrentLODTier = QualityTier;
    StyleSeed01 = HashAthleteStyleSeed(ActiveAppearance.AthleteId);

    const float UniformHeightScale = FMath::Clamp(ActiveAppearance.HeightMeters / 1.93f, 0.84f, 1.12f);
    SetActorScale3D(FVector(UniformHeightScale));

    USkeletalMeshComponent* SkelMesh = GetMesh();
    if (!SkelMesh)
    {
        return;
    }

    // Configure Forced LOD minimum for 12-player court budget on mobile hardware
    switch (CurrentLODTier)
    {
        case EVolleyCharacterLODTier::LOD0_HighPC:
            SkelMesh->SetForcedLOD(0); // Automatic LOD0 close-up
            break;
        case EVolleyCharacterLODTier::LOD1_Balanced:
            SkelMesh->SetMinLOD(1);
            break;
        case EVolleyCharacterLODTier::LOD2_MobileOpt:
            SkelMesh->SetMinLOD(2);
            break;
    }

    SkinDynamicMaterial = SkelMesh->CreateAndSetMaterialInstanceDynamic(0);
    if (SkinDynamicMaterial)
    {
        SkinDynamicMaterial->SetVectorParameterValue(TEXT("SkinAlbedo"), ActiveAppearance.SkinAlbedo);
        SkinDynamicMaterial->SetScalarParameterValue(TEXT("SubsurfaceRoughness"), 0.52f);
    }

    KitDynamicMaterial = SkelMesh->CreateAndSetMaterialInstanceDynamic(1);
    if (KitDynamicMaterial)
    {
        KitDynamicMaterial->SetVectorParameterValue(TEXT("JerseyPrimary"), ActiveAppearance.JerseyPrimaryColor);
        KitDynamicMaterial->SetVectorParameterValue(TEXT("JerseyTrim"), ActiveAppearance.JerseyTrimColor);
        KitDynamicMaterial->SetScalarParameterValue(TEXT("JerseyNumber"), static_cast<float>(ActiveAppearance.JerseyNumber));
    }
}

void AVolleyCharacter::TriggerVolleyballAction(EVolleyAnimActionState NewAction, const FVector& ContactPointCm, bool bTwoHandAction)
{
    CurrentActionState = NewAction;
    TrackedBallWorldCm = ContactPointCm;
    ActionRecoveryTimer = (NewAction == EVolleyAnimActionState::PancakeDive) ? 0.58f : 0.34f;

    if (USkeletalMeshComponent* SkelMesh = GetMesh())
    {
        if (UVolleyAnimInstance* VolleyAnim = Cast<UVolleyAnimInstance>(SkelMesh->GetAnimInstance()))
        {
            VolleyAnim->SetBallContactIKTarget(ContactPointCm, bTwoHandAction, 0.92f);
        }
    }
}

float AVolleyCharacter::HashAthleteStyleSeed(const FString& Id)
{
    uint32 Hash = 2166136261u;
    for (int32 i = 0; i < Id.Len(); ++i)
    {
        Hash ^= static_cast<uint32>(Id[i]);
        Hash *= 16777619u;
    }
    return static_cast<float>(Hash % 1000u) / 1000.0f;
}
