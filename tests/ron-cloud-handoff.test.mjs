import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../code-mode-x-ui.mjs',import.meta.url),'utf8');
const code=src.slice(src.indexOf('function importRonMission(){'));
function simulate(hash){
 const els=Object.fromEntries(['gh-repo','gh-branch','prompt','consent','memory-use','native-auto','attempt-budget','gh-status','run-status'].map(id=>[id,{value:'',checked:true,closest:()=>({})}]));
 let replaced=0;
 vm.runInNewContext(code,{$:id=>els[id],location:{hash,pathname:'/code-mode-x.html',search:''},history:{replaceState(){replaced++;}}});
 return {els,replaced};
}
const wrap=(repo,prompt)=>'#ron-mission='+encodeURIComponent(JSON.stringify({version:1,repo,prompt}));
test('RON mission prepares only and requires a separate approval',()=>{
 const {els,replaced}=simulate(wrap('Nikoju1977/Ron-','Corriger les tests'));
 assert.equal(replaced,1);assert.equal(els['gh-repo'].value,'Nikoju1977/Ron-');
 assert.equal(els.prompt.value,'Corriger les tests');
 assert.equal(els.consent.checked,false);assert.equal(els['memory-use'].checked,false);
 assert.equal(els['native-auto'].checked,false);assert.equal(els['attempt-budget'].value,'1');
});
test('Malformed or foreign-owner RON missions are rejected',()=>{
 for(const hash of ['#ron-mission=%ZZ',wrap('other/private','Corriger'),wrap('Nikoju1977/Ron-','x'.repeat(1201))]){
  const {els,replaced}=simulate(hash);assert.equal(replaced,1);assert.equal(els.prompt.value,'');assert.match(els['run-status'].textContent,/refusé/);
 }
});
