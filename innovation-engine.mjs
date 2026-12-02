import {readFileSync} from 'node:fs';
import {listSkillProjects,prepareSkillMission} from './skill-router.mjs';
import {planLocalMissions} from './local-mission-queue.mjs';
const catalog=JSON.parse(readFileSync(new URL('./skills/innovation-backlog.json',import.meta.url),'utf8'));
const map=new Map(catalog.projects.map(p=>[p.repo,p]));
const refs=new Set(listSkillProjects().map(p=>p.repo));
if(map.size!==refs.size||catalog.projects.length!==refs.size||[...refs].some(n=>!map.has(n)))throw Error('Innovation inventory mismatch');
export function listInnovationHypotheses(){return catalog.projects.map(p=>({...p,status:'hypothesis',implemented:false,validated:false,noveltyVerified:false}));}
export function innovationMission(repo,files,{id='innovation-review',priority=1}={}){
 const idea=map.get(repo);
 if(!idea)throw Error('Unknown public project');
 const mission=prepareSkillMission('Nikoju1977/'+repo,files,{id,priority});
 mission.prompt+='\nHypothèse à examiner, pas une fonctionnalité acquise : '+idea.title+'. '+idea.proposal+' Critère de validation : '+idea.acceptance+' Vérifier si cela existe déjà et proposer un test avant tout changement. Ne pas revendiquer une nouveauté mondiale.';
 const plan=planLocalMissions({missions:[mission],maxCalls:4,maxTokens:512});
 return {...mission,prompt:plan.missions[0].prompt};
}
// Scheduling advice only: observations are untrusted metadata, not authorization.
export function innovationTriage(summary){
 if(!summary||!Array.isArray(summary.rows)||summary.rows.length!==refs.size)throw Error('Full public evidence summary required');
 const seen=new Set(),allowed=new Set(['observed_success','pending','attention','incomplete','unobserved','not_observed']);
 const output=summary.rows.map(r=>{
  if(!refs.has(r.repo)||seen.has(r.repo)||!allowed.has(r.ciStatus))throw Error('Invalid evidence summary');
  seen.add(r.repo);
  return {...map.get(r.repo),ciStatus:r.ciStatus,phase:r.ciStatus==='observed_success'?'review_hypothesis':r.ciStatus==='attention'?'repair_first':r.ciStatus==='pending'?'wait_for_evidence':'establish_baseline',authorized:false,implemented:false,validated:false};
 });
 return output;
}
