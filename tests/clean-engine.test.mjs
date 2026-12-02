import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectCleanup,compareVariants,normalizeTree} from '../clean-engine.mjs';
const blob=(path,n,size=100)=>({type:'blob',path,sha:n.repeat(40),size});
const tree=(...files)=>({truncated:false,tree:files});
test('byte-identical duplicates are review candidates, never deletions',()=>{
 const r=inspectCleanup(tree(blob('a.js','a'),blob('b.js','a'),blob('.DS_Store','b'),blob('asset.bin','c',6000000),blob('.github/workflows/ci.yml','d')));
 assert.equal(r.files,5);assert.equal(r.candidates.length,3);assert.equal(r.automaticDeletion,false);assert.equal(r.estimatedDiskSavings,null);assert.deepEqual(r.workflows,['.github/workflows/ci.yml']);
});
test('variant comparison preserves distinct source and detects relocated identical blobs',()=>{
 const a=tree(blob('index.html','a'),blob('test.js','b'),blob('README.md','c'));
 const b=tree(blob('other/index.html','a'),blob('test.js','d'));
 const r=compareVariants(a,b);assert.equal(r.identicalBlobs,1);assert.deepEqual(r.uniqueCodePaths,['test.js']);assert.equal(r.classification,'distinct_code_requires_review');
});
test('truncated inventory never establishes absence',()=>{
 const a={...tree(blob('README.md','a')),truncated:true};
 assert.equal(inspectCleanup(a).documentationOnly,false);assert.equal(compareVariants(a,tree()).classification,'incomplete_inventory');
});
test('reject duplicate paths, traversal and invalid hashes',()=>{
 assert.throws(()=>normalizeTree(tree(blob('../x','a'))));
 assert.throws(()=>normalizeTree(tree(blob('x','a'),blob('x','b'))));
 assert.throws(()=>normalizeTree(tree(blob('x','z'))));
 assert.equal(inspectCleanup(tree(blob('README.md','a'))).documentationOnly,true);
});
