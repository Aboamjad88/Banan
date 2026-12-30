const { test } = require('node:test');
const assert = require('node:assert/strict');

test('Somali interface translations cover key flows', async () => {
  const { somali } = await import('../src/translations.js');
  for (const key of ['Browse listings', 'Message seller', 'Marketplace rules',
    'Accept and continue', 'Sign in', 'Meet safely', 'Report listing', 'Language']) {
    assert.equal(typeof somali[key], 'string', key);
    assert.notEqual(somali[key], key, key);
  }
});

test('translations contain no empty values', async () => {
  const { somali } = await import('../src/translations.js');
  for (const [key, value] of Object.entries(somali)) {
    assert.ok(key.trim() && value.trim());
  }
});
