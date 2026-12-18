const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const q = async (sql, args) => (await db.query(sql, args)).rows;
  const member = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  try {
    await db.exec(readFileSync(join(__dirname, 'fixtures/banana-test-schema.sql'), 'utf8'));
    const migrations = join(__dirname, '../supabase/migrations');
    for (const name of readdirSync(migrations).filter(n => n.endsWith('.sql')).sort()) {
      await db.exec(readFileSync(join(migrations, name), 'utf8'));
    }
    // Simulate a phone-only Auth identity with attacker-controlled signup metadata.
    await db.exec('alter table auth.users add column email text, add column phone text, add column raw_user_meta_data jsonb');
    await q("insert into auth.users(id,phone,raw_user_meta_data) values ($1,'252610000000','{\"age_confirmed\":true}')", [member]);
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${member}'`);
    assert.deepEqual(await q('select public.banana_account_eligibility_accepted() as accepted'), [{ accepted: false }]);
    await assert.rejects(q("select public.banana_accept_marketplace_rules('2026-12')"), /account eligibility/);
    await q("select public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true)");
    await q("select public.banana_accept_marketplace_rules('2026-12')");
    assert.deepEqual(await q('select public.banana_marketplace_rules_accepted() as accepted'), [{ accepted: true }]);
    const [first] = await q('select public.banana_request_account_deletion() as requested');
    const [second] = await q('select public.banana_request_account_deletion() as requested');
    assert.ok(first.requested);
    assert.deepEqual(first, second);
    await assert.rejects(q("select public.banana_admin_queue('accounts',false,null,null,20)"), { code: '42501' });
    await assert.rejects(q('select public.banana_complete_account_deletion($1)', [member]), { code: '42501' });
    await assert.rejects(q('select phone from auth.users'), { code: '42501' });
    console.log('Phone-only identity, eligibility, deletion request and moderator denial checks passed');
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
