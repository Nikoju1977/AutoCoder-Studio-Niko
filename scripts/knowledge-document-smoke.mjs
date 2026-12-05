import assert from 'node:assert/strict';
import {readOpenArticle} from '../knowledge-documents.mjs';
const r=await readOpenArticle('PMC6748740','text mining articles',{timeoutMs:15000});
assert.equal(r.pmcid,'PMC6748740');assert.ok(r.passages.length,'No relevant passages');console.log(JSON.stringify({pmcid:r.pmcid,license:r.license,passages:r.passages.length}));
