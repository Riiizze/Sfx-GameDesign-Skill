#!/usr/bin/env node
// Offline reference mixer, not an engine profiler. Standard Node modules only.
import {mkdirSync, writeFileSync, readFileSync, realpathSync, statSync} from 'node:fs';
import {join, dirname, relative, sep, isAbsolute, resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const rate=48000, tau=2*Math.PI, n=ms=>Math.round(ms*rate/1000);
const clip=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clip(x)**2*(3-2*clip(x));
const sine=(f,t)=>Math.sin(tau*f*t);
const rnd=(x,k=3)=>Number(x.toFixed(k));
const db=x=>x>0 ? rnd(20*Math.log10(x)):null;
const blank=len=>new Float64Array(len);
const zeros=len=>[blank(len),blank(len)];
const mono=([L,R])=>L.map((x,i)=>(x+R[i])/2);
const peak=a=>a.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
const json=x=>JSON.stringify(x,null,2)+'\n';
const hash=b=>createHash('sha256').update(b).digest('hex');
const checks=[];
function check(name,value) {
  if (!value) throw Error('FAIL '+name);
  checks.push(name);
}
const near=(a,b,e=1e-7)=>Math.abs(a-b)<e;
const rank={core:3,secondary:2,decorative:1};
const VCAP=6, TTL=1500;

// Distance and x/right in listener-relative normalized units, not engine units.
export function gains({emitter,distance=0,pan=0},width=.85){
  if(!['ui','source','target','ground'].includes(emitter) || ![distance,pan,width].every(Number.isFinite)
      || distance<0 || width<0 || width>1) throw Error('invalid placement');
  const ui=emitter==='ui', g=ui?1:1-smooth((distance-1)/11);
  const t=(1+(ui?0:width*Math.max(-1,Math.min(1,pan))))*Math.PI/4;
  return [g*Math.cos(t),g*Math.sin(t)];
}
function level(s) {
  if(!Number.isFinite(s))throw Error('invalid slider');
  return clip(s)**2;
}
function mixGain(bus,options={}){
  return level(options.master??1)*level(options[bus]??1);
}
function priority(a,b){
  return rank[b.priority]-rank[a.priority] || Number(b.local)-Number(a.local)
      || b.level-a.level || a.started-b.started || (a.key<b.key?-1:a.key>b.key?1:0);
}
// The reference uses unique event keys AFTER gameplay resolves the target/hit.
// Expire distinct event identities independently from voice lifetimes.
class Bank {
  voices=[]; seen=new Map(); last=-Infinity; retired=0; maxActive=0; maxSeen=0;
  advance(now) {
    if(!Number.isFinite(now)||now<this.last) throw Error('clock must advance');
    this.last=now;
    for(const [key,expiry] of this.seen) if(expiry<=now)this.seen.delete(key);
    const before=this.voices.length;
    this.voices=this.voices.filter(v=>v.until>now);
    this.retired+=before-this.voices.length;
  }
  trigger(e,now,options={}){
    this.advance(now);
    if(!Object.hasOwn(rank,e.priority)||!e.key||!Number.isFinite(e.duration)||e.duration<=0)
      throw Error('invalid voice');
    if(this.seen.has(e.key))return {state:'duplicate'};
    const [l,r]=gains(e,options.mono ? 0 : .85), amplitude=Math.hypot(l,r)*mixGain(e.bus,options);
    this.seen.set(e.key,now+Math.max(TTL,e.duration));
    this.maxSeen=Math.max(this.maxSeen,this.seen.size);
    const essential=e.priority==='core';
    if(essential && !e.label)throw Error('missing accessible label');
    // Fallbacks represent a UI callback contract, not an engine UI implementation.
    const note=essential?{label:e.label,direction:e.emitter==='ui'?'ui':e.pan<-.25?'left':e.pan>.25?'right':'center'}:null;
    if(!amplitude)return {state:'inaudible',note};
    const unavailable=e.asset!=='ready';
    if(unavailable && (!essential||!e.backupReady))return {state:'unavailable',note};
    const v={...e,level:amplitude,started:now,until:now+e.duration,backup:unavailable};
    const shortlist=[...this.voices,v].sort(priority);
    const displaced=shortlist.length>VCAP?shortlist.pop():null;
    if(displaced===v)return {state:'budget',note};
    if(displaced)this.retired++;
    this.voices=shortlist;
    this.maxActive=Math.max(this.maxActive,this.voices.length);
    return {state:unavailable?'backup':'play',note,displaced:displaced?.key,
      displacedNote:displaced?.priority==='core'?displaced.label:null};
  }
}
function request(i,key='event'+i){
  if(!i)return {key,priority:'core',label:'Confirmed',bus:'ui',emitter:'ui',local:true,
    distance:99,pan:1,asset:'ready',duration:325};
  return {key,priority:i%3===0?'secondary':'decorative',bus:'world',emitter:'source',
    local:false,pan:(i%2?-1:1)*(.15+.11*(i%8)),distance:1+i*.64,asset:'ready',duration:480};
}
function stress(count){
  const bank=new Bank(), cycles=100;
  let admitted=0, suppressed=0, stolen=0, duplicateSuppressed=0, core=0;
  for(let cycle=0;cycle<cycles;cycle++){
    const now=cycle*500;
    // Worst arrival order: the local confirmation comes last.
    for(let i=count-1;i>=0;i--){
      const req=request(i,cycle+':'+i), out=bank.trigger(req,now);
      if(out.state==='play'){admitted++;if(!i)core++;}
      else if(out.state==='budget')suppressed++;
      if(out.displaced)stolen++;
      if(bank.trigger(req,now).state==='duplicate')duplicateSuppressed++;
    }
  }
  const voices=bank.voices.map(v=>v.key);
  bank.advance(cycles*500+TTL);
  check(count+':voice budget',bank.maxActive===Math.min(count,VCAP));
  check(count+':core play once per epoch',core===cycles&&duplicateSuppressed===cycles*count);
  check(count+':all nonselected counted',stolen+suppressed===cycles*Math.max(count-VCAP,0));
  check(count+':drained',bank.seen.size===0 && !bank.voices.length && admitted===bank.retired);
  check(count+':bounded event window',bank.maxSeen<=3*count);
  return {emitters:count,cycles,admitted,core,duplicateSuppressed,stolen,suppressed,peakVoices:bank.maxActive,
    peakKeys:bank.maxSeen,finalSelection:voices,afterDrain:{voices:bank.voices.length,keys:bank.seen.size}};
}

function tests(){
  const [l,r]=gains(request(0));
  check('2D bypass distance and pan',near(l,r)&&near(Math.hypot(l,r),1));
  const distances=[0,1,3,6,9,11,12,20], rolloff=distances.map(d=>Math.hypot(...gains({...request(1),distance:d})));
  check('3D monotonic + cutoff',near(rolloff[0],1)&&near(rolloff[1],1)&&rolloff[6]===0&&rolloff[7]===0
    &&rolloff.slice(2,7).every((x,i)=>x<rolloff[i+1]));
  const g=gains({...request(1),pan:-.75}), h=gains({...request(1),pan:.75});
  check('mirror pan',g[0]>g[1]&&near(g[0],h[1])&&near(g[1],h[0]));
  const narrow=gains({...request(1),pan:.75},0);
  check('mono center',near(...narrow));
  const b=new Bank();
  const statuses=['failed','timeout','missing','pending'], fallback=[];
  for(const [i,status] of statuses.entries()){
    const e={...request(0,status),asset:status,backupReady:i%2===1};
    const out=b.trigger(e,100*i),late=b.trigger({...e,asset:'ready'},100*i+40);
    check(status+':fallback once',out.state===(e.backupReady?'backup':'unavailable')&&
      out.note?.label===e.label&&late.state==='duplicate');
    fallback.push({asset:status,result:out,late:late.state});
  }
  check('no decoration fallback',b.trigger({...request(1),asset:'failed',backupReady:true},400).note===null);
  const muted=b.trigger({...request(0,'muted'),asset:'missing',backupReady:true},410,{master:0});
  check('muted backup silent, information retained',muted.state==='inaudible'&&muted.note?.label==='Confirmed');
  const directional=b.trigger({...request(1,'warn'),priority:'core',label:'Door opened',pan:-.8},500,{world:0});
  check('direction without sound',directional.note?.direction==='left' && directional.note?.label==='Door opened');
  check('inaudible discarded', b.trigger({...request(1,'distant'),distance:12},510).state==='inaudible');
  b.advance(2500);
  check('failure paths cleaned',!b.seen.size && !b.voices.length);
  const overflow=new Bank();
  for(let i=0;i<VCAP;i++)overflow.trigger(request(0,'core'+i),0);
  const o=overflow.trigger({...request(0,'remote'),local:false},1);
  check('all core overflow not silent loss',o.state==='budget'&&o.note?.label==='Confirmed');
  check('decoration cannot displace core',overflow.trigger(request(2),2).state==='budget');
  const same=new Bank();
  const distinct=['cast:1:A','cast:1:B','cast:2:A'].map(k=>same.trigger(request(0,k),0).state);
  check('distinct target and multi-hit',distinct.every(x=>x==='play')&&same.voices.length===3);
  return {distanceGain:distances.map((d,i)=>[d,rnd(rolloff[i])]),fallback,muted,directional,overflow:o};
}

// Smooth tapered original synthesis, no samples or external source files.
function chip(t){
  if(t<0||t>=.325)return 0;
  const e=(u,k)=>u<=0?0:smooth(u/.002)*Math.exp(-u*k);
  const tone=(u,f)=>sine(f,u)+.27*sine(2.02*f,u)+.12*sine(3*f,u);
  return .25*(tone(t,660)*e(t,20)+.78*tone(t-.078,990)*e(t-.078,17))*smooth((.325-t)/.025);
}
function sparkle(t){
  return t<0||t>.26?0:.22*(sine(384,t)+.4*sine(1152,t)+.19*sine(960,t))
    *smooth(t/.004)*Math.exp(-17*t)*smooth((.26-t)/.02);
}
function texture(t,i){
  const f=268+41*i;
  return .085*(sine(f,t)+.37*sine(1.98*f,t)+.19*sine(3.42*f,t))*
    smooth(t/.012)*smooth((.48-t)/.1)*Math.exp(-3*t)*(.75+.25*sine(3,t));
}
function bed(t,j){
  // Integer harmonics guarantee the 1 s loop phase wraps. Endpoint excluded.
  const base=j?131:110;
  return .029*(sine(base,t)+.4*sine(2*base+1,t)+.34*sine(3*base,t)+.14*sine(5*base+7,t))
    *(.75+.25*sine(1,t));
}
function seam(a){
  let step=0;
  for(let i=1;i<a.length;i++)step=Math.max(step,Math.abs(a[i]-a[i-1]));
  const wrap=Math.abs(a[0]-a[a.length-1]);
  return {maxInside:rnd(step,7),wrap:rnd(wrap,7),pass:wrap<=1.2*step+1/32768};
}
function seamTests(){
  const a=blank(rate).map((_,i)=>bed(i/rate,0)), b=blank(rate).map((_,i)=>bed(i/rate,1));
  const broken=a.map((x,i)=>x+.13*i/a.length);
  const results=[seam(a),seam(b),seam(broken)];
  check('two periodic beds seamless probe',results[0].pass&&results[1].pass);
  check('detect injected loop discontinuity',!results[2].pass);
  const x=blank(3*rate).map((_,i)=>{
    const angle=smooth((i/rate-1.25)/.5)*Math.PI/2;
    return a[i%rate]*Math.cos(angle)+b[i%rate]*Math.sin(angle);
  });
  const windows=[];
  for(let i=0;i<x.length;i+=n(25))windows.push(rms(x.subarray(i,i+n(25))));
  const maxDelta=x.reduce((m,v,i)=>i?Math.max(m,Math.abs(v-x[i-1])):0,0);
  check('zone transition not silent or discontinuous',Math.min(...windows)>.004&&maxDelta<.005);
  return {zoneA:results[0],zoneB:results[1],negativeControl:results[2],
    transitionMin25msRmsDbfs:db(Math.min(...windows)),transitionMaxStep:rnd(maxDelta,7)};
}
function add([L,R],sample,i,[l,r]){L[i]+=sample*l;R[i]+=sample*r;}
function sum(...stems){return stems[0].map((s,c)=>s.map((_,i)=>stems.reduce((v,t)=>v+t[c][i],0)));}
function scale(stem,k){return stem.map(s=>s.map(v=>v*k));}
function mix(stems,opt={}){
  return sum(...Object.entries(stems).map(([bus,stem])=>scale(stem,mixGain(bus,opt))));
}
function flatDiff(a,b){return Math.max(...a.map((s,c)=>peak(s.map((x,i)=>x-b[c][i]))));}
function busTests(stems){
  const buses=Object.keys(stems),rows=[];
  for(const name of buses){
    const others=Object.entries(stems).filter(([b])=>b!==name).map(([,x])=>x);
    const residual=sum(...others), p=[];
    for(const x of [0,.25,.5,.75,1]){
      const m=mix(stems,{[name]:x});
      const expected=sum(residual,scale(stems[name],x*x));
      const d=flatDiff(m,expected);
      p.push({slider:x,gain:x*x,maxError:d.toExponential(2)});
      if(d>1e-12)throw Error('bus bleed on '+name);
    }
    check('independent mute and slider '+name,p.length===5&&peak(mono(stems[name]))>.001);
    rows.push({bus:name,tests:p});
  }
  check('master mute',mix(stems,{master:0}).every(s=>peak(s)===0));
  check('slider clamp',level(-1)===0 && level(10)===1);
  return rows;
}

function pcm([L,R]) {
  if(L.length!==R.length)throw Error('channel length mismatch');
  const b=Buffer.alloc(44+4*L.length);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);
  b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32);
  b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);
  for(let i=0;i<L.length;i++){
    if(!Number.isFinite(L[i]+R[i])||Math.max(Math.abs(L[i]),Math.abs(R[i]))>=.9999)throw Error('invalid or clipped mix');
    b.writeInt16LE(Math.round(L[i]*32767),44+4*i);
    b.writeInt16LE(Math.round(R[i]*32767),46+4*i);
  }
  return b;
}
function decodeProbe(b){
  return [0,1].map(c=>blank((b.length-44)/4).map((_,i)=>b.readInt16LE(44+4*i+2*c)/32768));
}
// Two first-order filters, not a physical phone response or a loudness model.
function small(a){
  let bass=0,y=0;
  const c=1-Math.exp(-tau*240/rate),d=1-Math.exp(-tau*4800/rate);
  return a.map(x=>{bass+=c*(x-bass);y+=d*(x-bass-y);return y;});
}
function timing(a,startMs){
  const p=peak(a), threshold=p*.1;
  if(!p)throw Error('timing needs non-silent stem');
  const index=a.findIndex(x=>Math.abs(x)>=threshold);
  return {markerMs:startMs,onsetFrame:index,offsetMs:rnd((index-n(startMs))*1000/rate)};
}
function margin(cue,rest,pos,ms=100){
  const region=a=>a.subarray(n(pos),n(pos+ms));
  const ratio=(a,b)=>db(rms(region(a))/Math.max(1e-10,rms(region(b))));
  const a=mono(cue),b=mono(rest);
  return {monoDb:ratio(a,b),bandProxyDb:ratio(small(a),small(b))};
}
function percentile(xs,p){return xs.slice().sort((a,b)=>a-b)[Math.ceil(p*xs.length)-1];}
function probe(){
  const frames=n(4900);
  const stems={ui:zeros(frames),world:zeros(frames),ambience:zeros(frames)};
  const events=[], scenes=[];
  for(let i=0;i<frames;i++){
    const t=i/rate, angle=smooth((t-2.05)/.6)*Math.PI/2;
    const under=(bed(t,0)*Math.cos(angle)+bed(t,1)*Math.sin(angle))*smooth(t/.05)*smooth((4.9-t)/.19);
    add(stems.ambience,under,i,[.8,.8]);
  }
  for(const [pos,pan] of [[100,-1],[500,0],[900,1]]){
    const pair=gains({...request(1),distance:1,pan});
    for(let i=0;i<n(260);i++)add(stems.world,sparkle(i/rate),n(pos)+i,pair);
    const [l,r]=stems.world.map(c=>rms(c.subarray(n(pos),n(pos+260))));
    check('position '+pan,pan<0?l>3*r:pan>0?r>3*l:near(l,r));
  }
  // 12 raw and 12 managed have the same cue and timebase but different secondary policies.
  for(const [start,count,managed] of [[1500,1,true],[2400,4,true],[3300,12,false],[4300,12,true]]){
    const bank=new Bank();
    const sources=Array.from({length:count},(_,i)=>request(count-1-i));
    for(const e of sources)bank.trigger(e,0);
    const active=managed?bank.voices:sources;
    for(const e of active){
      const i=Number(e.key.slice(5)),pan=gains(e);
      for(let k=0;k<n(e.duration);k++){
        const t=k/rate;
        const duck=managed?1-.58*smooth(t/.012)*smooth((.31-t)/.13):1;
        const v=i?texture(t,i)*duck:chip(t);
        add(stems[e.bus],v,n(start)+k,pan);
      }
    }
    events.push({markerMs:start,emitters:count,played:active.length,managed});
  }
  const wav=pcm(mix(stems)), decoded=decodeProbe(wav);
  const core=decodeProbe(pcm(stems.ui));
  const rest=decodeProbe(pcm(sum(stems.world,stems.ambience)));
  for(const ev of events){
    const pos=ev.markerMs;
    const a=mono(core).subarray(n(pos-50),n(pos+405));
    const t=timing(a,50); t.markerMs=pos; t.onsetFrame+=n(pos-50);
    const m=margin(core,rest,pos);
    const segment=decoded.map(s=>s.subarray(n(pos),n(pos+500)));
    const p=db(Math.max(...segment.map(peak)));
    check('timing '+pos,Math.abs(t.offsetMs)<=1000/60);
    check('peak '+pos,p!==null&&p<=-1);
    if(ev.managed)check('energy margin '+pos,m.monoDb>=3&&m.bandProxyDb>=3);
    scenes.push({...ev,...t,...m,peakDbfs:p});
  }
  check('managed 12 improves foreground ratio',scenes[3].monoDb>scenes[2].monoDb+3);
  const offsets=scenes.map(s=>Math.abs(s.offsetMs));
  const delayControl=timing(blank(n(140)).map((_,i)=>chip(i/rate-.09)),50);
  check('detect late negative control',delayControl.offsetMs>1000/60);
  const maxPeak=Math.max(...decoded.map(peak));
  check('no sample clip in decoded probe',maxPeak>0&&maxPeak<.89);
  return {wav,results:{sha256:hash(wav),durationMs:frames*1000/rate,peakDbfs:db(maxPeak),channels:2,
    testTiming:{metric:'first crossing of -20 dB relative to local abs peak of decoded, isolated mono cue',
      samples:offsets.length,p50AbsMs:percentile(offsets,.5),p95AbsMs:percentile(offsets,.95),
      worstAbsMs:Math.max(...offsets),lateNegativeControl:delayControl},
    scenes,independentBuses:busTests(stems)}};
}

