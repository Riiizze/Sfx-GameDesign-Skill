// Unity 6. Isolated scene: assign the JSON, four WAVs and three AudioSources.
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEngine;

public sealed class SignalYard : MonoBehaviour
{
    [Serializable] public class Variant { public string file; }
    [Serializable] public class Cue {
        public string id, phase, trigger, marker, outcome, emitter;
        public Variant[] variants;
    }
    [Serializable] public class Signal {
        public int atMs, hitIndex;
        public string trigger, signal, castId;
    }
    [Serializable] public class Sheet {
        public int schemaVersion;
        public Cue[] cues;
        public Signal[] scenario;
        public string[] expected;
    }

    public TextAsset cueSheet;
    public AudioClip[] clips;
    public AudioSource sourceVoice, targetVoice, uiVoice;
    readonly Dictionary<string,(Cue cue,AudioSource voice,AudioClip clip)> routes = new();
    readonly HashSet<(string,int)> used = new();
    readonly List<string> accepted = new();

    IEnumerator Start()
    {
        var sheet = JsonUtility.FromJson<Sheet>(cueSheet.text);
        if (sheet.schemaVersion != 1 || !sourceVoice || !targetVoice || !uiVoice ||
            sourceVoice == targetVoice || uiVoice == sourceVoice || uiVoice == targetVoice)
            throw new InvalidOperationException("Check schema and three independent sources.");
        sourceVoice.spatialBlend = targetVoice.spatialBlend = 1f;
        uiVoice.spatialBlend = 0f;
        var voices = new Dictionary<string,AudioSource> {
            ["source"] = sourceVoice, ["target"] = targetVoice, ["ui"] = uiVoice };
        var bank = clips.ToDictionary(clip => clip.name);
        foreach (var cue in sheet.cues) {
            var key = !string.IsNullOrEmpty(cue.marker) ? cue.marker :
                !string.IsNullOrEmpty(cue.outcome) ? cue.outcome : cue.id;
            var name = Path.GetFileNameWithoutExtension(cue.variants[0].file);
            routes.Add(cue.trigger + ":" + key, (cue, voices[cue.emitter], bank[name]));
        }
        var started = Time.unscaledTimeAsDouble;
        foreach (var evt in sheet.scenario) {
            while (Time.unscaledTimeAsDouble - started < evt.atMs / 1000.0)
                yield return null;
            Dispatch(evt);
        }
        if (!accepted.SequenceEqual(sheet.expected))
            throw new InvalidOperationException("Bad route ordering.");
        Debug.Log("ACCEPTED=" + string.Join(",", accepted));
    }

    void Dispatch(Signal evt)
    {
        if (!routes.TryGetValue(evt.trigger + ":" + evt.signal, out var binding)) return;
        if (binding.cue.phase == "outcome" &&
            (string.IsNullOrEmpty(evt.castId) || evt.hitIndex < 0 ||
             !used.Add((evt.castId, evt.hitIndex)))) return;
        binding.voice.PlayOneShot(binding.clip, 0.55f);
        accepted.Add(binding.cue.id);
    }
}
