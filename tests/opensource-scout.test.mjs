import test from 'node:test';import assert from 'node:assert/strict';import {scout,rankRepositories} from '../opensource-scout.mjs';
const item={full_name:'example/tool',license:{spdx_id:'MIT'},pushed_at:'2026-11-28T00:00:00Z',stargazers_count:1000};
test('exclude unknown licenses and archived repos',()=>{assert.equal(rankRepositories([item,{...item,archived:true},{...item,license:null}]).length,1);});
test('bounded public search, no authentication or execution',async()=>{const r=await scout('threejs car',{fetchImpl:async(url,options)=>{assert.equal(url.hostname,'api.github.com');assert.equal(options.redirect,'error');assert.equal(options.headers.Authorization,undefined);return {ok:true,json:async()=>({items:[item]})};}});assert.equal(r.candidates[0].license,'MIT');assert.equal(r.installationAuthorized,false);});
test('reject query qualifiers and failures',async()=>{await assert.rejects(scout('repo:private'));await assert.rejects(scout('threejs',{fetchImpl:async()=>({ok:false,status:403})}));});

import {inspectCandidateLicense,inspectShortlist} from '../opensource-scout.mjs';
const sha='a'.repeat(40),blob='b'.repeat(40);
const candidate={repository:'example/tool',license:'MIT'};
function evidenceFetch({license='MIT',hidden=false}={}){
 return async(url,opt)=>{assert.equal(opt.redirect,'error');assert.equal(new URL(url).hostname,'api.github.com');
 const body=url.includes('/license?')?{license:{spdx_id:license},type:'file',sha:blob,path:'LICENSE',encoding:'base64',content:'TUlUIExpY2Vuc2UgdGV4dA=='}:url.includes('/commits/')?{sha}:{private:hidden,archived:false,full_name:'example/tool',default_branch:'main'};
 return {ok:true,json:async()=>body};};
}
test('license file evidence pinned to exact public commit, never certifies compatibility',async()=>{const r=await inspectCandidateLicense(candidate,{fetchImpl:evidenceFetch()});assert.equal(r.commit,sha);assert.equal(r.blob,blob);assert.equal(r.licenseFileVerified,true);assert.equal(r.licenseCompatibilityVerified,false);assert.equal(r.assetRightsVerified,false);assert.equal(r.installationAuthorized,false);});
test('mismatched and private license evidence fails closed',async()=>{await assert.rejects(inspectCandidateLicense(candidate,{fetchImpl:evidenceFetch({license:'GPL-3.0'})}));await assert.rejects(inspectCandidateLicense(candidate,{fetchImpl:evidenceFetch({hidden:true})}));await assert.rejects(inspectCandidateLicense({...candidate,repository:'../tool'},{fetchImpl:evidenceFetch()}));});
test('shortlist is bounded and retains missing evidence explicitly',async()=>{const r=await inspectShortlist(Array(8).fill(candidate),{fetchImpl:async()=>({ok:false,status:403})});assert.equal(r.length,5);assert(r.every(x=>!x.licenseFileVerified&&!x.installationAuthorized));});
