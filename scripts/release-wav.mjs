
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
export const digest = b => createHash('sha256').update(b).digest('hex');
export const db = a => a>0 ? Math.round(20*Math.log10(a)*1000)/1000 : null;
export const textJSON = v => JSON.stringify(v,null,2)+'\n';
export function bounded(root,rel){
  if(typeof rel!=='string'||!rel||rel.includes('\\')||rel.includes(':')||
    rel.split('/').some(x=>!x||x==='.'||x==='..'||/[\x00-\x1f]/.test(x)))throw Error('invalid relative path '+rel);
  const rootAbs=fs.realpathSync(root), dst=fs.realpathSync(path.join(rootAbs,rel)), local=path.relative(rootAbs,dst);
  if(!local||local==='..'||local.startsWith('..'+path.sep)||path.isAbsolute(local))
    throw Error('path escapes root: '+rel);
  if(!fs.statSync(dst).isFile())throw Error('not a regular file: '+rel);
  return dst;
}
export function wav(file){
  const size=fs.statSync(file).size;
  if(size<44||size>32*1024*1024)throw Error('PCM bytes outside [44,32 MiB]');
  const b=fs.readFileSync(file);
  if(b.toString('ascii',0,4)!=='RIFF'||b.readUInt32LE(4)!==b.length-8||b.toString('ascii',8,12)!=='WAVE')throw Error('invalid RIFF');
  let fmt, data;
  for(let i=12;i<b.length;){
    if(i+8>b.length)throw Error('truncated chunk header');
    const tag=b.toString('ascii',i,i+4), len=b.readUInt32LE(i+4), end=i+8+len;
    if(end+(len%2)>b.length)throw Error('truncated chunk or pad');
    if(tag==='fmt '){if(fmt)throw Error('multiple fmt chunks');fmt=b.subarray(i+8,end);}
    if(tag==='data'){if(data)throw Error('multiple data chunks');data=b.subarray(i+8,end);}
    i=end+len%2;
  }
  if(!fmt||fmt.length<16||!data?.length)throw Error('missing format/data');
  const channels=fmt.readUInt16LE(2),sampleRate=fmt.readUInt32LE(4),align=fmt.readUInt16LE(12),bits=fmt.readUInt16LE(14);
  const width=bits/8, full=2**(bits-1);
  if(fmt.readUInt16LE(0)!==1||![1,2].includes(channels)||![16,24].includes(bits)||
    sampleRate!==48000||align!==width*channels||fmt.readUInt32LE(8)!==sampleRate*align||data.length%align)
    throw Error('expected PCM16/24, mono/stereo, 48 kHz');
  const frames=data.length/align;
  const a=Array.from({length:channels},()=>new Float32Array(frames));
  let peak=0,clip=0,maxInsideStep=0,wrap=0,largestSeamRatio=0;
  for(let c=0;c<channels;c++){
    let prev=0, step=0;
    for(let i=0;i<frames;i++){
      const v=data.readIntLE(i*align+c*width,width), s=v/full;
      if(v===-full||v===full-1)clip++;
      peak=Math.max(peak,Math.abs(s));if(i)step=Math.max(step,Math.abs(s-prev));prev=s;
      a[c][i]=s;
    }
    const w=Math.abs(a[c][0]-prev);
    wrap=Math.max(wrap,w);maxInsideStep=Math.max(maxInsideStep,step);
    largestSeamRatio=Math.max(largestSeamRatio,w/Math.max(2/full,step));
  }
  return {a,sha256:digest(b),frames,channels,sampleRate,bits,peak,peakDbfs:db(peak),clip,maxInsideStep,wrap,largestSeamRatio};
}
export function encodePCM(a){
  const channels=a.length, frames=a[0]?.length;
  if(![1,2].includes(channels)||!frames||!a.every(x=>x.length===frames))throw Error('channel length mismatch');
  const b=Buffer.alloc(44+channels*frames*2);
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);
  b.writeUInt32LE(48000,24);b.writeUInt32LE(96000*channels,28);b.writeUInt16LE(channels*2,32);
  b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);
  for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){
    const x=a[c][i];
    if(!Number.isFinite(x)||Math.abs(x)>=1)throw Error('refusing to hard clip render');
    b.writeInt16LE(Math.round(x*32766),44+(i*channels+c)*2);
  }
  return b;
}

