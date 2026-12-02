// Shared local inference gateway for trusted native Studio Niko clients.
import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {createLocalAgentTransport} from './local-agent-transport.mjs';
import {validateFiles,audit} from './code-mode-x.mjs';
const roleSet=new Set(['architect','developer','critic','innovator']);
const tokenPattern=/^[A-Za-z0-9_-]{43,128}$/;
const idPattern=/^[A-Za-z0-9_-]{1,48}$/;
const hash=x=>createHash('sha256').update(x).digest();
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
export function createSharedAI({apps,connection,maxCalls=60,maxTokens=1024,now=Date.now}={}){
 if(!Array.isArray(apps)||!integer(apps.length,1,12)||!integer(maxCalls,1,120)||!integer(maxTokens,128,4096))throw Error('Invalid gateway policy');
 createLocalAgentTransport({...connection,maxCalls:1,maxTokens});
 const policies=new Map(),tokens=new Set();
 for(const a of apps){
  if(typeof a?.id!=='string'||!idPattern.test(a.id)||typeof a.token!=='string'||!tokenPattern.test(a.token)||policies.has(a.id)||tokens.has(a.token)||!Array.isArray(a.roles)||!a.roles.length||new Set(a.roles).size!==a.roles.length||a.roles.some(r=>!roleSet.has(r))||!integer(a.maxCalls,1,maxCalls))throw Error('Invalid application policy');
  policies.set(a.id,{digest:hash(a.token),roles:new Set(a.roles),limit:a.maxCalls,used:0});tokens.add(a.token);
 }
 tokens.clear();
 let total=0,busy=false;
 const server=createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
  const reply=(status,data)=>{if(res.destroyed||res.writableEnded)return;res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Connection':'close'});res.end(JSON.stringify(data));};
  const err=(status,code)=>reply(status,{error:{code}});
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+server.address()?.port||req.headers.origin!==undefined||req.headers['sec-fetch-site']!==undefined)return err(403,'LOCAL_NATIVE_ONLY');
  if(req.method!=='POST'||req.url!=='/v1/agent')return err(404,'NOT_FOUND');
  const app=req.headers['x-studio-app'],auth=req.headers.authorization;
  const policy=typeof app==='string'?policies.get(app):null;
  if(!policy||typeof auth!=='string'||!auth.startsWith('Bearer ')||!tokenPattern.test(auth.slice(7))||!timingSafeEqual(hash(auth.slice(7)),policy.digest))return err(401,'UNAUTHORIZED');
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return err(415,'JSON_REQUIRED');
  if(total>=maxCalls||policy.used>=policy.limit)return err(429,'BUDGET_EXHAUSTED');
  if(busy)return err(503,'BUSY');
  busy=true;
  const controller=new AbortController(),cancel=()=>controller.abort();
  res.once('close',cancel);
  try{
   const chunks=[];let bytes=0;
   for await(const chunk of req){bytes+=chunk.length;if(bytes>80000)return err(413,'REQUEST_LIMIT');chunks.push(chunk);}
   let input,files;
   try{
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||Object.keys(input).some(k=>!['role','prompt','files'].includes(k))||!policy.roles.has(input.role)||typeof input.prompt!=='string'||input.prompt.trim().length<3||input.prompt.length>2400)throw Error('Invalid input');
    files=validateFiles(input.files??[]);
    if(files.length>12||files.some(f=>f.content.length>12000)||audit([...files,{name:'mission-secret-check.md',content:input.prompt}]).findings.some(x=>x.code==='POSSIBLE_SECRET'))throw Error('Invalid context');
   }catch{return err(400,'INVALID_MISSION');}
   if(controller.signal.aborted)return;
   total++;policy.used++;
   const request=createLocalAgentTransport({...connection,maxCalls:1,maxTokens});
   const result=await request({role:input.role,prompt:input.prompt,files,signal:controller.signal});
   reply(200,{...result,meta:{app,provider:'local',testsExecuted:false,published:false}});
  }catch{err(502,'LOCAL_MODEL_FAILED');}
  finally{busy=false;res.removeListener('close',cancel);}
 });
 server.maxConnections=16;server.keepAliveTimeout=1000;
 // Do not expose a caller-configurable network binding.
 return {start:async(port=0)=>{if(!integer(port,0,65535))throw Error('Invalid port');await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});});return server.address().port;},stop:()=>new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve())),status:()=>({total,maxCalls,busy,apps:[...policies].map(([id,p])=>({id,used:p.used,limit:p.limit})),at:now()})};
}
