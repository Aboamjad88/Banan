const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { gitBlob } = require('../supabase/ops/verify-reviewed-migrations.cjs');
const { verifyTarget } = require('../supabase/ops/verify-target-migrations.cjs');
const target = 'a'.repeat(20), other = 'b'.repeat(20);
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'banana-target-'));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const rows = [{version:'20260101000000',name:'first'},{version:'20260102000000',name:'second'}];
  const files = rows.map((row,i) => {
    const file = row.version+'_'+row.name+'.sql', bytes=Buffer.from('select '+i+';\n');
    fs.writeFileSync(path.join(dir,file),bytes);
    return {file,blob:gitBlob(bytes)};
  });
  const manifest = {sourceCommit:'a'.repeat(40),files};
  return {dir,manifest,rows,check:(inventory,ref=target,state='candidate-complete')=>verifyTarget(manifest,dir,inventory,ref,state)};
}
test('fully named matching target is verified, never authorizes apply', t => {
  const {rows,check}=fixture(t);
  assert.deepEqual(check({projectRef:target,migrations:[...rows].reverse()}),{
    reviewedFiles:2,recordedVersions:2,expected:'candidate-complete',sourceCommit:'a'.repeat(40),
    authorizedToApply:false,namedHistoryVerified:true,targetReferenceMatched:true});
});
test('empty legacy target remains a separate state',t=>{
  const {rows,check}=fixture(t);
  assert.equal(check({projectRef:target,migrations:[]},target,'legacy-empty').recordedVersions,0);
  assert.throws(()=>check({projectRef:target,migrations:rows},target,'legacy-empty'));
  assert.throws(()=>check({projectRef:target,migrations:[]}));
});
test('identical history from another project fails, even if empty',t=>{
  const {rows,check}=fixture(t);
  assert.throws(()=>check({projectRef:other,migrations:rows}),/project mismatch/);
  assert.throws(()=>check({projectRef:other,migrations:[]},target,'legacy-empty'),/project mismatch/);
});
test('same version with different migration name fails closed',t=>{
  const {rows,check}=fixture(t);
  assert.throws(()=>check({projectRef:target,migrations:[rows[0],{...rows[1],name:'different'}]}),/name mismatch/);
});
test('reject partial, duplicate, malformed and old version-only inventories',t=>{
  const {rows,check}=fixture(t);
  for(const migrations of [[rows[0]],[...rows,rows[0]],['20260101000000'],[null],[{...rows[0],name:'../wrong'}]]) {
    assert.throws(()=>check({projectRef:target,migrations}));
  }
  assert.throws(()=>check(rows)); assert.throws(()=>check({projectRef:target,migrations:rows},''));
});
test('reject changed migration bytes despite correct named inventory',t=>{
  const {dir,manifest,rows,check}=fixture(t);
  fs.appendFileSync(path.join(dir,manifest.files[0].file),'-- changed');
  assert.throws(()=>check({projectRef:target,migrations:rows}),/identity mismatch/);
});
