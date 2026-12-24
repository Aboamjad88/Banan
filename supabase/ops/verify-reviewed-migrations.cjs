'use strict';
// Offline-only. Verifies reviewed file identities and exported migration history.
// Never connects to a database or authorizes applying migrations.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function gitBlob(bytes) {
  return createHash('sha1').update(Buffer.from('blob ' + bytes.length + '\0')).update(bytes).digest('hex');
}
function verify(manifest, directory, history, expected) {
  if (!manifest || !/^[a-f0-9]{40}$/.test(manifest.sourceCommit) || !Array.isArray(manifest.files) || !manifest.files.length) throw Error('Invalid manifest');
  if (!['legacy-empty', 'candidate-complete'].includes(expected)) throw Error('Explicit history state required');
  const names = manifest.files.map(x=>x.file);
  const versions = names.map(x=>typeof x === 'string' ? x.slice(0,14) : '');
  if (manifest.files.some(x=>!x || typeof x.file !== 'string' || !/^\d{14}_[a-z0-9_]+\.sql$/.test(x.file) || !/^[a-f0-9]{40}$/.test(x.blob)) ||
      new Set(versions).size !== versions.length || names.some((n,i)=>i>0 && names[i-1]>=n)) throw Error('Invalid or unordered reviewed files');
  const actual = fs.readdirSync(directory, {withFileTypes:true}).filter(x=>/\.sql$/i.test(x.name));
  if (actual.some(x=>!x.isFile()) || JSON.stringify(actual.map(x=>x.name).sort())!==JSON.stringify(names)) throw Error('Migration file inventory mismatch');
  for (const entry of manifest.files) {
    if (gitBlob(fs.readFileSync(path.join(directory,entry.file)))!==entry.blob) throw Error('Migration file identity mismatch');
  }
  if (!Array.isArray(history) || history.some(v=>typeof v!=='string'||!/^\d{14}$/.test(v)) || new Set(history).size!==history.length) throw Error('Invalid history inventory');
  const intended=expected==='legacy-empty'?[]:versions;
  if(JSON.stringify([...history].sort())!==JSON.stringify(intended)) throw Error('Migration history mismatch; do not repair or apply automatically');
  return {reviewedFiles:names.length, recordedVersions:history.length, expected, sourceCommit:manifest.sourceCommit, authorizedToApply:false};
}
if(require.main===module){
  try{
    if(process.argv.length!==4) throw Error('Usage: node verify-reviewed-migrations.cjs <legacy-empty|candidate-complete> <history.json>');
    const result=verify(JSON.parse(fs.readFileSync(path.join(__dirname,'reviewed-migration-manifest.json'),'utf8')),path.join(__dirname,'../migrations'),JSON.parse(fs.readFileSync(process.argv[3],'utf8')),process.argv[2]);
    console.log(JSON.stringify(result));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={verify,gitBlob};
