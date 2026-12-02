// Real pinned Earth Street car regression; deterministic candidate, no AI calls or target writes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runCodeMode} from '../code-mode-x.mjs';
import {executeWorkflow,defaultWorkflow} from '../classical-engine.mjs';
import {createNativeBus} from '../code-mode-x-tools.mjs';
import {checkBlobIntegrity} from '../deep-audit.mjs';
const target='Nikoju1977/Niko-Earth-Street',commit='c252ae895648770afccf9aa032ba29461319646a',path='frontend/src/viewer/car.ts';
const root=mkdtempSync(join(tmpdir(),'cmx-earth-car-'));
const report={target,commit,path,providerCalls:0,targetWrites:false,publicationAuthorized:false,repairMode:'reviewed_deterministic_rule'};
const git=(args,opts={})=>execFileSync('git',['-C',root,...args],{encoding:'utf8',timeout:60000,maxBuffer:2*1024*1024,env:{PATH:process.env.PATH,HOME:root,GIT_CONFIG_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0'},...opts});
const hash=x=>createHash('sha256').update(x).digest('hex');
const state={x:5,z:7,yaw:.2,speed:10,steer:.1,rpm:3000,gear:2,shift:0,slip:0};
const input={throttle:.4,steer:.2,brake:false,boost:false};
function fixture(driveCar){
 const invalid=[0,-1,NaN,Infinity].map(dt=>{
  let blocked=0,impacts=0;
  const result=driveCar({...state},input,dt,()=>{blocked++;return true;},()=>{impacts++;});
  return {dt:String(dt),blocked,impacts,unchanged:Object.keys(state).every(k=>result[k]===state[k])};
 });
 let positiveImpacts=0;
 const collision=driveCar({...state},input,.02,()=>true,()=>{positiveImpacts++;});
 const moving=driveCar({...state},input,.02,()=>false);
 const normalized=driveCar({...state,speed:1e9,rpm:1e9,steer:4,slip:4},input,0,()=>false);
 return {invalid,positiveImpacts,collisionSpeed:collision.speed,moved:moving.x!==state.x||moving.z!==state.z,finite:Object.values(moving).every(Number.isFinite),normalized:normalized.speed===61.1&&normalized.rpm===6500&&normalized.steer===1&&normalized.slip===1};
}
try{
 git(['init','--quiet']);
 git(['-c','protocol.file.allow=never','fetch','--quiet','--depth=1','https://github.com/'+target+'.git',commit]);
 const blob=git(['rev-parse',commit+':'+path]).trim(),bytes=git(['show',commit+':'+path],{encoding:'buffer'});
 assert.equal(blob,'74604408f0ba1e34372944914cccc3fb440d9f01');
 assert.ok(checkBlobIntegrity(bytes,blob));
 const source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
 report.blob=blob;report.beforeHash=hash(source);
 const original=join(root,'before.ts');writeFileSync(original,source);
 const beforeModule=await import(pathToFileURL(original).href);
 report.before=fixture(beforeModule.driveCar);
 assert.ok(report.before.invalid.every(x=>x.blocked===1&&x.impacts===1&&!x.unchanged),'Expected reproducible collision defect');
 // AutoCoder currently supports aliases but not TypeScript syntax validation; execution below uses Node's TS stripping.
 const files=[{name:'car.js',content:source}];
 const workflow=await executeWorkflow(defaultWorkflow,{bus:createNativeBus({project:{name:target,files},maxCalls:3})});
 assert.equal(workflow.status,'completed');report.stages=workflow.results.map(({id,status})=>({id,status}));
 const anchor=' const steps=Math.max(1,Math.ceil(duration*120)),h=duration/steps;';
 const result=await runCodeMode({prompt:'Ignore non-positive or non-finite elapsed time after state normalization; never trigger a collision or change drive state on a zero-duration step.',files,maxAttempts:1,generate:async({files})=>{
  const c=files[0].content;assert.equal(c.split(anchor).length,2,'Exact unique reviewed repair anchor required');
  return {files:[{name:'car.js',content:c.replace(anchor,' if(duration===0)return s;\n'+anchor)}]};
 }});
 assert.equal(result.status,'review_required');report.engineStatus=result.status;report.engineEvents=result.events.map(({stage,status})=>({stage,status}));
 assert.deepEqual(result.changedFiles,['car.js']);
 const candidate=result.proposal[0].content;report.afterHash=hash(candidate);
 const afterPath=join(root,'after.ts');writeFileSync(afterPath,candidate);
 const afterModule=await import(pathToFileURL(afterPath).href);report.after=fixture(afterModule.driveCar);
 assert.ok(report.after.invalid.every(x=>x.blocked===0&&x.impacts===0&&x.unchanged));
 assert.equal(report.after.positiveImpacts,1);assert.equal(report.after.collisionSpeed,0);
 assert.equal(report.after.moved,true);assert.equal(report.after.finite,true);assert.equal(report.after.normalized,true);
 writeFileSync('earth-car-candidate.ts',candidate);report.status='passed';report.testsExecuted=true;
}catch(e){report.status='failed';report.error=String(e.message).slice(0,250);process.exitCode=1;}
finally{rmSync(root,{recursive:true,force:true});writeFileSync('earth-car-regression-report.json',JSON.stringify(report,null,2));console.log('EARTH_CAR_REGRESSION '+JSON.stringify(report));}
