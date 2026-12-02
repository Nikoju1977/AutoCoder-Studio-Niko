// Evidence-first: deterministic revision-scoped CI observation, never a product quality score.
import {listSkillProjects} from './skill-router.mjs';
const names=new Set(listSkillProjects().map(p=>p.repo));
const sha=/^[a-f0-9]{40}$/;
const stateOf=r=>r.status==='completed'?(r.conclusion==='success'?'success':r.conclusion==='failure'?'failure':['cancelled','timed_out','action_required','startup_failure','stale'].includes(r.conclusion)?'blocked':'inconclusive'):'pending';
export function observeRevision(repo,commit,runs,{observedAt,expectedWorkflows=[]}={}){
 if(!names.has(repo)||!sha.test(commit)||!Array.isArray(runs)||runs.length>100||typeof observedAt!=='string'||!Number.isFinite(Date.parse(observedAt)))throw Error('Invalid public evidence input');
 if(!Array.isArray(expectedWorkflows)||expectedWorkflows.length>100||expectedWorkflows.some(x=>!Number.isSafeInteger(x)||x<=0)||new Set(expectedWorkflows).size!==expectedWorkflows.length)throw Error('Invalid workflow inventory');
 const latest=new Map();
 for(const r of runs){
  if(r.head_sha!==commit||r.head_branch!=='main'||r.event==='pull_request'||r.event==='pull_request_target')continue;
  if(r.repository?.full_name!=='Nikoju1977/'+repo||!Number.isSafeInteger(r.id)||r.id<=0||!Number.isSafeInteger(r.workflow_id)||r.workflow_id<=0||!Number.isSafeInteger(r.run_attempt)||r.run_attempt<1||typeof r.name!=='string'||!r.name.trim()||r.name.length>200||!['queued','in_progress','completed','requested','waiting','pending'].includes(r.status)||!Number.isFinite(Date.parse(r.created_at))||r.html_url!=='https://github.com/Nikoju1977/'+repo+'/actions/runs/'+r.id)throw Error('Invalid GitHub run metadata');
  const old=latest.get(r.workflow_id);
  if(!old||Date.parse(r.created_at)>Date.parse(old.created_at)||(r.created_at===old.created_at&&(r.id>old.id||(r.id===old.id&&r.run_attempt>old.run_attempt))))latest.set(r.workflow_id,r);
 }
 const workflows=[...latest.values()].sort((a,b)=>a.workflow_id-b.workflow_id).map(r=>({workflowId:r.workflow_id,name:r.name,runId:r.id,attempt:r.run_attempt,state:stateOf(r),url:r.html_url}));
 const missing=expectedWorkflows.filter(id=>!latest.has(id));
 const states=workflows.map(r=>r.state);
 const status=states.includes('failure')||states.includes('blocked')?'attention':states.includes('pending')?'pending':!states.length?'unobserved':states.includes('inconclusive')||missing.length?'incomplete':'observed_success';
 return {repo,commit,observedAt,ci:{status,workflows,missingExpectedWorkflows:missing,inventoryProvided:expectedWorkflows.length>0,allRequiredChecksVerified:false},product:{utility:'unverified',innovation:'unverified',functionality:'unverified',security:'unverified',ux:'unverified',performance:'unverified',commercialDemand:'unverified',score:null},sourceAuthenticatedByModule:false,automaticWrites:false};
}
export function summarizePublicEvidence(observations){
 if(!Array.isArray(observations)||observations.length>names.size)throw Error('Invalid observations');
 const map=new Map();
 for(const o of observations){if(!names.has(o?.repo)||!sha.test(o.commit)||map.has(o.repo)||!['attention','pending','unobserved','incomplete','observed_success'].includes(o.ci?.status))throw Error('Invalid observation');map.set(o.repo,o);}
 return {publicInventory:names.size,observed:map.size,notObserved:[...names].filter(n=>!map.has(n)),rows:listSkillProjects().map(p=>({repo:p.repo,value:p.value,goal:p.goal,ciStatus:map.get(p.repo)?.ci.status??'not_observed',commit:map.get(p.repo)?.commit??null,productScore:null})),scope:'public',certified:false};
}
