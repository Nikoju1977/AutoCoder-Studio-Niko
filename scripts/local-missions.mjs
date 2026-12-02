import {open} from 'node:fs/promises';
import {executeLocalMissions} from '../local-mission-queue.mjs';
const [path,origin,model]=process.argv.slice(2);
if(!path||!origin||!model||process.argv.length!==5){console.error('Usage: node scripts/local-missions.mjs manifest.json http://127.0.0.1:PORT MODEL');process.exitCode=2;}
else{
 const controller=new AbortController();
 const cancel=()=>controller.abort();
 process.once('SIGINT',cancel);
 try{
  const file=await open(path,'r');
  let input;
  try{
   const stat=await file.stat();
   if(!stat.isFile()||stat.size>500000)throw Error('Invalid manifest size');
   const buffer=Buffer.alloc(stat.size+1);
   const {bytesRead}=await file.read(buffer,0,buffer.length,0);
   if(bytesRead!==stat.size)throw Error('Manifest changed');
   input=JSON.parse(buffer.subarray(0,bytesRead).toString('utf8'));
  }finally{await file.close();}
  const report=await executeLocalMissions(input,{connection:{origin,model},signal:controller.signal});
  console.log(JSON.stringify(report,null,2));
  if(report.results.some(r=>r.status!=='review_required'))process.exitCode=1;
 }catch{console.error('Local mission batch failed. Verify manifest, budget and local server.');process.exitCode=1;}
 finally{process.removeListener('SIGINT',cancel);}
}
