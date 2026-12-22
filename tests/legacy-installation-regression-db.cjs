// Rehearses an older installation entirely in an in-memory PostgreSQL fixture.
// No environment credentials, remote database connections, or real customer rows.
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const buyer = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const listing = '11111111-1111-1111-1111-111111111111';
const chat = '22222222-2222-2222-2222-222222222222';
const message = '33333333-3333-3333-3333-333333333333';
const photo = seller + '/' + listing + '/0.jpg';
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

    await query('insert into auth.users (id) values ($1),($2)', [seller,buyer]);
    await query("insert into public.profiles(id,name,city) values ($1,'Fixture seller','Bosaso'),($2,'Fixture buyer','Bosaso')", [seller,buyer]);
    await query("insert into public.listings(id,seller_id,seller_name,title,price,city,category) values ($1,$2,'Fixture seller','Fixture item',25,'Bosaso','Electronics')", [listing,seller]);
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
    assert.deepEqual(visible,[{hidden:false,banana_published:true,banana_review_state:'approved'}]);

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
    console.log('Legacy-installation fixture passed: ' + files.length + ' ordered migrations, preserved rows, publication and storage policy checks.');
  } finally {
    await db.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
