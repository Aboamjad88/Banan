// Build guard only. Billing must be checked separately by the owner before authorization.
const { execFileSync } = require('node:child_process');

function verifyAuthorization(env, actualSha, clean) {
  if (!/^[0-9a-f]{40}$/.test(env.BANANA_PLAY_INTERNAL_APPROVED_SHA || '') ||
      env.BANANA_PLAY_INTERNAL_APPROVED_SHA !== actualSha || !clean ||
      env.BANANA_PLAY_INTERNAL_ZERO_COST_CONFIRMED !== 'true') {
    throw new Error('Play internal build requires a clean exact approved SHA and owner-confirmed zero cost');
  }
}

function authorizePlayInternal(env, directory) {
  if (env.EAS_BUILD === 'true') {
    if (env.EAS_BUILD_PLATFORM !== 'android') throw new Error('Play internal builds are Android only');
    verifyAuthorization(env, env.EAS_BUILD_GIT_COMMIT_HASH, true);
    return;
  }
  let sha, status;
  try {
    sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: directory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    status = execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], {
      cwd: directory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    throw new Error('Cannot verify the local Git commit for the Play internal build');
  }
  verifyAuthorization(env, sha, status === '');
}

module.exports = { verifyAuthorization, authorizePlayInternal };
