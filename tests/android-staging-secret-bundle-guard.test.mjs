import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('staging Android build rejects Supabase secret markers in exported bundle before cloud build', () => {
  const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const exportIndex = workflow.indexOf('npx expo export --platform android');
  const guardIndex = workflow.indexOf('Reject Supabase secret keys in exported Android bundle');
  const buildIndex = workflow.indexOf('eas-cli@16.28.0 build --platform android');
  assert.ok(exportIndex >= 0 && guardIndex > exportIndex && buildIndex > guardIndex,
    'Secret scan must run after bundle export and before any cloud build');
  const guard = workflow.slice(guardIndex, workflow.indexOf('      - name:', guardIndex + 10));
  assert.match(guard, /test -d \/tmp\/banana-staging-android-export/);
  const pattern = guard.match(/grep -R -a -E -q -- '([^']+)'/)[1];
  const scan = input => new RegExp(pattern).test(input) ? 0 : 1;
  assert.equal(scan('\0sb_secret__createBindinget Nativ'), 1, 'Hermes SDK prefix alone is harmless');
  assert.equal(scan('\0sb_secret_' + 'aB9-_'.repeat(8) + '\0'), 0, 'detect embedded secret key material');
  assert.ok(guard.includes('if [ "$result" -ne 1 ]'), 'scan errors must block the build');
  assert.match(guard, /exit 1/);
  assert.doesNotMatch(guard, /\$\{\{\s*secrets\./, 'Never expose GitHub secrets to the exported bundle scan');
});
