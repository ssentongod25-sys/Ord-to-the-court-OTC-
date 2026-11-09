#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "VolleyCharacterAppearance.generated.h"

UENUM(BlueprintType)
enum class EVolleyFacePreset : uint8
{
    ChiseledAthletic UMETA(DisplayName = "Chiseled Athletic"),
    AngularStriker   UMETA(DisplayName = "Angular Striker"),
    BroadPowerhouse  UMETA(DisplayName = "Broad Powerhouse"),
    RefinedPlaymaker UMETA(DisplayName = "Refined Playmaker"),
    YouthfulAgile    UMETA(DisplayName = "Youthful Agile"),
    StoicBlocker     UMETA(DisplayName = "Stoic Blocker")
};

UENUM(BlueprintType)
enum class EVolleyBodyBuild : uint8
{
    LeanFlyer       UMETA(DisplayName = "Lean Flyer"),
    BalancedPro     UMETA(DisplayName = "Balanced Pro"),
    PowerhouseSpiker UMETA(DisplayName = "Powerhouse Spiker"),
    AgileSpecialist UMETA(DisplayName = "Agile Specialist")
};

UENUM(BlueprintType)
enum class EVolleyHairStyle : uint8
{
    ShortCrop   UMETA(DisplayName = "Short Crop"),
    TaperFade   UMETA(DisplayName = "Taper Fade"),
    TexturedSpiky UMETA(DisplayName = "Textured Spiky"),
    CurlyTop    UMETA(DisplayName = "Curly Top"),
    Ponytail    UMETA(DisplayName = "Athletic Ponytail"),
    HighBun     UMETA(DisplayName = "High Bun"),
    ProHeadband UMETA(DisplayName = "Pro Headband"),
    BuzzCut     UMETA(DisplayName = "Clean Buzz")
};

UENUM(BlueprintType)
enum class EVolleyCharacterLODTier : uint8
{
    LOD0_HighPC     UMETA(DisplayName = "LOD0 High PC (Full 3D Face + Articulated Digits)"),
    LOD1_Balanced   UMETA(DisplayName = "LOD1 Medium Balanced"),
    LOD2_MobileOpt  UMETA(DisplayName = "LOD2 Mobile Optimized (60 FPS Target)")
};

USTRUCT(BlueprintType)
struct VOLLEYWORLD_API FVolleyAppearanceConfig
{
    GENERATED_BODY()

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Identity")
    FString AthleteId = TEXT("orig_athlete_01");

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Identity")
    FText DisplayName = FText::FromString(TEXT("Alex Carter"));

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Identity", meta = (ClampMin = "1", ClampMax = "99"))
    int32 JerseyNumber = 10;

    /** Original fictional athletes by default; real-player likenesses require verified license flag. */
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Licensing")
    bool bIsLicensedLikeness = false;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Licensing")
    bool bHasVerifiedLicensePermission = false;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Proportions", meta = (ClampMin = "1.62", ClampMax = "2.15"))
    float HeightMeters = 1.92f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Proportions")
    EVolleyFacePreset FacePreset = EVolleyFacePreset::ChiseledAthletic;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Proportions")
    EVolleyBodyBuild BodyBuild = EVolleyBodyBuild::BalancedPro;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Appearance")
    EVolleyHairStyle HairStyle = EVolleyHairStyle::TaperFade;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Materials")
    FLinearColor SkinAlbedo = FLinearColor(0.83f, 0.62f, 0.48f, 1.0f);

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Materials")
    FLinearColor HairAlbedo = FLinearColor(0.11f, 0.08f, 0.06f, 1.0f);

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Materials")
    FLinearColor EyeIrisColor = FLinearColor(0.23f, 0.16f, 0.09f, 1.0f);

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Kit & Gear")
    FLinearColor JerseyPrimaryColor = FLinearColor(0.06f, 0.32f, 0.78f, 1.0f);

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Kit & Gear")
    FLinearColor JerseyTrimColor = FLinearColor(0.22f, 0.74f, 0.97f, 1.0f);

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Kit & Gear")
    bool bWearKneePads = true;

    /** Enforces legal fallback to an original fictional preset if an unlicensed likeness is loaded. */
    void EnforceLicensingCompliance()
    {
        if (bIsLicensedLikeness && !bHasVerifiedLicensePermission)
        {
            bIsLicensedLikeness = false;
            FacePreset = EVolleyFacePreset::ChiseledAthletic;
            DisplayName = FText::FromString(TEXT("Original Pro Athlete"));
        }
    }
};

/**
 * Reusable UE5 DataAsset storing an athlete's consistent character configuration across
 * locker-room menus, live 6v6/2v2 matches, instant replays, and Career Mode cutscenes.
 */
UCLASS(BlueprintType)
class VOLLEYWORLD_API UVolleyCharacterPresetAsset : public UDataAsset
{
    GENERATED_BODY()

public:
    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "VolleyWorld|Character")
    FVolleyAppearanceConfig Appearance;
};
