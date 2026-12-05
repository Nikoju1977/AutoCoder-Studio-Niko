import test from 'node:test';import assert from 'node:assert/strict';import {mission,readMissionSource,SOURCE_SHA,MISSIONS} from '../cloud-missions.mjs';
test('four explicit public missions, fixed source sha and no arbitrary paths',async()=>{assert.equal(Object.keys(MISSIONS).length,4);assert.throws(()=>mission('__proto__'));assert.throws(()=>mission('../private'));const r=await readMissionSource('vehicles',{fetchImpl:async(url,opt)=>{assert(url.startsWith('https://raw.githubusercontent.com/Nikoju1977/Niko-Earth-Street/'+SOURCE_SHA+'/'));assert.equal(opt.redirect,'error');return {ok:true,text:async()=> 'public source'};}});assert.equal(r.file.name,'source.md');});
test('fail closed when public source is unavailable or oversized',async()=>{await assert.rejects(readMissionSource('audio',{fetchImpl:async()=>({ok:false,status:404})}));await assert.rejects(readMissionSource('audio',{fetchImpl:async()=>({ok:true,text:async()=>'x'.repeat(10001)})}));});

import {missionBrief} from '../cloud-missions.mjs';
test('every mission has scoped acceptance criteria and explicit human review',()=>{
 for(const id of Object.keys(MISSIONS)){const b=missionBrief(id);assert.equal(b.stage,'design_review_only');assert(b.criteria.length>60);assert(b.constraints.includes('pas de modification'));assert((b.goal+b.criteria).length<700);}
 assert.throws(()=>missionBrief('unknown'));
});

import {readMissionEvidence} from '../cloud-missions.mjs';
const qaFetch=async(url)=>{const id=Number(url.match(/runs\/(\d+)/)[1]);const result=id===46390565067?'success':'failure';return {ok:true,json:async()=>url.includes('/jobs?')?{total_count:1,jobs:[{name:'QA',head_sha:SOURCE_SHA,status:'completed',conclusion:result}]}:{id,head_sha:SOURCE_SHA,status:'completed',conclusion:result}};};
test('baseline evidence keeps failed suite visible and authorizes no release',async()=>{const r=await readMissionEvidence('vehicles',{fetchImpl:qaFetch});assert.equal(r.runs[1].result,'failure');assert.equal(r.publicationAuthorized,false);assert(r.outstanding.includes('Physical Android/iOS'));});
test('baseline evidence rejects mismatched commit',async()=>{await assert.rejects(readMissionEvidence('vehicles',{fetchImpl:async()=>({ok:true,json:async()=>({id:46390565067,head_sha:'wrong',status:'completed'})})}),/pinned source/);});

// Regression: the 12-role mission must not be aborted before its local model can finish.
test('cloud design time budgets allow full local review without bypassing safeguards',async()=>{
 const {readFile}=await import('node:fs/promises');
 const script=await readFile(new URL('../scripts/cloud-mission.mjs',import.meta.url),'utf8');
 const workflow=await readFile(new URL('../.github/workflows/cloud-design.yml',import.meta.url),'utf8');
 const missionMinutes=Number(script.match(/AbortSignal\.timeout\((\d+)\*60\*1000\)/)?.[1]);
 const jobMinutes=Number(workflow.match(/timeout-minutes:\s*(\d+)/)?.[1]);
 assert(Number.isFinite(missionMinutes)&&missionMinutes>=30);
 assert(Number.isFinite(jobMinutes)&&jobMinutes>=missionMinutes+10);
 assert.match(script,/publicationAuthorized:false/);
 assert.match(workflow,/contents: read/);
});

