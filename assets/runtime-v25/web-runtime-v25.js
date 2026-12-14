// Local browser harness. The scheduling decisions consume cue sheet events.
// Playback uses actual Web Audio nodes, not canvas animation or synthetic log.
globalThis.SignalRuntime25 = (() => {
  const sides = {left: -0.55, right: 0.55, center: 0};
  const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

  async function schedule(ctx, doc, samples, baseTime, offline = false) {
    if (doc.schemaVersion !== 1) throw Error("unsupported cue sheet");
    const f = doc.runtimeFixture;
    const modes = {animation_marker: ["marker","marker"], confirmed_result: ["result","outcome"],
      game_event: ["feedback","id"]};
    const routes = new Map(doc.cues.map(c => {
      const [kind, tag] = modes[c.trigger];
      return [kind + ":" + c[tag], c];
    }));
    const decoded = new Map();
    // Decode the bundled fixtures first (with an independent eligibility state).
    // Production calls this on a successful load and never queues stale results.
    for (const [id, row] of Object.entries(f.assets)) {
      if (!samples[row.file]) continue;
      try { decoded.set(id, await ctx.decodeAudioData(fromB64(samples[row.file]))); }
      catch { /* Missing or corrupt: try already-ready fallback at event time. */ }
    }
    if (!offline) baseTime = ctx.currentTime + .14;
    const ready = new Set(Object.keys(f.assets).filter(k=>f.assets[k].state==="ready"&&decoded.has(k)));
    const seen = new Set(), closed = new Set(), muted = new Set(), voices = [], accepted = [];
    for (const e of f.events) {
      const when = baseTime + e.atMs * .001;
      if (e.type === "asset_ready") {
        if (decoded.has(e.asset)) ready.add(e.asset);
        continue;
      }
      if (e.type === "close") {
        closed.add(e.cast);
        continue;
      }
      if (e.type === "mute") {
        if (e.value) {
          muted.add(e.bus);
          for (const v of voices) {
            if (v.bus === e.bus && v.end > when) {
              v.source.stop(when);
              v.end = when;
            }
          }
        } else muted.delete(e.bus);
        continue;
      }
      const c = routes.get(e.type + ":" + e.name);
      if (!c) continue;
      let key, side = "center";
      if (e.type === "result") {
        if (e.authority !== "final" || !e.cast || closed.has(e.cast) ||
            !Number.isInteger(e.index) || e.index < 0 || !["left","right"].includes(e.target)) continue;
        key = ["result",e.cast,e.index,e.target];
        side = e.target;
      } else if (e.type === "marker") {
        if (!e.cast || closed.has(e.cast)) continue;
        key = ["marker",e.cast,e.name];
        side = "left";
      } else {
        if (!e.event) continue;
        key = ["feedback",e.event];
      }
      const signature = JSON.stringify(key);
      if (seen.has(signature)) continue;
      seen.add(signature);
      const bus = c.emitter === "ui" ? "ui":"world";
      if (muted.has(bus)) continue;
      const id = ready.has(c.id) ? c.id : f.fallback[c.id];
      if (!ready.has(id)) continue;
      const source = ctx.createBufferSource();
      source.buffer = decoded.get(id);
      const gain = ctx.createGain();
      gain.gain.value = .55;
      const pan = ctx.createStereoPanner();
      pan.pan.value = sides[side];
      source.connect(pan).connect(gain).connect(ctx.destination);
      source.start(when);
      voices.push({bus, source, end: when + source.buffer.duration});
      accepted.push([e.atMs,c.id,id,side]);
    }
    if (JSON.stringify(accepted)!==JSON.stringify(f.expected)) throw Error("unexpected accepted events");
    return accepted;
  }

  function encodeWav(buf) {
    const view = new DataView(new ArrayBuffer(44 + buf.length * 4));
    const label = (at, s) => { for (const [i,c] of [...s].entries()) view.setUint8(at+i,c.charCodeAt(0)); };
    label(0,"RIFF"); view.setUint32(4,36+buf.length*4,true); label(8,"WAVE");
    label(12,"fmt "); view.setUint32(16,16,true); view.setUint16(20,1,true);
    view.setUint16(22,2,true); view.setUint32(24,buf.sampleRate,true); view.setUint32(28,buf.sampleRate*4,true);
    view.setUint16(32,4,true); view.setUint16(34,16,true);
    label(36,"data"); view.setUint32(40,buf.length*4,true);
    for(let c=0;c<2;c++){
      const input = buf.getChannelData(c);
      for(let i=0;i<buf.length;i++) view.setInt16(44+i*4+c*2,Math.round(32767*Math.max(-1,Math.min(input[i],1))),true);
    }
    return new Uint8Array(view.buffer);
  }

  async function offline(doc,samples) {
    const ctx = new OfflineAudioContext(2, Math.ceil(doc.runtimeFixture.endMs * 48), 48000);
    const accepted = await schedule(ctx,doc,samples,0,true);
    return {accepted, wav:encodeWav(await ctx.startRendering())};
  }
  return {offline,schedule};
})();
