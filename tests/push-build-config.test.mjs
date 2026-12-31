import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const config=require('../mobile/app.json').expo;
const configure=require('../mobile/app.config.js');
const eas=require('../mobile/eas.json');
const stage='https://cfusfmmlvifkfjymhexo.supabase.co';
const base={EXPO_PUBLIC_SUPABASE_URL:stage,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_dummy',EAS_BUILD_PROFILE:'ios-testflight',EAS_BUILD_PLATFORM:'ios',...eas.build['ios-testflight'].env};
function withEnv(overrides,fn){
 const old=process.env;
 try{process.env={...base,...overrides};return fn();}
 finally{process.env=old;}
}
test('private iPhone profile enables push plugin and linked nontracking device declaration',()=>{
 const r=withEnv({},()=>configure({config:structuredClone(config)}));
 assert.equal(r.ios.bundleIdentifier,'com.bananamarketplace.app.staging');
 assert.equal(r.scheme,'bananamarket-test');
 assert.ok(r.plugins.includes('expo-notifications'));
 const device=r.ios.privacyManifests.NSPrivacyCollectedDataTypes.find(x=>x.NSPrivacyCollectedDataType==='NSPrivacyCollectedDataTypeDeviceID');
 assert.equal(device.NSPrivacyCollectedDataTypeLinked,true);
 assert.equal(device.NSPrivacyCollectedDataTypeTracking,false);
 assert.equal(eas.submit['private-testflight'].ios.ascAppId,'6848997280');
});
test('push cannot be enabled in production, android or other build profile',()=>{
 for(const env of [
  {EXPO_PUBLIC_SUPABASE_URL:'https://htmxeutnqgrzzrwchbpp.supabase.co'},
  {EAS_BUILD_PROFILE:'production'},
  {EAS_BUILD_PLATFORM:'android'},
  {EAS_BUILD_PROFILE:'preview'},
  {EXPO_PUBLIC_BANANA_GROWTH_METRICS:'false'},
 ])assert.throws(()=>withEnv(env,()=>configure({config:structuredClone(config)})),/Push notifications require private iOS Banana-Test/);
});
test('disabled push does not add plugin or device declaration',()=>{
 const r=withEnv({EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS:'false'},()=>configure({config:structuredClone(config)}));
 assert.ok(!r.plugins.includes('expo-notifications'));
 assert.ok(!r.ios.privacyManifests.NSPrivacyCollectedDataTypes.some(x=>x.NSPrivacyCollectedDataType==='NSPrivacyCollectedDataTypeDeviceID'));
 for(const [key,profile] of Object.entries(eas.build))if(key!=='ios-testflight')assert.notEqual(profile.env?.EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS,'true');
});
test('native tap handling only accepts a known route, signed-in account and default action',()=>{
 const src=readFileSync(new URL('../mobile/src/PushNotificationNavigation.jsx',import.meta.url),'utf8');
 assert.match(src,/notificationRoute\(response\.notification\.request\.content\.data\?\.kind\)/);
 assert.match(src,/if\(signedIn&&path\)router\.push\(path\)/);
 assert.match(src,/DEFAULT_ACTION_IDENTIFIER/);
 assert.match(src,/clearLastNotificationResponseAsync/);
 assert.doesNotMatch(src,/router\.push\(response/);
});
