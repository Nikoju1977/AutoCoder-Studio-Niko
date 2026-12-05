import test from 'node:test';
import assert from 'node:assert/strict';
import {readOpenArticle} from '../knowledge-documents.mjs';
import {createGateway,createClient} from '../native-protocol.mjs';
const fixture=(license='CC BY',id='123')=>[{documents:[{id,infons:{license},passages:[
 {offset:0,infons:{section_type:'TITLE',type:'front'},text:'Signal processing'},
 {offset:20,infons:{section_type:'METHODS',type:'paragraph'},text:'Signal processing Fourier transform methods.'},
 {offset:80,infons:{section_type:'REF',type:'paragraph'},text:'Signal processing bibliography'},
 {offset:100,infons:{section_type:'RESULTS',type:'paragraph'},text:'Unrelated material.'}
]}]}];
test('permitted article is retrieved and ranked with provenance',async()=>{
 const r=await readOpenArticle('PMC123','signal processing',{fetchImpl:async(url,o)=>{assert.equal(new URL(url).hostname,'www.ncbi.nlm.nih.gov');assert.equal(o.redirect,'error');assert.equal(o.credentials,'omit');return Response.json(fixture());}});
 assert.equal(r.passages.length,1);assert.equal(r.passages[0].offset,20);assert.equal(r.license,'CC BY');assert.equal(r.persistent,false);
});
test('unknown, restrictive, or conflicting license and wrong identity are rejected',async()=>{
 for(const license of ['CC BY-NC','CC BY-SA','CC BY-ND','unknown',''])await assert.rejects(readOpenArticle('PMC123','signal',{fetchImpl:async()=>Response.json(fixture(license))}),/License/);
 await assert.rejects(readOpenArticle('PMC123','signal',{fetchImpl:async()=>Response.json(fixture('CC BY','456'))}),/identity/);
 const conflicted=fixture();conflicted[0].documents[0].passages[0].infons.license='CC BY-NC';
 await assert.rejects(readOpenArticle('PMC123','signal',{fetchImpl:async()=>Response.json(conflicted)}),/License/);
});
test('no arbitrary IDs or oversized responses',async()=>{
 await assert.rejects(readOpenArticle('https://example.com','signal',{fetchImpl:()=>assert.fail('network')}),/PMCID/);
 await assert.rejects(readOpenArticle('PMC123','signal',{fetchImpl:async()=>new Response('x'.repeat(2000001))}),/limit/);
});
test('native read requires explicit network permission',async()=>{
 const fetchImpl=async()=>Response.json(fixture());
 await assert.rejects(createClient(createGateway({fetchImpl}).dispatch).call('knowledge.read',{pmcid:'PMC123',query:'signal'}),/TOOL_DENIED/);
 const client=createClient(createGateway({permissions:['knowledge.public.read'],fetchImpl}).dispatch);
 assert.equal((await client.call('knowledge.read',{pmcid:'PMC123',query:'signal'})).passages.length,1);
});
