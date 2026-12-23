const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const buyer = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const moderator = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const stranger = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
const listing = '11111111-1111-1111-1111-111111111111';
const a = '22222222-2222-2222-2222-222222222222';
const b = '33333333-3333-3333-3333-333333333333';
const c = '44444444-4444-4444-4444-444444444444';

(async () => {
  const db = new PGlite();
  const q = async (sql, values) => (await db.query(sql, values)).rows;
  const signIn = async user => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${user}'`);
  const accept = async () => {
    await q("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
    await q("select public.banana_accept_marketplace_rules('2026-12')");
  };
  const counts = async user => (await q('select public.banana_unread_counts($1) as unread', [user]))[0].unread;
  const mark = (user, ids) => q('select public.banana_mark_messages_read($1,$2::uuid[])', [user, ids]);
  const zero = { total: 0, byChat: {} };
  try {
    await db.exec(readFileSync(join(__dirname, 'fixtures/banana-test-schema.sql'), 'utf8'));
    const migrations = join(__dirname, '../supabase/migrations');
    for (const file of readdirSync(migrations).filter(x => x.endsWith('.sql')).sort()) {
      await db.exec(readFileSync(join(migrations, file), 'utf8'));
    }
    // The numbered unread migration is executed once with the existing suite above.
    assert.equal((await q("select to_regclass('public.banana_message_reads') is not null as installed"))[0].installed,true);
    await q('insert into auth.users (id) values ($1),($2),($3),($4)', [seller, buyer, moderator, stranger]);
    await q('insert into banana_private.moderators values ($1)', [moderator]);
    await q("insert into public.profiles (id,name,city) values ($1,'Fixture seller','Bosaso')", [seller]);
    await signIn(seller);
    await accept();
    await q("insert into public.listings (id,seller_id,title,price,city,category) values ($1,$2,'Fixture phone',20,'Bosaso','Electronics')", [listing,seller]);
    await q("insert into storage.objects values ('photos',$1)", [seller + '/' + listing + '/0.jpg']);
    await q('select public.banana_publish_native_listing($1,1)', [listing]);
    await signIn(moderator);
    const [pending] = await q('select id,revision from public.banana_pending_listings()');
    await q('select public.banana_review_listing($1,$2,true)', [pending.id,pending.revision]);
    await signIn(buyer);
    await accept();
    const [{chat_id}] = await q('select public.banana_open_chat($1) as chat_id', [listing]);
    const send = (id,user,body) => q('insert into public.messages (id,chat_id,sender_id,body) values ($1,$2,$3,$4)', [id,chat_id,user,body]);
    await send(a,buyer,'Fixture hello');
    assert.deepEqual(await counts(buyer),zero,'outgoing messages never count');
    await signIn(seller);
    assert.deepEqual(await counts(seller),{total:1,byChat:{[chat_id]:1}});
    await send(b,seller,'Fixture reply');
    assert.deepEqual(await counts(seller),{total:1,byChat:{[chat_id]:1}});
    // An account may not read/mark another account's incoming messages, even
    // if both users participate in the conversation.
    assert.deepEqual(await counts(buyer),zero);
    await mark(buyer,[b]);
    assert.deepEqual(await q('select message_id from public.banana_message_reads'),[]);
    await assert.rejects(q('insert into public.banana_message_reads values ($1,$2)',[buyer,b]),{code:'42501'});
    await mark(seller,[a,b,a]); // outgoing ID skipped; repeated ID harmless
    await mark(seller,[a]);
    assert.deepEqual(await counts(seller),zero);
    assert.deepEqual(await q('select message_id from public.banana_message_reads'),[{message_id:a}]);
    await signIn(buyer);
    assert.deepEqual(await counts(buyer),{total:1,byChat:{[chat_id]:1}});
    assert.deepEqual(await q('select message_id from public.banana_message_reads'),[]);
    await signIn(seller);
    await send(c,seller,'New reply after loaded page');
    await signIn(buyer);
    await mark(buyer,[b]); // message c arrived after the read snapshot
    assert.deepEqual(await counts(buyer),{total:1,byChat:{[chat_id]:1}});
    await mark(buyer,Array(101).fill(c)); // unbounded requests rejected as no-op
    assert.deepEqual(await counts(buyer),{total:1,byChat:{[chat_id]:1}});
    await signIn(stranger);
    await accept();
    assert.deepEqual(await counts(stranger),zero);
    assert.deepEqual(await counts(buyer),zero);
    await mark(stranger,[a,b,c]);
    await assert.rejects(q('insert into public.banana_message_reads values ($1,$2)',[stranger,c]),{code:'42501'});
    assert.deepEqual(await q('select * from public.banana_message_reads'),[]);
    await db.exec("reset role; set role anon; set request.jwt.claim.sub = ''");
    await assert.rejects(counts(buyer),{code:'42501'});
    await assert.rejects(mark(buyer,[c]),{code:'42501'});
    await assert.rejects(q('select * from public.banana_message_reads'),{code:'42501'});
    await signIn(seller);
    await q('insert into public.banana_user_blocks (blocked_id) values ($1)',[buyer]);
    await signIn(buyer);
    assert.deepEqual(await counts(buyer),zero,'blocked conversation absent from counts');
    await mark(buyer,[c]);
    await assert.rejects(q('insert into public.banana_message_reads values ($1,$2)',[buyer,c]),{code:'42501'});
    await signIn(seller);
    await q('delete from public.banana_user_blocks where blocked_id=$1',[buyer]);
    await signIn(buyer);
    assert.deepEqual(await counts(buyer),{total:1,byChat:{[chat_id]:1}},'blocked mark did not clear count');
    await mark(buyer,[c]);
    assert.deepEqual(await counts(buyer),zero);
    await assert.rejects(q('update public.banana_message_reads set user_id=$1',[stranger]),{code:'42501'});
    await assert.rejects(q('delete from public.banana_message_reads'),{code:'42501'});
    // Verify the real FK cleanup paths, using only fictional rows.
    await db.exec('reset role');
    await q('delete from public.messages where id=$1',[b]);
    assert.deepEqual(await q('select message_id from public.banana_message_reads where message_id=$1',[b]),[]);
    await q('delete from auth.users where id=$1',[buyer]);
    assert.deepEqual(await q('select message_id from public.banana_message_reads where user_id=$1',[buyer]),[]);
    console.log('Unread message database regression passed: exact incoming counts, idempotence, race, isolation, anonymity, block/unblock, access grants and deletion.');
  } finally { await db.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
