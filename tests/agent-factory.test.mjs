import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,choose,mission,adapters} from '../scripts/agent-factory.mjs';
test('four executable adapters with unique fallback order',()=>{
 assert.deepEqual(plan('Fix').order,['opencode','openhands','goose','mini']);
 assert.equal(Object.keys(adapters).length,4);
 for(const order of [[],['bad'],['opencode','opencode']])assert.throws(()=>plan('Fix',order));
 assert.throws(()=>plan(' '));
});
test('fallback reports genuine failure and selects candidate only',()=>{
 const r=choose(['opencode','openhands','goose'],e=>e==='opencode'?{status:'unavailable'}:e==='openhands'?{status:'failed'}:{status:'candidate',patch:'diff'});
 assert.equal(r.status,'review_required');assert.equal(r.engine,'goose');assert.equal(r.attempts.length,3);
});
test('all failures never become success',()=>{
 const r=choose(['opencode','mini'],()=>{throw Error('offline')});
 assert.equal(r.status,'blocked');assert.equal(r.attempts.length,2);
});
test('runner cannot run without disposable opt-in',()=>{
 assert.throws(()=>mission({task:'Fix',env:{}}),/Disposable/);
});
test('50 repetitions of fallback and fail-closed paths',()=>{
 for(let i=0;i<50;i++){
  const order=plan('Fix '+i).order;
  const r=choose(order,e=>e===order[i%4]?{status:'candidate',patch:'diff'}:{status:'failed'});
  assert.equal(r.engine,order[i%4]);assert.equal(r.attempts.length,i%4+1);
  assert.equal(choose(order,()=>({status:'no_change'})).status,'blocked');
 }
});
