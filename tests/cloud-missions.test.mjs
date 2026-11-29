import test from 'node:test';import assert from 'node:assert/strict';import {mission,readMissionSource,SOURCE_SHA,MISSIONS} from '../cloud-missions.mjs';
test('four explicit public missions, fixed source sha and no arbitrary paths',async()=>{assert.equal(Object.keys(MISSIONS).length,4);assert.throws(()=>mission('__proto__'));assert.throws(()=>mission('../private'));const r=await readMissionSource('vehicles',{fetchImpl:async(url,opt)=>{assert(url.startsWith('https://raw.githubusercontent.com/Nikoju1977/Niko-Earth-Street/'+SOURCE_SHA+'/'));assert.equal(opt.redirect,'error');return {ok:true,text:async()=> 'public source'};}});assert.equal(r.file.name,'source.md');});
test('fail closed when public source is unavailable or oversized',async()=>{await assert.rejects(readMissionSource('audio',{fetchImpl:async()=>({ok:false,status:404})}));await assert.rejects(readMissionSource('audio',{fetchImpl:async()=>({ok:true,text:async()=>'x'.repeat(10001)})}));});

import {missionBrief} from '../cloud-missions.mjs';
test('every mission has scoped acceptance criteria and explicit human review',()=>{
 for(const id of Object.keys(MISSIONS)){const b=missionBrief(id);assert.equal(b.stage,'design_review_only');assert(b.criteria.length>60);assert(b.constraints.includes('pas de modification'));assert((b.goal+b.criteria).length<700);}
 assert.throws(()=>missionBrief('unknown'));
});
