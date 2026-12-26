import assert from 'node:assert/strict';
import { test } from 'node:test';
import plugin from '../mobile/config/with-ios-image-pod-pins.cjs';
const { pinImagePods } = plugin;
const template = "target 'BananaMarketplace' do\n  use_expo_modules!\n  use_react_native!\nend\n";
test('inserts exact pod requirements before autolinking', () => {
  const output = pinImagePods(template);
  for (const line of ["pod 'SDWebImage', '= 5.21.6'", "pod 'SDWebImageWebPCoder', '= 0.15.0'", "pod 'libwebp', '= 1.6.0'"]) {
    assert.ok(output.includes(line)); assert.ok(output.indexOf(line) < output.indexOf('use_expo_modules!'));
  }
});
test('idempotent', () => assert.equal(pinImagePods(pinImagePods(template)), pinImagePods(template)));
test('rejects missing or duplicate anchor', () => {
  assert.throws(() => pinImagePods(''), /exactly one/);
  assert.throws(() => pinImagePods(template + template), /exactly one/);
});
test('rejects modified previous pin', () => assert.throws(() => pinImagePods(pinImagePods(template).replace('5.21.6', '5.21.7')), /inconsistent/));
test('rejects conflicting unmarked pins', () => assert.throws(() => pinImagePods(template.replace('  use_expo_modules!', "  pod 'SDWebImage', '5.21.7'\n  use_expo_modules!")), /Conflicting/));
