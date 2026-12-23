import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const worksheet = read('docs/store-privacy-disclosures.md');
const manifest = JSON.parse(read('mobile/config/ios-privacy-manifest.json'));
const section = worksheet.split('## Apple form answers to review\n')[1].split('## Answers to confirm\n')[0];
const rows = section.split('\n').filter(line => line.startsWith('| ') && line.includes('NSPrivacyCollectedDataType'));

test('proposed Apple form rows match the provisional native manifest', () => {
  const entries = manifest.NSPrivacyCollectedDataTypes;
  assert.equal(rows.length, entries.length);
  const seen = new Set();
  for (const line of rows) {
    const [, label, type, purpose, linked, tracking] = line.split('|').map(part => part.trim());
    const entry = entries.find(item => item.NSPrivacyCollectedDataType === type);
    assert.ok(label && entry, type);
    assert.ok(!seen.has(type), type);
    seen.add(type);
    assert.equal(purpose, 'App Functionality');
    assert.deepEqual(entry.NSPrivacyCollectedDataTypePurposes, ['NSPrivacyCollectedDataTypePurposeAppFunctionality']);
    assert.equal(linked, entry.NSPrivacyCollectedDataTypeLinked ? 'Yes' : 'No');
    assert.equal(tracking, entry.NSPrivacyCollectedDataTypeTracking ? 'Yes' : 'No');
  }
  assert.equal(manifest.NSPrivacyTracking, false);
});

test('worksheet leaves location, optional phone and final owner approval open', () => {
  for (const item of ['Coarse', 'Phone Number', 'provider logging', 'owner approval']) {
    assert.ok(section.includes(item), item);
  }
  assert.match(section, /provisional/);
  assert.equal(JSON.parse(read('release/ios-app-store-draft.json')).appPrivacyDeclarationsCompleted, false);
});
