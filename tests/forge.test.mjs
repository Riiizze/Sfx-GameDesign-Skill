#!/usr/bin/env node
// Offline smoke tests; no writes outside a fresh private temporary directory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const program=path.join(root,'scripts','forge-sfx.mjs');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'forge-test-'));
const sha=data=>createHash('sha256').update(data).digest('hex');
const read=(dir,name)=>fs.readFileSync(path.join(dir,name));
const json=(dir,name)=>JSON.parse(read(dir,name).toString('utf8'));
function run(dir,options=[],ok=true) {
  const p=path.join(temp,dir);
  const child=spawnSync(process.execPath,[program,'--out',p,...options],{encoding:'utf8'});
  assert.equal(child.status,ok?0:1,child.stderr||'unexpected exit');
  return p;
}
function audio(data){
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.readUInt32LE(4),data.length-8);
  assert.equal(data.toString('ascii',8,16),'WAVEfmt ');
  assert.equal(data.readUInt16LE(20),1);
  assert.equal(data.readUInt16LE(22),1);
  assert.equal(data.readUInt32LE(24),48000);
  assert.equal(data.readUInt16LE(34),16);
  assert.equal(data.readUInt32LE(40),data.length-44);
  const x=new Float64Array((data.length-44)/2);
  for(let i=0;i<x.length;i++)x[i]=data.readInt16LE(44+2*i)/32768;
  return x;
}
const peak=x=>x.reduce((a,b)=>Math.max(a,Math.abs(b)),0);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const corr=(a,b)=>Math.abs(dot(a,b))/Math.sqrt(dot(a,a)*dot(b,b));
try{
  const a=run('A'),b=run('B'),subset=run('subset',['--cues','miss,hit','--no-preview']);
  const other=run('other',['--cues','hit','--seed','77','--no-preview']);
  const patch=path.join(root,'assets','forge-tune.json');
  const tuned=run('tuned',['--config',patch,'--variants','1','--no-preview']);
  const manifest=json(a,'cues.json');
  assert.deepEqual(manifest,json(b,'cues.json'));
  assert.equal(manifest.cues.length,19);
  assert.equal(manifest.schemaVersion,1);
  const onsetMs={},maxCorrelation={},checksums=new Set();
  let maxSeamSigma=0;
  for(const c of manifest.cues){
    assert.equal(c.variants.length,3);
    if(c.phase==='outcome'){
      assert.equal(c.dedupe,'castId+hitIndex');
      assert.equal(c.trigger,'confirmed_result');
    }
    const signals=[];
    for (const v of c.variants) {
      const data=read(a,v.file);
      assert.equal(sha(data),v.sha256);
      assert.deepEqual(data,read(b,v.file));
      assert(!checksums.has(v.sha256));checksums.add(v.sha256);
      assert(v.rights&&v.layers.length&&v.layers.every(l=>Object.hasOwn(manifest.rights,l.rights)));
      const x=audio(data),p=peak(x);
      assert(p<.87&&p>.01);
      assert(Math.abs(x.reduce((s,v)=>s+v,0)/x.length)<.01);
      if(!c.loop){
        assert.equal(x[0],0);assert.equal(x.at(-1),0);
      }else{
        const sigma=Math.sqrt(x.reduce((s,v,i)=>i===0?0:s+(v-x[i-1])**2,0)/(x.length-1));
        maxSeamSigma=Math.max(maxSeamSigma,Math.abs(x[0]-x.at(-1))/sigma);
        assert(maxSeamSigma<4,'unusual discontinuity across loop boundary');
      }
      const ms=x.findIndex(v=>Math.abs(v)>=p*.1)/48;
      onsetMs[c.id]=Math.max(onsetMs[c.id]||0,ms);
      assert(ms<1000/60,'default onset beyond one frame: '+c.id);
      if(c.id==='miss'){
        assert(v.layers.every(l=>l.source==='band noise'));
        assert(peak(x.slice(0,192))<.1*p,'hard contact on miss');
      }
      if(c.id==='crit')assert(peak(x.slice(35*48,69*48))>.65*p,'missing second crack');
      for(const y of signals){
        const r=corr(x,y);
        maxCorrelation[c.id]=Math.max(maxCorrelation[c.id]||0,r);
        assert(r<.90,'variation too similar: '+c.id);
      }
      signals.push(x);
    }
  }
  assert.equal(checksums.size,57);
  assert.deepEqual(read(a,'wav/hit_02.wav'),read(subset,'wav/hit_02.wav'));
  assert.notDeepEqual(read(a,'wav/hit_02.wav'),read(other,'wav/hit_02.wav'));
  assert.notDeepEqual(read(a,'wav/hit_01.wav'),read(tuned,'wav/hit_01.wav'));
  assert.deepEqual(read(a,'wav/miss_01.wav'),read(tuned,'wav/miss_01.wav'));
  assert(!fs.existsSync(path.join(subset,'preview')));
  for(const name of fs.readdirSync(path.join(a,'preview'))){
    const d=read(a,'preview/'+name);
    assert.deepEqual(d,read(b,'preview/'+name));
    if(name.endsWith('.wav'))assert(peak(audio(d))<.75);
  }
  const blind=json(a,'preview/blind-10.key.json');
  assert.equal(blind.sheet.length,10);assert.equal(blind.status,'NOT_RUN');
  const scores=blind.sheet.map(r=>r.weightedEnergyDb);
  assert(Math.max(...scores)-Math.min(...scores)<.01);
  for(const id of blind.choices)assert(blind.sheet.filter(r=>r.id===id).length>=2);
  run('A',[],false);assert.deepEqual(read(a,'cues.json'),read(b,'cues.json'));
  for(const params of [['--variants','13'],['--variants','0'],['--seed','-1'],['--cues','hit,hit'],['--cues','../xyz'],['--bogus']]){
    const failed=run('bad',params,false);assert(!fs.existsSync(failed));
  }
  console.log(JSON.stringify({passed:true,cues:19,masterFiles:57,previewFiles:4,
    bitExactSameRuntime:true,distinctVariantMaxAbsCorrelation:Math.max(...Object.values(maxCorrelation)),
    maxOnsetAtRelativeMinus20dBMs:Math.max(...Object.values(onsetMs)),
    maxLoopBoundaryJumpSigma:maxSeamSigma,humanBlind:'NOT_RUN'}));
} finally {fs.rmSync(temp,{recursive:true,force:true});}

