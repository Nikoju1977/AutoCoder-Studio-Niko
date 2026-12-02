import assert from 'node:assert/strict';
import {roles,runPro} from '../agentic-pro.mjs';
import {adaptiveTransport} from '../adaptive-routing.mjs';
const profile=process.env.NIKO_ROUTING_PROFILE||'pro';
const transport=adaptiveTransport({profile,designOnly:true,validated:true});
const request=transport.request;
const seen=[];const responded=[];const start=performance.now();
const validateDesign=raw=>{
 const doc=raw.trim(),issues=[];
 if(!doc||doc.length>300)issues.push('300 caractères maximum et texte non vide');
 if([...new Intl.Segmenter('fr',{granularity:'sentence'}).segment(doc)].length!==2)issues.push('Exactement deux phrases');
 if(!/\bFermer\b/.test(doc)||/\bQuitter\b/i.test(doc))issues.push('Conserver le libellé exact Fermer sans substitution');
 if(!/clavier|Tab|Entrée|Espace/i.test(doc))issues.push('Décrire un futur test clavier explicite');
 return issues;
};
const result=await runPro({designOnly:true,reviseDesign:true,validateDesign,prompt:'Écrire un plan de deux phrases, 300 caractères maximum, pour un bouton fictif dont le libellé exact et immuable est « Fermer ». Conserver ce libellé sans proposer de remplacement. Décrire un futur test clavier. Livrable texte seulement, aucun asset, secret, accès réseau, code ni publication.',files:[{name:'scope.md',content:'Maquette synthétique créée pour ce test. Aucun code ni données utilisateur. Objectif: texte du bouton et critères de vérification avant toute implémentation.'}],signal:AbortSignal.timeout(35*60*1000),request:async args=>{seen.push(args.role);console.log('Agent requested:',args.role);const answer=await request(args);responded.push(args.role);console.log('Agent responded:',args.role);return answer;}});
console.log(JSON.stringify({profile,routing:transport.report(),elapsedMs:Math.round(performance.now()-start),status:result.status,reason:result.reason??null,seen,responded,reviews:result.reviews,fullTeamExecuted:result.orchestrationComplete===true,completedRoles:result.completedRoles,vetoes:result.vetoes,revisionHistory:result.revisionHistory,acceptanceChecks:result.acceptanceChecks,publicationAuthorized:false}));
assert.equal(result.status,'review_required');
assert.deepEqual(result.completedRoles,roles);assert.equal(result.orchestrationComplete,true);assert(result.calls>=12&&result.calls<=34);assert(result.revisionHistory.length<=1);
assert.equal(result.publicationAuthorized,false);assert.equal(result.testsExecuted,false);
const document=result.proposal.find(f=>f.name==='design-proposal.md')?.content.trim();
assert(document&&document.length<=300,'Original character limit');
assert.equal([...new Intl.Segmenter('fr',{granularity:'sentence'}).segment(document)].length,2,'Original two-sentence requirement');
assert.match(document,/\bFermer\b/);assert.doesNotMatch(document,/\bQuitter\b/i,'Forbidden substitution of the required button label');assert.match(document,/clavier|Tab|Entrée|Espace/i);
console.log(JSON.stringify({syntheticDesignDocument:document,publicationAuthorized:false}));

assert(transport.report().filter(x=>!['architect','innovator'].includes(x.role)).every(x=>x.model==='qwen2.5-coder:7b'));
