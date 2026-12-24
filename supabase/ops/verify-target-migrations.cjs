'use strict';
// Offline release evidence only. Never connects, repairs history, signs or deploys.
const fs = require('node:fs');
const path = require('node:path');
const { verify } = require('./verify-reviewed-migrations.cjs');

function verifyTarget(manifest, directory, inventory, expectedProjectRef, expectedState) {
  if (typeof expectedProjectRef !== 'string' || !/^[a-z0-9]{20}$/.test(expectedProjectRef)) {
    throw Error('Explicit expected project reference required');
  }
  if (!inventory || typeof inventory !== 'object' || Array.isArray(inventory) ||
      inventory.projectRef !== expectedProjectRef || !Array.isArray(inventory.migrations)) {
    throw Error('Migration inventory project mismatch');
  }
  const rows = inventory.migrations;
  if (rows.some(row => !row || typeof row.version !== 'string' ||
      !/^\d{14}$/.test(row.version) || typeof row.name !== 'string' ||
      !/^[a-z0-9_]+$/.test(row.name))) throw Error('Invalid named migration history');
  const basic = verify(manifest, directory, rows.map(row => row.version), expectedState);
  const expectedNames = expectedState === 'legacy-empty' ? [] : manifest.files.map(entry => entry.file);
  const actualNames = rows.map(row => row.version + '_' + row.name + '.sql').sort();
  if (JSON.stringify(actualNames) !== JSON.stringify(expectedNames)) {
    throw Error('Migration name mismatch; do not repair or apply automatically');
  }
  return { ...basic, namedHistoryVerified: true, targetReferenceMatched: true, authorizedToApply: false };
}

if (require.main === module) {
  try {
    if (process.argv.length !== 5) throw Error('Usage: node verify-target-migrations.cjs <legacy-empty|candidate-complete> <expected-project-ref> <inventory.json>');
    const result = verifyTarget(
      JSON.parse(fs.readFileSync(path.join(__dirname, 'reviewed-migration-manifest.json'), 'utf8')),
      path.join(__dirname, '../migrations'),
      JSON.parse(fs.readFileSync(process.argv[4], 'utf8')), process.argv[3], process.argv[2]);
    console.log(JSON.stringify(result));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { verifyTarget };
