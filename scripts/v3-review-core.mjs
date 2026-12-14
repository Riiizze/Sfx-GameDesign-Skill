// Pure functions shared with self-contained Listening Benchmark and Review Studio.
export const GROUPS={duel:['hit','crit','block','miss'],puzzle:['ui_focus','ui_confirm','ui_error','ui_reward'],
  exploration:['step_grass','step_gravel','step_wood','landing']};
export function dice(seed){
  let s=seed>>>0;
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}
export function shuffle(xs,rand){
  const out=[...xs];
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
export function trials({scene,revised=false,seed}) {
  if(!Object.hasOwn(GROUPS,scene)||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Scene/seed tidak sah.');
  const random=dice(seed), cues=shuffle(GROUPS[scene],random);
  let all=[];
  // Ten per edition, exact same actual cues and context bed seeds for baseline/revision.
  for(let i=0;i<10;i++){
    const trial={id:i,actual:cues[i%4],variantRoll:random(),bedSeed:Math.floor(random()*0x100000000)};
    all.push({...trial,edition:'baseline'});
    if(revised) all.push({...trial,edition:'revision'});
  }
  return shuffle(all,random);
}
export function fold(channels,mono) {
  if(!mono||channels.length===1)return channels;
  const out=new Float32Array(channels[0].length);
  for(const xs of channels) for(let i=0;i<out.length;i++)out[i]+=xs[i]/channels.length;
  return [out];
}
export function levelSpec(channels,rate) {
  const n=channels[0].length, hop=Math.max(1,Math.round(rate*.002));
  let start=-1;
  for(let i=0;i<n;i+=hop){
    let sum=0, end=Math.min(n,i+hop);
    for(const xs of channels)for(let j=i;j<end;j++)sum+=xs[j]**2;
    if(sum/((end-i)*channels.length)>=.0001){start=i;break;}
  }
  if(start<0)throw Error('Cue tidak punya onset di atas −40 dBFS.');
  let peak=0,sq=0;
  const end=start+Math.round(rate*.12);
  for(const a of channels)for(let i=0;i<a.length;i++){
    if(!Number.isFinite(a[i]))throw Error('Sampel rusak.');
    peak=Math.max(peak,Math.abs(a[i]));if(i>=start&&i<end)sq+=a[i]**2;
  }
  return {rms:Math.sqrt(sq/((end-start)*channels.length)),peak};
}
export function gainPlan(specs) {
  const target=Math.min(.083,...specs.map(s=>s.rms*2),...specs.map(s=>.55*s.rms/s.peak));
  if(!Number.isFinite(target)||target<=0)throw Error('Tidak bisa menyetarakan level.');
  return {target,gains:specs.map(s=>target/s.rms)};
}
export function matrix(entries,labels) {
  const lines=Object.fromEntries(labels.map(k=>[k,Object.fromEntries([...labels,'unsure'].map(v=>[v,0]))]));
  let correct=0;
  for(const {actual,answer} of entries) {if(!Object.hasOwn(lines,actual)||!Object.hasOwn(lines[actual],answer))throw Error('Pilihan ilegal.');
    lines[actual][answer]++;correct+=actual===answer?1:0;}
  return {correct,total:entries.length,matrix:lines};
}
export function reviewLog(doc) {
  if(doc?.reviewLogVersion!==1||!Array.isArray(doc.events)||doc.events.length>10000)throw Error('Butuh reviewLogVersion 1 dan events (maks. 10.000).');
  let last=-1;const seen=new Set(),closed=new Set(),kept=[],ignored=[],runtimeMarkers=[],rates=[];
  for(const e of doc.events) {
    if(!e || typeof e.sourceId!=='string'||!e.sourceId.trim()||typeof e.castId!=='string'||!e.castId.trim()||
      !Number.isFinite(e.atMs)||e.atMs<0||e.atMs<last)throw Error('Waktu event harus terurut dan action ID valid.');
    last=e.atMs;
    const cast=JSON.stringify([e.sourceId,e.castId]);
    if(e.kind==='cancel'||e.kind==='close'){closed.add(cast);continue;}
    if(e.kind==='speed'){if(!Number.isFinite(e.speed)||e.speed<0)throw Error('Speed tidak sah.');rates.push({atMs:e.atMs,sourceId:e.sourceId,castId:e.castId,speed:e.speed});continue;}
    if(e.kind==='marker'){if(typeof e.marker!=='string'||!e.marker.trim())throw Error('Marker kosong.');if(!closed.has(cast))runtimeMarkers.push({atMs:e.atMs,sourceId:e.sourceId,castId:e.castId,marker:e.marker});continue;}
    if(e.kind!=='result'||!['predicted','confirmed'].includes(e.authority)||!Number.isSafeInteger(e.hitIndex)||e.hitIndex<0
      ||typeof e.targetId!=='string'||!e.targetId.trim()||!['hit','crit','block','miss','ko'].includes(e.outcome))throw Error('Event hasil tidak sah.');
    const k=JSON.stringify([cast,e.hitIndex,e.targetId]);
    const reason=closed.has(cast)?'cast-closed':e.authority==='predicted'?'predicted':seen.has(k)?'duplicate':null;
    const safe={atMs:e.atMs,sourceId:e.sourceId,castId:e.castId,hitIndex:e.hitIndex,targetId:e.targetId,outcome:e.outcome};
    if(reason){ignored.push({...safe,reason});continue;}
    seen.add(k);kept.push(safe);
  }
  return {kept,ignored,runtimeMarkers,rates};
}
export function regions(samples,rate,db=-36,mergeMs=20) {
  const hop=Math.max(1,Math.round(rate*.002)),p=10**(db/10),out=[];
  for(let i=0;i<samples.length;i+=hop){
    const end=Math.min(i+hop,samples.length);let sum=0;
    for(let j=i;j<end;j++)sum+=samples[j]**2;
    if(sum/(end-i)<p)continue;
    const startMs=1000*i/rate,endMs=1000*end/rate,r=out.at(-1);
    if(r&&startMs-r.endMs<=mergeMs+1e-8)r.endMs=endMs;
    else out.push({startMs,endMs});
  }
  return out;
}
export function associate(results,bands,offset,{early=25,late=240}={}) {
  if(!Number.isFinite(offset)||!Number.isFinite(early)||!Number.isFinite(late)||early<0||late<0)throw Error('Jendela tidak valid.');
  const graph=results.map(({atMs})=>bands.flatMap((b,j)=>{
    const delta=b.startMs+offset-atMs;return delta>=-early&&delta<=late?[j]:[];
  }));
  const uses=new Map();
  for(const options of graph)for(const j of options)uses.set(j,(uses.get(j)||0)+1);
  return {comparisons:results.map((e,i)=>{
    const options=graph[i];
    if(!options.length)return {...e,verdict:'no-candidate',candidates:[]};
    if(options.length!==1||uses.get(options[0])>1)return {...e,verdict:'ambiguous',candidates:options};
    const measuredMs=bands[options[0]].startMs+offset;
    return {...e,verdict:'unique-candidate',candidates:options,measuredMs,offsetMs:measuredMs-e.atMs};
  }),unassociated:bands.filter((_,i)=>!uses.has(i)).map(b=>({startMs:b.startMs+offset,endMs:b.endMs+offset}))};
}
export function planned(sheet){
  if(sheet?.schemaVersion!==1||!Array.isArray(sheet.cues)||!sheet.cues.length||sheet.cues.length>500)throw Error('Butuh schemaVersion 1 dan 1–500 cues.');
  const seen=new Set(),marks=[];
  if(Number.isFinite(sheet.contactGuideMs)&&sheet.contactGuideMs>=0)marks.push({label:'Contact guide',atMs:sheet.contactGuideMs,kind:'proposed'});
  for(const c of sheet.cues){
    if(!c||typeof c.id!=='string'||!/^[a-z][a-z0-9_]*$/.test(c.id)||seen.has(c.id))throw Error('Cue ID rusak/ganda.');
    seen.add(c.id);
    if(Number.isFinite(c.atMs)&&c.atMs>=0&&c.trigger!=='confirmed_result')marks.push({label:c.beat||c.marker||c.id,atMs:c.atMs,kind:c.timing==='verified'&&c.evidence?'author-verified':'proposed'});
  }
  return marks.sort((a,b)=>a.atMs-b.atMs);
}
