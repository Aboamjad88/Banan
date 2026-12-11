import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

function step(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp('^\\s*- name: ' + escaped + '\\s*$', 'm').exec(workflow);
  assert.ok(match, 'Missing staging step: ' + name);
  return match.index;
}

test('Expo SDK dependency compatibility is checked after install and before export or paid build', () => {
  const install = step('Install dependencies');
  const compatibility = step('Check Expo SDK dependency compatibility before cloud build');
  const exportStep = step('Verify Android JavaScript bundle before cloud build');
  const build = step('Start internal Android preview build (manual trigger only)');
  assert.ok(install < compatibility && compatibility < exportStep && exportStep < build);
  const section = workflow.slice(compatibility, exportStep);
  assert.match(section, /run: npx expo install --check(?:\\n|$)/);
  assert.doesNotMatch(section, /--fix|--force|--yes|\\bnpm install\\b/);
});
