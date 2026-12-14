import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const checker = fileURLToPath(new URL('../scripts/check-cue-pack.mjs', import.meta.url));
function pcm({channels=1, anti=false, silenceMs=0, clips=false, duration=60}={}){
  const n=48*duration, data=n*channels*2, b=Buffer.alloc(data+44);
  b.write('RIFF');b.writeUInt32LE(data+36,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(48000,24);
  b.writeUInt32LE(96000*channels,28);b.writeUInt16LE(2*channels,32);b.writeUInt16LE(16,34);
  b.write('data',36);b.writeUInt32LE(data,40);
  for(let f=0;f<n;f++)for(let c=0;c<channels;c++){
    const value=clips?32767:f<48*silenceMs?0:Math.round(12000*Math.sin(2*Math.PI*f/48));
    b.writeInt16LE((anti&&c===1?-1:1)*value,44+2*(f*channels+c));
  }
  return b;
}
const cue = {id:'blade_hit', phase:'outcome',trigger:'confirmed_result',outcome:'hit',timing:'event',emitter:'target',priority:'core',dedupe:'castId+hitIndex'};
function fixture(t, wav, values={}, variant={file:'one.wav',rights:'Synthetic QA'}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sfx-qa-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const fn=path.join(dir,'cues.json');
  if(wav)fs.writeFileSync(path.join(dir,'one.wav'),wav);
  const pack={schemaVersion:1,cues:[{...cue,variants:[variant],...values}]};
  fs.writeFileSync(fn,JSON.stringify(pack));
  const result=spawnSync(process.execPath,[checker,fn,'--rendered'],{encoding:'utf8'});
  return {code:result.status,output:JSON.parse(result.stdout)};
}
test('checks real file duration/onset and reports the metrics scope', t=>{
  const {code,output}=fixture(t,pcm({silenceMs:20}),{onsetWindowMs:[17,23]});
  assert.equal(code,0);assert.equal(output.wavFiles[0].onsetMs,20);assert.equal(output.wavFiles[0].durationMs,60);
  assert.match(output.metricsScope,/not true peak/);
});
test('reports a measurable timing window miss', t=>{
  const {code,output}=fixture(t,pcm({silenceMs:20}),{onsetWindowMs:[1,8]});
  assert.equal(code,1);assert.match(output.errors.join(),/outside/);
});
test('stereo opposite-phase cue flags near-total mono loss', t=>{
  const {code,output}=fixture(t,pcm({channels:2,anti:true}));
  assert.equal(code,0);assert.equal(output.wavFiles[0].monoFoldDb,null);assert.match(output.warnings.join(),/folded to mono/);
});
test('detects clip even when steady-state DC does not reflect audible loudness', t=>{
  const {code,output}=fixture(t,pcm({clips:true}));
  assert.equal(code,1);assert.ok(output.wavFiles[0].clipped>0);
});
test('rejects absolute paths before reading unrelated files', t=>{
  const {code,output}=fixture(t,null,{}, {file:path.resolve(os.tmpdir(),'not-in-pack.wav'),rights:'Test'});
  assert.equal(code,1);assert.match(output.errors.join(),/absolute audio paths/);
});
test('rejects treating an animation event as confirmed damage', t=>{
  const {code,output}=fixture(t,pcm(),{trigger:'animation_marker',marker:'Impact'});
  assert.equal(code,1);assert.match(output.errors.join(),/gameplay confirmation/);
});
test('accepts non-combat interaction feedback without forcing combat semantics', t=>{
  const {code}=fixture(t,pcm(),{phase:'feedback',trigger:'game_event',outcome:undefined,emitter:'ui',dedupe:undefined});
  assert.equal(code,0);
});
