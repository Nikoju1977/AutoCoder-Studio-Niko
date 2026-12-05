import test from 'node:test';
import assert from 'node:assert/strict';
import {researchWithSpecialist,searchPubMed} from '../specialist-engine.mjs';
const q={domain:'medical',provider:'local',publicResearch:true,question:'Public literature on MRI segmentation'};
test('local medical model, no network external and no API key',async()=>{
 const r=await researchWithSpecialist(q,{env:{NIKO_MEDICAL_LOCAL_MODEL:'medgemma'},fetchImpl:async(url,o)=>{assert.equal(url,'http://127.0.0.1:8080/v1/chat/completions');assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,undefined);return Response.json({choices:[{message:{content:'Educational overview'}}]});}});assert.equal(r.clinicalValidation,false);
});
test('rejects unconfirmed public use and non-medical or paid models before network',async()=>{
 for(const [input,env] of [[{...q,publicResearch:false},{}],[q,{NIKO_MEDICAL_LOCAL_MODEL:'general'}],[{...q,provider:'openrouter-free'},{NIKO_MEDICAL_FREE_MODEL:'org/medgemma',NIKO_OPENROUTER_KEY:'test'}]])await assert.rejects(researchWithSpecialist(input,{env,fetchImpl:()=>assert.fail('network')}));
});
test('free cloud catalog check denies paid pricing and refuses fallback',async()=>{
 const input={...q,provider:'openrouter-free'},env={NIKO_MEDICAL_FREE_MODEL:'org/medgemma:free',NIKO_OPENROUTER_KEY:'test-key'};
 let calls=0;await assert.rejects(researchWithSpecialist(input,{env,fetchImpl:async()=>{calls++;return Response.json({data:[{id:env.NIKO_MEDICAL_FREE_MODEL,pricing:{prompt:'0',completion:'1'}}]});}}),/pricing/);assert.equal(calls,1);
 const r=await researchWithSpecialist(input,{env,fetchImpl:async(url,o)=>url.endsWith('/models')?Response.json({data:[{id:env.NIKO_MEDICAL_FREE_MODEL,pricing:{prompt:'0',completion:'0'}}]}):(assert.equal(JSON.parse(o.body).provider.allow_fallbacks,false),Response.json({model:env.NIKO_MEDICAL_FREE_MODEL,choices:[{message:{content:'Research'}}]}))});assert.equal(r.researchOnly,true);
});
test('PubMed only fixed endpoint and validated identifiers',async()=>{
 const r=await searchPubMed('MRI segmentation',{fetchImpl:async(url,o)=>{assert.equal(new URL(url).hostname,'eutils.ncbi.nlm.nih.gov');assert.equal(o.credentials,'omit');return Response.json({esearchresult:{idlist:['123','123','javascript:bad']}});}});assert.equal(r.references.length,1);assert.equal(r.references[0].pmid,'123');
});
