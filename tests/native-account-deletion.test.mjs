import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { submitVerifiedDeletionRequest } from '../mobile/src/accountDeletion.js';

const receipt = '2026-12-21T20:12:00.123456+00:00';

// Test-only opaque tokens; never use real credentials in fixtures.
function fixture({ active='owner', authId='owner', verifiedId='owner', response={data:receipt,error:null} }={}) {
  const calls=[];
  let user=active;
  const session={user:{id:authId},access_token:'fixture-token'};
  const client={
    auth:{
      async getSession(){ calls.push('session'); return {data:{session},error:null}; },
      async getUser(token){ calls.push(['verify',token]); return {data:{user:verifiedId ? {id:verifiedId} : null},error:null}; },
    },
    rpc(){ throw Error('Mutable shared client used for deletion'); },
  };
  const factory=token=>{
    calls.push(['bind',token]);
    return { async rpc(name){ calls.push([name,token]); return response; } };
  };
  const submit=()=>submitVerifiedDeletionRequest(client,factory,'owner',()=>user);
  return { calls,session,client,submit,switchUser:id=>{user=id;} };
}

test('native deletion request verifies and pins the confirmed account token', async()=>{
  const f=fixture();
  assert.equal(await f.submit(),receipt);
  assert.deepEqual(f.calls,['session',['verify','fixture-token'],'session',['bind','fixture-token'],['banana_request_account_deletion','fixture-token']]);
});
test('native deletion refuses a changed account before obtaining credentials',async()=>{
  const f=fixture({active:'other'});
  await assert.rejects(f.submit(),/Account changed/);
  assert.deepEqual(f.calls,[]);
});
test('native deletion refuses mismatched and unsigned-in local session',async()=>{
  const f=fixture({authId:'other'});
  await assert.rejects(f.submit(),/session unavailable/);
  assert.deepEqual(f.calls,['session']);
  const g=fixture();
  g.client.auth.getSession=async()=>({data:{session:null},error:null});
  await assert.rejects(g.submit(),/session unavailable/);
});
test('native deletion refuses mismatched verified user or server verification failure',async()=>{
  for(const verifiedId of ['other',null]){
    const f=fixture({verifiedId});
    await assert.rejects(f.submit(),/not verified/);
    assert(!f.calls.some(call=>Array.isArray(call)&&call[0]==='bind'));
  }
  const f=fixture();
  f.client.auth.getUser=async()=>({data:{user:{id:'owner'}},error:Error('network')});
  await assert.rejects(f.submit(),/not verified/);
});
test('native deletion refuses account change during verification',async()=>{
  const f=fixture();
  f.client.auth.getUser=async()=>{f.switchUser('other');return {data:{user:{id:'owner'}},error:null};};
  await assert.rejects(f.submit(),/not verified/);
  assert.deepEqual(f.calls,['session']);
});
test('native deletion refuses token or session change before sending',async()=>{
  const f=fixture();
  let n=0;
  f.client.auth.getSession=async()=>({data:{session:{user:{id:'owner'},access_token:++n===1?'fixture-token':'new-token'}},error:null});
  await assert.rejects(f.submit(),/Account changed/);
  assert.deepEqual(f.calls,[['verify','fixture-token']]);
});
test('native deletion requires a valid server timestamp, even without RPC error',async()=>{
  for(const data of [null,undefined,true,{},'1','2026-12-21','not-a-date','2026-99-21T20:12:00Z']){
    const f=fixture({response:{data,error:null}});
    await assert.rejects(f.submit(),/not confirmed/);
  }
  const f=fixture({response:{data:receipt,error:Error('failed')}});
  await assert.rejects(f.submit(),/not confirmed/);
});

const source=await readFile(new URL('../mobile/src/app/account.jsx',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('  function requestDeletion() {'),source.indexOf('\n  const changing'));
assert(fn.includes('function requestDeletion()'));
function dialogFixture(submit=async()=>receipt){
  const calls=[], notices=[], dialogs=[];
  const pending={current:false}, currentAccountId={current:'owner'};
  const args={
    backend:{}, session:{user:{id:'owner'}}, pending, currentAccountId,
    setBusy:value=>calls.push(value), setDeletionNotice:notice=>notices.push(notice),
    Alert:{alert:(title,message,buttons,options)=>dialogs.push({title,message,buttons,options})},
    submitVerifiedDeletionRequest:submit, createDeletionRequestClient:()=>{},
  };
  const request=new Function(...Object.keys(args),fn+'\nreturn requestDeletion;')(...Object.values(args));
  return {pending,calls,notices,dialogs,request,currentAccountId};
}
test('native deletion confirmation opens only once, and cancelling releases lock',()=>{
  const f=dialogFixture();
  f.request();f.request();
  assert.equal(f.dialogs.length,1);
  assert.equal(f.pending.current,true);
  f.dialogs[0].buttons[0].onPress();
  assert.equal(f.pending.current,false);
  f.request();
  assert.equal(f.dialogs.length,2);
  f.dialogs[1].options.onDismiss();
  assert.equal(f.pending.current,false);
});
test('native deletion confirmation submits once even after repeated taps',async()=>{
  let submits=0,finish;
  const f=dialogFixture(()=>{submits++;return new Promise(resolve=>{finish=resolve;});});
  f.request();
  const confirm=f.dialogs[0].buttons[1].onPress;
  const first=confirm();
  await confirm();
  f.dialogs[0].options.onDismiss();
  assert.equal(f.pending.current,true);
  assert.equal(submits,1);
  finish(receipt);
  await first;
  assert.equal(f.pending.current,false);
  assert.match(f.notices.at(-1).message,/request received/);
  assert.match(f.notices.at(-1).message,/target is within 30 days/);
});
test('native deletion error does not show successful receipt; old account response is not shown',async()=>{
  const f=dialogFixture(async()=>{throw Error('no receipt');});
  f.request(); await f.dialogs[0].buttons[1].onPress();
  assert.match(f.notices.at(-1).message,/Could not confirm/);
  const g=dialogFixture(async()=>{g.currentAccountId.current='other'; return receipt;});
  g.request();await g.dialogs[0].buttons[1].onPress();
  assert.deepEqual(g.notices,[null]);
  assert.match(source,/deletionNotice\?\.userId === session\.user\.id/);
});
