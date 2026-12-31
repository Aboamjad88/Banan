// Server-only candidate. Never import into a mobile/web bundle.
import { dispatchPush, collectReceipts } from './push-worker.mjs';
const STAGE='https://cfusfmmlvifkfjymhexo.supabase.co';
const endpoints=Object.freeze({send:'https://exp.host/--/api/v2/push/send',getReceipts:'https://exp.host/--/api/v2/push/getReceipts'});
const allowedRpc=new Set(['banana_push_claim','banana_push_finish','banana_push_receipts','banana_push_receipt']);
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
async function matches(a,b) {
  if(typeof a!=='string'||typeof b!=='string'||!a||!b||a.length>4096||b.length>4096)return false;
  const enc=new TextEncoder();
  const [x,y]=await Promise.all([a,b].map(v=>crypto.subtle.digest('SHA-256',enc.encode(v))));
  let diff=0;const aa=new Uint8Array(x),bb=new Uint8Array(y);
  for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];
  return diff===0;
}
export function createPushEndpoint({env,fetchImpl=fetch}) {
  let running=false;
  return async req=>{
    if(req.method!=='POST')return json({error:'method_not_allowed'},405);
    if(env('SUPABASE_URL')!==STAGE)return json({error:'disabled'},503);
    const service=env('SUPABASE_SERVICE_ROLE_KEY'),secret=env('BANANA_PUSH_INVOCATION_SECRET');
    if(!service||!secret||secret.length<32)return json({error:'disabled'},503);
    if(!await matches(req.headers.get('authorization'),`Bearer ${service}`)||
       !await matches(req.headers.get('x-banana-push-secret'),secret))return json({error:'unauthorized'},401);
    // No caller-controlled receiver, message body, URL or RPC. Empty request only.
    if(req.body!==null)return json({error:'body_not_allowed'},400);
    if(env('BANANA_PUSH_DELIVERY_ENABLED')!=='true')return json({disabled:true});
    const expo=env('BANANA_EXPO_PUSH_ACCESS_TOKEN');
    if(!expo)return json({error:'disabled'},503);
    if(running)return json({error:'busy'},409);
    running=true;
    const request=async(url,headers,body)=>{
      const response=await fetchImpl(url,{method:'POST',redirect:'error',headers:{...headers,'content-type':'application/json','accept':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('upstream unavailable');
      const bodyText=await response.text();
      return bodyText?JSON.parse(bodyText):null;
    };
    const rpc=(name,args={})=>{
      if(!allowedRpc.has(name))throw Error('RPC unavailable');
      return request(STAGE+'/rest/v1/rpc/'+name,{apikey:service,authorization:`Bearer ${service}`},args);
    };
    const transport=(method,body)=>{
      if(!Object.hasOwn(endpoints,method))throw Error('Transport unavailable');
      return request(endpoints[method],{authorization:`Bearer ${expo}`},body);
    };
    try {
      const receipts=await collectReceipts({rpc,transport,enabled:true});
      const delivery=await dispatchPush({rpc,transport,enabled:true});
      return json({receipts,delivery});
    } catch {return json({error:'notification round incomplete'},502);}
    finally {running=false;}
  };
}
