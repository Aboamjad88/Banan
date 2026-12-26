// Review-only resource packaging. Never distribute this provisional notice.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { withXcodeProject, IOSConfig } = require('expo/config-plugins');

const FILE = 'ios-third-party-notices-candidate.txt';
const SHA256 = '434a25425d1109c1914e113c9c04f76c407eed10ce6dc58275d46849838f52be';
const RESOURCE = 'ThirdPartyNotices-REVIEW-ONLY.txt';

module.exports = function withIosNoticeReview(config) {
  // app.config.js independently enforces the offline production preflight
  // gate. Do not package the review candidate for staging or signed builds.
  if (process.env.BANANA_IOS_PRODUCTION_PREFLIGHT !== 'true') {
    // A developer may reuse a generated ios/ directory. Reject it if it
    // still contains the draft rather than allowing accidental distribution.
    return withXcodeProject(config, cfg => {
      const { projectRoot, platformProjectRoot } = cfg.modRequest;
      const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
      if (fs.existsSync(path.join(platformProjectRoot, projectName, RESOURCE)) ||
          cfg.modResults.writeSync().includes(RESOURCE)) {
        throw new Error('Review-only notice residue: regenerate the iOS project cleanly');
      }
      return cfg;
    });
  }
  const env = process.env;
  if (env.CI !== '1' || env.EXPO_OFFLINE !== '1' ||
      env.EAS_BUILD_PROFILE !== 'production' || env.EAS_BUILD ||
      env.EAS_BUILD_PLATFORM || env.EXPO_PUBLIC_SUPABASE_URL !== 'https://banana-offline-production.invalid' ||
      env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY !== 'sb_publishable_offline_validation' ||
      config.ios?.bundleIdentifier !== 'com.bananamarketplace.app') {
    throw new Error('Third-party notice review requires the locked offline iOS preflight');
  }
  return withXcodeProject(config, cfg => {
    const { projectRoot, platformProjectRoot } = cfg.modRequest;
    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
    const source = fs.readFileSync(path.join(projectRoot, 'config', 'notices', FILE));
    if (crypto.createHash('sha256').update(source).digest('hex') !== SHA256) {
      throw new Error('Third-party notice review bytes changed');
    }
    const relative = path.join(projectName, RESOURCE);
    const dest = path.join(platformProjectRoot, relative);
    fs.writeFileSync(dest, source);
    cfg.modResults = IOSConfig.XcodeUtils.addResourceFileToGroup({
      filepath: relative,
      groupName: projectName,
      project: cfg.modResults,
      isBuildFile: true,
      verbose: true,
    });
    return cfg;
  });
};
