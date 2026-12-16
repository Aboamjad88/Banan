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

test('staging template contains no credentials and Android disables backups', async () => {
  const example = await readFile(new URL('mobile/.env.example', root), 'utf8');
  const entries = example.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const expected = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
  assert.deepEqual(entries.map((line) => line.split('=')[0]).sort(), expected.sort());
  for (const entry of entries) {
    assert.equal(entry.slice(entry.indexOf('=') + 1), '', 'example env variables must be blank');
  }

  const app = (await load('mobile/app.json')).expo;
  assert.equal(app.android.allowBackup, false, 'Android app data backups must remain disabled');
  assert.equal(app.plugins.some((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-image-picker' && plugin[1]?.cameraPermission === false && plugin[1]?.microphonePermission === false), true, 'camera and microphone permissions must remain disabled');
});

test('simulator and preview builds cannot silently select production settings', async () => {
  const eas = await load('mobile/eas.json');
  const preview = eas.build.preview;
  const simulator = eas.build.simulator;
  const production = eas.build.production;
  assert.equal(simulator.extends, 'preview');
  assert.equal(simulator.ios.simulator, true);
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.distribution, 'internal');
  assert.notEqual(preview.channel, 'production');
  assert.notEqual(simulator.channel, 'production');
  assert.notEqual(production.distribution, 'internal');
  for (const [name, profile] of Object.entries(eas.build)) {
    assert.equal(profile.env?.EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY, undefined, name + ' must not embed a service-role key');
    assert.equal(profile.env?.SUPABASE_SERVICE_ROLE_KEY, undefined, name + ' must not embed a service-role key');
  }
});

test('Android staging build workflow is manual, branch-gated and uses secrets', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  assert.match(workflow, /^\s*workflow_dispatch:\s*$/m);
  assert.doesNotMatch(workflow, /^\s*(push|schedule|pull_request):\s*$/m);
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/chat-eligibility-backend-gate-20261216'/);
  assert.match(workflow, /secrets\.EXPO_TOKEN/);
  assert.match(workflow, /vars\.STAGING_SUPABASE_URL/);
  assert.match(workflow, /vars\.STAGING_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(workflow, /--platform android --profile preview --non-interactive/);
  assert.doesNotMatch(workflow, /--profile production|eas-cli[^\n]*submit|--platform all/);
  assert.match(workflow, /persist-credentials: false/);
});

test('Android staging workflow cannot accidentally submit or expose secrets in logs', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  assert.match(workflow, /test -n "\$EXPO_TOKEN"/);
  assert.match(workflow, /test -n "\$STAGING_SUPABASE_URL"/);
  assert.match(workflow, /test -n "\$STAGING_SUPABASE_PUBLISHABLE_KEY"/);
  assert.doesNotMatch(workflow, /echo[^\n]*\$(?:EXPO_TOKEN|STAGING_SUPABASE_URL|STAGING_SUPABASE_PUBLISHABLE_KEY)/);
  assert.doesNotMatch(workflow, /(?:--auto-submit|eas submit|eas-cli@[^\n]*submit|--profile production)/);
  assert.match(workflow, /EXPO_PUBLIC_SUPABASE_URL: \$\{\{ vars\.STAGING_SUPABASE_URL \}\}/);
  assert.match(workflow, /EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: \$\{\{ vars\.STAGING_SUPABASE_PUBLISHABLE_KEY \}\}/);
});

test('staging build verifies Expo identity before requesting cloud build', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const identity = workflow.indexOf('eas-cli@16.28.0 whoami');
  const build = workflow.indexOf('eas-cli@16.28.0 build --platform android --profile preview');
  assert.ok(identity > 0, 'Expo identity preflight must exist');
  assert.ok(build > identity, 'Expo identity must be checked before starting a build');
  assert.match(workflow, /Verify Expo account access before requesting a build/);
});

test('Android staging workflow exports a bundle before requesting a paid cloud build', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const exportIndex = workflow.indexOf('expo export --platform android');
  const buildIndex = workflow.indexOf('eas-cli@16.28.0 build --platform android');
  assert.ok(exportIndex > 0, 'Android staging bundle preflight must exist');
  assert.ok(buildIndex > exportIndex, 'Android bundle export must finish before cloud build');
  assert.match(workflow, /Verify Android JavaScript bundle before cloud build/);
});

