import {listInnovationHypotheses} from '../innovation-engine.mjs';
const arg=process.argv[2];const rows=listInnovationHypotheses();
if(arg){const p=rows.find(p=>p.repo===arg);if(!p){console.error('Unknown public project');process.exitCode=1;}else console.log(JSON.stringify(p,null,2));}else console.log(JSON.stringify(rows,null,2));
