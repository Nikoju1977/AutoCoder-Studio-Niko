import {open} from 'node:fs/promises';
import {prepareSkillBatch} from '../skill-batch.mjs';
const [path]=process.argv.slice(2);
if(!path||process.argv.length!==3){console.error('Usage: node scripts/prepare-skill-batch.mjs local-input.json');process.exitCode=2;}
else{
 let file;
 try{
  file=await open(path,'r');
  const stat=await file.stat();
  if(!stat.isFile()||stat.size>500000)throw Error('Invalid input size');
  const buffer=Buffer.alloc(stat.size+1);
  const {bytesRead}=await file.read(buffer,0,buffer.length,0);
  if(bytesRead!==stat.size)throw Error('Input changed');
  const manifest=prepareSkillBatch(JSON.parse(buffer.subarray(0,bytesRead).toString('utf8')));
  console.log(JSON.stringify(manifest,null,2));
 }catch{console.error('Skill batch rejected. Verify local input, scope, files and budget.');process.exitCode=1;}
 finally{await file?.close();}
}
