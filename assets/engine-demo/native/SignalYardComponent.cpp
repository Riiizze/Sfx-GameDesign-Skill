#include "SignalYardComponent.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonReader.h"
#include "Kismet/GameplayStatics.h"
#include "Camera/PlayerCameraManager.h"
#include "Misc/Paths.h"

USignalYardComponent::USignalYardComponent()
{
    PrimaryComponentTick.bCanEverTick = true;
}

bool USignalYardComponent::ReadFixture()
{
    TSharedPtr<FJsonObject> Sheet;
    const auto Reader = TJsonReaderFactory<>::Create(CueSheetJson);
    if (!FJsonSerializer::Deserialize(Reader, Sheet) || !Sheet.IsValid() ||
        Sheet->GetNumberField(TEXT("schemaVersion")) != 1 || !SpatialSettings)
        return false;
    // This example reads the shipped local fixture, not remote or user input.
    for (const auto& Value : Sheet->GetArrayField(TEXT("cues"))) {
        auto C = Value->AsObject();
        if (!C.IsValid()) return false;
        const auto& Variants = C->GetArrayField(TEXT("variants"));
        if (Variants.IsEmpty() || !Variants[0]->AsObject().IsValid()) return false;
        const FString Id = C->GetStringField(TEXT("id"));
        const FString Clip = FPaths::GetBaseFilename(Variants[0]->AsObject()->GetStringField(TEXT("file")));
        const FString Emitter = C->GetStringField(TEXT("emitter"));
        FString Name;
        if (!C->TryGetStringField(TEXT("marker"), Name) && !C->TryGetStringField(TEXT("outcome"), Name))
            Name = Id;
        const FString Key = C->GetStringField(TEXT("trigger")) + TEXT(":") + Name;
        if (Routes.Contains(Key) || !Clips.FindRef(Clip) ||
            (Emitter != TEXT("ui") && Emitter != TEXT("source") && Emitter != TEXT("target")))
            return false;
        Routes.Add(Key, FRoute{Id, Clip, Emitter, C->GetStringField(TEXT("phase")) == TEXT("outcome")});
    }
    for (const auto& Value : Sheet->GetArrayField(TEXT("scenario"))) {
        auto E = Value->AsObject();
        if (!E.IsValid()) return false;
        FString Key = E->GetStringField(TEXT("trigger")) + TEXT(":") + E->GetStringField(TEXT("signal"));
        Signals.Add(FSignal{E->GetNumberField(TEXT("atMs")), Key, E->GetStringField(TEXT("castId")),
            E->GetIntegerField(TEXT("hitIndex"))});
    }
    for (const auto& V : Sheet->GetArrayField(TEXT("expected")))
        Expected.Add(V->AsString());
    return !Signals.IsEmpty() && !Expected.IsEmpty();
}

void USignalYardComponent::BeginPlay()
{
    Super::BeginPlay();
    if (!ReadFixture() || GetNetMode() == NM_DedicatedServer) {
        UE_LOG(LogTemp, Error, TEXT("Signal Yard: check local fixture, clips and spatial settings."));
        SetComponentTickEnabled(false);
    }
}

void USignalYardComponent::TickComponent(float Delta, ELevelTick Type, FActorComponentTickFunction* Fn)
{
    Super::TickComponent(Delta, Type, Fn);
    auto* Camera = UGameplayStatics::GetPlayerCameraManager(this, 0);
    if (!Camera) return;
    ElapsedMs += Delta * 1000.0;
    while (Cursor < Signals.Num() && Signals[Cursor].Ms <= ElapsedMs) {
        const auto& E = Signals[Cursor++];
        const auto* R = Routes.Find(E.Route);
        if (!R) continue;
        if (R->Outcome) {
            const FString K = E.CastId + TEXT(":") + FString::FromInt(E.Index);
            if (E.CastId.IsEmpty() || E.Index < 0 || Used.Contains(K)) continue;
            Used.Add(K);
        }
        USoundBase* Sound = Clips.FindChecked(R->Clip).Get();
        if (R->Emitter == TEXT("ui")) {
            UGameplayStatics::PlaySound2D(this, Sound, 0.55f, 1.f, 0.f, nullptr, nullptr, true);
        } else {
            const float Side = R->Emitter == TEXT("source") ? -100.f : 100.f;
            const auto Location = Camera->GetCameraLocation() +
                Camera->GetCameraRotation().RotateVector(FVector(100.f, Side, 0.f));
            UGameplayStatics::PlaySoundAtLocation(this, Sound, Location, 0.55f, 1.f, 0.f,
                SpatialSettings.Get(), nullptr, nullptr);
        }
        Accepted.Add(R->Id);
    }
    if (Cursor == Signals.Num()) {
        SetComponentTickEnabled(false);
        UE_LOG(LogTemp, Display, TEXT("ACCEPTED=%s"), *FString::Join(Accepted, TEXT(",")));
        if (Accepted != Expected) {
            UE_LOG(LogTemp, Error, TEXT("Signal Yard: unexpected route order."));
        }
    }
}
