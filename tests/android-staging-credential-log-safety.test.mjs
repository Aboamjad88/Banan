import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('staging build never enables shell tracing around Expo or Supabase credentials', () => {
  assert.doesNotMatch(workflow, /(?:^|\n)\s*(?:set\s+[-+]x|set\s+-o\s+xtrace|bash\s+-x\b)/m);
  assert.doesNotMatch(workflow, /(?:^|\n)\s*(?:env|printenv)\s*(?:\n|$)/m);
});

test('staging build does not print credential-bearing variables or GitHub contexts', () => {
  assert.doesNotMatch(workflow, /(?:echo|printf|cat)\s+[^\n]*(?:\$(?:\{)?(?:EXPO_TOKEN|STAGING_SUPABASE_PUBLISHABLE_KEY|PRODUCTION_SUPABASE_PUBLISHABLE_KEY)|toJSON\(secrets\)|toJSON\(vars\))/i);
  assert.doesNotMatch(workflow, /(?:echo|printf)\s+[^\n]*\$\{\{\s*secrets\./i);
});

test('cloud build is not permitted to auto-submit or print the entire environment', () => {
  assert.doesNotMatch(workflow, /--auto-submit|eas submit|expo publish|npm publish/);
  assert.doesNotMatch(workflow, /(?:^|\n)\s*(?:export\s+-p|declare\s+-xp)\b/m);
});
