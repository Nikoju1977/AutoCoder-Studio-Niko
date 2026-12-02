// Studio Niko: bounded, sequential local missions. No scheduler or paid/cloud provider.
import {createLocalAgentTransport} from './local-agent-transport.mjs';
import {runAgentTeam} from './code-mode-x-team.mjs';
import {audit,validateFiles} from './code-mode-x.mjs';
const roleNames=['architect','developer','critic','innovator'];
const limits={architect:1,developer:2,critic:2,innovator:1};
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
export function planLocalMissions(input){
 if(!input||!Array.isArray(input.missions)||!integer(input.missions.length,1,6)||!integer(input.maxCalls,3,24)||!integer(input.maxTokens,128,4096))throw Error('Invalid batch budget');
 const ids=new Set();
 const missions=input.missions.map(m=>{
  if(!m||typeof m.id!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(m.id)||ids.has(m.id)||typeof m.repo!=='string'||!/^Nikoju1977\/[a-zA-Z0-9_.-]{1,100}$/.test(m.repo)||!integer(m.priority,0,3)||typeof m.prompt!=='string'||m.prompt.trim().length<3||m.prompt.length>2400||typeof m.innovation!=='boolean'||!integer(m.maxAttempts,1,2))throw Error('Invalid mission');
  ids.add(m.id);
  const files=validateFiles(m.files);
  if(!files.length||files.length>12||files.some(f=>f.content.length>12000)||audit([...files]).findings.some(x=>x.code==='POSSIBLE_SECRET')||audit([{name:'mission.md',content:m.prompt}]).findings.some(x=>x.code==='POSSIBLE_SECRET'))throw Error('Invalid mission context');
  if(Buffer.byteLength(JSON.stringify({prompt:m.prompt,files}))>65000)throw Error('Mission context too large');
  return {id:m.id,repo:m.repo,priority:m.priority,prompt:m.prompt,files,innovation:m.innovation,maxAttempts:m.maxAttempts,reservedCalls:1+2*m.maxAttempts+Number(m.innovation)};
 }).sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id));
 return {missions,maxCalls:input.maxCalls,maxTokens:input.maxTokens};
}
export async function executeLocalMissions(input,{connection,signal}={}){
 const plan=planLocalMissions(input);
 // Validate the connection even if all missions will be deferred.
 createLocalAgentTransport({...connection,maxCalls:1,maxTokens:plan.maxTokens});
 const roles=Object.fromEntries(roleNames.map(r=>[r,0])),results=[];
 let calls=0;
 for(const mission of plan.missions){
  const info={id:mission.id,repo:mission.repo,priority:mission.priority};
  if(signal?.aborted){results.push({...info,status:'cancelled',calls:0});continue;}
  if(plan.maxCalls-calls<mission.reservedCalls){results.push({...info,status:'deferred_budget',calls:0});continue;}
  const requestLocal=createLocalAgentTransport({...connection,maxCalls:mission.reservedCalls,maxTokens:plan.maxTokens});
  const perRole=Object.fromEntries(roleNames.map(r=>[r,0]));
  const before=calls;
  try{
   const result=await runAgentTeam({prompt:mission.prompt,files:mission.files,signal,maxAttempts:mission.maxAttempts,innovation:mission.innovation,request:async args=>{
    const cap=args.role==='developer'||args.role==='critic'?mission.maxAttempts:limits[args.role];
    if(!integer(cap,1,2)||perRole[args.role]>=cap||calls>=plan.maxCalls)throw Error('Role or batch budget exhausted');
    perRole[args.role]++;roles[args.role]++;calls++;
    return requestLocal(args);
   }});
   results.push({...info,status:result.status,calls:calls-before,roles:perRole,...(result.status==='review_required'?{proposal:result.proposal,changedFiles:result.changedFiles}:{}),testsExecuted:false});
  }catch{results.push({...info,status:signal?.aborted?'cancelled':'blocked',calls:calls-before,roles:perRole,testsExecuted:false});}
 }
 return {version:1,execution:'local_sequential',maxCalls:plan.maxCalls,calls,maxOutputTokensRequested:calls*plan.maxTokens,roles,results,automaticWrites:false,published:false,testsExecuted:false};
}
