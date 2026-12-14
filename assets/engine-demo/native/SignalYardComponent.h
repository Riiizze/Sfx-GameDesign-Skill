#pragma once
#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Sound/SoundBase.h"
#include "Sound/SoundAttenuation.h"
#include "SignalYardComponent.generated.h"

// Isolated UE5 demo. Include the Json module in the project's Build.cs.
UCLASS(ClassGroup=(Audio), meta=(BlueprintSpawnableComponent))
class USignalYardComponent : public UActorComponent
{
    GENERATED_BODY()
public:
    USignalYardComponent();

    UPROPERTY(EditAnywhere, Category="Signal Yard", meta=(MultiLine="true"))
    FString CueSheetJson;

    UPROPERTY(EditAnywhere, Category="Signal Yard")
    TMap<FString, TObjectPtr<USoundBase>> Clips;

    UPROPERTY(EditAnywhere, Category="Signal Yard")
    TObjectPtr<USoundAttenuation> SpatialSettings;

    virtual void BeginPlay() override;
    virtual void TickComponent(float DeltaTime, ELevelTick TickType,
        FActorComponentTickFunction* TickFn) override;

private:
    struct FRoute { FString Id, Clip, Emitter; bool Outcome; };
    struct FSignal { double Ms; FString Route, CastId; int32 Index; };
    TMap<FString,FRoute> Routes;
    TArray<FSignal> Signals;
    TSet<FString> Used;
    TArray<FString> Expected, Accepted;
    int32 Cursor = 0;
    double ElapsedMs = 0.0;
    bool ReadFixture();
};
