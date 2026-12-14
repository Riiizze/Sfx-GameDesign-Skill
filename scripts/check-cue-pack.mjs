#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
const rendered = argv.includes("--rendered");
const manifestPath = argv.find((x) => !x.startsWith("--"));
if (!manifestPath || argv.filter((x) => !x.startsWith("--")).length !== 1 || argv.some((x) => x.startsWith("--") && x !== "--rendered")) {
  console.error("Usage: node check-cue-pack.mjs <manifest.json> [--rendered]");
  process.exit(2);
}

const errors = [];
const warnings = [];
const stats = [];
const valid = (x, a) => a.includes(x);

function checkWav(p) {
  if (fs.statSync(p).size > 64 * 1024 * 1024) throw Error("WAV exceeds the 64 MiB QA limit");
  const buf = fs.readFileSync(p);
  if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") throw Error("expected PCM WAV");
  if (buf.readUInt32LE(4) + 8 !== buf.length) throw Error("RIFF size does not match file");
  let fmt, data;
  for (let i = 12; i + 8 <= buf.length;) {
    const tag = buf.toString("ascii", i, i + 4), size = buf.readUInt32LE(i + 4), start = i + 8;
    if (start + size > buf.length) throw Error("truncated WAV chunk");
    if (tag === "fmt ") fmt = buf.subarray(start, start + size);
    if (tag === "data") data = buf.subarray(start, start + size);
    i = start + size + (size % 2);
  }
  if (!fmt || fmt.length < 16 || !data?.length) throw Error("missing format or audio frames");
  const kind = fmt.readUInt16LE(0), ch = fmt.readUInt16LE(2), rate = fmt.readUInt32LE(4);
  const align = fmt.readUInt16LE(12), bits = fmt.readUInt16LE(14), width = bits / 8;
  if (kind !== 1 || !valid(bits, [16, 24]) || !valid(ch, [1, 2]) || rate < 8000 || align !== width * ch || data.length % align !== 0) {
    throw Error("expected integer PCM 16/24-bit mono/stereo with whole sample frames");
  }
  let peak = 0, clipped = 0, sumSquare = 0, monoSquare = 0, channelSum = 0;
  const sum = Array(ch).fill(0);
  const full = 2 ** (bits - 1);
  for (let i = 0; i < data.length; i += width) {
    const sample = data.readIntLE(i, width);
    const scalar = sample / full;
    peak = Math.max(peak, Math.abs(scalar));
    if (sample === -full || sample === full - 1) clipped++;
    sumSquare += scalar ** 2;
    const c = (i / width) % ch;
    sum[c] += scalar;
    channelSum += scalar;
    if (c === ch - 1) { monoSquare += (channelSum / ch) ** 2; channelSum = 0; }
  }
  const frames = data.length / align;
  // First 2 ms window with a peak-relative RMS above -30 dB. This is an
  // operational estimate in the file, not a speaker or end-to-end lag measurement.
  const win = Math.max(1, Math.round(rate * .002));
  let onsetMs = null;
  for (let f = 0; f < frames && peak > 0; f += win) {
    let power = 0;
    const end = Math.min(f + win, frames);
    for (let i = f * align; i < end * align; i += width) power += (data.readIntLE(i, width) / full) ** 2;
    if (Math.sqrt(power / ((end - f) * ch)) >= peak * 10 ** (-30 / 20)) {
      onsetMs = +(f * 1000 / rate).toFixed(2);
      break;
    }
  }
  const db = (x) => x > 0 ? +(20 * Math.log10(x)).toFixed(2) : null;
  const rms = Math.sqrt(sumSquare / (frames * ch));
  const fold = Math.sqrt(monoSquare / frames);
  return { ch, rate, durationMs: Math.round(frames * 1000 / rate), onsetMs,
    peakDbfs: db(peak), rmsDbfs: db(rms), monoFoldDb: rms ? db(fold / rms) : null,
    clipped, dc: Math.max(...sum.map((x) => Math.abs(x / frames))) };
}

