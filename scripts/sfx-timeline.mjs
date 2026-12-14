#!/usr/bin/env node
// Deterministic reference router. No audio sink, network, or engine clock.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const outcomes = new Set(['hit','crit','block','miss','ko']);
const text = x => typeof x === 'string' && x.trim().length > 0;
const time = n => Number.isFinite(n) && n >= 0;
const check = (p,m) => { if (!p) throw new TypeError(m); };
export function readTimeline(file = new URL('../assets/timeline.example.json',import.meta.url)) {
  return JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
}

// This is a strict routing profile of the v1 manifest, not a replacement for its WAV checker.
export function compile(sheet) {
  check(sheet?.schemaVersion===1 && sheet.timelineVersion===1 && Array.isArray(sheet.cues),'expected v1 timeline');
  const ids=new Set(), markers=new Map(), results=new Map();
  for (const raw of sheet.cues) {
    const cue=Object.freeze({...raw});
    check(text(cue.id) && /^[a-z][a-z0-9_]*$/.test(cue.id) && !ids.has(cue.id),'invalid or duplicate id');
    ids.add(cue.id);
    if (cue.beat==='contact') {
      check(cue.phase==='outcome' && cue.trigger==='confirmed_result' && cue.timing==='event'
        && cue.dedupe==='castId+hitIndex' && outcomes.has(cue.outcome) && !results.has(cue.outcome)
        && !('atMs' in cue) && !('marker' in cue) && !('stopAt' in cue),'outcome must be unique, confirmed and unscheduled');
      results.set(cue.outcome,cue);
    } else {
      check(['wind-up','release','sustain','decay'].includes(cue.beat)
        && cue.phase===(cue.beat==='decay'?'residue':'gesture') && cue.trigger==='animation_marker'
        && text(cue.marker) && !markers.has(cue.marker) && time(cue.atMs) && !('outcome' in cue)
        && (cue.timing==='proposed'||(cue.timing==='verified' && text(cue.evidence))),'invalid gesture/residue marker');
      check(cue.beat==='sustain' ? text(cue.stopAt) : !('stopAt' in cue),'only a sustain needs stopAt');
      markers.set(cue.marker,cue);
    }
  }
  for (const m of markers.values()) if (m.stopAt) {
    check(markers.get(m.stopAt)?.atMs > m.atMs,'loop stop must resolve to a later marker');
  }
  check(results.size || markers.size,'empty timeline');
  return {markers:[...markers.values()].sort((a,b)=>a.atMs-b.atMs),results};
}

// Exactly one instance per (listener, source, canonical cast). Keep it through late acknowledgements.
export class CastTimeline {
  #sheet; #castId; #sourceId; #cursor=0; #clock=0; #index=0; #mode;
  #closed=false; #passed=new Set(); #active=new Map(); #played=new Set();
  constructor(sheet,{sourceId,castId,mode='markers'}) {
    check(text(sourceId)&&text(castId),'sourceId and castId must be stable strings');
    check(mode==='markers'||mode==='simulate','choose markers or simulate');
    this.#sourceId=sourceId; this.#castId=castId; this.#mode=mode;
    this.#sheet=compile(sheet);
  }
  #emit(op,cue,extra={}) {
    return {op,id:cue.id,emitter:cue.emitter,priority:cue.priority,sourceId:this.#sourceId,castId:this.#castId,
      ...(this.#mode==='simulate'?{wallMs:this.#clock,clipMs:this.#cursor}:{}),...extra};
  }
  #cross(cue) {
    if (!cue || this.#passed.has(cue.marker)) return [];
    this.#passed.add(cue.marker);
    const out=[];
    for (const [name,loop] of this.#active) if (loop.stopAt===cue.marker) {
      out.push(this.#emit('stop',loop)); this.#active.delete(name);
    }
    // A delayed Hold after Release cannot resurrect a loop.
    if (cue.stopAt && this.#passed.has(cue.stopAt)) return out;
    if (cue.stopAt) this.#active.set(cue.marker,cue);
    out.push(this.#emit(cue.stopAt?'start':'play',cue));
    return out;
  }
  marker(name) {
    check(this.#mode==='markers','do not mix live markers and a simulated clock');
    return this.#closed ? [] : this.#cross(this.#sheet.markers.find(m=>m.marker===name));
  }
  // Simulate variable-rate animation. Split dt at each playback-rate change. Return
  // exact crossing times even when the sampling interval spans multiple markers.
  advance(dtMs,speed=1) {
    check(this.#mode==='simulate','use the actual marker in live mode');
    check(time(dtMs)&&time(speed),'non-negative finite dt and speed required');
    const target=this.#cursor+dtMs*speed, until=this.#clock+dtMs, out=[];
    check(time(target)&&time(until),'clock overflow');
    if (this.#closed) return out;
    if (speed>0) {
      const m=this.#sheet.markers;
      while (this.#index<m.length && m[this.#index].atMs<=target) {
        const cue=m[this.#index++];
        this.#clock+=(cue.atMs-this.#cursor)/speed;
        this.#cursor=cue.atMs;
        out.push(...this.#cross(cue));
      }
    }
    this.#clock=until; this.#cursor=target;
    return out;
  }
  result(e) {
    if (this.#closed || e?.authority!=='confirmed' || e.castId!==this.#castId || e.sourceId!==this.#sourceId) return [];
    const cue=this.#sheet.results.get(e.outcome);
    if (!cue || !text(e.targetId) || !Number.isSafeInteger(e.hitIndex) || e.hitIndex<0) return [];
    // Source and cast are already scoped by this instance. One terminal outcome per target/hit.
    const key=JSON.stringify([e.hitIndex,e.targetId]);
    if (this.#played.has(key)) return [];
    this.#played.add(key);
    return [this.#emit('play',cue,{hitIndex:e.hitIndex,targetId:e.targetId})];
  }
  close() {
    const out=Array.from(this.#active.values(),loop=>this.#emit('stop',loop));
    this.#closed=true; this.#active.clear(); this.#passed.clear(); this.#played.clear();
    return out;
  }
  cancel() { return this.close(); }
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const sheet=readTimeline(process.argv[2]), id={sourceId:'a',castId:'42'};
  const cast=new CastTimeline(sheet,{...id,mode:'simulate'});
  const confirm={...id,hitIndex:0,targetId:'b',outcome:'hit',authority:'confirmed'};
  const log=[...cast.advance(300),...cast.result({...confirm,authority:'predicted'}),
    ...cast.advance(100,2),...cast.result(confirm),...cast.result(confirm),...cast.advance(300),...cast.close()];
  console.log(JSON.stringify(log,null,2));
}
