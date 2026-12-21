const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

async function run() {
  const db = new PGlite();
  const folder = join(__dirname, '../supabase/migrations');
  const files = readdirSync(folder).filter(name => name.endsWith('_expand_marketplace_categories.sql'));
  assert.equal(files.length, 1);
  const old = ['Electronics', 'Furniture', 'Clothes', 'Vehicles', 'Home'];
  const expected = [...old, 'Food & Groceries', 'Fish & Seafood', 'Farming & Livestock',
    'Baby & Kids', 'Beauty & Personal Care', 'Sports & Fitness', 'Tools & Equipment',
    'Books & Education', 'Other'];
  const source = readFileSync(join(__dirname, '../mobile/src/backend.js'), 'utf8');
  const match = source.match(/export const categories = \[([\s\S]*?)\];/);
  assert.ok(match);
  assert.deepEqual([...match[1].matchAll(/'([^']+)'/g)].map(m => m[1]), expected);

  try {
    await db.exec(readFileSync(join(__dirname, 'fixtures/banana-test-schema.sql'), 'utf8'));
    const insert = category => db.query(
      "insert into public.listings (title, price, city, category) values ('Test listing', 10, 'Bosaso', $1)",
      [category]);
    const security = async () => (await db.query(
      "select relrowsecurity, relforcerowsecurity, relacl from pg_class where oid = 'public.listings'::regclass"
    )).rows;
    const originalSecurity = await security();
    for (const category of old) await insert(category);
    await assert.rejects(insert('Food & Groceries'), /listings_category_check/);
    await db.exec(readFileSync(join(folder, files[0]), 'utf8'));
    assert.deepEqual(await security(), originalSecurity);
    assert.deepEqual((await db.query('select category from public.listings order by category')).rows.map(r => r.category), [...old].sort());
    for (const category of expected.slice(old.length)) await insert(category);
    assert.equal((await db.query('select count(*)::int as n from public.listings')).rows[0].n, expected.length);
    await assert.rejects(insert('Unknown category'), /listings_category_check/);
    await assert.rejects(insert(null), /not-null constraint/);
    console.log('Expanded categories: all 14 accepted, original listings preserved, invalid values rejected, table security unchanged.');
  } finally {
    await db.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
