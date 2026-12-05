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
 }},
 {id:'datacite',url:q=>'https://api.datacite.org/dois?'+new URLSearchParams({query:q,'page[size]':'5','fields[dois]':'doi,titles,publicationYear,rightsList'}),parse:data=>{
  if(!Array.isArray(data?.data))throw Error('Invalid response');
  return data.data.slice(0,5).map(x=>{const a=x?.attributes;return {source:'datacite',title:clean(a?.titles?.[0]?.title),doi:doiOf(a?.doi),year:yearOf(a?.publicationYear),licenseLinks:(Array.isArray(a?.rightsList)?a.rightsList:[]).slice(0,5).map(l=>licenseOf(l?.rightsUri)).filter(Boolean)};});
 }}
];
async function readJson(response){
 if(!response.ok||!response.body)throw Error('HTTP '+response.status);
 const reader=response.body.getReader(),decoder=new TextDecoder();let size=0,raw='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>256000){await reader.cancel();throw Error('Response limit');}raw+=decoder.decode(value,{stream:true});}return JSON.parse(raw+decoder.decode());}
 finally{reader.releaseLock();}
}
export async function searchKnowledge(query,{fetchImpl=globalThis.fetch,timeoutMs=3500,signal}={}){
 const q=validateKnowledgeQuery(query);
 const results=await Promise.all(sources.map(async s=>{
  const c=new AbortController(),cancel=()=>c.abort();if(signal?.aborted)cancel();signal?.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,Math.min(15000,Math.max(1,timeoutMs)));
  try{const response=await fetchImpl(s.url(q),{method:'GET',redirect:'error',credentials:'omit',headers:{Accept:'application/json'},signal:c.signal});return {source:s.id,status:'ok',rows:s.parse(await readJson(response))};}
  catch(e){return {source:s.id,status:'unavailable',reason:c.signal.aborted?'timeout-or-cancelled':/^HTTP \d{3}$/.test(e?.message)?e.message:'network-or-invalid-response',rows:[]};}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
 }));
 const byDoi=new Map();
 for(const result of results)for(const row of result.rows){
  if(!row.title||!row.doi)continue;
  const prior=byDoi.get(row.doi);
  if(prior){
   if(!prior.sources.includes(row.source))prior.sources.push(row.source);
   prior.licenseLinks=[...new Set([...prior.licenseLinks,...row.licenseLinks])];
   if(prior.year===null)prior.year=row.year;
  }else byDoi.set(row.doi,{...row,sources:[row.source],url:'https://doi.org/'+row.doi,rightsVerified:false});
 
 }
 const words=s=>new Set(s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]{3,}/gu)||[]);
 const terms=words(q);
 const references=[...byDoi.values()].map(row=>{
  const titleWords=words(row.title);
  const titleMatches=[...terms].filter(t=>titleWords.has(t)).length;
  return {...row,relevanceScore:terms.size?Math.round(100*titleMatches/terms.size):0};
 }).sort((a,b)=>b.relevanceScore-a.relevanceScore||b.sources.length-a.sources.length||a.doi.localeCompare(b.doi)).slice(0,12);
 return {kind:'bibliographic-metadata',ranking:'title-token-overlap; not evidence quality',references,sources:results.map(({source,status,reason})=>({source,status,...(reason?{reason}:{})})),partial:results.some(r=>r.status!=='ok')};
}
