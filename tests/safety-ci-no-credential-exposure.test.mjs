import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/banana-safety-tests.yml', import.meta.url), 'utf8');

test('untrusted pull request CI cannot access Expo or Supabase deployment credentials', () => {
  assert.match(workflow, /\npermissions:\s*\n\s+contents: read\s*\n/);
  assert.doesNotMatch(workflow, /secrets\.|vars\.|EXPO_TOKEN|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_ACCESS_TOKEN/);
  assert.doesNotMatch(workflow, /pull_request_target:|workflow_run:|repository_dispatch:/);
  assert.match(workflow, /persist-credentials: false/);
});

test('safety CI does not upload exported marketplace bundles or trigger releases', () => {
  assert.doesNotMatch(workflow, /actions\/upload-artifact|actions\/download-artifact|gh release|eas build|eas submit|expo publish|npm publish/);
  assert.match(workflow, /expo export --platform android/);
  assert.match(workflow, /EXPO_NO_TELEMETRY: '1'/);
});
