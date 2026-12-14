#!/usr/bin/env node
// Forge: original modal synthesis + filtered noise; no runtime downloads.
// Time parameters are milliseconds, frequencies Hz. No input sample library.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const SR=48000, tau=2*Math.PI;
const samples = ms=>Math.round(SR*ms/1000);
const db = x=>20*Math.log10(Math.max(1e-12,x));
const gain = x=>10**(x/20);
const round = n=>Number(n.toFixed(4));
const hash = data=>createHash('sha256').update(data).digest('hex');
const rights = 'Original procedural synthesis for this pack; no sampled recordings, third-party audio, music or voice.';
const attack='attack', body='body', tail='tail';
const roles=[attack,body,tail];
const writeJSON=(name,value)=>fs.writeFileSync(name,JSON.stringify(value,null,2)+'\n',{flag:'wx'});

function random(seed) {
  let state=seed;
  return ()=>{
    state=(state+0x6d2b79f5)>>>0;
    let n=Math.imul(state^(state>>>15),1|state);
    n^=n+Math.imul(n^(n>>>7),61|n);
    return ((n^(n>>>14))>>>0)/4294967296;
  };
}
function seedFor(base,id,n) {return Number.parseInt(hash([base,id,n].join(':')).slice(0,8),16);}
function peak(x) {let p=0;for(const v of x)p=Math.max(p,Math.abs(v));return p;}
function wav(x) {
  const b=Buffer.alloc(44+2*x.length);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(SR,24); b.writeUInt32LE(SR*2,28); b.writeUInt16LE(2,32);
  b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(x.length*2,40);
  for (let i=0;i<x.length;i++){
    if(!Number.isFinite(x[i])||Math.abs(x[i])>=.999) throw Error('invalid or clipping output');
    const n=Math.round(32767*x[i]); b.writeInt16LE(n,44+2*i); x[i]=n/32768;
  }
  return b;
}
// Fixed-window energy proxy, not gated LUFS or listener-verified loudness.
// First-order 95Hz rolloff, mild presence shelf, always use identical slots.
function weight(x) {
  let lo=0,mid=0,energy=0;
  const a=1-Math.exp(-tau*95/SR),b=1-Math.exp(-tau*1750/SR);
  for (let i=0;i<x.length+1000;i++){
    const v=x[i]||0;lo+=a*(v-lo);const hp=v-lo;
    mid+=b*(hp-mid);const h=hp+.55*(hp-mid);energy+=h*h;
  }
  return Math.sqrt(energy);
}

const mode=(phase,trigger,emitter,priority,props={})=>({phase,trigger,emitter,priority,
  timing:trigger==='animation_marker'?'proposed':'event',...props});
const result=outcome=>mode('outcome','confirmed_result',outcome==='miss'?'source':'target','core',
  {outcome,dedupe:'castId+hitIndex'});
const step=mode('gesture','animation_marker','ground','secondary',{marker:'FootContact'});
const ui=mode('feedback','game_event','ui','core');
const catalog={
  hit:            [275,-5.5,'organic',result('hit'),'Hide slap / short chest / fiber'],
  heavy_hit:      [475,-4.5,'earth',result('hit'),'Crunch / broad fall / tumbling grit'],
  crit:           [360,-4.8,'organic',result('crit'),'Split crack / dense body / bright splinters'],
  block:          [385,-6,'mechanical',result('block'),'Hard stop / damped plate / short brass ring'],
  miss:           [330,-11,'air',result('miss'),'Air only: rise / soft crest / retreat'],
  ko:             [880,-5,'earth',result('ko'),'Collapse / downward bend / long settling debris'],
  whoosh:         [240,-12,'air',mode('gesture','animation_marker','source','secondary',{marker:'Swing'}),'Passing air; no outcome'],
  parry:          [510,-6.5,'metal',result('block'),'Small snap / bright bent ring / flute of air'],
  hit_ice:        [275,-5.5,'elemental',result('hit'),'Cold contact / short chest / crystal grains'],
  hit_pulse:      [275,-5.5,'electronic',result('hit'),'Relay / short chest / falling pulse'],
  ui_focus:       [155,-15,'felt',{...ui,priority:'secondary'},'Felt tick'],
  ui_confirm:     [420,-10,'porcelain',ui,'Rounded ascending pair'],
  ui_error:       [350,-11,'felt',ui,'Damped descending pair'],
  ui_reward:      [820,-10,'porcelain',ui,'Three ascending notes with an airy bloom'],
  step_gravel:    [280,-12,'earth',step,'Heel / toe pressure / scattered grains'],
  step_grass:     [300,-14,'organic',step,'Brush / sole / loose stems'],
  step_wood:      [290,-13,'wood',step,'Heel / board modes / toe'],
  landing:        [520,-7.5,'earth',mode('feedback','game_event','ground','secondary'),'Two soles / transfer of weight / loose dust'],
  ambience_forest:[6000,-18,'organic',mode('residue','game_event','source','decorative',{loop:true}),'Wind and canopy, periodic overlap, no bird calls'],
};

