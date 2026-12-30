import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {PGlite}=require(process.env.BANAN_PGLITE_MODULE||'../../../pglite-ci/node_modules/@electric-sql/pglite');
const db=new PGlite(), schema='banana_phone_ownership_review';
const user='00000000-0000-4000-8000-000000000001', legacy='00000000-0000-4000-8000-000000000002', unknown='00000000-0000-4000-8000-000000000003';
const old='00000000-0000-4000-8000-000000000011', fresh='00000000-0000-4000-8000-000000000012', wrong='00000000-0000-4000-8000-000000000013', expired='00000000-0000-4000-8000-000000000014';
const gen='a'.repeat(32),next='b'.repeat(32);
const tables=['banana_message_reads','banana_user_blocks','chats','favorites','listing_photos','listings','messages','private_profiles','profiles','reports'].map(t=>'public.'+t).concat('storage.objects');
const q=(sql,args=[])=>db.query(sql,args);
const exec=sql=>db.exec(sql);
const as=async(role,fn)=>{await exec('reset role; set role '+role);try{return await fn();}finally{await exec('reset role');}};
const claims=async(c)=>q("select set_config('request.jwt.claims',$1,false)",[JSON.stringify(c)]);
const c=(id=user,session=old,generation=gen)=>({sub:id,session_id:session,banana_phone_generation:generation});
const hook=async(id,session,method='password',extra={})=>as('supabase_auth_admin',async()=>(await q('select '+schema+'.token_gate($1::jsonb) out',[JSON.stringify({user_id:id,authentication_method:method,claims:{sub:id,session_id:session,...extra}})])).rows[0].out);
const allowed=async(claim)=>{await claims(claim);return as('authenticated',async()=>(await q('select '+schema+'.current_access_allowed() ok')).rows[0].ok);};
async function init(){
 await exec(`create role anon;create role authenticated;create role service_role;create role supabase_auth_admin;
 create schema auth;create schema storage;
 create table auth.users(id uuid primary key,phone text unique,is_anonymous boolean default false,phone_confirmed_at timestamptz,encrypted_password text);
 create table auth.sessions(id uuid primary key,user_id uuid not null,created_at timestamptz not null,not_after timestamptz);
 alter table auth.users enable row level security;alter table auth.sessions enable row level security;
 grant usage on schema auth to supabase_auth_admin,authenticated,anon;
 grant usage on schema storage to authenticated,anon;
 grant select,insert,update on auth.users to supabase_auth_admin;
 grant select on auth.sessions to supabase_auth_admin;
 create policy auth_owner_user on auth.users for all to supabase_auth_admin using(true) with check(true);
 create policy auth_owner_sessions on auth.sessions for select to supabase_auth_admin using(true);
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;`);
 for(const table of tables)await exec(`create table ${table}(id int primary key,owner uuid not null);
 alter table ${table} enable row level security;
 grant select,insert,update,delete on ${table} to authenticated;
 create policy own_rows on ${table} for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
 grant select on ${table} to anon;
 create policy public_fixture on ${table} for select to anon using(false);`);
 for(const f of ['guard-review.sql','ownership-ledger-review.sql','identity-journal-review.sql','session-fence-review.sql'])await exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 // Provision two fictional phone principals through the original guard.
 for(const [id,num] of [[user,'16045550120'],[unknown,'16045550121']]){
  await q("insert into banana_phone_enrollment_review.verified_reservation(account_id,phone,purpose,verified_at,expires_at) values($1,$2,'signup',clock_timestamp(),clock_timestamp()+interval '5 minutes')",[id,num]);
  await as('supabase_auth_admin',()=>q('insert into auth.users(id,phone,phone_confirmed_at) values($1,$2,clock_timestamp())',[id,num]));
 }
 await as('supabase_auth_admin',()=>q('insert into auth.users(id) values($1)',[legacy]));
 await q("insert into "+schema+".identity_journal(account_id,phone,recovery_locator,recovery_digest,state,operation_id,updated_at) values($1,'16045550120',$2,$3,'ready',$4,clock_timestamp()-interval '1 hour')",[user,'c'.repeat(32),'d'.repeat(64),gen]);
 await q("insert into auth.sessions(id,user_id,created_at) values($1,$2,clock_timestamp()-interval '30 minutes'),($3,$4,clock_timestamp()-interval '30 minutes')",[old,user,wrong,legacy]);
 await q("insert into auth.sessions(id,user_id,created_at,not_after) values($1,$2,clock_timestamp()-interval '30 minutes',clock_timestamp()-interval '1 minute')",[expired,user]);
 for(const table of tables){await q('insert into '+table+' values (1,$1),(2,$2)',[user,legacy]);}
}
test('session fence SQL against local database fixtures',async t=>{
 try{
 await init();
 await t.test('valid new token is stamped and data-plane lookup uses current session',async()=>{
  const signed=await hook(user,old,'password',{banana_phone_generation:'forged'});
  assert.equal(signed.claims.banana_phone_generation,gen);assert.equal(await allowed(signed.claims),true);
 });
 await t.test('missing generation, wrong identity/session, expiry and unknown phone deny',async()=>{
  for(const jwt of [{sub:user,session_id:old},c(user,wrong),c(user,expired),c(unknown,old),c(user,old,next),c(user,'not-a-uuid')])assert.equal(await allowed(jwt),false);
  for(const [id,s] of [[unknown,old],[user,wrong],[user,expired],[user,'not-a-uuid']])assert.equal((await hook(id,s)).error.http_code,403);
  assert.equal((await hook(user,old,'otp')).error.http_code,403);
 });
 await t.test('all eleven protected tables preserve original row ownership',async()=>{
  await claims(c());
  await as('authenticated',async()=>{for(const table of tables)assert.deepEqual((await q('select id from '+table)).rows,[{id:1}]);});
 });
 await t.test('recovering blocks old JWT reads, writes, and RPC boundary before provider call',async()=>{
  await q("update "+schema+".identity_journal set state='recovering',operation_id=$2,pending_phone=phone,pending_locator=$3,pending_digest=$4 where account_id=$1",[user,next,'e'.repeat(32),'f'.repeat(64)]);
  assert.equal(await allowed(c()),false);assert.equal((await hook(user,old,'token_refresh')).error.http_code,403);
  await claims(c());
  await as('authenticated',async()=>{
    for(const table of tables){
     assert.equal((await q('select * from '+table)).rows.length,0);
     await assert.rejects(q('insert into '+table+' values(3,$1)',[user]),e=>e.code==='42501');
     assert.equal((await q('update '+table+' set id=4 where id=1 returning id')).rows.length,0);
     assert.equal((await q('delete from '+table+' where id=1 returning id')).rows.length,0);
    }
    await assert.rejects(q('select '+schema+'.rest_pre_request()'),e=>e.code==='42501');
  });
 });
 await t.test('complete recovery invalidates old JWT and prevents refresh even with old row still present',async()=>{
  await q("update "+schema+".identity_journal set state='ready',pending_phone=null,pending_locator=null,pending_digest=null,updated_at=clock_timestamp() where account_id=$1",[user]);
  assert.equal(await allowed(c()),false);assert.equal(await allowed(c(user,old,next)),false);
  assert.equal((await hook(user,old,'token_refresh')).error.http_code,403);
  await q("insert into auth.sessions(id,user_id,created_at) values($1,$2,clock_timestamp()+interval '1 second')",[fresh,user]);
  const signed=await hook(user,fresh);assert.equal(signed.claims.banana_phone_generation,next);assert.equal(await allowed(signed.claims),true);
  await claims(signed.claims);await as('authenticated',()=>q('select '+schema+'.rest_pre_request()'));
 });
 await t.test('removed session is denied even if token has current generation',async()=>{
  await q('delete from auth.sessions where id=$1',[fresh]);
  assert.equal(await allowed(c(user,fresh,next)),false);
 });
 await t.test('existing no-phone email/Apple paths retain existing access, no cross-account rows',async()=>{
  const signed=await hook(legacy,wrong,'oauth',{banana_phone_generation:next});
  assert.equal(signed.claims.banana_phone_generation,undefined);
  assert.equal(await allowed(signed.claims),true);
  await claims(signed.claims);await as('authenticated',async()=>{
   for(const table of tables)assert.deepEqual((await q('select id from '+table)).rows,[{id:2}]);
   await q('select '+schema+'.rest_pre_request()');
  });
 });
 await t.test('clients cannot see recovery secrets, session data or invoke private token gate',async()=>{
  await as('authenticated',async()=>{
   await assert.rejects(q('select * from '+schema+'.identity_journal'),e=>e.code==='42501');
   await assert.rejects(q('select * from auth.sessions'),e=>e.code==='42501');
   await assert.rejects(q("select "+schema+".token_gate('{}')"),e=>e.code==='42501');
  });
  await as('banana_phone_fence_reader',async()=>{
   await assert.rejects(q('select recovery_digest from '+schema+'.identity_journal'),e=>e.code==='42501');
   await assert.rejects(q('update '+schema+'.identity_journal set state=state'),e=>e.code==='42501');
  });
 });
 }finally{await db.close();}
});
