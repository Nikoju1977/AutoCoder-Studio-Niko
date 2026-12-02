// Deterministic local mission planning. Skills are review protocols, not proof of execution.
import {readFileSync} from 'node:fs';
const registry=JSON.parse(readFileSync(new URL('./skills/public-skills.json',import.meta.url),'utf8'));
export function listSkillProjects(){return registry.projects.map(p=>({repo:p.repo,value:p.value,audience:p.audience,skills:[...p.skills],goal:p.goal,status:p.status}));}
function makeMission(p,repo,files,{id='skill-review',priority=1}={}){

 if(!Array.isArray(files)||files.length<1||files.length>12)throw Error('Provide 1 to 12 explicitly selected local files');
 const guidance=p.skills.map(k=>{const s=registry.skills[k];return k+': '+s.method+' Preuve: '+s.proof;}).join('\n');
 const prompt=['Projet: '+p.repo,'Utilité visée (hypothèse): '+p.value,'Public cible proposé: '+p.audience,'Objectif: '+p.goal,guidance,'Inspecter les sources. Respecter droits et licences. Aucun coût obligatoire, aucune donnée privée, aucun retrait automatique. Proposer seulement des changements bornés et des tests ; ne jamais déclarer une exécution non réalisée.'].join('\n');
 if(prompt.length>2400)throw Error('Skill prompt too long');
 return {id,repo,priority,prompt,files,innovation:true,maxAttempts:1};
}
export function describeSkills(repo){
 const p=listSkillProjects().find(p=>p.repo===repo);
 if(!p)throw Error('Unknown public repository');
 return {...p,protocols:p.skills.map(id=>({id,...registry.skills[id]})),execution:false,automaticWrites:false};
}

export function prepareSkillMission(repo,files,options={}){
 const p=registry.projects.find(p=>'Nikoju1977/'+p.repo===repo);
 if(!p)throw Error('Repository outside public skill inventory');
 return makeMission(p,repo,files,options);
}
// Private profiles are caller-supplied, in memory only. Never add them to the public registry.
export function preparePrivateSkillMission(repo,profile,files,options={}){
 if(typeof repo!=='string'||!/^Nikoju1977\/[a-zA-Z0-9_.-]{1,100}$/.test(repo)||registry.projects.some(p=>('Nikoju1977/'+p.repo).toLowerCase()===repo.toLowerCase()))throw Error('Invalid private profile scope');
 if(!profile||!['value','audience','goal'].every(k=>typeof profile[k]==='string'&&profile[k].trim().length>=3&&profile[k].length<=240)||!Array.isArray(profile.skills)||profile.skills.length<1||profile.skills.length>3||profile.skills.some(k=>!Object.hasOwn(registry.skills,k)))throw Error('Invalid private skill profile');
 const p={repo:repo.split('/')[1],value:profile.value,audience:profile.audience,goal:profile.goal,skills:[...new Set(['evidence-first','frugal-runtime',...profile.skills])]};
 // Private identity is not verified by this offline function; caller must verify authorization.
 return makeMission(p,repo,files,options);
}
