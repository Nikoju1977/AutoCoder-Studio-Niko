// A real, pinned public-source regression. No provider, no credentials, no target writes.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {runCodeMode} from '../code-mode-x.mjs';
import {executeWorkflow,defaultWorkflow} from '../classical-engine.mjs';
import {createNativeBus} from '../code-mode-x-tools.mjs';
import {checkBlobIntegrity} from '../deep-audit.mjs';
const target='Nikoju1977/aylina-is-cooking',commit='81a4c2fda8a4c090b66311d60eda1aec50378412',path='js/app.js';
const root=mkdtempSync(join(tmpdir(),'cmx-aylina-'));
const report={target,commit,path,providerCalls:0,gitWrites:false,repairMode:'explicit_deterministic_rule'};
const git=(args,opts={})=>execFileSync('git',['-C',root,...args],{encoding:'utf8',timeout:60000,maxBuffer:2*1024*1024,env:{PATH:process.env.PATH,HOME:root,GIT_CONFIG_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0'},...opts});
const hash=x=>createHash('sha256').update(x).digest('hex');
function fixture(source){
 const ids=new Map(),storage=new Map();
 function element(){
  const children=[],handlers={},classes=new Set();
  return {children,handlers,style:{},textContent:'',disabled:false,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)},
   append(...nodes){children.push(...nodes)},replaceChildren(){children.length=0;this.textContent=''},addEventListener:(k,fn)=>handlers[k]=fn};
 }
 function byId(id){if(!ids.has(id))ids.set(id,element());return ids.get(id);}
 const safeStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 const context=vm.createContext({document:{getElementById:byId,querySelectorAll:()=>[],createElement:element},safeStorage,localStorage:safeStorage,confirm:()=>false});
 new vm.Script(source).runInContext(context,{timeout:1000});
 const first=()=>byId('recGrid').children[0].children[3];
 const count=()=>JSON.parse(storage.get('ac_favs')||'[]').length;
 first().handlers.click();first().handlers.click();const afterDouble=count();
 vm.runInContext("goTab('rec')",context);const afterReopenDisabled=first().disabled;
 first().handlers.click();const afterReopen=count();
 vm.runInContext("goTab('fav')",context);byId('favList').children[0].children[2].handlers.click();
 const afterRemove=count();
 vm.runInContext("goTab('rec')",context);const canReadd=!first().disabled;
 first().handlers.click();const afterReadd=count();
 return {afterDouble,afterReopenDisabled,afterReopen,afterRemove,canReadd,afterReadd};
}
const old="const btn=document.createElement('button');btn.type='button';btn.textContent='Garder';\n                btn.addEventListener('click',()=>{favs.unshift({text:r.titre,date:new Date().toLocaleDateString()});persistFavs();btn.textContent='Enregistré';});";
const replacement="const btn=document.createElement('button');btn.type='button';\n                const isSaved=()=>favs.some(f=>f.text===r.titre);\n                const sync=()=>{btn.disabled=isSaved();btn.textContent=btn.disabled?'Enregistré':'Garder';};\n                btn.addEventListener('click',()=>{if(!isSaved()){favs.unshift({text:r.titre,date:new Date().toLocaleDateString()});persistFavs();}sync();});\n                sync();";
try{
 git(['init','--quiet']);git(['-c','protocol.file.allow=never','fetch','--quiet','--depth=1','https://github.com/'+target+'.git',commit]);
 const blob=git(['rev-parse',commit+':'+path]).trim(),bytes=git(['show',commit+':'+path],{encoding:'buffer'});
 assert.ok(checkBlobIntegrity(bytes,blob));const source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
 report.blob=blob;report.beforeHash=hash(source);
 const files=[{name:'app.js',content:source}];
 const workflow=await executeWorkflow(defaultWorkflow,{bus:createNativeBus({project:{name:target,files},maxCalls:3})});
 assert.equal(workflow.status,'completed');report.stages=workflow.results.map(({id,status})=>({id,status}));
 report.before=fixture(source);assert.ok(report.before.afterDouble>1,'Expected real duplicate-favorites defect');
 const result=await runCodeMode({prompt:'Prevent duplicate recipe favorites with an idempotent save action.',files,maxAttempts:1,generate:async({files})=>{
  const c=files[0].content;assert.equal(c.split(old).length,2,'Exact unique reviewed repair anchor required');
  return {files:[{name:'app.js',content:c.replace(old,replacement)}]};
 }});
 assert.equal(result.status,'review_required');report.engineStatus=result.status;report.engineEvents=result.events.map(({stage,status})=>({stage,status}));
 const candidate=result.proposal[0].content;report.afterHash=hash(candidate);report.after=fixture(candidate);
 assert.deepEqual(report.after,{afterDouble:1,afterReopenDisabled:true,afterReopen:1,afterRemove:0,canReadd:true,afterReadd:1});
 writeFileSync('aylina-candidate.js',candidate);report.status='passed';
}catch(e){report.status='failed';report.error=String(e.message).slice(0,200);process.exitCode=1;}
finally{rmSync(root,{recursive:true,force:true});writeFileSync('aylina-regression-report.json',JSON.stringify(report,null,2));console.log('AYLINA_REGRESSION '+JSON.stringify(report));}
