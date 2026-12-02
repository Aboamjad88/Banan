const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const buyer = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const moderator = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const listing = '11111111-1111-1111-1111-111111111111';
  const path = seller + '/' + listing + '/0.jpg';
  const q = async (sql, args) => (await db.query(sql, args)).rows;
  const signIn = (id) => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${id}'`);
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create table auth.users (id uuid primary key);
      create table public.listings (id uuid primary key, seller_id uuid not null,
        title text, description text, title_so text, desc_so text, price numeric, city text, category text, created_at timestamptz default now());
      create table public.listing_photos (listing_id uuid references public.listings on delete cascade, path text, position integer);
      create table public.reports (id int, listing_id uuid, reported_seller_id uuid, reporter_id uuid,
        listing_title text, reason text, details text);
      create table public.chats (id uuid primary key default gen_random_uuid(), listing_id uuid, buyer_id uuid, seller_id uuid);
      create table public.messages (id uuid primary key, chat_id uuid, sender_id uuid, body text);
      create table storage.objects (bucket_id text not null, name text not null);
      alter table storage.objects enable row level security;
      alter table public.listings enable row level security;
      grant usage on schema storage, auth to authenticated;
      grant select, insert, update on public.listings, public.listing_photos, storage.objects to authenticated;
      grant delete on storage.objects to authenticated;
      grant select, insert on public.chats, public.messages to authenticated;
      create policy listing_data on public.listings to authenticated using (true) with check (true);
      create policy listing_photos on public.listing_photos to authenticated using (true) with check (true);
      create policy existing_chat_policy on public.chats to authenticated using (true) with check (true);
      create policy existing_message_policy on public.messages to authenticated using (true) with check (true);
      create policy storage_object on storage.objects to authenticated using (true) with check (true);
    `);
    for (const file of [
      '20261202063415_report_moderation.sql',
      '20261202063435_listing_photo_cleanup.sql',
      '20261202063444_native_listings.sql',
      '20261202063448_marketplace_chat_safety.sql',
      '20261202064004_listing_review.sql',
      '20261202064226_marketplace_rules.sql',
      '20261202064236_listing_photo_review_integrity.sql',
      '20261202064241_validate_listing_content.sql',
    ]) await db.exec(readFileSync(join(__dirname, '../supabase/migrations', file), 'utf8'));

    await q('insert into auth.users values ($1),($2),($3)', [seller, buyer, moderator]);
    await q('insert into banana_private.moderators values ($1)', [moderator]);
    await signIn(seller);
    const createListing = "insert into public.listings (id,seller_id,title,price,city,category,banana_published,banana_review_state) values ($1,$2,'A phone',20,'Bosaso','Electronics',false,'approved')";
    await assert.rejects(q(createListing, [listing, seller]), { code: '42501' });
    await assert.rejects(q("select public.banana_accept_marketplace_rules('old-version')"), { code: '42501' });
    await q("select public.banana_accept_marketplace_rules('2026-12')");
    await q(createListing, [listing, seller]);
    await assert.rejects(q("update public.listings set price='NaN' where id=$1", [listing]), { code: '22023' });
    await assert.rejects(q("update public.listings set city='  ' where id=$1", [listing]), { code: '22023' });
    await assert.rejects(q("update public.listings set title_so='Unreviewed translation' where id=$1", [listing]), { code: '22023' });
    await q("update public.listings set banana_published=true, banana_review_state='approved' where id=$1", [listing]);
    assert.deepEqual(await q('select banana_published, banana_review_state from public.listings'),
      [{ banana_published: false, banana_review_state: 'pending' }]);
    await q("insert into storage.objects values ('photos',$1)", [path]);
    await assert.rejects(q("insert into storage.objects values ('photos',$1)", [path.replace('0.jpg','4.jpg')]), { code: '42501' });
    const otherPhoto = path.replace('0.jpg', '1.jpg');
    await q("insert into storage.objects values ('photos',$1)", [otherPhoto]);
    await q('select public.banana_publish_native_listing($1,2)', [listing]);
    assert.deepEqual(await q("delete from storage.objects where name=$1 returning name", [path]), []);
    await assert.rejects(q("insert into storage.objects values ('photos',$1)", [path.replace('0.jpg','2.jpg')]), { code: '42501' });
    await assert.rejects(q('insert into public.listing_photos values ($1,$2,1)', [listing, path]), { code: '42501' });

    await signIn(buyer);
    assert.deepEqual(await q('select * from public.listings'), []);
    assert.deepEqual(await q('select * from public.listing_photos'), []);
    await assert.rejects(q('select public.banana_open_chat($1)', [listing]), { code: '42501' });
    await assert.rejects(q('select * from public.banana_pending_listings()'), { code: '42501' });

    await signIn(moderator);
    assert.deepEqual((await q('select paths,revision from public.banana_pending_listings()')), [{ paths: [path, otherPhoto], revision: 1 }]);
    await db.exec('reset role');
    await q('delete from storage.objects where name=$1', [otherPhoto]);
    await signIn(moderator);
    await assert.rejects(q('select public.banana_review_listing($1,1,true)', [listing]), { code: '22023' });
    await db.exec('reset role');
    await q("insert into storage.objects values ('photos',$1)", [otherPhoto]);
    await signIn(moderator);
    assert.equal((await q('select public.banana_review_listing($1,1,true) as approved', [listing]))[0].approved, true);
    await signIn(buyer);
    assert.equal((await q('select * from public.listing_photos')).length, 2);
    const [{ new_chat }] = await q('select public.banana_open_chat($1) as new_chat', [listing]);
    const send = "insert into public.messages values (gen_random_uuid(),$1,$2,'hello')";
    await assert.rejects(q(send, [new_chat, buyer]), { code: '42501' });
    await q("select public.banana_accept_marketplace_rules('2026-12')");
    await q(send, [new_chat, buyer]);

    await signIn(seller);
    await q("update public.listings set title='Updated phone' where id=$1", [listing]);
    await signIn(buyer);
    assert.deepEqual(await q('select id from public.listings'), []);
    await signIn(moderator);
    assert.equal((await q('select public.banana_review_listing($1,1,true) as approved', [listing]))[0].approved, false);
    assert.equal((await q('select public.banana_review_listing($1,2,false) as done', [listing]))[0].done, true);
    assert.deepEqual(await q('select * from public.banana_pending_listings()'), []);
    console.log('Rules consent, pre-publication review, safe photo uploads and stale decisions passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
