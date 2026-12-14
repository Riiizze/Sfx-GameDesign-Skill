#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {GROUPS} from './v3-review-core.mjs';
const [base,out,revision,...extra]=process.argv.slice(2);
if(!base||!out||extra.length){console.error('node scripts/build-v3-listening.mjs <baseline.json> <new.html> [revision.json]');process.exit(2);}
const want=new Set(Object.values(GROUPS).flat());
let bytes=0;
function load(file){
 const real=fs.realpathSync(file),root=path.dirname(real),m=JSON.parse(fs.readFileSync(real,'utf8'));
 if(m.schemaVersion!==1||!Array.isArray(m.cues))throw Error('Expected manifest schemaVersion 1');
 const result={}, digest=createHash('sha256');
 for(const c of m.cues)if(want.has(c.id)){
   if(Object.hasOwn(result,c.id)||!c.variants?.length)throw Error('Duplicate or missing variants: '+c.id);
   result[c.id]=c.variants.slice(0,3).map(v=>{
     if(typeof v.file!=='string'||!v.file.endsWith('.wav')||path.isAbsolute(v.file)||/^[a-z]:/i.test(v.file)||typeof v.rights!=='string'||!v.rights.trim())throw Error('Missing WAV path/source rights');
     const resolved=fs.realpathSync(path.resolve(root,v.file)),relative=path.relative(root,resolved);
     if(relative.startsWith('..'+path.sep)||relative==='..'||!relative||path.isAbsolute(relative))throw Error('WAV outside pack');
     const s=fs.statSync(resolved);
     bytes+=s.size;if(!s.isFile()||bytes>8*1024*1024)throw Error('Listening pack exceeds 8 MiB or input not a file');
     const b=fs.readFileSync(resolved);
     if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE')throw Error('Not WAV '+relative);
     digest.update(JSON.stringify({cue:c.id,variant:v.file})).update(b);
     return {wav:b.toString('base64'),rights:v.rights,file:relative};
   });
 }
 if(!Object.values(GROUPS).some(ids=>ids.every(id=>result[id])))throw Error('Need at least one complete group of four cues');
 return {cues:result,contentSha256:digest.digest('hex')};
}
const packs={baseline:load(base),revision:revision?load(revision):null};
const html=fs.readFileSync(new URL('../assets/v3-listening.template.html',import.meta.url),'utf8');
const style=fs.readFileSync(new URL('../assets/v3-review.css',import.meta.url),'utf8');
const core=fs.readFileSync(new URL('./v3-review-core.mjs',import.meta.url),'utf8').replace(/^export /gm,'');
fs.writeFileSync(out,html.replace('@@STYLE@@',()=>style).replace('@@CODE@@',()=>core).replace('@@DATA@@',()=>JSON.stringify(packs).replaceAll('<','\\u003c')),{flag:'wx'});
console.log(JSON.stringify({out,bytes,editions:revision?2:1}));
