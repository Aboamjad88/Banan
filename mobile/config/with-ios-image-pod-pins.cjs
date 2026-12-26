// Write explicit CocoaPods constraints into the generated iOS Podfile.
// Expo's extraPods properties were generated but not enforced in a clean install.
const pins = Object.freeze({
  SDWebImage: '5.21.6',
  SDWebImageWebPCoder: '0.15.0',
  libwebp: '1.6.0',
});
const begin = '# BEGIN Banana image pod pins';
const end = '# END Banana image pod pins';

function pinImagePods(contents) {
  const anchor = /^([ \t]+)use_expo_modules![ \t]*$/gm;
  const matches = [...contents.matchAll(anchor)];
  if (matches.length !== 1) throw new Error('Expected exactly one iOS use_expo_modules! anchor');
  const indent = matches[0][1];
  const block = [begin, ...Object.entries(pins).map(([name, version]) =>
    `pod '${name}', '= ${version}'`), end].map(line => indent + line).join('\n') + '\n';
  const starts = contents.split(begin).length - 1;
  const ends = contents.split(end).length - 1;
  if (starts || ends) {
    if (starts !== 1 || ends !== 1 || !contents.includes(block + matches[0][0])) {
      throw new Error('Existing image pod pins are inconsistent; regenerate the native project');
    }
    return contents;
  }
  for (const name of Object.keys(pins)) {
    if (new RegExp(`^\\s*pod\\s+['"]${name}['"]`, 'm').test(contents)) {
      throw new Error(`Conflicting existing declaration for ${name}`);
    }
  }
  return contents.replace(anchor, match => block + match);
}

module.exports = function withIosImagePodPins(config) {
  const { withPodfile } = require('expo/config-plugins');
  return withPodfile(config, cfg => {
    cfg.modResults.contents = pinImagePods(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.pinImagePods = pinImagePods;
