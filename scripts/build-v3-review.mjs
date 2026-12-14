#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const [output,root,...extra]=process.argv.slice(2);
if(!output||extra.length){console.error('node scripts/build-v3-review.mjs <new.html> [skill-directory-with-v2-fixtures]');process.exit(2);}
const here=(rel)=>fs.readFileSync(new URL(rel,import.meta.url),'utf8');
const assets=root?path.join(root,'assets'):new URL('../assets/',import.meta.url);
const r=f=>assets instanceof URL?new URL(f,assets):path.join(assets,f);
let data=null;
if(fs.existsSync(r('reference-lab/duel-A.mp4'))){
 const clips=['A','B'].map(lane=>{
   const f=r('reference-lab/duel-'+lane+'.mp4');if(fs.statSync(f).size>2*1024*1024)throw Error('Demo input too large');
   return fs.readFileSync(f).toString('base64');
 });
 data={clips,sheet:JSON.parse(fs.readFileSync(r('timeline.example.json'),'utf8')),log:JSON.parse(here('../assets/v3-duel.review-log.json'))};
}
const html=here('../assets/v3-review.template.html');
fs.writeFileSync(output,html.replace('@@STYLE@@',()=>here('../assets/v3-review.css')).replace('@@CODE@@',()=>here('./v3-review-core.mjs').replace(/^export /gm,''))
  .replace('@@DATA@@',()=>JSON.stringify(data).replaceAll('<','\\u003c')),{flag:'wx'});
console.log(JSON.stringify({output,embeddedDemo:!!data}));
