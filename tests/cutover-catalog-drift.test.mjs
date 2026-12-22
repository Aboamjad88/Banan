import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {validate,summarize,compare}=require('../supabase/ops/compare-cutover-catalog.cjs');
const a='a'.repeat(64),b='b'.repeat(64);
const row=(kind,object_name,fingerprint=a)=>({kind,object_name,fingerprint});
const good=()=>[
 row('bucket','photos'),row('realtime','supabase_realtime'),
 row('schema','public'),row('schema','auth'),row('schema','storage'),
 row('relation','public.listings'),row('policy','public.listings.read'),
 row('constraint','public.listings.check'),row('trigger','public.listings.guard'),
 row('routine','public.test()')
];
test('unordered identical catalog snapshots match deterministically',()=>{
 const first=good(),second=good().reverse();
 assert.equal(compare(first,second).matches,true);
 assert.deepEqual(summarize(first),summarize(second));
});
test('same count definition change is not a match',()=>{
 const second=good();second.find(x=>x.kind==='policy').fingerprint=b;
 const report=compare(good(),second);
 assert.equal(report.matches,false);
 assert.equal(report.byKind.policy.changed,1);
 assert.notEqual(report.baseline.fingerprint,report.observed.fingerprint);
});
test('same count rename detects added and missing rather than equality',()=>{
 const second=good();second.find(x=>x.kind==='routine').object_name='public.new_test()';
 const report=compare(good(),second);
 assert.equal(report.matches,false);
 assert.deepEqual(report.byKind.routine,{unchanged:0,changed:0,missing:1,added:1});
});
test('long identities with same 63-character prefix stay distinct',()=>{
 const shared='banana_private.'+'x'.repeat(65);
 const first=[...good(),row('constraint',shared+'1'),row('constraint',shared+'2')];
 assert.equal(validate(first).size,first.length);
 const second=structuredClone(first);second.at(-1).fingerprint=b;
 assert.equal(compare(first,second).byKind.constraint.changed,1);
});
test('duplicate identities are rejected rather than collapsed',()=>{
 for(const fingerprint of [a,b]) assert.throws(()=>validate([...good(),row('policy','public.listings.read',fingerprint)]),/Duplicate/);
});
test('invalid fingerprint, unexpected fields, controls and invalid kinds fail closed',()=>{
 for(const patch of [{fingerprint:'b'.repeat(63)},{fingerprint:12},{fingerprint:'A'.repeat(64)},{customer_data:'never'},{object_name:'a\n'},{kind:'user'}]){
   const data=good();Object.assign(data[0],patch);assert.throws(()=>validate(data),/Invalid/);
 }
});
test('missing scope and unexpected duplicate singleton boundary fail closed',()=>{
 for(const data of [[],good().filter(x=>x.kind!=='trigger'),good().filter(x=>x.object_name!=='auth'),[...good(),row('bucket','other')]])assert.throws(()=>validate(data));
});
test('catalog SQL returns fingerprints not plain definitions, and casts schema names to text',()=>{
 const s=readFileSync(new URL('../supabase/ops/fingerprint-cutover-catalog-readonly.sql',import.meta.url),'utf8');
 assert.match(s,/nspname::text AS object_name/);
 assert.match(s,/SELECT kind,object_name,encode\(sha256\(convert_to\(payload::text,'UTF8'\)\),'hex'\) AS fingerprint\s*FROM objects ORDER BY kind,object_name;/);
 assert.doesNotMatch(s,/^\s*(?:INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|TRUNCATE|GRANT|REVOKE)\s/im);
});
