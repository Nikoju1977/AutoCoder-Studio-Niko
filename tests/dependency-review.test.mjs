import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewDependencies} from '../dependency-review.mjs';
test('recognizes CSS imports, aliases, scoped imports and script references',()=>{
 const r=reviewDependencies({dependencies:{shadcn:'1','@scope/icons':'1',motion:'1',unused:'1'},devDependencies:{vite:'1'},scripts:{build:'vite build'}},[{path:'src/style.css',content:'@import "shadcn/tailwind.css";'},{path:'src/app.ts',content:'import {A} from "@scope/icons";'},{path:'vite.config.ts',content:'include: ["motion/react"]'}]);
 const by=Object.fromEntries(r.rows.map(x=>[x.name,x]));
 assert.equal(by.shadcn.status,'literal_reference_found');
 assert.equal(by['@scope/icons'].status,'literal_reference_found');
 assert.equal(by.motion.status,'literal_reference_found');
 assert.equal(by.vite.status,'literal_reference_found');
 assert.equal(by.unused.status,'review_no_literal_reference');
 assert.equal(r.automaticRemoval,false);
});
test('lockfiles and installed packages do not establish use',()=>{
 const r=reviewDependencies({dependencies:{foo:'1'}},[{path:'package-lock.json',content:'"foo": "1"'},{path:'node_modules/foo/index.js',content:'foo'}]);
 assert.equal(r.rows[0].status,'review_no_literal_reference');
});
test('partial scan never asserts a missing reference',()=>{
 const r=reviewDependencies({dependencies:{foo:'1'}},[],{partial:true});
 assert.equal(r.rows[0].status,'incomplete_scan');
});
test('does not confuse package names or permit traversal',()=>{
 const r=reviewDependencies({dependencies:{foo:'1', 'foo-bar':'1'}},[{path:'index.js',content:'import "foo-bar"'}]);
 assert.equal(r.rows[0].status,'review_no_literal_reference');assert.equal(r.rows[1].status,'literal_reference_found');
 assert.throws(()=>reviewDependencies({},[{path:'../private.js',content:'x'}]));
});
test('documentation and peer metadata count only as literal evidence',()=>{
 const r=reviewDependencies({peerDependencies:{foo:'1'},overrides:{foo:'1'}},[{path:'README.md',content:'foo'}]);
 assert.deepEqual(r.rows[0].references,['README.md','package.json (non-dependency metadata)']);
 assert.equal(r.semanticAnalysis,false);
});
