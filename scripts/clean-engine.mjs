import {inspectCleanup,compareVariants} from '../clean-engine.mjs';
const owner='Nikoju1977',args=process.argv.slice(2);
if(args.length<1||args.length>2||args.some(n=>!/^[A-Za-z0-9_.-]{1,100}$/.test(n)||n==='.'||n==='..')){console.error('Usage: node scripts/clean-engine.mjs REPO [REFERENCE_REPO]');process.exitCode=2;}
else{
 const token=process.env.GITHUB_TOKEN;
 async function get(path){
  const u=new URL('https://api.github.com/repos/'+owner+'/'+path);
  const r=await fetch(u,{headers:{Accept:'application/vnd.github+json',...(token?{Authorization:'Bearer '+token}:{})},redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('GitHub HTTP '+r.status);
  const body=await r.text();if(body.length>16000000)throw Error('Response limit');return JSON.parse(body);
 }
 async function snapshot(name){
  const m=await get(name);
  if(m.private!==false||m.owner?.login!==owner||!m.default_branch)throw Error('Only owned public repositories are supported');
  const b=await get(name+'/branches/'+encodeURIComponent(m.default_branch));
  const sha=b.commit?.sha,treeSha=b.commit?.commit?.tree?.sha;
  if(!/^[a-f0-9]{40}$/.test(sha)||! /^[a-f0-9]{40}$/.test(treeSha))throw Error('Invalid Git reference');
  const tree=await get(name+'/git/trees/'+treeSha+'?recursive=1');
  return {repo:name,commit:sha,tree};
 }
 try{
  const a=await snapshot(args[0]),b=args[1]?await snapshot(args[1]):null;
  console.log(JSON.stringify({version:1,repo:a.repo,commit:a.commit,inventory:inspectCleanup(a.tree),...(b?{reference:{repo:b.repo,commit:b.commit},comparison:compareVariants(a.tree,b.tree)}:{}),functionalTests:false,mutations:0},null,2));
 }catch(e){console.error('Cleanup inventory unavailable: '+(String(e.message).match(/^GitHub HTTP \d+$/)?.[0]||'invalid or unavailable snapshot'));process.exitCode=1;}
}
