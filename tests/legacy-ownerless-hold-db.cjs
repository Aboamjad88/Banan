// Isolated fictional PostgreSQL fixture. No service connections or credentials.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

const owned = '11111111-1111-1111-1111-111111111111';
const ownerless = '22222222-2222-2222-2222-222222222222';
const reviewed = '33333333-3333-3333-3333-333333333333';
const seller = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const other = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const hold = readFileSync(join(__dirname, '../supabase/ops/hold-unreviewed-legacy-listings.sql'), 'utf8');

async function run() {
  const db = new PGlite();
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  try {
    await db.exec(`
      create role authenticated;
      create schema banana_private;
      create table public.listings (
        id uuid primary key, seller_id uuid, title text not null,
        banana_published boolean not null, banana_review_state text not null,
        banana_revision integer not null
      );
      create table banana_private.listing_review_decisions (listing_id uuid primary key);
    `);
    await query(`insert into public.listings values
      ($1,$4,'Owned',true,'approved',1),
      ($2,null,'Ownerless',true,'approved',1),
      ($3,$5,'Reviewed',true,'approved',1)`, [owned,ownerless,reviewed,seller,other]);
    await query('insert into banana_private.listing_review_decisions values ($1)', [reviewed]);
    const snapshot = () => query('select * from public.listings order by id');
    const original = await snapshot();
    const manifest = async (pairs, count) => {
      await db.exec(`begin;
        create temporary table banana_legacy_hold_manifest(
          listing_id uuid primary key, seller_id uuid
        ) on commit drop`);
      for (const pair of pairs) {
        await query('insert into pg_temp.banana_legacy_hold_manifest values ($1,$2)', pair);
      }
      await query("select set_config('banana.cutover_expected_legacy_listings',$1,true)", [String(count)]);
    };
    for (const pairs of [
      [[owned,seller],[ownerless,seller]],
      [[owned,null],[ownerless,null]],
      [[owned,seller],[reviewed,other]],
      [[owned,seller]],
    ]) {
      await manifest(pairs, pairs.length);
      await assert.rejects(db.exec(hold), { code: '55000' });
      await db.exec('rollback');
      assert.deepEqual(await snapshot(), original);
    }
    await manifest([[owned,seller],[ownerless,null]], 2);
    await db.exec('set local role authenticated');
    await assert.rejects(db.exec(hold), { code: '42501' });
    await db.exec('rollback');
    assert.deepEqual(await snapshot(), original);

    await manifest([[owned,seller],[ownerless,null]], 2);
    await db.exec(hold);
    assert.deepEqual(await snapshot(), original.map(row =>
      row.id === reviewed ? row : { ...row, banana_review_state: 'pending' }));
    await db.exec('commit');
    assert.deepEqual(await query(
      "select to_regclass('pg_temp.banana_legacy_hold_manifest') is null as cleared"
    ), [{ cleared: true }]);
    console.log('Fictional ownerless hold passed: exact identity matching, rollback, role guard and preservation.');
  } finally {
    await db.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