function render(id,n,seed,patch) {
  const [duration,peakDB]=catalog[id], loop=id==='ambience_forest';
  const rng=random(seed),u=(a,b)=>a+(b-a)*rng();
  const variant=(n-1)%3;
  // Variation slots change contour, relative material and pitch together.
  const pitch=[1,.930,1.086][variant]*u(.988,1.012)*2**((patch.semitones??0)/12);
  const stretch=[1,1.072,.927][variant]*u(.985,1.015)*(patch.stretch??1);
  const timbre=[1,.78,1.22][variant]*u(.94,1.06);
  const count=samples(duration*(patch.stretch??1)), extra=loop?samples(940):0;
  const mix=new Float64Array(count+extra),layers=new Map();
  const gains=Object.fromEntries(roles.map(k=>[k,gain(patch[k+'Db']??0)]));
  const factor=loop?1:stretch;
  function add(role,tag,at,len,amp,fn){
    const first=samples(at*factor), size=Math.min(mix.length-first,samples(len*factor));
    if(size<=1)return;
    const key=role+':'+tag;
    if(!layers.has(key))layers.set(key,{role,source:tag,offsetMs:round(first/48),voices:0,rights:'synth'});
    layers.get(key).voices++;
    for(let i=0;i<size;i++)mix[first+i]+=amp*gains[role]*fn(i/48/factor,i/size);
  }
  // Exponentially pitched transient or resonator with separate attack/release.
  function tone(r,at,f,end,bend,amp,decay,rise=1,phase=0,warble=0){
    let a=phase;
    add(r,'osc',at,decay*7+rise,amp,t=>{
      const inst=pitch*(end+(f-end)*Math.exp(-t/bend));
      a+=tau*inst/SR;
      return Math.sin(a+warble*Math.sin(a*2.076)*Math.exp(-t/58))*
        (1-Math.exp(-t/rise))*Math.exp(-t/decay);
    });
  }
  // Swept, band-limited white noise. The bandpass radius is independent of gain.
  function band(r,at,len,lo,hi,q,amp,crest=.08,fall=3.6){
    let x1=0,x2=0,y1=0,y2=0,b=0,c=0,d=0,i=0;
    add(r,'band noise',at,len,amp,(t,x)=>{
      if((i++&15)===0){
        const w=tau*Math.max(35,Math.min(13900,pitch*lo*(hi/lo)**x))/SR;
        const alpha=Math.sin(w)/(2*q);
        b=alpha/(1+alpha);c=2*Math.cos(w)/(1+alpha);d=(alpha-1)/(1+alpha);
      }
      const input=u(-1,1), val=b*(input-x2)+c*y1+d*y2;
      x2=x1;x1=input;y2=y1;y1=val;
      const e=crest===-1?1:x<crest ? Math.sin(1.570796*x/crest)**1.35 :
        Math.cos(1.570796*(x-crest)/(1-crest))**fall;
      return val*e/Math.sqrt(b);
    });
  }
  function grit(r,start,span,num,center,volume,maxLen) {
    for(let j=0;j<num;j++){
      const age=rng()**1.45,at=start+age*span,f=center*u(.4,1.9)*timbre;
      band(r,at,u(3,maxLen),f,f*u(.45,1.12),u(1.1,4),volume*u(.36,1)*(1-age*.76),.12,3.5);
    }
  }
  function chest(at,weight=1,level=1){
    tone(body,at,261/weight,85/weight,20,.83*level,41*weight,.9,0,.44);
    tone(body,at+.85,355/weight,169/weight,16,.39*level,30*weight,.9,.45,.75);
    band(body,at,115*weight,522/weight,121/weight,1.14,.53*level,.057,4.8);
    band(body,at+1.5,110*weight,970,407,1.22,.25*level,.032,4);
  }
  function snap(at,k=1){
    band(attack,at,20,4370*timbre,1390,.85,.63*k,.028,4.2);
    band(attack,at+2,31,1960*timbre,690,1.32,.43*k,.037,5.1);
    tone(attack,at,1620,314,2.7,.32*k,5.5,.14,0,1.1);
  }
  function chime(at,pitchHz,k,life,r=body){
    const root=pitchHz/pitch*u(.991,1.009)*2**((patch.semitones??0)/12);
    tone(r,at,1.032*root,root,9,.65*k,life,3.8);
    tone(r,at+1,2.012*root,2*root,9,.24*k,life*.53,4.6);
    tone(tail,at+1,3.94*root,3.97*root,24,.11*k*timbre,life*.43,2.3);
    band(attack,at,30,1100,625,2,.085*k,.18,2.5);
  }

  switch(id) {
    case 'hit': case 'heavy_hit': case 'crit': case 'hit_ice': case 'hit_pulse': {
      const heavy=id==='heavy_hit', crit=id==='crit';
      snap(0,heavy ? .86:1);
      chest(.3,heavy?1.49:1,heavy?1.24:1);
      band(tail,26,heavy?353:158,410,190,.68,heavy ? .235:.113,.12,3);
      if(heavy){
        tone(body,18,138,52,42,.82,105,7,0,.25);
        band(body,16,161,180,110,1.32,.33,.05,5);
        grit(tail,36,243,23,1300,.29,38);
      }else if(crit){
        const split=u(42,57);
        snap(split,.99);
        band(attack,split,48,6400,2800,1.3,.41,.05,4);
        tone(body,split,758,276,14,.49,29,1,0,.79);
        for (const f of [1607,2663,3775])tone(tail,split+u(1,9),f*.94,f,33,.095,65,2);
        grit(tail,split+7,118,14,2980,.14,23);
      }else if(id==='hit_ice'){
        for(let i=0;i<8;i++){
          const f=u(1580,6200),at=u(2,65);
          tone(tail,at,f*1.023,f,5,u(.05,.16),u(16,61),.7);
        }
        grit(tail,10,103,22,3760,.22,17);
      }else if(id==='hit_pulse'){
        tone(body,.3,1260,218,38,.54,57,1.3,0,2.2);
        tone(tail,32,2110,459,22,.16,50,3,0,1.7);
      }else grit(tail,11,79,11,1068,.181,23);
      break;
    }
    case 'block': case 'parry': {
      const reflect=id==='parry',s=reflect?1.35:1;
      band(attack,0,21,2920,945,.7,.7,.029,4);
      band(body,1,69,817,520,2.5,.47,.045,6.6);
      const plate=[[399,.37,40],[689,.35,67],[1146,.30,82],[1841,.24,49],[2393,.15,54],[4174,.088,22]];
      for(const [f,k,t] of plate){
        const note=f*s*u(.98,1.02);
        tone(f>700?tail:body,u(.1,1.5),note*(reflect ? .86:1.019),note,reflect?32:8,k,t*(reflect?1.45:1),.51);
      }
      if(reflect)band(tail,6,230,1770,6170,2,.102,.46,3);
      else grit(tail,14,44,6,2600,.106,12);
      break;
    }
    case 'miss': case 'whoosh': {
      // No contact generator in this branch. Energy arrives as a continuous swell.
      const soft=id==='miss',len=soft?310:223;
      band(attack,0,len,1610,331,.88,.42,soft ? .107:.378,2.3);
      band(body,6,len*.92,760,194,1.29,.61,.47,2.85);
      band(tail,len*.21,len*.69,2840*timbre,730,1.0,.26,.32,3);
      if(soft)band(tail,len*.32,len*.64,1490,478,6,.19,.33,2.8);
      break;
    }
    case 'ko':
      snap(0,.79);chest(0,1.38);
      tone(body,12,177,48,133,.78,167,13,0,1.12);
      band(body,16,447,624,127,2,.29,.13,2.9);
      tone(tail,121,264,64,131,.22,154,27,0,1);
      band(tail,148,524,538,162,.88,.184,.29,3.5);
      grit(tail,156,454,32,1060,.19,49);break;
    case 'ui_focus':
      // Keep one soft note; rotate the pitch center so hover variants are not clones.
      chime(0,[770,659.26,880][variant],.75,27);break;
    case 'ui_confirm':
      chime(0,659.26,.76,49);chime(78,987.77,.88,78);break;
    case 'ui_error':
      chime(0,391.99,1,37);chime(87,293.66,.89,44);
      band(tail,82,99,709,363,2,.07,.134,4);break;
    case 'ui_reward':
      chime(0,523.25,.71,94);chime(90,659.26,.77,115);chime(172,987.77,.79,151);
      band(tail,69,455,1320,3907,1.2,.031,.42,1.8);
      const halo=1318.5/pitch*2**((patch.semitones??0)/12);tone(tail,174,halo,halo,1,.074,179,32);break;
    case 'step_wood': case 'step_gravel': case 'step_grass': case 'landing': {
      const wood=id==='step_wood',grass=id==='step_grass',land=id==='landing';
      const toe=u(46,76);
      if(grass)band(attack,0,145,1665,2891,.86,.26,.31,3);
      for(const [at,k] of [[grass?13:0,1],[land?u(19,36):toe,.61]]){
        band(attack,at,35,797,477,.81,grass ? .12:.38*k,.1,3.4);
        band(body,at,land?183:112,270,104,1.13,.49*k,.14,3.7);
        tone(body,at,167,74,24,.41*k,land?61:31,3,0,.35);
        if(wood)for(const f of [211,351,716,954]){
          const note=f*u(.98,1.02);tone(tail,at,note,note*.986,11,.19*k,46,.71);
        }
      }
      if(grass){
        grit(tail,8,209,49,2470,.132,39);
        band(tail,38,190,4120,1370,1.22,.18,.35,2.8);
      }else if(wood)band(tail,toe,91,921,488,4,.11,.33,4);
      else grit(tail,1,land?319:159,land?42:28,1660,land ? .27:.35,30);
      if(land)band(tail,53,396,666,147,.91,.24,.187,2.91);
      break;
    }
    case 'ambience_forest': {
      // Wind bed, non-rhythmic canopy rustles. Overlap last section over the head.
      const len=mix.length/48;
      for(const [f1,f2,k,p] of [[147,191,.44,.4],[420,342,.26,.13],[1740,1240,.18,.71],[3560,4100,.084,.55]]){
        band(body,0,len,f1,f2,.75,k*.73,-1);
        band(body,0,len,f1,f2,.95,k*.65,p,.67);
      }
      for(let i=0;i<17;i++)band(tail,u(0,5380),u(630,1470),u(730,3400),u(336,3320),1.3,u(.022,.12),u(.22,.7),2.7);
      for(let i=0;i<extra;i++){
        const angle=Math.PI/2*i/extra;
        mix[i]=mix[count+i]*Math.cos(angle)+mix[i]*Math.sin(angle);
      }
      break;
    }
  }
  const x=mix.subarray(0,count);
  let low=0;const hp=1-Math.exp(-tau*34/SR);
  function hpSample(z){low+=hp*(z-low);return z-low;}
  if(loop)for(let i=count-4800;i<count;i++)hpSample(x[i]);
  for(let i=0;i<count;i++){
    const ramp=loop?1:Math.min(1,i/6,(count-1-i)/900);
    x[i]=Math.tanh(.93*hpSample(x[i]))*ramp;
  }
  const p=peak(x);if(p<1e-8)throw Error('silence '+id);
  const scale=gain(peakDB+(patch.trimDb??0))/p;
  for(let i=0;i<count;i++)x[i]*=scale;
  return {x,layers:[...layers.values()],pitchRatio:round(pitch),timeRatio:round(factor),color:round(timbre)};
}

