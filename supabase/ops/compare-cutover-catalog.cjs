'use strict';
// Offline-only: no database, network, credentials, or writes.
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const allowedKinds = new Set(['bucket','constraint','policy','realtime','relation','routine','schema','trigger']);
const keyOf = row => JSON.stringify([row.kind, row.object_name]);
function validate(rows) {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 10000) throw new Error('Expected a bounded nonempty inventory array');
  const byKey = new Map();
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        Object.keys(row).sort().join(',') !== 'fingerprint,kind,object_name' ||
        !allowedKinds.has(row.kind) ||
        typeof row.object_name !== 'string' || row.object_name.length < 1 || row.object_name.length > 1024 ||
        /[\u0000-\u001f\u007f]/.test(row.object_name) ||
        !/^[a-f0-9]{64}$/.test(row.fingerprint ?? '') ||
        typeof row.fingerprint !== 'string') throw new Error('Invalid inventory row');
    const key = keyOf(row);
    if (byKey.has(key)) throw new Error('Duplicate object identity; do not use an ambiguous inventory');
    byKey.set(key,row.fingerprint);
  }
  for (const kind of allowedKinds) {
    if (!rows.some(row=>row.kind===kind)) throw new Error('Incomplete inventory: '+kind);
  }
  for (const [kind,name] of [['bucket','photos'],['realtime','supabase_realtime'],['schema','public'],['schema','auth'],['schema','storage']]) {
    if (!byKey.has(JSON.stringify([kind,name]))) throw new Error('Missing expected scope: '+kind);
  }
  if (rows.filter(row=>row.kind==='bucket').length!==1 || rows.filter(row=>row.kind==='realtime').length!==1)
    throw new Error('Unexpected singleton boundary objects');
  return byKey;
}
function summarize(rows) {
  const map=validate(rows);
  const entries=[...map.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0);
  const fingerprint=createHash('sha256').update(JSON.stringify(entries),'utf8').digest('hex');
  return {count:map.size,fingerprint};
}
function compare(baseline, observed) {
  const before=validate(baseline),after=validate(observed);
  const byKind={};
  for(const key of new Set([...before.keys(),...after.keys()])) {
    const [kind]=JSON.parse(key);
    const c=byKind[kind]??={unchanged:0,changed:0,missing:0,added:0};
    if(!before.has(key)) c.added++;
    else if(!after.has(key)) c.missing++;
    else if(before.get(key)!==after.get(key)) c.changed++;
    else c.unchanged++;
  }
  const matches=Object.values(byKind).every(c=>c.changed===0&&c.missing===0&&c.added===0);
  return {matches,baseline:summarize(baseline),observed:summarize(observed),byKind};
}
function readInventory(path) {
  if (!fs.statSync(path).isFile() || fs.statSync(path).size > 5*1024*1024) throw new Error('Expected local JSON file no larger than 5 MiB');
  return JSON.parse(fs.readFileSync(path,'utf8'));
}
if(require.main===module) {
  try {
    const [mode,...args]=process.argv.slice(2);
    if(mode==='summarize'&&args.length===1) console.log(JSON.stringify(summarize(readInventory(args[0])),null,2));
    else if(mode==='compare'&&args.length===2) {
      const result=compare(readInventory(args[0]),readInventory(args[1]));
      console.log(JSON.stringify(result,null,2));
      if(!result.matches) process.exitCode=1;
    } else throw new Error('Usage: compare-cutover-catalog.cjs summarize inventory.json OR compare baseline.json observed.json');
  } catch(error) {
    // Do not echo input values, file paths, database metadata or parse errors.
    console.error('Invalid or unreadable inventory; no cutover decision can be made.');
    process.exitCode=2;
  }
}
module.exports={validate,summarize,compare};
