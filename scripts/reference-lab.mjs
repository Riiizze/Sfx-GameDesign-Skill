#!/usr/bin/env node
// Reference-only fixtures. Node 18+, FFmpeg with libx264 + AAC, ffprobe.
// No download, third-party recording, project audio, engine or user save required.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const W=320,H=180,FPS=60,RATE=48000,N=96,SPF=RATE/FPS,TAU=2*Math.PI;
const examples=[
  {scene:'duel',contact:30,result:31,wind:5,release:18,x:221,y:86},
  {scene:'puzzle',contact:33,result:34,wind:7,release:22,x:167,y:91},
  {scene:'trail',contact:35,result:35,wind:8,release:17,x:142,y:128},
];
const minmax=x=>Math.max(0,Math.min(1,x));
const round=n=>+n.toFixed(2);
const at=frame=>round(1000*frame/FPS);
const db=n=>n>0?round(20*Math.log10(n)):null;
function run(bin,args,input) {
  const p=spawnSync(bin,['-v','error',...args],{input,maxBuffer:64*1024*1024,timeout:30000,windowsHide:true});
  if(p.error)throw p.error;
  if(p.status!==0)throw Error(bin+' failed: '+p.stderr.toString().slice(0,500));
  return p.stdout;
}

// Small stylized scenes. Two visible witnesses: yellow contact spark and mint outcome badge.
// All A/B pairs share the same pixels before encoding. No imported graphics or fonts.
function frames({scene,contact,result,wind,release,x,y}) {
  const full=Buffer.alloc(W*H*3*N);
  const sky=0x0b1324,blue=0x182e49,ice=0x66dff6,mint=0x5af6b2,amber=0xffcc55,slate=0x335578,coral=0xf27962;
  function rect(x0,y0,w,h,c) {
    const a=Math.max(0,Math.round(x0)),b=Math.max(0,Math.round(y0));
    const A=Math.min(W,Math.round(x0+w)),B=Math.min(H,Math.round(y0+h));
    if(A<=a||B<=b)return;
    const pixel=Buffer.from([c>>>16,c>>>8&255,c&255]);
    for(let j=b;j<B;j++) frame.fill(pixel,(j*W+a)*3,(j*W+A)*3);
  }
  function disk(x,y,r,c) {
    for(let j=-r;j<=r;j++){
      const d=Math.floor(Math.sqrt(r*r-j*j));
      rect(x-d,y+j,2*d+1,1,c);
    }
  }
  const glyph={D:'65556',U:'55557',E:'74647',L:'44447',P:'75744',Z:'71247',T:'72222',R:'75655',A:'25755',I:'72227'};
  let frame;
  for (let f=0;f<N;f++) {
    frame=full.subarray(f*W*H*3,(f+1)*W*H*3);
    const dt=f-contact,u=minmax((f-release)/(contact-release)),v=minmax((f-wind)/(release-wind));
    rect(0,0,W,H,sky);
    for(let j=0;j<26;j++) rect(10+(j*47)%305,32+(j*119)%106,2,2,blue);
    if(scene==='duel') {
      rect(26,125,268,3,slate); rect(227,57,28,58,blue);
      const pos=220+Math.round(10*Math.max(0,Math.sin((f-result)*Math.PI/17)))*(f>=result&&dt<19?1:0);
      rect(pos,59,9,54,coral);rect(pos+9,68,7,36,0xb83e5b);
      const orb=54-v*18+u*u*168-minmax(dt/25)*56;
      for(let k=3;k>0;k--)rect(orb-19-k*13*u,85-k*3,10,3,slate);
      disk(orb,86,16,0x097698);disk(orb,86,10,ice);disk(orb-3,83,4,0xb3eaff);
      for(let k=0;k<5;k++)rect(226+k*10,44,8,4,k<3||f<result?coral:blue);
    } else if(scene==='puzzle') {
      const pos=x-9;
      for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){
        rect(pos+k*35-16,y+j*35-16,32,32,blue);rect(pos+k*35-14,y+j*35-14,28,28,j||k?0x32456c:sky);
        if(k||j)disk(pos+k*35,y+j*35,4,j===k?0xc598fe:0x5673ba);
      }
      const tile=pos-(1-u)*(1-u)*(105+5*v);
      rect(tile-13,y-13,26,26,f<result?ice:mint); rect(tile-8,y-8,16,16,0x046d88);disk(tile,y,4,ice);
    } else {
      disk(255,58,15,0x56b1b9); disk(248,50,14,sky);
      for(let j=0;j<6;j++){
        const base=83+21*Math.sin(j*7.4);
        for(let k=0;k<12;k++)rect(j*62-3*k,base+k*5,5+k*6,80-k*5,0x143442);
      }
      rect(0,130,320,32,0x225865);rect(0,130,320,4,0x71bbbc);
      rect(0,68,89,110,0x184650);rect(0,68,89,3,0x71bbbc);
      const p=minmax(dt/20), px=72-5*v+75*u+64*p, py=68+62*u*u-10*Math.sin(Math.PI*p);
      rect(px-9,py-22+4*(1-u)*v,17,17,0x7e6bcb);rect(px-4,py-18+4*(1-u)*v,12,5,ice);
      rect(px-8,py-6,14,6,0x9987df);
      if(f>=55&&f<61) rect(203,124,7,5,mint);
    }
    if(dt>=0&&dt<21) {
      for(let k=0;k<9;k++) {
        const r=11+32*Math.sqrt(dt/21), ang=TAU*k/9+.3;
        rect(x+Math.cos(ang)*r,y+Math.sin(ang)*r*.75,4-dt/6,4-dt/6,dt<7?amber:coral);
      }
    }
    if(dt>=0&&dt<4){rect(x-12,y-3,25,7,amber);rect(x-3,y-12,7,25,amber);}
    rect(0,0,W,30,0x111f37);
    for(const [k,ch] of [...scene.toUpperCase()].entries())for(const [j,row] of [...glyph[ch]].entries())
      for(let a=0;a<3;a++)if(Number(row)&(4>>a))rect(15+k*12+a*3,8+j*3,3,3,ice);
    rect(250,12,30,6,f<wind?slate:f<release?ice:0x097698);
    rect(288,10,12,11,f>=result?mint:slate);
    rect(0,157,320,23,sky);rect(15,168,290,2,slate);rect(15,168,290*f/(N-1),2,ice);
    for(const k of [wind,release,contact]) rect(15+290*k/(N-1),164,2,10,slate);
    rect(14+290*f/(N-1),164,3,10,ice);
  }
  return full;
}