function previews(out,lookup,seed) {
  const dir=path.join(out,'preview');fs.mkdirSync(dir);
  function reel(name,order,{slot=1000,matched=false,blind=false}={}){
    let pos=0;
    const parts=order.map(([id,n])=>{
      const x=lookup.get(id)[n-1];
      const time=pos;
      pos+=Math.max(samples(slot),x.length+samples(150));
      return {id,n,time,x,level:matched?1/weight(x):1};
    });
    const mix=new Float64Array(pos);
    for(const {x,time,level} of parts) for(let i=0;i<x.length;i++)mix[time+i]+=x[i]*level;
    const trim=gain(-4)/peak(mix);
    for(let i=0;i<mix.length;i++)mix[i]*=trim;
    fs.writeFileSync(path.join(dir,name+'.wav'),wav(mix),{flag:'wx'});
    const sheet=parts.map(({x,time,id,n},i)=>({trial:i+1,startMs:time/48,id,variant:n,
      weightedEnergyDb:round(db(weight(mix.subarray(time,time+x.length))))}));
    writeJSON(path.join(dir,name+(blind?'.key':'')+'.json'),{slotMs:slot,
      normalization:matched?'Equal frequency-weighted energy per slot; not LUFS, not a listening result.':'One common gain.',
      ...(blind?{status:'NOT_RUN',target:'8/10',choices:['hit','crit','block','miss']}:{}),sheet});
  }
  const ids=[...lookup.keys()];
  reel('showcase',ids.map(id=>[id,1]),{slot:820});
  const three=['hit','hit_ice','hit_pulse'];
  if(three.every(id=>lookup.has(id)))reel('materials-abc',three.map(id=>[id,1]),{matched:true});
  const four=['hit','crit','block','miss'];
  if(four.every(id=>lookup.has(id))){
    const rng=random(seedFor(seed,'blind',1));
    const shuffle=arr=>{
      for(let i=arr.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}
      return arr;
    };
    const labels=shuffle([...four,...four,...shuffle([...four]).slice(0,2)]),counts={};
    const order=labels.map(id=>[id,1+((counts[id]=(counts[id]||0)+1)-1)%lookup.get(id).length]);
    reel('blind-10',order,{matched:true,slot:1500,blind:true});
    reel('ab-normal-crit',[['hit',1],['crit',1]],{matched:true,slot:1100});
  }
}

