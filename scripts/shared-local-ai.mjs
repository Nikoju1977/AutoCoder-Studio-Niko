import {createSharedAI} from '../shared-local-ai.mjs';
import {randomBytes} from 'node:crypto';
const origin=process.env.NIKO_LOCAL_ORIGIN,model=process.env.NIKO_LOCAL_MODEL;
if(!origin||!model){console.error('Set NIKO_LOCAL_ORIGIN and NIKO_LOCAL_MODEL.');process.exitCode=2;}
else{
 const names=['autocoder','ron','academy','earth-street','meta-studio'];
 const apps=names.map(id=>({id,token:randomBytes(32).toString('base64url'),roles:id==='autocoder'?['architect','developer','critic','innovator']:['architect','critic'],maxCalls:8}));
 try{
 const gateway=createSharedAI({apps,connection:{origin,model},maxCalls:40,maxTokens:1024});
 const port=await gateway.start(0);
 // Credentials shown only on the local operator terminal; never commit or share the output.
 console.log(JSON.stringify({origin:'http://127.0.0.1:'+port,apps},null,2));
 const stop=async()=>{await gateway.stop();};process.once('SIGINT',stop);process.once('SIGTERM',stop);
 }catch{console.error('Local gateway startup failed. Check configuration.');process.exitCode=1;}
}
