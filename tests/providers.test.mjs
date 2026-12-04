import test from 'node:test';
import assert from 'node:assert/strict';
import { availableProviders,selectProvider,providerBody,extractText } from '../api/providers.mjs';
test('providers coexist and preserve OpenAI default',()=>{
 const env={OPENAI_API_KEY:'a',MISTRAL_API_KEY:'b',AGNES_API_KEY:'c'};
 assert.deepEqual(availableProviders(env),['openai','mistral','agnes']);
 assert.equal(selectProvider({},env).name,'openai');
 assert.equal(selectProvider({provider:'agnes'},env).name,'agnes');
});
test('role configuration and explicit choice',()=>{
 const env={MISTRAL_API_KEY:'b',AGNES_API_KEY:'c',AUTOCODER_ARCHITECT_PROVIDER:'agnes',AUTOCODER_DEFAULT_PROVIDER:'mistral'};
 assert.equal(selectProvider({role:'architect'},env).name,'agnes');
 assert.equal(selectProvider({role:'critic'},env).name,'mistral');
 assert.equal(selectProvider({role:'architect',provider:'mistral'},env).name,'mistral');
 assert.equal(selectProvider({provider:'openai'},env),null);
 assert.equal(selectProvider({provider:'https://example.com'},env),null);
});
test('official endpoint and Mistral JSON output',()=>{
 const c=selectProvider({provider:'mistral'},{MISTRAL_API_KEY:'b'});
 assert.equal(c.url,'https://api.mistral.ai/v1/chat/completions');
 assert.deepEqual(providerBody(c,'system','input',{}).response_format,{type:'json_object'});
 assert.equal(extractText(c,{choices:[{message:{content:'{}'}}]}),'{}');
});
test('Agnes uses compatible chat without unverified JSON parameter',()=>{
 const c=selectProvider({provider:'agnes'},{AGNES_API_KEY:'c'});
 assert.equal(c.url,'https://apihub.agnes-ai.com/v1/chat/completions');
 assert.equal(providerBody(c,'system','input',{}).response_format,undefined);
 assert.equal(extractText(c,{choices:[{message:{content:'{}'}}]}),'{}');
});

test('Agnes works as the sole configured provider', () => {
  const env = {AGNES_API_KEY: 'mock-key', AUTOCODER_DEFAULT_PROVIDER: 'agnes'};
  assert.deepEqual(availableProviders(env), ['agnes']);
  const config = selectProvider({}, env);
  assert.equal(config.url, 'https://apihub.agnes-ai.com/v1/chat/completions');
  const body = providerBody(config, 'system', 'input', {});
  assert.equal(body.model, 'agnes-2.5-flash');
  assert.equal(body.messages[1].content, 'input');
  assert.equal(extractText(config, {choices: [{message: {content: '{"files":[]}'}}]}), '{"files":[]}');
});

test('Agnes receives the expected artifact in the role-specific response example', () => {
  const config = selectProvider({provider: 'agnes'}, {AGNES_API_KEY: 'mock-key'});
  for (const name of ['plan.md', 'review.json']) {
    const body = providerBody(config, 'consigne', '{}', {}, 1024, name);
    assert.ok(body.messages[0].content.includes('"name":"' + name + '"'));
    assert.ok(!body.messages[0].content.includes('main.py'));
  }
});

test('zero-cost mode fails closed with legacy keys only',()=>{
 const env={AUTOCODER_ZERO_COST:'1',OPENAI_API_KEY:'a',AGNES_API_KEY:'b',MISTRAL_API_KEY:'c',AUTOCODER_DEFAULT_PROVIDER:'agnes'};
 assert.deepEqual(availableProviders(env),[]);
 assert.equal(selectProvider({},env),null);
 assert.equal(selectProvider({provider:'agnes'},env),null);
});
test('free router pins model and zero price despite model overrides',()=>{
 const env={AUTOCODER_ZERO_COST:'1',OPENROUTER_API_KEY:'mock',OPENROUTER_MODEL:'paid-model',AUTOCODER_DEFAULT_PROVIDER:'openai',OPENAI_API_KEY:'paid'};
 const c=selectProvider({},env);
 assert.equal(c.model,'openrouter/free');
 assert.equal(c.name,'openrouter');
 assert.deepEqual(providerBody(c,'system','input',{}).provider.max_price,{prompt:0,completion:0});
 assert.equal(selectProvider({provider:'openai'},env),null);
});
test('Groq and Gemini require explicit free account confirmation',()=>{
 const env={AUTOCODER_ZERO_COST:'1',GROQ_API_KEY:'g',GEMINI_API_KEY:'x'};
 assert.deepEqual(availableProviders(env),[]);
 env.AUTOCODER_GROQ_FREE_CONFIRMED='1';
 env.AUTOCODER_GEMINI_FREE_CONFIRMED='1';
 assert.deepEqual(availableProviders(env),['groq','gemini']);
 assert.equal(selectProvider({},env).model,'openai/gpt-oss-120b');
 assert.equal(selectProvider({provider:'gemini'},env).model,'gemini-3.5-flash-lite');
});
