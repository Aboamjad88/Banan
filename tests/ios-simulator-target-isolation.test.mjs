import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const eas = JSON.parse(await readFile(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

function verifySimulatorIsolation(config) {
  const profiles = config.build ?? {};
  const preview = profiles.preview;
  const simulator = profiles.simulator;
  assert.ok(preview && simulator, 'preview and simulator profiles are required');
  assert.equal(simulator.extends, 'preview', 'simulator must inherit the reviewed staging profile');
  assert.notEqual(preview.ios?.simulator, true, 'device preview must not silently target the simulator');
  assert.equal(simulator.ios?.simulator, true, 'simulator profile must build for an iOS simulator');
  assert.equal(simulator.environment ?? preview.environment, 'preview', 'simulator must use the preview environment');
  assert.equal(simulator.channel ?? preview.channel, 'banana-test-preview', 'simulator must use the Banana-Test update channel');
  assert.equal(simulator.distribution ?? preview.distribution, 'internal', 'simulator must not use store distribution');
  assert.notEqual(simulator.ios?.enterpriseProvisioning, 'universal', 'simulator must not enable enterprise provisioning');
}

test('iOS simulator build remains isolated from device and production profiles', () => {
  verifySimulatorIsolation(eas);
});

test('regression: reject simulator builds targeting physical devices or store distribution', () => {
  for (const mutate of [
    (c) => { c.build.simulator.ios.simulator = false; },
    (c) => { delete c.build.simulator.ios.simulator; },
    (c) => { c.build.preview.ios.simulator = true; },
    (c) => { c.build.simulator.distribution = 'store'; },
    (c) => { c.build.simulator.channel = 'production'; },
    (c) => { c.build.simulator.environment = 'production'; },
    (c) => { c.build.simulator.extends = 'production'; },
    (c) => { c.build.simulator.ios.enterpriseProvisioning = 'universal'; },
  ]) {
    const changed = structuredClone(eas);
    mutate(changed);
    assert.throws(() => verifySimulatorIsolation(changed));
  }
});
