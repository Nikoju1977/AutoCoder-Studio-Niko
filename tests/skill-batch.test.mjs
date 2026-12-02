import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareSkillBatch,executeSkillBatch} from '../skill-batch.mjs';
import {listSkillProjects} from '../skill-router.mjs';
const project={scope:'public',id:'audio',priority:1,repo:'Nikoju1977/N8V',files:[{name:'main.js',content:'const x=1;'}]};
const input=(projects=[project])=>({projects,maxCalls:4,maxTokens:512});
test('public skill batch produces a bounded compatible local mission',()=>{
 const m=prepareSkillBatch(input());
 assert.equal(m.missions[0].innovation,true);
 assert.match(m.missions[0].prompt,/audio-dsp/);
 assert.equal(m.maxCalls,4);
});
test('private profiles remain outside the public registry and require explicit scope',()=>{
 const p={...project,scope:'private-local',repo:'Nikoju1977/synthetic-private-fixture',profile:{value:'Local prototype',audience:'Test developers',goal:'Test restore',skills:['workflow-local']}};
 assert.match(prepareSkillBatch(input([p])).missions[0].prompt,/workflow-local/);
 assert(!listSkillProjects().some(x=>x.repo==='synthetic-private-fixture'));
 assert.throws(()=>prepareSkillBatch(input([{...p,repo:project.repo}])));
 assert.throws(()=>prepareSkillBatch(input([{...p,scope:'public'}])));
 assert.throws(()=>prepareSkillBatch(input([{...p,profile:{...p.profile,skills:['unknown']}}])));
});
test('actual agent chain runs against simulated loopback provider, without publication',async()=>{
 const roles=[];
 const envelope=(name,content)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({files:[{name,content}]})}}]}));
 const fetchImpl=async(url,opts)=>{
  assert.equal(String(url),'http://127.0.0.1:8080/v1/chat/completions');
  const {role}=JSON.parse(JSON.parse(opts.body).messages[1].content);roles.push(role);
  if(role==='innovator')return envelope('ideas.json',JSON.stringify({ideas:[{title:'Improve',benefit:'Useful',effort:'low',test:'Unit test'}]}));
  if(role==='architect')return envelope('plan.md','Change x.');
  if(role==='developer')return envelope('main.js','const x=2;');
  return envelope('review.json',JSON.stringify({accept:true,issues:[]}));
 };
 const result=await executeSkillBatch(input(),{connection:{origin:'http://127.0.0.1:8080',model:'fixture',fetchImpl}});
 assert.deepEqual(roles,['innovator','architect','developer','critic']);
 assert.equal(result.results[0].status,'review_required');
 assert.equal(result.calls,4);assert.equal(result.published,false);assert.equal(result.testsExecuted,false);
});