test('Android staging workflow rejects a known production Supabase project URL', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  assert.match(workflow, /vars\.PRODUCTION_SUPABASE_URL/);
  assert.match(workflow, /"\$STAGING_SUPABASE_URL" = "\$PRODUCTION_SUPABASE_URL"/);
  assert.match(workflow, /Staging Supabase URL must differ from production Supabase URL/);
});

test('Android staging build requires an exact explicitly approved Supabase project ref', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  assert.match(workflow, /vars\.STAGING_SUPABASE_PROJECT_REF/);
  assert.match(workflow, /test -n "\$STAGING_SUPABASE_PROJECT_REF"/);
  assert.match(workflow, /\*\[!a-z0-9\]\*/);
  assert.match(workflow, /"https:\/\/\$\{STAGING_SUPABASE_PROJECT_REF\}\.supabase\.co"/);
  const stagingCase = workflow.split('case "$STAGING_SUPABASE_URL" in')[1]?.split('case "$STAGING_SUPABASE_PUBLISHABLE_KEY" in')[0];
  assert.ok(stagingCase, 'Staging URL validation must exist');
  assert.doesNotMatch(stagingCase, /https:\/\/\*\.supabase\.co/);
});

test('cloud Android staging build requires explicit operator confirmation', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  assert.match(workflow, /workflow_dispatch:\s*\n\s*inputs:/);
  assert.match(workflow, /confirm_build:\s*\n\s*description:/);
  assert.match(workflow, /required: true/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/chat-eligibility-backend-gate-20261216' && inputs\.confirm_build == 'BUILD-BANANA-TEST-APK'/);
  assert.doesNotMatch(workflow, /^\s*(push|schedule|pull_request):\s*$/m);
});

test('staging build fails closed without a production project URL comparison', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  assert.match(workflow, /test -n "\$PRODUCTION_SUPABASE_URL"/);
  assert.match(workflow, /Missing PRODUCTION_SUPABASE_URL GitHub Actions variable; refusing unverified staging build/);
  assert.doesNotMatch(workflow, /\[ -n "\$PRODUCTION_SUPABASE_URL" \] &&/);
});

test('staging build refuses an invalid production Supabase URL before comparing project identities', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const validate = workflow.indexOf('Invalid production Supabase URL; refusing unverified staging build');
  const compare = workflow.indexOf('if [ "$STAGING_SUPABASE_URL" = "$PRODUCTION_SUPABASE_URL" ]');
  assert.ok(validate > 0, 'Production URL format validation must be present');
  assert.ok(compare > validate, 'Production URL must be validated before staging comparison');
  assert.match(workflow, /https:\/\/\*\.supabase\.co\) ;;[\s\S]*?Invalid production Supabase URL/);
});

test('Android staging workflow runs safety tests before any cloud build', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const testsIndex = workflow.indexOf('node --test ../tests/*.test.mjs');
  const buildIndex = workflow.indexOf('eas-cli@16.28.0 build --platform android');
  assert.ok(testsIndex > 0, 'Safety test preflight must exist');
  assert.ok(buildIndex > testsIndex, 'Safety tests must run before cloud build');
  assert.match(workflow, /Run JavaScript safety tests before cloud build/);
});

test('Android staging workflow checks types and lint before any cloud build', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const install = workflow.indexOf('run: npm ci');
  const typecheck = workflow.indexOf('run: npm run typecheck');
  const lint = workflow.indexOf('run: npm run lint');
  const build = workflow.indexOf('eas-cli@16.28.0 build --platform android');
  assert.ok(install > 0, 'Dependencies must be installed');
  assert.ok(typecheck > install, 'TypeScript check must run after dependency installation');
  assert.ok(lint > typecheck, 'Lint must run after TypeScript check');
  assert.ok(build > lint, 'Both checks must finish before cloud build');
});

test('production Supabase URL must contain exactly one lowercase project ref before staging comparison', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const extract = workflow.indexOf('production_ref="${PRODUCTION_SUPABASE_URL#https://}"');
  const validate = workflow.indexOf('case "$production_ref" in');
  const reconstruct = workflow.indexOf('"https://${production_ref}.supabase.co"');
  const compare = workflow.indexOf('if [ "$STAGING_SUPABASE_URL" = "$PRODUCTION_SUPABASE_URL" ]');
  assert.ok(extract > 0 && validate > extract && reconstruct > validate && compare > reconstruct,
    'Production URL must be parsed, checked and reconstructed before comparing staging');
  assert.match(workflow, /\*\[!a-z0-9\]\* \| ""\) echo 'Invalid production project ref/);
  assert.match(workflow, /Invalid production Supabase project URL; refusing unverified staging build/);
});

