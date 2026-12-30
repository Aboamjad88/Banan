// Manual offline review. Run after PGlite install. No network or Supabase.
const {PGlite}=require(process.env.BANAN_PGLITE_MODULE || '../../../pglite-ci/node_modules/@electric-sql/pglite');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const db=new PGlite();
const users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444'];
const nums=['16045550120','16045550121','16045550122','16045550123'];
const denial={error:{http_code:403,message:'Phone verification is unavailable'}};
const payload=(id,phone,patch={})=>({user:{id,phone,is_anonymous:false,...patch},sms:{otp:'654321'}});
const invoke=async event=>(await db.query('select banana_phone_review_private.capture_initial_sms($1::jsonb) as result',[JSON.stringify(event)])).rows[0].result;
async function main(){
  await db.exec(`create role anon; create role authenticated; create role service_role; create role supabase_auth_admin;
    create schema auth;
    create table auth.users(id uuid primary key, phone text unique, phone_confirmed_at timestamptz, encrypted_password text, deleted_at timestamptz, banned_until timestamptz);
    grant usage on schema auth to supabase_auth_admin;
    grant select on auth.users to supabase_auth_admin;`);
  await db.exec(readFileSync(path.join(__dirname,'staging-sink.sql'),'utf8'));
  for(let i=0;i<4;i++){
    await db.query("insert into auth.users(id,phone,encrypted_password) values($1,$2,$3)",[users[i],nums[i],i===2?'':'fictional-hash']);
    await db.query("insert into banana_phone_review_private.fixture(phone,expires_at) values($1,now()+interval '5 minutes')",[nums[i]]);
  }
  await db.query('update auth.users set phone_confirmed_at=now() where id=$1',[users[1]]);
  await db.query("update banana_phone_review_private.fixture set expires_at=now()-interval '1 second' where phone=$1",[nums[3]]);
  for(const role of ['anon','authenticated','service_role']){
    await db.exec('set role '+role);
    await assert.rejects(invoke(payload(users[0],nums[0])),e=>e.code==='42501');
    await assert.rejects(db.query('select * from banana_phone_review_private.fixture'),e=>e.code==='42501');
    await db.exec('reset role');
  }
  console.log('PASS: anonymous, signed-in and service roles cannot invoke or read fixtures');
  await db.exec('set role supabase_auth_admin');
  for(const p of [null,{},payload('bad',nums[0]),payload(users[0],'252907000000'),payload(users[0],nums[1]),payload(users[0],nums[0],{is_anonymous:true}),payload(users[0],nums[0],{phone_confirmed_at:'2026-12-30T12:00:00Z'}),{...payload(users[0],nums[0]),sms:{otp:'wrong'}}]) {
    assert.deepEqual(await invoke(p),denial);
  }
  console.log('PASS: malformed, non-fictional, mismatched and untrusted events denied');
  assert.deepEqual(await invoke(payload(users[1],nums[1])),denial);
  console.log('PASS: actual confirmed user rejected even if event omits confirmation');
  assert.deepEqual(await invoke(payload(users[2],nums[2])),denial);
  console.log('PASS: passwordless account creation rejected');
  assert.deepEqual(await invoke(payload(users[3],nums[3])),denial);
  console.log('PASS: expired reservations rejected');
  assert.deepEqual(await invoke(payload(users[0],'+'+nums[0])),{});
  assert.deepEqual(await invoke({...payload(users[0],nums[0]),sms:{otp:'123456'}}),denial);
  await db.exec('reset role');
  const actual=(await db.query('select captured_user,captured_code from banana_phone_review_private.fixture where phone=$1',[nums[0]])).rows[0];
  assert.equal(actual.captured_user,users[0]);assert.equal(actual.captured_code,'654321');
  console.log('PASS: first initial code captured for exact fixture, replay cannot replace it');
  await db.query('update auth.users set phone_confirmed_at=now() where id=$1',[users[0]]);
  await db.query("update banana_phone_review_private.fixture set captured_user=null,captured_at=null,captured_code=null where phone=$1",[nums[0]]);
  await db.exec('set role supabase_auth_admin');
  assert.deepEqual(await invoke(payload(users[0],nums[0])),denial);
  console.log('PASS: re-reserving a confirmed number cannot permit another SMS');
  await db.exec('reset role');
  assert.equal((await db.query("select prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='banana_phone_review_private' and p.proname='capture_initial_sms'")).rows[0].prosecdef,false);
  console.log('PASS: hook is security invoker, not a definer or exposed RPC');
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.close());
