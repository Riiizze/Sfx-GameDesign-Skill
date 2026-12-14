import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {runMix} from '../scripts/mix-readability.mjs';

const file=process.env.GAME_SFX_GOLDEN||path.join(import.meta.dirname,'../assets/golden/cues.json');
test('eight scenarios match stored hashes and satisfy foreground margin/headroom',()=>{
  const report=runMix({file}), stored=JSON.parse(fs.readFileSync(new URL('../examples/mix-readability/all-scenes.json',import.meta.url),'utf8'));
  assert.equal(report.scenes.length,8);
  const {scenes}=report;
  for(const [i,row] of scenes.entries()){
    assert.deepEqual(row.hashes,stored.scenes[i].hashes,'check renderer version and source pack for '+row.preset+'/'+row.key);
    for(const take of [row.A,row.B]){
      assert.equal(take.clips,0);
      assert.ok(take.mixPeakDbfs<=-1);
    }
    assert.equal(row.A.requestedDecoration,row.B.requestedDecoration);
    assert.ok(row.B.acceptedDecoration<row.A.acceptedDecoration);
    for(const cmp of row.comparisons)assert.ok(cmp.delta>=1 && cmp.deltaNarrow>=1);
    for(const lab of row.B.labels)assert.ok(lab.textFallback && lab.monoMarginDb>=0);
    if(row.preset==='small') assert.ok(row.B.labels.every(lab=>lab.narrowBandMarginDb>=3));
  }
  assert.ok(scenes.some(x=>x.A.labels.some(y=>y.narrowBandMarginDb<0)));
  assert.equal(report.notMeasured.includes('listener recognition'),true);
});
test('profile/scene gates reject unsupported settings',()=>{
  assert.throws(()=>runMix({file,which:'phone-real'}),/unknown profile/);
  assert.throws(()=>runMix({file,only:'studio-play'}),/unknown profile/);
});
