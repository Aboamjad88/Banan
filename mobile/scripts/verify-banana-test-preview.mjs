#!/usr/bin/env node
// Local, read-only gate. This does not verify the remote EAS environment.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export function validatePreviewConfig(eas, app) {
  const errors = [];
  const preview = eas?.build?.preview;
  const production = eas?.build?.production;
  if (!preview || preview.environment !== 'preview') errors.push('Preview must select the preview EAS environment');
  if (preview?.extends !== undefined) errors.push('Preview must not inherit another EAS build profile');
  if (preview?.channel !== 'banana-test-preview') errors.push('Preview must use the dedicated banana-test-preview update channel');
  if (preview?.distribution !== 'internal') errors.push('Preview must use internal distribution');
  if (preview?.android?.buildType !== 'apk') errors.push('Preview Android must build an APK');
  if (preview?.ios && Object.hasOwn(preview.ios, 'simulator') && preview.ios.simulator !== false) errors.push('Preview iOS must target physical devices, not the simulator');
  if (preview?.android && Object.hasOwn(preview.android, 'gradleCommand')) errors.push('Preview must not override the Android APK build with a Gradle command');
  if (preview && preview.developmentClient !== undefined && preview.developmentClient !== false) errors.push('Preview development-client flag must be false or absent');
  if (preview && preview.autoSubmit !== undefined && preview.autoSubmit !== false) errors.push('Preview autoSubmit must be false or absent');
  if (preview?.autoIncrement !== false) errors.push('Preview autoIncrement must be explicitly false');
  if (preview?.credentialsSource !== undefined && preview.credentialsSource !== 'remote') errors.push('Preview credentialsSource must be remote or absent; local signing credentials are not approved for staging');
  if (preview && Object.hasOwn(preview, 'env') && (preview.env === null || typeof preview.env !== 'object' || Array.isArray(preview.env) || Object.keys(preview.env).length > 0)) errors.push('Preview must not contain inline or malformed environment variables');
  for (const [name, profile] of [['Preview', preview], ['Simulator', eas?.build?.simulator], ['Production', production]]) {
    for (const platform of ['android', 'ios']) {
      const settings = profile?.[platform];
      if (!settings || !Object.hasOwn(settings, 'env')) continue;
      const { env } = settings;
      if (!env || typeof env !== 'object' || Array.isArray(env) || Object.keys(env).length) {
        errors.push(`${name} ${platform} must not contain inline or malformed environment variables`);
      }
    }
  }
  if (typeof preview?.channel !== 'string' || !preview.channel.trim()) errors.push('Preview channel must be explicitly set');
  const simulator = eas?.build?.simulator;
  if (simulator !== undefined) {
    if (!simulator || typeof simulator !== 'object' || Array.isArray(simulator) || simulator.extends !== 'preview') errors.push('Simulator must extend the isolated preview profile');
    if (simulator?.environment !== undefined && simulator.environment !== 'preview') errors.push('Simulator must not override the preview EAS environment');
    if (simulator?.channel !== undefined && simulator.channel !== 'banana-test-preview') errors.push('Simulator must not override the Banana-Test update channel');
    if (Object.hasOwn(simulator ?? {}, 'env') && (simulator.env === null || typeof simulator.env !== 'object' || Array.isArray(simulator.env) || Object.keys(simulator.env).length > 0)) errors.push('Simulator must not contain inline or malformed environment variables');
    if (simulator?.autoSubmit !== undefined && simulator.autoSubmit !== false) errors.push('Simulator must not auto-submit');
    if (simulator?.autoIncrement !== undefined && simulator.autoIncrement !== false) errors.push('Simulator must not auto-increment versions');
    if (simulator?.developmentClient !== undefined && simulator.developmentClient !== false) errors.push('Simulator must not enable a development client');
    if (simulator?.distribution !== undefined && simulator.distribution !== 'internal') errors.push('Simulator must retain internal distribution');
    if (simulator?.credentialsSource !== undefined && simulator.credentialsSource !== 'remote') errors.push('Simulator credentialsSource must be remote or absent');
    if (simulator?.android?.buildType !== undefined && simulator.android.buildType !== 'apk') errors.push('Simulator must not override Android APK output');
    if (simulator?.ios?.simulator !== true) errors.push('Simulator must explicitly target an iOS simulator');
    if (simulator?.android?.gradleCommand !== undefined) errors.push('Simulator must not override Android Gradle command');
  }
  if (!production || production.environment !== 'production' || production.channel !== 'production') errors.push('Production must have an explicit production environment and production channel');
  if (production?.extends !== undefined) errors.push('Production must not inherit another build profile');
  if (production && production.autoSubmit !== undefined && production.autoSubmit !== false) errors.push('Production autoSubmit must be false or absent to prevent accidental store submission');
  if (production && Object.hasOwn(production, 'env') && (production.env === null || typeof production.env !== 'object' || Array.isArray(production.env) || Object.keys(production.env).length > 0)) errors.push('Production must not contain inline or malformed environment variables');
  if (production?.android?.buildType !== 'app-bundle') errors.push('Production Android must build an app bundle');
  if (preview?.channel && preview.channel === production?.channel) errors.push('Preview and production channels must differ');
  if (preview?.environment === production?.environment) errors.push('Preview and production environments must differ');
  if (!app?.expo?.android?.package || !app?.expo?.ios?.bundleIdentifier) errors.push('Native package identifiers are required');
  return errors;
}

export function validateStagingUrl(url, expectedRef, productionRef) {
  const errors = [];
  if (!/^[a-z0-9]{20}$/.test(expectedRef || '')) errors.push('Explicit 20-character Banana-Test project ref required');
  if (!/^[a-z0-9]{20}$/.test(productionRef || '')) errors.push('Explicit 20-character production project ref required for isolation');
  if (expectedRef && productionRef && expectedRef === productionRef) errors.push('Staging and production project refs must differ');
  let host;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port || parsed.pathname !== '/' || parsed.search || parsed.hash) throw Error('invalid');
    host = parsed.hostname;
  } catch { errors.push('Staging URL must be a bare HTTPS Supabase project URL'); }
  if (host && host !== `${expectedRef}.supabase.co`) errors.push('Staging URL does not match the approved Banana-Test project ref');
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const errors = [
    ...validatePreviewConfig(JSON.parse(readFileSync(resolve(dir, 'eas.json'), 'utf8')), JSON.parse(readFileSync(resolve(dir, 'app.json'), 'utf8'))),
    ...validateStagingUrl(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.BANANA_TEST_PROJECT_REF, process.env.PRODUCTION_SUPABASE_PROJECT_REF)
  ];
  if (errors.length) {
    for (const error of errors) console.error('BLOCKED:', error);
    process.exitCode = 1;
  } else console.log('Local preview configuration and supplied staging URL checks passed. Remote EAS environment remains UNVERIFIED.');
}
