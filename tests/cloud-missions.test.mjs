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
 assert.match(script,/Aucun changement de source pendant cette mission de conception/);
 assert.match(script,/Les tests échoués restent visibles et bloquent la publication/);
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
