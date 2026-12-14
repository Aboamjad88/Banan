import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('staging build rejects leaked legacy service-role JWTs in exported Android assets', () => {
  assert.match(workflow, /Reject legacy Supabase service-role JWTs in exported Android bundle/);
  assert.match(workflow, /service_role/);
  assert.match(workflow, /\/tmp\/banana-staging-android-export/);
  const scan = workflow.split('- name: Reject legacy Supabase service-role JWTs in exported Android bundle')[1]
    ?.split('\n      - name: ')[0];
  assert.ok(scan, 'legacy service-role JWT scan must exist');
  assert.match(scan, /exit 1/);
  assert.match(scan, /grep -R/);
});
