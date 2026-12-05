import {readFile,stat} from 'node:fs/promises';
import {localTransport,runPro} from '../agentic-pro.mjs';
try{
 const [flag,path,...rest]=process.argv.slice(2);
 if(flag!=='--run'||!path||rest.length)throw Error('Usage: NIKO_OLLAMA_MODEL=<local model> node scripts/agentic-pro.mjs --run task.json');
 const info=await stat(path);if(!info.isFile()||info.size>24000)throw Error('Input too large');
 const {prompt,files,allowedNewFiles=[]}=JSON.parse(await readFile(path,'utf8'));
 const controller=new AbortController();process.once('SIGINT',()=>controller.abort());
 const result=await runPro({prompt,files,allowedNewFiles,request:localTransport({model:process.env.NIKO_OLLAMA_MODEL}),signal:controller.signal});
 console.log(JSON.stringify(result,null,2));if(result.status!=='review_required')process.exitCode=1;
}catch(e){console.error(String(e.message).slice(0,200));process.exitCode=1;}
