// Read bounded PMC open-access BioC documents. No arbitrary URL, file, or executable content.
import {validateKnowledgeQuery} from './knowledge-engine.mjs';
export function validatePmcid(id){
 if(typeof id!=='string'||!/^PMC[1-9]\d{0,9}$/.test(id))throw Error('Invalid PMCID');
 return id;
}
const permitted=new Set(['CC BY','CC BY 2.0','CC BY 2.5','CC BY 3.0','CC BY 4.0','CC0','CC0 1.0']);
const text=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):'';
const words=s=>new Set(s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]{3,}/gu)||[]);
const score=(a,b)=>[...a].filter(w=>b.has(w)).length;
async function boundedJSON(response){
 if(!response.ok||!response.body)throw Error('PMC upstream HTTP '+response.status);
 const reader=response.body.getReader(),decoder=new TextDecoder();let size=0,raw='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2000000){await reader.cancel();throw Error('PMC response limit');}raw+=decoder.decode(value,{stream:true});}try{return JSON.parse(raw+decoder.decode());}catch{throw Error('PMC returned non-JSON content; document may be unavailable');}}
 finally{reader.releaseLock();}
}
export async function readOpenArticle(pmcid,query,{fetchImpl=globalThis.fetch,signal,timeoutMs=8000}={}){
 const id=validatePmcid(pmcid),q=validateKnowledgeQuery(query);
 const c=new AbortController(),cancel=()=>c.abort();if(signal?.aborted)throw Error('Cancelled');
 signal?.addEventListener('abort',cancel,{once:true});const timer=setTimeout(cancel,Math.min(15000,Math.max(1,timeoutMs)));
 try{
  const response=await fetchImpl('https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/'+id+'/unicode',{method:'GET',redirect:'error',credentials:'omit',headers:{Accept:'application/json'},signal:c.signal});
  const data=await boundedJSON(response);
  const collections=Array.isArray(data)?data:[data];
  const docs=collections.flatMap(x=>Array.isArray(x?.documents)?x.documents:[]);
  if(docs.length!==1)throw Error('Unexpected PMC document count');
  const doc=docs[0],passages=Array.isArray(doc.passages)?doc.passages:[];
  const identity=String(doc.id??'');
  if(identity!==id&&'PMC'+identity!==id)throw Error('PMC identity mismatch');
  const front=passages.find(p=>p?.infons?.section_type==='TITLE'||p?.infons?.type==='front');
  const licenseValues=[doc.infons?.license,front?.infons?.license].filter(v=>typeof v==='string'&&v.trim()).map(v=>v.trim().toUpperCase());
  if(!licenseValues.length||licenseValues.some(v=>!permitted.has(v)))throw Error('License not explicitly permitted');
  const terms=words(q),ranked=[];
  for(const p of passages.slice(0,2000)){
   const section=text(p?.infons?.section_type,60).toUpperCase();
   // Exclude references, figures, tables, supplements, and unknown section types.
   if(!['ABSTRACT','INTRO','METHODS','RESULTS','DISCUSS','CONCL','INTRODUCTION','DISCUSSION','CONCLUSION'].includes(section))continue;
   if(!['paragraph','abstract','abstract_text'].includes(p?.infons?.type))continue;
   if(!Number.isSafeInteger(p.offset)||p.offset<0||typeof p.text!=='string')continue;
   const content=p.text.slice(0,20000);
   for(let start=0;start<content.length;start+=1000){
    const excerpt=text(content.slice(start,start+1000),1000),matches=score(terms,words(excerpt));
    if(matches)ranked.push({section,offset:p.offset,chunkIndex:Math.floor(start/1000),text:excerpt,matches});
   }
  }
  ranked.sort((a,b)=>b.matches-a.matches||a.offset-b.offset||a.chunkIndex-b.chunkIndex);
  return {kind:'open-article-excerpts',pmcid:id,source:'ncbi-bioc',url:'https://pmc.ncbi.nlm.nih.gov/articles/'+id+'/',license:licenseValues[0],licenseStatus:'provider-declared; verify attribution and third-party rights',title:text(front?.text,400),attribution:Object.fromEntries(Object.entries(front?.infons||{}).filter(([k,v])=>/^(author|authors|copyright|journal|doi|year|license)([_-].*)?$/i.test(k)&&typeof v==='string').slice(0,40).map(([k,v])=>[k,text(v,500)])),passages:ranked.slice(0,6),ranking:'lexical-overlap',fullTextRead:true,coverage:'selected text passages only; not figures, equations or tables',persistent:false};
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
