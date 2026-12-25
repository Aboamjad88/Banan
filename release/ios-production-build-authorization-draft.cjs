// REVIEW ONLY: this helper is deliberately NOT connected to app.config.js.
// The existing hard lock remains. A separately approved final release commit,
// reviewed policy/manifest, and operator-controlled EAS authorization are needed
// before integration. This validates inputs; it does not establish legal review,
// verify a provider billing balance, or start a build.
'use strict';
const { createHash, timingSafeEqual } = require('node:crypto');
const { execFileSync } = require('node:child_process');

const BUNDLE = 'com.bananamarketplace.app';
const SCHEME = 'bananamarket';
const PROJECT = '0b642f87-9adb-4b60-a27d-0a4ac543adbb';
const STAGING = 'https://cfusfmmlvifkfjymhexo.supabase.co';
const HEX40 = /^[0-9a-f]{40}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const PROJECT_ORIGIN = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
const PUBLIC_KEY = /^sb_publishable_[A-Za-z0-9_-]+$/;

const fail = () => { throw new Error('Production iOS release authorization did not match'); };
const hash = value => createHash('sha256').update(value).digest('hex');
const equalsDigest = (actual, expected) =>
  typeof expected === 'string' && HEX64.test(expected) &&
  timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));

function validHttpsPage(url) {
  if (typeof url !== 'string') return false;
  try {
    const page = new URL(url);
    return page.protocol === 'https:' && Boolean(page.hostname) &&
      !page.username && !page.password && !page.search && !page.hash &&
      page.pathname !== '/' && !page.hostname.endsWith('.invalid') &&
      page.hostname !== 'localhost';
  } catch { return false; }
}

// Input approval must come from a reviewed immutable commit, NOT from a generic
// environment toggle. The reviewed SHA is supplied independently by the release
// operator as a production-scoped variable after review (no circular self-SHA).
function verifyReleaseInputs({ env, config, approval, finalManifestBytes, localGit }) {
  if (!approval || approval.schema !== 1 || approval.authorized !== true ||
      approval.legalReviewComplete !== true || approval.publicPoliciesVerified !== true ||
      approval.backendVerified !== true || approval.signingVerified !== true ||
      !HEX64.test(approval.policyTextSha256 || '') ||
      !PROJECT_ORIGIN.test(approval.backendOrigin || '') ||
      approval.backendOrigin === STAGING ||
      typeof approval.privacyPolicyUrl !== 'string' ||
      !validHttpsPage(approval.privacyPolicyUrl) ||
      !validHttpsPage(approval.termsUrl) || !validHttpsPage(approval.supportUrl) ||
      !validHttpsPage(approval.deletionUrl)) fail();
  if (!env || env.BANANA_PRODUCTION_TARGET !== 'true' ||
      env.BANANA_IOS_PRODUCTION_REQUEST !== 'true' ||
      env.BANANA_IOS_PRODUCTION_PREFLIGHT !== undefined ||
      env.BANANA_TESTFLIGHT_TARGET !== undefined ||
      env.BANANA_PLAY_INTERNAL_TARGET !== undefined ||
      env.EXPO_OFFLINE !== undefined || env.EAS_LOCAL_BUILD !== undefined ||
      ![undefined, 'false'].includes(env.EXPO_PUBLIC_PHONE_AUTH_ENABLED) ||
      !HEX40.test(env.BANANA_APPROVED_IOS_PRODUCTION_SHA || '')) fail();

  if (env.EAS_BUILD === 'true') {
    // Expo supplies these only in the cloud worker; require the exact iOS
    // profile, project and immutable SHA, not just a claimed local marker.
    if (env.EAS_BUILD_RUNNER !== 'eas-build' || env.EAS_BUILD_PLATFORM !== 'ios' ||
        env.EAS_BUILD_PROFILE !== 'production' ||
        env.EAS_BUILD_PROJECT_ID !== PROJECT ||
        env.EAS_BUILD_GIT_COMMIT_HASH !== env.BANANA_APPROVED_IOS_PRODUCTION_SHA) fail();
  } else {
    // The CLI initially evaluates dynamic config before worker vars exist.
    // Never treat a platform override as worker evidence; require clean Git.
    if (env.EAS_BUILD !== undefined || env.EAS_BUILD_PLATFORM !== undefined ||
        env.EAS_BUILD_RUNNER !== undefined || env.EAS_BUILD_PROFILE !== undefined ||
        env.EAS_BUILD_PROJECT_ID !== undefined ||
        env.EAS_BUILD_GIT_COMMIT_HASH !== undefined ||
        !localGit || localGit.clean !== true ||
        localGit.sha !== env.BANANA_APPROVED_IOS_PRODUCTION_SHA) fail();
  }
  if (env.EXPO_PUBLIC_SUPABASE_URL !== approval.backendOrigin ||
      !PUBLIC_KEY.test(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '') ||
      env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY === 'sb_publishable_offline_validation' ||
      !equalsDigest(hash(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY), approval.publishableKeySha256)) fail();
  if (!config || config.ios?.bundleIdentifier !== BUNDLE ||
      config.scheme !== SCHEME || config.owner !== 'aboamjad' ||
      config.extra?.eas?.projectId !== PROJECT || config.version !== '1.0.0') fail();
  if (!Buffer.isBuffer(finalManifestBytes) ||
      !equalsDigest(hash(finalManifestBytes), approval.finalPrivacyManifestSha256)) fail();
  let manifest;
  try { manifest = JSON.parse(finalManifestBytes.toString('utf8')); } catch { fail(); }
  if (!manifest || manifest.NSPrivacyTracking !== false ||
      (manifest.NSPrivacyTrackingDomains !== undefined &&
        (!Array.isArray(manifest.NSPrivacyTrackingDomains) || manifest.NSPrivacyTrackingDomains.length !== 0)) ||
      !Array.isArray(manifest.NSPrivacyCollectedDataTypes) || manifest.NSPrivacyCollectedDataTypes.length === 0 ||
      manifest.NSPrivacyCollectedDataTypes.some(row => !row || row.NSPrivacyCollectedDataTypeTracking !== false)) fail();

  // Callers MUST use an explicit iOS-only CLI invocation, independently verify
  // included build credit before dispatch, and never auto-submit. Local config
  // evaluation cannot attest the platform because worker vars do not yet exist.
  return { ...config, ios: { ...config.ios, privacyManifests: manifest } };
}

function readCleanGit(directory) {
  try {
    const run = args => execFileSync('git', args, { cwd: directory, encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const sha = run(['rev-parse', 'HEAD']);
    const status = run(['status', '--porcelain', '--untracked-files=normal']);
    if (!HEX40.test(sha) || status !== '') fail();
    return {sha, clean: true};
  } catch { fail(); }
}

module.exports = { verifyReleaseInputs, readCleanGit };
