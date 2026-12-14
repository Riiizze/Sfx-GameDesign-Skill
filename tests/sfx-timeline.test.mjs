import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readTimeline, compile, CastTimeline } from '../scripts/sfx-timeline.mjs';

const source={sourceId:'s',castId:'c'};
const game={...source,authority:'confirmed',targetId:'p',hitIndex:0,outcome:'hit'};
const live=()=>new CastTimeline(readTimeline(),source);
const sim=()=>new CastTimeline(readTimeline(),{...source,mode:'simulate'});
const actions=log=>log.map(e=>e.op+':'+e.id);

test('contact guide and fake marker do not schedule gameplay results',()=>{
  const c=live();
  assert.deepEqual(c.marker('Contact'),[]);
  assert.deepEqual(actions(sim().advance(1500)),['play:draw','start:charge','stop:charge','play:whoosh','play:air_tail']);
});
test('cancel interrupts sustain and ignores stale events',()=>{
  const c=sim();
  assert.deepEqual(actions(c.advance(200)),['play:draw','start:charge']);
  assert.deepEqual(actions(c.cancel()),['stop:charge']);
  assert.deepEqual([...c.advance(700),...c.result(game),...c.close()],[]);
});
test('predicted gesture + replicated echo, predicted impact + definitive block',()=>{
  const c=live();
  assert.deepEqual(actions([...c.marker('Cast'),...c.marker('Cast'),...c.result({...game,authority:'predicted'}),
    ...c.result({...game,outcome:'block'}),...c.result({...game,outcome:'block'}),...c.result(game)]),['play:whoosh','play:block']);
  assert.deepEqual(c.marker('Hold'),[]);
});
test('two hits and two targets, including simultaneous hits and out-of-order packets',()=>{
  const c=live(), out=[];
  for (const hitIndex of [1,0,0,1]) for (const targetId of ['a','b','b']) out.push(...c.result({...game,hitIndex,targetId}));
  assert.deepEqual(out.map(e=>[e.hitIndex,e.targetId]),[[1,'a'],[1,'b'],[0,'a'],[0,'b']]);
});
test('unknown target, malformed result, or wrong owner is not a confirmation',()=>{
  const c=live();
  for (const patch of [{sourceId:'other'},{targetId:' '},{castId:'d'},{hitIndex:NaN},{hitIndex:-1},{hitIndex:1.1},{outcome:'other'},{authority:undefined}])
    assert.deepEqual(c.result({...game,...patch}),[]);
  assert.deepEqual(actions(c.result(game)),['play:hit']);
});
test('gesture scales with mid-cast speed + pause, authoritative result does not',()=>{
  const c=sim(), log=[...c.advance(100,.5),...c.advance(200,0),...c.advance(100,2),...c.result(game),...c.advance(200,2)];
  assert.deepEqual(log.map(e=>[e.id,e.clipMs,e.wallMs]),[['draw',80,315],['charge',150,350],['hit',250,400],['charge',300,425],['whoosh',300,425],['air_tail',610,580]]);
});
test('fixed rates and variable tick sizes preserve each crossed marker exactly once',()=>{
  for (const speed of [.5,1,1.5,2]) for (const dt of [1000/30,1000/60,700,1500]) {
    const c=sim(),log=[];
    for(let elapsed=0;elapsed<1300;elapsed+=dt) log.push(...c.advance(dt,speed));
    assert.equal(log.length,5);
    for(const e of log)assert.ok(Math.abs(e.wallMs-e.clipMs/speed)<1e-6);
  }
});
test('confirmed late miss stays a miss and no target hit plays',()=>{
  const c=sim(); c.advance(1500);
  const log=c.result({...game,outcome:'miss',targetId:'none'});
  assert.deepEqual(actions(log),['play:miss']); assert.equal(log[0].emitter,'source');
  assert.deepEqual(c.result({...game,targetId:'none'}),[]);
});
test('dropped packet ≠ miss and per-listener scopes are independent',()=>{
  const owner=live(), spectator=live();
  assert.deepEqual(owner.close(),[]);
  assert.deepEqual(spectator.result({...game,authority:'predicted'}),[]);
  assert.deepEqual(actions(spectator.result(game)),['play:hit']);
  assert.deepEqual(owner.result(game),[]);
});
test('invalid clocks, dual scheduling paths and malformed routing fail closed',()=>{
  assert.throws(()=>live().advance(12));
  assert.throws(()=>sim().marker('Hold'));
  for(const v of [-1,Infinity,NaN])assert.throws(()=>sim().advance(100,v));
  for(const [id,patch] of [['charge',{stopAt:'Draw'}],['draw',{timing:'verified'}],['hit',{atMs:90}],['crit',{outcome:'hit'}],['hit',{trigger:'animation_marker'}]]) {
    const s=readTimeline(); Object.assign(s.cues.find(c=>c.id===id),patch);
    assert.throws(()=>compile(s));
  }
});
