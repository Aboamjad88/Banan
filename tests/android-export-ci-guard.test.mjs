import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../.github/workflows/banana-safety-tests.yml', import.meta.url), 'utf8');

function jobSteps(source) {
  const start = source.indexOf('  unit-tests:');
  assert.notEqual(start, -1, 'unit-tests job must exist');
  return source.slice(start);
}

test('Android bundle export stays after dependency, type, and lint gates', () => {
  const steps = jobSteps(workflow);
  const required = [
    'run: node --test tests/*.test.mjs',
    'run: npm ci',
    'run: npm run typecheck',
    'run: npm run lint',
    'run: npx expo export --platform android --output-dir /tmp/banana-android-export',
  ];
  const offsets = required.map((step) => steps.indexOf(step));
  assert.ok(offsets.every((offset) => offset >= 0), 'all safety gates and Android export must remain');
  assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b), 'gates must precede Android export');
});

test('Android export remains a local non-publishing check', () => {
  const steps = jobSteps(workflow);
  assert.match(steps, /npx expo export --platform android --output-dir \/tmp\/banana-android-export/);
  assert.doesNotMatch(steps, /\beas\s+(build|submit|update)\b|\bexpo\s+publish\b/);
  assert.match(workflow, /permissions:\s*\n\s*contents: read/);
  assert.match(workflow, /persist-credentials: false/);
});
