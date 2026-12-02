// Deterministic local mission planning. Skills are review protocols, not proof of execution.
import {readFileSync} from 'node:fs';
const registry=JSON.parse(readFileSync(new URL('./skills/public-skills.json',import.meta.url),'utf8'));
export function listSkillProjects(){return registry.projects.map(p=>({repo:p.repo,value:p.value,audience:p.audience,skills:[...p.skills],goal:p.goal,status:p.status}));}
export function prepareSkillMission(repo,files,{id='skill-review',priority=1}={}){
 const p=registry.projects.find(p=>'Nikoju1977/'+p.repo===repo);
 if(!p)throw Error('Repository outside public skill inventory');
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
