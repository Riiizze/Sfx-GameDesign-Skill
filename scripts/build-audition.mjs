#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const [, , source, output] = process.argv;
if (!source || !output) {
  console.error('Usage: node scripts/build-audition.mjs <cue-sheet.json> <new-output.html>');
  process.exit(2);
}
const src = fs.realpathSync(source), base = path.dirname(src);
const manifest = JSON.parse(fs.readFileSync(src, 'utf8'));
if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.cues)) throw Error('Expected version 1 cue sheet');
const items = [];
let size = 0;
const four = new Set(['hit','crit','block','miss']);
for (const cue of manifest.cues) {
  const playable = (cue.variants || []).slice(0, four.has(cue.id) ? 3 : 2);
  for (const [i, variant] of playable.entries()) {
    if (typeof variant.file !== 'string' || path.isAbsolute(variant.file)) throw Error('Invalid WAV path');
    const q = fs.realpathSync(path.resolve(base, variant.file));
    const rel = path.relative(base, q);
    if (!rel || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) throw Error('Audio path escapes pack directory');
    const bytes = fs.readFileSync(q);
    size += bytes.length;
    if (size > 8 * 1024 * 1024) throw Error('Audition input exceeds 8 MiB; export a smaller subset');
    items.push({ id: cue.id, outcome: cue.outcome || null, variant: i + 1, wav: bytes.toString('base64') });
  }
}
if (!items.length) throw Error('No playable WAV files');
const template = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/audition.template.html');
const ht = fs.readFileSync(template, 'utf8');
const token = '@@CUES_JSON@@';
if (ht.split(token).length !== 2) throw Error('Audition template token mismatch');
fs.writeFileSync(output, ht.replace(token, () => JSON.stringify(items).replaceAll('<', '\\u003c')), { flag: 'wx' });
console.log(JSON.stringify({ items: items.length, inputAudioBytes: size, output }));
