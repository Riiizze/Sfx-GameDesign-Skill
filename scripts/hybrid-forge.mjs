#!/usr/bin/env node
// Offline hybrid one-shot renderer; Node built-ins only.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const SR=48000, TAU=2*Math.PI, PEAK=Math.floor(32768*10**(-1/20));
const sha=buf=>createHash('sha256').update(buf).digest('hex');
const roles=['contact','weight','texture','air','tail'];
const expected=(x,msg)=>{if(!x)throw new Error(msg);};
const id=/^[a-z][a-z0-9_]{0,47}$/;
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const limit=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const frames=ms=>Math.round(ms*SR/1000);
const db=x=>20*Math.log10(Math.max(x,1e-12));
const amp=x=>10**(x/20);
const round=x=>+x.toFixed(5);
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=2000;
const safeKeys=(obj,allowed,where)=>{
  expected(record(obj),where+': expected object');
  for(const k of Object.keys(obj))expected(allowed.includes(k),where+': unknown field '+k);
};
function read(p,max){
  const s=fs.statSync(p);
  expected(s.isFile()&&s.size<=max,'invalid size/type: '+path.basename(p));
  return fs.readFileSync(p);
}
function object(p){return JSON.parse(read(p,1000000).toString('utf8').replace(/^\uFEFF/,''));}
function under(base,rel){
  expected(typeof rel==='string'&&/\.(wav)$/i.test(rel)&&!rel.includes('\\')&&rel.split('/').every(s=>/^[a-z0-9_-][a-z0-9_.-]*$/i.test(s)),
    'source file must be a relative WAV within the recipe directory');
  const real=fs.realpathSync(path.join(base,rel)),delta=path.relative(base,real);
  expected(delta&&!delta.startsWith('..'+path.sep)&&!path.isAbsolute(delta),'source escapes recipe folder');
  return real;
}
function decode(b) {
  expected(b.length>=44&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE'&&b.readUInt32LE(4)===b.length-8,'invalid RIFF WAV');
  let fmt,data,c=12;
  while(c+8<=b.length){
    const tag=b.toString('ascii',c,c+4),len=b.readUInt32LE(c+4),from=c+8,last=from+len;
    expected(last+(len%2)<=b.length,'truncated chunk');
    if(tag==='fmt '){expected(!fmt,'duplicate fmt');fmt=b.subarray(from,last);}
    if(tag==='data'){expected(!data,'duplicate data');data=b.subarray(from,last);}
    c=last+len%2;
  }
  expected(c===b.length&&fmt?.length>=16&&data?.length,'missing or invalid RIFF chunks');
  const kind=fmt.readUInt16LE(0), ch=fmt.readUInt16LE(2), rate=fmt.readUInt32LE(4), bytes=fmt.readUInt32LE(8);
  const align=fmt.readUInt16LE(12),bits=fmt.readUInt16LE(14),width=bits/8,N=data.length/align;
  expected(kind===1&&[16,24].includes(bits)&&[1,2].includes(ch)&&limit(rate,8000,96000)&&
    align===ch*width&&bytes===rate*align&&Number.isInteger(N)&&N<=20*rate,'expect PCM16/24, mono/stereo, 8–96kHz, ≤20s');
  const capacity=2**(bits-1),x=new Float64Array(N);
  let clipped=0,power=0,foldPower=0;
  for(let i=0;i<N;i++){
    const a=data.readIntLE(i*align,width),b=ch===2?data.readIntLE(i*align+width,width):a;
    if([a,b].some(v=>v===-capacity||v===capacity-1))clipped++;
    const aa=a/capacity,bb=b/capacity,v=(aa+bb)*.5;
    power+=(aa*aa+bb*bb)*.5;foldPower+=v*v;x[i]=v;
  }
  expected(!clipped,'raw source already reaches full-scale');
  expected(power/N>1e-9,'raw source is silent or negligible');
  const monoLossDb=db(Math.sqrt(foldPower/power));
  expected(monoLossDb>=-12,'stereo loses >12 dB in mono fold; choose a usable mono source first');
  return {x,ch,rate,bits,monoLossDb:round(monoLossDb)};
}
function sourceInfo(s,key,base,bank){
  safeKeys(s,['file','sha256','kind','credit','origin','license','permissions'],key);
  expected(['original_recording','original_synthetic','cleared_third_party'].includes(s.kind),key+': missing provenance kind');
  expected([s.credit,s.origin,s.license].every(text),key+': missing credit, origin or license');
  safeKeys(s.permissions,['modify','distributeRendered','redistributeRaw'],key+'.permissions');
  expected(s.permissions.modify===true&&s.permissions.distributeRendered===true&&typeof s.permissions.redistributeRaw==='boolean',
    key+': modification and rendered distribution permissions required');
  expected(typeof s.sha256==='string'&&/^[a-f0-9]{64}$/.test(s.sha256),key+': missing SHA-256 pin');
  const buf=read(under(base,s.file),12000000);
  expected(sha(buf)===s.sha256,key+': source SHA-256 mismatch');
  const dec=decode(buf);
  bank.set(key,{...dec,provenance:{
    file:s.file,sha256:s.sha256,kind:s.kind,credit:s.credit,origin:s.origin,license:s.license,
    permissions:s.permissions,format:{channels:dec.ch,bits:dec.bits,sampleRate:dec.rate,frameCount:dec.x.length,monoLossDb:dec.monoLossDb}
  }});
  return bank.get(key);
}
function rngFor(key){
  let z=Number.parseInt(sha(key).slice(0,8),16)||42;
  return ()=>{z^=z<<13;z^=z>>>17;z^=z<<5;return (z>>>0)/4294967296;};
}
function sinc(t){return Math.abs(t)<1e-10?1:Math.sin(Math.PI*t)/(Math.PI*t);}
function resample(src,from,to,len,step){
  // Band-limited transpose: use a fixed-window sinc; downsampling narrows low-pass cutoff.
  const out=new Float64Array(len),cutoff=Math.min(1,1/step)*.93;
  for(let i=0;i<len;i++){
    const t=from+i*step,center=Math.floor(t);
    let y=0,wSum=0;
    for(let k=-19;k<=20;k++){
      const u=center+k,d=t-u;
      if(u<from||u>=to||Math.abs(d)>=20)continue;
      const w=cutoff*sinc(cutoff*d)*(.42+.5*Math.cos(Math.PI*d/20)+.08*Math.cos(Math.PI*d/10));
      y+=w*src[u];wSum+=w;
    }
    out[i]=Math.abs(wSum)>1e-8?y/wSum:0;
  }
  return out;
}
function biquad(signal,hz,high){
  const w=TAU*hz/SR,s=Math.cos(w),alpha=Math.sin(w)/Math.sqrt(2),A=1+alpha,
    b=(high?1+s:1-s)/(2*A),b1=(high?-2:2)*b,a1=2*s/A,a2=(alpha-1)/A;
  let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<signal.length;i++){
    const x=signal[i],y=b*x+b1*x1+b*x2+a1*y1+a2*y2;
    x2=x1;x1=x;y2=y1;y1=y;signal[i]=y;
  }
}
function synth(b,len,rng,pitch){
  const x=new Float64Array(len);
  let phase=0,low=0,mid=0;
  const m=1-Math.exp(-TAU*(b.voice==='thud'?920:b.freqHz*2.9)*pitch/SR),l=1-Math.exp(-TAU*(b.voice==='thud'?80:b.freqHz*.63)*pitch/SR);
  for(let i=0;i<len;i++){
    const t=i/Math.max(1,len-1),white=2*rng()-1;
    low+=l*(white-low);mid+=m*(white-mid);
    phase+=TAU*b.freqHz*pitch*(.55+.45*Math.exp(-t*12))/SR;
    const base=.62*Math.sin(phase)+.26*Math.sin(1.713*phase)*Math.exp(-t*12);
    x[i]=b.voice==='thud'?(base+.3*(mid-low))*Math.exp(-6.8*t)*Math.min(1,t/.022):
      b.voice==='scrape'?(mid-low)*Math.exp(-3.7*t)*(1+.32*Math.sin(61*t))*1.9:
      (mid-low)*Math.sin(Math.PI*t)**1.9;
  }
  return x;
}
function wav(x){
  const b=Buffer.alloc(44+2*x.length);
  b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);
  b.write('data',36);b.writeUInt32LE(x.length*2,40);
  for(let i=0;i<x.length;i++)b.writeInt16LE(x[i],44+2*i);
  return b;
}
function numeric(obj,k,def,lo,hi,where){
  const v=obj[k]===undefined?def:obj[k];expected(limit(v,lo,hi),where+'.'+k+' out of range');return v;
}
function validateCue(cue){
  safeKeys(cue,['id','event','durationMs','mixGainDb','layers'],cue.id??'cue');
  expected(id.test(cue.id)&&typeof cue.id==='string','invalid cue id');
  const {id:key,event}=cue;
  safeKeys(event,['phase','trigger','marker','outcome','emitter','priority'],key+'.event');
  expected(['gesture','outcome','feedback','residue'].includes(event.phase)&&
    ['animation_marker','confirmed_result','game_event'].includes(event.trigger)&&
    ['source','target','ground','ui'].includes(event.emitter)&&['core','secondary','decorative'].includes(event.priority),
  key+': invalid event contract');
  if(event.phase==='outcome'){
    expected(event.trigger==='confirmed_result'&&['hit','crit','block','miss','ko'].includes(event.outcome)&&!Object.hasOwn(event,'marker'),key+': outcome is gameplay-confirmed');
  }else expected(event.trigger!=='confirmed_result'&&!Object.hasOwn(event,'outcome'),key+': unexpected outcome trigger');
  expected(event.trigger==='animation_marker'?text(event.marker):!Object.hasOwn(event,'marker'),key+': marker belongs to an animation trigger');
  expected(limit(cue.durationMs,20,1800),key+': duration must be 20–1800ms');
  numeric(cue,'mixGainDb',-9,-60,0,key);
  expected(Array.isArray(cue.layers)&&limit(cue.layers.length,1,8),key+': one to eight layers required');
  const seen=new Set();
  for(const l of cue.layers){
    safeKeys(l,['id','role','gainDb','offsetMs','delayJitterMs','pitchJitterCents','fadeInMs','fadeOutMs','highpassHz','lowpassHz','sample','synth'],key+'.layer');
    expected(typeof l.id==='string'&&id.test(l.id)&&!seen.has(l.id),key+': invalid or duplicate layer id');
    seen.add(l.id);
    expected(roles.includes(l.role),key+': invalid stem role');
    expected(Object.hasOwn(l,'sample')!==Object.hasOwn(l,'synth'),key+': provide sample or synth, not both');
    let b;
    if(Object.hasOwn(l,'sample')){
      b=l.sample;safeKeys(b,['id','fromMs','lengthMs','cents'],key+'.sample');
      expected(typeof b.id==='string'&&id.test(b.id),key+': invalid source id');
      numeric(b,'fromMs',0,0,19990,key+'.sample');numeric(b,'cents',0,-600,600,key+'.sample');
    }else{
      b=l.synth;safeKeys(b,['voice','freqHz','lengthMs'],key+'.synth');
      expected(['thud','scrape','air'].includes(b.voice)&&limit(b.freqHz,45,1200),key+': invalid synth parameters');
    }
    expected(limit(b.lengthMs,15,1800),key+': invalid layer length');
    const when=numeric(l,'offsetMs',0,0,cue.durationMs,key),delay=numeric(l,'delayJitterMs',0,0,25,key);
    const i=numeric(l,'fadeInMs',1.25,.25,100,key),o=numeric(l,'fadeOutMs',16,.25,180,key);
    const p=numeric(l,'pitchJitterCents',0,0,200,key);
    const lo=numeric(l,'highpassHz',38,10,18000,key),hi=numeric(l,'lowpassHz',16000,45,22000,key);
    expected(lo<hi,key+': inverted filters');
    numeric(l,'gainDb',0,-60,12,key);
    expected(i+o/2<b.lengthMs,key+': fades occupy layer');
    const cents=(b.cents??0)-p,pMaxTime=Object.hasOwn(l,'sample')?2**(-cents/1200):1;
    expected(when+delay+b.lengthMs*pMaxTime<=cue.durationMs+.001,key+': layer would be cut by output boundary');
  }
}


