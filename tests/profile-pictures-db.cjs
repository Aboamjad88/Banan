const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');
(async()=>{
const db=new PGlite();
try{
await db.exec(`
create role anon; create role authenticated;
create schema auth; create schema banana_private;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
create table public.profiles(id uuid primary key,name text);
create table public.listings(id uuid primary key,seller_id uuid,banana_published boolean,banana_review_state text);
create table public.chats(id uuid primary key,buyer_id uuid,seller_id uuid);
create table public.banana_user_blocks(blocker_id uuid,blocked_id uuid);
create table banana_private.moderators(user_id uuid primary key);
`);
await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261224013321_profile_pictures.sql'),'utf8'));
const seller='00000000-0000-4000-8000-000000000001',buyer='00000000-0000-4000-8000-000000000002',mod='00000000-0000-4000-8000-000000000003',other='00000000-0000-4000-8000-000000000004';
for(const id of [seller,buyer,mod,other]){await db.query('insert into auth.users values ($1)',[id]);await db.query('insert into public.profiles values ($1,$2)',[id,'Synthetic']);}
await db.query('insert into banana_private.moderators values($1)',[mod]);
await db.query('insert into public.listings values(gen_random_uuid(),$1,true,\'approved\')',[seller]);
const jpeg=Buffer.from('ffd8ffaced0011223344ffd9','hex').toString('base64');
async function role(id,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);await db.exec('set role '+role);}
async function photos(id){return (await db.query('select * from public.banana_profile_pictures(array[$1::uuid])',[id])).rows;}
await role(seller);
await assert.rejects(db.query('select public.banana_set_profile_picture($1)',['not a jpeg']));
assert.equal((await db.query('select public.banana_set_profile_picture($1) as ok',[jpeg])).rows[0].ok,true);
assert.equal((await photos(seller))[0].approved,false);
await assert.rejects(db.query('select * from banana_private.profile_pictures'));
await role(buyer);assert.equal((await photos(seller)).length,0);
await assert.rejects(db.query('select * from public.banana_moderator_profile_pictures(false,null)'));
await role(null,'anon');await assert.rejects(photos(seller));
await role(mod);let revision=(await db.query('select * from public.banana_moderator_profile_pictures(false,null)')).rows[0].revision;
await role(seller);await db.query('select public.banana_set_profile_picture($1)',[jpeg]);
await role(mod);assert.equal((await db.query('select public.banana_review_profile_picture($1,$2,true) as ok',[seller,revision])).rows[0].ok,false);
revision=(await db.query('select * from public.banana_moderator_profile_pictures(false,null)')).rows[0].revision;
await role(buyer);await assert.rejects(db.query('select public.banana_review_profile_picture($1,$2,true)',[seller,revision]));
await role(mod);assert.equal((await db.query('select public.banana_review_profile_picture($1,$2,true) as ok',[seller,revision])).rows[0].ok,true);
await role(buyer);assert.equal((await photos(seller))[0].jpeg,jpeg);
await db.exec('reset role');await db.query('insert into public.banana_user_blocks values($1,$2)',[seller,buyer]);
await role(buyer);assert.equal((await photos(seller)).length,0);
await role(mod);assert.equal((await db.query('select public.banana_review_profile_picture($1,$2,false) as ok',[seller,revision])).rows[0].ok,true);
await role(seller);assert.equal((await photos(seller)).length,0);
await db.query('select public.banana_set_profile_picture($1)',[jpeg]);await db.query('select public.banana_set_profile_picture(null)');assert.equal((await photos(seller)).length,0);
await db.query('select public.banana_set_profile_picture($1)',[jpeg]);await db.exec('reset role');await db.query('delete from auth.users where id=$1',[seller]);assert.equal((await db.query('select count(*)::integer as n from banana_private.profile_pictures')).rows[0].n,0);
console.log('Profile picture permission, revision, validation, block and deletion tests passed.');
}finally{await db.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
