import { MAX_TASK_PROMPT } from './agentic-pro.mjs';
// Explicit public source allowlist. No arbitrary URL, file path, shell or private repository.
export const SOURCE_SHA='85c8bf364e0fa3e38f765a1fb23e0d24d55c1e89';
export const MISSIONS=Object.freeze({
 vehicles:{query:'threejs car 3d',path:'frontend/src/viewer/garageBodies.ts',goal:'Ameliorer les huit voitures 3D de NIKO Earth Street: silhouette, materiaux, jantes, budget mobile. Propose des changements concrets et les tests necessaires.'},
 characters:{query:'threejs humanoid animation',path:'frontend/src/viewer/characterDetail.ts',goal:'Ameliorer les personnages et animations 3D, avec budget mobile et licences compatibles.'},
 audio:{query:'web audio synthesis',path:'frontend/src/viewer/driveAcoustics.ts',goal:'Ameliorer le realisme des sons automobiles et la stabilite Web Audio.'},
 landscape:{query:'threejs terrain rendering',path:'frontend/src/viewer/landscapeDetail.ts',goal:'Ameliorer les arbres et les paysages 3D sans augmenter excessivement la charge GPU.'}
});
export function mission(id){if(!Object.hasOwn(MISSIONS,id))throw Error('Unknown mission');return MISSIONS[id];}
export async function readMissionSource(id,{fetchImpl=globalThis.fetch}={}){
 const m=mission(id),url='https://raw.githubusercontent.com/Nikoju1977/Niko-Earth-Street/'+SOURCE_SHA+'/'+m.path;
 const r=await fetchImpl(url,{redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Public source HTTP '+r.status);
 const content=await r.text();if(!content||new TextEncoder().encode(content).length>10000)throw Error('Source exceeds context budget');
 return {url,file:{name:'source.md',content}};
}

export function missionBrief(id){
 const m=mission(id);
 const criteria={
 vehicles:"Conserver les huit chassis, leur encombrement de collision, leur empattement, le garage et la conduite. Proposer des volumes sculptes, des jantes ajourees, des feux et des materiaux PBR. Aucun telechargement de modele sans licence verifiee. Tests WebGL, selection des huit chassis, budget GPU.",
 characters:"Conserver les profils personnalises et les animations. Proposer des ameliorations de maillage, anatomie et textures avec budget GPU. Tests d'import, animation et changement de profil.",
 audio:"Conserver les huit signatures, les volumes independants et les flux HTTPS autorises. Tests de parametres finis et lecture navigateur; aucune station sans autorisation.",
 landscape:"Conserver les donnees IGN et OSM, les lots instancies et la qualite adaptative. Tests de geometrie, memoire et rendu; distinguer photos et synthese."
 };
 return {goal:m.goal,criteria:criteria[id],stage:"design_review_only",constraints:"Source partielle publique; pas de modification ni execution automatique. Les licences declarees ne prouvent pas la compatibilite. Les tests proposes devront etre executes avant publication."};
}

const QA_RUNS=[46390565067,46390565073];
export async function readMissionEvidence(id,{fetchImpl=globalThis.fetch}={}){
 mission(id);
 const runs=[];
 for(const runId of QA_RUNS){
  const root='https://api.github.com/repos/Nikoju1977/Niko-Earth-Street/actions/runs/'+runId;
  async function read(url){const r=await fetchImpl(url,{headers:{Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok){const remaining=r.headers?.get?.('x-ratelimit-remaining');const retryAfter=r.headers?.get?.('retry-after');throw Error('Evidence HTTP '+r.status+(remaining==='0'?' (GitHub rate limit exhausted)':retryAfter?' (retry-after '+retryAfter+')':' (access or upstream failure)'));}return r.json();}
  const run=await read(root);
  if(run.head_sha!==SOURCE_SHA||run.id!==runId||run.status!=='completed')throw Error('Evidence does not match pinned source');
  const data=await read(root+'/jobs?per_page=100');
  if(!Array.isArray(data.jobs)||!data.jobs.length||data.total_count>data.jobs.length||data.jobs.some(j=>j.head_sha!==SOURCE_SHA||j.status!=='completed'))throw Error('Incomplete or mismatched job evidence');
  runs.push({id:runId,url:'https://github.com/Nikoju1977/Niko-Earth-Street/actions/runs/'+runId,result:run.conclusion,jobs:data.jobs.map(j=>({name:j.name,result:j.conclusion}))});
 }
 const existing={
 vehicles:'Garage profile storage/normalization, eight chassis IDs, five added body envelopes; actual WebGL draws of all eight cars on 1000x720 and 390x844 Chromium/SwiftShader.',
 characters:'Four avatar styles, animated GLB import, fallback and nonfinite motion; WebGL browser checks on 1000x720 and 390x844.',
 audio:'Finite acoustic parameters, eight motor profiles and HTTPS URL validation; specialist media checks. No physical listening test.',
 landscape:'Mapping regression and specialist geography/graphics checks; synthetic tree silhouettes and texture memory budget. No physical GPU benchmark.'
 };
 const outstanding={
 vehicles:'For new designs: check finite geometry, wheel clearance, steering, collision envelope, all eight model choices, screenshots and triangle/draw-call budgets. Physical Android/iOS FPS and visual acceptance unverified.',
 characters:'For new designs: animation, import, silhouette and visual review; physical mobile performance unverified.',
 audio:'For changes: playback, volume, tyres, stream interruption and background handling; physical listening and authorized live station unverified.',
 landscape:'For changes: geometry, visual comparison, texture memory and device performance; geographical fidelity unverified.'
 };
 return {sourceCommit:SOURCE_SHA,runs,existingCoverage:existing[id],outstanding:outstanding[id],limitations:'Pinned baseline only. Inspect actual job conclusions; do not claim a green release. No tests executed on a proposed change, no license compatibility certification.',publicationAuthorized:false};
}

/** Rate-limit degradation is allowed only for read-only design, never code or release. */
export async function designEvidence(id,{codeMode=false,read=readMissionEvidence}={}){
 mission(id);
 try{return await read(id);}
 catch(e){
  if(codeMode||!/^Evidence HTTP (?:403|429) \(GitHub rate limit exhausted\)$/.test(String(e?.message)))throw e;
  return {sourceCommit:SOURCE_SHA,runs:[],unavailable:true,reason:'GitHub rate limit exhausted',limitations:'No baseline CI evidence retrieved. Do not infer success, failure, license compatibility or permission to modify or release.',publicationAuthorized:false};
 }
}

/** Keep the complete mission within the engine budget; never silently truncate criteria. */
export function buildMissionPrompt(id,{codeMode=false,evidence}={}){
 const brief=missionBrief(id);
 if(!evidence||!Array.isArray(evidence.runs))throw Error('Missing evidence status');
 if(codeMode&&evidence.unavailable)throw Error('Code requires baseline evidence');
 const failed=evidence.runs.some(r=>r.result!=='success');
 const baseline=evidence.unavailable
  ? 'Preuves CI et licences indisponibles : aucune réussite présumée, aucune copie tierce, contrôles à planifier.'
  : failed?'Les tests échoués restent visibles et bloquent la publication. Priorité : remédiation.':'Baseline historique : ne certifie aucun nouveau test.';
 const mode=codeMode
  ? 'Propose uniquement la modification du fichier source autorisé, sans exécution ni publication.'
  : 'Rédige uniquement design-proposal.md, document non exécutable. Aucun changement de source pendant cette mission de conception. Décris les changements futurs, géométries, matériaux et contraintes applicables; pour chaque test, méthode et résultat attendu. Section licences et preuves manquantes. Aucune exécution ni publication.';
 const prompt=[mode,baseline,'Objectif : '+brief.goal,'Critères : '+brief.criteria].join(' ');
 if(prompt.length>MAX_TASK_PROMPT)throw Error('Mission exceeds task prompt budget: '+prompt.length);
 return prompt;
}
