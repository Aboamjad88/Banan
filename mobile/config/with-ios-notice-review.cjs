// Distribution-form notice packaging; the production signing interlock is independent.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { withXcodeProject, IOSConfig } = require('expo/config-plugins');
const { authorizeIosProduction, productionRequested } = require('./ios-production-authorization.cjs');

const FILE = 'ios-third-party-notices-distribution.json';
const SHA256 = 'a0c7f0ed78a8e890cc73d41303c3cbf5efe13fe87a8d22f2297518efa8aa633d';
const RESOURCE = 'ThirdPartyNotices.txt';
const LEGACY_RESOURCE = 'ThirdPartyNotices-REVIEW-ONLY.txt';

module.exports = function withIosNoticeReview(config) {
  // Both paths are independently guarded; staging never gets the native
  // production notice resource.
  const env = process.env;
  const preflight = env.BANANA_IOS_PRODUCTION_PREFLIGHT === 'true';
  const production = !preflight && productionRequested(env);
  if (!preflight && !production) {
    // A developer may reuse a generated ios/ directory. Reject it if it
    // still contains the draft rather than allowing accidental distribution.
    return withXcodeProject(config, cfg => {
      const { projectRoot, platformProjectRoot } = cfg.modRequest;
      const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
      if ([RESOURCE, LEGACY_RESOURCE].some(name =>
        fs.existsSync(path.join(platformProjectRoot, projectName, name)) ||
        cfg.modResults.writeSync().includes(name))) {
        throw new Error('Production notice residue: regenerate the iOS project cleanly');
      }
      return cfg;
    });
  }
  if (production) authorizeIosProduction(env, config);
  if (preflight && (env.CI !== '1' || env.EXPO_OFFLINE !== '1' ||
      env.EAS_BUILD_PROFILE !== 'production' || env.EAS_BUILD ||
      env.EAS_BUILD_PLATFORM || env.EXPO_PUBLIC_SUPABASE_URL !== 'https://banana-offline-production.invalid' ||
      env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY !== 'sb_publishable_offline_validation' ||
      config.ios?.bundleIdentifier !== 'com.bananamarketplace.app')) {
    throw new Error('Third-party notice review requires the locked offline iOS preflight');
  }
  return withXcodeProject(config, cfg => {
    const { projectRoot, platformProjectRoot } = cfg.modRequest;
    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
    if (fs.existsSync(path.join(platformProjectRoot, projectName, LEGACY_RESOURCE)) ||
        cfg.modResults.writeSync().includes(LEGACY_RESOURCE)) {
      throw new Error('Legacy review-only notice residue: regenerate the iOS project cleanly');
    }
    const source = Buffer.from(JSON.parse(fs.readFileSync(path.join(projectRoot, 'config', 'notices', FILE), 'utf8')).text, 'utf8');
    if (crypto.createHash('sha256').update(source).digest('hex') !== SHA256) {
      throw new Error('Third-party distribution notice bytes changed');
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
