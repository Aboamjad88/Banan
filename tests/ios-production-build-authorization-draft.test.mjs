import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { verifyReleaseInputs, readCleanGit } = require('../release/ios-production-build-authorization-draft.cjs');
const appConfig = require('../mobile/app.json').expo;
const actualConfigure = require('../mobile/app.config.js');
const digest = value => createHash('sha256').update(value).digest('hex');
const commit = 'a'.repeat(40);
// Fixture HTTPS host and fake key; NEVER actual credential/approval.
const origin = 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co';
const key = 'sb_publishable_fictional_test_key';
function fixture() {
  const finalManifestBytes = Buffer.from(JSON.stringify({
    NSPrivacyTracking: false,
    NSPrivacyTrackingDomains: [],
    NSPrivacyCollectedDataTypes: [{NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeName',
      NSPrivacyCollectedDataTypeTracking: false}],
  }));
  return {
    env: {
      BANANA_PRODUCTION_TARGET:'true', BANANA_IOS_PRODUCTION_REQUEST:'true',
      BANANA_APPROVED_IOS_PRODUCTION_SHA:commit, EXPO_PUBLIC_SUPABASE_URL:origin,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:key,
    },
    approval: {
      schema:1, authorized:true, legalReviewComplete:true, publicPoliciesVerified:true,
      backendVerified:true, signingVerified:true,
      policyTextSha256:'b'.repeat(64), backendOrigin:origin,
      publishableKeySha256:digest(key), finalPrivacyManifestSha256:digest(finalManifestBytes),
      privacyPolicyUrl:'https://fixture.example.com/privacy',
      termsUrl:'https://fixture.example.com/terms',
      supportUrl:'https://fixture.example.com/support',
      deletionUrl:'https://fixture.example.com/deletion',
    },
    config:structuredClone(appConfig),
    localGit:{sha:commit, clean:true},
    finalManifestBytes,
  };
}
function remoteFixture() {
  const input=fixture();
  Object.assign(input.env, {
    EAS_BUILD:'true', EAS_BUILD_RUNNER:'eas-build', EAS_BUILD_PLATFORM:'ios',
    EAS_BUILD_PROFILE:'production', EAS_BUILD_PROJECT_ID:appConfig.extra.eas.projectId,
    EAS_BUILD_GIT_COMMIT_HASH:commit,
  });
  delete input.localGit;
  return input;
}
const rejected = input => assert.throws(() => verifyReleaseInputs(input), /Production iOS release authorization did not match/);
test('fictional client input passes only when local checkout is clean and SHA is exact', () => {
  assert.equal(verifyReleaseInputs(fixture()).ios.bundleIdentifier, 'com.bananamarketplace.app');
});
test('fictional remote iOS worker with exact project, profile and commit passes', () => {
  assert.equal(verifyReleaseInputs(remoteFixture()).ios.privacyManifests.NSPrivacyTracking,false);
});
for (const field of ['authorized','legalReviewComplete','publicPoliciesVerified','backendVerified','signingVerified']) {
  test('fails closed when '+field+' is false or missing', () => {
    for (const value of [false, undefined, 'true']) {
      const input=fixture(); input.approval[field]=value; rejected(input);
    }
  });
}
test('rejects missing approval and invalid or unverified policy references', () => {
  const input=fixture(); delete input.approval; rejected(input);
  for (const [field,value] of [['policyTextSha256','pending'],['privacyPolicyUrl','http://example.com/privacy'],
    ['termsUrl','https://fixture.invalid/terms'],['supportUrl','https://example.com/'],['deletionUrl',null]]) {
    const other=fixture(); other.approval[field]=value; rejected(other);
  }
});
for (const [field,value] of [
  ['BANANA_PRODUCTION_TARGET',undefined], ['BANANA_IOS_PRODUCTION_REQUEST',undefined],
  ['BANANA_IOS_PRODUCTION_PREFLIGHT','true'], ['BANANA_TESTFLIGHT_TARGET','true'],
  ['BANANA_PLAY_INTERNAL_TARGET','true'], ['EXPO_OFFLINE','1'], ['EAS_LOCAL_BUILD','1'],
  ['EXPO_PUBLIC_PHONE_AUTH_ENABLED','true'], ['BANANA_APPROVED_IOS_PRODUCTION_SHA','HEAD'],
  ['EXPO_PUBLIC_SUPABASE_URL','https://cfusfmmlvifkfjymhexo.supabase.co'],
  ['EXPO_PUBLIC_SUPABASE_URL','https://banana-offline-production.invalid'],
  ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY','sb_publishable_offline_validation'],
  ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY','sb_publishable_other_test_key'],
  ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY','sb_secret_fictional'],
]) {
  test('rejects client '+field+' = '+String(value), () => {
    const input=fixture(); input.env[field]=value; rejected(input);
  });
}
test('approval cannot name Banana-Test even with matching runtime origin', () => {
  const input=fixture();
  input.approval.backendOrigin=input.env.EXPO_PUBLIC_SUPABASE_URL='https://cfusfmmlvifkfjymhexo.supabase.co';
  rejected(input);
});
test('rejects dirty local checkout, wrong commit and absent git evidence', () => {
  for (const localGit of [{sha:commit,clean:false},{sha:'c'.repeat(40),clean:true},undefined]) {
    const input=fixture(); input.localGit=localGit; rejected(input);
  }
});
for (const [field,value] of [
  ['EAS_BUILD_PLATFORM','android'],['EAS_BUILD_PLATFORM',undefined],['EAS_BUILD_RUNNER','local-build-plugin'],
  ['EAS_BUILD_PROFILE','ios-testflight'],['EAS_BUILD_PROFILE',undefined],
  ['EAS_BUILD_PROJECT_ID','other'],['EAS_BUILD_GIT_COMMIT_HASH','d'.repeat(40)],['EAS_BUILD_GIT_COMMIT_HASH',undefined],
]) {
  test('rejects remote '+field+' mismatch', () => {
    const input=remoteFixture(); input.env[field]=value; rejected(input);
  });
}
test('worker fields without EAS_BUILD true are rejected instead of falling back to local', () => {
  const input=fixture(); input.env.EAS_BUILD_PLATFORM='ios'; rejected(input);
});
test('rejects wrong app identity or wrong Expo project', () => {
  for (const mutate of [
    x=>x.config.ios.bundleIdentifier='com.bananamarketplace.app.staging',
    x=>x.config.scheme='bananamarket-test',
    x=>x.config.owner='wrong',
    x=>x.config.extra.eas.projectId='wrong',
    x=>x.config.version='1.0.1',
  ]) { const input=fixture(); mutate(input); rejected(input); }
});
test('rejects altered or tracking-enabled privacy manifest even if hash recomputed', () => {
  const input=fixture(); input.finalManifestBytes=Buffer.from('{}'); rejected(input);
  for (const manifest of [
    {NSPrivacyTracking:true,NSPrivacyCollectedDataTypes:[{}]},
    {NSPrivacyTracking:false,NSPrivacyTrackingDomains:['example.com'],NSPrivacyCollectedDataTypes:[{}]},
    {NSPrivacyTracking:false,NSPrivacyCollectedDataTypes:[{NSPrivacyCollectedDataTypeTracking:true}]},
  ]) {
    const bad=fixture(); bad.finalManifestBytes=Buffer.from(JSON.stringify(manifest));
    bad.approval.finalPrivacyManifestSha256=digest(bad.finalManifestBytes); rejected(bad);
  }
});
test('actual Git clean/dirty probe with temporary local repo', () => {
  const path=mkdtempSync(join(tmpdir(),'banana-git-fixture-'));
  const git=(...args)=>execFileSync('git',args,{cwd:path,stdio:'ignore'});
  try {
    git('init','-q'); git('config','user.email','fixture@example.invalid'); git('config','user.name','Fixture');
    writeFileSync(join(path,'fixture.txt'),'one'); git('add','.'); git('commit','-qm','fixture');
    assert.match(readCleanGit(path).sha,/^[0-9a-f]{40}$/);
    writeFileSync(join(path,'fixture.txt'),'changed');
    assert.throws(()=>readCleanGit(path),/Production iOS release authorization did not match/);
  } finally { rmSync(path,{recursive:true,force:true}); }
});
test('real draft app.config remains hard locked; synthetic approved environment cannot activate it', () => {
  const input=remoteFixture();
  const previous=Object.fromEntries(Object.keys(input.env).map(k=>[k,process.env[k]]));
  try {
    Object.assign(process.env,input.env);
    assert.throws(()=>actualConfigure({config:structuredClone(appConfig)}),/Production EAS builds are locked/);
  } finally {
    for (const [k,v] of Object.entries(previous)) { if (v===undefined) delete process.env[k]; else process.env[k]=v; }
  }
});