function pcm({scene,result,release},version) {
  const mix=new Float64Array(SPF*N);
  function layer(frame,sec,fn,seed=517) {
    let z=seed,s=0;
    for(let i=0;i<Math.round(sec*RATE);i++) {
      z=(Math.imul(z,1664525)+1013904223)>>>0;
      const n=z/2147483648-1;
      s=.78*s+.22*n;
      const t=i/RATE;
      mix[frame*SPF+i]+=fn(t,t/sec,n,s)*Math.min(1,t*1400,(sec-t)*350);
    }
  }
  const osc=(hz,t)=>Math.sin(TAU*hz*t);
  if(scene==='duel') {
    layer(release,.147,(t,u,n,s)=>Math.sin(u*Math.PI)**1.5*(s*.59+osc(360-420*t,t)*.045));
    layer(result+(version==='A'?10:0),.335,(t,u,n,s)=>
      (.39*n+.58*s)*Math.exp(-t*85)+.56*Math.exp(-t*14)*Math.sin(TAU*(82*t+1.6*(1-Math.exp(-t*70)))));
  } else if(scene==='puzzle') {
    layer(7,.084,t=>Math.exp(-37*t)*.19*osc(494,t));
    const snap=t=>Math.exp(-25*t)*(.37*osc(740,t)+.21*osc(1108,t));
    layer(result,.105,snap);
    if(version==='A')layer(result+10,.105,snap);
  } else {
    layer(release,.112,(t,u,n,s)=>s*.27*Math.sin(Math.PI*u));
    layer(result,.152,(t,u,n,s)=>Math.exp(-t*23)*(.42*osc(117,t)+.86*s));
    // Same head and initial 80 ms. Only the decay time of the granular bed changes.
    layer(result+1,.62,(t,u,n,s)=>s*.71*Math.min(1,t*38)*Math.exp(-Math.max(0,t-.08)/(version==='A'?.24:.036)),3327);
    layer(55,.097,(t,u,n,s)=>Math.exp(-t*37)*(.48*s+.18*osc(290,t)),417);
  }
  const out=Buffer.alloc(mix.length*2);
  mix.forEach((s,i)=>{s*=.65;assert.ok(Math.abs(s)<.95,'unexpected clipping');out.writeInt16LE(Math.round(s*32767),2*i)});
  return out;
}
function encode(video,spec,version,file) {
  const scratch=file+'.raw';
  writeFileSync(scratch,pcm(spec,version),{flag:'wx'});
  try {
    run('ffmpeg',['-n','-f','rawvideo','-pix_fmt','rgb24','-s',W+'x'+H,'-r',String(FPS),'-i','pipe:0',
      '-f','s16le','-ar',String(RATE),'-ac','1','-i',scratch,
      '-map','0:v:0','-map','1:a:0','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-threads:v','1',
      '-c:a','aac','-b:a','128k','-movflags','+faststart',file],video);
  } finally {unlinkSync(scratch);}
}

