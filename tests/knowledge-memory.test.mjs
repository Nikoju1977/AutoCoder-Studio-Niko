import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createKnowledgeMemory} from '../knowledge-memory.mjs';
const fixture=license=>[{documents:[{id:'123',infons:{license},passages:[{offset:0,infons:{section_type:'TITLE',type:'front',author:'Example Author'},text:'Signal processing'},{offset:20,infons:{section_type:'METHODS',type:'paragraph'},text:'Fourier transform signal processing'}]}]}];
test('ingest persists and reopens without network; removal and deduplication',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'niko-knowledge-'));try{
 const path=join(dir,'memory.json');const m=createKnowledgeMemory({path,fetchImpl:async()=>Response.json(fixture('CC BY'))});
 await Promise.all([m.ingest('PMC123','signal'),m.ingest('PMC123','signal')]);assert.equal((await m.status()).documents,1);
 const reopened=createKnowledgeMemory({path,fetchImpl:()=>assert.fail('network')});const r=await reopened.search('Fourier');
 assert.equal(r.hits.length,1);assert.equal(r.hits[0].pmcid,'PMC123');assert.equal(r.hits[0].attribution.author,'Example Author');
 assert.equal((await reopened.remove('PMC123')).removed,1);assert.equal((await m.status()).documents,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('restrictive license never enters memory and corrupt storage fails closed',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'niko-knowledge-'));try{
 const path=join(dir,'memory.json');const m=createKnowledgeMemory({path,fetchImpl:async()=>Response.json(fixture('CC BY-NC'))});
 await assert.rejects(m.ingest('PMC123','signal'),/License/);assert.equal((await m.status()).documents,0);
 await writeFile(path,'{"version":1,"documents":[{}]}');await assert.rejects(m.search('signal'),/Invalid memory/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
