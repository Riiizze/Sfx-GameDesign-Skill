#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bounded,wav,encodePCM,db,digest,textJSON} from './release-wav.mjs';

const RATE=48000, N=64800, ms=v=>Math.round(v*48), limit=Math.pow(10,-1/20);
const blank=(n=N)=>new Float64Array(n), stereo=()=>[blank(),blank()];
const profiles={
  headphone:{width:.8,maxVoices:7,ambience:.095,music:.053,dbDuck:-5,shortenMs:335},
  small:{width:0,maxVoices:5,ambience:.075,music:.04,dbDuck:-7,shortenMs:215}
};
const scenes={
  crit:{fg:[['crit',390,0,'Crit']], crowd:['whoosh','hit_ice','step_gravel','parry','hit','hit_pulse']},
  block:{fg:[['block',395,0,'Block']],crowd:['heavy_hit','hit','whoosh','hit_pulse','step_wood','hit_ice']},
  puzzle:{fg:[['ui_confirm',285,0,'Confirm'],['ui_error',600,1,'Error'],['ui_confirm',910,2,'Confirm']],
    crowd:['ui_focus','ui_focus','ui_focus','ui_focus','ui_focus','ui_focus']},
  exploration:{fg:[['step_gravel',235,0,'Gravel step'],['step_grass',530,1,'Grass step'],['landing',845,0,'Landing']],
    crowd:['step_wood','step_gravel','step_wood','step_grass','whoosh','step_wood']}
};
function pack(file){
  const root=path.dirname(fs.realpathSync(file)),doc=JSON.parse(fs.readFileSync(file,'utf8'));
  if(doc.schemaVersion!==1||!Array.isArray(doc.cues))throw Error('expected v2 cue-sheet schema 1');
  const cache=new Map();
  return (id,i=0)=>{
    const k=id+':'+i;
    if(!cache.has(k)){
      const v=doc.cues.find(c=>c.id===id)?.variants[i];
      if(!v?.rights?.trim())throw Error('missing source note '+k);
      const w=wav(bounded(root,v.file));
      if(w.channels!==1||w.clip||!w.peak||w.sha256!==v.sha256)throw Error(k+': mono signed golden master missing or changed');
      cache.set(k,w.a[0]);
    }
    return cache.get(k);
  };
}
const toMono=([l,r])=>l.map((s,i)=>(s+r[i])/2);
const minmax=(x,a,b)=>Math.min(b,Math.max(a,x));
function add(dst,src,start,gain,pan,width,tailMs){
  const t=(1+width*pan)*Math.PI/4, gains=[Math.cos(t),Math.sin(t)];
  const frames=Math.min(src.length,N-start,ms(tailMs));
  for(let i=0;i<frames;i++){
    const fade=Math.min(1,(frames-i-1)/ms(30));
    for(let c=0;c<2;c++)dst[c][start+i]+=src[i]*gain*gains[c]*fade;
  }
}
function narrow(x){
  let lb=0,y=0;
  const a=1-Math.exp(-2*Math.PI*245/RATE),b=1-Math.exp(-2*Math.PI*5100/RATE);
  return x.map(v=>{lb+=a*(v-lb);y+=b*(v-lb-y);return y;});
}
const rms=(x,k,l)=>Math.sqrt(x.subarray(k,l).reduce((s,v)=>s+v*v,0)/(l-k));
const pks=a=>a.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
function measure(fg,mask,start){
  return db(rms(fg,ms(start),ms(start+100))/Math.max(1e-8,rms(mask,ms(start),ms(start+100))));
}
function scene(get,scenario,key,preset,managed){
  const P=profiles[preset],fg=stereo(),mg=stereo(),env=stereo(),crowd=stereo();
  for(const [id,t,v] of scenario.fg)add(fg,get(id,v),ms(t),.58,0,0,500);
  const ambience=get('ambience_forest',1);
  for(let i=0;i<N;i++){
    const t=i/RATE, gate=minmax(Math.min(i,N-1-i)/ms(80),0,1);
    // Original synthesized bed, intentionally occupies outcome mid-range; no recorded music.
    const notes=[349,523,784], music=notes.reduce((x,f,k)=>x+Math.sin(2*Math.PI*f*t+.22*k)*(k===0?.5:.25),0);
    for(let c=0;c<2;c++){
      mg[c][i]=music*P.music*gate;
      env[c][i]=ambience[i+19200]*P.ambience*gate;
    }
  }
  const req=[];
  for(let i=0;i<12;i++){
    const start=key==='puzzle'?96+i*78:115+i*40;
    const cue=scenario.crowd[i%scenario.crowd.length],level=.30-.011*i;
    req.push({cue,start,id:i,variant:i%3,level,pan:((i%5)-2)/2});
  }
  const crowded=managed ? req.filter((e,i)=>i%2===0).slice(0,P.maxVoices-1):req;
  checkVoiceBudget(scenario,get,crowded,P,managed);
  for(const e of crowded)add(crowd,get(e.cue,e.variant),ms(e.start),e.level,e.pan,P.width,managed?P.shortenMs:540);
  for(let i=0;i<N;i++){
    let d=0;
    if(managed){
      // Causal 14 ms fade (do not assume future knowledge of gameplay); short release.
      for(const [,start] of scenario.fg){
        const t=i/48-start;
        d=Math.max(d,minmax(t/14,0,1)*minmax((240-t)/100,0,1));
      }
    }
    const gain=Math.pow(10,P.dbDuck*d/20);
    for(let c=0;c<2;c++){crowd[c][i]*=gain;env[c][i]*=gain;mg[c][i]*=gain;}
  }
  const mask=env.map((x,c)=>x.map((n,i)=>n+mg[c][i]+crowd[c][i]));
  const mixed=fg.map((x,c)=>x.map((n,i)=>n+mask[c][i]));
  let peak=Math.max(...mixed.map(pks)),clips=mixed.reduce((s,x)=>s+x.reduce((a,v)=>a+Number(Math.abs(v)>=1),0),0);
  if(peak>=limit)throw Error(key+' '+preset+' '+(managed?'B':'A')+': less than 1dB headroom. Do not hide with normalize.');
  const f=toMono(fg),m=toMono(mask), filteredA=narrow(f),filteredB=narrow(m);
  const labels=scenario.fg.map(([id,start,variant,label])=>({
    id,startMs:start,variant:variant+1,textFallback:label,
    monoMarginDb:measure(f,m,start),narrowBandMarginDb:measure(filteredA,filteredB,start)
  }));
  return {files:{mix:mixed,mono:[toMono(mixed)],core:fg,music:mg,ambience:env,world:crowd},
    report:{mixPeakDbfs:db(peak),clips,requestedDecoration:req.length,acceptedDecoration:crowded.length,labels}};
}
function checkVoiceBudget(scenario,get,crowded,profile,managed){
  if(!managed)return;
  const actions=[];
  for(const [id,start,v] of scenario.fg)actions.push([start,1],[start+Math.min(500,get(id,v).length/48),-1]);
  for(const e of crowded)actions.push([e.start,1],[e.start+Math.min(profile.shortenMs,get(e.cue,e.variant).length/48),-1]);
  let active=0;
  for(const [,d] of actions.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
    active+=d;
    if(active>profile.maxVoices)throw Error('managed voice budget exceeded');
  }
}
export function runMix({file,out,which='all',only=null}){
  const get=pack(file), names=which==='all'?Object.keys(profiles):[which];
  if(names.some(k=>!Object.hasOwn(profiles,k))||only!==null&&!Object.hasOwn(scenes,only))throw Error('unknown profile or scene');
  if(out)fs.mkdirSync(out);
  const result={scope:'offline PCM capture and mono/narrow-band model, not a listening study or device recording',
    host:{os:process.platform,arch:process.arch,node:process.version},settings:{sampleRate:RATE,windowMs:100,profiles},
    notMeasured:['listener recognition','headphone/device playback','true peak','engine/network performance'],
    scenes:[]};
  for(const preset of names)for(const [key,scenario] of Object.entries(scenes)){
    if(only&&only!==key)continue;
    const [A,B]=[false,true].map(managed=>scene(get,scenario,key,preset,managed));
    const hashes={};
    if(!A.files.core.every((x,c)=>x.every((v,i)=>v===B.files.core[c][i])))throw Error('foreground changed between A/B');
    const comparisons=B.report.labels.map((b,i)=>{
      const a=A.report.labels[i],delta=+(b.monoMarginDb-a.monoMarginDb).toFixed(3),
        deltaNarrow=+(b.narrowBandMarginDb-a.narrowBandMarginDb).toFixed(3);
      if(!(b.monoMarginDb>=0&&b.narrowBandMarginDb>=0&&delta>=1&&deltaNarrow>=1))
        throw Error(key+' '+preset+' small cue-margin at '+b.startMs+'ms: '+JSON.stringify({b,delta,deltaNarrow}));
      return {id:b.id,delta,deltaNarrow};
    });
    for(const [name,files] of [['A',{mix:A.files.mix,mono:A.files.mono}],['B',B.files]])
      for(const [role,data] of Object.entries(files)){
        const b=encodePCM(data), f=key+'-'+preset+'-'+name+'-'+role+'.wav';
        hashes[f]=digest(b);
        if(out)fs.writeFileSync(path.join(out,f),b,{flag:'wx'});
      }
    result.scenes.push({key,preset,A:A.report,B:B.report,comparisons,hashes});
  }
  if(out)fs.writeFileSync(path.join(out,'mix-report.json'),textJSON(result),{flag:'wx'});
  return result;
}
function main(argv){
  const options={};
  for(let i=0;i<argv.length;i+=2){
    const opt={'--pack':'file','--out':'out','--profile':'which','--scene':'only'}[argv[i]];
    if(!opt||!argv[i+1]||Object.hasOwn(options,opt))throw Error('Usage: node scripts/mix-readability.mjs --pack <cues.json> [--out <fresh-dir>] [--profile all|small|headphone] [--scene crit|block|puzzle|exploration]');
    options[opt]=argv[i+1];
  }
  if(!options.file)throw Error('missing --pack');
  process.stdout.write(textJSON(runMix(options)));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
}
