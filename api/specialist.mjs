import {createHash,timingSafeEqual} from 'node:crypto';
import {researchWithSpecialist,validateResearchRequest,searchPubMed} from '../specialist-engine.mjs';
const hash=v=>createHash('sha256').update(v).digest();
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'POST required'});}
 const token=process.env.AUTOCODER_ACCESS_TOKEN||'',auth=req.headers?.authorization;
 if(token.length<32)return res.status(503).json({error:'Not configured'});
 if(typeof auth!=='string'||!auth.startsWith('Bearer ')||!timingSafeEqual(hash(auth.slice(7)),hash(token)))return res.status(401).json({error:'Unauthorized'});
 let input;
 try{const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);if(!raw||Buffer.byteLength(raw)>12000)return res.status(413).json({error:'Request too large'});input=JSON.parse(raw);}catch{return res.status(400).json({error:'Invalid JSON'});}
 if(input?.action==='pubmed'){
  if(input.publicResearch!==true||Object.keys(input).some(k=>!['action','query','publicResearch'].includes(k))||typeof input.query!=='string'||input.query.trim().length<3||input.query.length>180)return res.status(400).json({error:'Public search terms required'});
  try{return res.status(200).json(await searchPubMed(input.query));}catch{return res.status(502).json({error:'PubMed unavailable'});}
 }
 try{validateResearchRequest(input);}catch{return res.status(400).json({error:'Public research only'});}
 if(input.provider!=='openrouter-free')return res.status(400).json({error:'Local inference is available only through the local CLI'});
 try{return res.status(200).json(await researchWithSpecialist(input,{env:process.env}));}catch{return res.status(503).json({error:'Specialist unavailable or free model not confirmed; no paid fallback'});}
}
