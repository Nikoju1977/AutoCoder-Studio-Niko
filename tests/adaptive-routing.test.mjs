import test from 'node:test';
import assert from 'node:assert/strict';
import {MODELS,modelRoute,adaptiveTransport} from '../adaptive-routing.mjs';
import {roles} from '../agentic-pro.mjs';
const files=[{name:'scope.md',content:'Synthetic design only'}];
const args={role:'architect',prompt:'Plan simple',files};
test('only two advisory roles can use eco and only for validated design',()=>{
 for(const role of roles){
  assert.equal(modelRoute({profile:'eco',designOnly:true,validated:true,role}),['architect','innovator'].includes(role)?MODELS.eco:MODELS.pro);
  for(const flags of [{designOnly:false,validated:true},{designOnly:true,validated:false}])assert.equal(modelRoute({profile:'eco',role,...flags}),MODELS.pro);
  assert.equal(modelRoute({role}),MODELS.pro);
 }
 assert.throws(()=>modelRoute({role:'security',profile:'unsafe'}));
});
test('failed small model escalates once and records both actual calls',async()=>{
 const models=[];
 const t=adaptiveTransport({profile:'eco',designOnly:true,validated:true,fetchImpl:async(url,o)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/chat');const {model}=JSON.parse(o.body);models.push(model);
  return model===MODELS.eco?{ok:false,status:503}:{ok:true,json:async()=>({done:true,message:{content:'{"plan":"Plan validé"}'}})};
 }});
 assert.equal((await t.request(args)).files[0].content,'Plan validé');
 assert.deepEqual(models,[MODELS.eco,MODELS.pro]);assert.deepEqual(t.report().map(e=>[e.status,e.fallback]),[['failed',false],['validated',true]]);
});
test('reviewer veto stays intact and is never rerouted',async()=>{
 const t=adaptiveTransport({profile:'eco',designOnly:true,validated:true,fetchImpl:async(url,o)=>{
  assert.equal(JSON.parse(o.body).model,MODELS.pro);return {ok:true,json:async()=>({done:true,message:{content:'{"accept":false,"note":"Risk"}'}})};
 }});
 const r=await t.request({...args,role:'security'});assert.equal(JSON.parse(r.files[0].content).accept,false);assert.equal(t.report().length,1);
});
test('abort does not trigger a fallback',async()=>{
 const c=new AbortController();let calls=0;
 const t=adaptiveTransport({profile:'eco',designOnly:true,validated:true,fetchImpl:async()=>{calls++;c.abort();throw Error('Cancelled');}});
 await assert.rejects(t.request({...args,signal:c.signal}),/Cancelled/);assert.equal(calls,1);
});
