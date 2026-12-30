const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '../../../pglite-ci/node_modules/@electric-sql/pglite');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const db = new PGlite();
const ids = Array.from({length:8}, (_,i) => '00000000-0000-4000-8000-00000000000'+(i+1));
const phones = Array.from({length:8}, (_,i) => '1604555012'+i);
const s = 'banana_phone_enrollment_review';
const hook = (id, number, extra={}) => ({user:{id,phone:number,is_anonymous:false,...extra}});
const invoke = async (name,payload) => (await db.query('select '+s+'.'+name+'($1::jsonb) result',[JSON.stringify(payload)])).rows[0].result;
const allowed = async (id,phone) => assert.deepEqual(await invoke('before_user_created',hook(id,phone)),{});
const denied = async (id,phone,extra={}) => assert.equal((await invoke('before_user_created',hook(id,phone,extra))).error.http_code,403);
const reserve = async (id,phone,purpose='signup',expired=false) => db.query(
  'insert into '+s+'.verified_reservation(account_id,phone,purpose,verified_at,expires_at) values($1,$2,$3,clock_timestamp()-interval \'4 minutes\',clock_timestamp()+($4::int)*interval \'1 second\')',
  [id,phone,purpose,expired?-1:30]);
const auth = ()=>db.exec('set role supabase_auth_admin');
const owner = ()=>db.exec('reset role');
const insert = (id,phone,meta={},password='provider-generated-password-hash') => db.query(
  'insert into auth.users(id,phone,raw_user_meta_data,encrypted_password) values($1,$2,$3,$4)',
  [id,phone,JSON.stringify(meta),password]);
const update = (id,phone)=>db.query('update auth.users set phone=$2 where id=$1',[id,phone]);
const rejected = f=>assert.rejects(f,e=>e.code==='42501');
const consumed = async (id,phone,purpose='signup')=>(await db.query(
  'select consumed_at is not null as consumed from '+s+'.verified_reservation where account_id=$1 and phone=$2 and purpose=$3',
  [id,phone,purpose])).rows[0].consumed;
(async()=>{
  await db.exec(`create role anon; create role authenticated; create role service_role; create role supabase_auth_admin;
  create schema auth; create table auth.users(id uuid primary key,phone text unique,is_anonymous boolean not null default false,
    raw_user_meta_data jsonb,encrypted_password text,phone_confirmed_at timestamptz);
  grant usage on schema auth to supabase_auth_admin;
  grant select,insert,update,delete on auth.users to supabase_auth_admin;`);
  await db.exec(readFileSync(path.join(__dirname,'guard-review.sql'),'utf8'));
  for(const role of ['anon','authenticated','service_role']){
    await db.exec('set role '+role);
    await rejected(invoke('before_user_created',hook(ids[0],phones[0])));
    await rejected(db.query('select * from '+s+'.verified_reservation'));
    await rejected(reserve(ids[0],phones[0]));
    await owner();
  }
  console.log('PASS: client and service API roles cannot invoke, read or reserve');
  await reserve(ids[0],phones[0]);
  await reserve(ids[1],phones[1],'signup',true);
  await auth();
  await rejected(reserve(ids[2],phones[2]));
  await assert.rejects(db.query('update '+s+'.verified_reservation set expires_at=now()'),e=>e.code==='42501');
  await denied(ids[2],phones[0],{user_metadata:{verified:true,account_id:ids[0]},app_metadata:{verified:true}});
  await denied(ids[0],phones[2]); await denied(ids[1],phones[1]); await denied(ids[0],phones[0],{is_anonymous:true});
  await allowed(ids[0],'+'+phones[0]);
  await denied(ids[2],phones[2]);
  console.log('PASS: exact fresh server reservation required, no metadata or password-hash shortcut');
  await rejected(insert(ids[2],phones[0],{verified:true}));
  await rejected(insert(ids[2],phones[2],{verified:true}));
  await rejected(insert(ids[1],phones[1]));
  await rejected(insert(ids[0],phones[2]));
  console.log('PASS: direct writes and preclaimed or expired phones rejected even if hook bypassed');
  await db.exec('begin'); await insert(ids[0],phones[0]); assert.equal(await consumed(ids[0],phones[0]),true);
  await db.exec('rollback'); assert.equal(await consumed(ids[0],phones[0]),false);
  await insert(ids[0],phones[0]); assert.equal(await consumed(ids[0],phones[0]),true);
  await denied(ids[0],phones[0]);
  await db.query('delete from auth.users where id=$1',[ids[0]]);
  await rejected(insert(ids[0],phones[0]));
  console.log('PASS: atomically consumed once; rollback restores proof; replay cannot create account');
  await allowed(ids[3],''); await insert(ids[3],null);
  await allowed(ids[4],null); await insert(ids[4],'');
  await db.query('update auth.users set encrypted_password=$2 where id=$1',[ids[3],'new-hash']);
  await rejected(update(ids[3],phones[3]));
  await owner(); await reserve(ids[3],phones[3],'change'); await auth();
  await denied(ids[3],phones[3]); await rejected(update(ids[4],phones[3]));
  await update(ids[3],phones[3]); assert.equal(await consumed(ids[3],phones[3],'change'),true);
  await update(ids[3],phones[3]); await rejected(update(ids[3],null));
  console.log('PASS: existing no-phone routes unchanged; exact authorized change keeps account UUID');
  for(const payload of [null,{},hook(ids[3],phones[3]),{...hook(ids[3],phones[3]),sms:{otp:'123456'}}]){
    assert.equal((await invoke('deny_native_sms',payload)).error.http_code,403);
  }
  console.log('PASS: all native SMS purposes denied (including confirmed-account login and signup)');
  await owner();
  assert.equal((await db.query("select count(*)::int n from pg_proc p join pg_namespace n on p.pronamespace=n.oid where n.nspname=$1 and p.prosecdef",[s])).rows[0].n,0);
  console.log('PASS: no security-definer function or public RPC');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close());
