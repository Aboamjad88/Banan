// Rehearses an older installation entirely in an in-memory PostgreSQL fixture.
// No environment credentials, remote database connections, or real customer rows.
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const buyer = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const moderator = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const listing = '11111111-1111-1111-1111-111111111111';
const noPhoto = '44444444-4444-4444-4444-444444444444';
const reviewed = '55555555-5555-5555-5555-555555555555';
const ownerless = '66666666-6666-6666-6666-666666666666';
const chat = '22222222-2222-2222-2222-222222222222';
const message = '33333333-3333-3333-3333-333333333333';
const photo = seller + '/' + listing + '/0.jpg';
const reviewedPhoto = buyer + '/' + reviewed + '/0.jpg';
const migrations = join(__dirname, '../supabase/migrations');

async function run() {
  const db = new PGlite();
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  const snapshot = async () => ({
    users: await query('select id from auth.users order by id'),
    profiles: await query('select id,name,city from public.profiles order by id'),
    listings: await query('select id,seller_id,title,price,category from public.listings order by id'),
    photos: await query('select listing_id,path,position from public.listing_photos order by listing_id,position'),
    objects: await query('select bucket_id,name from storage.objects order by bucket_id,name'),
    chats: await query('select id,listing_id,buyer_id,seller_id from public.chats order by id'),
    messages: await query('select id,chat_id,sender_id,body from public.messages order by id'),
  });
  // A legacy installation can differ from the clean migration fixture.
  const checkPrerequisites = async () => ({
    visibility: (await query("select exists(select 1 from information_schema.columns where table_schema='public' and table_name='listings' and column_name='hidden' and data_type='boolean' and is_nullable='NO') as ok"))[0].ok,
    publication: (await query("select not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and (schemaname,tablename) not in (('public','chats'),('public','messages'))) as ok"))[0].ok,
    privateBucket: (await query("select not public as ok from storage.buckets where id='photos'"))[0].ok,
  });
  try {
    await db.exec(readFileSync(join(__dirname, 'fixtures/banana-test-schema.sql'), 'utf8'));
    await db.exec(`
      alter table public.listings drop column hidden;
      alter publication supabase_realtime add table public.listings;
      update storage.buckets set public = true where id = 'photos';
      create policy fixture_legacy_read on storage.objects for select to authenticated using (bucket_id = 'photos');
    `);
    assert.deepEqual(await checkPrerequisites(), { visibility: false, publication: false, privateBucket: false });

    await query('insert into auth.users (id) values ($1),($2),($3)', [seller,buyer,moderator]);
    await query("insert into public.profiles(id,name,city) values ($1,'Fixture seller','Bosaso'),($2,'Fixture buyer','Bosaso')", [seller,buyer]);
    await query("insert into public.listings(id,seller_id,seller_name,title,price,city,category) values ($1,$2,'Fixture seller','Fixture item',25,'Bosaso','Electronics')", [listing,seller]);
    await query("insert into public.listings(id,seller_id,seller_name,title,price,city,category) values ($1,$2,'Fixture seller','Legacy without photo',25,'Bosaso','Electronics')", [noPhoto,seller]);
    await query("insert into public.listings(id,seller_id,seller_name,title,price,city,category) values ($1,null,'Unverified legacy','Ownerless legacy',25,'Bosaso','Electronics')", [ownerless]);
    await query("insert into storage.objects(bucket_id,name) values ('photos',$1)", [photo]);
    await query('insert into public.listing_photos(listing_id,path,position) values ($1,$2,0)', [listing,photo]);
    await query('insert into public.chats(id,listing_id,buyer_id,seller_id) values ($1,$2,$3,$4)', [chat,listing,buyer,seller]);
    await query("insert into public.messages(id,chat_id,sender_id,body) values ($1,$2,$3,'Fixture message')", [message,chat,buyer]);
    const original = await snapshot();

    // In-memory normalization ONLY; the real deployment requires a separate
    // backup, consumer review, authorization and Storage API configuration.
    await db.exec(`
      alter table public.listings add column hidden boolean not null default false;
      alter publication supabase_realtime drop table public.listings;
      update storage.buckets set public = false where id = 'photos';
    `);
    assert.deepEqual(await checkPrerequisites(), { visibility: true, publication: true, privateBucket: true });
    assert.deepEqual(await snapshot(), original);

    const files = readdirSync(migrations).filter(name => name.endsWith('.sql')).sort();
    for (const file of files) {
      try {
        await db.exec(readFileSync(join(migrations,file),'utf8'));
      } catch (cause) {
        throw new Error('Legacy fixture migration failed: ' + file, { cause });
      }
    }
    assert.deepEqual(await snapshot(), original, 'Upgrade must preserve fixture rows and photo paths');
    assert.deepEqual(await checkPrerequisites(), { visibility: true, publication: true, privateBucket: true });
    const pub = await query("select pubinsert,pubupdate,pubdelete from pg_publication where pubname='supabase_realtime'");
    assert.deepEqual(pub,[{pubinsert:true,pubupdate:true,pubdelete:false}]);
    const visible = await query("select hidden, banana_published, banana_review_state from public.listings");
    assert.deepEqual(visible,Array.from({length:3},()=>({hidden:false,banana_published:true,banana_review_state:'approved'})));

    // The older permissive storage policy must not bypass newer restrictions.
    await db.exec("set role authenticated; set storage.operation = 'object.list'; set request.jwt.claim.sub = '" + buyer + "'");
    assert.deepEqual(await query('select name from storage.objects'),[]);
    await db.exec("set storage.operation = 'object.sign'");
    assert.deepEqual(await query('select name from storage.objects'),[{name:photo}]);
    await db.exec('reset role; update public.listings set hidden=true');
    await db.exec("set role authenticated; set storage.operation = 'object.sign'");
    assert.deepEqual(await query('select name from storage.objects'),[]);
    await db.exec('reset role');
    assert.deepEqual(await snapshot(),original);
    // Rehearse an authorized hold against fictional rows only. The reviewed
    // row is made after migration and has a genuine fixture decision record;
    // it must never be included in the unreviewed legacy hold.
    await query("update public.listings set hidden=false where id=$1",[listing]);
    await query("insert into public.listings(id,seller_id,seller_name,title,price,city,category,banana_published) values ($1,$2,'Fixture buyer','Already reviewed',25,'Bosaso','Electronics',true)",[reviewed,buyer]);
    await query("insert into storage.objects(bucket_id,name) values ('photos',$1)",[reviewedPhoto]);
    await query('insert into public.listing_photos(listing_id,path,position) values ($1,$2,0)',[reviewed,reviewedPhoto]);
    await query('insert into banana_private.moderators(user_id) values ($1)',[moderator]);
    await db.exec("set role authenticated; set request.jwt.claim.sub = '" + moderator + "'");
    assert.deepEqual(await query('select public.banana_review_listing($1,1,true) as ok',[reviewed]),[{ok:true}]);
    await db.exec('reset role');
    const beforeHold = await snapshot();
    const hold = readFileSync(join(__dirname,'../supabase/ops/hold-unreviewed-legacy-listings.sql'),'utf8');
    const states = () => query('select id,banana_review_state,banana_revision,banana_published,hidden from public.listings order by id');
    const beforeStates = await states();
    const setupManifest = async (pairs,count) => {
      await db.exec('begin; create temporary table banana_legacy_hold_manifest(listing_id uuid primary key,seller_id uuid) on commit drop');
      for (const pair of pairs) await query('insert into pg_temp.banana_legacy_hold_manifest values ($1,$2)',pair);
      await query("select set_config('banana.cutover_expected_legacy_listings',$1,true)",[String(count)]);
    };
    for (const bad of [
      {pairs:[],count:3,code:'22023'},
      {pairs:[[listing,seller],[noPhoto,seller]],count:2,code:'55000'},
      {pairs:[[listing,seller],[noPhoto,buyer],[ownerless,null]],count:3,code:'55000'},
      {pairs:[[listing,seller],[reviewed,buyer],[ownerless,null]],count:3,code:'55000'},
      {pairs:[[listing,seller],[noPhoto,seller],[ownerless,seller]],count:3,code:'55000'},
      {pairs:[[listing,null],[noPhoto,seller],[ownerless,null]],count:3,code:'55000'},
      {pairs:[[listing,seller],[noPhoto,seller],[ownerless,null]],count:4,code:'22023'},
    ]) {
      await setupManifest(bad.pairs,bad.count);
      await assert.rejects(db.exec(hold),{code:bad.code});
      await db.exec('rollback');
      assert.deepEqual(await states(),beforeStates);
      assert.deepEqual(await snapshot(),beforeHold);
    }
    await db.exec('begin');
    await assert.rejects(db.exec(hold),{code:'22023'});
    await db.exec('rollback');
    await setupManifest([[listing,seller],[noPhoto,seller],[ownerless,null]],3);
    await db.exec('set local role authenticated');
    await assert.rejects(db.exec(hold),{code:'42501'});
    await db.exec('rollback');
    await setupManifest([[listing,seller],[noPhoto,seller],[ownerless,null]],3);
    await db.exec(hold);
    assert.deepEqual(await states(),beforeStates.map(row => row.id===reviewed ? row : {...row,banana_review_state:'pending'}));
    assert.deepEqual(await snapshot(),beforeHold,'No records, fields, or object names removed by hold');
    await db.exec('commit');
    assert.deepEqual(await query("select to_regclass('pg_temp.banana_legacy_hold_manifest') is null as cleared"),[{cleared:true}]);
    await db.exec("set role authenticated; set request.jwt.claim.sub = '" + buyer + "'; set storage.operation='object.sign'");
    assert.deepEqual(await query('select name from storage.objects order by name'),[{name:reviewedPhoto}]);
    assert.deepEqual(await query('select id from public.listings order by id'),[{id:reviewed}]);
    await query("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
    await query("select public.banana_accept_marketplace_rules('2026-12')");
    await assert.rejects(query('select public.banana_open_chat($1)',[listing]),{code:'42501'});
    assert.deepEqual(await query('select id from public.chats'),[{id:chat}]);
    assert.deepEqual(await query('select id from public.messages'),[{id:message}]);
    await db.exec('reset role; set role authenticated; set request.jwt.claim.sub = "' + seller + '"');
    assert.deepEqual(await query('select id from public.listings order by id'),[{id:listing},{id:noPhoto},{id:reviewed}]);
    assert.deepEqual(await query('select name from storage.objects order by name'),[{name:photo},{name:reviewedPhoto}]);
    await db.exec("reset role; set request.jwt.claim.sub = ''; set role anon");
    assert.deepEqual(await query('select id from public.listings order by id'),[{id:reviewed}]);
    assert.deepEqual(await query('select name from storage.objects order by name'),[{name:reviewedPhoto}]);
    await db.exec("reset role; set role authenticated; set request.jwt.claim.sub = '" + moderator + "'");
    const pending = await query("select item->>'id' as id from public.banana_admin_queue('new') order by id");
    assert.deepEqual(pending,[{id:listing},{id:noPhoto},{id:ownerless}]);
    await assert.rejects(query('select public.banana_review_listing($1,1,true)',[noPhoto]),{code:'22023'});
    await assert.rejects(query('select public.banana_review_listing($1,1,true)',[ownerless]),{code:'22023'});
    await db.exec('reset role');
    assert.deepEqual(await snapshot(),beforeHold);
    console.log('Legacy moderation hold verified: exact manifest, rollback on mismatch, no unauthorized hold, preservation, visibility, existing chat history.');
    console.log('Legacy-installation fixture passed: ' + files.length + ' ordered migrations, preserved rows, publication and storage policy checks.');
  } finally {
    await db.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
