// Explicit public source allowlist. No arbitrary URL, file path, shell or private repository.
export const SOURCE_SHA='6886afabf47c4fe09a7b1707462251838683891d';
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
