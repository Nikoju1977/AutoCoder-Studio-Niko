// Run external engines on a disposable Linux worker, never on a production host.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,mkdirSync,existsSync,realpathSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export const adapters={
 opencode:{bin:'opencode',args:(task,model)=>['run','--standalone','--format','json','--model',model,task]},
 openhands:{bin:'openhands',args:task=>['--headless','-t',task]},
 goose:{bin:'goose',args:task=>['run','--no-session','-t',task]},
 mini:{bin:'mini',args:task=>['--yolo','--task',task]}
};
export function plan(task,order=['opencode','openhands','goose','mini']){
 if(typeof task!=='string'||!task.trim()||task.length>4000)throw Error('Invalid task');
 if(!Array.isArray(order)||!order.length||order.length>4||new Set(order).size!==order.length||order.some(x=>!Object.hasOwn(adapters,x)))throw Error('Invalid engines');
 return {task:task.trim(),order:[...order],status:'prepared'};
}
export function choose(order,attempt){
 const attempts=[];
 for(const engine of order){
  let result;
  try{result=attempt(engine);}catch{result={status:'failed'};}
  attempts.push({engine,status:result.status});
  if(result.status==='candidate')return {status:'review_required',engine,attempts,patch:result.patch};
 }
 return {status:'blocked',attempts};
}
const sha=s=>createHash('sha256').update(s).digest('hex');
function run(bin,args,cwd,env,timeout=30000){
 const x=spawnSync(bin,args,{cwd,env,timeout,encoding:'utf8',maxBuffer:8*1024*1024,shell:false,stdio:['ignore','pipe','pipe']});
 return {ok:x.status===0&&!x.error,out:x.stdout||'',error:x.error?.code,err:x.stderr||'',code:x.status};
}
function git(args,cwd,env){const x=run('git',['-c','core.hooksPath=/dev/null',...args],cwd,env);if(!x.ok)throw Error('git '+args[0]+' failed');return x.out;}
export function mission({task,order,source,output,env=process.env}){
 const p=plan(task,order);
 if(env.NIKO_DISPOSABLE_RUNNER!=='1'||process.platform!=='linux')throw Error('Disposable Linux worker and explicit opt-in required');
 const src=realpathSync(source),out=resolve(output);
 if(existsSync(out))throw Error('Output already exists');
 const root=mkdtempSync(join(tmpdir(),'niko-factory-'));
 const base={PATH:env.PATH||'/usr/bin:/bin',LANG:'C.UTF-8',HOME:root,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0'};
 const head=git(['rev-parse','HEAD'],src,base).trim();
 try{
  const result=choose(p.order,engine=>{
   const a=adapters[engine],home=join(root,engine+'-home'),work=join(root,engine);
   mkdirSync(home);
   const model=env.NIKO_OPENCODE_MODEL;
   if(engine==='opencode'&&!model)return {status:'unconfigured'};
   const e={...base,HOME:home,XDG_CONFIG_HOME:join(home,'config'),XDG_CACHE_HOME:join(home,'cache')};
   for(const k of ['OPENCODE_API_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY','MISTRAL_API_KEY','OPENROUTER_API_KEY','OPENAI_BASE_URL','LLM_API_KEY','LLM_MODEL','LLM_BASE_URL','GOOSE_PROVIDER','GOOSE_MODEL','MSWEA_MODEL_NAME','OLLAMA_HOST'])if(env[k])e[k]=env[k];
   if(!run(a.bin,['--version'],root,e).ok)return {status:'unavailable'};
   git(['clone','--no-local','--no-hardlinks','--no-checkout','--',src,work],root,base);
   git(['checkout','--detach',head],work,base);
   git(['remote','remove','origin'],work,base);
   const x=run(a.bin,a.args(p.task+'\nModify only project files. Do not publish, push, alter CI, or access secrets. Stop when done.',model),work,e,180000);
   if(!x.ok){if(env.NIKO_SYNTHETIC_DIAGNOSTICS==='1')console.error(engine+' exit '+x.code+' '+(x.err+' '+x.out).slice(-2000));return {status:x.error==='ETIMEDOUT'?'timeout':'failed'};}
   if(git(['rev-parse','HEAD'],work,base).trim()!==head)return {status:'unexpected_commit'};
   git(['add','-A'],work,base);
   const paths=git(['diff','--cached','--name-only','-z'],work,base).split('\0').filter(Boolean);
   if(paths.some(f=>/(^|\/)(\.github|\.git|\.env[^/]*|node_modules|.*(?:secret|credential|token)[^/]*)(\/|$)/i.test(f)))return {status:'restricted_change'};
   const patch=git(['diff','--cached','--binary','HEAD'],work,base);
   if(!patch.trim())return {status:'no_change'};
   if(Buffer.byteLength(patch)>200000)return {status:'patch_too_large'};
   return {status:'candidate',patch};
  });
  mkdirSync(out,{mode:0o700});
  const {patch,...report}=result;
  if(patch)writeFileSync(join(out,'candidate.patch'),patch,{mode:0o600,flag:'wx'});
  const evidence={...report,baseCommit:head,patchSha256:patch?sha(patch):null,testsExecuted:false,publicationAuthorized:false};
  writeFileSync(join(out,'report.json'),JSON.stringify(evidence,null,2),{mode:0o600,flag:'wx'});
  return evidence;
 }finally{rmSync(root,{recursive:true,force:true});}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
 const [source,output,task,...order]=process.argv.slice(2);
 if(!source||!output)throw Error('Usage: node scripts/agent-factory.mjs CLONE OUTPUT TASK [engine ...]');
 const result=mission({source,output,task,order:order.length?order:undefined});
 console.log(JSON.stringify(result,null,2));if(result.status!=='review_required')process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=1;}
}
