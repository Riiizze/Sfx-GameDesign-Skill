import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {CastTimeline} from './sfx-timeline.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const fmt='PCM16 mono 48000 Hz';
const rate=48000;
const hash=b=>createHash('sha256').update(b).digest('hex');
const load=async p=>JSON.parse(await readFile(p,'utf8'));
const fail=(p,m)=>{if(!p)throw Error(m);};
export function route(scene,cues) {
  let previous=-1;
  const casts=new Map(), seen=new Set(), accepted=[], suppressed=[];
  const outcomeSheet={schemaVersion:1,timelineVersion:1,cues:[...cues.values()].filter(q=>q.phase==='outcome'&&q.trigger==='confirmed_result'&&q.id===q.outcome&&['hit','crit','block','miss','ko'].includes(q.outcome)).map(q=>({
    id:q.id,beat:'contact',phase:q.phase,trigger:q.trigger,timing:q.timing,emitter:q.emitter,priority:q.priority,outcome:q.outcome,dedupe:q.dedupe
  }))};
  for(const e of scene.events) {
    fail(Number.isFinite(e.at)&&e.at>=previous&&e.at>=0&&e.at<scene.durationMs,'Invalid event time');
    fail(typeof e.key==='string'&&e.key.trim()&&['game','result','marker','visual'].includes(e.type),'Invalid event type/key'); previous=e.at;
    if(e.type==='visual'){suppressed.push({...e,reason:'visual-only'});continue;}
    let id=e.cue;
    if(e.type==='result'){
      if(!casts.has(e.key)) casts.set(e.key,new CastTimeline(outcomeSheet,{sourceId:'demo',castId:e.key}));
      const command=casts.get(e.key).result({castId:e.key,sourceId:'demo',authority:e.authority,targetId:e.target,outcome:e.outcome,hitIndex:e.index});
      if(!command.length){suppressed.push({...e,reason:e.authority==='confirmed'?'duplicate-or-invalid':'not-confirmed'});continue;}
      id=command[0].id;
    } else {
      const expect=cues.get(id)?.trigger;
      const allowed=e.type==='game'?['game_event','continuous']:['animation_marker'];
      fail(allowed.includes(expect),'Wrong cue phase: '+id);
      if(e.type==='marker')fail(cues.get(id).marker===e.marker, 'Wrong animation marker: '+id);
      const k=e.type+'|'+e.key;
      if(seen.has(k)){suppressed.push({...e,reason:'duplicate'});continue;}
      seen.add(k);
    }
    const q=cues.get(id), ordinal=e.variant ?? 1, gainDb=e.gainDb ?? 0;
    fail(q&&Number.isInteger(ordinal)&&ordinal>0&&ordinal<=q.variants.length&&Number.isFinite(gainDb)&&gainDb<=0&&gainDb>=-80,'Invalid cue variant/gain');
    accepted.push({id,at:e.at,ordinal,gainDb,key:e.key,...(e.type==='result'?{target:e.target,index:e.index}:{})});
  }
  return {accepted,suppressed};
}
function pcm(b) {
  fail(b.length>44&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE','Not a WAV');
  let ok=false, data;
  for(let a=12; a+8<=b.length;){
    const id=b.toString('ascii',a,a+4), size=b.readUInt32LE(a+4), start=a+8;
    fail(start+size<=b.length,'Truncated WAV');
    if(id==='fmt '){fail(size>=16,'Truncated fmt');ok=b.readUInt16LE(start)===1&&b.readUInt16LE(start+2)===1&&b.readUInt32LE(start+4)===rate&&b.readUInt16LE(start+14)===16;}
    if(id==='data') data=b.subarray(start,start+size);
    a=start+size+(size%2);
  }
  fail(ok&&data&&data.length%2===0,'Expected '+fmt);
  return data;
}
function encode(signal) {
  const b=Buffer.alloc(44+signal.length*2);
  b.write('RIFF',0); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);
  b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);
  for(let i=0;i<signal.length;i++) b.writeInt16LE(Math.round(signal[i]*32767),44+i*2);
  return b;
}
export async function runDemo(out){
  const gold=join(root,'assets','golden');
  const {cues:list}=await load(join(gold,'cues.json')), {scenes}=await load(join(root,'assets','production-v30','scenes.json'));
  const cues=new Map(list.map(q=>[q.id,q]));
  await mkdir(out); // One run writes only to a new output directory.
  for(const scene of scenes) {
    const trace=route(scene,cues);
    fail(JSON.stringify(trace.accepted.map(x=>x.id))===JSON.stringify(scene.expect),'Scene event regression: '+scene.id);
    const mix=new Float64Array(scene.durationMs*rate/1000);
    const use=new Set();
    for(const e of trace.accepted) {
      use.add(e.id);
      const variant=cues.get(e.id).variants[e.ordinal-1];
      fail(/^wav\/[a-z0-9_]+\.wav$/.test(variant.file),'Unexpected fixture path');
      const buf=await readFile(join(gold,variant.file));
      fail(hash(buf)===variant.sha256,'Fixture WAV changed');
      const clip=pcm(buf), start=Math.round(e.at*rate/1000), gain=10**(e.gainDb/20);
      for(let i=0, n=Math.min(mix.length-start,clip.length/2); i<n; i++) mix[start+i]+=clip.readInt16LE(i*2)/32768*gain;
    }
    // 35 ms end fade prevents cutting the bed with a click. No peak normalization.
    const fade=Math.round(rate*.035);
    for(let j=0;j<fade;j++)mix[mix.length-fade+j]*=(fade-1-j)/(fade-1);
    let peak=0;for(const v of mix)peak=Math.max(peak,Math.abs(v));
    fail(peak>0&&peak<1,'Silent/clipping mix: '+scene.id);
    const wav=encode(mix);
    const sheet={schemaVersion:1,project:scene.title,format:fmt,scope:'original demo audio from baseline golden pack',cues:list.filter(q=>use.has(q.id))};
    if(scene.id==='action'){
      const events=scene.events.filter(e=>e.type==='result'||e.type==='marker')
        .map(e=>({kind:e.type,sourceId:'demo',castId:e.key,atMs:e.at,
          ...(e.type==='marker'?{marker:e.marker}:{authority:e.authority,targetId:e.target,hitIndex:e.index,outcome:e.outcome})}));
      await writeFile(join(out,'action.review-log.json'),JSON.stringify({
        reviewLogVersion:1,clock:'Synthetic production scene; zero is the start of action.wav',events
      },null,2)+'\n');
    }
    await writeFile(join(out,scene.id+'.wav'),wav);
    await writeFile(join(out,scene.id+'.json'),JSON.stringify({
      scene:scene.id, title:scene.title, brief:scene.brief, durationMs:scene.durationMs,
      ...trace, cueSheet:sheet, wavSha256:hash(wav), samplePeakDbfs:20*Math.log10(peak),
      verification:'Offline mono PCM; not measured loudness, output latency, or listener readability.'
    },null,2)+'\n');
  }
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try { fail(process.argv.length===3,'Usage: node scripts/render-production-v30.mjs <new-output-directory>'); await runDemo(resolve(process.argv[2])); }
  catch(e){ console.error(e.message);process.exitCode=1; }
}
