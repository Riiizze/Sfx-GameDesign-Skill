import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GROUPS,trials,levelSpec,gainPlan,matrix,fold,reviewLog,regions,associate,planned} from '../scripts/v3-review-core.mjs';

test('paired balanced trials repeat per seed, masked bed paired and randomized',()=>{
 for(const scene of Object.keys(GROUPS)){
  const r=trials({scene,revised:true,seed:14});
  assert.deepEqual(r,trials({scene,revised:true,seed:14}));
  assert.notDeepEqual(r,trials({scene,revised:true,seed:15}));
  assert.equal(r.length,20);
  for(const edition of ['baseline','revision']){
   const x=r.filter(a=>a.edition===edition);
   assert.deepEqual(GROUPS[scene].map(k=>x.filter(t=>t.actual===k).length).sort(),[2,2,3,3]);
  }
  for(let i=0;i<10;i++){
   const [a,b]=r.filter(z=>z.id===i);assert.equal(a.bedSeed,b.bedSeed);assert.equal(a.actual,b.actual);
  }
 }
 assert.throws(()=>trials({scene:'toString',seed:1}));
});
test('mono fold, active-window RMS match and matched pair headroom',()=>{
 const x=new Float32Array(8000).fill(.18,1200), y=new Float32Array(8000).fill(.05,600);
 const spec=[levelSpec([x],48000),levelSpec([y],48000)];
 const {target,gains}=gainPlan(spec);
 spec.forEach((s,i)=>{assert.ok(Math.abs(gains[i]*s.rms-target)<1e-9);assert.ok(s.peak*gains[i]<=.55);});
 assert.deepEqual([...fold([new Float32Array([1,-1]),new Float32Array([-1,1])],true)[0]],[0,0]);
 assert.throws(()=>levelSpec([new Float32Array(100)],48000));
});
test('matrix keeps ambiguous and confused choices, counts independent editions',()=>{
 const r=matrix([{actual:'hit',answer:'miss'},{actual:'hit',answer:'unsure'},{actual:'miss',answer:'miss'}],['hit','miss']);
 assert.equal(r.correct,1);assert.equal(r.total,3);assert.deepEqual(r.matrix.hit,{hit:0,miss:1,unsure:1});
 assert.throws(()=>matrix([{actual:'miss',answer:'nope'}],['hit','miss']));
});
const a={kind:'result',sourceId:'p1',castId:'cast',targetId:'A',hitIndex:0,atMs:400,authority:'confirmed',outcome:'hit'};
test('cancel, predicted correction + echo, multi-hit × multi-target and speed',()=>{
 const r=reviewLog({reviewLogVersion:1,events:[
  {...a,kind:'marker',marker:'VisContact',atMs:150},{...a,kind:'speed',speed:2,atMs:200},
  {...a,outcome:'hit',authority:'predicted',atMs:380},{...a,outcome:'block'},a,
  {...a,targetId:'B',atMs:402},{...a,hitIndex:1,atMs:450},{...a,kind:'cancel',atMs:500},{...a,hitIndex:2,atMs:600},
  {...a,sourceId:'p2',atMs:600}
 ]});
 assert.deepEqual(r.kept.map(x=>[x.hitIndex,x.targetId,x.outcome,x.atMs]),[[0,'A','block',400],[0,'B','hit',402],[1,'A','hit',450],[0,'A','hit',600]]);
 assert.deepEqual(r.ignored.map(x=>x.reason),['predicted','duplicate','cast-closed']);
 assert.throws(()=>reviewLog({reviewLogVersion:1,events:[a,{...a,atMs:50}]}));
});
test('decoded PCM offset is reported on common capture clock; one-to-many ambiguous',()=>{
 const pcm=new Float32Array(48000).fill(.1,24000,24480).fill(.2,38400,39360);
 const bands=regions(pcm,48000);
 assert.deepEqual(bands,[{startMs:500,endMs:510},{startMs:800,endMs:820}]);
 let m=associate([a],bands,-100);
 assert.equal(m.comparisons[0].verdict,'unique-candidate');
 assert.equal(m.comparisons[0].offsetMs,0);assert.equal(m.unassociated.length,1);
 m=associate([a,{...a,atMs:408}],bands,-100);
 assert.deepEqual(m.comparisons.map(x=>x.verdict),['ambiguous','ambiguous']);
 assert.equal(associate([a],[],0).comparisons[0].verdict,'no-candidate');
 m=associate([a],[...bands,{startMs:520,endMs:530}],-100);
 assert.equal(m.comparisons[0].verdict,'ambiguous');
});
test('planned contact is never treated as evidence of an outcome',()=>{
 const r=planned({schemaVersion:1,contactGuideMs:500,cues:[
 {id:'draw',timing:'proposed',beat:'wind-up',atMs:100},{id:'hit',trigger:'confirmed_result',atMs:500}]});
 assert.deepEqual(r,[{label:'wind-up',atMs:100,kind:'proposed'},{label:'Contact guide',atMs:500,kind:'proposed'}]);
});
