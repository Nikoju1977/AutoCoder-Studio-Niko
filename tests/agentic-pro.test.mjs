import test from 'node:test';
import assert from 'node:assert/strict';
import {roles,localTransport,runPro} from '../agentic-pro.mjs';
const files=[{name:'app.js',content:'const a=1;'}];
const artifact=(name,content)=>({files:[{name,content}]});
test('12 distinct roles',()=>assert.equal(new Set(roles).size,12));
test('loopback and no API key',async()=>{
 const request=localTransport({model:'local',fetchImpl:async(url,o)=>{assert.equal(url,'http://127.0.0.1:11434/api/chat');assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,undefined);return {ok:true,json:async()=>({done:true,message:{content:JSON.stringify({plan:'plan'})}})};}});
 assert.deepEqual(await request({role:'architect',prompt:'Plan',files}),artifact('plan.md','plan'));
});
test('rejects cloud model',()=>assert.throws(()=>localTransport({model:'x:cloud'})));
test('all roles sequential with fake responses, no publishing',async()=>{
 const seen=[];const request=async({role})=>{seen.push(role);switch(role){
 case 'innovator':return artifact('ideas.json',JSON.stringify({ideas:[{title:'A',benefit:'B',effort:'low',test:'C'}]}));
 case 'architect':return artifact('plan.md','Plan');
 case 'developer':return artifact('app.js','const a=2;');
 case 'critic':return artifact('review.json',JSON.stringify({accept:true,issues:[]}));
 default:return artifact('review.json',JSON.stringify({accept:true,note:'OK'}));}};
 const r=await runPro({prompt:'Améliore app',files,request});
 assert.equal(r.status,'review_required');assert.deepEqual(seen,roles);assert.equal(r.calls,12);assert.equal(r.testsExecuted,false);assert.equal(r.publicationAuthorized,false);
});
test('code mode collects all roles after a veto without exposing a blocked proposal',async()=>{
 const r=await runPro({prompt:'Améliore app',files,request:async({role})=>role==='analyst'?artifact('review.json','{"accept":false,"note":"Risque"}'):role==='developer'?artifact('app.js','const a=2;'):designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.calls,12);assert.deepEqual(r.completedRoles,roles);assert.deepEqual(r.vetoes,['analyst']);assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);
});
test('invalid output blocks',async()=>{const r=await runPro({prompt:'Améliore app',files,request:async()=>artifact('review.json','{}')});assert.equal(r.status,'blocked');});

test('review transport uses a direct constrained schema and preserves veto',async()=>{
 const request=localTransport({model:'local',fetchImpl:async(url,o)=>{const body=JSON.parse(o.body);assert.deepEqual(body.format.required,['accept','note']);return {ok:true,json:async()=>({done:true,message:{content:'{"accept":false,"note":"Risk"}'}})};}});
 assert.deepEqual(await request({role:'analyst',prompt:'Review',files}),artifact('review.json','{"accept":false,"note":"Risk"}'));
});
test('reject malformed direct review',async()=>{
 const request=localTransport({model:'local',fetchImpl:async()=>({ok:true,json:async()=>({done:true,message:{content:'{"accept":"yes","note":"Risk"}'}})})});
 await assert.rejects(request({role:'security',prompt:'Review',files}),/Invalid structured/);
});

test('model retention stays bounded and is passed to the loopback transport',async()=>{
 assert.throws(()=>localTransport({model:'local',keepAliveSeconds:301}));
 assert.throws(()=>localTransport({model:'local',keepAliveSeconds:-1}));
 const request=localTransport({model:'local',keepAliveSeconds:300,fetchImpl:async(url,o)=>{assert.equal(JSON.parse(o.body).keep_alive,300);return {ok:true,json:async()=>({done:true,message:{content:JSON.stringify({plan:'plan'})}})};}});
 assert.deepEqual(await request({role:'architect',prompt:'Plan',files}),artifact('plan.md','plan'));
});

