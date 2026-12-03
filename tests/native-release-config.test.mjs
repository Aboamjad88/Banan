import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const load = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));

test('preview mobile builds remain internal and isolated from production', async () => {
  const eas = await load('mobile/eas.json');
  const preview = eas.build.preview;
  assert.equal(preview.distribution, 'internal');
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.android.buildType, 'apk');
  assert.notEqual(preview.environment, eas.build.production.environment);
  assert.equal(eas.build.production.environment, 'production');
  assert.equal(eas.build.production.android.buildType, 'app-bundle');
  for (const [name, profile] of Object.entries(eas.build)) {
    assert.notEqual(profile.autoSubmit, true, name + ' must not auto-submit');
  }
});

test('native app uses stable iOS and Android identities and bundled icon', async () => {
  const app = (await load('mobile/app.json')).expo;
  assert.ok(app.platforms.includes('ios'));
  assert.ok(app.platforms.includes('android'));
  assert.match(app.ios.bundleIdentifier, /^[a-zA-Z][\w-]*(?:\.[a-zA-Z][\w-]*)+$/);
  assert.match(app.android.package, /^[a-zA-Z][\w-]*(?:\.[a-zA-Z][\w-]*)+$/);
  assert.ok(app.icon.startsWith('./assets/'));
  const icon = await readFile(new URL('mobile/' + app.icon.slice(2), root));
  assert.equal(icon.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
});
