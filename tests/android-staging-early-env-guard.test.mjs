import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('local Expo env files are rejected before dependency installation and Android export', () => {
  const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const guard = workflow.indexOf('      - name: Reject local Expo environment files before dependency install or export');
  const install = workflow.indexOf('      - name: Install dependencies');
  const exportStep = workflow.indexOf('      - name: Verify Android JavaScript bundle before cloud build');
  const build = workflow.indexOf('      - name: Start internal Android preview build');
  assert.ok(guard >= 0 && guard < install && install < exportStep && exportStep < build,
    'Local env-file rejection must precede install, export and cloud build');
  const script = workflow.slice(guard, install);
  for (const file of ['.env', '.env.local', '.env.production', '.env.production.local', '.env.development', '.env.development.local', '.env.test', '.env.test.local', '.env.preview', '.env.preview.local']) {
    assert.ok(script.includes("'"+file+"'"), 'Missing local env-file rejection: ' + file);
  }
  assert.match(script, /fs\.existsSync\(filename\)/);
  assert.match(script, /throw new Error/);
});
