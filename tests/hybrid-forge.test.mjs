import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const script=path.join(root,'scripts','hybrid-forge.mjs');
const fixture=path.join(root,'assets','hybrid-foley');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hybrid-forge-'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const recipe=path.join(fixture,'recipe.json');
const one='wav/trail_step_01.wav';
function cmd(name,args=[],source=recipe){
  const out=path.join(temp,name);
  const result=spawnSync(process.execPath,[script,source,'--out',out,...args],{encoding:'utf8'});
  return {out,result};
}
function ok(name,args=[],source=recipe){
  const {out,result}=cmd(name,args,source);
  assert.equal(result.status,0,result.stderr);return out;
}
function fail(name,exp,args=[],source=recipe,preexisting=false){
  const {out,result}=cmd(name,args,source);
  assert.equal(result.status,1);assert.match(result.stderr,exp);
  assert.equal(fs.existsSync(out),preexisting);
}
function read(dir,rel){return fs.readFileSync(path.join(dir,rel));}
function int16(data) {
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.readUInt32LE(4),data.length-8);
  assert.equal(data.toString('ascii',36,40),'data');
  assert.equal(data.readUInt16LE(20),1);assert.equal(data.readUInt16LE(22),1);
  assert.equal(data.readUInt32LE(24),48000);assert.equal(data.readUInt16LE(34),16);
  assert.equal(data.readUInt32LE(40),data.length-44);
  let y=new Int32Array((data.length-44)/2);
  for(let i=0;i<y.length;i++)y[i]=data.readInt16LE(44+2*i);
  return y;
}
function fake(name,fn,mutateRaw){
  const folder=path.join(temp,name);fs.mkdirSync(folder);
  fs.cpSync(path.join(fixture,'sources'),path.join(folder,'sources'),{recursive:true});
  const j=json(recipe);
  if(mutateRaw){
    const f=path.join(folder,'sources','gravel.wav'),buf=fs.readFileSync(f);
    mutateRaw(buf);
    fs.writeFileSync(f,buf);
    j.sources.gravel.sha256=hash(buf);
  }
  fn?.(j,folder);
  const p=path.join(folder,'recipe.json');fs.writeFileSync(p,JSON.stringify(j));return p;
}
test('Hybrid: deterministic pack, audible stems, bit-exact unity sum, stable replacement',()=>{
  const a=ok('A'),a2=ok('A2'),ts=ok('Alt',['--replace','trail_step.surface=board']),seed=ok('Diff',['--seed','2302']);
  const pa=json(path.join(a,'provenance.json')),pb=json(path.join(ts,'provenance.json'));
  assert.deepEqual(read(a,'provenance.json'),read(a2,'provenance.json'));
  assert.deepEqual(read(a,'cues.json'),read(a2,'cues.json'));
  assert.equal(pa.sampleRate,48000);assert.equal(pa.sources.gravel.format.sampleRate,44100);
  assert.equal(pa.sources.gravel.format.bits,24);
  assert.equal(pa.sources.gravel.format.channels,2);
  assert.equal(pa.sources.cloth.format.sampleRate,32000);
  assert.equal(pa.takes.length,6);
  assert.equal(new Set(pa.takes.map(t=>t.sha256)).size,6);
  assert.deepEqual(fs.readdirSync(a).sort(),['cues.json','provenance.json','stems','wav']);
  const c=json(path.join(a,'cues.json'));
  assert.equal(c.schemaVersion,1);assert.equal(c.cues[0].timing,'proposed');
  for(const t of pa.takes){
    const buf=read(a,t.file),master=int16(buf),sums=new Int32Array(master.length);
    assert.equal(hash(buf),t.sha256);
    assert.deepEqual(buf,read(a2,t.file));
    assert.equal(master.length,t.durationFrames);
    for(const s of Object.values(t.stems)){
      assert(s.rights.length>0);
      const d=read(a,s.file),x=int16(d);assert.equal(hash(d),s.sha256);
      assert.deepEqual(d,read(a2,s.file));
      assert.equal(x.length,master.length);assert(s.peakDbfs<=-1);
      let nonzero=false;
      for(let i=0;i<x.length;i++){sums[i]+=x[i];nonzero ||= x[i]!==0;}
      assert(nonzero);
    }
    assert.deepEqual(master,sums);
    assert(t.peakDbfs<=-1);
  }
  const variant2=one.replace('_01','_02');
  assert.notDeepEqual(read(a,one),read(a,variant2));
  assert.notDeepEqual(read(a,one),read(seed,one));
  assert.notDeepEqual(read(a,one),read(ts,one));
  assert.deepEqual(read(a,'wav/gear_latch_01.wav'),read(ts,'wav/gear_latch_01.wav'));
  for(const v of ['01','02','03']){
    for(const role of ['weight','tail']){
      const p='stems/trail_step_'+v+'/'+role+'.wav';
      assert.deepEqual(read(a,p),read(ts,p));
    }
  }
  assert(!Object.hasOwn(pb.sources,'gravel'));
  assert.equal(pb.takes[0].layers[0].input,'board');
  assert.equal(pb.takes[0].layers[0].requestedInput,'gravel');
  assert.equal(pb.takes[0].layers[0].pin,'0c8b3ee0a04f86c0bc6f02e224ae95c01dae6519f4d40474be1fc171049b8668');
  fail('A',/new directory/,[],recipe,true);
  assert.deepEqual(read(a,one),read(a2,one));
});
test('Hybrid rejects unsafe mapping, corrupt or unsuitable input, and clipped mix',()=>{
  fail('no-layer',/not a sample layer/,['--replace','trail_step.sole=board']);
  fail('no-source',/different declared source/,['--replace','trail_step.surface=none']);
  fail('no-change',/different declared source/,['--replace','trail_step.surface=gravel']);
  fail('unlicensed',/permissions required/,[],fake('nc',j=>j.sources.gravel.permissions.distributeRendered=false));
  fail('pin-mismatch',/SHA-256 mismatch/,[],fake('unpin',j=>j.sources.gravel.sha256='0'.repeat(64)));
  fail('upstream',/relative WAV/,[],fake('rel',j=>j.sources.gravel.file='../outside.wav'));

  fail('fake-wav',/invalid RIFF/,[],fake('badwav',null,buf=>buf.write('NOTWAVE')));
  fail('raw-clips',/raw source already reaches/,[],fake('full',null,buf=>buf.writeIntLE(8388607,44,3)));
  fail('raw-silent',/silent/,[],fake('silent',null,buf=>buf.fill(0,44)));
  fail('raw-antiphase',/loses >12 dB/,[],fake('antiphase',null,buf=>{
    for(let i=44;i<buf.length;i+=6)buf.writeIntLE(-buf.readIntLE(i,3),i+3,3);
  }));
  fail('short-sample',/crop exceeds source/,[],fake('short',j=>j.cues[0].layers[0].sample.fromMs=320));
  fail('truncated-tail',/cut by output boundary/,[],fake('tail',j=>j.cues[0].durationMs=180));
  fail('too-hot',/sample peak would exceed -1 dBFS/,[],fake('hot',j=>{
    j.cues[0].mixGainDb=0; for(const l of j.cues[0].layers)l.gainDb=12;
  }));
  fail('invalid-seed',/invalid uint32/,['--seed','-1']);
  fail('invalid-marker',/marker belongs/,[],fake('marker',j=>delete j.cues[0].event.marker));
  const noRaw=ok('raw-stays-private',[],fake('rawpermission',j=>j.sources.gravel.permissions.redistributeRaw=false));
  assert(!fs.existsSync(path.join(noRaw,'sources')));
});
test('Hybrid rejects symlink escape, where symlinks are available',t=>{
  let p;
  try{
    p=fake('link',(j,folder)=>{
      fs.symlinkSync(path.join(fixture,'sources','gravel.wav'),path.join(folder,'outside.wav'),'file');
      j.sources.gravel.file='outside.wav';
    });
  }catch(e){
    if(['EPERM','EACCES','ENOSYS','ENOTSUP'].includes(e.code)){t.skip('this account cannot create file symlinks');return;}
    throw e;
  }
  fail('outside-link',/escapes recipe folder/,[],p);
});
test.after(()=>fs.rmSync(temp,{recursive:true,force:true}));

