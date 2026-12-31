import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPushEndpoint} from '../notification-candidates/push-endpoint.mjs';
const stage='https://cfusfmmlvifkfjymhexo.supabase.co';
const config={SUPABASE_URL:stage,SUPABASE_SERVICE_ROLE_KEY:'fictional-service-only-token',BANANA_PUSH_INVOCATION_SECRET:'fictional-invocation-secret-32-characters',BANANA_EXPO_PUSH_ACCESS_TOKEN:'fictional-expo-secret'};
const headers={authorization:'Bearer '+config.SUPABASE_SERVICE_ROLE_KEY,'x-banana-push-secret':config.BANANA_PUSH_INVOCATION_SECRET};
const req=(h=headers,method='POST',body)=>new Request('https://example.invalid',{method,headers:h,...(body===undefined?{}:{body})});
const make=(override={},fetchImpl=()=>{throw Error('No network allowed')})=>createPushEndpoint({env:key=>({...config,...override})[key],fetchImpl});
test('endpoint rejects ordinary users and unauthorized invocation',async()=>{
  const h=make();
  assert.equal((await h(req({},'GET'))).status,405);
  assert.equal((await h(req({authorization:'Bearer public'}))).status,401);
  assert.equal((await h(req({authorization:headers.authorization}))).status,401);
  assert.equal((await h(req(headers,'POST','{}'))).status,400);
});
test('endpoint defaults off and rejects all non-staging backends',async()=>{
  assert.deepEqual(await (await make()(req())).json(),{disabled:true});
  assert.equal((await make({SUPABASE_URL:'https://htmxeutnqgrzzrwchbpp.supabase.co',BANANA_PUSH_DELIVERY_ENABLED:'true'})(req())).status,503);
  assert.equal((await make({BANANA_PUSH_DELIVERY_ENABLED:'true',BANANA_EXPO_PUSH_ACCESS_TOKEN:''})(req())).status,503);
});
test('authorized enabled invocation only uses fixed service RPCs and Expo endpoints, no credentials in output',async()=>{
  const calls=[];
  const h=make({BANANA_PUSH_DELIVERY_ENABLED:'true'},async(url,opts)=>{
    const payload=JSON.parse(opts.body);calls.push({url,payload});
    if(url===stage+'/rest/v1/rpc/banana_push_receipts')return Response.json([]);
    if(url===stage+'/rest/v1/rpc/banana_push_claim')return Response.json([{event_id:1,kind:'message',language:'so',token:'ExpoPushToken[fictional_token_123]',body:'private'}]);
    if(url==='https://exp.host/--/api/v2/push/send'){
      assert.equal(opts.headers.authorization,'Bearer '+config.BANANA_EXPO_PUSH_ACCESS_TOKEN);
      assert.deepEqual(payload[0].data,{kind:'message'});
      assert.doesNotMatch(JSON.stringify(payload),/private|fictional-service-only/);
      return Response.json({data:[{status:'ok',id:'fictional-ticket'}]});
    }
    if(url===stage+'/rest/v1/rpc/banana_push_finish')return new Response(null,{status:204});
    throw Error('unexpected destination');
  });
  const response=await h(req());
  assert.equal(response.status,200);
  const result=await response.json();
  assert.deepEqual(result.delivery,{disabled:false,attempted:1,queued:1});
  assert.doesNotMatch(JSON.stringify(result),/fictional|private|ExpoPushToken/);
  assert.equal(calls.length,4);
});

import {makeEdgeFiles} from '../notification-candidates/package-edge.mjs';
test('deployment manifest is self-contained and carries no real credentials',()=>{
 const files=makeEdgeFiles();
 assert.deepEqual(files.map(x=>x.name),['index.ts','push-endpoint.mjs','push-worker.mjs','pushNotificationPolicy.mjs']);
 assert.match(files[2].content,/from '\.\/pushNotificationPolicy\.mjs'/);
 assert.doesNotMatch(files.map(x=>x.content).join('\n'),/sb_secret_|eyJ[A-Za-z0-9_-]{30,}|fictional-service-only-token/);
});