function makeLayer(cue,l,v,seed,replacements,src,metaDir,bank){
  const key=cue.id+'.'+l.id,rng=rngFor([seed,cue.id,l.id,v].join(':'));
  const shift=(2*rng()-1)*(l.pitchJitterCents??0),delay=(l.offsetMs??0)+rng()*(l.delayJitterMs??0);
  const opts=l.sample??l.synth;
  const from=f=>Math.round(f*opts.fromMs/1000);
  const synthRights='Original procedural synthesis by this renderer; no external recording.';
  let x,provenance,right;
  if(l.sample){
    const orig=l.sample.id,used=replacements.get(key)??orig;
    expected(Object.hasOwn(src,used),key+': unknown source '+used);
    const source=bank.get(used)??sourceInfo(src[used],used,metaDir,bank);
    const start=l.sample.fromMs===undefined?0:from(source.rate),end=start+Math.round(source.rate*opts.lengthMs/1000);
    expected(end<=source.x.length,key+': crop exceeds source; replacement must provide same crop');
    const step=source.rate/SR*2**((shift+(opts.cents??0))/1200);
    x=resample(source.x,start,end,Math.round((end-start)/step),step);
    right=source.provenance.license+' | '+source.provenance.credit+' | '+source.provenance.origin;
    provenance={input:used,requestedInput:orig,replace:used!==orig,pin:source.provenance.sha256,regionFrames:[start,end],pitchCents:round(shift+(opts.cents??0))};
  }else{
    x=synth(opts,frames(opts.lengthMs),rng,2**(shift/1200));
    right=synthRights;provenance={synth:opts.voice,hz:opts.freqHz,pitchCents:round(shift)};
  }
  biquad(x,l.highpassHz??38,true);biquad(x,l.lowpassHz??16000,false);
  const startFrame=frames(delay),duration=frames(cue.durationMs);
  expected(startFrame+x.length<=duration,key+': rendered layer exceeds file boundary');
  const fIn=frames(l.fadeInMs??1.25),fOut=frames(l.fadeOutMs??16);
  const g=amp((l.gainDb??0)+(cue.mixGainDb??-9));
  let p=0;
  for(let i=0;i<x.length;i++){
    x[i]*=g*Math.sin(Math.PI/2*Math.min(1,i/fIn,(x.length-1-i)/fOut));
    p=Math.max(p,Math.abs(x[i]));
  }
  expected(p>=amp(-64),key+': layer crop or processed layer audibly negligible (below -64 dBFS peak)');
  return {right,x,startFrame,meta:{id:l.id,role:l.role,frameOffset:startFrame,frameLength:x.length,
    gainDb:l.gainDb??0,highpassHz:l.highpassHz??38,lowpassHz:l.lowpassHz??16000,
    fadeInFrames:fIn,fadeOutFrames:fOut,rights:right,...provenance}};
}
function reportSignal(x,key){
  let p=0;for(const n of x)p=Math.max(p,Math.abs(n));
  expected(p>=5,key+': no useful audio');
  expected(p<=PEAK,key+': sample peak would exceed -1 dBFS; lower layer or mix gains');
  return round(db(p/32768));
}
function render(recipePath,args){
  const opts={},replacements=new Map(),inferred=fs.realpathSync(recipePath),metaDir=path.dirname(inferred);
  while(args.length){
    const k=args.shift();
    expected(['--out','--seed','--variants','--replace'].includes(k)&&args.length&&!args[0].startsWith('--'),'unknown or missing option: '+k);
    const value=args.shift();
    if(k==='--replace'){
      const m=/^([a-z][a-z0-9_]{0,47}\.[a-z][a-z0-9_]{0,47})=([a-z][a-z0-9_]{0,47})$/.exec(value);
      expected(m&&!replacements.has(m[1]),'replacement needs a unique cue.layer=source');
      replacements.set(m[1],m[2]);
    }else {
      expected(!Object.hasOwn(opts,k),'duplicate option: '+k);opts[k]=value;
    }
  }
  const out=opts['--out'],seed=Number(opts['--seed']??2301),variants=Number(opts['--variants']??3);
  expected(out&&!fs.existsSync(out),'--out must name a new directory');
  expected(Number.isInteger(seed)&&limit(seed,0,4294967295),'invalid uint32 seed');
  expected(Number.isInteger(variants)&&limit(variants,1,6),'variants: 1..6');
  const recipe=object(inferred);
  safeKeys(recipe,['schemaVersion','project','sources','cues'],'recipe');
  expected(recipe.schemaVersion===1&&text(recipe.project),'invalid recipe version or project');
  expected(record(recipe.sources)&&Object.keys(recipe.sources).length<=36&&Object.keys(recipe.sources).every(x=>id.test(x)),
    'expected at most 36 keyed sources');
  expected(Array.isArray(recipe.cues)&&limit(recipe.cues.length,1,12),'provide 1–12 cues');
  const files=new Map(),bank=new Map(),ids=new Set(),validLayers=new Map();
  let total=0;
  for(const cue of recipe.cues){
    expected(record(cue),'cue object required');
    validateCue(cue);
    expected(!ids.has(cue.id),'duplicate cue: '+cue.id);ids.add(cue.id);
    total+=frames(cue.durationMs)*variants*(1+new Set(cue.layers.map(l=>l.role)).size);
    for(const l of cue.layers)if(l.sample){
      expected(Object.hasOwn(recipe.sources,l.sample.id),cue.id+'.'+l.id+': source is not declared');
      validLayers.set(cue.id+'.'+l.id,l.sample.id);
    }
  }
  expected(total<=10000000,'render exceeds 10M output frames; split large batches');
  for(const [k,src] of replacements){
    expected(validLayers.has(k),k+': replacement target is not a sample layer');
    expected(src!==validLayers.get(k)&&Object.hasOwn(recipe.sources,src),'select a different declared source for '+k);
  }
  const cues=[],takes=[];
  for(const cue of recipe.cues){
    const entry={id:cue.id,...cue.event,timing:cue.event.trigger==='animation_marker'?'proposed':'event',
      ...(cue.event.phase==='outcome'?{dedupe:'castId+hitIndex'}:{}),variants:[]};
    cues.push(entry);
    for(let v=1;v<=variants;v++){
      const stem=new Map(),duration=frames(cue.durationMs),master=new Int32Array(duration),meta=[];
      const ident=cue.id+'_'+String(v).padStart(2,'0');
      const rights=new Set();
      for(const l of cue.layers){
        const r=makeLayer(cue,l,v,seed,replacements,recipe.sources,metaDir,bank);
        rights.add(r.right);meta.push(r.meta);
        if(!stem.has(l.role))stem.set(l.role,new Float64Array(duration));
        const s=stem.get(l.role);
        for(let i=0;i<r.x.length;i++)s[r.startFrame+i]+=r.x[i];
      }
      const outStems={};
      for(const [role,signal] of stem){
        const q=Int32Array.from(signal,x=>Math.round(x*32768)),peakDbfs=reportSignal(q,ident+' '+role);
        for(let i=0;i<duration;i++)master[i]+=q[i];
        const p='stems/'+ident+'/'+role+'.wav',data=wav(q);
        files.set(p,data);
        outStems[role]={file:p,sha256:sha(data),peakDbfs,rights:[...new Set(meta.filter(m=>m.role===role).map(m=>m.rights))]};
      }
      const peakDbfs=reportSignal(master,ident+' master');
      const file='wav/'+ident+'.wav',data=wav(master),checksum=sha(data);
      files.set(file,data);
      const claim=[...rights].join('; ');
      entry.variants.push({file,rights:claim,sha256:checksum});
      takes.push({id:cue.id,variant:v,durationFrames:duration,mixGainDb:cue.mixGainDb??-9,
        file,sha256:checksum,peakDbfs,rights:claim,stems:outStems,layers:meta});
    }
  }
  const manifest={schemaVersion:1,project:recipe.project,cues};
  const provenance={schemaVersion:1,renderer:'hybrid-forge/2.3.0',sampleRate:SR,encoding:'PCM16 mono',seed,variants,
    recipeSha256:sha(read(inferred,1000000)),replacements:Object.fromEntries(replacements),
    sources:Object.fromEntries([...bank].map(([id,loaded])=>[id,loaded.provenance])),takes,
    rightsScope:'Metadata is an operator assertion, not an independent license verification. Raw recordings are never copied.'};
  files.set('cues.json',JSON.stringify(manifest,null,2)+'\n');
  files.set('provenance.json',JSON.stringify(provenance,null,2)+'\n');
  fs.mkdirSync(out); // Don't overwrite an existing directory, even if created concurrently.
  for(const [file,data] of files){
    const p=path.join(out,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data,{flag:'wx'});
  }
  console.log(JSON.stringify({cues:cues.length,masters:takes.length,stems:files.size-takes.length-2,sources:bank.size,seed}));
}
try{
  const args=process.argv.slice(2);
  if(!args.length||args[0]==='--help'){
    console.log('node scripts/hybrid-forge.mjs <recipe.json> --out <new-dir> [--seed 2301] [--variants 3] [--replace cue.layer=sample_id]');
  }else render(args.shift(),args);
}catch(error){console.error('Hybrid Forge:',error.message);process.exitCode=1;}

