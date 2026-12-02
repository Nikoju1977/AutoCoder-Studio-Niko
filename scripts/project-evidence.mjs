import {open} from 'node:fs/promises';
import {observeRevision,summarizePublicEvidence} from '../project-evidence.mjs';
const [path]=process.argv.slice(2);
if(!path||process.argv.length!==3){console.error('Usage: node scripts/project-evidence.mjs observations.json');process.exitCode=2;}
else{
 let file;
 try{
  file=await open(path,'r');const stat=await file.stat();
  if(!stat.isFile()||stat.size>4000000)throw Error('Invalid file size');
  const buffer=Buffer.alloc(stat.size+1);
  const {bytesRead}=await file.read(buffer,0,buffer.length,0);
  if(bytesRead!==stat.size)throw Error('Input changed');
  const input=JSON.parse(buffer.subarray(0,bytesRead).toString('utf8'));
  if(!Array.isArray(input)||input.length>100)throw Error('Invalid input');
  const observations=input.map(r=>observeRevision(r.repo,r.commit,r.runs,{observedAt:r.observedAt,expectedWorkflows:r.expectedWorkflows}));
  console.log(JSON.stringify({summary:summarizePublicEvidence(observations),observations},null,2));
 }catch{console.error('Evidence input rejected.');process.exitCode=1;}
 finally{await file?.close();}
}
