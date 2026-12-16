const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const moderator = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const user = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const q = async (sql, args) => (await db.query(sql, args)).rows;
  const signIn = id => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${id}'`);
  try {
    await db.exec(readFileSync(join(__dirname, 'fixtures/banana-test-schema.sql'), 'utf8'));
    const dir = join(__dirname, '../supabase/migrations');
    for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
      try { await db.exec(readFileSync(join(dir, file), 'utf8')); }
      catch (cause) { throw new Error('Migration failed: ' + file, { cause }); }
    }
    await q('insert into auth.users values ($1),($2)', [moderator, user]);
    await q('insert into banana_private.moderators values ($1)', [moderator]);
    await db.exec(`
      insert into banana_private.message_reports (message_id, reporter_id, sender_id, body, submitted_at)
      select gen_random_uuid(), '${user}', '${moderator}', 'Private message', '2026-12-01T00:00:00Z'
      from generate_series(1, 105);
      insert into banana_private.account_deletion_requests (user_id) values ('${user}');
    `);
    await signIn(user);
    await assert.rejects(q("select * from public.banana_admin_queue('messages')"), { code: '42501' });
    // Every moderator mutation must reject an ordinary identity before touching data.
    const deniedActions = [
      "select public.banana_review_report('missing','resolved')",
      "select public.banana_remove_reported_listing('missing')",
      "select public.banana_review_listing('11111111-1111-1111-1111-111111111111',1,true)",
      "select public.banana_close_message_report(1)",
      "select public.banana_complete_account_deletion('11111111-1111-1111-1111-111111111111')",
    ];
    for (const sql of deniedActions) await assert.rejects(q(sql), { code: '42501' });
    await signIn(moderator);
    await assert.rejects(q("select * from public.banana_admin_queue('invalid')"), { code: '22023' });
    await assert.rejects(q("select * from public.banana_admin_queue('messages',false,now(),null,50)"), { code: '22023' });
    await assert.rejects(q("select * from public.banana_admin_queue('messages',false,null,null,101)"), { code: '22023' });
    const seen = new Set();
    let at = null, id = null;
    for (;;) {
      const rows = await q("select * from public.banana_admin_queue('messages',false,$1,$2,50)", [at, id]);
      for (const row of rows) {
        assert.equal(typeof row.item.id, 'string');
        assert.equal(row.item.body, 'Private message');
        assert(!seen.has(row.cursor_id), 'duplicate cursor');
        seen.add(row.cursor_id);
      }
      if (rows.length < 50) break;
      ({ cursor_at: at, cursor_id: id } = rows.at(-1));
    }
    assert.equal(seen.size, 105);
    assert.equal((await q("select * from public.banana_admin_queue('accounts')"))[0].item.user_id, user);
    assert.deepEqual(await q("select * from public.banana_admin_queue('new')"), []);
    const listing = '11111111-1111-1111-1111-111111111111';
    const photo = user + '/' + listing + '/0.jpg';
    await db.exec('reset role');
    await q("insert into public.profiles (id,name,city) values ($1,'Seller','Bosaso')", [user]);
    await signIn(user);
    await q("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
    await q("select public.banana_accept_marketplace_rules('2026-12')");
    await q("insert into public.listings (id,seller_id,title,price,city,category,banana_published) values ($1,$2,'Used phone',20,'Bosaso','Electronics',false)", [listing, user]);
    await q("insert into storage.objects values ('photos',$1)", [photo]);
    await q('select public.banana_publish_native_listing($1,1)', [listing]);
    await signIn(moderator);
    const [pending] = await q("select * from public.banana_admin_queue('new')");
    assert.equal(pending.item.id, listing);
    assert.deepEqual(pending.item.paths, [photo]);
    assert.equal((await q('select public.banana_review_listing($1,$2,true) as ok', [listing, pending.item.revision]))[0].ok, true);
    await db.exec('reset role');
    const reporter = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
    await q('insert into auth.users values ($1)', [reporter]);
    await q("insert into public.reports (listing_id,reporter_id,reported_seller_id,listing_title,reason) values ($1,$2,$3,'Used phone','spam')", [listing, reporter, user]);
    await signIn(moderator);
    const [report] = await q("select * from public.banana_admin_queue('listings')");
    assert.equal(report.item.reason, 'spam');
    await q("select public.banana_review_report($1,'dismissed')", [report.item.id]);
    assert.deepEqual(await q("select * from public.banana_admin_queue('listings')"), []);
    assert.equal((await q("select * from public.banana_admin_queue('listings',true)"))[0].item.review_decision, 'dismissed');

    const first = [...seen][0];
    assert.equal((await q('select public.banana_close_message_report($1) as closed', [first]))[0].closed, true);
    assert.equal((await q('select public.banana_close_message_report($1) as closed', [first]))[0].closed, false);
    await db.exec('reset role');
    assert.deepEqual(await q('select body from banana_private.message_reports where id=$1', [first]), [{ body: 'Private message' }]);
    await signIn(moderator);
    assert(!(await q("select * from public.banana_admin_queue('messages')")).some(row => row.cursor_id === first));
    // Revocation must take effect even while the same identity remains signed in.
    await db.exec('reset role');
    await q('delete from banana_private.moderators where user_id=$1', [moderator]);
    await signIn(moderator);
    await assert.rejects(q("select * from public.banana_admin_queue('messages')"), { code: '42501' });
    await assert.rejects(q("select * from public.banana_admin_queue('listings')"), { code: '42501' });
    await assert.rejects(q('select public.banana_close_message_report($1)', [first]), { code: '42501' });
    for (const sql of deniedActions) await assert.rejects(q(sql), { code: '42501' });
    await db.exec('reset role; set role anon');
    await assert.rejects(q("select * from public.banana_admin_queue('messages')"), { code: '42501' });
    console.log('Moderator access, revocation, stable pagination, and reviewed message retention passed');
  } finally { await db.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

