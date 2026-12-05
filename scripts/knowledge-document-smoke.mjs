import assert from 'node:assert/strict';
import {readOpenArticle} from '../knowledge-documents.mjs';
const r=await readOpenArticle('PMC1790863','phenotypic complexity',{timeoutMs:15000});
assert.equal(r.pmcid,'PMC1790863');assert.ok(r.passages.length,'No relevant passages');console.log(JSON.stringify({pmcid:r.pmcid,license:r.license,passages:r.passages.length}));
