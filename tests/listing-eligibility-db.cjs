const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const owner = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const stranger = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const draft = '11111111-1111-1111-1111-111111111111';
  const other = '22222222-2222-2222-2222-222222222222';
  const q = async (sql, args) => (await db.query(sql, args)).rows;
  const signIn = id => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${id}'`);
  const apply = file => db.exec(readFileSync(join(__dirname, '../supabase/migrations', file), 'utf8'));
  const publish = id => q('select public.banana_publish_native_listing($1,1) as id', [id]);
  const price = id => q('update public.listings set price=25 where id=$1 returning price', [id]);
  const accept = () => q("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
  const rules = () => q("select public.banana_accept_marketplace_rules('2026-12')");
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage; create schema banana_private;
      create function auth.uid() returns uuid language sql as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      grant usage on schema auth to anon, authenticated;
      create table auth.users (id uuid primary key);
      create table public.listings (id uuid primary key, seller_id uuid not null,
        title text default 'Actual title', description text default '', city text default 'Bosaso',
        category text default 'Other', price integer default 10, sold boolean default false,
        created_at timestamptz default now());
      create table public.messages (id uuid primary key);
      create table public.listing_photos (listing_id uuid, path text, position integer, primary key(listing_id,position));
      create table storage.objects (bucket_id text, name text, primary key(bucket_id,name));
      alter table public.listings enable row level security;
      create policy own_listing on public.listings to authenticated using (seller_id=auth.uid()) with check (seller_id=auth.uid());
      grant select, insert, update, delete on public.listings to authenticated;
    `);
    await apply('20261202063444_native_listings.sql');
    await apply('20261202064226_marketplace_rules.sql');
    await q('insert into auth.users values ($1),($2)', [owner, stranger]);
    // Drafts existed before the new age requirement. Fixtures do not represent live users.
    await q('insert into public.listings (id,seller_id,banana_published) values ($1,$2,false),($3,$4,false)', [draft,owner,other,stranger]);
    await q("insert into storage.objects values ('photos',$1)", [owner+'/'+draft+'/0.jpg']);
    await q("insert into banana_private.marketplace_rules_acceptance (user_id,version) values ($1,'2026-12')", [owner]);
    await apply('20261216000000_account_age_terms_backend_gate.sql');
    await apply('20261217063335_require_current_listing_eligibility.sql');

    await signIn(owner);
    await assert.rejects(publish(draft), { code: '42501' });
    await assert.rejects(price(draft), { code: '42501' });
    assert.equal((await q('select banana_published from public.listings where id=$1', [draft]))[0].banana_published, false);
    await db.exec('reset role');
    assert.equal((await q('select count(*)::int as count from public.listing_photos where listing_id=$1', [draft]))[0].count, 0);
    assert.equal((await q('select price from public.listings where id=$1', [draft]))[0].price, 10);
    await signIn(owner);
    await q('update public.listings set sold=true where id=$1', [draft]);
    assert.equal((await q('select sold from public.listings where id=$1', [draft]))[0].sold, true);
    await accept();
    assert.equal((await price(draft))[0].price, 25);
    assert.equal((await publish(draft))[0].id, draft);
    assert.equal((await publish(draft))[0].id, draft); // Eligible retry remains idempotent.
    await assert.rejects(publish(other), { code: 'P0002' });
    await db.exec('reset role');
    assert.equal((await q('select count(*)::int as count from public.listing_photos where listing_id=$1', [draft]))[0].count, 1);
    await signIn(stranger);
    await accept();
    await assert.rejects(publish(other), { code: '42501' }); // Age alone is not current rules acceptance.
    await rules();
    await assert.rejects(publish(other), { code: '22023' }); // Missing upload is still denied.
    await db.exec('reset role; set role anon');
    await assert.rejects(publish(draft), { code: '42501' });
    console.log('Legacy draft eligibility, price edits, owner-only publication, missing photos and idempotency checks passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
