const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {PGlite} = require('@electric-sql/pglite');
const db = new PGlite();
const local = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const q = (sql, params) => db.query(sql, params);
const one = async sql => (await q(sql)).rows[0];
const ids = ['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004'];
const old = '2026-12-15', current = '2026-12-26';
const meta = (v,age=true,capacity=true) => JSON.stringify({minimum_age_confirmed:age,legal_capacity_confirmed:capacity,terms_version_accepted:v,privacy_notice_version_acknowledged:v});
const sql = local('../release/production-policy-version-candidate.sql');
let passed=0;function pass(name){console.log(`PASS ${++passed}: ${name}`)}
async function reject(query, params, code){await assert.rejects(()=>q(query,params),e=>e.code===code,query)}
async function as(uid, role='authenticated') {await db.exec('RESET ROLE');await q("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec(`SET ROLE ${role}`)}
async function accept(v,age=true,cap=true){return q('select public.banana_accept_account_eligibility($1,$1,$2,$3) as accepted',[v,age,cap])}
async function main(){
 await db.exec(`create role anon; create role authenticated; create schema auth; create schema banana_private;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;
 create table banana_private.marketplace_rules_acceptance(user_id uuid,version text,primary key(user_id,version));`);
 await db.exec(local('../supabase/migrations/20261216000000_account_age_terms_backend_gate.sql'));
 // Simulate previously existing accounts, then install the original signup guard.
 for(const id of ids.slice(0,2))await q('insert into auth.users(id) values($1)',[id]);
 await db.exec(local('../supabase/migrations/20261217210000_require_signup_attestation.sql'));
 // A hypothetical prior acceptance is included to prove migration preserves history.
 await as(ids[0]);assert.equal((await accept(old)).rows[0].accepted,true);assert.equal((await one('select public.banana_account_eligibility_accepted() as ok')).ok,true);
 await db.exec('RESET ROLE');const before=await one('select count(*)::int as n from banana_private.account_legal_acceptance');
 const defs=await q(`select n.nspname,p.proname,md5(pg_get_functiondef(p.oid)) as md5 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proname in ('require_signup_attestation','banana_account_eligibility_accepted','banana_accept_account_eligibility') order by 1,2`);
 const acl=await q(`select p.proname,p.proacl::text,p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proname in ('require_signup_attestation','banana_account_eligibility_accepted','banana_accept_account_eligibility') order by 1`);
 console.log('Old fixture functions',defs.rows);
 await db.exec(sql);assert.deepEqual(await one('select count(*)::int as n from banana_private.account_legal_acceptance'),before);
 assert.deepEqual((await q(`select p.proname,p.proacl::text,p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proname in ('require_signup_attestation','banana_account_eligibility_accepted','banana_accept_account_eligibility') order by 1`)).rows,acl.rows);
 pass('exact migration succeeded; history and function privileges preserved');
 await as(ids[0]);assert.equal((await one('select public.banana_account_eligibility_accepted() as ok')).ok,false);assert.equal((await one('select public.banana_marketplace_rules_accepted() as ok')).ok,false);pass('old consent cannot confer current marketplace access');
 await reject('select public.banana_accept_account_eligibility($1,$1,true,true)',[old],'42501');pass('old-version client rejected');
 await reject('select public.banana_accept_account_eligibility($1,$2,true,true)',[current,old],'42501');pass('mixed versions rejected');
 await reject('select public.banana_accept_account_eligibility($1,$1,false,true)',[current],'42501');await reject('select public.banana_accept_account_eligibility($1,$1,true,false)',[current],'42501');pass('age and capacity cannot be bypassed');
 assert.equal((await accept(current)).rows[0].accepted,true);assert.equal((await one('select public.banana_account_eligibility_accepted() as ok')).ok,true);assert.equal((await one('select public.banana_accept_marketplace_rules(\'2026-12\') as ok')).ok,true);pass('current consent and rules accepted by authenticated account');
 await accept(current);await db.exec('RESET ROLE');assert.equal((await one('select count(*)::int as n from banana_private.account_legal_acceptance')).n,2);pass('repeat call idempotent; original history retained');
 await as(ids[1]);assert.equal((await one('select public.banana_account_eligibility_accepted() as ok')).ok,false);await reject('select * from banana_private.account_legal_acceptance',undefined,'42501');pass('another account cannot see or borrow consent');
 await as('', 'anon');await reject('select public.banana_accept_account_eligibility($1,$1,true,true)',[current],'42501');pass('anonymous acceptance denied');
 await db.exec('RESET ROLE');await reject('insert into auth.users values($1,$2::jsonb)',[ids[2],meta(old)],'42501');await reject('insert into auth.users values($1,$2::jsonb)',[ids[2],meta(current,false)],'42501');await q('insert into auth.users values($1,$2::jsonb)',[ids[2],meta(current)]);pass('signup trigger rejects old and false self-attestations; current valid signup succeeds');
 await as(ids[2]);assert.equal((await one('select public.banana_account_eligibility_accepted() as ok')).ok,false);pass('self-declared signup metadata alone still grants no marketplace eligibility');
 await db.exec('RESET ROLE');await reject('insert into banana_private.account_legal_acceptance(user_id,terms_version,privacy_version,age_confirmed,capacity_confirmed) values($1,$2,$3,true,true)',[ids[2],current,old],'23514');pass('table constraint prevents mixed pairs even for privileged inserts');
 await assert.rejects(()=>db.exec(sql),/Current policy function definitions differ/);await db.exec('ROLLBACK');assert.equal((await one('select count(*)::int as n from banana_private.account_legal_acceptance')).n,2);pass('repeat application fails closed; no rows changed');
 console.log(`${passed} checks passed against isolated fictional PostgreSQL fixture`);
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close());
