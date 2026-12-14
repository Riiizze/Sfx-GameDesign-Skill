import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {migrate,search,validate} from '../scripts/release-catalog.mjs';
import {encodePCM,digest} from '../scripts/release-wav.mjs';

const root=process.env.GAME_SFX_ROOT||path.join(import.meta.dirname,'..');
const src='assets/golden/cues.json';
const canonical=JSON.parse(fs.readFileSync(new URL('../examples/release-catalog/catalog.json',import.meta.url),'utf8'));
test('golden release and catalog queries',()=>{
  const old=fs.readFileSync(path.join(root,src));
  const migrated=migrate(root,src,{
    goldenRecipe:'scripts/forge-sfx.mjs',previewList:['assets/golden/preview/showcase.wav']
  });
  assert.deepEqual(migrated,canonical);
  assert.deepEqual(fs.readFileSync(path.join(root,src)),old);
  const report=validate(root,canonical);
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.counts,{masters:57,previews:1,cues:19});
  const rows=search(canonical,{device:'small-speaker',function:'feedback',style:'cozy',distance:'ui'});
  assert.equal(rows.length,4);
  assert.ok(rows.every(r=>r.qa.status==='not-tested'&&r.previews.length===1&&r.assets.length===3));
});
test('migration without explicit review remains pending, never self-approves imported rights',()=>{
  const doc=migrate(root,src);
  assert.equal(doc.migrationNotes.length,57);
  const report=validate(root,doc);
  assert.equal(report.gate,'blocked');
  assert.equal(report.errors.filter(e=>e.includes('source approval incomplete')).length,57);
});
// A representative minimal release with an exact integer-period, 500 Hz loop.
function fixture(ctx){
  const pathName=fs.mkdtempSync(path.join(process.env.GAME_SFX_TEST_TMP||os.tmpdir(),'sfx-release-'));
  ctx.after(()=>fs.rmSync(pathName,{recursive:true,force:true}));
  const x=Float64Array.from({length:1920},(_,i)=>.2*Math.sin(2*Math.PI*i/96));
  const b=encodePCM([x]);
  fs.writeFileSync(path.join(pathName,'a.wav'),b);
  fs.writeFileSync(path.join(pathName,'recipe.txt'),'unit-test integer-period sine');
  const id='bed', master={path:'a.wav',role:'master',sha256:digest(b),source:{
      status:'original',note:'test fixture only',recipe:'recipe.txt',method:'sine generation'}};
  return {pathName,b,doc:{schemaVersion:2,title:'Fixture',version:'3.0.0',
    history:[{version:'3.0.0',summary:'first fixture'}],previews:[],
    cues:[{id,priority:'core',material:'air',style:'neutral',distance:'world',devices:['mono'],
      qa:{status:'not-tested',evidence:'synthetic fixture'},loop:true,emitter:'source',phase:'residue',
      route:{trigger:'game_event',event:'ZoneEntered'},masters:[master]}]}};
}
test('negative release cases: missing file, clipping, format, seam, preview master copy, absent source and overlapping route',ctx=>{
  const {pathName,b,doc}=fixture(ctx), a=path.join(pathName,'a.wav');
  const check=re=>assert.match(validate(pathName,doc).errors.join(' '),re);
  assert.equal(validate(pathName,doc).gate,'pass');
  const cue=doc.cues[0], item=cue.masters[0];
  delete item.source.recipe;
  check(/recipe path/);
  item.source.recipe='recipe.txt';
  item.source.status='licensed';
  check(/redistribution review/);
  item.source.status='original';
  item.path='missing.wav';
  check(/ENOENT/);
  item.path='../a.wav';
  check(/relative path/);
  item.path='a.wav';
  cue.route.event='ZoneEntered';
  doc.cues.push({...cue,id:'another',route:{...cue.route,event:'zoneentered'}});
  check(/overlapping routing/);
  doc.cues.pop();
  fs.writeFileSync(path.join(pathName,'copy.wav'),b);
  doc.previews.push({role:'preview',path:'copy.wav',sha256:item.sha256,cues:['bed'],sourceNote:'copy example'});
  check(/cannot reuse master bytes/);
  doc.previews=[];
  const clipped=Buffer.from(b);clipped.writeInt16LE(32767,44);
  fs.writeFileSync(a,clipped);
  check(/mismatched checksum/);
  item.sha256=digest(clipped);check(/sample clipping/);
  const broken=Buffer.from(b);broken.writeInt16LE(9000,broken.length-2);
  // Tail is smoothly pushed from 0 to >0, leaving a step at the wrap.
  for(let i=1600;i<1920;i++)broken.writeInt16LE(b.readInt16LE(44+i*2)+Math.floor((i-1600)*30),44+i*2);
  fs.writeFileSync(a,broken);item.sha256=digest(broken);check(/loop seam/);
  const corrupt=Buffer.from(b);corrupt.write('NOTW',8);
  fs.writeFileSync(a,corrupt);item.sha256=digest(corrupt);check(/invalid RIFF/);
  const silent=encodePCM([new Float64Array(1000)]);
  fs.writeFileSync(a,silent);item.sha256=digest(silent);check(/silent/);
});
