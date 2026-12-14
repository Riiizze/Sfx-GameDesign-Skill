#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {wav,bounded,textJSON} from './release-wav.mjs';

const originalNote='Original procedural synthesis for this pack; no sampled recordings, third-party audio, music or voice.';
const synthStyles={organic:'natural',wood:'natural',earth:'natural',stone:'natural',metal:'mechanical',
  ice:'elemental',pulse:'electronic',felt:'cozy',porcelain:'cozy',energy:'electronic'};
const takeFlags=(argv)=>{
  const found=Object.create(null);
  for(let i=0;i<argv.length;i+=2){
    let k=argv[i];
    if(!/^--[a-z][a-z-]+$/.test(k)||!argv[i+1]||argv[i+1].startsWith('--')||Object.hasOwn(found,k))throw Error('invalid option '+k);
    found[k]=argv[i+1];
  }
  return found;
};
const phases=['gesture','outcome','feedback','residue'], priority=['core','secondary','decorative'];
const emitters=['ui','source','target','ground'];
const outcomes=['hit','crit','block','miss','ko'];
const triggers=['animation_marker','confirmed_result','game_event'];
const distances=['ui','near','mid','far','world'];
const devices=['any','mono','small-speaker','headphone'];
const checked=new Set(['not-tested','offline-only','device-verified']);
const normal=new Set(['original','licensed','pending']);
const t=v=>typeof v==='string'&&v.trim().length>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const semver=x=>typeof x==='string'&&/^\d+\.\d+\.\d+$/.test(x);
const has=(o,k)=>Object.hasOwn(o,k);
const normalized=x=>x.trim().toLowerCase();
const dot=(v)=>typeof v==='string'&&/^[a-z][a-z0-9_]*$/.test(v);
const within=(root,relative)=>bounded(root,relative);
function asset(root,left,v,seam=false){
  if(!v||typeof v.path!=='string'||!v.path.toLowerCase().endsWith('.wav'))throw Error('WAV file required');
  const p=within(root,v.path),meta=wav(p);
  // Relative aliases and symbolic links to the same master cannot be mixed with preview.
  if(left.has(p))throw Error('file already assigned to '+left.get(p));
  if(!sha(v.sha256)||v.sha256!==meta.sha256)throw Error('missing or mismatched checksum: '+v.path);
  if(!meta.peak||meta.clip)throw Error('silent or sample clipping: '+v.path);
  if(meta.peak>.891251)throw Error('under 1 dB sample headroom: '+v.path);
  if(seam&&meta.largestSeamRatio>1.2)throw Error('loop seam exceeds 1.2x max per-channel sample step: '+v.path);
  left.set(p,v.path);
  return {path:v.path,peakDbfs:meta.peakDbfs,channels:meta.channels,frames:meta.frames,
    seamRatio:seam?+meta.largestSeamRatio.toFixed(4):null};
}
function route(c){
  if(!dot(c.id)||!phases.includes(c.phase)||!priority.includes(c.priority)||!emitters.includes(c.emitter)||
    !c.route||!triggers.includes(c.route.trigger)||!t(c.route.event)||typeof c.route.event!=='string')throw Error('invalid required cue fields');
  const {trigger,event,match,dedupe,surface}=c.route;
  if(surface!==undefined&&(trigger!=="animation_marker"||!t(surface)))throw Error("surface filter needs an animation marker");
  if(c.phase==='outcome'){
    if(trigger!=='confirmed_result'||!outcomes.includes(c.outcome)||dedupe!=='castId+hitIndex'||match!==c.outcome)
      throw Error('outcome requires confirmed outcome match and castId+hitIndex dedupe');
  }else if(trigger==='confirmed_result'||t(match)||dedupe!==undefined){
    throw Error('confirmed result and outcome-only contract used on a non-outcome cue');
  }
  if(c.emitter==='ui'&&c.distance!=='ui'||c.emitter!=='ui'&&c.distance==='ui')
    throw Error('UI must share UI distance tag with emitter');
  return [trigger,normalized(event),t(match)?normalized(match):'',t(surface)?normalized(surface):''];
}
function provenance(root,s){
  if(!s||!normal.has(s.status)||!t(s.note)||s.status==='pending')throw Error('source approval incomplete');
  if(s.status==='original'){
    if(!t(s.recipe)||!t(s.method))throw Error('original asset needs a recipe path and method');
    within(root,s.recipe);
  } else {
    if(!t(s.source)||!t(s.license)||!t(s.credit)||!t(s.evidence)||s.redistribution!==true)
      throw Error('licensed material needs source/license/credit/permission evidence and explicit redistribution review');
    within(root,s.evidence);
  }
}
export function validate(root,doc){
  const errors=[], metrics=[], files=new Map(), masterHashes=new Set(), routes=[], ids=new Set(), counts={masters:0,previews:0,cues:0};
  const error=(k,e)=>errors.push(k+': '+(e?.message??e));
  if(doc?.schemaVersion!==2||!t(doc?.title)||!semver(doc?.version)||!Array.isArray(doc?.cues)||!doc.cues.length||
    !Array.isArray(doc?.previews)||!Array.isArray(doc?.history)||!doc.history.length)
    return {gate:'blocked',errors:['schemaVersion 2, title, version, nonempty cues, previews and history required'],metrics,counts};
  const history=new Set();
  for(const row of doc.history){
    if(!semver(row?.version)||history.has(row.version)||!t(row.summary))error('history','invalid or duplicate entry');
    else history.add(row.version);
  }
  if(!history.has(doc.version))error('history','current version missing');
  for(const c of doc.cues){
    const id=c?.id||'unknown';
    try {
      const [trigger,event,match,surface]=route(c);
      if(ids.has(id))throw Error('duplicate cue id');
      ids.add(id);
      if(routes.some(prior=>prior[0]===trigger&&prior[1]===event&&(!prior[2]||!match||match===prior[2])&&(!prior[3]||!surface||surface===prior[3])))throw Error('overlapping routing for '+event);
      routes.push([trigger,event,match,surface]);
      if(!t(c.material)||!t(c.style)||!distances.includes(c.distance)||!Array.isArray(c.devices)||
        !c.devices.length||c.devices.some(d=>!devices.includes(d))||!checked.has(c.qa?.status)||
        !t(c.qa.evidence)||c.qa.status==='device-verified'&&!t(c.qa.device)||typeof c.loop!=='boolean'||
        !Array.isArray(c.masters)||!c.masters.length)
        throw Error('missing tags, QA evidence or masters');
      counts.cues++;
      for(const v of c.masters){
        try {
          provenance(root,v.source);
          if(v.role!=='master')throw Error('master required');
          if(v.path?.split('/').includes('preview'))throw Error('preview directory cannot be a source of masters');
          const m=asset(root,files,v,c.loop);
          if(c.emitter!=='ui'&&m.channels!==1)throw Error('positional masters must be mono');
          masterHashes.add(v.sha256); metrics.push({id,role:v.role,...m});counts.masters++;
        }catch(e){error(id+' '+v?.path,e);}
      }
    } catch(e){error(id,e);}
  }
  for(const entry of doc.previews){
    try{
      if(entry?.role!=='preview'||!Array.isArray(entry.cues)||!entry.cues.length||
        entry.cues.some(x=>!ids.has(x))||!t(entry.sourceNote))throw Error('bad preview metadata');
      if(masterHashes.has(entry.sha256))throw Error('preview cannot reuse master bytes');
      const m=asset(root,files,entry);metrics.push({role:'preview',...m});counts.previews++;
    }catch(e){error('preview '+entry?.path,e);}
  }
  return {gate:errors.length?'blocked':'pass',scope:'release asset gates only; no legal determinations, true peak or runtime claims',
    errors,metrics,counts};
}
export function migrate(root,sheet,{goldenRecipe,ver='3.0.0',previewList=[]}={}){
  const base=path.posix.dirname(sheet);
  const original=JSON.parse(fs.readFileSync(within(root,sheet),'utf8').replace(/^\uFEFF/,''));
  if(original?.schemaVersion!==1||!Array.isArray(original.cues)||!original.cues.length)
    throw Error('expected nonempty cue sheet schemaVersion 1');
  const allPaths=new Set();
  if(goldenRecipe)within(root,goldenRecipe);
  const migrationNotes=[];
  const aliases=new Map([['heavy_hit','combat.heavy'],['hit_ice','combat.ice'],['hit_pulse','combat.pulse'],['parry','combat.parry']]);
  const parsed=original.cues.map(c=>{
    if(!dot(c?.id)||!phases.includes(c.phase)||!triggers.includes(c.trigger)||!emitters.includes(c.emitter)||
       !priority.includes(c.priority)||!Array.isArray(c.variants))throw Error('cue sheet requires valid fields: '+c?.id);
    // A v2 hit flavor is a different intent, not another default outcome handler.
    const event=c.trigger==='animation_marker'?c.marker:c.phase==='outcome'?aliases.get(c.id)||'combat.default':c.id;
    return {id:c.id,phase:c.phase,priority:c.priority,emitter:c.emitter,distance:c.emitter==='ui'?'ui':c.loop?'world':'near',
      ...(c.phase==='outcome'?{outcome:c.outcome}:{}),route:{trigger:c.trigger,event,
        ...(event==='FootContact'&&c.id.startsWith('step_')?{surface:c.id.slice(5)}:{}),
        ...(c.phase==='outcome'?{match:c.outcome,dedupe:c.dedupe}:{})},
      material:c.material||'unclassified',style:synthStyles[c.material]||'unclassified',devices:['any'],
      loop:c.loop===true,qa:{status:'not-tested',evidence:'Imported schema 1; request QA before making device claims.'},
      masters:c.variants.map(v=>{
        const rel=base==='.'?v.file:base+'/'+v.file;
        const p=within(root,rel),w=wav(p); allPaths.add(rel);
        if(v.sha256!==undefined&&(!sha(v.sha256)||v.sha256!==w.sha256))throw Error('v2 checksum differs: '+rel);
        const haveOriginal=goldenRecipe&&original.renderer==='forge-sfx/1.6.0'&&
          original.rights?.synth===originalNote&&v.rights===originalNote&&Array.isArray(v.layers)&&v.layers.length&&
          v.layers.every(l=>l.rights==='synth');
        if(!haveOriginal)migrationNotes.push('review source: '+rel);
        return {path:rel,role:'master',sha256:w.sha256,source:haveOriginal?
          {status:'original',method:'Original synthesis ported from confirmed v2 Golden Forge recipe',recipe:goldenRecipe,note:v.rights}:
          {status:'pending',note:v.rights??'No source note in v2; cannot release.'}};
      })};
  });
  const previews=previewList.map(p=>{
    if(allPaths.has(p))throw Error('a production master is not a preview');
    const w=wav(within(root,p));
    return {role:'preview',path:p,sha256:w.sha256,cues:parsed.map(x=>x.id),
      sourceNote:'Review-only WAV assembled from documented master cues; do not route as a one-shot.'};
  });
  return {schemaVersion:2,title:original.project||'Migrated SFX pack',version:ver,legacySheet:sheet,migrationNotes,
    history:[{version:ver,summary:'Migrated schema 1, pinned original bytes and separate preview role. Device status not assumed.'}],cues:parsed,previews};
}
export function search(doc,filters){
  const fields={function:'phase',id:'id',material:'material',style:'style',distance:'distance',device:'devices',qa:'qa'};
  for(const k of Object.keys(filters)){if(!has(fields,k))throw Error('unsupported search field '+k);}
  const rows=doc.cues.filter(c=>Object.entries(filters).every(([k,v])=>{
    const f=k==='qa'?c.qa.status:c[fields[k]],q=normalized(v);
    return Array.isArray(f)?f.some(x=>normalized(x)===q)||f.includes('any') : normalized(f).includes(q);
  }));
  return rows.map(c=>({id:c.id,phase:c.phase,material:c.material,style:c.style,distance:c.distance,devices:c.devices,
    qa:c.qa,historyVersion:doc.version,
    assets:c.masters.map(v=>({path:v.path,source:v.source})),previews:doc.previews.filter(v=>v.cues.includes(c.id)).map(v=>v.path)}));
}
function main(args){
  const [cmd,file,...rest]=args;
  const opt=takeFlags(rest),{ '--root':root='.'}=opt;
  if(!['migrate','check','search'].includes(cmd)||!file)throw Error('Usage: release-catalog.mjs migrate|check|search <root-relative.json> [--root <dir>] [options]');
  const argsBy={migrate:['--root','--out','--golden-recipe','--version','--previews'],check:['--root'],
    search:['--root','--function','--id','--material','--style','--distance','--device','--qa']};
  for(const k of Object.keys(opt))if(!argsBy[cmd].includes(k))throw Error('unexpected option '+k);
  if(cmd==='migrate'){
    const doc=migrate(root,file,{goldenRecipe:opt['--golden-recipe'],ver:opt['--version'],previewList:opt['--previews']?.split(',')});
    if(opt['--out'])fs.writeFileSync(opt['--out'],textJSON(doc),{flag:'wx'});
    else process.stdout.write(textJSON(doc));
  } else {
    const doc=JSON.parse(fs.readFileSync(within(root,file),'utf8'));
    if(cmd==='check'){
      const r=validate(root,doc);process.stdout.write(textJSON(r));
      if(r.gate!=='pass')process.exitCode=1;
    }else{
      const filters=Object.fromEntries(Object.entries(opt).filter(([k])=>k!=='--root').map(([k,v])=>[k.slice(2),v]));
      process.stdout.write(textJSON(search(doc,filters)));
    }
  }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
}
