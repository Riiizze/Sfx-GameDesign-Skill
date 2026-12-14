#!/usr/bin/env node
// Evidence near a user-observed transition. Not an automatic gameplay or listening verdict.
import { spawnSync } from 'node:child_process';
import { realpathSync, statSync } from 'node:fs';
import { extname } from 'node:path';

function probe(file,centerMs,gateDb) {
  const path=realpathSync(file);
  if(!statSync(path).isFile()||!['.mp4','.mov','.webm','.mkv','.avi','.wav','.flac','.mp3','.ogg'].includes(extname(path).toLowerCase()))
    throw Error('Use a local video/audio file, not a playlist, URL or directory.');
  const inputs=['-v','error','-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm,avi,ogg,wav,flac,mp3'];
  function capture(bin,...args) {
    const p=spawnSync(bin,[...inputs,...args],{maxBuffer:24*1024*1024,timeout:45000,windowsHide:true});
    if(p.error)throw p.error;
    if(p.status!==0)throw Error(bin+': '+p.stderr.toString().slice(0,300));
    return p.stdout;
  }
  const meta=JSON.parse(capture('ffprobe','-read_intervals','%+30','-show_entries',
    'stream=index,codec_type,sample_rate:frame=stream_index,best_effort_timestamp_time,nb_samples','-of','json',path));
  const video=meta.streams.find(s=>s.codec_type==='video'),audio=meta.streams.find(s=>s.codec_type==='audio');
  const rows=s=>(meta.frames||[]).filter(f=>f.stream_index===s?.index);
  const v=rows(video),a=rows(audio);
  const ts=f=>Number(f?.best_effort_timestamp_time)*1000;
  const start=Math.min(...[ts(v[0]),ts(a[0])].filter(Number.isFinite));
  if(!Number.isFinite(start))throw Error('No timestamped frames. Do not infer synchronization.');
  const round=n=>Number.isFinite(n)?+n.toFixed(2):null;
  const report={centerMs,originPtsMs:round(start),frames:null,audio:null,warnings:[]};
  const pts=v.map(f=>ts(f)-start);
  let nearest=-1;
  for (let i=0;i<pts.length;i++) if(Number.isFinite(pts[i])&&(nearest<0||Math.abs(pts[i]-centerMs)<Math.abs(pts[nearest]-centerMs)))nearest=i;
  if(nearest>=0) {
    report.frames=[];
    for(let i=Math.max(0,nearest-2);i<=Math.min(nearest+2,pts.length-1);i++)
      report.frames.push({frame:i,ms:round(pts[i]),nextDeltaMs:round(pts[i+1]-pts[i])});
    if(centerMs>pts.at(-1)+100)report.warnings.push('Center after video window; showing last frames only.');
  } else report.warnings.push('No timestamped video. Visual contact not measured.');
  if(!a.length) {report.warnings.push('No audio track in window. Do not infer a sound.');return report;}
  const raw=capture('ffmpeg','-nostdin','-i',path,'-map','0:a:0','-t','30','-ar','48000','-ac','1','-f','f32le','pipe:1');
  const rate=+audio.sample_rate;
  const broken=!Number.isFinite(ts(a[0]))||!Number.isFinite(rate)||a.some((f,i)=>i>0&&
    (!Number.isFinite(ts(f))||!Number.isFinite(+a[i-1].nb_samples)||Math.abs(ts(f)-ts(a[i-1])-1000*a[i-1].nb_samples/rate)>2));
  if(broken)report.warnings.push('Audio PTS discontinuous/unknown. Audio times are relative to decoded audio only, not comparable to video.');
  const offset=broken?0:ts(a[0])-start;
  const from=Math.max(0,Math.floor((centerMs-500-offset)/2)*96),to=Math.min(raw.length/4,Math.ceil((centerMs+500-offset)/2)*96);
  const regions=[], rms20=[];
  const db=power=>power>0?round(10*Math.log10(power)):null;
  let bucket=0, count=0;
  if(to<=from)report.warnings.push('No decoded audio in the selected window.');
  for(let i=from;i<to;i+=96) {
    const n=Math.min(96,to-i), ms=offset+i/48;
    let sum=0;
    for(let k=i;k<i+n;k++) {const f=raw.readFloatLE(k*4);if(!Number.isFinite(f))throw Error('Nonfinite sample');sum+=f*f;}
    bucket+=sum; count+=n;
    if(count>=960||i+n>=to) {
      rms20.push([round(ms+(n-count)/48),db(bucket/count)]);
      bucket=0;count=0;
    }
    if(sum/n<10**(gateDb/10))continue;
    const prev=regions.at(-1);
    if(!prev||ms-prev.endMs>32.01)regions.push({startMs:round(ms),endMs:round(ms+n/48)});
    else prev.endMs=round(ms+n/48);
  }
  report.audio={basis:broken?'audio-only':'media',gateDbfs:gateDb,windowMs:2,mergeGapMs:32,regions,
    rms20ms_startMs_dbfs:rms20,description:'Mono downmix; null RMS = digital silence. Regions may be truncated by the ±500ms window. Not a perceptual test.'};
  return report;
}
const [file,ms,threshold='-36',...extra]=process.argv.slice(2);
if(!file||!(+ms>=0&&+ms<30000&&+threshold>=-100&&+threshold<=0)||extra.length) {
  console.error('Usage: node scripts/reference-probe.mjs <local-file> <centerMs 0..29999> [gateDbfs -100..0]');
  process.exitCode=2;
} else {
  try{console.log(JSON.stringify(probe(file,+ms,+threshold),null,2));}
  catch(err){console.error(err.message);process.exitCode=1;}
}
