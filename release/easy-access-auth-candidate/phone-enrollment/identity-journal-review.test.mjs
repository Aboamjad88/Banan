import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createDurableOwnershipReview} from './ownership-ledger-review.mjs';
import {createIdentityJournalReview} from './identity-journal-review.mjs';
import {createPhoneEnrollmentReview} from './server-review.mjs';
const require=createRequire(import.meta.url);
const {PGlite}=require(process.env.BANAN_PGLITE_MODULE||'../../../pglite-ci/node_modules/@electric-sql/pglite');
const db=new PGlite(), s='banana_phone_ownership_review';
const phone='+16045550120', other='+16045550121', third='+16045550122', client='test-client', password='Fictional password 2026';
const messages=new Map(),sessions=new Map();let providerCalls=0;
let failReadback=false, fenceAllowed=true, failRecoveryFence=false;
const q=(sql,args=[])=>db.query(sql,args);
const owner=()=>db.exec('reset role');
const worker=()=>db.exec('set role banana_phone_review_worker');
const asAuth=async fn=>{await owner();await db.exec('set role supabase_auth_admin');try{return await fn();}finally{await owner();await worker();}};
const confirmedUser=async id=>asAuth(async()=>{
  const row=(await q('select id,phone,phone_confirmed_at from auth.users where id=$1',[id])).rows[0];
  if(failReadback)return {error:{message:'fictional ambiguous readback'},data:{user:null}};
  return {data:{user:row?{...row,phone_confirmed_at:row.phone_confirmed_at?.toISOString()}:null},error:null};
});
const admin={mode:'fictional-no-network',
  async createUser(o){
    providerCalls++;
    assert.equal(o.phone_confirm,true);assert.ok(o.user_metadata.minimum_age_confirmed);
    await asAuth(()=>q('insert into auth.users(id,phone,phone_confirmed_at,encrypted_password) values($1,$2,clock_timestamp(),$3)',[o.id,o.phone.slice(1),'fake-hash']));
    return confirmedUser(o.id);
  },
  async getUserById(id){return confirmedUser(id);},
  async updateUserById(id,o){
    providerCalls++;assert.equal(o.phone_confirm,true);
    await asAuth(()=>q('update auth.users set phone=$2,phone_confirmed_at=clock_timestamp(),encrypted_password=$3 where id=$1',[id,o.phone.slice(1),'fake-new-hash']));
    return confirmedUser(id);
  },
};
const fence={
  async verifyProvisionFence({accountId}){return fenceAllowed&&(await state(accountId))==='provisioning';},
  async lockAndRevoke({accountId}){if(!fenceAllowed||(await state(accountId))!=='recovering')return false;sessions.set(accountId,[]);return true;},
  async verifyRecoveryFence({accountId}){return !failRecoveryFence&&(await state(accountId))==='recovering'&&(sessions.get(accountId)||[]).length===0;}
};
let api, Identity;
const state=async id=>(await q('select state from '+s+'.identity_journal where account_id=$1',[id])).rows[0]?.state;
const journal=async id=>(await q('select * from '+s+'.identity_journal where account_id=$1',[id])).rows[0];
async function init(){
  await db.exec(`create role anon;create role authenticated;create role service_role;create role supabase_auth_admin;
    create schema auth;create table auth.users(id uuid primary key,phone text unique,is_anonymous boolean default false,
    phone_confirmed_at timestamptz,encrypted_password text);
    grant usage on schema auth to supabase_auth_admin;grant select,insert,update on auth.users to supabase_auth_admin;`);
  for(const f of ['guard-review.sql','ownership-ledger-review.sql','identity-journal-review.sql'])await db.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
  const ownership=await createDurableOwnershipReview({db,pepper:new Uint8Array(32).fill(3),enabled:true,
    transport:{mode:'fictional-no-delivery',async send(m){messages.set(m.challengeId,m);return true;}}});
  Identity=createIdentityJournalReview({db,admin,accessFence:fence,enabled:true});
  api=await createPhoneEnrollmentReview({enabled:true,pepper:new Uint8Array(32).fill(4),ownership,identity:Identity,
    abuse:{reserve:async()=>true},verifyCaptcha:async()=>true,isCompromised:async()=>false});
}
async function reset(){
  await owner();await db.exec('truncate '+s+'.identity_journal,'+s+'.challenge,banana_phone_enrollment_review.verified_reservation,auth.users;');
  await q("update "+s+".delivery_policy set enabled=true,daily_limit=40,per_phone_limit=10,per_client_limit=20");
  providerCalls=0;failReadback=false;fenceAllowed=true;failRecoveryFence=false;messages.clear();sessions.clear();await worker();
}
const begin=async(p=phone)=>api.beginSignup({phone:p,captchaToken:'fictional-captcha',accepted:true,trustedClient:client});
const finish=(id,p=phone)=>api.finishSignup({phone:p,challengeId:id,code:messages.get(id).code,password,accepted:true,trustedClient:client});
const signup=async(p=phone)=>finish((await begin(p)).challengeId,p);
const beginRec=(kit,p=other)=>api.beginRecovery({recoveryKit:kit,newPhone:p,captchaToken:'fixture',trustedClient:client});
const finishRec=(kit,id,p=other)=>api.finishRecovery({recoveryKit:kit,newPhone:p,challengeId:id,code:messages.get(id).code,newPassword:password+' new',trustedClient:client});
const tokenHook=async(id,method='password')=>asAuth(async()=>(await q('select '+s+'.token_gate($1::jsonb) result',[JSON.stringify({user_id:id,claims:{sub:id},authentication_method:method})])).rows[0].result);
test('integrated durable account journal with mocked Supabase provider and session fence',async t=>{
try{
  await init();
  await t.test('valid fictional signup uses exact proof, admin UUID, durable recovery and token gate',async()=>{
    await reset();const a=await signup();assert.ok(a?.recoveryKit);
    assert.equal(providerCalls,1);assert.equal(await state(a.accountId),'ready');
    const j=await journal(a.accountId);assert.equal(j.phone,phone.slice(1));
    assert.equal(j.recovery_digest.length,64);assert.ok(!JSON.stringify(j).includes(a.recoveryKit));
    assert.deepEqual(await tokenHook(a.accountId),{claims:{sub:a.accountId}});
    assert.equal((await tokenHook(a.accountId,'otp')).error.http_code,403);
  });
  await t.test('failed access fence quarantines before any admin mutation',async()=>{
    await reset();fenceAllowed=false;assert.equal(await signup(),null);assert.equal(providerCalls,0);
    const j=(await q('select state from '+s+'.identity_journal')).rows[0];assert.equal(j.state,'quarantined');
  });
  await t.test('ambiguous provider result leaves durable quarantine, no token',async()=>{
    await reset();failReadback=true;assert.equal(await signup(),null);assert.equal(providerCalls,1);
    const j=(await q('select account_id,state from '+s+'.identity_journal')).rows[0];
    assert.equal(j.state,'quarantined');assert.equal((await tokenHook(j.account_id)).error.http_code,403);
  });
  await t.test('recovery retains UUID, rotates kit, requires old independent proof and session fence',async()=>{
    await reset();const a=await signup();sessions.set(a.accountId,['old-session']);
    const b=await beginRec(a.recoveryKit);const r=await finishRec(a.recoveryKit,b.challengeId);
    assert.equal(r.accountId,a.accountId);assert.notEqual(r.recoveryKit,a.recoveryKit);
    assert.equal((await journal(a.accountId)).phone,other.slice(1));assert.equal(await state(a.accountId),'ready');
    assert.deepEqual(sessions.get(a.accountId),[]);assert.equal(await beginRec(a.recoveryKit,third),null);
    assert.equal(providerCalls,2);assert.deepEqual(await tokenHook(a.accountId),{claims:{sub:a.accountId}});
  });
  await t.test('same-number password recovery consumes proof without false change reservation',async()=>{
    await reset();const a=await signup();
    await owner();await q("update "+s+".challenge set created_at=clock_timestamp()-interval '6 minutes',expires_at=clock_timestamp()-interval '1 minute' where purpose='signup'");await worker();
    const b=await beginRec(a.recoveryKit,phone);const r=await finishRec(a.recoveryKit,b.challengeId,phone);
    assert.equal(r.accountId,a.accountId);assert.equal((await journal(a.accountId)).phone,phone.slice(1));
    assert.equal((await q("select count(*)::int n from banana_phone_enrollment_review.verified_reservation where purpose='change'")).rows[0].n,0);
  });
  await t.test('failed recovery revocation/readback cannot reactivate or expose old kit',async()=>{
    await reset();const a=await signup();const b=await beginRec(a.recoveryKit);
    fenceAllowed=false;assert.equal(await finishRec(a.recoveryKit,b.challengeId),null);
    assert.equal(providerCalls,1);assert.equal(await state(a.accountId),'quarantined');
    assert.equal(await beginRec(a.recoveryKit,third),null);assert.equal((await tokenHook(a.accountId)).error.http_code,403);
  });
  await t.test('post-provider recovery ambiguity is quarantined, not falsely completed',async()=>{
    await reset();const a=await signup();const b=await beginRec(a.recoveryKit);failRecoveryFence=true;
    assert.equal(await finishRec(a.recoveryKit,b.challengeId),null);assert.equal(providerCalls,2);
    assert.equal(await state(a.accountId),'quarantined');assert.equal((await tokenHook(a.accountId)).error.http_code,403);
  });
  await t.test('no-phone login unaffected; Auth cannot read recovery secret columns',async()=>{
    await reset();const id='00000000-0000-4000-8000-000000000001';
    await asAuth(()=>q('insert into auth.users(id,phone) values($1,null)',[id]));
    assert.deepEqual(await tokenHook(id,'oauth'),{claims:{sub:id}});
    await asAuth(()=>assert.rejects(q('select recovery_digest from '+s+'.identity_journal'),e=>e.code==='42501'));
  });
}finally{await db.close();}
});
