// Public bibliographic metadata only. No full text or arbitrary URLs.
const clean=(v,n=400)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):'';
export function validateKnowledgeQuery(q){
 if(typeof q!=='string'||q.trim().length<3||q.length>180||/[\u0000-\u001f\u007f]/.test(q))throw Error('Invalid public search query');
 return q.trim();
}
const doiOf=v=>{const s=clean(v,200).toLowerCase();return /^10\.\d{4,9}\/[a-z0-9._;()/:+-]+$/i.test(s)?s:null;};
const yearOf=v=>{const n=Number(v);return Number.isInteger(n)&&n>=1500&&n<=2100?n:null;};
const licenseOf=v=>{try{const u=new URL(v);return u.protocol==='https:'&&u.hostname==='creativecommons.org'&&/^\/(licenses|publicdomain)\//.test(u.pathname)?u.href:null;}catch{return null;}};
const sources=[
 {id:'crossref',url:q=>'https://api.crossref.org/works?'+new URLSearchParams({'query.bibliographic':q,rows:'5',select:'DOI,title,published,license'}),parse:data=>{
  if(!Array.isArray(data?.message?.items))throw Error('Invalid response');
  return data.message.items.slice(0,5).map(x=>({source:'crossref',title:clean(x?.title?.[0]),doi:doiOf(x?.DOI),year:yearOf(x?.published?.['date-parts']?.[0]?.[0]),licenseLinks:(Array.isArray(x?.license)?x.license:[]).slice(0,5).map(l=>licenseOf(l?.URL)).filter(Boolean)}));
 }},
 {id:'europepmc',url:q=>'https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+new URLSearchParams({query:q,format:'json',resultType:'lite',pageSize:'5'}),parse:data=>{
  if(!Array.isArray(data?.resultList?.result))throw Error('Invalid response');
  return data.resultList.result.slice(0,5).map(x=>({source:'europepmc',title:clean(x?.title),doi:doiOf(x?.doi),year:yearOf(x?.pubYear),licenseLinks:[]}));
 }}
];
async function readJson(response){
 if(!response.ok||!response.body)throw Error('Upstream unavailable');
 const reader=response.body.getReader(),decoder=new TextDecoder();let size=0,raw='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>256000){await reader.cancel();throw Error('Response limit');}raw+=decoder.decode(value,{stream:true});}return JSON.parse(raw+decoder.decode());}
 finally{reader.releaseLock();}
}
export async function searchKnowledge(query,{fetchImpl=globalThis.fetch,timeoutMs=3500,signal}={}){
 const q=validateKnowledgeQuery(query);
 const results=await Promise.all(sources.map(async s=>{
  const c=new AbortController(),cancel=()=>c.abort();if(signal?.aborted)cancel();signal?.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,Math.min(5000,Math.max(1,timeoutMs)));
  try{const response=await fetchImpl(s.url(q),{method:'GET',redirect:'error',credentials:'omit',headers:{Accept:'application/json'},signal:c.signal});return {source:s.id,status:'ok',rows:s.parse(await readJson(response))};}
  catch{return {source:s.id,status:'unavailable',rows:[]};}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
 }));
 const seen=new Set(),references=[];
 for(const result of results)for(const row of result.rows){
  if(!row.title||!row.doi||seen.has(row.doi))continue;
  seen.add(row.doi);references.push({...row,url:'https://doi.org/'+row.doi,rightsVerified:false});
 }
 return {kind:'bibliographic-metadata',references,sources:results.map(({source,status})=>({source,status})),partial:results.some(r=>r.status!=='ok')};
}
