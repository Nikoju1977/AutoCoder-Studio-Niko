import test from 'node:test';
import assert from 'node:assert/strict';
import {searchKnowledge,validateKnowledgeQuery} from '../knowledge-engine.mjs';
const cross={message:{items:[{DOI:'10.1234/ABC',title:['Audio research'],published:{'date-parts':[[2024]]},license:[{URL:'https://creativecommons.org/licenses/by/4.0/'}]}]}};
const pmc={resultList:{result:[{doi:'10.1234/abc',title:'Duplicate'},{doi:'10.1234/def',title:'Second',pubYear:'2023'},{doi:'javascript:bad',title:'Invalid'}]}};
test('fixed hosts, metadata normalization, deduplication and no rights claim',async()=>{
 const urls=[];
 const r=await searchKnowledge('signal processing',{fetchImpl:async(url,opts)=>{urls.push(new URL(url));assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');return Response.json(url.includes('crossref')?cross:pmc);}});
 assert.deepEqual(urls.map(x=>x.hostname).sort(),['api.crossref.org','www.ebi.ac.uk']);
 assert.equal(r.references.length,2);assert.equal(r.references[0].doi,'10.1234/abc');
 assert.equal(r.references[0].rightsVerified,false);assert.equal(r.partial,false);
 assert.equal(urls[0].searchParams.get('query.bibliographic'),'signal processing');
});
test('partial outage preserves successful source',async()=>{
 const r=await searchKnowledge('audio',{fetchImpl:async url=>url.includes('crossref')?Response.json(cross):new Response('',{status:429})});
 assert.equal(r.partial,true);assert.equal(r.references.length,1);assert.equal(r.sources[1].status,'unavailable');
});
test('bad response and oversized body are rejected',async()=>{
 const r=await searchKnowledge('audio',{fetchImpl:async url=>url.includes('crossref')?new Response('x'.repeat(256001)):Response.json({})});
 assert.equal(r.partial,true);assert.equal(r.references.length,0);
});
test('invalid input rejected without network',async()=>{
 for(const q of ['',null,'x'.repeat(181),'abc\nxyz'])assert.throws(()=>validateKnowledgeQuery(q));
 let calls=0;await assert.rejects(searchKnowledge('',{fetchImpl:async()=>{calls++;}}));assert.equal(calls,0);
});
test('timeouts degrade without stopping generation',async()=>{
 const r=await searchKnowledge('audio',{timeoutMs:5,fetchImpl:async(_,opts)=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}))});
 assert.equal(r.partial,true);assert.equal(r.references.length,0);
});