test('staging build rejects a publishable key with no suffix', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const step = workflow.split('      - name: Validate Expo authentication and staging environment\n')[1]?.split(/\n      - name: /)[0];
  assert.ok(step, 'Staging environment validation step must exist');
  const validation = step.split('case "$STAGING_SUPABASE_PUBLISHABLE_KEY" in')[1]?.split('\n      - name: ')[0];
  assert.ok(validation, 'Publishable key validation must exist');
  assert.match(validation, /sb_publishable_\?\*\)/, 'A nonempty suffix must be required');
  assert.doesNotMatch(validation, /\bsb_publishable_\*\)/, 'Empty suffix must not be accepted');
  assert.match(validation, /Expected Supabase publishable key, never a service-role key/);
});

test('Android staging build rejects whitespace in the Supabase publishable key', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const step = workflow.split('      - name: Validate Expo authentication and staging environment\n')[1]?.split(/\n      - name: /)[0];
  assert.ok(step, 'Staging environment validation step must exist');
  const validation = step.split('case "$STAGING_SUPABASE_PUBLISHABLE_KEY" in')[1]?.split('\n      - name: ')[0];
  assert.ok(validation, 'Publishable key validation must exist');
  const rejectWhitespace = validation.indexOf('*[[:space:]]*)');
  const acceptPublishable = validation.indexOf('sb_publishable_?*)');
  assert.ok(rejectWhitespace >= 0 && acceptPublishable > rejectWhitespace,
    'Whitespace must be rejected before accepting the publishable-key prefix');
  assert.match(validation, /Invalid whitespace in staging publishable key/);
});

