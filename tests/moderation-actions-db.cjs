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
  const chat = '22222222-2222-2222-2222-222222222222';
  const message = '33333333-3333-3333-3333-333333333333';
  const path = seller + '/' + listing + '/0.jpg';
  const q = async (sql, params) => (await db.query(sql, params)).rows;
  const signIn = (id) => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${id}'`);
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create table auth.users (id uuid primary key);
      create table public.listings (id uuid primary key, seller_id uuid not null);
      create table public.reports (id integer, listing_id uuid, reporter_id uuid, reported_seller_id uuid,
        listing_title text, reason text, details text);
      create table public.profiles (id uuid primary key);
      create table public.private_profiles (id uuid primary key);
      create table public.favorites (user_id uuid);
      create table public.chats (id uuid primary key, buyer_id uuid, seller_id uuid);
      create table public.messages (id uuid primary key, chat_id uuid references public.chats, sender_id uuid, body text);
      create table storage.objects (bucket_id text not null, name text not null);
      alter table storage.objects enable row level security;
    `);
    for (const file of [
      '20261202063415_report_moderation.sql',
      '20261202063435_listing_photo_cleanup.sql',
      '20261202063452_account_deletion_requests.sql',
      '20261202063618_moderation_actions.sql',
    ]) await db.exec(readFileSync(join(__dirname, '../supabase/migrations', file), 'utf8'));

    await q('insert into auth.users values ($1),($2),($3)', [seller, buyer, moderator]);
    await q('insert into banana_private.moderators values ($1)', [moderator]);
    await q('insert into public.listings values ($1,$2)', [listing, seller]);
    await q("insert into storage.objects values ('photos',$1)", [path]);
    await q("insert into public.reports values (1,$1,$2,$3,'Listing','spam','details')", [listing, buyer, seller]);
    await q('insert into public.chats values ($1,$2,$3)', [chat, buyer, seller]);
    await q("insert into public.messages values ($1,$2,$3,'Reported content')", [message, chat, seller]);

    await signIn(seller);
    await assert.rejects(q('select public.banana_report_message($1)', [message]), { code: '42501' });
    const [requested] = await q('select public.banana_request_account_deletion() as at');
    assert.deepEqual(await q('select public.banana_request_account_deletion() as at'), [requested]);
    await assert.rejects(q('select * from public.banana_pending_account_deletions()'), { code: '42501' });
    await assert.rejects(q("select public.banana_remove_reported_listing('1')"), { code: '42501' });
    await signIn(buyer);
    await q('select public.banana_report_message($1)', [message]);
    await q('select public.banana_report_message($1)', [message]);
    await assert.rejects(q('select * from public.banana_pending_message_reports()'), { code: '42501' });

    await signIn(moderator);
    const [report] = await q('select * from public.banana_pending_message_reports()');
    assert.equal(report.body, 'Reported content');
    await q('select public.banana_close_message_report($1)', [report.id]);
    assert.deepEqual(await q('select * from public.banana_pending_message_reports()'), []);
    assert.equal((await q("select public.banana_remove_reported_listing('1') as outcome"))[0].outcome, 'removed');
    assert.equal((await q("select public.banana_remove_reported_listing('1') as outcome"))[0].outcome, 'already_reviewed');
    assert.equal((await q('select * from public.banana_pending_account_deletions()'))[0].user_id, seller);
    await assert.rejects(q('select public.banana_complete_account_deletion($1)', [seller]), { code: '55000' });

    await db.exec('reset role');
    const [job] = await q('select * from public.banana_claim_photo_cleanup()');
    assert.deepEqual(job.paths, [path]);
    await q('delete from public.messages where id=$1', [message]);
    await q('delete from public.chats where id=$1', [chat]);
    await q('delete from auth.users where id=$1', [seller]);
    await signIn(moderator);
    await assert.rejects(q('select public.banana_complete_account_deletion($1)', [seller]), { code: '55000' });
    await db.exec('reset role');
    await q('delete from storage.objects where name=$1', [path]);
    await q('select public.banana_finish_photo_cleanup($1,$2,false)', [listing, job.attempt]);
    await signIn(moderator);
    assert.equal((await q('select public.banana_complete_account_deletion($1) as done', [seller]))[0].done, true);
    assert.deepEqual(await q('select * from public.banana_pending_account_deletions()'), []);
    console.log('Listing takedown, message reporting, deletion requests and completion guards passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