test('design phase reaches all roles without pretending to execute tests',async()=>{
 const seen=[];const request=async({role,prompt})=>{seen.push(role);assert.match(prompt,/PHASE CONCEPTION NON EXECUTABLE/);switch(role){
 case 'innovator':return artifact('ideas.json',JSON.stringify({ideas:[{title:'A',benefit:'B',effort:'low',test:'C'}]}));
 case 'architect':return artifact('plan.md','Plan');
 case 'developer':return artifact('design-proposal.md','Planifier tests et droits avant intégration.');
 case 'critic':return artifact('review.json',JSON.stringify({accept:true,issues:[]}));
 default:return artifact('review.json',JSON.stringify({accept:true,note:'Vérifications à planifier'}));}};
 const r=await runPro({prompt:'Conception véhicules',files,request,designOnly:true});
 assert.equal(r.status,'review_required');assert.deepEqual(seen,roles);assert.equal(r.calls,12);assert.equal(r.designOnly,true);assert.equal(r.testsExecuted,false);assert.equal(r.publicationAuthorized,false);
});
const designReply=role=>role==='innovator'?artifact('ideas.json',JSON.stringify({ideas:[{title:'A',benefit:'B',effort:'low',test:'C'}]})):role==='architect'?artifact('plan.md','Plan'):role==='developer'?artifact('design-proposal.md','Plan non executable'):role==='critic'?artifact('review.json',JSON.stringify({accept:true,issues:[]})):artifact('review.json',JSON.stringify({accept:true,note:'OK'}));
test('design completes diagnostics after a veto but withholds proposal',async()=>{
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async({role})=>role==='analyst'?artifact('review.json',JSON.stringify({accept:false,note:'Risque concret'})):designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.calls,12);assert.deepEqual(r.completedRoles,roles);assert.equal(r.orchestrationComplete,true);assert.deepEqual(r.vetoes,['analyst']);assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);
});
test('critic and security vetoes remain sticky',async()=>{
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async({role})=>role==='critic'?artifact('review.json',JSON.stringify({accept:false,issues:['Risk']})):role==='security'?artifact('review.json',JSON.stringify({accept:false,note:'Risk'})):designReply(role)});
 assert.deepEqual(r.vetoes,['critic','security']);assert.equal(r.status,'blocked');assert.equal(r.proposal,null);assert.equal(r.orchestrationComplete,true);
});
test('one transient retry is recorded, not counted as another completed role',async()=>{
 let first=true;const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async({role})=>{if(role==='analyst'&&first){first=false;throw Object.assign(Error('Timeout'),{name:'TimeoutError'});}return designReply(role);}});
 assert.equal(r.status,'review_required');assert.equal(r.calls,13);assert.deepEqual(r.completedRoles,roles);assert.equal(r.trace.filter(x=>x.status==='failed').length,1);assert.equal(r.publicationAuthorized,false);
});
test('malformed output and permanent transport failure stop immediately',async()=>{
 for(const bad of [()=>artifact('review.json','{}'),()=>{throw Error('Ollama HTTP 403');}]){
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async()=>bad()});
 assert.equal(r.status,'blocked');assert.equal(r.calls,1);assert.equal(r.orchestrationComplete,false);assert.equal(r.proposal,null);
 }
});
test('bounded upstream reviews and document reach downstream roles',async()=>{
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async({role,files:context})=>{
 if(role==='innovator')assert.equal(JSON.parse(context.find(x=>x.name==='agent-review-context.json').content).length,5);
 if(role==='release'){assert(context.some(x=>x.name==='design-proposal.md'));assert(!context.some(x=>x.name==='agent-review-context.json'));}
 return designReply(role);}});
 assert.deepEqual(r.completedRoles,roles);assert.equal(r.status,'review_required');
});
test('cancellation never produces a proposal',async()=>{
 const c=new AbortController();const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,signal:c.signal,request:async({role})=>{c.abort();return designReply(role);}});
 assert.equal(r.status,'blocked');assert.equal(r.reason,'cancelled');assert.equal(r.proposal,null);
});
test('design phase rejects executable or additional developer files',async()=>{
 for(const bad of [artifact('app.js','const x=2;'),{files:[{name:'design-proposal.md',content:'Plan'},{name:'app.js',content:'const x=2;'}]}]){
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async({role})=>role==='innovator'?artifact('ideas.json',JSON.stringify({ideas:[{title:'A',benefit:'B',effort:'low',test:'C'}]})):role==='architect'?artifact('plan.md','Plan'):role==='developer'?bad:artifact('review.json',JSON.stringify({accept:true,note:'OK'}))});
 assert.equal(r.status,'blocked');assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);
 }
});
test('design phase is explicit in the local system prompt',async()=>{
 const request=localTransport({model:'local',designOnly:true,fetchImpl:async(url,o)=>{const body=JSON.parse(o.body);assert.match(body.messages[0].content,/PHASE CONCEPTION NON EXECUTABLE/);return {ok:true,json:async()=>({done:true,message:{content:'{"accept":false,"note":"Risk"}'}})};}});
 assert.deepEqual(await request({role:'analyst',prompt:'Review',files}),artifact('review.json','{"accept":false,"note":"Risk"}'));
});

