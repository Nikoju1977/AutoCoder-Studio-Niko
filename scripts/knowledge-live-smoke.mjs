import assert from 'node:assert/strict';
import {searchKnowledge} from '../knowledge-engine.mjs';
const query='machine learning';
const expected=['crossref','europepmc','datacite'];
let result;
for(let attempt=1;attempt<=2;attempt++){
 result=await searchKnowledge(query,{timeoutMs:15000});
 console.log(JSON.stringify({attempt,sources:result.sources,referenceCount:result.references.length,coverage:Object.fromEntries(expected.map(id=>[id,result.references.filter(r=>r.sources.includes(id)).length]))}));
 if(!result.partial&&expected.every(id=>result.references.some(r=>r.sources.includes(id))))break;
 if(attempt===1)await new Promise(resolve=>setTimeout(resolve,3000));
}
assert.deepEqual(result.sources.map(x=>x.source).sort(),[...expected].sort());
assert.equal(result.partial,false,'A bibliographic source is unavailable');
for(const id of expected)assert.ok(result.references.some(r=>r.sources.includes(id)),'No DOI result for '+id);
for(const r of result.references){assert.ok(r.doi.startsWith('10.'));assert.equal(r.rightsVerified,false);assert.equal(r.url,'https://doi.org/'+r.doi);}
console.log('Live bibliographic smoke test passed; no model generation or full text was tested.');
