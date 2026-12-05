// Public repository discovery only. No private source, installation or shell execution.
const LICENSES=new Set(['MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC','MPL-2.0','GPL-2.0','GPL-3.0','LGPL-2.1','LGPL-3.0','AGPL-3.0','GPL-2.0-only','GPL-3.0-only','LGPL-3.0-only','AGPL-3.0-only','Unlicense','CC0-1.0','BSL-1.0','Zlib']);
export function rankRepositories(items,now=Date.now()){
 if(!Array.isArray(items))throw Error('Invalid result');
 return items.filter(r=>r&&!r.private&&!r.archived&&!r.disabled&&!r.fork&&LICENSES.has(r.license?.spdx_id)&&typeof r.full_name==='string'&&/^[\w.-]+\/[\w.-]+$/.test(r.full_name)).map(r=>{
 const age=Math.max(0,(now-Date.parse(r.pushed_at))/86400000);
 const stars=Number.isFinite(r.stargazers_count)?Math.max(0,r.stargazers_count):0;
 const score=Math.round(Math.min(45,Math.log10(stars+1)*10)+(Number.isFinite(age)?Math.max(0,40-age/9):0)+15);
 return {repository:r.full_name,url:'https://github.com/'+r.full_name,license:r.license.spdx_id,description:String(r.description??'').slice(0,300),stars,lastPush:r.pushed_at,score,requiresReview:true};
 }).sort((a,b)=>b.score-a.score||a.repository.localeCompare(b.repository)).slice(0,10);
}
export async function scout(query,{fetchImpl=globalThis.fetch,signal}={}){
 if(typeof query!=='string'||query.trim().length<3||query.length>160||!/^[\p{L}\p{N} ._+#-]+$/u.test(query))throw Error('Public keywords only (3–160 characters)');
 const url=new URL('https://api.github.com/search/repositories');
 url.searchParams.set('q',query.trim()+' archived:false fork:false is:public');url.searchParams.set('sort','stars');url.searchParams.set('per_page','50');
 const result=await fetchImpl(url,{headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});
 if(!result.ok)throw Error('GitHub search HTTP '+result.status);
 const data=await result.json();
 return {query,source:'GitHub public repository search',incomplete:!!data.incomplete_results,candidates:rankRepositories(data.items),licenseCompatibilityVerified:false,securityVerified:false,runtimeCostVerified:false,installationAuthorized:false};
}

/** Verify the detected repository license at an immutable public commit.
 * This is evidence of license presence, not compatibility, asset rights or security.
 */
export async function inspectCandidateLicense(candidate,{fetchImpl=globalThis.fetch,signal}={}){
 const repository=candidate?.repository;
 if(typeof repository!=='string'||! /^(?!.*\.\.)[\w.-]+\/[\w.-]+$/.test(repository)||repository.split('/').some(x=>x==='.'||x==='..')||!LICENSES.has(candidate.license))throw Error('Invalid candidate');
 const root='https://api.github.com/repos/'+repository;
 async function read(url){
  const r=await fetchImpl(url,{headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('License evidence HTTP '+r.status);
  return r.json();
 }
 const meta=await read(root);
 if(meta.private!==false||meta.archived||meta.disabled||meta.full_name?.toLowerCase()!==repository.toLowerCase()||typeof meta.default_branch!=='string'||meta.default_branch.length>200)throw Error('Repository no longer eligible');
 const commit=await read(root+'/commits/'+encodeURIComponent(meta.default_branch));
 if(typeof commit.sha!=='string'||! /^[a-f0-9]{40}$/.test(commit.sha))throw Error('Invalid commit evidence');
 const license=await read(root+'/license?ref='+commit.sha);
 const spdx=license.license?.spdx_id;
 if(spdx!==candidate.license||!LICENSES.has(spdx)||license.type!=='file'||typeof license.sha!=='string'||! /^[a-f0-9]{40}$/.test(license.sha)||typeof license.path!=='string'||! /^[A-Za-z0-9_.-]{1,100}$/.test(license.path)||license.path==='.'||license.path==='..'||license.encoding!=='base64'||typeof license.content!=='string'||license.content.length<16||license.content.length>100000)throw Error('Missing or inconsistent license file');
 return {repository,commit:commit.sha,license:spdx,blob:license.sha,url:'https://github.com/'+repository+'/blob/'+commit.sha+'/'+license.path,licenseFileVerified:true,licenseCompatibilityVerified:false,assetRightsVerified:false,securityVerified:false,installationAuthorized:false};
}
export async function inspectShortlist(candidates,options={}){
 if(!Array.isArray(candidates))throw Error('Invalid shortlist');
 const result=[];
 for(const candidate of candidates.slice(0,5)){
  if(options.signal?.aborted)throw Error('Cancelled');
  try{result.push(await inspectCandidateLicense(candidate,options));}catch(e){result.push({repository:String(candidate?.repository??'').slice(0,100),licenseFileVerified:false,reason:String(e.message).slice(0,150),installationAuthorized:false});}
 }
 return result;
}

// Optional public discovery may fail closed to an empty shortlist in design mode only.
export async function designScout(query,{codeMode=false,search=scout}={}){
 try{return await search(query);}
 catch(e){
  if(codeMode||!/^GitHub search HTTP (403|429)$/.test(String(e?.message)))throw e;
  return {query,source:'GitHub public repository search unavailable',unavailable:true,reason:String(e.message),incomplete:true,candidates:[],licenseCompatibilityVerified:false,securityVerified:false,runtimeCostVerified:false,installationAuthorized:false};
 }
}
