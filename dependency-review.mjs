// Conservative dependency evidence: a missing literal is a review candidate, never proof of dead code.
const packageName=/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i;
const sections=['dependencies','devDependencies','optionalDependencies','peerDependencies'];
const isText=p=>/\.(?:[cm]?js|jsx|tsx?|html?|css|scss|json|ya?ml|toml|py|sh|vue|svelte|md|mdx|txt)$/i.test(p)||/(?:^|\/)(?:Dockerfile|Makefile|Procfile|\.npmrc)$/i.test(p);
const excluded=p=>/(?:^|\/)(?:node_modules|\.git|dist|build|coverage|\.next|vendor)(?:\/|$)/.test(p)||/(?:^|\/)(?:package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|package\.json)$/.test(p);
function escape(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
export function reviewDependencies(manifest,files,{partial=false}={}){
 if(!manifest||typeof manifest!=='object'||Array.isArray(manifest)||!Array.isArray(files)||files.length>10000||typeof partial!=='boolean')throw Error('Invalid audit input');
 const names=new Map();
 for(const section of sections){
  const values=manifest[section]??{};
  if(!values||typeof values!=='object'||Array.isArray(values))throw Error('Invalid dependency section');
  for(const [name,version] of Object.entries(values)){
   if(!packageName.test(name)||typeof version!=='string')throw Error('Invalid dependency declaration');
   if(!names.has(name))names.set(name,[]);
   names.get(name).push(section);
  }
 }
 if(names.size>500)throw Error('Dependency limit exceeded');
 const seen=new Set(),sources=[];
 let bytes=0;
 for(const f of files){
  if(typeof f?.path!=='string'||f.path.startsWith('/')||f.path.split('/').some(s=>!s||s==='..'||s==='.')||typeof f.content!=='string'||seen.has(f.path))throw Error('Invalid source');
  seen.add(f.path);
  if(!isText(f.path)||excluded(f.path))continue;
  bytes+=f.content.length;
  if(bytes>12000000||f.content.length>1000000){partial=true;continue;}
  sources.push(f);
 }
 // Package scripts, imports maps, overrides and config metadata may also name dependencies.
 const metadata=JSON.stringify(Object.fromEntries(Object.entries(manifest).filter(([k])=>!sections.includes(k))));
 const rows=[];
 for(const [name,declaredIn] of names){
  const re=new RegExp('(^|[^a-zA-Z0-9_@./-])'+escape(name)+'(?=$|[^a-zA-Z0-9_.-])','m');
  const references=sources.filter(f=>re.test(f.content)).map(f=>f.path);
  if(re.test(metadata))references.push('package.json (non-dependency metadata)');
  rows.push({name,declaredIn,references,status:references.length?'literal_reference_found':partial?'incomplete_scan':'review_no_literal_reference',automaticRemoval:false});
 }
 return {partial,filesScanned:sources.length,declared:rows.length,rows,automaticRemoval:false,semanticAnalysis:false};
}
export function eligibleDependencySource(path){return isText(path)&&!excluded(path);}
