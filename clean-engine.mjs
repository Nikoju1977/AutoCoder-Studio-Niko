// Read-only cleanup inventory. Byte identity is not proof of semantic redundancy.
const sha=/^[a-f0-9]{40}$/;
const pathOk=p=>typeof p==='string'&&p.length>0&&p.length<=1024&&!p.startsWith('/')&&!p.split('/').some(s=>!s||s==='.'||s==='..')&&!/[\x00-\x1f\\]/.test(p);
const code=/\.(?:html?|[cm]?js|tsx?|jsx|py|css|java|kt|rs|go|vue|svelte|cpp|c|h|sh)$/i;
const temp=/(?:^|\/)(?:\.DS_Store|Thumbs\.db|__pycache__|\.pytest_cache)(?:\/|$)|(?:\.pyc|\.tmp|\.swp)$/i;
const workflows=/^\.github\/workflows\/[^/]+\.ya?ml$/i;
export function normalizeTree(tree){
 if(!tree||typeof tree.truncated!=='boolean'||!Array.isArray(tree.tree)||tree.tree.length>50000)throw Error('Invalid tree');
 const seen=new Set(),files=[];
 for(const x of tree.tree){
  if(x.type!=='blob')continue;
  if(!pathOk(x.path)||!sha.test(x.sha)||!Number.isSafeInteger(x.size)||x.size<0||seen.has(x.path))throw Error('Invalid blob metadata');
  seen.add(x.path);files.push({path:x.path,sha:x.sha,size:x.size});
 }
 return {partial:tree.truncated,files};
}
export function inspectCleanup(tree,{largeBytes=5*1024*1024}={}){
 if(!Number.isSafeInteger(largeBytes)||largeBytes<1024)throw Error('Invalid size threshold');
 const {partial,files}=normalizeTree(tree),groups=new Map();
 for(const f of files){if(!groups.has(f.sha))groups.set(f.sha,[]);groups.get(f.sha).push(f);}
 const candidates=[];
 for(const f of files){
  if(temp.test(f.path))candidates.push({kind:'temporary_name',path:f.path,bytes:f.size,action:'review_only'});
  if(f.size>=largeBytes)candidates.push({kind:'large_file',path:f.path,bytes:f.size,action:'review_only'});
 }
 for(const g of groups.values())if(g.length>1&&g[0].size>0)candidates.push({kind:'identical_blob',paths:g.map(f=>f.path),bytesPerFile:g[0].size,action:'review_references'});
 return {partial,files:files.length,trackedBytes:files.reduce((s,f)=>s+f.size,0),workflows:files.filter(f=>workflows.test(f.path)).map(f=>f.path),documentationOnly:!partial&&files.length>0&&files.every(f=>/\.(md|txt|rst|adoc)$/i.test(f.path)),candidates,automaticDeletion:false,estimatedDiskSavings:null};
}
export function compareVariants(secondary,reference){
 const a=normalizeTree(secondary),b=normalizeTree(reference),hashes=new Set(b.files.map(f=>f.sha)),codeFiles=a.files.filter(f=>code.test(f.path)),different=codeFiles.filter(f=>!hashes.has(f.sha));
 return {partial:a.partial||b.partial,secondaryFiles:a.files.length,referenceFiles:b.files.length,identicalBlobs:a.files.filter(f=>hashes.has(f.sha)).length,secondaryCodeFiles:codeFiles.length,uniqueCodePaths:different.map(f=>f.path),classification:a.partial||b.partial?'incomplete_inventory':different.length?'distinct_code_requires_review':codeFiles.length?'byte_overlap_requires_review':'no_recognized_code_review_docs',automaticDeletion:false};
}
