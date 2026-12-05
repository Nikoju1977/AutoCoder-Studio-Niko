import {researchWithSpecialist,searchPubMed} from '../specialist-engine.mjs';
const [domain,provider,...terms]=process.argv.slice(2);
if(!terms.length)throw Error('Usage: node scripts/specialist.mjs DOMAIN local|openrouter-free "public research question" (public non-personal data only)');
const question=terms.join(' ');
console.log(JSON.stringify(domain==='pubmed'&&provider==='search'?await searchPubMed(question):await researchWithSpecialist({domain,provider,question,publicResearch:true},{env:process.env}),null,2));
