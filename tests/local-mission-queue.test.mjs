import test from 'node:test';
import assert from 'node:assert/strict';
import {planLocalMissions,executeLocalMissions} from '../local-mission-queue.mjs';
const mission=(id,priority=1)=>({id,priority,repo:'Nikoju1977/Test',prompt:'Change constant',files:[{name:'main.js',content:'const x=1;'}],innovation:false,maxAttempts:1});
const batch=(missions,maxCalls=3)=>({missions,maxCalls,maxTokens:512});
const envelope=(name,content)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({files:[{name,content}]})}}]}));
const fake=async(_url,opts)=>{
 const body=JSON.parse(opts.body);
 assert.equal(body.max_tokens,512);
 const {role}=JSON.parse(body.messages[1].content);
 if(role==='architect')return envelope('plan.md','Change x.');
 if(role==='developer')return envelope('main.js','const x=2;');
 return envelope('review.json',JSON.stringify({accept:true,issues:[]}));
};
const connection={origin:'http://127.0.0.1:8080',model:'test',fetchImpl:fake};
test('priority order, stable IDs, strict repo scope',()=>{
 assert.deepEqual(planLocalMissions(batch([mission('b',2),mission('a',0)])).missions.map(x=>x.id),['a','b']);
 assert.throws(()=>planLocalMissions(batch([mission('a'),mission('a')])));
 assert.throws(()=>planLocalMissions(batch([{...mission('a'),repo:'other/test'}])));
});
test('sequential queue reserves budget, returns proposal without publishing',async()=>{
 const out=await executeLocalMissions(batch([mission('b',2),mission('a',0)]),{connection});
 assert.equal(out.calls,3);assert.equal(out.maxOutputTokensRequested,1536);
 assert.equal(out.results[0].status,'review_required');assert.equal(out.results[0].proposal[0].content,'const x=2;');
 assert.equal(out.results[1].status,'deferred_budget');assert.equal(out.published,false);assert.equal(out.testsExecuted,false);
 assert.deepEqual(out.roles,{architect:1,developer:1,critic:1,innovator:0});
});
test('no cloud connection, cancellation prevents any request',async()=>{
 await assert.rejects(executeLocalMissions(batch([mission('a')]),{connection:{...connection,origin:'https://example.com'}}));
 const controller=new AbortController();controller.abort();
 const out=await executeLocalMissions(batch([mission('a')]),{connection,signal:controller.signal});
 assert.equal(out.calls,0);assert.equal(out.results[0].status,'cancelled');
});
test('failure is not accepted or published',async()=>{
 const out=await executeLocalMissions(batch([mission('a')]),{connection:{...connection,fetchImpl:async()=>new Response('',{status:503})}});
 assert.equal(out.results[0].status,'blocked');assert.equal(out.calls,1);assert.equal(out.results[0].proposal,undefined);
});
