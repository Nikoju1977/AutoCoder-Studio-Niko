// Experimental routing: trusted caller selects a validated low-risk design profile.
import {localTransport,roles} from './agentic-pro.mjs';
export const MODELS=Object.freeze({eco:'qwen2.5-coder:1.5b',pro:'qwen2.5-coder:7b'});
export function modelRoute({profile='pro',designOnly=false,validated=false,role}={}){
 if(!['pro','eco'].includes(profile)||!roles.includes(role)||typeof designOnly!=='boolean'||typeof validated!=='boolean')throw Error('Invalid routing policy');
 // Never downgrade reviewers, code generation, or the final design writer.
 return profile==='eco'&&designOnly&&validated&&['innovator','architect'].includes(role)?MODELS.eco:MODELS.pro;
}
export function adaptiveTransport({profile='pro',designOnly=false,validated=false,fetchImpl=globalThis.fetch}={}){
 if(!['pro','eco'].includes(profile)||typeof designOnly!=='boolean'||typeof validated!=='boolean')throw Error('Invalid routing policy');
 const events=[];
 const engines=Object.fromEntries(Object.values(MODELS).map(model=>[model,localTransport({model,designOnly,fetchImpl,keepAliveSeconds:300,timeoutMs:180000})]));
 async function invoke(model,args,fallback=false){
  if(args.signal?.aborted)throw Error('Cancelled');
  const start=performance.now();let status='failed';
  try{const response=await engines[model](args);status='validated';return response;}
  finally{events.push({role:args.role,model,attempt:args.attempt??1,fallback,status,elapsedMs:Math.round(performance.now()-start)});}
 }
 async function request(args){
  const model=modelRoute({profile,designOnly,validated,role:args.role});
  try{return await invoke(model,args);}
  catch(e){
   // Escalate only from lightweight generation, never on a reviewer veto.
   // A retry already requested by the orchestrator uses the strong model directly.
   if(model!==MODELS.eco||args.signal?.aborted||(args.attempt??1)!==1)throw e;
   return invoke(MODELS.pro,args,true);
  }
 }
 return {request,report:()=>events.map(x=>({...x}))};
}
