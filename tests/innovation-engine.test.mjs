import test from 'node:test';
import assert from 'node:assert/strict';
import {listInnovationHypotheses,innovationMission,innovationTriage} from '../innovation-engine.mjs';
import {listSkillProjects} from '../skill-router.mjs';
import {summarizePublicEvidence} from '../project-evidence.mjs';
test('every public project has a distinct falsifiable innovation hypothesis and valid mission',()=>{
 const rows=listInnovationHypotheses();
 assert.deepEqual(rows.map(p=>p.repo).sort(),listSkillProjects().map(p=>p.repo).sort());
 assert.equal(new Set(rows.map(p=>p.title)).size,rows.length);
 for(const p of rows){
  assert(p.proposal.length>20&&p.acceptance.length>20);
  assert.equal(p.validated,false);assert.equal(p.noveltyVerified,false);
  const m=innovationMission(p.repo,[{name:'README.md',content:'# Synthetic fixture'}]);
  assert(m.prompt.includes(p.acceptance));assert(m.prompt.length<=2400);
 }
});
test('unknown or private projects rejected by public innovation router',()=>{assert.throws(()=>innovationMission('synthetic-private-fixture',[{name:'x',content:'x'}]));});
test('unobserved projects require baseline and no automatic authorization',()=>{
 const r=innovationTriage(summarizePublicEvidence([]));
 assert.equal(r.length,57);assert(r.every(p=>p.phase==='establish_baseline'&&!p.authorized&&!p.validated));
});
test('failed or pending checks precede innovation; successful checks only invite review',()=>{
 const s=summarizePublicEvidence([]);s.rows[0].ciStatus='attention';s.rows[1].ciStatus='pending';s.rows[2].ciStatus='observed_success';
 const r=innovationTriage(s);assert.deepEqual(r.slice(0,3).map(p=>p.phase),['repair_first','wait_for_evidence','review_hypothesis']);assert(r.every(p=>!p.authorized));
});
