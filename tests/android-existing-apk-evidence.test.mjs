import test from 'node:test';
import assert from 'node:assert/strict';
import verifier from '../mobile/scripts/verify-existing-apk-evidence.cjs';

const valid = () => ({
  sha256: '5a2f435991de9992bd82387c224d3d89f658e34d84fd70f1c83f1ada5c7e7179',
  signer: [
    'Verifies',
    'Verified using v2 scheme (APK Signature Scheme v2): true',
    'Number of signers: 1',
    'Signer #1 certificate SHA-256 digest: b3af97f9a2fedecc4721abf0f85258530b87be220ac9b3a51431e762a9b6b54d',
  ].join('\n'),
  manifest: [
    'A: android:allowBackup(0x01010280)=(type 0x12)0x0',
    'A: android:usesCleartextTraffic(0x010104ec)=(type 0x12)0x0',
  ].join('\n'),
  permissions: [
    "uses-permission: name='android.permission.INTERNET'",
    "uses-permission: name='android.permission.READ_EXTERNAL_STORAGE' maxSdkVersion='32'",
    "uses-permission: name='android.permission.USE_BIOMETRIC'",
    "uses-permission: name='android.permission.USE_FINGERPRINT'",
    "uses-permission: name='android.permission.VIBRATE'",
    "uses-permission: name='com.bananamarketplace.app.staging.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'",
  ].join('\n'),
  badging: "package: name='com.bananamarketplace.app.staging'",
});

test('accepts pinned staging APK evidence', () => assert.equal(verifier.verifyEvidence(valid()), true));

for (const [name, mutate] of [
  ['checksum', e => { e.sha256 = '0'.repeat(64); }],
  ['signature', e => { e.signer = e.signer.replace(': true', ': false'); }],
  ['signer count', e => { e.signer = e.signer.replace('signers: 1', 'signers: 2'); }],
  ['certificate', e => { e.signer = e.signer.replace('b3af97', '000000'); }],
  ['package', e => { e.badging = "package: name='com.bananamarketplace.app'"; }],
  ['backup', e => { e.manifest = e.manifest.replace('0x0\n', '0xffffffff\n'); }],
  ['cleartext', e => { e.manifest = e.manifest.replace(/(usesCleartextTraffic.*)0x0$/, '$10xffffffff'); }],
  ['missing flag', e => { e.manifest = ''; }],
  ['debugging', e => { e.manifest += '\nA: android:debuggable(0x0101000f)=(type 0x12)0xffffffff'; }],
  ['sensitive permission', e => { e.permissions += "\nuses-permission: name='android.permission.CAMERA'"; }],
  ['legacy storage scope', e => { e.permissions = e.permissions.replace("maxSdkVersion='32'", "maxSdkVersion='35'"); }],
]) {
  test('rejects changed ' + name, () => {
    const evidence = valid();
    mutate(evidence);
    assert.throws(() => verifier.verifyEvidence(evidence));
  });
}
