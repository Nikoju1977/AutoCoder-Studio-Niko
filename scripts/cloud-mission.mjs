import {writeFile,mkdir} from 'node:fs/promises';
import {mission,buildMissionPrompt,readMissionSource,designEvidence,SOURCE_SHA} from '../cloud-missions.mjs';
import {designScout,inspectShortlist} from '../opensource-scout.mjs';
import {localTransport,runPro} from '../agentic-pro.mjs';
const output='cloud-evidence';
await mkdir(output,{recursive:true});
const id=process.env.NIKO_MISSION||'vehicles';
let report={mission:id,sourceCommit:SOURCE_SHA,status:'blocked',publicationAuthorized:false,testsExecuted:false};
try{
 const m=mission(id),src=await readMissionSource(id);
 const codeMode=process.env.NIKO_MISSION_MODE==='code';
 const evidence=await designEvidence(id,{codeMode});
 report={...report,evidence};
 await writeFile(output+'/baseline-evidence.json',JSON.stringify(evidence,null,2));
 const found=evidence.unavailable?{query:m.query,source:'not retrieved: GitHub rate limit',incomplete:true,candidates:[],licenseCompatibilityVerified:false,installationAuthorized:false}:await designScout(m.query,{codeMode});
 report={...report,source:src.url,scout:found};
 await writeFile(output+'/scout.json',JSON.stringify(found,null,2));
 const licenseEvidence=await inspectShortlist(found.candidates);
 report={...report,licenseEvidence};
 await writeFile(output+'/license-evidence.json',JSON.stringify(licenseEvidence,null,2));
 const candidates=found.candidates.slice(0,5).map(x=>({repository:x.repository,license:x.license,score:x.score,url:x.url,evidence:licenseEvidence.find(y=>y.repository===x.repository)}));
 const baselineFailed=evidence.runs.some(r=>r.result!=='success');
 // Historical QA failures block release, not a read-only corrective code proposal.
 if(codeMode&&baselineFailed)console.log('Baseline QA failed: corrective proposal only; release remains blocked');
 const prompt=buildMissionPrompt(id,{codeMode,evidence});
 report.promptChars=prompt.length;
 const files=[codeMode?{name:m.path.split('/').pop(),content:src.file.content}:src.file,{name:'candidates.json',content:JSON.stringify(candidates)},{name:'baseline-evidence.json',content:JSON.stringify(evidence)},{name:'scout-status.json',content:JSON.stringify({unavailable:!!(evidence.unavailable||found.unavailable),incomplete:!!found.incomplete,source:found.source,reason:found.reason??null,licenseCompatibilityVerified:false,installationAuthorized:false,constraint:'No unverified third-party code or assets. An unavailable search is not proof of absence or authorization.'})}];
 const transport=localTransport({model:process.env.NIKO_OLLAMA_MODEL,timeoutMs:180000,keepAliveSeconds:300,designOnly:!codeMode});
 const request=async args=>{console.log('Agent requested:',args.role);const answer=await transport(args);console.log('Agent responded:',args.role);return answer;};
 const parallelism=Number(process.env.NIKO_AGENT_PARALLELISM||1);
 const result=await runPro({prompt,files,request,parallelism,designOnly:!codeMode,reviseDesign:!codeMode,signal:AbortSignal.timeout(48*60*1000)});
 report={...report,baselineFailed,releaseEligible:false,evidenceUnavailable:!!evidence.unavailable,status:result.status,result};
 if(result.status!=='review_required')process.exitCode=1;
 if(codeMode&&(result.createdFiles?.length||result.changedFiles?.length!==1||result.changedFiles[0]!==m.path.split('/').pop())){report={...report,status:'blocked',result:null,error:'Out-of-scope proposal'};process.exitCode=1;}
 // Proposals remain data: never execute or publish them.
}catch(e){report.error=String(e.message).slice(0,200);process.exitCode=1;}
await writeFile(output+'/report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({mission:id,status:report.status,calls:report.result?.calls??0,metrics:report.result?.metrics??null,reason:report.result?.reason??report.error??null,reviewRoles:report.result?.reviews?.map(r=>({role:r.role,accept:r.accept,note:r.note}))??[],candidates:report.scout?.candidates.length??0,publicationAuthorized:false}));