try {
  const fullManifest = fs.realpathSync(manifestPath);
  const base = path.dirname(fullManifest);
  const doc = JSON.parse(fs.readFileSync(fullManifest, "utf8").replace(/^\uFEFF/, ""));
  if (doc.schemaVersion !== 1 || !Array.isArray(doc.cues) || !doc.cues.length) throw Error("expected schemaVersion 1 and a nonempty cues array");
  const ids = new Set();
  for (const [n, cue] of doc.cues.entries()) {
    if (!cue || typeof cue !== "object") { errors.push("cue " + (n + 1) + ": not an object"); continue; }
    const id = cue.id || ("cue " + (n + 1));
    const err = (s) => errors.push(id + ": " + s);
    const warn = (s) => warnings.push(id + ": " + s);
    if (typeof cue.id !== "string" || !/^[a-z][a-z0-9_]*$/.test(cue.id) || ids.has(cue.id)) err("cue id must be unique snake_case");
    ids.add(cue.id);
    if (!valid(cue.phase, ["gesture", "outcome", "feedback", "residue"]) ||
        !valid(cue.trigger, ["animation_marker", "confirmed_result", "game_event"]) ||
        !valid(cue.emitter, ["source", "target", "ground", "ui"]) ||
        !valid(cue.priority, ["core", "secondary", "decorative"]) ||
        !valid(cue.timing, ["proposed", "verified", "event"])) err("invalid phase, trigger, emitter, priority, or timing");
    if (cue.trigger === "animation_marker" && (typeof cue.marker !== "string" || !cue.marker.trim())) err("animation marker name is required");
    if (cue.timing === "verified" && (typeof cue.evidence !== "string" || !cue.evidence.trim())) err("verified timing needs a clip/event or observed source");
    if (cue.phase === "outcome" && !valid(cue.outcome, ["hit", "crit", "block", "miss", "ko"])) err("combat outcome missing or unknown");
    if (cue.phase === "outcome" && (cue.trigger !== "confirmed_result" || cue.dedupe !== "castId+hitIndex")) err("combat outcome must use gameplay confirmation and cast/hit dedupe");
    const windowMs = cue.onsetWindowMs;
    const hasWindow = Array.isArray(windowMs) && windowMs.length === 2 && windowMs.every(Number.isFinite) && windowMs[0] >= 0 && windowMs[1] >= windowMs[0];
    if (windowMs !== undefined && !hasWindow) err("onsetWindowMs must be [minimum, maximum] in milliseconds");
    if (!Array.isArray(cue.variants)) { err("variants must be an array"); continue; }
    if (rendered && !cue.variants.length) err("rendered pack requires audio for every cue");
    const paths = new Set();
    for (const v of cue.variants) {
      if (!v || typeof v.file !== "string" || !v.file.trim() || !v.file.toLowerCase().endsWith(".wav") ||
          typeof v.rights !== "string" || !v.rights.trim()) { err("each variant needs a relative WAV path and source/rights note"); continue; }
      try {
        const rel = v.file.replaceAll("\\", "/");
        if (path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel)) throw Error("absolute audio paths are not allowed");
        const p = fs.realpathSync(path.resolve(base, rel));
        const delta = path.relative(base, p);
        if (delta === ".." || delta.startsWith(".." + path.sep) || path.isAbsolute(delta)) throw Error("audio escapes the pack directory");
        if (paths.has(p)) throw Error("duplicate file in the same cue");
        paths.add(p);
        const wav = checkWav(p);
        stats.push({ id, file: rel, ...wav });
        if (wav.clipped) err(rel + " has full-scale samples");
        if (wav.peakDbfs === null) err(rel + " is silent");
        else if (wav.peakDbfs > -1) warn(rel + " has less than 1 dB sample-peak headroom");
        if (wav.dc > .01) warn(rel + " has DC offset above 1%");
        if (wav.rate !== 48000) warn(rel + " is not 48 kHz");
        if (cue.emitter !== "ui" && wav.ch !== 1) warn(rel + " is stereo; check positional playback and mono compatibility");
        if (wav.ch === 2 && wav.rmsDbfs !== null && (wav.monoFoldDb === null || wav.monoFoldDb < -6)) warn(rel + " loses more than 6 dB when folded to mono");
        if (hasWindow && (wav.onsetMs === null || wav.onsetMs < windowMs[0] || wav.onsetMs > windowMs[1])) {
          err(rel + " estimated file onset " + wav.onsetMs + " ms is outside [" + windowMs.join(", ") + "] ms");
        }
      } catch (e) { err(v.file + ": " + e.message); }
    }
  }
} catch (e) { errors.push(e.message); }
console.log(JSON.stringify({ mode: rendered ? "rendered" : "design", errors, warnings, metricsScope: "PCM files; not true peak, LUFS, device, or gameplay timing", wavFiles: stats }, null, 2));
process.exitCode = errors.length ? 1 : 0;
