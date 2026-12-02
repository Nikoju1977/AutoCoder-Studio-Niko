import {prepareSkillMission,preparePrivateSkillMission} from './skill-router.mjs';
import {planLocalMissions,executeLocalMissions} from './local-mission-queue.mjs';
// No network or writes during planning. Private profiles must be explicitly provided by caller.
export function prepareSkillBatch(input){
 if(!input||!Array.isArray(input.projects)||input.projects.length<1||input.projects.length>6)throw Error('Invalid skill batch');
 const missions=input.projects.map(p=>{
  if(!p||!['public','private-local'].includes(p.scope))throw Error('Explicit scope required');
  const options={id:p.id,priority:p.priority};
  return p.scope==='public'?prepareSkillMission(p.repo,p.files,options):preparePrivateSkillMission(p.repo,p.profile,p.files,options);
 });
 const manifest={missions,maxCalls:input.maxCalls,maxTokens:input.maxTokens};
 planLocalMissions(manifest);
 return manifest;
}
export async function executeSkillBatch(input,options){
 return executeLocalMissions(prepareSkillBatch(input),options);
}
