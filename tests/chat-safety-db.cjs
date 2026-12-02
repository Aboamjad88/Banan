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
      create table public.listings (id uuid primary key, seller_id uuid not null, banana_published boolean default true);
      create table public.chats (id uuid primary key default gen_random_uuid(), listing_id uuid, seller_id uuid, buyer_id uuid);
      create table public.messages (chat_id uuid, sender_id uuid, body text);
      grant usage on schema auth to authenticated;
      grant select on public.listings to authenticated;
      grant select, insert on public.chats, public.messages to anon, authenticated;
      create policy all_chats on public.chats to authenticated using (true) with check (true);
      create policy all_messages on public.messages to authenticated using (true) with check (true);
    `);
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/202612020004_marketplace_chat_safety.sql'), 'utf8'));
    await q('insert into auth.users values ($1),($2),($3)', [seller, buyer, stranger]);
    await q('insert into public.listings (id,seller_id) values ($1,$2)', [listing, seller]);
    await signIn(buyer);
    const [{ id }] = await q('select public.banana_open_chat($1) as id', [listing]);
    assert.equal((await q('select public.banana_open_chat($1) as id', [listing]))[0].id, id);
    const message = 'insert into public.messages values ($1,$2,$3)';
    await q(message, [id, buyer, 'Hello']);
    await assert.rejects(q(message, [id, seller, 'Forged sender']), { code: '42501' });
    await assert.rejects(q('insert into public.chats (listing_id,buyer_id,seller_id) values ($1,$2,$3)', [listing, buyer, stranger]), { code: '42501' });
    await signIn(stranger);
    assert.deepEqual(await q('select * from public.messages'), []);
    await assert.rejects(q(message, [id, stranger, 'Unauthorized']), { code: '42501' });
    await signIn(seller);
    assert.equal((await q('select body from public.messages'))[0].body, 'Hello');
    await q('insert into public.banana_user_blocks (blocked_id) values ($1)', [buyer]);
    await signIn(buyer);
    assert.deepEqual(await q('select * from public.banana_user_blocks'), []);
    assert.deepEqual(await q('select * from public.messages'), []);
    await assert.rejects(q(message, [id, buyer, 'Blocked']), { code: '42501' });
    await assert.rejects(q('select public.banana_open_chat($1)', [listing]), { code: '42501' });
    await signIn(seller);
    await q('delete from public.banana_user_blocks where blocked_id=$1', [buyer]);
    assert.equal((await q('select body from public.messages'))[0].body, 'Hello');
    console.log('Chat membership, impersonation, blocking and unblock SQL integration passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