function manifest(){
  return {schemaVersion:1,project:'Offline Spatial QA',cues:[{id:'spatial_probe',phase:'feedback',
    trigger:'game_event',emitter:'ui',priority:'secondary',timing:'event',
    variants:[{file:'spatial-probe.wav',rights:'Original procedural synthesis by spatial-qa.mjs: oscillators, envelopes and mixing only; no third-party recordings. Stereo diagnostic, not a gameplay one-shot.'}]}]};
}
function traceTests(){
  const demo={device:'synthetic',settings:'fixture',clock:'ms',method:'generated',mode:'local',hz:60,
    events:[{id:'a',markerMs:500},{id:'b',markerMs:700}],
    observations:[{id:'a',onsetMs:485},{id:'b',onsetMs:701}]};
  const ok=trace(demo);
  check('trace early vs late',ok.integrity&&ok.timingWithinOneFrame&&ok.p95AbsMs===15&&ok.rows[0].offsetMs===-15);
  const late={...demo,observations:[{id:'a',onsetMs:530},{id:'b',onsetMs:701}]};
  check('trace over one frame',!trace(late).timingWithinOneFrame);
  const remote=trace({...late,mode:'multiplayer'});
  check('network separate',remote.p95AbsMs===30&&remote.timingWithinOneFrame===null);
  const bad=trace({...demo,observations:[demo.observations[0],demo.observations[0],{id:'ghost',onsetMs:990}]});
  check('trace duplicate, missing, false positive',!bad.integrity&&bad.duplicate[0]==='a'&&bad.missing[0]==='b'&&bad.extra[0]==='ghost');
}
function report(){
  traceTests();
  const testsRun=tests(), load=[1,4,12].map(stress), seams=seamTests(), p=probe();
  return {wav:p.wav,results:{mode:'offline PCM measurements + simulated routing (no device run)',
    host:{os:process.platform,cpuArchitecture:process.arch,node:process.version},
    settings:{sampleRate:rate,bits:16,voiceBudget:VCAP,identityWindowMs:TTL,frameRateTarget:60,
      energyMarginTargetDb:3,rawDbWindowMs:100,smallSpeakerProxyHz:[240,4800],width:.85},
    limits:['Not measured: device or network latency, runtime CPU/memory, crackles on codec loop, human recognition, headphone/mobile listening.',
      'Voice budget excludes the continuously rendered ambient bed. 12-raw intentionally bypasses it for comparison.',
      'Peak is sample peak, not intersample true peak. Relative RMS is not intelligibility. Voice cleanup is logical, not engine memory.'],
    load,seams,routing:testsRun,probe:p.results,passed:checks.length,checks}};
}
// Measured traces must share a timebase. Missing/extra IDs invalidate a pass.
// Absolute audio-onset time is the observed transient, not a Play() call.
function trace(doc){
  const finite=x=>Number.isFinite(x)&&x>=0;
  for(const k of ['device','settings','method','clock'])if(typeof doc[k]!=='string'||!doc[k].trim())throw Error('missing '+k);
  if(!['offline','local','multiplayer'].includes(doc.mode)||!finite(doc.hz)||doc.hz===0
    ||!Array.isArray(doc.events)||!doc.events.length||!Array.isArray(doc.observations))throw Error('invalid trace');
  const expected=new Map(), actual=new Map();
  for(const s of doc.events){
    if(typeof s.id!=='string'||!s.id.trim()||expected.has(s.id)||!finite(s.markerMs))throw Error('invalid or duplicate expected event');
    expected.set(s.id,s.markerMs);
  }
  const duplicate=[],extra=[];
  for(const s of doc.observations){
    if(typeof s.id!=='string'||!s.id.trim()||!finite(s.onsetMs))throw Error('invalid observation');
    if(!expected.has(s.id))extra.push(s.id);
    else if(actual.has(s.id))duplicate.push(s.id);
    else actual.set(s.id,s.onsetMs);
  }
  const missing=[],rows=[];
  for(const [id,markerMs] of expected){
    if(!actual.has(id)){missing.push(id);continue;}
    rows.push({id,markerMs,onsetMs:actual.get(id),offsetMs:actual.get(id)-markerMs});
  }
  const a=rows.map(r=>Math.abs(r.offsetMs)), frame=1000/doc.hz;
  const timing=doc.mode==='multiplayer'?null:a.length>0&&a.every(v=>v<=frame);
  const integrity=!(missing.length+extra.length+duplicate.length);
  return {mode:doc.mode,device:doc.device,settings:doc.settings,clock:doc.clock,method:doc.method,
    source:'caller-provided observations; device and clock not independently verified',
    hz:doc.hz,frameMs:frame,rows,duplicate,extra,missing,integrity,timingWithinOneFrame:timing,
    p50AbsMs:a.length?percentile(a,.5):null,p95AbsMs:a.length?percentile(a,.95):null,
    maxAbsMs:a.length?Math.max(...a):null};
}
// Additional integration test for the forge's mono PCM16/48 kHz masters.
// Validate paths independently. Do not follow symlinks outside the given pack.
function golden(file){
  const path=realpathSync(file),base=dirname(path);
  const source=JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
  if(source.schemaVersion!==1 || !Array.isArray(source.cues))throw Error('use the forge schemaVersion 1 manifest');
  const cache=new Map(), hashes={};
  function get(id,index=0){
    const key=id+':'+index;
    if(cache.has(key))return cache.get(key);
    const v=source.cues.find(c=>c.id===id)?.variants?.[index];
    if(!v||!v.rights?.trim()||typeof v.file!=='string')throw Error('expected credited variant '+key);
    const name=v.file.replaceAll('\\','/');
    if(!/^[\w./-]+\.wav$/i.test(name)||name.startsWith('/')||name.split('/').includes('..'))
      throw Error('invalid relative filename');
    const full=realpathSync(join(base,name)),rel=relative(base,full),s=statSync(full);
    if(rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel)||!s.isFile()||s.size>4*1024*1024)
      throw Error('invalid source or exceeds 4 MiB per file');
    const buf=readFileSync(full);
    if(buf.length<46||buf.toString('ascii',0,4)!=='RIFF'||buf.toString('ascii',8,16)!=='WAVEfmt '||
        buf.readUInt32LE(4)+8!==buf.length||buf.readUInt32LE(16)!==16||buf.readUInt16LE(20)!==1||
        buf.readUInt16LE(22)!==1||buf.readUInt32LE(24)!==rate||buf.readUInt16LE(32)!==2||
        buf.readUInt16LE(34)!==16||buf.toString('ascii',36,40)!=='data'||
        buf.readUInt32LE(40)+44!==buf.length||buf.length%2)throw Error(key+': expected forge mono PCM16/48k simple WAV');
    const a=blank((buf.length-44)/2).map((_,i)=>buf.readInt16LE(44+i*2)/32768);
    if(!peak(a))throw Error(key+': silent master');
    cache.set(key,a);hashes[key]=hash(buf);return a;
  }
  const attack=['hit','crit','block','miss'], bedA=get('ambience_forest'), bedB=get('ambience_forest',1);
  // Render, then subtract two controlled stems for the same 100 ms window.
  // Global master is fixed; NO silent normalization or clipping of failures.
  const results=[];
  for(const [j,id] of [...attack,'step_gravel','step_wood','step_grass','landing','ui_confirm','ui_error'].entries()){
    const cue=get(id),duration=n(750),dry=zeros(duration),rest=zeros(duration);
    const pos=150, channels=id.startsWith('ui_')?gains(request(0)):gains({...request(1),distance:1,pan:.35});
    const coreGain=id.startsWith('step_') ? .44 : .36;
    for(let i=0;i<duration;i++){
      const x=i-n(pos), u=smooth((i-n(70))/n(300))*Math.PI/2;
      const bedVal=Math.cos(u)*bedA[(i+j*n(220))%bedA.length]+Math.sin(u)*bedB[(i+j*n(220))%bedB.length];
      add(rest,bedVal*.055,i,[.8,.8]);
      if(x>=0&&x<cue.length)add(dry,cue[x]*coreGain,i,channels);
    }
    // Mixed crowd: semantically independent gestures or footsteps, not extra outcomes.
    const competing=id.startsWith('ui_')?'ui_focus':id.startsWith('step_')||id==='landing'?'step_wood':'whoosh';
    for(let i=0;i<5;i++){
      const layer=get(competing,i%3);
      const pan=gains({...request(i+1),distance:2+i*.7});
      for(let k=0;k<layer.length&&k+n(80+i*18)<duration;k++)
        add(rest,.032*layer[k],k+n(80+i*18),pan);
    }
    const mixPCM=decodeProbe(pcm(sum(dry,rest))), fg=decodeProbe(pcm(dry));
    const m=margin(fg,decodeProbe(pcm(rest)),pos), p=db(Math.max(...mixPCM.map(peak)));
    const t=timing(mono(fg),pos);
    results.push({id,competing,coreGain,...m,peakDbfs:p,...t,marginAtRisk:m.monoDb<3||m.bandProxyDb<3});
    check('real overlap: '+id,p!==null&&p<=-1);
  }
  const sumPeaks=[1,4,12].map(k=>({emitters:k,
    coherentWorstCaseDbfs:db(peak(get('hit'))*k)}));
  // Identical focused-index updates are throttled; actual commits bypass this gate.
  let next=-Infinity,focus=0,confirm=0,error=0,discarded=0;
  const b=new Bank();
  for(let i=0;i<100;i++){
    const ms=i*25;
    if(ms>=next){b.trigger({...request(0,'focus:'+i),priority:'decorative',duration:140},ms);focus++;next=ms+80;}
    else discarded++;
    if(i%10===5){
      const label=i%20===5?'Confirm':'Error';
      const out=b.trigger({...request(0,'commit:'+i),label},ms);
      if(out.state==='play'){if(label==='Confirm')confirm++;else error++;}
    }
  }
  b.advance(6000);
  check('100 simulated UI changes: no dropped commits',confirm===5&&error===5&&focus===25&&discarded===75&&!b.seen.size&&!b.voices.length);
  const seams=[seam(bedA),seam(bedB),seam(get('ambience_forest',2))];
  const oneShots=[];
  for(const id of [...attack,'heavy_hit','ko','whoosh','parry','hit_ice','hit_pulse','ui_focus','ui_confirm','ui_error','ui_reward','step_gravel','step_grass','step_wood','landing']){
    for(let i=0;i<3;i++)oneShots.push({id,variation:i+1,...timing(get(id,i),0)});
  }
  const abs=oneShots.map(t=>Math.abs(t.offsetMs));
  const sync={threshold:'first sample at 10% of each file peak, assuming cue scheduled at its marker; no runtime latency',
    samples:abs.length,p50AbsMs:percentile(abs,.5),p95AbsMs:percentile(abs,.95),worstAbsMs:Math.max(...abs),
    overOneFrame60Hz:oneShots.filter(t=>Math.abs(t.offsetMs)>1000/60),oneShots};
  check('three loop boundary checks',seams.every(s=>s.pass));
  check('foreground RMS in 10 windows',results.every(x=>!x.marginAtRisk));
  return {mode:'offline overlap using forge masters, UI policy simulation',
    host:{os:process.platform,cpuArchitecture:process.arch,node:process.version},
    conditions:'First variation of each foreground cue, mono16 source 48 kHz, 750 ms window; bed A/B at .055 plus five texture voices at .032 each, stereo decay/pan. No limiter or normalization. Probe gain is NOT a production setting.',
    caution:'Relative 100 ms RMS only; check marked risks by ear. Coherent peaks are counterfactual, not written. File onset from isolated foreground, not runtime playback.',
    hashes,results,sumPeaks,seams,sync,simulatedUI:{focus,discarded,confirm,error},passed:checks.length,checks};
}

function main(argv){
  if(argv.length===2&&argv[0]==='--pack'){
    const r=golden(argv[1]);
    process.stdout.write(json(r));
    if(r.sync.overOneFrame60Hz.length)process.exitCode=1;
    return;
  }
  if(argv.length===2&&argv[0]==='--trace'){
    const r=trace(JSON.parse(readFileSync(argv[1],'utf8').replace(/^\uFEFF/,'')));
    process.stdout.write(json(r));if(!r.integrity||r.timingWithinOneFrame===false)process.exitCode=1;
    return;
  }
  if(argv.length&&!(argv.length===2&&argv[0]==='--out'&&argv[1].trim())){
    console.error('Usage: node scripts/spatial-qa.mjs [--out fresh-directory | --trace capture.json | --pack golden/cues.json]');process.exitCode=2;return;
  }
  const {results,wav}=report();
  if(argv.length){
    mkdirSync(argv[1]); // new directory only; avoid modifying previous evidence
    for(const [name,content] of [['spatial-probe.wav',wav],['manifest.json',json(manifest())],['results.json',json(results)]])
      writeFileSync(join(argv[1],name),content,{flag:'wx'});
  }
  process.stdout.write(json(results));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
}
