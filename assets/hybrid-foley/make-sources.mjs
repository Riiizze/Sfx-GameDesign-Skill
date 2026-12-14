#!/usr/bin/env node
// Recreate the bundled original synthetic source takes (not microphone recordings).
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const dest=process.argv[2];
if(!dest){console.error('Usage: node assets/hybrid-foley/make-sources.mjs <new-directory>');process.exit(2);}
const TAU=2*Math.PI;
function take(kind,rate,channels,bits,seed){
  let z=seed; const rng=()=>{z^=z<<13;z^=z>>>17;z^=z<<5;return (z>>>0)/4294967296;};
  const n=Math.round(rate*.41), x=new Float64Array(n);
  function add(t,len,a,func){
    const begin=Math.round(t*rate),count=Math.round(len*rate);
    for(let i=0;i<count&&begin+i<n;i++)x[begin+i]+=a*func(i/rate,i/count);
  }
  function noise(t,len,low,high,g,decay,power){
    const L=1-Math.exp(-TAU*low/rate),H=1-Math.exp(-TAU*high/rate);
    let a=0,b=0;
    add(t,len,g,(s,x)=>{
      const v=rng()*2-1;a+=L*(v-a);b+=H*(v-b);
      return (b-a)*Math.sin(Math.PI*x)**power*Math.exp(-decay*x);
    });
  }
  if(kind==='gravel'){
    for(const [t,str] of [[.027,1],[.111,.62]]){
      for(let i=0;i<32;i++){
        const u=rng()**1.8;
        noise(t+u*.13,.005+rng()*.016,480+rng()*1400,2800+rng()*4400,str*(.38-.28*u),3,1.15);
      }
    }
  }else if(kind==='board'){
    for(const [t,str] of [[.026,1],[.118,.56]]){
      for(const [j,hz] of [143,261,407,879,1164].entries()){
        add(t+.0007*j,.177,str*(.41/(1+j*.54)),(s,u)=>Math.sin(TAU*hz*s)*Math.min(1,u*55)*Math.exp(-(j*.8+6)*u));
      }
      noise(t,.031,570,2450,str*.51,4,.7);
      noise(t+.020,.153,120,1700,str*.14,3,.86);
    }
  }else if(kind==='cloth'){
    for(const [t,z] of [[.018,1],[.082,.69],[.125,.53]])noise(t,.185,185,3100,z*.43,2.1,2.2);
    for(let i=0;i<15;i++)noise(.04+rng()*.18,.018+rng()*.026,590,2700,rng()*.17,3,1.8);
  }
  const p=x.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
  const width=bits/8,b=Buffer.alloc(44+n*channels*width);
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(rate,24);
  b.writeUInt32LE(rate*width*channels,28);b.writeUInt16LE(width*channels,32);b.writeUInt16LE(bits,34);
  b.write('data',36);b.writeUInt32LE(b.length-44,40);
  for(let i=0;i<n;i++)for(let c=0;c<channels;c++){
    const v=c?(.92*x[i]+.04*(x[i-4]??0)):x[i];
    b.writeIntLE(Math.round(v/p*.54*(2**(bits-1)-1)),44+(i*channels+c)*width,width);
  }
  return b;
}
fs.mkdirSync(dest);
const list=[
  ['gravel',44100,2,24,20261], ['board',48000,1,16,10133], ['cloth',32000,1,16,802]
];
for(const [id,...params] of list){
  const b=take(id,...params);fs.writeFileSync(path.join(dest,id+'.wav'),b,{flag:'wx'});
  console.log(id,createHash('sha256').update(b).digest('hex'));
}

