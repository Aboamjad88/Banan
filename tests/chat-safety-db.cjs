const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const buyer = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const stranger = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const listing = '11111111-1111-1111-1111-111111111111';
  const q = async (sql, values) => (await db.query(sql, values)).rows;
  const signIn = (id) => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${id}'`);
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create table auth.users (id uuid primary key);
      create table public.listings (id uuid primary key, seller_id uuid not null, banana_published boolean default true,
        title text default 'Actual title', banana_review_state text default 'approved', hidden boolean default false);
      create table public.chats (id uuid primary key default gen_random_uuid(), listing_id uuid, seller_id uuid, buyer_id uuid, last_text text);
      create table public.messages (chat_id uuid, sender_id uuid, body text, id uuid default gen_random_uuid(),
        created_at timestamptz default clock_timestamp());
      create table public.profiles (id uuid primary key, name text);
      create table public.private_profiles (id uuid primary key, phone text);
      create table public.favorites (user_id uuid, listing_id uuid);
      create table public.listing_photos (listing_id uuid, path text);
      create table public.reports (listing_id uuid, reporter_id uuid, reported_seller_id uuid, listing_title text, reason text, details text);
      create schema banana_private;
      alter table public.listings enable row level security;
      create policy existing_listings on public.listings to authenticated using (true) with check (true);
      create policy existing_favorites on public.favorites to authenticated using (true) with check (true);
      create policy existing_private_profiles on public.private_profiles to authenticated using (true) with check (true);
      create policy existing_profiles on public.profiles to authenticated using (true) with check (true);
      grant usage on schema auth to authenticated;
      grant select, insert, update, delete on public.listings, public.profiles, public.private_profiles, public.favorites,
        public.chats, public.messages, public.reports to anon, authenticated;
      create policy all_chats on public.chats to authenticated using (true) with check (true);
      create policy all_messages on public.messages to authenticated using (true) with check (true);
    `);
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/20261202063448_marketplace_chat_safety.sql'), 'utf8'));
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/20261202064231_marketplace_data_boundaries.sql'), 'utf8'));
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/20261215183050_restrict_chat_permission_probes.sql'), 'utf8'));
    await q('insert into auth.users values ($1),($2),($3)', [seller, buyer, stranger]);
    await q("insert into public.private_profiles values ($1,'private-number')", [seller]);
    await q('insert into public.favorites values ($1,$2)', [seller, listing]);
    await q('insert into public.listings (id,seller_id) values ($1,$2)', [listing, seller]);
    await signIn(buyer);
    assert.equal((await q('select public.banana_chat_allowed($1,$2) as ok', [buyer, stranger]))[0].ok, false);
    const [{ id }] = await q('select public.banana_open_chat($1) as id', [listing]);
    assert.equal((await q('select public.banana_open_chat($1) as id', [listing]))[0].id, id);
    assert.deepEqual(await q('select * from public.private_profiles'), []);
    assert.deepEqual(await q('select * from public.favorites'), []);
    await assert.rejects(q('insert into public.favorites values ($1,$2)', [seller, listing]), { code: '42501' });
    await assert.rejects(q("insert into public.profiles values ($1,'Someone else')", [seller]), { code: '42501' });
    assert.deepEqual(await q("update public.listings set title='Other title' where id=$1 returning id", [listing]), []);
    const message = 'insert into public.messages (chat_id,sender_id,body) values ($1,$2,$3)';
    await q(message, [id, buyer, 'Hello']);
    await assert.rejects(q(message, [id, buyer, '  ']), { code: '42501' });
    await assert.rejects(q(message, [id, buyer, 'x'.repeat(2001)]), { code: '42501' });
    await assert.rejects(q('update public.messages set body=$1 where chat_id=$2', ['Edited', id]), { code: '42501' });
    await assert.rejects(q('update public.chats set seller_id=$2 where id=$1', [id, stranger]), { code: '42501' });
    await q("update public.chats set last_text='old summary' where id=$1", [id]);
    assert.equal((await q('select last_text from public.banana_inbox()'))[0].last_text, 'Hello');
    await q("insert into public.reports values ($1,$2,$3,'Supplied title','scam','details')", [listing, buyer, seller]);
    assert.equal((await q('select listing_title from public.reports'))[0].listing_title, 'Actual title');
    await assert.rejects(q(message, [id, seller, 'Forged sender']), { code: '42501' });
    await assert.rejects(q('insert into public.chats (listing_id,buyer_id,seller_id) values ($1,$2,$3)', [listing, buyer, stranger]), { code: '42501' });
    await signIn(stranger);
    assert.deepEqual(await q('select * from public.banana_inbox()'), []);
    assert.deepEqual(await q('select * from public.messages'), []);
    await assert.rejects(q(message, [id, stranger, 'Unauthorized']), { code: '42501' });
    await signIn(seller);
    assert.equal((await q('select public.banana_chat_allowed($1,$2) as ok', [stranger, seller]))[0].ok, false);
    assert.equal((await q('select public.banana_chat_allowed($1,$2) as ok', [buyer, seller]))[0].ok, true);
    assert.equal((await q('select body from public.messages'))[0].body, 'Hello');
    await q('insert into public.banana_user_blocks (blocked_id) values ($1)', [buyer]);
    await signIn(buyer);
    assert.deepEqual(await q('select * from public.banana_user_blocks'), []);
    assert.deepEqual(await q('select * from public.banana_inbox()'), []);
    assert.deepEqual(await q('select * from public.messages'), []);
    await assert.rejects(q(message, [id, buyer, 'Blocked']), { code: '42501' });
    await assert.rejects(q('select public.banana_open_chat($1)', [listing]), { code: '42501' });
    await signIn(seller);
    await q('delete from public.banana_user_blocks where blocked_id=$1', [buyer]);
    assert.equal((await q('select body from public.messages'))[0].body, 'Hello');
    // A hidden listing cannot be used to open a new conversation.
    await db.exec('reset role');
    await q('update public.listings set hidden=true where id=$1', [listing]);
    await signIn(buyer);
    await assert.rejects(q('select public.banana_open_chat($1)', [listing]), { code: '42501' });
    await assert.rejects(q('insert into public.chats (listing_id,buyer_id,seller_id) values ($1,$2,$3)', [listing, buyer, seller]), { code: '42501' });
    assert.equal((await q('select public.banana_chat_allowed($1,$2) as ok', [buyer, stranger]))[0].ok, false);
    console.log('Chat membership, impersonation, blocking and unblock SQL integration passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
