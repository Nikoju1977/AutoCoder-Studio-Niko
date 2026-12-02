import {describeSkills,listSkillProjects} from '../skill-router.mjs';
const arg=process.argv[2];
try{console.log(JSON.stringify(arg?describeSkills(arg):listSkillProjects(),null,2));}catch(e){console.error(e.message);process.exitCode=1;}
