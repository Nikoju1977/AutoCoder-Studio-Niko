import {readFile,readdir,lstat} from 'node:fs/promises';
import {resolve,join,relative,sep} from 'node:path';
import {reviewDependencies,eligibleDependencySource} from '../dependency-review.mjs';
const root=resolve(process.argv[2]||'.'),manifest=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const files=[];let partial=false,bytes=0,visited=0;
const skip=new Set(['.git','node_modules','dist','build','coverage','.next','vendor']);
async function walk(dir){
 for(const e of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  if(++visited>15000){partial=true;return;}
  if(skip.has(e.name)||e.name.startsWith('.env'))continue;
  const full=join(dir,e.name),p=relative(root,full).split(sep).join('/');
  if(e.isSymbolicLink()){partial=true;continue;}
  if(e.isDirectory()){await walk(full);continue;}
  if(!e.isFile()||!eligibleDependencySource(p))continue;
  const s=await lstat(full);
  if(s.size>1000000||bytes+s.size>12000000||files.length>=10000){partial=true;continue;}
  try{const content=await readFile(full,'utf8');bytes+=s.size;files.push({path:p,content});}catch{partial=true;}
 }
}
await walk(root);
console.log(JSON.stringify(reviewDependencies(manifest,files,{partial}),null,2));
