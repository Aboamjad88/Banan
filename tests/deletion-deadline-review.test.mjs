import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {maximumDueDate,review}=require('../supabase/ops/review-deletion-deadlines.cjs');
const asOf='2026-12-22';
const pending=(patch={})=>({requestedDate:'2026-11-20',approvedDate:null,dueDate:null,completedDate:null,completionGuardVerified:false,notice:'not-applicable',...patch});
const approved=(patch={})=>pending({approvedDate:'2026-11-22',dueDate:'2026-12-22',...patch});
const completed=(patch={})=>approved({completedDate:'2026-12-22',completionGuardVerified:true,notice:'sent',...patch});
test('30 calendar days across months and leap years',()=>{
  assert.equal(maximumDueDate('2026-12-22'),'2027-01-21');
  assert.equal(maximumDueDate('2028-02-01'),'2028-03-02');
});
test('rejects date rollover, date-time, whitespace and non-date input',()=>{
  for(const x of ['2026-02-29','2026-04-31','2026-1-01','2026-12-22T00:00:00Z',' 2026-12-22',null,42])
    assert.throws(()=>maximumDueDate(x));
});
test('unverified ownership remains visible and old requests flagged without treating approval as given',()=>{
  const result=review([pending(),pending({requestedDate:'2026-12-21'})],asOf);
  assert.equal(result.counts.awaitingOwnershipVerification,2);
  assert.equal(result.counts.unverified30DaysOrMore,1);
  assert.equal(result.requiresFollowUp,true);
});
test('earlier applicable deadline honored and due date boundary distinct',()=>{
  const result=review([approved({dueDate:'2026-12-21'}),approved(),approved({approvedDate:'2026-11-23',dueDate:'2026-12-23'})],asOf);
  assert.equal(result.counts.overdue,1);
  assert.equal(result.counts.dueToday,1);
  assert.equal(result.counts.approvedNotDue,1);
});
test('completed on due day versus completed late; pending or failed notice tracked',()=>{
  const result=review([completed({notice:'pending'}),completed({dueDate:'2026-12-21',notice:'failed'}),completed()],asOf);
  assert.equal(result.counts.completedOnTime,2);
  assert.equal(result.counts.completedLate,1);
  assert.equal(result.counts.completionNoticePending,1);
  assert.equal(result.counts.completionNoticeFailed,1);
  assert.equal(result.requiresFollowUp,true);
});
test('rejects impossible chronology and deadline extensions',()=>{
  for(const row of [pending({requestedDate:'2026-12-23'}),approved({approvedDate:'2026-11-19'}),approved({approvedDate:'2026-12-23'}),approved({dueDate:'2026-11-21'}),approved({dueDate:'2026-12-23'}),completed({completedDate:'2026-11-21'}),completed({completedDate:'2026-12-23'})])
    assert.throws(()=>review([row],asOf));
});
test('rejects false completion, contradictory notification and dates without approval',()=>{
  for(const row of [completed({completionGuardVerified:false}),completed({notice:'not-applicable'}),approved({notice:'sent'}),approved({completionGuardVerified:true}),pending({dueDate:'2026-12-22'}),pending({completedDate:'2026-12-22'})])
    assert.throws(()=>review([row],asOf));
});
test('only exact non-identifying projection fields are accepted',()=>{
  for(const row of [pending({email:'invalid'}),pending({accountId:'invalid'}),pending({notice:'free text'}),pending({completionGuardVerified:1}),{},null])
    assert.throws(()=>review([row],asOf));
});
test('empty or completed-only projection does not authorize deletion or verify completeness',()=>{
  for(const rows of [[],[completed()]]) {
    const result=review(rows,asOf);
    assert.equal(result.requiresFollowUp,false);
    assert.equal(result.verifiesLedgerCompleteness,false);
    assert.equal(result.verifiesActualDeletion,false);
    assert.equal(result.authorizesDeletion,false);
  }
});
test('CLI emits aggregate only, follow-up exit 1, invalid input exit 2 without leaking values',()=>{
  const directory=mkdtempSync(join(tmpdir(),'banana-synthetic-deadline-'));
  try {
    const input=join(directory,'fixture.json');
    const script=fileURLToPath(new URL('../supabase/ops/review-deletion-deadlines.cjs',import.meta.url));
    const run=()=>spawnSync(process.execPath,[script,'review',input,asOf],{encoding:'utf8'});
    writeFileSync(input,JSON.stringify([pending()]));
    let result=run(); assert.equal(result.status,1); assert.equal(JSON.parse(result.stdout).counts.awaitingOwnershipVerification,1);
    assert.doesNotMatch(result.stdout,/requestedDate|2026-11-20/);
    writeFileSync(input,'{"sensitive":"SYNTHETIC-MARKER"');
    result=run();assert.equal(result.status,2);assert.equal(result.stdout,'');assert.doesNotMatch(result.stderr,/SYNTHETIC-MARKER|fixture.json/);
    writeFileSync(input,JSON.stringify([completed()]));
    assert.equal(run().status,0);
  } finally {rmSync(directory,{recursive:true,force:true});}
});
