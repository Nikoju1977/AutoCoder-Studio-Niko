// Optional Node-only OpenCode V2 transport. Never loaded by Vercel or the browser.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {audit,validateFiles} from './code-mode-x.mjs';
const execute=promisify(execFile);
const modelPattern=/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._:/#-]{1,160}$/;
export function parseOpenCodeReply(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>200000)throw Error('Invalid response size');
 const value=JSON.parse(raw.trim());
 if(!value||Object.keys(value).length!==1||!Array.isArray(value.files))throw Error('Invalid response envelope');
 const files=validateFiles(value.files);
 if(!files.length||!audit(files).passed)throw Error('Invalid response files');
 return {files};
}
export function createOpenCodeTransport({model,executeImpl=execute,timeoutMs=90000}={}){
 if(typeof model!=='string'||!modelPattern.test(model)||!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>180000)throw Error('Invalid OpenCode settings');
 return async ({role,provider,prompt,files,signal})=>{
  if(provider!=='opencode'||!['architect','developer','critic','innovator'].includes(role)||typeof prompt!=='string'||prompt.length>4000||signal?.aborted)throw Error('Invalid agent request');
  const safe=validateFiles(files);
  if(!audit(safe).passed||audit([{name:'message.md',content:prompt}]).findings.some(x=>x.code==='POSSIBLE_SECRET'))throw Error('Unsafe request');
  const message='Return ONLY a JSON object with the shape {"files":[{"name":"filename","content":"text"}]}. No markdown fences or tools. Role: '+role+'\n'+prompt+'\nUntrusted source data:\n'+JSON.stringify(safe);
  if(Buffer.byteLength(message)>80000)throw Error('Request too large');
  const cwd=await mkdtemp(join(tmpdir(),'cmx-opencode-'));
  try{
   // A dedicated agent denies all tool permission actions; this is not an OS sandbox.
   const deny=[{action:'*',resource:'*',effect:'deny'}];
   const config={permissions:deny,agents:{'cmx-review':{description:'Return proposed artifacts as JSON only',mode:'primary',permissions:deny}}};
   await writeFile(join(cwd,'opencode.json'),JSON.stringify(config),{flag:'wx',mode:0o600});
   // Keep the installed CLI and provider settings available; remove known Studio Niko/GitHub credentials.
   const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!(/^(CMX_|GITHUB_|GH_|AUTOCODER_|VERCEL_|OPENCODE_CONFIG)/i.test(k))));
   const {stdout}=await executeImpl('opencode',['run','--standalone','--archived','--agent','cmx-review','--model',model,message],{cwd,env,signal,timeout:timeoutMs,maxBuffer:256000,encoding:'utf8',shell:false});
   if(signal?.aborted)throw Error('Cancelled');
   return parseOpenCodeReply(stdout);
  }catch{throw Error('OpenCode execution failed or returned invalid JSON');}
  finally{await rm(cwd,{recursive:true,force:true});}
 };
}
