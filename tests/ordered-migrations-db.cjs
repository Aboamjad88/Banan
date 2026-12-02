const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const buyer = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const moderator = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const listing = '11111111-1111-1111-1111-111111111111';
const photo = seller + '/' + listing + '/0.jpg';
const directory = join(__dirname, '../supabase/migrations');

async function run() {
  const db = new PGlite();
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  const signIn = (user) => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${user}'`);
  try {
    // A pre-migration schema for the app's existing tables and API roles.
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create table public.profiles (
        id uuid primary key references auth.users on delete cascade,
        name text not null check (char_length(name) between 2 and 60), city text not null
      );
      create table public.private_profiles (id uuid primary key, phone text);
      create table public.listings (
        id uuid primary key, seller_id uuid references public.profiles(id) on delete cascade,
        title text not null check (char_length(title) between 3 and 80),
        description text not null default '' check (char_length(description) <= 400),
        title_so text, desc_so text, city text, category text, price numeric,
        sold boolean default false, created_at timestamptz default now()
      );
      create table public.listing_photos (
        listing_id uuid references public.listings on delete cascade, path text, position integer
      );
      create table public.favorites (user_id uuid, listing_id uuid references public.listings on delete cascade);
      create table public.chats (
        id uuid primary key default gen_random_uuid(),
        listing_id uuid not null references public.listings on delete cascade,
        buyer_id uuid, seller_id uuid, last_text text
      );
      create table public.messages (
        id uuid primary key default gen_random_uuid(), chat_id uuid not null references public.chats on delete cascade,
        sender_id uuid, body text not null check (char_length(btrim(body)) between 1 and 1000), created_at timestamptz default now()
      );
      create table public.reports (
        id uuid primary key default gen_random_uuid(), listing_id uuid,
        reporter_id uuid, reported_seller_id uuid, listing_title text, reason text, details text
      );
      create table storage.objects (bucket_id text, name text);
      grant usage on schema auth, storage to authenticated;
      grant select on all tables in schema public to anon, authenticated;
      grant insert, update, delete on all tables in schema public to authenticated;
      grant select, insert, update, delete on storage.objects to authenticated;
      alter table storage.objects enable row level security;
      -- Synthetic Storage access for exercising the migration flow locally.
      create policy existing_storage on storage.objects to authenticated using (true) with check (true);
      alter table public.listings enable row level security;
      create policy existing_listings on public.listings to public using (true) with check (true);
      create policy existing_photos on public.listing_photos to public using (true) with check (true);
      create policy existing_chats on public.chats to authenticated using (true) with check (true);
      create policy existing_messages on public.messages to authenticated using (true) with check (true);
      create policy existing_reports on public.reports to authenticated using (true) with check (true);
    `);
    const files = readdirSync(directory).filter(name => name.endsWith('.sql')).sort();
    for (const file of files) {
      try {
        await db.exec(readFileSync(join(directory, file), 'utf8'));
      } catch (cause) {
        throw new Error('Migration failed: ' + file, { cause });
      }
    }

    await query('insert into auth.users values ($1),($2),($3)', [seller, buyer, moderator]);
    await query('insert into banana_private.moderators values ($1)', [moderator]);
    await query("insert into public.profiles (id,name,city) values ($1,'Test seller','Bosaso')", [seller]);

    await signIn(seller);
    await query("select public.banana_accept_marketplace_rules('2026-12')");
    await query(`
      insert into public.listings (id, seller_id, title, price, city, category, banana_published)
      values ($1,$2,'Used phone',20,'Bosaso','Electronics',false)
    `, [listing, seller]);
    await query("insert into storage.objects values ('photos',$1)", [photo]);
    await query('select public.banana_publish_native_listing($1,1)', [listing]);
    await signIn(buyer);
    assert.deepEqual(await query('select id from public.listings'), []);

    await signIn(moderator);
    const [pending] = await query('select id, paths, revision from public.banana_pending_listings()');
    assert.deepEqual(pending.paths, [photo]);
    await query('select public.banana_review_listing($1,$2,true)', [pending.id, pending.revision]);
    await signIn(buyer);
    assert.equal((await query('select title from public.listings'))[0].title, 'Used phone');
    const [{ chat_id }] = await query('select public.banana_open_chat($1) as chat_id', [listing]);
    await query("select public.banana_accept_marketplace_rules('2026-12')");
    await query("insert into public.messages (chat_id,sender_id,body) values ($1,$2,'Is this available?')", [chat_id, buyer]);
    assert.equal((await query('select last_text from public.banana_inbox()'))[0].last_text, 'Is this available?');
    await query(`
      insert into public.reports (listing_id,reporter_id,reported_seller_id,listing_title,reason)
      values ($1,$2,$3,'Old title','other')
    `, [listing, buyer, seller]);

    await signIn(moderator);
    const [report] = await query('select id,listing_title from public.banana_moderation_reports()');
    assert.equal(report.listing_title, 'Used phone');
    assert.equal((await query('select public.banana_remove_reported_listing($1) as result', [report.id]))[0].result, 'removed');

    await signIn(buyer);
    assert.deepEqual(await query('select * from public.listings'), []);
    // Banana-Test cascades listing deletion to conversations and messages.
    assert.deepEqual(await query('select * from public.banana_inbox()'), []);
    await db.exec('reset role');
    assert.deepEqual(await query('select id from public.messages'), []);

    await db.exec('reset role; set role service_role;');
    const [job] = await query('select * from public.banana_claim_photo_cleanup()');
    assert.deepEqual(job.paths, [photo]);
    await db.exec('reset role;');
    await query("delete from storage.objects where bucket_id='photos' and name=$1", [photo]);
    await db.exec('set role service_role;');
    await query('select public.banana_finish_photo_cleanup($1,$2,false)', [listing, job.attempt]);
    assert.deepEqual(await query('select * from public.banana_claim_photo_cleanup()'), []);
    console.log(`All ${files.length} migrations applied in order; listing, messaging, moderation and cleanup passed together`);
  } finally {
    await db.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
