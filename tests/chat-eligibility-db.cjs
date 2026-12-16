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
        title text default 'Actual title', description text default '', city text default '', category text default '', banana_review_state text default 'approved', hidden boolean default false);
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
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/20261215194000_restrict_chat_permission_probes.sql'), 'utf8'));
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/20261202064226_marketplace_rules.sql'), 'utf8'));
    await q('insert into auth.users values ($1),($2),($3)', [seller, buyer, stranger]);
    await q('insert into public.listings (id,seller_id) values ($1,$2)', [listing, seller]);
    // Legacy rules acceptance alone must never satisfy the new age gate.
    await q("insert into banana_private.marketplace_rules_acceptance (user_id,version) values ($1,'2026-12'),($2,'2026-12')", [seller, buyer]);
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/20261216000000_account_age_terms_backend_gate.sql'), 'utf8'));
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/20261216010000_chat_eligibility_gate.sql'), 'utf8'));
    const allowed = async (a, b) => (await q('select public.banana_chat_allowed($1,$2) as ok', [a, b]))[0].ok;
    const accept = () => q("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
    const rules = () => q("select public.banana_accept_marketplace_rules('2026-12')");
    const eligible = async () => (await q('select public.banana_account_eligibility_accepted() as ok'))[0].ok;
    const accepted = async () => (await q('select public.banana_marketplace_rules_accepted() as ok'))[0].ok;
    await signIn(buyer);
    assert.equal(await eligible(), false);
    assert.equal(await accepted(), false);
    assert.equal(await allowed(buyer, seller), false);
    await assert.rejects(rules(), { code: '42501' });
    await assert.rejects(q('select public.banana_open_chat($1)', [listing]), { code: '42501' });
    for (const args of [
      ['2026-12-15','2026-12-15',false,true], ['2026-12-15','2026-12-15',true,false],
      ['2026-12-15','2026-12-15',null,true], ['old','2026-12-15',true,true], ['2026-12-15','old',true,true],
    ]) {
      await assert.rejects(q('select public.banana_accept_account_eligibility($1,$2,$3,$4)', args), { code: '42501' });
    }
    await assert.rejects(q('select * from banana_private.account_legal_acceptance'), { code: '42501' });
    await accept();
    assert.equal(await eligible(), true);
    assert.equal(await accepted(), true); // Existing current rules acceptance is retained.
    assert.equal(await allowed(buyer, seller), true);
    assert.equal(await allowed(buyer, stranger), false); // No public listing or conversation.
    assert.equal(await allowed(stranger, seller), false); // Caller is not a participant.
    assert.equal(await allowed(buyer, buyer), false);
    const [{ id }] = await q('select public.banana_open_chat($1) as id', [listing]);
    assert.equal((await q('select public.banana_open_chat($1) as id', [listing]))[0].id, id);
    const message = 'insert into public.messages (chat_id,sender_id,body) values ($1,$2,$3)';
    await q(message, [id, buyer, 'Hello']);
    await assert.rejects(q(message, [id, seller, 'Forged']), { code: '42501' });
    await assert.rejects(q(message, [id, buyer, ' ']), { code: '42501' });
    await assert.rejects(q('insert into public.chats (listing_id,buyer_id,seller_id) values ($1,$2,$3)', [listing, buyer, stranger]), { code: '42501' });
    await signIn(seller);
    assert.equal(await allowed(buyer, seller), false); // Seller has not confirmed age.
    assert.deepEqual(await q('select * from public.messages'), []);
    await accept();
    assert.equal(await allowed(buyer, seller), true);
    assert.equal(await allowed(stranger, seller), false); // Seller cannot probe arbitrary buyers.
    assert.equal((await q('select body from public.messages'))[0].body, 'Hello');
    await q('insert into public.banana_user_blocks (blocked_id) values ($1)', [buyer]);
    assert.equal(await allowed(buyer, seller), false);
    await signIn(buyer);
    assert.equal(await allowed(buyer, seller), false);
    assert.deepEqual(await q('select * from public.messages'), []);
    await assert.rejects(q('select public.banana_open_chat($1)', [listing]), { code: '42501' });
    await assert.rejects(q(message, [id, buyer, 'Blocked']), { code: '42501' });
    await signIn(seller);
    await q('delete from public.banana_user_blocks where blocked_id=$1', [buyer]);
    assert.equal(await allowed(buyer, seller), true);
    await signIn(stranger);
    await accept();
    assert.equal(await accepted(), false); // Age alone does not replace rules.
    await assert.rejects(q('select public.banana_accept_marketplace_rules($1)', ['old']), { code: '42501' });
    await rules();
    assert.equal(await accepted(), true);
    assert.equal(await allowed(stranger, buyer), false);
    assert.deepEqual(await q('select * from public.messages'), []);
    await assert.rejects(q(message, [id, stranger, 'Intrusion']), { code: '42501' });
    await db.exec('reset role');
    await q('update public.listings set hidden=true where id=$1', [listing]);
    await signIn(stranger);
    assert.equal(await allowed(stranger, seller), false);
    await assert.rejects(q('select public.banana_open_chat($1)', [listing]), { code: '42501' });
    await signIn(buyer);
    assert.equal(await allowed(buyer, seller), true); // Existing history remains available.
    await assert.rejects(q('select public.banana_open_chat($1)', [listing]), { code: '42501' });
    await db.exec('reset role; set role anon');
    await assert.rejects(q("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)"), { code: '42501' });
    console.log('Age, legacy acceptance, chat probes, blocking, direct writes and history regression checks passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