test('direct design schemas normalize model responses for all three authoring roles',async()=>{
 for(const [role,key,raw,name] of [
 ['innovator','ideas',{ideas:[{title:'A',benefit:'B',effort:'low',test:'C'}]},'ideas.json'],
 ['architect','plan',{plan:'Plan'},'plan.md'],
 ['developer','document',{document:'Tests à prévoir'},'design-proposal.md']]){
 const request=localTransport({model:'local',designOnly:true,fetchImpl:async(url,o)=>{const body=JSON.parse(o.body);assert.deepEqual(body.format.required,[key]);return {ok:true,json:async()=>({done:true,message:{content:JSON.stringify(raw)}})};}});
 assert.equal((await request({role,prompt:'Design',files})).files[0].name,name);
 }
});
test('direct design artifact rejects malformed, empty and oversized outputs',async()=>{
 for(const raw of [{files:[{name:'app.js',content:'x'}]},{document:''},{document:'x'.repeat(3001)}]){
 const request=localTransport({model:'local',designOnly:true,fetchImpl:async()=>({ok:true,json:async()=>({done:true,message:{content:JSON.stringify(raw)}})})});
 await assert.rejects(request({role:'developer',prompt:'Design',files}),/Invalid structured design artifact/);
 }
});

test('code mode forwards actual changed code and does not mutate input',async()=>{
 const original=[{name:'app.js',content:'const a=1;'},{name:'other.js',content:'const b=2;'}];
 const r=await runPro({prompt:'Corrige a',files:original,request:async({role,files:context})=>{
 if(role==='developer')return artifact('app.js','const a=3;');
 if(role==='critic'||role==='release')assert.equal(context.find(f=>f.name==='app.js').content,'const a=3;');
 return designReply(role);}});
 assert.equal(r.status,'review_required');assert.deepEqual(r.changedFiles,['app.js']);assert.deepEqual(r.completedRoles,roles);assert.equal(original[0].content,'const a=1;');assert.equal(r.proposal.find(f=>f.name==='other.js').content,'const b=2;');assert.equal(r.testsExecuted,false);assert.equal(r.publicationAuthorized,false);
});
test('code mode rejects new paths, no-op edits, empty content and invalid JSON',async()=>{
 for(const bad of [artifact('new.js','const x=1;'),artifact('app.js','const a=1;'),artifact('app.js',''),artifact('APP.js','const a=2;')]){
 const r=await runPro({prompt:'Corrige a',files,request:async({role})=>role==='developer'?bad:designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.proposal,null);assert.equal(r.orchestrationComplete,false);
 }
 const r=await runPro({prompt:'Corrige JSON',files:[{name:'config.json',content:'{}'}],request:async({role})=>role==='developer'?artifact('config.json','{'):designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.reason,'static_audit_failed');assert.equal(r.proposal,null);
});
test('code mode preserves late security veto and refuses publication',async()=>{
 const r=await runPro({prompt:'Corrige a',files,request:async({role})=>role==='developer'?artifact('app.js','const a=2;'):role==='security'?artifact('review.json','{"accept":false,"note":"Risk"}'):designReply(role)});
 assert.equal(r.orchestrationComplete,true);assert.equal(r.status,'blocked');assert.deepEqual(r.vetoes,['security']);assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);
});

test('code mode creates explicitly scoped files and sends them to all downstream reviewers',async()=>{
 const original=[{name:'app.js',content:'const a=1;'}];
 const result=await runPro({prompt:'Ajoute helper',files:original,allowedNewFiles:['helper.js','helper-test.js'],request:async({role,files:context})=>{
 if(role==='developer')return {files:[{name:'app.js',content:'const a=2;'},{name:'helper.js',content:'export const b=2;'}]};
 if(['critic','security','quality','release'].includes(role))assert(context.some(f=>f.name==='helper.js'));
 return designReply(role);}});
 assert.equal(result.status,'review_required');assert.deepEqual(result.createdFiles,['helper.js']);assert.deepEqual(result.changedFiles,['app.js']);assert.deepEqual(result.completedRoles,roles);assert.equal(original.length,1);assert.equal(result.publicationAuthorized,false);
});
test('creation scope rejects unsafe names, case collisions, reserved files and design-only use',async()=>{
 for(const names of [['../outside.js'],['.github/workflow.js'],['APP.js'],['helper.js','HELPER.js'],['package.json'],['review.json'],['a.js','b.js','c.js','d.js']]){
 await assert.rejects(runPro({prompt:'Ajoute helper',files,allowedNewFiles:names,request:async({role})=>designReply(role)}));
 }
 await assert.rejects(runPro({prompt:'Ajoute helper',files,designOnly:true,allowedNewFiles:['helper.js'],request:async({role})=>designReply(role)}));
});
test('creation outside scope and invalid new JSON fail closed',async()=>{
 for(const bad of [artifact('other.js','x'),artifact('helper.js',''),artifact('data.json','{')]){
 const r=await runPro({prompt:'Ajoute helper',files,allowedNewFiles:['helper.js','data.json'],request:async({role})=>role==='developer'?bad:designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);
 }
});
test('new file is withheld on late veto',async()=>{
 const r=await runPro({prompt:'Ajoute helper',files,allowedNewFiles:['helper.js'],request:async({role})=>role==='developer'?artifact('helper.js','export const b=2;'):role==='security'?artifact('review.json','{"accept":false,"note":"Risk"}'):designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.orchestrationComplete,true);assert.equal(r.proposal,null);
});
test('ordinary code mode uses direct structured innovation and architecture',async()=>{
 for(const [role,raw,name] of [['innovator',{ideas:[{title:'A',benefit:'B',effort:'low',test:'C'}]},'ideas.json'],['architect',{plan:'Plan'},'plan.md']]){
 const request=localTransport({model:'local',fetchImpl:async(url,o)=>({ok:true,json:async()=>({done:true,message:{content:JSON.stringify(raw)}})})});
 assert.equal((await request({role,prompt:'Corrige',files})).files[0].name,name);
 }
});

test('design author gets complete specialist notes and concrete test criteria; critic sees actual document and retains veto',async()=>{
 const note='A'.repeat(90)+' Critère final : résultat clavier attendu.';
 const result=await runPro({prompt:'Deux phrases, 300 caractères, libellé Fermer et futur test clavier',files,designOnly:true,request:async({role,prompt,files:context})=>{
 if(role==='analyst')return artifact('review.json',JSON.stringify({accept:true,note}));
 if(role==='developer'){assert.match(prompt,/fidèle à chaque exigence explicite/);assert.match(prompt,/résultat attendu/);assert.equal(JSON.parse(context.find(f=>f.name==='agent-review-context.json').content)[0].note,note);return artifact('design-proposal.md','Libeller le bouton Fermer. Tester Tab puis Entrée : la fenêtre doit se fermer.');}
 if(role==='critic'){assert.match(prompt,/juge design-proposal.md/);assert.match(context.find(f=>f.name==='design-proposal.md').content,/Tab puis Entrée/);return artifact('review.json',JSON.stringify({accept:false,issues:['Retour de focus à vérifier']}));}
 return designReply(role);
 }});
 assert.equal(result.status,'blocked');assert.deepEqual(result.vetoes,['critic']);assert.equal(result.proposal,null);assert.equal(result.publicationAuthorized,false);assert.equal(result.calls,12);
});


test('bounded design revision produces a changed candidate and independent second review',async()=>{
 let developers=0,critics=0,security=0,quality=0,release=0;
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,reviseDesign:true,request:async({role,prompt,files:context})=>{
  if(role==='developer'){
   developers++;
   if(developers===2){assert.match(prompt,/Révision unique/);assert.match(prompt,/Test clavier manquant/);assert.equal(context.find(f=>f.name==='design-proposal.md').content,'Version initiale');}
   return artifact('design-proposal.md',developers===1?'Version initiale':'Version corrigée avec test clavier');
  }
  if(role==='critic'){critics++;assert.equal(context.find(f=>f.name==='design-proposal.md').content,critics===1?'Version initiale':'Version corrigée avec test clavier');return artifact('review.json',JSON.stringify({accept:critics===2,issues:critics===1?['Test clavier manquant']:[]}));}
  if(role==='security')security++;if(role==='quality')quality++;if(role==='release')release++;
  return designReply(role);
 }});
 assert.equal(r.status,'review_required');assert.equal(r.calls,17);assert.deepEqual(r.completedRoles,roles);assert.deepEqual([developers,critics,security,quality,release],[2,2,2,2,2]);assert.equal(r.revisionHistory.length,1);assert.deepEqual(r.revisionHistory[0].vetoes,['critic']);assert.equal(r.revisionHistory[0].decision,'blocked');assert.deepEqual(r.vetoes,[]);assert.equal(r.proposal.find(f=>f.name==='design-proposal.md').content,'Version corrigée avec test clavier');assert.equal(r.publicationAuthorized,false);assert.equal(r.testsExecuted,false);
});
test('revision cannot override security veto or repeated critic veto',async()=>{
 for(const securityVeto of [true,false]){
  let developers=0;
  const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,reviseDesign:true,request:async({role})=>{
   if(role==='developer')return artifact('design-proposal.md','Version '+(++developers));
   if(role==='critic')return artifact('review.json','{"accept":false,"issues":["Risque"]}');
   if(role==='security'&&securityVeto)return artifact('review.json','{"accept":false,"note":"Risk"}');
   return designReply(role);
  }});
  assert.equal(r.status,'blocked');assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);assert.equal(developers,securityVeto?1:2);assert.equal(r.revisionHistory.length,securityVeto?0:1);assert(r.vetoes.includes('critic'));
 }
});
test('unchanged revision is blocked and code mode cannot request design revision',async()=>{
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,reviseDesign:true,request:async({role})=>role==='critic'?artifact('review.json','{"accept":false,"issues":["Risque"]}'):designReply(role)});
 assert.equal(r.reason,'unchanged_design_revision');assert.equal(r.proposal,null);assert.deepEqual(r.vetoes,['critic']);assert.equal(r.revisionHistory.length,1);
 await assert.rejects(runPro({prompt:'Corrige code',files,request:async({role})=>designReply(role),reviseDesign:true}),/Invalid design revision mode/);
});
test('new security veto on revised candidate remains blocking',async()=>{
 let n=0,security=0;
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,reviseDesign:true,request:async({role})=>{
 if(role==='developer')return artifact('design-proposal.md','Version '+(++n));
 if(role==='critic')return artifact('review.json',JSON.stringify({accept:n===2,issues:n===1?['Risque']:[]}));
 if(role==='security'&&++security===2)return artifact('review.json','{"accept":false,"note":"Risk"}');
 return designReply(role);
 }});
 assert.equal(r.status,'blocked');assert.deepEqual(r.vetoes,['security']);assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);assert.equal(r.revisionHistory.length,1);
});


