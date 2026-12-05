// Zero-cost render job protocol. No provider calls, billing or credentials.
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export function makeJob({provider='local', kind='reconstruct', dataset, minutes=30}={}) {
  if (!['local','kaggle-manual'].includes(provider)) throw Error('Provider not approved for zero-cost pilot');
  if (!['reconstruct','cinematic'].includes(kind)) throw Error('Unknown kind');
  if (typeof dataset!=='string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(dataset)) throw Error('Invalid dataset identifier');
  if (!Number.isInteger(minutes)||minutes<1||minutes>120) throw Error('Invalid runtime limit');
  return {version:1,id:randomUUID(),provider,kind,dataset,minutes,budgetEUR:0,profile:'ultra',resolution:kind==='cinematic'?[1920,1080]:null};
}
export function selfTest(){
  const job=makeJob({dataset:'pilot'});
  assert.equal(job.budgetEUR,0);
  assert.throws(()=>makeJob({provider:'modal',dataset:'pilot'}));
  assert.throws(()=>makeJob({dataset:'../private'}));
  assert.throws(()=>makeJob({dataset:'pilot',minutes:121}));
  assert.throws(()=>makeJob({dataset:'pilot',kind:'unknown'}));
  assert.deepEqual(makeJob({dataset:'pilot',kind:'cinematic'}).resolution,[1920,1080]);
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    if(process.argv[2]==='--self-test'){selfTest();console.log('6 assertions passed');}
    else {
      const [input,output]=process.argv.slice(2);
      if(!input||!output) throw Error('Usage: node scripts/render-cloud.mjs request.json job.json');
      const job=makeJob(JSON.parse(readFileSync(input,'utf8')));
      writeFileSync(output,JSON.stringify(job,null,2)+'\n',{flag:'wx'});
      console.log(job.id);
    }
  }catch(e){console.error(e.message);process.exitCode=1;}
}
