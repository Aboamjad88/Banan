import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
const staging = JSON.parse(read('mobile/config/ios-privacy-manifest.json'));
const production = JSON.parse(read('release/ios-production-privacy-manifest-draft.json'));
const additions = ['CoarseLocation','ProductInteraction','SearchHistory','PerformanceData','OtherDiagnosticData'].map(x=>'NSPrivacyCollectedDataType'+x);
test('production-only privacy draft preserves the staging manifest and accounts for retained gateway data',()=>{
  assert.equal(staging.NSPrivacyCollectedDataTypes.length,8);
  assert.deepEqual(production.NSPrivacyCollectedDataTypes.slice(0,8),staging.NSPrivacyCollectedDataTypes);
  const entries=production.NSPrivacyCollectedDataTypes;
  assert.equal(entries.length,13);
  assert.equal(new Set(entries.map(x=>x.NSPrivacyCollectedDataType)).size,13);
  assert.deepEqual(entries.slice(8).map(x=>x.NSPrivacyCollectedDataType),additions);
  assert.ok(entries.every(x=>x.NSPrivacyCollectedDataTypeLinked===true&&x.NSPrivacyCollectedDataTypeTracking===false&&x.NSPrivacyCollectedDataTypePurposes.length===1&&x.NSPrivacyCollectedDataTypePurposes[0]==='NSPrivacyCollectedDataTypePurposeAppFunctionality'));
  assert.equal(production.NSPrivacyTracking,false);
  const worksheet=read('docs/store-privacy-disclosures.md');
  for(const type of additions) assert.ok(worksheet.includes(type),type);
  for(const path of ['mobile/src/app/privacy.jsx','site/privacy.html']) {
    const text=read(path);
    for(const phrase of ['IP addresses','network-derived city and country','listing search terms','response timing','one day']) assert.ok(text.includes(phrase),path+': '+phrase);
  }
  assert.match(read('mobile/src/app/privacy.jsx'),/Unpublished draft/);
  assert.match(read('mobile/app.config.js'),/Production EAS builds are locked/);
});
