import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const eas = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

function ancestry(name) {
  const names = [];
  const seen = new Set();
  let current = name;
  while (current) {
    assert.ok(Object.hasOwn(eas.build, current), `Unknown inherited EAS profile: ${current}`);
    assert.ok(!seen.has(current), `Circular EAS profile inheritance: ${current}`);
    seen.add(current);
    names.push(current);
    current = eas.build[current].extends;
  }
  return names;
}

test('preview build must never inherit a production profile, even when settings are overridden', () => {
  for (const name of ['preview', 'simulator']) {
    for (const ancestor of ancestry(name)) {
      assert.notEqual(ancestor, 'production', `${name} inherits production`);
      assert.notEqual(eas.build[ancestor].environment, 'production', `${name} inherits production environment from ${ancestor}`);
      assert.notEqual(eas.build[ancestor].channel, 'production', `${name} inherits production update channel from ${ancestor}`);
    }
  }
});

test('production build must never inherit preview or internal-distribution profiles', () => {
  for (const ancestor of ancestry('production')) {
    assert.notEqual(ancestor, 'preview');
    assert.notEqual(ancestor, 'simulator');
    assert.notEqual(eas.build[ancestor].environment, 'preview', `production inherits preview environment from ${ancestor}`);
    assert.notEqual(eas.build[ancestor].distribution, 'internal', `production inherits internal distribution from ${ancestor}`);
  }
});
