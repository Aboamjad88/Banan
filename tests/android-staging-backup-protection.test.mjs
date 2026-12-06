import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
const app = JSON.parse(readFileSync(new URL('../mobile/app.json', import.meta.url), 'utf8')).expo;

test('Android staging rejects enabling backup of marketplace user data', () => {
  assert.equal(app.android?.allowBackup, false, 'Android backups must remain disabled');
  const identity = workflow.indexOf('      - name: Verify Expo project and Android package identity before cloud build');
  const backupGuard = workflow.indexOf('assert.equal(app.android?.allowBackup, false');
  const build = workflow.indexOf('      - name: Start internal Android preview build (manual trigger only)');
  assert.ok(identity >= 0 && backupGuard > identity && backupGuard < build,
    'Fail-closed backup protection check must run before any cloud build');
});
