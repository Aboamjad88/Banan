const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const text = fs.readFileSync(path.join(__dirname, 'with-ios-notice-review.cjs'), 'utf8');
const notice = require('./notices/ios-third-party-notices-distribution.json').text;
const valid = {
  BANANA_IOS_PRODUCTION_PREFLIGHT: 'true', CI: '1', EXPO_OFFLINE: '1',
  EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_SUPABASE_URL: 'https://banana-offline-production.invalid',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_offline_validation',
};
function fixture(env, run) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'banana-notice-'));
  try {
    const projectName = 'BananaMarketplace';
    const platformProjectRoot = path.join(tmp, 'ios');
    const projectDir = path.join(platformProjectRoot, projectName);
    fs.mkdirSync(projectDir, { recursive: true });
    fs.mkdirSync(path.join(tmp, 'config', 'notices'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'config', 'notices', 'ios-third-party-notices-distribution.json'), JSON.stringify({ text: notice }));
    let projectText = '';
    let links = 0;
    const cfg = {
      modRequest: { projectRoot: tmp, platformProjectRoot },
      modResults: { writeSync: () => projectText },
    };
    const module = { exports: {} };
    const mockExpo = {
      withXcodeProject(config, mod) { return { config, mod }; },
      IOSConfig: { XcodeUtils: {
        getProjectName() { return projectName; },
        addResourceFileToGroup({ project }) { links++; return project; },
      } },
    };
    vm.runInNewContext(text, { module, require: id => id === 'expo/config-plugins' ? mockExpo : require(id), process: { env }, Buffer });
    const invoke = () => module.exports(require('../app.json').expo).mod(cfg);
    run({ invoke, projectDir, tmp, getLinks: () => links, setProjectText: v => { projectText = v; } });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
test('offline production preflight writes exact distribution notice and links once', () => fixture(valid, f => {
  f.invoke();
  assert.deepEqual(fs.readFileSync(path.join(f.projectDir, 'ThirdPartyNotices.txt')), Buffer.from(notice));
  assert.equal(f.getLinks(), 1);
}));
test('normal config rejects stale production file and stale legacy project reference', () => fixture({}, f => {
  const stale = path.join(f.projectDir, 'ThirdPartyNotices.txt');
  fs.writeFileSync(stale, 'stale');
  assert.throws(f.invoke, /Production notice residue/);
  fs.unlinkSync(stale);
  f.setProjectText('ThirdPartyNotices-REVIEW-ONLY.txt');
  assert.throws(f.invoke, /Production notice residue/);
}));
test('locked preflight rejects legacy resource and modified notice', () => fixture(valid, f => {
  const stale = path.join(f.projectDir, 'ThirdPartyNotices-REVIEW-ONLY.txt');
  fs.writeFileSync(stale, 'stale');
  assert.throws(f.invoke, /Legacy review-only notice residue/);
  fs.unlinkSync(stale);
  fs.writeFileSync(path.join(f.tmp, 'config/notices/ios-third-party-notices-distribution.json'), JSON.stringify({ text: 'tampered' }));
  assert.throws(f.invoke, /notice bytes changed/);
}));
test('preflight flag cannot enable signed EAS use or real backend', () => {
  fixture({ ...valid, EAS_BUILD: 'true' }, f => assert.throws(f.invoke, /locked offline iOS preflight/));
  fixture({ ...valid, EXPO_PUBLIC_SUPABASE_URL: 'https://example.com' }, f => assert.throws(f.invoke, /locked offline iOS preflight/));
});

test('authorized production worker writes identical native notice', { skip: !process.env.BANANA_VERIFY_PRODUCTION_PUBLISHABLE_KEY }, () => fixture({
  BANANA_PRODUCTION_TARGET: 'true', EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production', EAS_BUILD_PLATFORM: 'ios',
  EAS_BUILD_PROJECT_ID: '0b642f87-9adb-4b60-a27d-0a4ac543adbb',
  EXPO_PUBLIC_SUPABASE_URL: 'https://htmxeutnqgrzzrwchbpp.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.BANANA_VERIFY_PRODUCTION_PUBLISHABLE_KEY,
}, f => {
  f.invoke();
  assert.deepEqual(fs.readFileSync(path.join(f.projectDir, 'ThirdPartyNotices.txt')), Buffer.from(notice));
  assert.equal(f.getLinks(), 1);
}));
