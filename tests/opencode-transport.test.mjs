import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {createOpenCodeTransport,parseOpenCodeReply} from '../opencode-transport.mjs';
test('OpenCode rejects malformed or unsafe output',()=>{
 assert.throws(()=>parseOpenCodeReply('not json'));
 assert.throws(()=>parseOpenCodeReply('{"files":[],"other":true}'));
 assert.throws(()=>createOpenCodeTransport({model:'--bad'}));
});
test('OpenCode uses temporary cwd, denies tools, pins model and cleans up (mock CLI)',async()=>{
 let cwd;
 const request=createOpenCodeTransport({model:'local/model',executeImpl:async(cmd,args,opts)=>{
  cwd=opts.cwd;
  assert.equal(cmd,'opencode');assert.equal(opts.shell,false);
  assert.ok(args.includes('--standalone'));assert.ok(args.includes('local/model'));
  assert.ok(!args.includes('--auto'));
  const config=JSON.parse(await readFile(join(cwd,'opencode.json'),'utf8'));
  assert.equal(config.agents['cmx-review'].permissions[0].effect,'deny');
  return {stdout:JSON.stringify({files:[{name:'plan.md',content:'Review the syntax.'}]})};
 }});
 assert.deepEqual(await request({role:'architect',provider:'opencode',prompt:'Plan repair',files:[{name:'file-1.js',content:'const x=1;'}]}),{files:[{name:'plan.md',content:'Review the syntax.'}]});
 await assert.rejects(stat(cwd),{code:'ENOENT'});
});
test('OpenCode fails closed on CLI failure or wrong provider',async()=>{
 const request=createOpenCodeTransport({model:'local/model',executeImpl:async()=>{throw Error('offline');}});
 const args={role:'critic',prompt:'Review syntax',files:[{name:'file-1.js',content:'const x=1;'}]};
 await assert.rejects(request({...args,provider:'opencode'}),/execution failed/);
 await assert.rejects(request({...args,provider:'auto'}),/Invalid agent/);
});
