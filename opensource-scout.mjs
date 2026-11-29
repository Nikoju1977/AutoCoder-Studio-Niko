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
