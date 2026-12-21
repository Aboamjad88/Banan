import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../mobile/src/app/sell.jsx', import.meta.url), 'utf8');

test('new listings require a deliberate category rather than defaulting to Electronics', () => {
  assert.match(source, /const \[category, setCategory\] = useState\(''\)/);
  assert.match(source, /!category && <Text style=\{styles\.hint\}>Choose a category/);
  assert.match(source, /onPress=\{\(\) => setCategory\(name\)\}/);
});

test('missing category stops posting before an upload or backend mutation', () => {
  const save = source.slice(source.indexOf('async function save()'), source.indexOf('const formLocked'));
  const guard = save.indexOf('if (!category)');
  assert.ok(guard >= 0);
  assert.match(save.slice(guard, save.indexOf('const input')), /setStatus\('Choose a category[^']*'\);\s*return;/);
  assert.ok(guard < save.indexOf('const input'));
  assert.ok(guard < save.indexOf('await updateOwnedListing'));
  assert.ok(guard < save.indexOf('await postListing'));
});

test('editing loads the saved category; unknown future categories are not silently replaced', () => {
  assert.match(source, /setCategory\(data\.category\);\s*setReady\(true\);/);
  assert.match(source, /const input = \{[^\n]+city, category \}/);
});
