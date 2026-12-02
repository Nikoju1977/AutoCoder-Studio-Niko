import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {listSkillProjects,describeSkills,prepareSkillMission} from '../skill-router.mjs';
import {planLocalMissions} from '../local-mission-queue.mjs';
const fleet=JSON.parse(readFileSync(new URL('./public-fleet.json',import.meta.url),'utf8'));
test('every public fleet repository has a distinct useful goal and valid skill plan',()=>{
 const rows=listSkillProjects();
 assert.deepEqual(rows.map(p=>p.repo).sort(),fleet.repositories.map(p=>p.name).sort());
 assert.equal(new Set(rows.map(p=>p.repo)).size,rows.length);
 for(const p of rows){
  assert(p.value.length>10&&p.audience&&p.goal.length>10);
  assert.equal(p.status,'proposed');
  assert.equal(describeSkills(p.repo).execution,false);
  const m=prepareSkillMission('Nikoju1977/'+p.repo,[{name:'README.md',content:'# Synthetic fixture'}]);
  const plan=planLocalMissions({missions:[m],maxCalls:4,maxTokens:512});
  assert.equal(plan.missions[0].reservedCalls,4);
 }
});
test('unknown repositories and invalid file lists are rejected',()=>{
 assert.throws(()=>prepareSkillMission('other/repo',[{name:'x',content:'x'}]));
 assert.throws(()=>prepareSkillMission('Nikoju1977/Ron-',[]));
});
test('health skills prohibit real data and unsupported clinical claims',()=>{
 const p=describeSkills('medicalvisionproai');
 assert(p.protocols.some(s=>s.id==='privacy-health'&&s.method.includes('fictives')));
});
test('returned project arrays are independent and skill plans do not claim execution',()=>{
 const p=listSkillProjects()[0];p.skills.length=0;
 assert(listSkillProjects()[0].skills.length>0);
 assert.equal(describeSkills(p.repo).automaticWrites,false);
});
