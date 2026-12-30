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

test('Somali safety and saved-list labels use the reviewed wording', async () => {
  const { somali } = await import('../src/translations.js');
  assert.equal(somali['Save Money. Make Money.'], 'Lacag kaydso. Lacag kasbo.');
  assert.equal(somali['Remove from saved'], 'Ka saar liiska kaydsan');
  assert.equal(somali['Meet safely'], 'Si nabad ah u kulan');
  assert.match(somali['Choose a busy, well-lit public place, preferably during daylight. A shop or supermarket entrance can be a good option.'], /goob dadweyne/);
});
