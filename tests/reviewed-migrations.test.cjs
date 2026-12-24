const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {verify,gitBlob}=require('../supabase/ops/verify-reviewed-migrations.cjs');
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'banana-migrations-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const files=['20260101000000_first.sql','20260102000000_second.sql'].map((file,i)=>{
    const bytes=Buffer.from('select '+i+';\n');fs.writeFileSync(path.join(dir,file),bytes);return {file,blob:gitBlob(bytes)};
  });
  return {dir,manifest:{sourceCommit:'a'.repeat(40),files},history:files.map(x=>x.file.slice(0,14))};
}
test('verified distinct legacy and fully migrated states never authorize applying', t=>{
  const {dir,manifest,history}=fixture(t);
  assert.equal(verify(manifest,dir,[],'legacy-empty').authorizedToApply,false);
  assert.equal(verify(manifest,dir,history,'candidate-complete').recordedVersions,2);
});
test('partial or unknown history fails closed',t=>{
  const {dir,manifest,history}=fixture(t);
  for(const rows of [[history[0]],['20260103000000'],[...history,history[0]]])assert.throws(()=>verify(manifest,dir,rows,'candidate-complete'));
  assert.throws(()=>verify(manifest,dir,history,'legacy-empty'));
});
test('reject changed contents even with same file names',t=>{
  const {dir,manifest,history}=fixture(t);fs.appendFileSync(path.join(dir,manifest.files[0].file),'-- change');
  assert.throws(()=>verify(manifest,dir,history,'candidate-complete'),/identity mismatch/);
});
test('reject renamed, extra and missing files',t=>{
  const {dir,manifest}=fixture(t);const first=path.join(dir,manifest.files[0].file);
  fs.renameSync(first,path.join(dir,'20260101000000_renamed.sql'));assert.throws(()=>verify(manifest,dir,[],'legacy-empty'),/inventory mismatch/);
  fs.renameSync(path.join(dir,'20260101000000_renamed.sql'),first);
  fs.writeFileSync(path.join(dir,'20260103000000_extra.sql'),'select 1;');assert.throws(()=>verify(manifest,dir,[],'legacy-empty'),/inventory mismatch/);
  fs.unlinkSync(path.join(dir,'20260103000000_extra.sql'));fs.unlinkSync(first);assert.throws(()=>verify(manifest,dir,[],'legacy-empty'),/inventory mismatch/);
});
test('reject ambiguous baseline and malformed manifest',t=>{
  const {dir,manifest}=fixture(t);assert.throws(()=>verify(manifest,dir,[],'auto'));
  assert.throws(()=>verify({...manifest,files:[...manifest.files].reverse()},dir,[],'legacy-empty'));
});

test('checked-out candidate SQL inventory matches reviewed manifest exactly',()=>{
  const directory=path.resolve(__dirname,'../supabase/migrations');
  const manifest=require('../supabase/ops/reviewed-migration-manifest.json');
  const fixtureHistory=manifest.files.map(entry=>entry.file.slice(0,14));
  const result=verify(manifest,directory,fixtureHistory,'candidate-complete');
  assert.equal(result.reviewedFiles,23);
  assert.equal(result.authorizedToApply,false);
});