test('staging key guard executes safely against valid and invalid key values', async () => {
  const { spawnSync } = await import('node:child_process');
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const step = workflow.split('      - name: Validate Expo authentication and staging environment\n')[1]?.split(/\n      - name: /)[0];
  assert.ok(step, 'Staging environment validation step must exist');
  const validation = step.split('case "$STAGING_SUPABASE_PUBLISHABLE_KEY" in')[1]?.split('\n      - name: ')[0];
  assert.ok(validation, 'Staging publishable key shell guard must exist');
  const shellGuard = 'case "$STAGING_SUPABASE_PUBLISHABLE_KEY" in' + validation.slice(0, validation.lastIndexOf('\n          esac') + '\n          esac'.length);
  const cases = [
    ['sb_publishable_test123', true],
    ['sb_publishable_', false],
    ['sb_publishable_test 123', false],
    ['sb_publishable_test\t123', false],
    ['sb_publishable_test\n123', false],
    ['service_role_secret', false],
    ['sb_secret_test123', false],
    ['', false],
  ];
  for (const [value, allowed] of cases) {
    const result = spawnSync('sh', ['-c', shellGuard], {
      env: { ...process.env, STAGING_SUPABASE_PUBLISHABLE_KEY: value },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed, 'Unexpected shell validation for ' + JSON.stringify(value));
  }
});

test('production URL isolation guard executes safely for valid, malformed and identical project URLs', async () => {
  const { spawnSync } = await import('node:child_process');
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const step = workflow.split('      - name: Verify the staging project URL is not the production project\n')[1]
    ?.split(/\n      - name: /)[0];
  assert.ok(step, 'Production isolation preflight step must exist');
  const script = step.split('        run: |\n')[1];
  assert.ok(script, 'Production isolation shell script must exist');
  const shell = script.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');
  const cases = [
    ['https://staging123.supabase.co', 'https://production123.supabase.co', true],
    ['https://staging123.supabase.co', 'https://staging123.supabase.co', false],
    ['https://staging123.supabase.co', '', false],
    ['https://staging123.supabase.co', 'https://production123.supabase.co/extra', false],
    ['https://staging123.supabase.co', 'https://production-123.supabase.co', false],
    ['https://staging123.supabase.co', 'http://production123.supabase.co', false],
    ['https://staging123.supabase.co', 'https://production123.supabase.co.evil.test', false],
  ];
  for (const [staging, production, allowed] of cases) {
    const result = spawnSync('sh', ['-e', '-c', shell], {
      env: { ...process.env, STAGING_SUPABASE_URL: staging, PRODUCTION_SUPABASE_URL: production },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed,
      'Unexpected production isolation validation for ' + JSON.stringify(production) +
      ': ' + (result.stderr || result.stdout));
  }
});


test('staging identity guard executes safely for approved and mismatched project references', async () => {
  const { spawnSync } = await import('node:child_process');
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const step = workflow.split('      - name: Validate Expo authentication and staging environment\n')[1]
    ?.split('      - name: Verify the staging project URL is not the production project\n')[0];
  assert.ok(step, 'Staging identity preflight step must exist');
  const script = step.split('        run: |\n')[1];
  assert.ok(script, 'Staging identity shell guard must exist');
  const shell = script.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');
  const cases = [
    ['staging123', 'https://staging123.supabase.co', true],
    ['staging123', 'https://production123.supabase.co', false],
    ['staging123', 'http://staging123.supabase.co', false],
    ['staging123', 'https://staging123.supabase.co/', false],
    ['staging123', 'https://staging123.supabase.co.evil.test', false],
    ['staging-123', 'https://staging-123.supabase.co', false],
    ['STAGING123', 'https://STAGING123.supabase.co', false],
    ['', 'https://staging123.supabase.co', false],
  ];
  for (const [ref, url, allowed] of cases) {
    const result = spawnSync('sh', ['-e', '-c', shell], {
      env: {
        ...process.env,
        EXPO_TOKEN: 'placeholder-test-token',
        STAGING_SUPABASE_PROJECT_REF: ref,
        APPROVED_BANANA_TEST_PROJECT_REF: 'staging123',
        STAGING_SUPABASE_URL: url,
        STAGING_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test123',
      },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed,
      'Unexpected staging identity validation for ' + JSON.stringify([ref, url]) +
      ': ' + (result.stderr || result.stdout));
  }
});


test('manual Android staging build waits for a finished EAS result instead of reporting a queued job as success', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const command = workflow.match(/run: (npx --yes eas-cli@16.28.0 build --platform android[^\n]*)/);
  assert.ok(command, 'Expected the manual Android staging build command');
  assert.match(command[1], /--profile preview --non-interactive/);
  assert.doesNotMatch(command[1], /--no-wait/, 'A queued EAS job must not be reported as a completed build');
});

test('manual staging build verifies fixed Expo project and Android package before contacting EAS', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const app = (await load('mobile/app.json')).expo;
  const guard = workflow.indexOf('Verify Expo project and Android package identity before cloud build');
  const whoami = workflow.indexOf('eas-cli@16.28.0 whoami');
  const build = workflow.indexOf('eas-cli@16.28.0 build --platform android');
  assert.ok(guard > 0 && guard < whoami && whoami < build,
    'Expo project identity guard must run before EAS authentication and build');
  assert.equal(app.owner, 'aboamjad');
  assert.equal(app.extra?.eas?.projectId, '0b642f87-9adb-4b60-a27d-0a4ac543adbb');
  assert.equal(app.android.package, 'com.bananamarketplace.app');
  assert.match(workflow, /assert\.equal\(app\.owner, 'aboamjad'/);
  assert.match(workflow, /assert\.equal\(app\.extra\?\.eas\?\.projectId, '0b642f87-9adb-4b60-a27d-0a4ac543adbb'/);
  assert.match(workflow, /assert\.equal\(app\.android\?\.package, 'com\.bananamarketplace\.app'/);
});

test('Android staging build verifies the approved project for the authenticated Expo actor', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const step = workflow.split('      - name: Verify Expo account access before requesting a build\n')[1]
    ?.split(/\n      - name: /)[0];
  assert.ok(step, 'Expo authentication gate must exist');
  const script = step.split('        run: |\n')[1];
  assert.ok(script, 'Authentication gate must use a checked shell script');
  assert.match(script, /account="\$\(npx --yes eas-cli@16\.28\.0 whoami\)"/);
  assert.match(script, /if \[ -z "\$account" \]; then/);
  assert.match(script, /exit 1/);
  assert.match(script, /node scripts\/verify-expo-project-access\.cjs/);
  assert.ok(workflow.indexOf('eas-cli@16.28.0 build --platform android') >
    workflow.indexOf('node scripts/verify-expo-project-access.cjs'));
});


test('Android staging build rejects a mismatched or missing independently approved Banana-Test project', async () => {
  const { spawnSync } = await import('node:child_process');
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const step = workflow.split('      - name: Validate Expo authentication and staging environment\n')[1]
    ?.split('      - name: Verify the staging project URL is not the production project\n')[0];
  assert.ok(step, 'Staging identity step must exist');
  const script = step.split('        run: |\n')[1];
  assert.ok(script, 'Staging identity shell guard must exist');
  const shell = script.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');
  for (const [approved, allowed] of [['staging123', true], ['production123', false], ['', false]]) {
    const result = spawnSync('sh', ['-e', '-c', shell], {
      env: { ...process.env, EXPO_TOKEN: 'placeholder-test-token',
        STAGING_SUPABASE_PROJECT_REF: 'staging123',
        APPROVED_BANANA_TEST_PROJECT_REF: approved,
        STAGING_SUPABASE_URL: 'https://staging123.supabase.co',
        STAGING_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test123' }, encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed, 'Approval mismatch must fail closed');
  }
});

test('Android staging export rejects embedded production Supabase URLs before any cloud build', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const exportIndex = workflow.indexOf('expo export --platform android');
  const guardIndex = workflow.indexOf('Reject production Supabase URL in exported Android bundle');
  const buildIndex = workflow.indexOf('eas-cli@16.28.0 build --platform android');
  assert.ok(exportIndex >= 0 && guardIndex > exportIndex && buildIndex > guardIndex,
    'Export inspection must run after bundling and before cloud build');
  const step = workflow.split('      - name: Reject production Supabase URL in exported Android bundle\n')[1]
    ?.split(/\n      - name: /)[0];
  assert.ok(step, 'Production URL export inspection step must exist');
  assert.match(step, /vars\.PRODUCTION_SUPABASE_URL/);
  assert.match(step, /grep -R -F -q -- "\$PRODUCTION_SUPABASE_URL"/);
  assert.match(step, /Production Supabase URL found in staging Android export; refusing build/);
  assert.doesNotMatch(step, /echo[^\n]*\$PRODUCTION_SUPABASE_URL/);
});

test('Android staging export rejects every unapproved Supabase project URL before cloud build', async () => {
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const guard = workflow.indexOf('Reject unapproved Supabase project URLs in exported Android bundle');
  const build = workflow.indexOf('Start internal Android preview build (manual trigger only)');
  assert.ok(guard > 0 && build > guard, 'Cross-project export guard must precede cloud build');
  const script = workflow.slice(guard, workflow.indexOf('      - name:', guard + 10));
  assert.match(script, /APPROVED_BANANA_TEST_PROJECT_REF/);
  assert.match(script, /matchAll/);
  assert.match(script, /supabase/);
  assert.match(script, /host !== expected/);
  assert.match(script, /Insecure or unapproved Supabase project URL found in Android export/);
  assert.match(script, /Unexpected symlink in Android export/);
});

test('Android staging rejects missing or reused production publishable keys before cloud build', async () => {
  const { spawnSync } = await import('node:child_process');
  const workflow = await readFile(new URL('.github/workflows/android-staging-eas.yml', root), 'utf8');
  const start = workflow.indexOf('      - name: Reject production publishable key in staging configuration\n');
  const end = workflow.indexOf('      - name: Require commit-specific approval', start);
  const build = workflow.indexOf('      - name: Start internal Android preview build');
  assert.ok(start >= 0 && end > start && build > end, 'Production key comparison must precede the build');
  const script = workflow.slice(start, end).split('        run: |\n')[1];
  assert.ok(script, 'Production publishable key guard must have an executable shell script');
  const shell = script.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');
  for (const [staging, production, allowed] of [
    ['sb_publishable_staging123', 'sb_publishable_production456', true],
    ['sb_publishable_staging123', 'sb_publishable_staging123', false],
    ['sb_publishable_staging123', '', false],
    ['sb_publishable_staging123', 'sb_secret_production456', false],
  ]) {
    const result = spawnSync('sh', ['-e', '-c', shell], {
      env: { ...process.env, STAGING_SUPABASE_PUBLISHABLE_KEY: staging, PRODUCTION_SUPABASE_PUBLISHABLE_KEY: production },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed, 'Unexpected production publishable key isolation result');
  }
});
