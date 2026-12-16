const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const buyer = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const moderator = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const stranger = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
const listing = '11111111-1111-1111-1111-111111111111';
const photo = seller + '/' + listing + '/0.jpg';
const directory = join(__dirname, '../supabase/migrations');

async function run() {
  const db = new PGlite();
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  const signIn = (user) => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${user}'`);
  try {
    await db.exec(readFileSync(join(__dirname, 'fixtures/banana-test-schema.sql'), 'utf8'));
    await db.exec('set role banana_stage_runner');
    await assert.rejects(db.exec("create policy ownership_probe on storage.objects using (false)"), /must be owner/);
    await db.exec('reset role');
    const files = readdirSync(directory).filter(name => name.endsWith('.sql')).sort();
    for (const file of files) {
      try {
        await db.exec(readFileSync(join(directory, file), 'utf8'));
      } catch (cause) {
        throw new Error('Migration failed: ' + file, { cause });
      }
    }

    await query('insert into auth.users values ($1),($2),($3),($4)', [seller, buyer, moderator, stranger]);
    await query('insert into banana_private.moderators values ($1)', [moderator]);
    await query("insert into public.profiles (id,name,city) values ($1,'Test seller','Bosaso')", [seller]);

    await signIn(seller);
    assert.deepEqual(await query('select public.banana_account_eligibility_accepted() as accepted'), [{ accepted: false }]);
    assert.deepEqual(await query('select public.banana_marketplace_rules_accepted() as accepted'), [{ accepted: false }]);
    await assert.rejects(query("select public.banana_accept_marketplace_rules('2026-12')"), /account eligibility/);
    await assert.rejects(query("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',false,true)"), /age, capacity/);
    await assert.rejects(query("select public.banana_accept_account_eligibility('2026-12-14','2026-12-15',true,true)"), /age, capacity/);
    await assert.rejects(query(`
      insert into public.listings (id, seller_id, title, price, city, category)
      values ($1,$2,'Blocked before consent',20,'Bosaso','Electronics')
    `, [listing, seller]), /row-level security/);
    await assert.rejects(query("insert into banana_private.account_legal_acceptance (user_id,terms_version,privacy_version,age_confirmed,capacity_confirmed) values ($1,'2026-12-15','2026-12-15',true,true)", [seller]), /permission denied/);
    await query("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
    assert.deepEqual(await query('select public.banana_account_eligibility_accepted() as accepted'), [{ accepted: true }]);
    await query("select public.banana_accept_marketplace_rules('2026-12')");
    await query(`
      insert into public.listings (id, seller_id, title, price, city, category, banana_published)
      values ($1,$2,'Used phone',20,'Bosaso','Electronics',true)
    `, [listing, seller]);
    assert.deepEqual(await query('select banana_published from public.listings'),
      [{ banana_published: false }]);
    await assert.rejects(query("update public.listings set hidden = true"), /managed by moderation/);
    await assert.rejects(query("insert into storage.objects values ('photos','bad.jpg')"), /row-level security/);
    await query("insert into storage.objects values ('photos',$1)", [photo]);
    await query('select public.banana_publish_native_listing($1,1)', [listing]);
    await db.exec("set storage.operation = 'object.sign_many'");
    assert.deepEqual(await query('select name from storage.objects'), [{ name: photo }]);
    await signIn(buyer);
    assert.deepEqual(await query('select id from public.listings'), []);
    assert.deepEqual(await query('select name from storage.objects'), []);

    await signIn(moderator);
    assert.deepEqual(await query('select name from storage.objects'), [{ name: photo }]);
    const [pending] = await query('select id, paths, revision from public.banana_pending_listings()');
    assert.deepEqual(pending.paths, [photo]);
    await query('select public.banana_review_listing($1,$2,true)', [pending.id, pending.revision]);
    await db.exec("reset role; set role anon; set request.jwt.claim.sub = ''; set storage.operation = 'object.sign_many'");
    assert.deepEqual(await query('select name from storage.objects'), [{ name: photo }]);
    for (const operation of ['object.list', 'object.list_v2']) {
      await query("select set_config('storage.operation', $1, false)", [operation]);
      assert.deepEqual(await query('select name from storage.objects'), []);
    }
    await db.exec("reset role; update public.listings set hidden = true; set storage.operation = 'object.sign'");
    await signIn(buyer);
    assert.deepEqual(await query('select name from storage.objects'), []);
    await assert.rejects(query('select public.banana_open_chat($1)', [listing]), /Chat unavailable/);
    await db.exec('reset role; update public.listings set hidden = false');
    await signIn(buyer);
    assert.equal((await query('select title from public.listings'))[0].title, 'Used phone');
    await assert.rejects(query('select public.banana_open_chat($1)', [listing]), /Chat unavailable/);
    await assert.rejects(query(
      'insert into public.chats (listing_id,buyer_id,seller_id) values ($1,$2,$3)',
      [listing, buyer, seller]
    ), /row-level security/);
    await query("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
    await assert.rejects(query('select public.banana_open_chat($1)', [listing]), /Chat unavailable/);
    await query("select public.banana_accept_marketplace_rules('2026-12')");
    const [{ chat_id }] = await query('select public.banana_open_chat($1) as chat_id', [listing]);
    await query("insert into public.messages (chat_id,sender_id,body) values ($1,$2,'Is this available?')", [chat_id, buyer]);
    assert.equal((await query('select last_text from public.banana_inbox()'))[0].last_text, 'Is this available?');
    await signIn(seller);
    await query("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
    await query("select public.banana_accept_marketplace_rules('2026-12')");
    assert.deepEqual(await query("select has_function_privilege('authenticated', 'public.update_chat_preview()', 'EXECUTE') as allowed"),
      [{ allowed: false }]);
    assert.equal((await query('select last_text from public.banana_inbox()'))[0].last_text, 'Is this available?');
    await signIn(stranger);
    assert.deepEqual(await query('select id from public.chats'), []);
    assert.deepEqual(await query('select id from public.messages'), []);
    await signIn(buyer);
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
    assert.deepEqual(await query('select id, listing_id from public.banana_inbox()'), [{ id: chat_id, listing_id: null }]);
    assert.deepEqual(await query('select body from public.messages'), [{ body: 'Is this available?' }]);
    await assert.rejects(query(
      "insert into public.messages (chat_id,sender_id,body) values ($1,$2,'An archived reply')", [chat_id, buyer]
    ), /conversation is read-only/);
    await signIn(seller);
    assert.deepEqual(await query('select id, listing_id from public.banana_inbox()'), [{ id: chat_id, listing_id: null }]);
    await signIn(stranger);
    assert.deepEqual(await query('select id from public.messages'), []);

    await db.exec("reset role; set storage.operation = 'object.sign_many'; set role anon; set request.jwt.claim.sub = ''");
    assert.deepEqual(await query('select name from storage.objects'), []);
    await assert.rejects(query("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)"), /permission denied/);
    await db.exec('reset role');
    assert.deepEqual(await query("select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by tablename"),
      [{ tablename: 'chats' }, { tablename: 'messages' }]);
    assert.deepEqual(await query("select pubinsert, pubupdate, pubdelete from pg_publication where pubname = 'supabase_realtime'"),
      [{ pubinsert: true, pubupdate: true, pubdelete: false }]);

    await db.exec('reset role; set role service_role;');
    const [job] = await query('select * from public.banana_claim_photo_cleanup()');
    assert.deepEqual(job.paths, [photo]);
    await db.exec('reset role;');
    await query("delete from storage.objects where bucket_id='photos' and name=$1", [photo]);
    await db.exec('set role service_role;');
    await query('select public.banana_finish_photo_cleanup($1,$2,false)', [listing, job.attempt]);
    assert.deepEqual(await query('select * from public.banana_claim_photo_cleanup()'), []);
    await db.exec('reset role');
    await query('delete from auth.users where id = $1', [buyer]);
    assert.deepEqual(await query('select id from public.chats'), []);
    assert.deepEqual(await query('select id from public.messages'), []);
    console.log(`All ${files.length} migrations passed on the Banana-Test fixture, including the Storage owner gate, archived chat, publication and photo policies`);
  } finally {
    await db.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
