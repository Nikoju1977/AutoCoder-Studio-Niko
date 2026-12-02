import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedAI} from '../shared-local-ai.mjs';
const tokens={ron:'a'.repeat(48),academy:'b'.repeat(48)};
const apps=[{id:'ron',token:tokens.ron,roles:['architect'],maxCalls:1},{id:'academy',token:tokens.academy,roles:['architect','critic'],maxCalls:2}];
const fetchImpl=async(_url,opts)=>{
 const body=JSON.parse(opts.body);
 assert.equal(body.max_tokens,512);
 const role=JSON.parse(body.messages[1].content).role;
 const file=role==='critic'?{name:'review.json',content:'{"accept":true,"issues":[]}'}:{name:'plan.md',content:'Local plan'};
 return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({files:[file]})}}]}));
};
const connection={origin:'http://127.0.0.1:8080',model:'test',fetchImpl};
test('real loopback HTTP: permissions, token isolation, browser rejection, quotas',async()=>{
 const gateway=createSharedAI({apps,connection,maxCalls:2,maxTokens:512});
 const port=await gateway.start();
 const send=(app,token,role='architect',extra={})=>fetch('http://127.0.0.1:'+port+'/v1/agent',{method:'POST',headers:{'Content-Type':'application/json','x-studio-app':app,Authorization:'Bearer '+token,...extra},body:JSON.stringify({role,prompt:'Local mission',files:[]})});
 try{
 assert.equal((await send('ron',tokens.academy)).status,401);
 assert.equal((await send('ron',tokens.ron,'developer')).status,400);
 assert.equal((await send('ron',tokens.ron,'architect',{Origin:'https://example.com'})).status,403);
 const first=await send('ron',tokens.ron);assert.equal(first.status,200);assert.equal((await first.json()).meta.provider,'local');
 assert.equal((await send('ron',tokens.ron)).status,429);
 assert.equal((await send('academy',tokens.academy,'critic')).status,200);
 assert.equal((await send('academy',tokens.academy)).status,429);
 assert.equal(gateway.status().total,2);
 }finally{await gateway.stop();}
});
test('refuse external model and duplicate app tokens',()=>{
 assert.throws(()=>createSharedAI({apps,connection:{...connection,origin:'https://example.com'}}));
 assert.throws(()=>createSharedAI({apps:[apps[0],{...apps[1],token:tokens.ron}],connection}));
});
test('failed local inference is not converted into fake success',async()=>{
 const g=createSharedAI({apps,connection:{...connection,fetchImpl:async()=>new Response('',{status:503})}});
 const port=await g.start();
 try{const r=await fetch('http://127.0.0.1:'+port+'/v1/agent',{method:'POST',headers:{'Content-Type':'application/json','x-studio-app':'ron',Authorization:'Bearer '+tokens.ron},body:JSON.stringify({role:'architect',prompt:'Local test'})});assert.equal(r.status,502);assert.equal(g.status().total,1);}finally{await g.stop();}
});
