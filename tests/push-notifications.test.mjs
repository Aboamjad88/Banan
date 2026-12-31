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