test('initial specialists review feasibility of baseline and final reviewers inspect authorized candidate',async()=>{
 const original=[{name:'app.js',content:'export const label = "OK";'}];
 const r=await runPro({prompt:'Remplace OK par Fermer et crée helper.js',files:original,allowedNewFiles:['helper.js'],request:async({role,prompt,files:context})=>{
  if(roles.slice(0,5).includes(role)){assert.match(prompt,/PHASE ANALYSE INITIALE/);assert.match(prompt,/baseline avant modification/);assert.match(prompt,/helper.js/);assert.equal(context.find(f=>f.name==='app.js').content,original[0].content);}
  if(role==='developer')return {files:[{name:'app.js',content:'export const label = "Fermer";'},{name:'helper.js',content:'export const ready = true;'}]};
  if(['security','quality','release'].includes(role)){assert.match(prompt,/PHASE REVUE DU CANDIDAT/);assert.match(prompt,/helper.js/);assert.match(context.find(f=>f.name==='app.js').content,/Fermer/);}
  return designReply(role);
 }});
 assert.equal(r.status,'review_required');assert.equal(r.publicationAuthorized,false);assert.equal(r.testsExecuted,false);assert.deepEqual(r.createdFiles,['helper.js']);
});
test('truncated model response is never accepted and gets one larger bounded retry',async()=>{
 let budgets=[];
 const transport=localTransport({model:'local',designOnly:true,fetchImpl:async(url,o)=>{
  const body=JSON.parse(o.body);budgets.push(body.options.num_predict);
  return {ok:true,json:async()=>budgets.length===1?{done:true,done_reason:'length',message:{content:'{"accept":true'}}:{done:true,message:{content:'{"accept":false,"issues":["Risk"]}'}}};
 }});
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async(args)=>args.role==='critic'?transport(args):designReply(args.role)});
 assert.deepEqual(budgets,[700,1400]);assert.equal(r.status,'blocked');assert.deepEqual(r.vetoes,['critic']);assert.equal(r.calls,13);assert.equal(r.proposal,null);assert(r.trace.some(x=>x.role==='critic'&&x.status==='failed'&&x.reason==='Truncated inference response'));
});
test('persistent truncation blocks without a third inference or proposal',async()=>{
 let n=0;const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async({role})=>{if(role==='critic'){n++;throw Object.assign(Error('Truncated inference response'),{name:'InferenceLengthError'});}return designReply(role);}});
 assert.equal(n,2);assert.equal(r.status,'blocked');assert.equal(r.reason,'Truncated inference response');assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);
});

 test('final reviewers inspect candidate independently and retain individual vetoes',async()=>{
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,request:async({role,files:context,prompt})=>{
 if(['critic','security','quality','release'].includes(role)){assert(!context.some(f=>f.name==='agent-review-context.json'));assert(context.some(f=>f.name==='design-proposal.md'));assert.match(prompt,/Autorisations explicites du moteur/);}
 if(role==='security')return artifact('review.json','{"accept":false,"note":"Risque concret"}');
 return designReply(role);
 }});
 assert.equal(r.status,'blocked');assert.deepEqual(r.vetoes,['security']);assert.equal(r.proposal,null);assert.equal(r.publicationAuthorized,false);assert.equal(r.calls,12);
 });

