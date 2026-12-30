import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createDurableOwnershipReview } from './ownership-ledger-review.mjs';
const require=createRequire(import.meta.url);
const {PGlite}=require(process.env.BANAN_PGLITE_MODULE||'../../../pglite-ci/node_modules/@electric-sql/pglite');
const s='banana_phone_ownership_review';
const phone='+16045550120', other='+16045550121', third='+16045550122', fourth='+16045550123';
const account='00000000-0000-4000-8000-000000000001', wrong='00000000-0000-4000-8000-000000000002';
const client='trusted-fixture';
const db=new PGlite();
const captured=new Map();
const transport={mode:'fictional-no-delivery',async send(o){captured.set(o.challengeId,o);return true;}};
let review;
const q=(sql,args=[])=>db.query(sql,args);
const role=()=>db.exec('set role banana_phone_review_worker');
const owner=()=>db.exec('reset role');
const opts=(o={})=>({phone,purpose:'signup',accountId:account,trustedClient:client,...o});
const begin=(o={})=>review.begin(opts(o));
const claim=(id,o={})=>review.claim({challengeId:id,phone,purpose:'signup',trustedClient:client,code:captured.get(id)?.code,...o});
async function reset({daily=20,perPhone=3,perClient=10,enabled=true}={}){
  await owner();
  await db.exec('truncate '+s+'.challenge,banana_phone_enrollment_review.verified_reservation;');
  await q('update '+s+'.delivery_policy set enabled=$1,daily_limit=$2,per_phone_limit=$3,per_client_limit=$4',[enabled,daily,perPhone,perClient]);
  captured.clear();await role();
}
async function init(){
  await db.exec(`create role anon;create role authenticated;create role service_role;create role supabase_auth_admin;
    create schema auth;create table auth.users(id uuid primary key,phone text unique,is_anonymous boolean default false);
    grant usage on schema auth to supabase_auth_admin;grant select,insert,update on auth.users to supabase_auth_admin;`);
  for(const f of ['guard-review.sql','ownership-ledger-review.sql'])await db.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
  review=await createDurableOwnershipReview({db,pepper:new Uint8Array(32).fill(17),transport,enabled:true});
}
test('durable ownership ledger and no-delivery integration',async t=>{
  try{
    await init();
    await t.test('disabled zero budget (default) cannot reserve or deliver',async()=>{
      await role();const id=await begin();assert.match(id,/^[0-9a-f]{32}$/);assert.equal(captured.size,0);
      await assert.rejects(q('update '+s+'.delivery_policy set enabled=true'),e=>e.code==='42501');await owner();
    });
    await t.test('public and Auth roles lack schema/table/function access',async()=>{
      for(const r of ['anon','authenticated','service_role','supabase_auth_admin']){
        await db.exec('set role '+r);
        await assert.rejects(q('select * from '+s+'.challenge'),e=>e.code==='42501');
        await assert.rejects(q('select '+s+'.reserve_delivery($1,$2,$3,$4,$5,$6)',['a'.repeat(32),account,phone.slice(1),'signup','b'.repeat(64),'c'.repeat(64)]),e=>e.code==='42501');
        await owner();
      }
    });
    await t.test('verified no-delivery transport only; real numbers never sent',async()=>{
      await reset();
      await assert.rejects(createDurableOwnershipReview({db,pepper:new Uint8Array(32),transport:{mode:'actual',send:async()=>true}}));
      const id=await begin({phone:'+252907000000'});assert.match(id,/^[0-9a-f]{32}$/);assert.equal(captured.size,0);
    });
    await t.test('code is random, stored only as keyed digest, and no plaintext output',async()=>{
      await reset();const id=await begin(),entry=captured.get(id);
      assert.match(entry.code,/^[0-9]{6}$/);
      const row=(await q('select code_digest,state,attempts from '+s+'.challenge where id=$1',[id])).rows[0];
      assert.equal(row.state,'sent');assert.equal(row.attempts,0);assert.match(row.code_digest,/^[0-9a-f]{64}$/);assert.notEqual(row.code_digest,entry.code);
    });
    await t.test('same phone cooldown and daily budget suppress requests; opaque response',async()=>{
      await reset({daily:2,perPhone:2,perClient:10});
      const a=await begin();const b=await begin();const c=await begin({phone:other});const d=await begin({phone:third});
      assert.notEqual(a,b);assert.ok(captured.has(a));assert.ok(captured.has(c));assert.ok(!captured.has(b));assert.ok(!captured.has(d));
      assert.equal((await q('select count(*)::int n from '+s+'.challenge')).rows[0].n,2);
    });
    await t.test('per-client cap remains when numbers differ',async()=>{
      await reset({daily:10,perPhone:3,perClient:1});
      const a=await begin();const b=await begin({phone:other});const c=await begin({phone:third,trustedClient:'another'});
      assert.ok(captured.has(a));assert.ok(!captured.has(b));assert.ok(captured.has(c));
    });
    await t.test('failed delivery counts, code unavailable, no automatic retry',async()=>{
      await reset({daily:1});const original=transport.send;
      transport.send=async o=>{captured.set(o.challengeId,o);throw new Error('fictional failure');};
      const id=await begin();transport.send=original;
      const row=(await q('select state,code_digest from '+s+'.challenge where id=$1',[id])).rows[0];
      assert.deepEqual(row,{state:'failed',code_digest:null});
      assert.equal(await claim(id),null);const another=await begin({phone:other});
      assert.equal(captured.has(another),false);
    });
    await t.test('wrong number, purpose, user or trusted client cannot consume code',async()=>{
      await reset();const id=await begin();
      for(const patch of [{phone:other},{purpose:'recovery',accountId:account},{accountId:wrong},{trustedClient:'other'}])assert.equal(await claim(id,patch),null);
      assert.equal((await q('select attempts from '+s+'.challenge where id=$1',[id])).rows[0].attempts,0);
      const proof=await claim(id);assert.ok(proof);assert.equal(proof.accountId,account);
    });
    await t.test('wrong codes stop after 5 attempts; correct code cannot revive exhausted challenge',async()=>{
      await reset();const id=await begin(),actual=captured.get(id).code;
      const incorrect=actual==='000000'?'000001':'000000';
      for(let i=0;i<5;i++)assert.equal(await claim(id,{code:incorrect}),null);
      assert.equal(await claim(id),null);
      assert.deepEqual((await q('select state,attempts,code_digest from '+s+'.challenge where id=$1',[id])).rows[0],{state:'exhausted',attempts:5,code_digest:null});
    });
    await t.test('expired challenge denied, no attempt to extend it',async()=>{
      await reset();const id=await begin();await owner();
      await q("update "+s+".challenge set created_at=clock_timestamp()-interval '6 minutes',expires_at=clock_timestamp()-interval '1 minute' where id=$1",[id]);await role();
      assert.equal(await claim(id),null);
    });
    await t.test('verified proof transfers once to exact Auth reservation; wrong UUID rejected',async()=>{
      await reset();const id=await begin();const results=await Promise.all([claim(id),claim(id)]);
      assert.equal(results.filter(Boolean).length,1);const p=results.find(Boolean);
      assert.equal(await review.transfer({...p,accountId:wrong}),false);
      assert.equal(await review.transfer(p),true);assert.equal(await review.transfer(p),false);
      await owner();const row=(await q('select account_id,phone,purpose,consumed_at from banana_phone_enrollment_review.verified_reservation')).rows[0];
      assert.deepEqual(row,{account_id:account,phone:phone.slice(1),purpose:'signup',consumed_at:null});
    });
    await t.test('recovery code claims are bound to existing account and purpose',async()=>{
      await reset();const id=await begin({phone:other,purpose:'recovery',accountId:account});
      const o={phone:other,purpose:'recovery',code:captured.get(id).code};
      assert.equal(await claim(id,o),null);assert.equal(await claim(id,{...o,accountId:wrong}),null);
      const proof=await claim(id,{...o,accountId:account});assert.ok(proof);assert.equal(await review.transfer(proof),true);
      await owner();assert.equal((await q('select purpose from banana_phone_enrollment_review.verified_reservation')).rows[0].purpose,'change');
    });
  }finally{await db.close();}
});
