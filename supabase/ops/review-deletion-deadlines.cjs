'use strict';
// Offline diagnostic only. No connection, writes, or deletion authorization.
const fs = require('node:fs');
const DAY = 86400000;
const fields = ['approvedDate','completedDate','completionGuardVerified','dueDate','notice','requestedDate'];
function date(value) {
  if (typeof value !== 'string' || !/^(20[0-9]{2}|21[0-9]{2})-[0-9]{2}-[0-9]{2}$/.test(value))
    throw new Error('Invalid UTC calendar date');
  const time = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10) !== value)
    throw new Error('Invalid UTC calendar date');
  return time;
}
function maximumDueDate(approvedDate) {
  return new Date(date(approvedDate) + 30 * DAY).toISOString().slice(0,10);
}
function review(rows, asOfDate) {
  const asOf = date(asOfDate);
  if (!Array.isArray(rows) || rows.length > 10000) throw new Error('Invalid projection');
  const counts = {
    total:rows.length, awaitingOwnershipVerification:0, unverified30DaysOrMore:0,
    approvedNotDue:0, dueToday:0, overdue:0, completedOnTime:0,
    completedLate:0, completionNoticePending:0, completionNoticeFailed:0
  };
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
      Object.keys(row).sort().join(',') !== fields.join(',') ||
      typeof row.completionGuardVerified !== 'boolean' ||
      !['not-applicable','pending','sent','failed'].includes(row.notice))
      throw new Error('Invalid projection row');
    const requested = date(row.requestedDate);
    if (requested > asOf) throw new Error('Future request');
    if (row.approvedDate === null) {
      if (row.dueDate !== null || row.completedDate !== null || row.completionGuardVerified ||
          row.notice !== 'not-applicable') throw new Error('Unapproved request has conflicting fields');
      counts.awaitingOwnershipVerification++;
      if (asOf - requested >= 30 * DAY) counts.unverified30DaysOrMore++;
      continue;
    }
    const approved = date(row.approvedDate);
    const due = date(row.dueDate);
    if (approved < requested || approved > asOf || due < approved || due > approved + 30 * DAY)
      throw new Error('Inconsistent approval or deadline');
    if (row.completedDate === null) {
      if (row.completionGuardVerified || row.notice !== 'not-applicable')
        throw new Error('Incomplete request has contradictory completion fields');
      if (due < asOf) counts.overdue++;
      else if (due === asOf) counts.dueToday++;
      else counts.approvedNotDue++;
    } else {
      const completed = date(row.completedDate);
      if (completed < approved || completed > asOf || !row.completionGuardVerified ||
          row.notice === 'not-applicable') throw new Error('Unverified or inconsistent completion');
      if (completed <= due) counts.completedOnTime++;
      else counts.completedLate++;
      if (row.notice === 'pending') counts.completionNoticePending++;
      if (row.notice === 'failed') counts.completionNoticeFailed++;
    }
  }
  return {asOfDate, counts, requiresFollowUp:
    counts.awaitingOwnershipVerification + counts.dueToday + counts.overdue +
    counts.completedLate + counts.completionNoticePending + counts.completionNoticeFailed > 0,
    verifiesLedgerCompleteness:false, verifiesActualDeletion:false, authorizesDeletion:false};
}
function readProjection(path) {
  const info = fs.statSync(path);
  if (!info.isFile() || info.size > 5 * 1024 * 1024) throw new Error('Invalid local file');
  return JSON.parse(fs.readFileSync(path,'utf8'));
}
if (require.main === module) {
  try {
    const [mode,...args] = process.argv.slice(2);
    if (mode === 'maximum-due-date' && args.length === 1) console.log(maximumDueDate(args[0]));
    else if (mode === 'review' && args.length === 2) {
      const result = review(readProjection(args[0]),args[1]);
      console.log(JSON.stringify(result,null,2));
      if (result.requiresFollowUp) process.exitCode = 1;
    } else throw new Error('Usage');
  } catch {
    // Never print input values, paths or parse failures.
    console.error('Invalid input or inconsistent dates; no completion decision can be made.');
    process.exitCode = 2;
  }
}
module.exports = {maximumDueDate,review};
