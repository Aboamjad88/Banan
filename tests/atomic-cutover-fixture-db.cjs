// Atomic cutover rehearsal on invented rows only; never connects to Supabase.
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
      alter publication supabase_realtime add table public.chats, public.listing_photos, public.listings, public.messages, public.profiles;
      update storage.buckets set public = true where id = 'photos';
      create policy fixture_legacy_read on storage.objects for select to authenticated using (bucket_id = 'photos' and split_part(name,'/',1) = auth.uid()::text);
      create policy fixture_legacy_insert on storage.objects for insert to authenticated with check (bucket_id = 'photos' and split_part(name,'/',1) = auth.uid()::text);
      create policy fixture_legacy_update on storage.objects for update to authenticated using (bucket_id = 'photos' and split_part(name,'/',1) = auth.uid()::text) with check (bucket_id = 'photos' and split_part(name,'/',1) = auth.uid()::text);
      create policy fixture_legacy_delete on storage.objects for delete to authenticated using (bucket_id = 'photos' and split_part(name,'/',1) = auth.uid()::text);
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
    const publication = async () => (await query("select tablename from pg_publication_tables where schemaname='public' and pubname='supabase_realtime' order by tablename")).map(r=>r.tablename);
    const legacyPublication = ['chats','listing_photos','listings','messages','profiles'];
    assert.deepEqual(await publication(),legacyPublication);
    // Role-scoped temporary storage barrier, distinct from public URL privacy.
    // Prove that even the legacy owner cannot read, replace or delete a photo,
    // and cannot upload a new one. No real service or data is contacted.
    const guardSql=readFileSync(join(__dirname,'../supabase/ops/storage-maintenance-guard.sql'),'utf8');
    const releaseSql=readFileSync(join(__dirname,'../supabase/ops/storage-maintenance-release.sql'),'utf8');
    await db.exec("set role authenticated; set request.jwt.claim.sub = '"+seller+"'");
    assert.equal((await query("select name from storage.objects where bucket_id='photos'")).length,1);
    await db.exec("reset role");
    await db.exec(guardSql);
    await db.exec("set role authenticated; set request.jwt.claim.sub = '"+seller+"'");
    assert.deepEqual(await query("select name from storage.objects where bucket_id='photos'"),[]);
    assert.deepEqual(await query("update storage.objects set name=name where bucket_id='photos' returning name"),[]);
    assert.deepEqual(await query("delete from storage.objects where bucket_id='photos' returning name"),[]);
    await assert.rejects(query("insert into storage.objects(bucket_id,name) values('photos',$1)",[seller+'/fictional.jpg']),{code:'42501'});
    await db.exec("reset role");
    assert.deepEqual(await snapshot(),original);
    console.log('PASS: temporary restrictive storage guard blocks legacy owner reads, inserts, replacements and deletions without changing any original fixture rows.');


    // EXACT reviewed migration bytes; only their standalone outer wrappers may
    // be removed, and only in this fictional transaction rehearsal.
    const { createHash } = require('node:crypto');
    const blob = bytes => createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    const manifest = JSON.parse(readFileSync(join(__dirname,'../supabase/ops/reviewed-migration-manifest.json'),'utf8'));
    const names = readdirSync(migrations).filter(n=>n.endsWith('.sql')).sort();
    assert.equal(names.length,25);
    assert.deepEqual(names,manifest.files.map(x=>x.file));
    let wrappers=0;
    const steps=manifest.files.map(({file,blob:expected})=>{
      const bytes=readFileSync(join(migrations,file));
      assert.equal(blob(bytes),expected,'Exact migration identity: '+file);
      const sql=bytes.toString('utf8');
      const opening=/^((?:[ \t]*--[^\r\n]*(?:\r?\n|$)|\s)*)begin;\s*/i;
      const closing=/\bcommit;\s*$/i;
      if(opening.test(sql)){
        assert.ok(closing.test(sql),'Unpaired transaction: '+file);
        wrappers++;
        return sql.replace(opening,'$1').replace(closing,'');
      }
      assert.ok(!closing.test(sql),'Unexpected commit: '+file);
      return sql;
    });
    assert.equal(wrappers,23);
    const holdBytes=readFileSync(join(__dirname,'../supabase/ops/hold-unreviewed-legacy-listings.sql'));
    assert.equal(blob(holdBytes),'73a9c45fcd6a91066495f4ef7f8750b74ba94be3');
    const hold=holdBytes.toString('utf8');
    async function apply(pairs) {
      await db.exec("begin");
      // The same fictional normalization as the prior tested fixture;
      // not an assertion that these statements are appropriate for production.
      await db.exec(`
        alter table public.listings add column hidden boolean not null default false;
        alter publication supabase_realtime drop table public.listing_photos, public.listings, public.profiles;
        update storage.buckets set public = false where id = 'photos';
      `);
      await db.exec('create temporary table banana_legacy_hold_manifest(listing_id uuid primary key,seller_id uuid) on commit drop');
      for(const pair of pairs) await query('insert into pg_temp.banana_legacy_hold_manifest values ($1,$2)',pair);
      await query("select set_config('banana.cutover_expected_legacy_listings',$1,true)",[String(pairs.length)]);
      for(let i=0;i<steps.length;i++){
        try{await db.exec(steps[i]);}catch(cause){throw new Error('Atomic fixture migration failed: '+names[i],{cause});}
      }
      await db.exec(hold);
    }
    const good=[[listing,seller],[noPhoto,seller],[ownerless,null]];
    // A failure at the LAST gate must roll back every migration, not just hold.
    await assert.rejects(apply([[listing,seller],[noPhoto,seller],[ownerless,buyer]]),{code:'55000'});
    await db.exec('rollback');
    assert.deepEqual(await snapshot(),original);
    assert.deepEqual(await checkPrerequisites(),{visibility:false,publication:false,privateBucket:false});
    assert.deepEqual(await publication(),legacyPublication);
    assert.deepEqual(await query("select to_regclass('public.banana_message_reads') is null as reads_absent, to_regclass('banana_private.listing_review_decisions') is null as decisions_absent"),[{reads_absent:true,decisions_absent:true}]);
    assert.deepEqual(await query("select to_regclass('pg_temp.banana_legacy_hold_manifest') is null as cleared"),[{cleared:true}]);
    console.log('PASS: late manifest rejection rolled back all 25 migrations and fixture normalization.');
    await apply(good);
    assert.deepEqual(await snapshot(),original);
    assert.deepEqual(await query("select count(*)::int as n from public.listings where banana_review_state='pending' and banana_published and banana_revision=1"),[{n:3}]);
    await db.exec('commit');
    assert.deepEqual(await snapshot(),original);
    assert.deepEqual(await checkPrerequisites(),{visibility:true,publication:true,privateBucket:true});
    assert.deepEqual(await publication(),['chats','messages']);
    await db.exec(releaseSql);
    assert.deepEqual(await snapshot(),original);
    assert.deepEqual(await query("select not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='banana_cutover_storage_hold') as removed"),[{removed:true}]);
    console.log('PASS: exact five-table legacy publication normalized to chats/messages; temporary storage guard removed only after private bucket and candidate policies verified.');
    assert.deepEqual(await query("select to_regclass('pg_temp.banana_legacy_hold_manifest') is null as cleared"),[{cleared:true}]);
    await db.exec("set role anon; set request.jwt.claim.sub = ''");
    assert.deepEqual(await query('select id from public.listings'),[]);
    assert.deepEqual(await query('select name from storage.objects'),[]);
    await db.exec('reset role');
    console.log('PASS: 25 exact migrations and legacy hold committed together, all fictional rows preserved and anonymous visibility blocked.');
  } finally {
    await db.close();
  }
}
run().catch(error=>{console.error(error); process.exitCode=1;});
