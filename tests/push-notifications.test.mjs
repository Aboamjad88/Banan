import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notificationPayload, notificationRoute} from '../mobile/src/pushNotificationPolicy.mjs';
import {readFileSync} from 'node:fs';
const token='ExpoPushToken[fictional_token_123]';
test('private notifications allow only known events and routes',()=>{
  for(const [kind,route] of Object.entries({message:'/inbox',approved:'/my-listings',price_drop:'/price-alerts',sold:'/saved'})){
    assert.equal(notificationRoute(kind),route);
    const p=notificationPayload({kind,token,language:'en',body:'SECRET',sender:'PRIVATE',listing_id:'SECRET-ID'});
    assert.deepEqual(p.data,{kind});
    assert.doesNotMatch(JSON.stringify(p),/SECRET|PRIVATE/);
    assert.equal(p.ttl,900);
  }
  for(const kind of ['constructor','__proto__','https://evil.test','offer',null]) assert.equal(notificationRoute(kind),null);
  assert.equal(notificationPayload({kind:'message',token:'invalid'}),null);
});
test('Somali copy and safe fallback',()=>{
  assert.match(notificationPayload({kind:'message',token,language:'so'}).body,/fariin/);
  assert.equal(notificationPayload({kind:'message',token,language:'unknown'}).body,'You have a new message.');
});
test('SQL candidate has narrow grants, session and block checks, no user-facing queue',()=>{
  const sql=readFileSync(new URL('../database-candidates/push-notifications.sql',import.meta.url),'utf8');
  assert.match(sql,/enable row level security/);
  assert.match(sql,/grant execute on function public\.banana_push_claim\(\) to service_role/);
  assert.match(sql,/revoke all on function public\.banana_push_claim\(\) from public,anon,authenticated/);
  assert.match(sql,/auth\.sessions/);
  assert.match(sql,/banana_growth_private\.unblocked/);
  assert.match(sql,/banana_message_reads/);
  assert.doesNotMatch(sql,/grant (select|insert|update|delete) .* to authenticated/i);
});

import {dispatchPush,collectReceipts} from '../notification-candidates/push-worker.mjs';
test('worker is disabled by default and does not touch RPC or network',async()=>{
  const never=()=>{throw Error('must not call')};
  assert.deepEqual(await dispatchPush({rpc:never,transport:never}),{disabled:true,attempted:0});
  assert.deepEqual(await collectReceipts({rpc:never,transport:never}),{disabled:true,processed:0});
});
test('worker batches tickets, handles unregistered device and ambiguous results without retry',async()=>{
  const calls=[];
  const rows=[1,2,3].map(event_id=>({event_id,token,kind:'message',language:'en'}));
  const rpc=async(name,args)=>{if(name==='banana_push_claim')return rows;calls.push(args)};
  let attempts=0;
  const transport=async(method,payload)=>{
    assert.equal(method,'send');assert.equal(payload.length,3);
    for(const p of payload)assert.deepEqual(p.data,{kind:'message'});
    attempts++;
    return {data:[{status:'ok',id:'test-ticket-1'},{status:'error',details:{error:'DeviceNotRegistered'}},null]};
  };
  assert.deepEqual(await dispatchPush({rpc,transport,enabled:true}),{disabled:false,attempted:3,queued:1});
  assert.deepEqual(calls,[{p_id:1,p_ticket:'test-ticket-1',p_invalid:false},{p_id:2,p_ticket:null,p_invalid:true},{p_id:3,p_ticket:null,p_invalid:false}]);
  assert.equal(attempts,1);
  calls.length=0;
  assert.deepEqual(await dispatchPush({rpc,transport:async()=>{throw Error('network');},enabled:true}),{disabled:false,attempted:3,queued:0});
  assert.ok(calls.every(c=>c.p_ticket===null&&c.p_invalid===false));
});
test('receipt collection does not treat missing receipts as failures',async()=>{
  const calls=[];
  const rpc=async(name,args)=>name==='banana_push_receipts'?[{event_id:1,ticket:'a'},{event_id:2,ticket:'b'},{event_id:3,ticket:'c'}]:calls.push(args);
  const transport=async()=>({data:{a:{status:'ok'},c:{status:'error',details:{error:'DeviceNotRegistered'}}}});
  assert.deepEqual(await collectReceipts({rpc,transport,enabled:true}),{disabled:false,processed:2});
  assert.deepEqual(calls,[{p_id:1,p_accepted:true,p_invalid:false},{p_id:3,p_accepted:false,p_invalid:true}]);
});
