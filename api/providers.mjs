// Studio Niko Design — server-only provider routing. No client keys.
const definitions = Object.freeze({
  openrouter: {key:'OPENROUTER_API_KEY', defaultModel:'openrouter/free', url:'https://openrouter.ai/api/v1/chat/completions'},
  groq: {key:'GROQ_API_KEY', defaultModel:'openai/gpt-oss-120b', url:'https://api.groq.com/openai/v1/chat/completions'},
  gemini: {key:'GEMINI_API_KEY', defaultModel:'gemini-3.5-flash-lite', url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'},
  openai: {key:'OPENAI_API_KEY', model:'OPENAI_MODEL', defaultModel:'gpt-4.1-mini', url:'https://api.openai.com/v1/responses'},
  mistral: {key:'MISTRAL_API_KEY', model:'MISTRAL_MODEL', defaultModel:'mistral-small-latest', url:'https://api.mistral.ai/v1/chat/completions'},
  agnes: {key:'AGNES_API_KEY', model:'AGNES_MODEL', defaultModel:'agnes-2.5-flash', url:'https://apihub.agnes-ai.com/v1/chat/completions'}
});
const roles = Object.freeze({innovator:'AUTOCODER_INNOVATOR_PROVIDER',architect:'AUTOCODER_ARCHITECT_PROVIDER',developer:'AUTOCODER_DEVELOPER_PROVIDER',critic:'AUTOCODER_CRITIC_PROVIDER'});
const freeNames = ['openrouter','groq','gemini'];
export const zeroCost = (env=process.env) => env.AUTOCODER_ZERO_COST === '1';
function freeAvailable(env){return freeNames.filter(name => Boolean(env[definitions[name].key]?.trim()) && (name==='openrouter' || env['AUTOCODER_'+name.toUpperCase()+'_FREE_CONFIRMED']==='1'));}
export const knownProvider = name => typeof name==='string' && Object.hasOwn(definitions,name);
export const knownRole = role => typeof role==='string' && Object.hasOwn(roles,role);
export function availableProviders(env=process.env){
  return zeroCost(env) ? freeAvailable(env) : [...Object.keys(definitions).filter(name=>!freeNames.includes(name)&&Boolean(env[definitions[name].key]?.trim())), ...freeAvailable(env)];
}
export function selectProvider({provider,role}={},env=process.env){
  const available=availableProviders(env);
  if(zeroCost(env)){
    const name=provider ?? available[0];
    if(!available.includes(name))return null;
    const d=definitions[name];
    return {name,url:d.url,key:env[d.key].trim(),model:d.defaultModel};
  }
  const name=provider??(knownRole(role)?env[roles[role]]||undefined:undefined)??(env.AUTOCODER_DEFAULT_PROVIDER||undefined)??available[0];
  if(!knownProvider(name)||!available.includes(name))return null;
  const d=definitions[name];
  return {name,url:d.url,key:env[d.key].trim(),model:(d.model ? env[d.model]?.trim() : undefined)||d.defaultModel};
}
export function providerBody(config,instructions,input,schema,maxTokens=12000,artifactName){
  if(config.name==='openai')return {model:config.model,store:false,max_output_tokens:maxTokens,instructions,input,text:{format:{type:'json_schema',name:'autocoder_project',strict:true,schema}}};
  const contents = {
    'review.json': '{"accept":true,"issues":[]}',
    'ideas.json': '{"ideas":[{"title":"Option","benefit":"Bénéfice","effort":"low","test":"Vérification concrète"}]}'
  };
  const example = JSON.stringify({plan: [], notes: '', files: [
    {name: artifactName || 'main.py', content: Object.hasOwn(contents, artifactName) ? contents[artifactName] : 'contenu demandé'}
  ]});
  const body={model:config.model,max_tokens:maxTokens,messages:[{role:'system',content:instructions+'\nRetourne exclusivement un objet JSON valide, sans balises Markdown, au format '+example+'.'},{role:'user',content:input}]};
  if(config.name==='openrouter')body.provider={max_price:{prompt:0,completion:0}};
  if(config.name==='mistral')body.response_format={type:'json_object'};
  // Agnes chat is OpenAI-compatible; JSON mode is not assumed.
  return body;
}
export function extractText(config,response){
  if(config.name==='openai')return (Array.isArray(response?.output)?response.output:[]).flatMap(item=>Array.isArray(item?.content)?item.content:[]).filter(item=>item?.type==='output_text'&&typeof item.text==='string').map(item=>item.text).join('');
  const content=response?.choices?.[0]?.message?.content;
  return typeof content==='string'?content:Array.isArray(content)?content.filter(c=>c?.type==='text'&&typeof c.text==='string').map(c=>c.text).join(''):'';
}
