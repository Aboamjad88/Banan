const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');
const accepted = require('./fixtures/signup-attestation.json');

(async () => {
  const db = new PGlite();
  const q = async (sql, args) => (await db.query(sql, args)).rows;
  const insert = (id, metadata) => q('insert into auth.users(id,raw_user_meta_data) values ($1,$2)', [id, metadata]);
  const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const legacy = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  try {
    await db.exec(readFileSync(join(__dirname, 'fixtures/banana-test-schema.sql'), 'utf8'));
    const dir = join(__dirname, '../supabase/migrations');
    const guard = '20261217210000_require_signup_attestation.sql';
    for (const file of readdirSync(dir).filter(f => f.endsWith('.sql') && f !== guard).sort()) {
      await db.exec(readFileSync(join(dir, file), 'utf8'));
    }
    await insert(legacy, null);
    await db.exec(readFileSync(join(dir, guard), 'utf8'));
    for (const metadata of [null, {}, { ...accepted, minimum_age_confirmed: false },
      { ...accepted, legal_capacity_confirmed: false }, { ...accepted, minimum_age_confirmed: 'true' },
      { ...accepted, terms_version_accepted: 'old' }, { ...accepted, privacy_notice_version_acknowledged: null }]) {
      await assert.rejects(insert(id, metadata), { code: '42501' });
    }
    await insert(id, accepted);
    await q('update auth.users set raw_user_meta_data=$1 where id=$2', [JSON.stringify(accepted), legacy]);
    await db.exec("set role authenticated; set request.jwt.claim.sub = '" + legacy + "'");
    assert.deepEqual(await q('select public.banana_account_eligibility_accepted() as accepted'), [{ accepted: false }]);
    await db.exec("set request.jwt.claim.sub = '" + id + "'");
    assert.deepEqual(await q('select public.banana_account_eligibility_accepted() as accepted'), [{ accepted: false }]);
    console.log('Signup declaration guard and identity-bound eligibility checks passed');
  } finally { await db.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
