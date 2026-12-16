// Verify the previously approved APK using output from Android SDK build-tools.
// This verifier is deliberately pinned to one immutable staging artifact.
const fs = require('node:fs');
const { createHash } = require('node:crypto');

const APK_SHA256 = '5a2f435991de9992bd82387c224d3d89f658e34d84fd70f1c83f1ada5c7e7179';
const CERT_SHA256 = 'b3af97f9a2fedecc4721abf0f85258530b87be220ac9b3a51431e762a9b6b54d';
const PACKAGE = 'com.bananamarketplace.app.staging';
const PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.READ_EXTERNAL_STORAGE maxSdkVersion=32',
  'android.permission.USE_BIOMETRIC',
  'android.permission.USE_FINGERPRINT',
  'android.permission.VIBRATE',
  PACKAGE + '.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
].sort();

function requireMatch(condition, message) {
  if (!condition) throw new Error(message);
}

function verifyEvidence({ sha256, signer, manifest, permissions, badging }) {
  requireMatch(sha256 === APK_SHA256, 'Unexpected APK checksum');
  requireMatch(/^Verifies\s*$/m.test(signer), 'APK signature did not verify');
  requireMatch(/^Verified using v2 scheme .*: true\s*$/m.test(signer), 'APK v2 signature missing');
  requireMatch(/^Number of signers: 1\s*$/m.test(signer), 'Unexpected signer count');
  const certs = [...signer.matchAll(/^(?:Signer #1|V2 Signer:) certificate SHA-256 digest:\s*([a-f0-9]{64})\s*$/gmi)]
    .map(m => m[1].toLowerCase());
  requireMatch(certs.length > 0 && certs.every(cert => cert === CERT_SHA256), 'Unexpected signing certificate');
  requireMatch(badging.includes("package: name='" + PACKAGE + "'"), 'Unexpected package');
  for (const flag of ['allowBackup', 'usesCleartextTraffic']) {
    const line = manifest.split('\n').find(l => l.includes('android:' + flag + '('));
    requireMatch(line && /\(type 0x12\)0x0\s*$/.test(line), 'Unsafe or missing ' + flag);
  }
  for (const flag of ['debuggable', 'testOnly']) {
    const line = manifest.split('\n').find(l => l.includes('android:' + flag + '('));
    requireMatch(!line || /\(type 0x12\)0x0\s*$/.test(line), 'Unsafe ' + flag);
  }
  const actual = permissions.split('\n').filter(l => l.startsWith('uses-permission')).map(l => {
    const m = l.match(/^uses-permission: name='([^']+)'(?: maxSdkVersion='(\d+)')?\s*$/);
    requireMatch(m, 'Unrecognized permission declaration');
    return m[1] + (m[2] ? ' maxSdkVersion=' + m[2] : '');
  }).sort();
  requireMatch(JSON.stringify(actual) === JSON.stringify(PERMISSIONS), 'Unexpected permission set');
  return true;
}

if (require.main === module) {
  const [apk, signer, manifest, permissions, badging] = process.argv.slice(2);
  requireMatch(Boolean(apk && signer && manifest && permissions && badging), 'Expected APK and SDK evidence paths');
  const read = path => fs.readFileSync(path, 'utf8');
  verifyEvidence({
    sha256: createHash('sha256').update(fs.readFileSync(apk)).digest('hex'),
    signer: read(signer), manifest: read(manifest), permissions: read(permissions), badging: read(badging),
  });
  console.log('Pinned staging APK checksum, signer, permissions and manifest verified.');
}

module.exports = { verifyEvidence };