test('review prompt distinguishes authorized changes from real security risks',async()=>{
 const request=localTransport({model:'local',fetchImpl:async(url,o)=>{const system=JSON.parse(o.body).messages[0].content;assert.match(system,/explicitly allowed new path is not an unauthorized path/);assert.match(system,/Never approve a real security risk/);assert.match(system,/mandatory human review/);return {ok:true,json:async()=>({done:true,message:{content:'{"accept":false,"note":"Concrete vulnerability"}'}})};}});
 assert.deepEqual(await request({role:'security',prompt:'Review',files}),artifact('review.json','{"accept":false,"note":"Concrete vulnerability"}'));
});

test('design transport puts the complete candidate before baseline files without dropping evidence',async()=>{
 const context=[{name:'source.md',content:'Baseline source'},{name:'baseline-evidence.json',content:'{"result":"failure"}'},{name:'design-proposal.md',content:'Proposition concrète et tests futurs'}];
 const request=localTransport({model:'local',designOnly:true,fetchImpl:async(url,o)=>{
  const data=JSON.parse(JSON.parse(o.body).messages[1].content);
  assert.deepEqual(data.files,[context[2],context[0],context[1]]);
  return {ok:true,json:async()=>({done:true,message:{content:'{"accept":false,"issues":["Missing test"]}'}})};
 }});
 assert.deepEqual(await request({role:'critic',prompt:'Review candidate',files:context}),artifact('review.json','{"accept":false,"issues":["Missing test"]}'));
});

