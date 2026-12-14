import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runDemo,route} from '../scripts/render-production-v30.mjs';
const read = async p=>JSON.parse(await readFile(p,'utf8'));
test('three full scene fixtures render audible nonclipping PCM and reproducible bytes',async()=>{
  const temp=await mkdtemp(join(tmpdir(),'sfx-v30-suites-'));
  try {
    const a=join(temp,'a'),b=join(temp,'b');
    await runDemo(a);await runDemo(b);
    for(const [scene,count,dropped] of [['action',8,3],['puzzle',5,4],['exploration',7,1]]){
      const x=await read(join(a,scene+'.json')), y=await read(join(b,scene+'.json'));
      const audio=await readFile(join(a,scene+'.wav'));
      assert.equal(audio.length,44+x.durationMs*96);
      assert.equal(audio.toString('ascii',8,12),'WAVE');
      assert.equal(x.wavSha256,y.wavSha256);
      assert.equal(x.accepted.length,count);
      assert.equal(x.suppressed.length,dropped);
      assert.ok(x.samplePeakDbfs<=-1&&x.samplePeakDbfs>-35);
    }
    const log=await read(join(a,'action.review-log.json'));
    assert.equal(log.reviewLogVersion,1);
    assert.equal(log.events.filter(e=>e.kind==='result'&&e.authority==='predicted').length,1);
    await assert.rejects(()=>runDemo(a),{code:'EEXIST'});
  }finally{await rm(temp,{recursive:true,force:true});}
});
test('unconfirmed and VFX-only cues do not sound; contacts are distinct',async()=>{
  const {cues}=await read(new URL('../assets/golden/cues.json',import.meta.url));
  const {scenes}=await read(new URL('../assets/production-v30/scenes.json',import.meta.url));
  const lookup=new Map(cues.map(x=>[x.id,x]));
  const out=route(scenes[0],lookup);
  assert.deepEqual(out.accepted.filter(x=>x.key==='a3'&&x.target).map(x=>[x.index,x.target]),[[0,'b'],[1,'c']]);
  assert.deepEqual(out.suppressed.map(x=>x.reason),['not-confirmed','duplicate-or-invalid','visual-only']);
  const wrong=structuredClone(scenes[0]);
  wrong.events[1].marker='Fake';
  assert.throws(()=>route(wrong,lookup),/Wrong animation marker/);
});
