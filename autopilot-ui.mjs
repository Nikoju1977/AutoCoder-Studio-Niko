import {innovateNative} from './innovator-native.mjs';
import {catalog,runBatch,readCursor,CURSOR,MAX_REPOS,MAX_CALLS,approvedExport,requestAgnes,targetRow} from './autopilot.mjs';
import {bridgeStatus,sendReview} from './review-bridge-client.mjs';
const $=id=>document.getElementById(id);
let authenticated=false,controller=null,entries=[],sessionBusy=false,bridgeReady=false,bridgeBusy=false,bridgeControls=[],receipts=new WeakMap();
function state(){const busy=Boolean(controller)||sessionBusy||bridgeBusy;$('start').disabled=!authenticated||busy;$('innovation-start').disabled=!authenticated||busy||!$('innovation-consent').checked;$('innovation-consent').disabled=!authenticated||busy;$('stop').disabled=!controller;$('innovation-stop').disabled=!controller;$('login').disabled=authenticated||busy;$('logout').disabled=!authenticated||busy;$('token').disabled=authenticated||busy;$('reset').disabled=busy;$('target-repo').disabled=busy;$('target-branch').disabled=busy;$('target-offset').disabled=busy;$('target-goal').disabled=busy;$('target-paths').disabled=busy;$('bridge-refresh').disabled=!authenticated||busy;for(const sync of bridgeControls)sync();}
async function session(body){
 const r=await fetch('/api/session',{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'error',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Session HTTP '+r.status);return r.json();
}
async function refreshBridge(){
 bridgeReady=false;
 if(!authenticated){$('bridge-state').textContent='Connexion Autopilot requise.';return;}
 try{
  const result=await bridgeStatus();bridgeReady=result.ready;
  $('bridge-state').textContent=result.ready?'Boîte GitHub privée vérifiée.':result.configured?'Boîte inaccessible : vérifier confidentialité et permissions.':'Configuration initiale requise : boîte privée et variable AUTOPILOT_REVIEW_TOKEN.';
 }catch(e){$('bridge-state').textContent=e.message;}
}
$('bridge-refresh').onclick=async()=>{if(!authenticated||sessionBusy||controller||bridgeBusy)return;sessionBusy=true;state();try{await refreshBridge();}finally{sessionBusy=false;state();}};
async function refresh(){sessionBusy=true;state();try{authenticated=(await session()).authenticated===true;$('session').textContent=authenticated?'Session active — jeton non requis':'Connexion requise';}catch(e){authenticated=false;$('session').textContent=e.message;}finally{await refreshBridge();sessionBusy=false;state();}}
$('login').onclick=async()=>{if(sessionBusy||controller||bridgeBusy)return;sessionBusy=true;state();try{authenticated=(await session({action:'login',token:$('token').value})).authenticated===true;$('session').textContent='Session active pour sept jours';}catch(e){$('session').textContent=e.message;}finally{$('token').value='';await refreshBridge();sessionBusy=false;state();}};
$('logout').onclick=async()=>{if(sessionBusy||controller||bridgeBusy)return;sessionBusy=true;state();try{await session({action:'logout'});authenticated=false;bridgeReady=false;entries=[];receipts=new WeakMap();render();$('bridge-state').textContent='Connexion Autopilot requise.';$('session').textContent='Session fermée';$('innovation-result').textContent='Aucune proposition.';$('innovation-status').textContent='Connexion requise.';$('innovation-consent').checked=false;}catch(e){$('session').textContent=e.message;}finally{sessionBusy=false;state();}};
function render(){
 $('results').replaceChildren();bridgeControls=[];
 for(const entry of entries){
  const el=document.createElement('section'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=entry.repo;p.textContent=entry.status+(entry.reason?' — '+entry.reason:'')+' · tests applicatifs non exécutés';el.append(h,p);if(entry.goal){const g=document.createElement('p');g.textContent='Objectif : '+entry.goal;el.append(g);}
  if(entry.coverage){
   const c=entry.coverage,info=document.createElement('p');
   info.textContent='Branche : '+(entry.branch||'—')+' · '+c.eligible+' fichiers admissibles · '+(entry.files?.length||0)+' sélectionnés · '+c.oversized.length+' fichiers > 8 Ko · '+c.beyondInventory+' hors limite inventaire'+(c.partial?' · inventaire partiel':'')+(c.nextOffset===null?'':' · prochain décalage : '+c.nextOffset);
   el.append(info);
   if(c.oversized.length){const d=document.createElement('details'),s=document.createElement('summary'),pre=document.createElement('pre');s.textContent='Fichiers à modulariser (non transmis)';pre.textContent=c.oversized.map(f=>f.path+' — '+f.size+' octets').join('\n');d.append(s,pre);el.append(d);}
  }
  if(entry.proposal){
   const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Comparer '+entry.proposal.changes.length+' modification(s)';details.append(summary);
   for(const c of entry.proposal.changes){const heading=document.createElement('h4'),pre=document.createElement('pre');heading.textContent=c.path;pre.textContent='AVANT\n'+(entry.original.find(x=>x.path===c.path)?.content||'')+'\n\nAPRÈS\n'+c.content;details.append(heading,pre);}
   const label=document.createElement('label'),check=document.createElement('input'),btn=document.createElement('button'),send=document.createElement('button'),report=document.createElement('p');
   label.className='consent';check.type='checkbox';label.append(check,document.createTextNode(' J’ai examiné la proposition et j’autorise son export ou son transfert privé pour revue. Aucune publication autorisée.'));
   btn.type='button';btn.textContent='Exporter JSON (facultatif)';
   send.type='button';send.textContent='Transmettre pour revue ChatGPT';
   report.setAttribute('role','status');
   function showReceipt(){const receipt=receipts.get(entry);if(!receipt)return;const a=document.createElement('a');a.href=receipt.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Ticket privé #'+receipt.number;report.replaceChildren(document.createTextNode('Proposition disponible pour revue : '),a);}
   const sync=()=>{btn.disabled=!check.checked;send.disabled=!check.checked||!authenticated||!bridgeReady||Boolean(controller)||sessionBusy||bridgeBusy||receipts.has(entry);};
   bridgeControls.push(sync);check.onchange=sync;sync();showReceipt();
   btn.onclick=()=>{try{const data=approvedExport(entry,check.checked),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='autopilot-proposition.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){report.textContent=e.message;}};
   send.onclick=async()=>{
    if(send.disabled||!check.checked||!authenticated||!bridgeReady||controller||sessionBusy||bridgeBusy||receipts.has(entry))return;
    bridgeBusy=true;state();report.textContent='Transmission privée en cours…';
    try{const receipt=await sendReview(approvedExport(entry,check.checked),check.checked);receipts.set(entry,receipt);showReceipt();}
    catch(e){report.textContent=e.message;}
    finally{bridgeBusy=false;state();}
   };
   el.append(details,label,send,btn,report);
  }
  $('results').append(el);
 }
}
$('start').onclick=async()=>{
 if(!authenticated||controller||sessionBusy||bridgeBusy)return;
 if(!$('consent').checked){$('progress').textContent='Autorise les demandes IA et les fournisseurs de secours avant le lancement.';return;}
 if(entries.some(x=>x.proposal&&!receipts.has(x))&&!confirm('Des propositions ne sont pas transmises. Le prochain lot efface leur affichage. Continuer ?'))return;
 controller=new AbortController();state();entries=[];receipts=new WeakMap();render();
 try{
  $('progress').textContent='Inventaire public GitHub…';
  const target=$('target-repo').value.trim(),targetBranch=$('target-branch').value.trim(),offset=Number($('target-offset').value||0);
  const goal=$('target-goal').value.trim(),paths=$('target-paths').value.split(/[,\n]/).map(s=>s.trim()).filter(Boolean);
  if(!target&&(targetBranch||offset!==0||goal||paths.length))throw Error('Indiquer un dépôt pour une mission ciblée.');
  const rows=target?[targetRow(target,targetBranch,offset,goal,paths)]:await catalog({signal:controller.signal});
  let cursor='';if(!target)try{cursor=readCursor(localStorage);}catch{}
  $('inventory').textContent=target?'Mission ciblée : '+rows[0].repo+' · '+(rows[0].branch||'branche par défaut')+' · décalage '+offset:rows.length+' dépôts publics admissibles · reprise après '+(cursor||'début');
  const r=await runBatch({rows,cursor,signal:controller.signal,limit:target?1:MAX_REPOS,onProgress:({repo,stage,calls,cursor,entry})=>{
   $('progress').textContent=repo+' · '+stage+' · '+calls+'/'+MAX_CALLS+' appels maximum';
   if(entry){entries.push(entry);render();}
   if(!target&&cursor)try{localStorage.setItem(CURSOR,cursor);}catch{}
  }});
  entries=r.results;render();$('progress').textContent=(target?'Mission ciblée terminée ou arrêtée':r.complete?'Catalogue parcouru':'Lot terminé ou arrêté')+' · '+r.calls+' appels tentés · '+r.results.length+' dépôt(s). Aucun push. Reprendre pour le lot suivant.';
 }catch(e){$('progress').textContent=String(e.message||e);}
 finally{controller=null;$('consent').checked=false;state();await refresh();}
};
$('innovation-consent').onchange=state;
$('innovation-start').onclick=async()=>{
 if(!authenticated||controller||sessionBusy||bridgeBusy||!$('innovation-consent').checked)return;
 controller=new AbortController();const signal=controller.signal;state();
 $('innovation-result').textContent='Aucune proposition.';
 $('innovation-status').textContent='Lecture des trois fichiers publics à la révision fixée…';
 try{
  const result=await innovateNative({approved:true,signal,request:async args=>{
   $('innovation-status').textContent='Agent Innovateur IA · une demande maximum…';
   return requestAgnes(args);
  }});
  if(signal.aborted)return;
  $('innovation-result').textContent=JSON.stringify(result,null,2);
  $('innovation-status').textContent=result.ideas.length+' idée(s) reçue(s) · revue nécessaire · aucun test applicatif exécuté · aucune publication.';
 }catch(e){$('innovation-status').textContent=signal.aborted?'Mission annulée. Une requête déjà envoyée peut avoir consommé du quota.':'Mission indisponible : '+String(e.message||e).slice(0,200);}
 finally{controller=null;$('innovation-consent').checked=false;state();await refresh();}
};
$('innovation-stop').onclick=()=>controller?.abort();
$('stop').onclick=()=>controller?.abort();
$('reset').onclick=()=>{if(!controller&&!sessionBusy&&!bridgeBusy&&confirm('Recommencer au premier dépôt ?')){try{localStorage.removeItem(CURSOR);$('progress').textContent='Curseur réinitialisé.';}catch{$('progress').textContent='Stockage local indisponible.';}}};
window.addEventListener('pagehide',()=>controller?.abort());
refresh();
