// Official Kaggle MCP transport, local Node.js only. No browser secrets.
import {pathToFileURL} from 'node:url';
import {randomBytes} from 'node:crypto';
export const ENDPOINT='https://www.kaggle.com/mcp';
const VERSION='2025-03-26';
const MAX=4*1024*1024;
const slugPattern=/^[a-z0-9][a-z0-9-]{0,62}$/;
export function preflightRequest(owner, suffix){
 if(typeof owner!=='string'||!slugPattern.test(owner)||typeof suffix!=='string'||!/^[a-f0-9]{12}$/.test(suffix))throw Error('Identifiant Kaggle invalide');
 return {slug:owner+'/omega-gpu-preflight-'+suffix,new_title:'OMEGA GPU Preflight '+suffix,text:"import torch, shutil\nassert torch.cuda.is_available(), 'CUDA unavailable'\nprint('GPU:', torch.cuda.get_device_name(0))\nprint('GPU count:', torch.cuda.device_count())\nprint('Free disk GiB:', round(shutil.disk_usage('/kaggle/working').free/2**30, 2))\nx=torch.arange(10,device='cuda'); assert int(x.sum())==45\nprint('OMEGA GPU PREFLIGHT PASS')\n",language:'python',kernel_type:'script',is_private:true,enable_gpu:true,enable_tpu:false,enable_internet:false,dataset_data_sources:[],kernel_data_sources:[],competition_data_sources:[],model_data_sources:[]};
}
function camel(s){return s.replace(/_([a-z])/g,(_,x)=>x.toUpperCase());}
export function encodeRequest(tool, fields){
 const schema=tool?.inputSchema?.properties?.request;
 const properties=schema?.properties;
 if(!properties)throw Error('Schéma MCP request non reconnu; arrêt');
 const request={};
 for(const [k,v] of Object.entries(fields)){
  const name=Object.hasOwn(properties,k)?k:Object.hasOwn(properties,camel(k))?camel(k):null;
  if(!name)throw Error('Champ MCP non pris en charge: '+k);
  request[name]=v;
 }
 for(const k of schema.required||[])if(!Object.hasOwn(request,k))throw Error('Champ obligatoire non fourni: '+k);
 return {request};
}
export function createClient({token='',fetchImpl=globalThis.fetch}={}){
 if(token && !/^KGAT[^\s]+$/.test(token))throw Error('Jeton Kaggle invalide');
 let id=0,session='',version=VERSION,ready=false;
 async function rpc(method,params={},notification=false){
  const payload={jsonrpc:'2.0',method,params,...(notification?{}:{id:++id})};
  const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':version,...(token?{Authorization:'Bearer '+token}:{}),...(session?{'Mcp-Session-Id':session}:{})};
  const r=await fetchImpl(ENDPOINT,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error('Kaggle HTTP '+r.status);
  if(r.headers.get('mcp-session-id'))session=r.headers.get('mcp-session-id');
  if(notification){await r.body?.cancel();return;}
  const reader=r.body?.getReader();if(!reader)throw Error('Réponse vide');
  const sse=(r.headers.get('content-type')||'').includes('text/event-stream');
  let buf='',bytes=0;const dec=new TextDecoder();
  const unwrap=x=>{if(x?.id!==payload.id)return undefined;if(x.error)throw Error('Erreur MCP '+x.error.code);if(!Object.hasOwn(x,'result'))throw Error('Résultat MCP absent');return x.result;};
  try{
   while(true){
    const {value,done}=await reader.read();
    if(value){bytes+=value.byteLength;if(bytes>MAX)throw Error('Réponse MCP trop grande');buf+=dec.decode(value,{stream:true});}
    if(done)buf+=dec.decode();
    if(sse){
     let match;
     while((match=/\r?\n\r?\n/.exec(buf))){
      const event=buf.slice(0,match.index);buf=buf.slice(match.index+match[0].length);
      const data=event.split(/\r?\n/).filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trimStart()).join('\n');
      if(data){const result=unwrap(JSON.parse(data));if(result!==undefined)return result;}
     }
    }
    if(done){if(!sse){const result=unwrap(JSON.parse(buf));if(result!==undefined)return result;}throw Error('Réponse MCP non corrélée');}
   }
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 }
 async function init(){if(ready)return;const r=await rpc('initialize',{protocolVersion:VERSION,capabilities:{},clientInfo:{name:'studio-niko-kaggle',version:'0.1.0'}});if(!['2025-03-26','2025-06-18','2025-11-25'].includes(r.protocolVersion))throw Error('Version MCP non prise en charge');version=r.protocolVersion;await rpc('notifications/initialized',{},true);ready=true;}
 async function list(){await init();let cursor,tools=[];const seen=new Set();for(let i=0;i<20;i++){const r=await rpc('tools/list',cursor?{cursor}:{});if(!Array.isArray(r.tools))throw Error('Catalogue invalide');tools.push(...r.tools);cursor=r.nextCursor;if(!cursor)return tools;if(seen.has(cursor))throw Error('Pagination répétée');seen.add(cursor);}throw Error('Pagination trop longue');}
 async function call(name,fields){if(!token)throw Error('KAGGLE_API_TOKEN requis');if(!['save_notebook','get_notebook_session_status'].includes(name))throw Error('Outil non autorisé');const tool=(await list()).find(t=>t.name===name);if(!tool)throw Error('Outil absent');const r=await rpc('tools/call',{name,arguments:encodeRequest(tool,fields)});if(r.isError)throw Error('Kaggle a refusé la demande');return r;}
 return {list, status:async(owner,slug)=>{if(typeof owner!=='string'||typeof slug!=='string'||!slugPattern.test(owner)||!slugPattern.test(slug))throw Error('Slug invalide');return call('get_notebook_session_status',{user_name:owner,kernel_slug:slug});},launch:async(owner,confirm)=>{if(confirm!=='--confirm-free-quota')throw Error('Confirmation du quota gratuit requise');const fields=preflightRequest(owner,randomBytes(6).toString('hex'));const result=await call('save_notebook',fields);return {requestedSlug:fields.slug,result};}};
}
async function main(){
 const [cmd='list',owner,arg]=process.argv.slice(2);
 const client=createClient({token:process.env.KAGGLE_API_TOKEN||''});
 if(cmd==='list'){console.log(JSON.stringify((await client.list()).map(t=>t.name),null,2));return;}
 if(cmd==='status'){console.log(JSON.stringify(await client.status(owner,arg),null,2));return;}
 if(cmd==='preflight'){console.log(JSON.stringify(await client.launch(owner,arg),null,2));return;}
 throw Error('Usage: list | status OWNER SLUG | preflight OWNER --confirm-free-quota');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
