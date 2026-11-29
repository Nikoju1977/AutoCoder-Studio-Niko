import assert from 'node:assert/strict';
import {localTransport} from '../agentic-pro.mjs';
const request=localTransport({model:process.env.NIKO_OLLAMA_MODEL,timeoutMs:180000});
const t=performance.now();
const result=await request({role:'architect',prompt:'Return exactly one file named plan.md. Its content must be a short nonempty software design plan for a simple car garage. No other files.',files:[{name:'app.js',content:'export const garage = [];'}]});
assert.equal(result.files.length,1);
assert.equal(result.files[0].name,'plan.md');
assert(result.files[0].content.trim().length>0);
console.log(JSON.stringify({model:process.env.NIKO_OLLAMA_MODEL,elapsedMs:Math.round(performance.now()-t),role:'architect',structuredResponse:true,fullTeamExecuted:false,publicationAuthorized:false}));