test('failed baseline permits only a scoped corrective proposal, never a release',async()=>{
 const {readFile}=await import('node:fs/promises');
 const script=await readFile(new URL('../scripts/cloud-mission.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(script,/if\(codeMode&&baselineFailed\)throw/);
 assert.match(script,/baselineFailed,releaseEligible:false/);
 assert.match(script,/publicationAuthorized:false/);
 assert.match(script,/result\.changedFiles\[0\]!==m\.path\.split/);
 assert.match(script,/status:'blocked',result:null,error:'Out-of-scope proposal'/);
 assert.match(script,/Proposals remain data: never execute or publish them/);
});

test('design-only mission distinguishes future remediation from immediate source changes',async()=>{
 const {readFile}=await import('node:fs/promises');
 const script=await readFile(new URL('../scripts/cloud-mission.mjs',import.meta.url),'utf8');
 const prompt=buildMissionPrompt('vehicles',{evidence:{runs:[{result:'failure'}]}});
 assert.match(prompt,/Aucun changement de source pendant cette mission de conception/);
 assert.match(prompt,/Les tests échoués restent visibles et bloquent la publication/);
 assert.match(script,/designOnly:!codeMode/);
 assert.match(script,/reviseDesign:!codeMode/);
 assert.match(script,/publicationAuthorized:false/);
});

import {designEvidence} from '../cloud-missions.mjs';
test('rate limit permits an explicitly unverified design only, never code',async()=>{
 const read=async()=>{throw Error('Evidence HTTP 403 (GitHub rate limit exhausted)');};
 const r=await designEvidence('vehicles',{read});
 assert.equal(r.unavailable,true);assert.deepEqual(r.runs,[]);assert.equal(r.publicationAuthorized,false);
 await assert.rejects(designEvidence('vehicles',{read,codeMode:true}),/rate limit exhausted/);
 await assert.rejects(designEvidence('vehicles',{read:async()=>{throw Error('Evidence HTTP 403 (access or upstream failure)');}}),/access or upstream failure/);
 const verified=await designEvidence('vehicles',{read:async id=>({sourceCommit:SOURCE_SHA,runs:[{result:'failure'}]})});
 assert.equal(verified.runs[0].result,'failure');assert.equal(verified.unavailable,undefined);
});
test('design degradation skips repository search and preserves release block',async()=>{
 const {readFile}=await import('node:fs/promises');
 const script=await readFile(new URL('../scripts/cloud-mission.mjs',import.meta.url),'utf8');
 assert.match(script,/evidence\.unavailable\?\{query:m\.query/);
 assert.match(script,/designEvidence\(id,\{codeMode\}\)/);
 assert.match(script,/releaseEligible:false,evidenceUnavailable:/);
});

import {buildMissionPrompt} from '../cloud-missions.mjs';
import {MAX_TASK_PROMPT,roles,runPro} from '../agentic-pro.mjs';
test('all four missions fit the actual engine prompt limit without dropping goals or criteria',()=>{
 for(const id of Object.keys(MISSIONS)){
  const brief=missionBrief(id);
  for(const evidence of [{runs:[{result:'success'}]},{runs:[{result:'failure'}]},{runs:[],unavailable:true}]){
   for(const codeMode of [false,true]){
    if(codeMode&&evidence.unavailable){assert.throws(()=>buildMissionPrompt(id,{codeMode,evidence}),/baseline evidence/);continue;}
    const prompt=buildMissionPrompt(id,{codeMode,evidence});
    assert.ok(prompt.length<=MAX_TASK_PROMPT,id+' length '+prompt.length);
    assert.ok(prompt.includes(brief.goal));assert.ok(prompt.includes(brief.criteria));
    assert.match(prompt,/publication/);
    if(evidence.unavailable)assert.match(prompt,/aucune copie tierce/);
    if(!codeMode)assert.match(prompt,/document non exécutable/);
   }
  }
 }
});
test('rate-limited vehicle mission passes actual runPro intake and reaches all twelve roles',async()=>{
 const prompt=buildMissionPrompt('vehicles',{evidence:{runs:[],unavailable:true}});
 const seen=[];const artifact=(name,content)=>({files:[{name,content}]});
 const r=await runPro({prompt,files:[{name:'source.md',content:'public source'}],designOnly:true,request:async({role,prompt:full})=>{
  seen.push(role);assert.ok(full.length<=4000);assert.ok(full.includes(prompt));
  if(role==='innovator')return artifact('ideas.json','{"ideas":[{"title":"A","benefit":"B","effort":"low","test":"C"}]}');
  if(role==='architect')return artifact('plan.md','Plan');
  if(role==='developer')return artifact('design-proposal.md','Conception originale et tests futurs.');
  if(role==='critic')return artifact('review.json','{"accept":true,"issues":[]}');
  return artifact('review.json','{"accept":true,"note":"OK"}');
 }});
 assert.deepEqual(seen,roles);assert.equal(r.calls,12);assert.equal(r.status,'review_required');assert.equal(r.publicationAuthorized,false);assert.equal(r.testsExecuted,false);
});

import {designScout} from '../opensource-scout.mjs';
test('optional repository search 403 or 429 never blocks read-only design or authorizes reuse',async()=>{
 for(const status of [403,429]){
  const search=async()=>{throw Error('GitHub search HTTP '+status);};
  const r=await designScout('threejs car 3d',{search});
  assert.equal(r.unavailable,true);assert.equal(r.incomplete,true);assert.deepEqual(r.candidates,[]);assert.equal(r.installationAuthorized,false);assert.equal(r.licenseCompatibilityVerified,false);
  await assert.rejects(designScout('threejs car 3d',{search,codeMode:true}),/GitHub search HTTP/);
 }
 await assert.rejects(designScout('threejs car 3d',{search:async()=>{throw Error('Invalid result');}}),/Invalid result/);
});
test('successful discovery retains original evidence and design report includes explicit search limitations',async()=>{
 const evidence={source:'GitHub public repository search',candidates:[{repository:'example/car'}],installationAuthorized:false};
 assert.equal(await designScout('threejs car 3d',{search:async()=>evidence}),evidence);
 const {readFile}=await import('node:fs/promises');
 const script=await readFile(new URL('../scripts/cloud-mission.mjs',import.meta.url),'utf8');
 assert.match(script,/designScout\(m\.query,\{codeMode\}\)/);assert.match(script,/scout-status\.json/);assert.match(script,/No unverified third-party code or assets/);
});

test('hosted CPU workflow defaults to sequential inference after measured parallel timeouts',async()=>{
 const {readFile}=await import('node:fs/promises');
 const workflow=await readFile(new URL('../.github/workflows/cloud-design.yml',import.meta.url),'utf8');
 assert.match(workflow,/OLLAMA_NUM_PARALLEL=1/);assert.match(workflow,/NIKO_AGENT_PARALLELISM=1/);assert.doesNotMatch(workflow,/parallel=2/);
});