function inspect(file) {
  const probe=JSON.parse(run('ffprobe',['-select_streams','v:0','-show_entries','frame=best_effort_timestamp_time','-of','json',file]));
  const pts=probe.frames.map(x=>round(1000*Number(x.best_effort_timestamp_time)));
  assert.equal(pts.length,N);
  assert.ok(pts.every((t,i)=>Math.abs(t-at(i))<=.02));
  const video=run('ffmpeg',['-i',file,'-map','0:v:0','-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);
  assert.equal(video.length,N*W*H*3);
  function first(x,y,match) {
    const f=pts.findIndex((_,f)=>{
      const p=3*(f*W*H+y*W+x);
      return match(video[p],video[p+1],video[p+2]);
    });
    assert.ok(f>=0,'witness missing');
    return {frame:f,ms:pts[f],previousMs:pts[f-1]};
  }
  // Search all pixels for the first yellow flash; do NOT search only at the master time.
  const contact=pts.findIndex((_,f)=>{
    for(let i=(f*H+30)*W*3;i<(f*H+155)*W*3;i+=3)
      if(video[i]>220 && video[i+1]>165 && video[i+2]<120)return true;
    return false;
  });
  assert.ok(contact>0);
  const result=first(293,15,(r,g,b)=>r<140 && g>202 && b>130);
  const raw=run('ffmpeg',['-i',file,'-map','0:a:0','-ar','48000','-ac','1','-f','s16le','pipe:1']);
  assert.ok(raw.length>=N*SPF*2);
  const data=Float64Array.from({length:N*SPF},(_,i)=>raw.readInt16LE(i*2)/32768);
  function rms(fromMs,toMs) {
    const start=Math.round(48*fromMs),end=Math.round(48*toMs);
    let sum=0;
    for(let n=start;n<end;n++)sum+=data[n]**2;
    return Math.sqrt(sum/(end-start));
  }
  // Immutable detector for these fixtures; not a semantic audio classifier.
  const regions=[];
  for(let t=0;t<at(N);t+=2) {
    if(rms(t,t+2)<10**(-36/20)) continue;
    const prev=regions.at(-1);
    if(!prev||t-prev.endMs>32) regions.push({startMs:t,endMs:t+2});
    else prev.endMs=t+2;
  }
  const open=regions.filter(r=>r.startMs>=pts[contact]-3);
  assert.ok(open.length);
  return {frames:pts.length,contactSpark:{frame:contact,ms:pts[contact],previousMs:pts[contact-1]},resultBadge:result,
    regions,firstAttackMinusBadgeMs:round(open[0].startMs-result.ms),postContactRegions:open.length,
    beforeStepDbfs:db(rms(840,900)),stepWindowDbfs:db(rms(918,944)),videoPixelHash:createHash('sha256').update(video).digest('hex')};
}

function lab(dir,render) {
  if(render)mkdirSync(dir,{recursive:false});
  const report={source:'Original procedural scenes + synthesis; no samples, stock media or fonts.',
    fps:FPS,referenceRate:RATE,detector:'AAC decoded mono; 2 ms RMS >= -36 dBFS; merge gaps <= 32 ms. Witnesses: first yellow spark and mint status indicator.',
    clips:[]};
  for(const spec of examples) {
    const video=render?frames(spec):null;
    const [A,B]=['A','B'].map(version=>{
      const name=spec.scene+'-'+version+'.mp4', file=join(dir,name);
      if(render)encode(video,spec,version,file);
      const observed=inspect(file);
      const master={windMs:at(spec.wind),releaseMs:at(spec.release),contactMs:at(spec.contact),confirmedMs:at(spec.result),
        audioCueMs:[at(spec.result+(spec.scene==='duel'&&version==='A'?10:0))]};
      if(spec.scene==='puzzle'&&version==='A')master.audioCueMs.push(at(spec.result+10));
      if(spec.scene==='trail')master.nextStepMs=at(55);
      assert.equal(observed.contactSpark.frame,spec.contact);
      assert.equal(observed.resultBadge.frame,spec.result);
      if(version==='B')assert.ok(Math.abs(observed.firstAttackMinusBadgeMs)<1000/FPS);
      report.clips.push({name,master,observed});
      return observed;
    });
    assert.equal(A.videoPixelHash,B.videoPixelHash,'A/B pixels differ');
    if(spec.scene==='duel')assert.ok(A.firstAttackMinusBadgeMs>145);
    if(spec.scene==='puzzle'){assert.equal(A.postContactRegions,2);assert.equal(B.postContactRegions,1);}
    if(spec.scene==='trail')assert.ok(A.beforeStepDbfs!=null && B.beforeStepDbfs!=null && A.beforeStepDbfs-B.beforeStepDbfs>20);
  }
  if(render)writeFileSync(join(dir,'evidence.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  for (const {name,observed:r} of report.clips)console.log(name,'Δ badge',r.firstAttackMinusBadgeMs,'ms | RMS regions',r.regions.map(i=>i.startMs+'..'+i.endMs).join(', '),name.startsWith('trail')?'| pre-step '+r.beforeStepDbfs+' dBFS, step '+r.stepWindowDbfs+' dBFS':'');
}

const [command,folder,...extra]=process.argv.slice(2);
if(!['render','check'].includes(command)||extra.length||(command==='render'&&!folder)){
  console.error('Usage: node scripts/reference-lab.mjs render <new-directory> | check [directory]');
  process.exitCode=2;
} else {
  const dir=folder?resolve(folder):fileURLToPath(new URL('../assets/reference-lab/',import.meta.url));
  lab(dir,command==='render');
}
