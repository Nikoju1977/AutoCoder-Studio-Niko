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

import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
function command(bin,args,cwd){
 const x=spawnSync(bin,args,{cwd,encoding:'utf8'});
 assert.equal(x.status,0,x.stderr||x.error?.message);
 return x.stdout.trim();
}
test('real Git checkout, external process, patch, baseline failure and repaired test',()=>{
 const root=mkdtempSync(join(tmpdir(),'factory-e2e-'));
 try{
  const source=join(root,'source'),bin=join(root,'bin'),output=join(root,'output');
  mkdirSync(source);mkdirSync(bin);
  command('git',['init','-q'],source);
  command('git',['config','user.email','fixture@example.invalid'],source);
  command('git',['config','user.name','Fixture'],source);
  writeFileSync(join(source,'calc.cjs'),'module.exports=(a,b)=>a-b;\n');
  writeFileSync(join(source,'verify.cjs'),"require('node:assert/strict').equal(require('./calc.cjs')(2,3),5);\n");
  command('git',['add','.'],source);command('git',['commit','-qm','baseline'],source);
  const head=command('git',['rev-parse','HEAD'],source);
  assert.notEqual(spawnSync(process.execPath,['verify.cjs'],{cwd:source}).status,0);
  // Deterministic executable fixture, NOT the real OpenCode or Goose model.
  writeFileSync(join(bin,'opencode'),'#!/bin/sh\n[ "$1" = "--version" ] && exit 0\nexit 9\n',{mode:0o700});
  writeFileSync(join(bin,'goose'),'#!/bin/sh\n[ "$1" = "--version" ] && exit 0\nprintf "module.exports=(a,b)=>a+b;\\n" > calc.cjs\n',{mode:0o700});
  const env={PATH:bin+':'+dirname(process.execPath)+':/usr/bin:/bin',NIKO_DISPOSABLE_RUNNER:'1',NIKO_OPENCODE_MODEL:'fixture/not-real'};
  const result=mission({source,output,task:'Fix addition',order:['opencode','goose'],env});
  assert.equal(result.status,'review_required');
  assert.deepEqual(result.attempts,[{engine:'opencode',status:'failed'},{engine:'goose',status:'candidate'}]);
  assert.equal(result.baseCommit,head);assert.equal(result.publicationAuthorized,false);
  assert.equal(result.testsExecuted,false);
  const patch=readFileSync(join(output,'candidate.patch'),'utf8');
  assert.equal(createHash('sha256').update(patch).digest('hex'),result.patchSha256);
  assert.equal(command('git',['status','--porcelain'],source),'');
  const verification=join(root,'verification');
  command('git',['clone','-q','--',source,verification],root);
  command('git',['apply',join(output,'candidate.patch')],verification);
  command(process.execPath,['verify.cjs'],verification);
  // A blocked modification never yields a patch.
  writeFileSync(join(bin,'goose'),'#!/bin/sh\n[ "$1" = "--version" ] && exit 0\nmkdir -p .github\nprintf blocked > .github/test.yml\n',{mode:0o700});
  const blocked=mission({source,output:join(root,'blocked'),task:'Fix addition',order:['goose'],env});
  assert.equal(blocked.status,'blocked');
  assert.equal(blocked.attempts[0].status,'restricted_change');
  assert.equal(existsSync(join(root,'blocked','candidate.patch')),false);
 }finally{rmSync(root,{recursive:true,force:true});}
});