test('deterministic missing criterion forces a single revision even when every reviewer accepts',async()=>{
 let edits=0;
 const r=await runPro({prompt:'Conception avec test clavier',files,designOnly:true,reviseDesign:true,validateDesign:doc=>doc.includes('clavier')?[]:['Test clavier obligatoire'],request:async({role,prompt})=>{
 if(role==='developer'){edits++;if(edits===2)assert.match(prompt,/Test clavier obligatoire/);return artifact('design-proposal.md',edits===1?'Plan initial':'Plan révisé avec test clavier');}
 return designReply(role);
 }});
 assert.equal(r.status,'review_required');assert.equal(edits,2);assert.equal(r.calls,17);assert.deepEqual(r.acceptanceChecks.map(x=>x.passed),[false,true]);assert.equal(r.revisionHistory.length,1);assert.deepEqual(r.revisionHistory[0].acceptanceIssues,['Test clavier obligatoire']);assert.equal(r.publicationAuthorized,false);
});
test('persistent missing criterion blocks the proposal despite unanimous acceptance',async()=>{
 let edits=0;
 const r=await runPro({prompt:'Conception avec test clavier',files,designOnly:true,reviseDesign:true,validateDesign:()=>['Test clavier obligatoire'],request:async({role})=>role==='developer'?artifact('design-proposal.md','Plan '+(++edits)):designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.reason,'deterministic_acceptance_failed');assert.equal(r.proposal,null);assert.equal(edits,2);assert.deepEqual(r.acceptanceChecks.map(x=>x.passed),[false,false]);
});
test('deterministic correction never overrides a specialist veto',async()=>{
 let edits=0;
 const r=await runPro({prompt:'Conception avec test clavier',files,designOnly:true,reviseDesign:true,validateDesign:()=>['Test clavier obligatoire'],request:async({role})=>role==='developer'?artifact('design-proposal.md','Plan '+(++edits)):role==='security'?artifact('review.json','{"accept":false,"note":"Risk"}'):designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.proposal,null);assert.equal(edits,1);assert.deepEqual(r.vetoes,['security']);
});
test('invalid acceptance checker result fails closed',async()=>{
 const r=await runPro({prompt:'Conception',files,designOnly:true,reviseDesign:true,validateDesign:()=>true,request:async({role})=>designReply(role)});
 assert.equal(r.status,'blocked');assert.equal(r.proposal,null);assert.match(r.reason,/Invalid deterministic acceptance result/);
});

test('bounded independent reviews overlap while preserving dependencies and report ordering',async()=>{
 const started=[],ended=[];let active=0,peak=0;
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,parallelism:2,request:async({role,files:context})=>{
  started.push(role);active++;peak=Math.max(peak,active);
  if(role==='innovator'){assert(roles.slice(0,5).every(x=>ended.includes(x)));assert.deepEqual(JSON.parse(context.find(f=>f.name==='agent-review-context.json').content).map(x=>x.role),roles.slice(0,5));}
  if(role==='architect')assert(ended.includes('innovator'));
  if(role==='developer')assert(ended.includes('architect'));
  if(['critic','security','quality','release'].includes(role))assert(ended.includes('developer'));
  await new Promise(resolve=>setTimeout(resolve,role==='analyst'?12:1));
  active--;ended.push(role);return designReply(role);
 }});
 assert.equal(r.status,'review_required');assert.equal(r.calls,12);assert.equal(peak,2);assert.equal(r.metrics.peakParallel,2);assert.equal(r.metrics.parallelism,2);assert.deepEqual(r.completedRoles,roles);assert.deepEqual(r.reviews.map(x=>x.role),['analyst','ux','accessibility','performance','dependencies','critic','security','quality','release']);assert.equal(r.trace.filter(x=>x.status==='timed').length,12);
});
test('parallel review failures drain in-flight work and prevent downstream calls',async()=>{
 let active=0;const seen=[];
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,parallelism:2,request:async({role})=>{
  seen.push(role);active++;
  try{if(role==='analyst')throw Error('Permanent error');await new Promise(resolve=>setTimeout(resolve,5));return designReply(role);}finally{active--;}
 }});
 assert.equal(r.status,'blocked');assert.equal(r.proposal,null);assert.equal(active,0);assert.deepEqual(seen,['analyst','ux']);assert.equal(r.publicationAuthorized,false);
});
test('parallel veto remains blocking and concurrency is bounded',async()=>{
 const r=await runPro({prompt:'Conception véhicules',files,designOnly:true,parallelism:2,reviseDesign:true,request:async({role})=>role==='security'?artifact('review.json','{"accept":false,"note":"Risk"}'):designReply(role)});
 assert.equal(r.status,'blocked');assert.deepEqual(r.vetoes,['security']);assert.equal(r.proposal,null);assert.equal(r.calls,12);
 for(const parallelism of [0,3,1.5,NaN])await assert.rejects(runPro({prompt:'Conception',files,request:async({role})=>designReply(role),parallelism}),/Invalid agent parallelism/);
});
