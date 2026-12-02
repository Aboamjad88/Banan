const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const reporter = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const seller = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const moderator = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const listing = '11111111-1111-1111-1111-111111111111';
  const signIn = (user) => db.exec(`set role authenticated; set request.jwt.claim.sub = '${user}'`);
  const q = async (sql, params) => (await db.query(sql, params)).rows;

  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create table public.listings (id uuid primary key, seller_id uuid not null);
      create table public.reports (
        id serial primary key, reporter_id uuid, listing_id uuid, reported_seller_id uuid,
        listing_title text, reason text, details text
      );
      grant usage on schema auth to authenticated;
      grant select on public.listings to authenticated;
      grant select, insert, update, delete on public.reports to authenticated;
      grant usage on sequence public.reports_id_seq to authenticated;
      create policy fixture_report_insert on public.reports for insert to authenticated with check (true);
    `);
    await db.exec(readFileSync(join(__dirname, '../supabase/migrations/20261202063415_report_moderation.sql'), 'utf8'));
    await q('insert into auth.users values ($1)', [moderator]);
    await q('insert into banana_private.moderators values ($1)', [moderator]);
    await q('insert into public.listings values ($1, $2)', [listing, seller]);

    await db.exec('set role anon');
    await assert.rejects(q('select * from public.banana_moderation_reports()'), { code: '42501' });
    await db.exec('reset role');
    await signIn(reporter);
    const insert = 'insert into public.reports (reporter_id,listing_id,reported_seller_id,listing_title,reason,details) values ($1,$2,$3,$4,$5,$6)';
    await q(insert, [reporter, listing, seller, 'A listing', 'scam', 'Private note']);
    await assert.rejects(q(insert, [moderator, listing, seller, 'A listing', 'scam', 'Forged reporter']), { code: '42501' });
    await assert.rejects(q(insert, [reporter, listing, moderator, 'A listing', 'scam', 'Forged seller']), { code: '42501' });
    await assert.rejects(q('select * from public.reports'), { code: '42501' });
    await assert.rejects(q('select * from public.banana_moderation_reports()'), { code: '42501' });
    await assert.rejects(q("select public.banana_review_report('1','resolved')"), { code: '42501' });

    await db.exec('reset role');
    await signIn(moderator);
    const [report] = await q('select * from public.banana_moderation_reports()');
    assert.equal(report.details, 'Private note');
    await assert.rejects(q("select public.banana_review_report('1','invalid')"), { code: '22023' });
    await assert.rejects(q("select public.banana_review_report('404','resolved')"), { code: 'P0002' });
    assert.equal((await q("select public.banana_review_report('1','resolved') as decision"))[0].decision, 'resolved');
    assert.equal((await q("select public.banana_review_report('1','dismissed') as decision"))[0].decision, 'resolved');
    assert.equal((await q('select * from public.banana_moderation_reports()')).length, 0);
    assert.equal((await q('select * from public.banana_moderation_reports(true)'))[0].review_decision, 'resolved');
    console.log('Admin moderation SQL integration passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
