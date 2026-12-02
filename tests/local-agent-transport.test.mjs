import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalAgentTransport,runLocalAgentTeam} from '../local-agent-transport.mjs';
const base={origin:'http://127.0.0.1:8080',model:'local-model'};
const call={role:'architect',prompt:'Plan local',files:[]};
const response=(name,content)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({files:[{name,content}]})}}]}));
test('only explicit loopback; reject cloud, credentials and alternate hosts',()=>{
 for(const origin of ['https://api.openai.com','http://localhost:8080','http://127.0.0.1.evil:8080','http://user:pass@127.0.0.1:8080','http://127.0.0.1:8080/path'])assert.throws(()=>createLocalAgentTransport({...base,origin}));
});
test('local HTTP only, no API key or redirect, call budget enforced',async()=>{
 let count=0;
 const request=createLocalAgentTransport({...base,maxCalls:1,fetchImpl:async(url,options)=>{
  count++;assert.equal(url.href,'http://127.0.0.1:8080/v1/chat/completions');assert.equal(options.redirect,'error');assert.equal(options.headers.Authorization,undefined);assert.equal(JSON.parse(options.body).model,'local-model');
  return response('plan.md','Plan');
 }});
 assert.deepEqual(await request(call),{files:[{name:'plan.md',content:'Plan'}]});
 await assert.rejects(request(call),/budget/);assert.equal(count,1);
});
test('no fallback when service fails; reject bad artifact and cancellation',async()=>{
 let count=0;
 const request=createLocalAgentTransport({...base,fetchImpl:async()=>{count++;return new Response('',{status:503});}});
 await assert.rejects(request(call),/503/);assert.equal(count,1);
 const bad=createLocalAgentTransport({...base,fetchImpl:async()=>response('bad.md','bad')});
 await assert.rejects(bad(call),/artifact/);
 const controller=new AbortController();controller.abort();await assert.rejects(request({...call,signal:controller.signal}),/Cancelled/);assert.equal(count,1);
});
test('existing agent team uses local architect, developer and critic',async()=>{
 const names=[];
 const out=await runLocalAgentTeam({prompt:'Corriger la constante',files:[{name:'main.js',content:'const x = 1;'}],connection:{...base,fetchImpl:async(_url,options)=>{
  const role=JSON.parse(JSON.parse(options.body).messages[1].content).role;names.push(role);
  if(role==='architect')return response('plan.md','Corriger x.');
  if(role==='developer')return response('main.js','const x = 2;');
  return response('review.json',JSON.stringify({accept:true,issues:[]}));
 }}});
 assert.deepEqual(names,['architect','developer','critic']);assert.equal(out.status,'review_required');assert.equal(out.testsExecuted,false);assert.equal(out.providerCalls,3);
});
