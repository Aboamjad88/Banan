import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {appleAuthEnabled, completeAppleSignIn, appleAuthFeedback} from '../mobile/src/appleAuth.js';
import {AUDIENCE, ISSUER, STAGING_URL, TERMS_VERSION, prepareAppleAccount} from '../release/easy-access-auth-candidate/apple-preparation/core.mjs';

const id = 'aaf3d290-de12-4ed1-8df2-62ffeff15000';
const nonce = 'aaf3d290-de12-4ed1-8df2-62ffeff15111';
const state = 'aaf3d290-de12-4ed1-8df2-62ffeff15222';
const another = 'aaf3d290-de12-4ed1-8df2-62ffeff15333';
const token = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJmaWN0aW9uIn0.c2lnbmF0dXJl';
const hash = async value => createHash('sha256').update(value).digest('hex');
const noSession = {data:{session:null},error:null};
const session = {user:{id},access_token:'test-access',refresh_token:'test-refresh'};
const authData = {data:{session,user:{id}},error:null};

function client(overrides = {}) {
  const calls = [];
  const auth = {
    async getSession(){calls.push('session');return noSession},
    async setSession(args){calls.push(['admit',args]);return authData},
    async signOut(args){calls.push(['signOut',args]);return {error:null}},
  };
  const isolatedAuth = {async signInWithIdToken(args){calls.push(['exchange',args]);return authData}};
  const randomValues = [nonce,state];
  return {calls,opts:{
    enabled:true,accepted:true,version:TERMS_VERSION,
    random:()=>randomValues.shift(),
    hash,
    authorize:async opts=>{calls.push(['authorize',opts]);return {identityToken:token,state}},
    prepare:async body=>{calls.push(['prepare',body]);return {userId:id}},
    auth,isolatedAuth,...overrides,
  }};
}
test('requires exact Banana-Test origin, flag, iOS and availability', async () => {
  assert.equal(await appleAuthEnabled('true',STAGING_URL,'ios',hash,async()=>true),true);
  for(const [flag,url,platform,available] of [
    ['false',STAGING_URL,'ios',true],['true',STAGING_URL,'android',true],
    ['true','https://abcdefghijklmnopqrst.supabase.co','ios',true],
    ['true',STAGING_URL+'/','ios',true],['true',STAGING_URL,'ios',false]
  ]) assert.equal(await appleAuthEnabled(flag,url,platform,hash,async()=>available),false);
  assert.equal(await appleAuthEnabled('true',STAGING_URL,'ios',()=>{throw Error()},async()=>true),false);
});
test('requires current consent and feature gate before opening Apple',async()=>{
  for(const overrides of [{accepted:false},{enabled:false},{version:''}]){
    const {opts,calls}=client(overrides);await assert.rejects(completeAppleSignIn(opts));assert.deepEqual(calls,[]);
  }
});
test('uses distinct fresh nonce and state, hash at Apple, raw nonce at Supabase, and verified account only',async()=>{
  const {opts,calls}=client();await completeAppleSignIn(opts);
  assert.deepEqual(calls.filter(Array.isArray),[
    ['authorize',{nonce:await hash(nonce),state}],
    ['prepare',{identityToken:token,nonce,accepted:true,version:TERMS_VERSION}],
    ['exchange',{provider:'apple',token,nonce}],
    ['admit',{access_token:session.access_token,refresh_token:session.refresh_token}],
  ]);
});
test('wrong state, token or unavailable preparation never reaches exchange',async()=>{
  for(const overrides of [
    {authorize:async()=>({identityToken:token,state:another})},
    {authorize:async()=>({identityToken:null,state})},
    {prepare:async()=>{throw Error('offline')}},
    {prepare:async()=>({userId:'not-a-user'})},
  ]){
    const {opts,calls}=client(overrides);await assert.rejects(completeAppleSignIn(opts));
    assert.equal(calls.some(x=>Array.isArray(x)&&x[0]==='exchange'),false);
  }
});
test('wrong verified user never admitted to shared session',async()=>{
  const {opts,calls}=client({isolatedAuth:{signInWithIdToken:async()=>({data:{session:{...session,user:{id:another}},user:{id:another}},error:null})}});
  await assert.rejects(completeAppleSignIn(opts));assert.equal(calls.some(x=>Array.isArray(x)&&x[0]==='admit'),false);
});
test('does not overwrite existing signed-in user or concurrent session',async()=>{
  for(const switchAt of [1,2,3]){
    let checks=0;const {opts,calls}=client();
    opts.auth.getSession=async()=> (++checks===switchAt?authData:noSession);
    await assert.rejects(completeAppleSignIn(opts));
    assert.equal(calls.some(x=>Array.isArray(x)&&x[0]==='admit'),false);
  }
});
test('Apple cancellation and raw errors get safe feedback',()=>{
  assert.equal(appleAuthFeedback({code:'ERR_REQUEST_CANCELED'}),'Apple sign-in cancelled.');
  assert.doesNotMatch(appleAuthFeedback(Error('sensitive detail')),/sensitive/);
});
const now = new Date('2026-12-30T05:00:00Z');
const stamp = Math.floor(now/1000);
const body = {identityToken:token,nonce,accepted:true,version:TERMS_VERSION};
const claims = {iss:ISSUER,aud:AUDIENCE,sub:'fictional.apple.subject',iat:stamp-2,exp:stamp+120,nonce:await hash(nonce),email:'fictional@example.invalid',email_verified:'true'};
function server(overrides={}){
  const calls=[];
  return {calls,args:{body,now,verify:async()=>claims,reserve:async(...args)=>{calls.push(['reserve',...args]);return {status:'create'}},create:async attrs=>{calls.push(['create',attrs]);return id},...overrides}};
}
test('server creates only provider-verified email with server-owned metadata and current age/terms',async()=>{
  const {args,calls}=server();assert.deepEqual(await prepareAppleAccount(args),{userId:id});
  const attrs=calls[1][1];
  assert.equal(attrs.email,claims.email);assert.equal(attrs.email_confirm,true);
  assert.equal(attrs.app_metadata.banana_apple_preparation_subject,claims.sub);
  assert.equal(attrs.user_metadata.minimum_age_confirmed,true);
  assert.equal(attrs.user_metadata.legal_capacity_confirmed,true);
  assert.equal(attrs.user_metadata.terms_version_accepted,TERMS_VERSION);
  assert.equal(attrs.user_metadata.minimum_age_confirmed_at,now.toISOString());
  assert.equal('password' in attrs,false);
});
test('rejects bad signature, forged metadata, mismatching nonce/audience, stale token and absent age consent before reservation',async()=>{
  const badClaims=[{iss:'https://not-apple.invalid'},{aud:'com.bananamarketplace.app'},{nonce:'wrong'},{iat:stamp-301},{exp:stamp},{sub:''}];
  for(const o of [
    {verify:async()=>{throw Error('bad signature')}},
    {body:{...body,accepted:false}},{body:{...body,version:'old'}},{body:{...body,email:'forged@example.invalid'}},
    ...badClaims.map(p=>({verify:async()=>({...claims,...p})})),
  ]){
    const {args,calls}=server(o);await assert.rejects(prepareAppleAccount(args));assert.deepEqual(calls,[]);
  }
});
test('unverified or missing email cannot create an account, but verified preexisting subject can return',async()=>{
  const unverified={...claims,email_verified:false};const x=server({verify:async()=>unverified});
  await assert.rejects(prepareAppleAccount(x.args));assert.equal(x.calls.length,1);
  const y=server({verify:async()=>({...claims,email:null}),reserve:async()=>({status:'existing',userId:id})});
  assert.deepEqual(await prepareAppleAccount(y.args),{userId:id});assert.deepEqual(y.calls,[]);
});
test('duplicate create never resolves by email alone',async()=>{
  const {args}=server({create:async()=>null});await assert.rejects(prepareAppleAccount(args));
  let calls=0;const y=server({create:async()=>null,reserve:async()=>++calls===2?{status:'existing',userId:id}:{status:'create'}});
  assert.deepEqual(await prepareAppleAccount(y.args),{userId:id});
});
test('missing, denied, or rate-limited reservation cannot create a user',async()=>{
  for (const reservation of [null,{status:'limited'},{status:'unavailable'},{status:'existing',userId:'bad'}]) {
    const {args,calls}=server({reserve:async()=>reservation});
    await assert.rejects(prepareAppleAccount(args));assert.equal(calls.length,0);
  }
});
test('app config permits Apple entitlement only on isolated iOS testflight',()=>{
  const require=createRequire(import.meta.url);
  const config=require('../mobile/app.config.js');
  const base=require('../mobile/app.json').expo;
  const saved={...process.env};
  const keys=['EXPO_PUBLIC_APPLE_AUTH_ENABLED','EAS_BUILD_PROFILE','EAS_BUILD_PLATFORM','EXPO_PUBLIC_SUPABASE_URL','EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY','BANANA_IOS_PRODUCTION_PREFLIGHT','BANANA_TESTFLIGHT_TARGET','EAS_BUILD','BANANA_PRODUCTION_TARGET','BANANA_PLAY_INTERNAL_TARGET','EXPO_PUBLIC_PHONE_AUTH_ENABLED'];
  try {
    for(const key of keys)delete process.env[key];
    process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED='true';
    process.env.EXPO_PUBLIC_SUPABASE_URL=STAGING_URL;
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test_validation';
    process.env.EAS_BUILD_PROFILE='ios-testflight';
    process.env.EAS_BUILD_PLATFORM='ios';
    const stage=config({config:base});
    assert.equal(stage.ios.usesAppleSignIn,true);
    assert.equal(stage.plugins.includes('expo-apple-authentication'),true);
    // CLI config evaluation occurs before hosted EAS variables exist.
    delete process.env.EAS_BUILD_PROFILE;
    delete process.env.EAS_BUILD_PLATFORM;
    assert.throws(()=>config({config:base}));
    process.env.BANANA_TESTFLIGHT_TARGET='true';
    assert.equal(config({config:base}).ios.usesAppleSignIn,true);
    process.env.EAS_BUILD='true';
    process.env.EAS_BUILD_PLATFORM='ios';
    assert.throws(()=>config({config:base}));
    process.env.EAS_BUILD_PROFILE='ios-testflight';
    assert.equal(config({config:base}).ios.usesAppleSignIn,true);
    delete process.env.EAS_BUILD;
    delete process.env.BANANA_TESTFLIGHT_TARGET;
    process.env.EAS_BUILD_PLATFORM='android';
    assert.throws(()=>config({config:base}));
    process.env.EAS_BUILD_PLATFORM='ios';
    process.env.EAS_BUILD_PROFILE='production';
    assert.throws(()=>config({config:base}));
    process.env.EAS_BUILD_PROFILE='ios-testflight';
    delete process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED;
    const disabled=config({config:base});
    assert.notEqual(disabled.ios.usesAppleSignIn,true);
    assert.equal(disabled.plugins.includes('expo-apple-authentication'),false);
  }finally{
    for(const key of keys){if(saved[key]===undefined)delete process.env[key];else process.env[key]=saved[key]}
  }
});
