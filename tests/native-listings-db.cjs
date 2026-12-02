const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const other = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const listing = '11111111-1111-1111-1111-111111111111';
  const oldDraft = '22222222-2222-2222-2222-222222222222';
  const queries = async (sql, values) => (await db.query(sql, values)).rows;
  const signIn = (id) => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${id}'`);
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create table public.listings (id uuid primary key, seller_id uuid not null, created_at timestamptz default now());
      create table public.listing_photos (listing_id uuid references public.listings on delete cascade, path text, position integer);
      create table storage.objects (bucket_id text not null, name text not null);
      alter table public.listings enable row level security;
      alter table storage.objects enable row level security;
      grant usage on schema auth to anon, authenticated;
      grant select on public.listings to anon, authenticated;
      create policy listing_reads on public.listings for select to anon, authenticated using (true);
    `);
    for (const file of ['20261202063435_listing_photo_cleanup.sql', '20261202063444_native_listings.sql']) {
      await db.exec(readFileSync(join(__dirname, '../supabase/migrations', file), 'utf8'));
    }
    await queries('insert into public.listings (id,seller_id,banana_published) values ($1,$2,false)', [listing, seller]);
    await queries("insert into public.listings values ($1,$2,now() - interval '2 days',false)", [oldDraft, seller]);
    await queries("insert into storage.objects values ('photos',$1)", [seller + '/' + listing + '/0.jpg']);
    await signIn(other);
    assert.deepEqual(await queries('select id from public.listings'), []);
    await assert.rejects(queries('select public.banana_publish_native_listing($1,1)', [listing]), { code: 'P0002' });
    await assert.rejects(queries('select public.banana_reap_listing_drafts()'), { code: '42501' });
    await signIn(seller);
    await assert.rejects(queries('select public.banana_publish_native_listing($1,2)', [listing]), { code: '22023' });
    await queries('select public.banana_publish_native_listing($1,1)', [listing]);
    await queries('select public.banana_publish_native_listing($1,1)', [listing]);
    await signIn(other);
    assert.deepEqual(await queries('select id from public.listings'), [{ id: listing }]);
    await db.exec('reset role');
    assert.equal((await queries('select id from public.listings')).length, 2);
    assert.equal((await queries('select path from public.listing_photos')).length, 1);
    await db.exec('set role service_role; select public.banana_reap_listing_drafts();');
    assert.deepEqual((await queries('select * from public.banana_claim_photo_cleanup()')).map(job => job.listing_id), [oldDraft]);
    console.log('Native listing publication and draft cleanup SQL integration passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
