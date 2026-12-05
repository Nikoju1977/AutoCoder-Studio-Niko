import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {roles,localTransport,runPro} from '../agentic-pro.mjs';
const repository='Nikoju1977/Nikoassist';
const sourceCommit='40bd2b32b66395b1bc18b3a744ead8e2c84e9176';
const runId=45704298706;
const dir='nikoassist-evidence';
await mkdir(dir,{recursive:true});
const report={repository,sourceCommit,runId,status:'blocked',requested:[],responded:[],publicationAuthorized:false,targetModified:false,testsExecuted:false};
async function get(url){const res=await fetch(url,{headers:{Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(20000)});if(!res.ok)throw Error('Evidence HTTP '+res.status);return res;}
try {
 const base='https://api.github.com/repos/'+repository+'/actions/runs/'+runId;
 const run=await (await get(base)).json();
 assert.equal(run.id,runId);assert.equal(run.head_sha,sourceCommit);assert.equal(run.status,'completed');assert.equal(run.conclusion,'success');
 const jobs=await (await get(base+'/jobs?per_page=100')).json();
 assert(Array.isArray(jobs.jobs)&&jobs.jobs.length&&jobs.total_count===jobs.jobs.length);
 assert(jobs.jobs.every(j=>j.head_sha===sourceCommit&&j.status==='completed'&&j.conclusion==='success'));
 const web=jobs.jobs.find(j=>j.name==='NikoAssist Web — tasks backup and PWA');
 assert(web&&web.steps.some(s=>s.name==='Validate web controls and local task backups'&&s.conclusion==='success')&&web.steps.some(s=>s.name==='Chromium end-to-end task backup, privacy and mobile usability'&&s.conclusion==='success'));
 report.baseline={conclusion:'success',jobs:jobs.jobs.map(j=>({name:j.name,conclusion:j.conclusion})),coverage:'Existing backup, privacy and mobile browser tests. No tests run on future changes.'};
 const source=await (await get('https://raw.githubusercontent.com/'+repository+'/'+sourceCommit+'/web/tasks-backup.js')).text();
 assert(source.length>100&&source.length<6000);
 const request=localTransport({model:process.env.NIKO_OLLAMA_MODEL,designOnly:true,keepAliveSeconds:300,timeoutMs:240000});
 const result=await runPro({designOnly:true,reviseDesign:true,prompt:'Concevoir un plan court pour rendre les messages de restauration de tâches NikoAssist plus compréhensibles. Le code source public et ses tests existants sont validés au commit épinglé. Préserver la validation JSON, la limite de 200 tâches et la confidentialité locale. Aucun code à exécuter, aucune dépendance ou asset externe, aucun changement de données, aucune publication. Proposer les contrôles de régression avant intégration.',files:[{name:'tasks-backup.js',content:source},{name:'baseline.json',content:JSON.stringify(report.baseline)}],signal:AbortSignal.timeout(45*60*1000),request:async args=>{report.requested.push(args.role);console.log('Agent requested:',args.role);const answer=await request(args);report.responded.push(args.role);console.log('Agent responded:',args.role);return answer;}});
 report.result=result;report.status=result.status;
 assert.equal(result.status,'review_required');assert.deepEqual(result.completedRoles,roles);assert.equal(result.orchestrationComplete,true);assert(result.calls>=12&&result.calls<=34);assert(result.revisionHistory.length<=1);assert.equal(result.publicationAuthorized,false);assert.equal(result.testsExecuted,false);assert(result.proposal.some(f=>f.name==='design-proposal.md'&&f.content.trim()));
}catch(error){report.error=String(error.message).slice(0,250);report.status='blocked';process.exitCode=1;}
finally{await writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({repository,sourceCommit,status:report.status,requested:report.requested,responded:report.responded,reason:report.result?.reason??report.error??null,reviews:report.result?.reviews??[],completedRoles:report.result?.completedRoles??[],orchestrationComplete:report.result?.orchestrationComplete??false,vetoes:report.result?.vetoes??[],publicationAuthorized:false,targetModified:false}));}