function main() {
  const args=process.argv.slice(2), opts={};
  if(args.includes('--help')||args.length===0) {
    console.log('node scripts/forge-sfx.mjs --out <new-folder> [--seed 1701] [--variants 3] [--cues hit,crit] [--config <patch.json>] [--no-preview]\n'+Object.keys(catalog).join(', '));
    return;
  }
  while(args.length){
    const arg=args.shift();
    if(Object.hasOwn(opts,arg))throw Error('duplicate option '+arg);
    if(arg==='--no-preview'){opts[arg]=true;continue;}
    if(!['--out','--seed','--variants','--cues','--config'].includes(arg)||!args[0]||args[0].startsWith('--'))throw Error('invalid argument '+arg);
    opts[arg]=args.shift();
  }
  const out=opts['--out'],base=Number(opts['--seed']??1701),num=Number(opts['--variants']??3);
  if(!out)throw Error('--out must name a new directory');
  if(!Number.isInteger(base)||base<0||base>4294967295)throw Error('seed: unsigned 32-bit integer expected');
  if(!Number.isInteger(num)||num<1||num>12)throw Error('variants: 1..12');
  const ids=opts['--cues']?.split(',')??Object.keys(catalog);
  if(ids.some(id=>!Object.hasOwn(catalog,id))||new Set(ids).size!==ids.length)throw Error('unknown or repeated cue');
  const config=opts['--config']?JSON.parse(fs.readFileSync(opts['--config'],'utf8').replace(/^\uFEFF/,'')):{};
  const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
  const bounds={attackDb:[-40,10],bodyDb:[-40,10],tailDb:[-40,10],semitones:[-6,6],stretch:[.6,1.5],trimDb:[-24,2]};
  if(!record(config))throw Error('expected JSON object with cue ids');
  for(const [id,patch] of Object.entries(config)){
    if(!ids.includes(id)||!record(patch))throw Error('patch for unknown or unselected cue: '+id);
    for(const [k,v] of Object.entries(patch)){
      if(!Object.hasOwn(bounds,k)||!Number.isFinite(v)||v<bounds[k][0]||v>bounds[k][1])throw Error(id+' invalid patch value: '+k);
      if(id==='ambience_forest'&&['stretch','attackDb'].includes(k))throw Error('forest loop uses fixed duration and has no attack');
    }
  }
  fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});
  fs.mkdirSync(out); // no clobber, including concurrent renders
  fs.mkdirSync(path.join(out,'wav'));
  const doc={schemaVersion:1,project:'Game SFX Design | Forge',renderer:'forge-sfx/1.6.0',
    seed:base,config,format:'PCM16 mono 48000 Hz',rights:{synth:rights},cues:[]};
  const lookup=new Map();
  for(const id of ids){
    const [,,material,route,design]=catalog[id];
    const cue={id,...route,material,design,variants:[]};
    lookup.set(id,[]);
    for(let i=1;i<=num;i++){
      const seed=seedFor(base,id,i), file='wav/'+id+'_'+String(i).padStart(2,'0')+'.wav';
      const {x,...metadata}=render(id,i,seed,config[id]??{});
      const data=wav(x);fs.writeFileSync(path.join(out,file),data,{flag:'wx'});
      cue.variants.push({file,rights,seed,durationMs:round(x.length/48),peakDbfs:round(db(peak(x))),sha256:hash(data),...metadata});
      lookup.get(id).push(x);
    }
    doc.cues.push(cue);
  }
  writeJSON(path.join(out,'cues.json'),doc);
  if(!opts['--no-preview'])previews(out,lookup,base);
  console.log(JSON.stringify({seed:base,cues:ids.length,wavs:ids.length*num,manifest:path.join(out,'cues.json')}));
}
try{main();}catch(err){console.error('Forge:',err.message);process.exitCode=1;}

