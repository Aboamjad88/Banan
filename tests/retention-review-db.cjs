const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BANAN_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const sql = readFileSync(join(__dirname,'../supabase/ops/review-retention-readonly.sql'),'utf8');
  try {
    await db.exec(readFileSync(join(__dirname,'fixtures/banana-test-schema.sql'),'utf8'));
    const dir = join(__dirname,'../supabase/migrations');
    for (const file of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()) {
      await db.exec(readFileSync(join(dir,file),'utf8'));
    }
    await db.exec(`
      insert into banana_private.account_deletion_requests(user_id,requested_at,completed_at,completed_by)
      values
       (gen_random_uuid(),now()-interval '31 days',null,null),
       (gen_random_uuid(),now()-interval '29 days',null,null),
       (gen_random_uuid(),now()-interval '50 days',now()-interval '40 days',gen_random_uuid()),
       (gen_random_uuid(),now()+interval '1 day',null,null);
      insert into banana_private.message_reports(message_id,reporter_id,sender_id,body,submitted_at,reviewed_at,reviewed_by)
      values
       (gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'fixture open',now()-interval '200 days',null,null),
       (gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'fixture old closed',now()-interval '100 days',now()-interval '91 days',gen_random_uuid()),
       (gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'fixture recent closed',now()-interval '100 days',now()-interval '89 days',gen_random_uuid()),
       (gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'fixture invalid closure',now()-interval '20 days',now()-interval '100 days',gen_random_uuid()),
       (gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'fixture missing reviewer',now()-interval '100 days',now()-interval '91 days',null);
    `);
    const before = (await db.query('select count(*)::text as n from banana_private.message_reports')).rows;
    const result=await db.exec(sql);
    const rows=result.flatMap(r=>r.rows);
    assert.equal(rows.length,1);
    const {checked_at_utc,...counts}=rows[0];
    assert(checked_at_utc);
    assert.deepEqual(counts,{
      pending_requests:'3',
      pending_requested_30_days_ago_review_required:'1',
      completed_requests:'1',
      request_timestamp_anomalies:'1',
      open_message_reports:'1',
      closed_reports_90_days_ago_manual_hold_review_required:'1',
      report_timestamp_anomalies:'2',
      verified_approval_sla_computed:false,
      legal_hold_eligibility_computed:false,
      any_deletion_authorized:false,
    });
    assert.deepEqual((await db.query('select count(*)::text as n from banana_private.message_reports')).rows,before);
    assert.equal((await db.query('select count(*)::text as n from banana_private.account_deletion_requests')).rows[0].n,'4');
    // Direct private schema read must be denied to both app roles, including
    // a signed-in user with moderator membership. No RPC exposes the diagnostic.
    const moderator='cccccccc-cccc-cccc-cccc-cccccccccccc';
    await db.exec(`insert into auth.users values ('${moderator}'); insert into banana_private.moderators values ('${moderator}');`);
    for(const role of ['anon','authenticated']){
      await db.exec(`set role ${role}; set request.jwt.claim.sub = '${moderator}';`);
      await assert.rejects(db.exec(sql),{code:'42501'});
      await db.exec('rollback; reset role');
    }
    console.log('Retention diagnostic is read-only, aggregate-only, age-boundary aware, and denied to app roles');
  } finally { await db.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
