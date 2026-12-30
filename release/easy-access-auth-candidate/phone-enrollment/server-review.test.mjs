import assert from 'node:assert/strict';
import test from 'node:test';
import {createPhoneEnrollmentReview} from './server-review.mjs';

const phone='+16045550120', newPhone='+16045550121', other='+16045550122', password='Fictional long password', code='123456', client='trusted-test-client';
const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
async function setup({enabled=true}={}){
  const challenges=new Map(), claims=new Map(), accounts=new Map(), recovery=new Map(), calls=[];
  const fake={
    enabled,pepper:new Uint8Array(32).fill(7),
    abuse:{reserve:async x=>{calls.push(['limit',x.scope]);return true;}},
    verifyCaptcha:async ({token})=>token==='fixture-captcha',
    isCompromised:async p=>p==='A known compromised password',
    ownership:{
      begin:async o=>{let id=rand();challenges.set(id,{...o});return id;},
      claim:async o=>{
        const r=challenges.get(o.challengeId);
        if(!r || o.code!==code || ['phone','purpose','trustedClient'].some(k=>r[k]!==o[k]) ||
          (o.accountId && o.accountId!==r.accountId)) return null;
        challenges.delete(o.challengeId);
        const claimId=rand(),claim={...r,challengeId:o.challengeId,claimId};claims.set(claimId,claim);return claim;
      },
    },
    identity:{
      provision:async o=>{
        const proof=claims.get(o.claimId);claims.delete(o.claimId);
        if(!proof||proof.purpose!=='signup'||proof.accountId!==o.accountId||proof.phone!==o.phone||
            [...accounts.values()].some(a=>a.phone===o.phone)||accounts.has(o.accountId))return null;
        accounts.set(o.accountId,{phone:o.phone,password:o.password,sessions:[],listings:['original-listing']});
        recovery.set(o.recoveryLocator,{accountId:o.accountId,digest:o.recoveryDigest});return o.accountId;
      },
      lookupRecovery:async ({locator})=>recovery.get(locator),
      recover:async o=>{
        const proof=claims.get(o.claimId);claims.delete(o.claimId);
        const r=recovery.get(o.expectedLocator),a=accounts.get(o.accountId);
        if(!proof||proof.purpose!=='recovery'||proof.accountId!==o.accountId||proof.phone!==o.phone||
           !a||r?.accountId!==o.accountId||r?.digest!==o.expectedDigest||
           [...accounts].some(([id,v])=>id!==o.accountId&&v.phone===o.phone))return false;
        a.phone=o.phone;a.password=o.newPassword;a.sessions=[];
        recovery.delete(o.expectedLocator);recovery.set(o.nextLocator,{accountId:o.accountId,digest:o.nextDigest});return true;
      },
    },
  };
  const api=await createPhoneEnrollmentReview(fake);
  const begin=(over={})=>api.beginSignup({phone,captchaToken:'fixture-captcha',accepted:true,trustedClient:client,...over});
  const finish=(challengeId,over={})=>api.finishSignup({phone,challengeId,code,password,accepted:true,trustedClient:client,...over});
  const register=async()=>finish((await begin()).challengeId);
  const beginRec=(recoveryKit,over={})=>api.beginRecovery({recoveryKit,newPhone,captchaToken:'fixture-captcha',trustedClient:client,...over});
  const finishRec=(recoveryKit,challengeId,over={})=>api.finishRecovery({recoveryKit,newPhone,challengeId,code,newPassword:password+' again',trustedClient:client,...over});
  return {api,fake,accounts,challenges,claims,recovery,calls,begin,finish,register,beginRec,finishRec};
}
test('feature disabled by default/flag; no verification or creation',async()=>{const s=await setup({enabled:false});assert.equal(await s.begin(),null);assert.equal(s.challenges.size,0);});
test('signup starts only with valid phone, consent, CAPTCHA and trusted client',async()=>{const s=await setup();for(const x of [{phone:'bad'},{accepted:false},{captchaToken:'invalid'},{trustedClient:''}])assert.equal(await s.begin(x),null);assert.equal(s.challenges.size,0);});
test('no account or password is persisted before proven ownership',async()=>{const s=await setup();const b=await s.begin();assert.equal(s.accounts.size,0);assert.equal(s.challenges.get(b.challengeId).password,undefined);});
test('code binds exact challenge, phone, device and purpose; wrong attempts do not provision',async()=>{const s=await setup();const b=await s.begin();for(const x of [{code:'999999'},{phone:other},{trustedClient:'another'},{password:'123456'},{password:'A known compromised password'},{accepted:false}])assert.equal(await s.finish(b.challengeId,x),null);assert.equal(s.accounts.size,0);});
test('correct verification provisions one UUID, no session, and single-use recovery kit',async()=>{const s=await setup();const b=await s.begin();const a=await s.finish(b.challengeId);assert.ok(a.accountId);assert.ok(a.recoveryKit);assert.equal(a.session,undefined);assert.equal(s.accounts.size,1);assert.equal(await s.finish(b.challengeId),null);assert.equal([...s.recovery.values()][0].digest.length,64);assert.equal(JSON.stringify([...s.recovery.values()]).includes(a.recoveryKit),false);});
test('concurrent retries cannot provision two accounts',async()=>{const s=await setup();const b=await s.begin();const results=await Promise.all([s.finish(b.challengeId),s.finish(b.challengeId)]);assert.equal(results.filter(Boolean).length,1);assert.equal(s.accounts.size,1);});
test('preclaimed/existing phone is never adopted or assigned attacker password',async()=>{const s=await setup();const a=await s.register();const b=await s.begin();assert.equal(await s.finish(b.challengeId,{password:'Another long password'}),null);assert.equal(s.accounts.get(a.accountId).password,password);assert.equal(s.accounts.size,1);});
test('new-number possession alone cannot start recovery',async()=>{const s=await setup();await s.register();assert.equal(await s.beginRec('0'.repeat(32)+'.'+'1'.repeat(32)),null);assert.equal(s.challenges.size,0);});
test('recovery requires independent kit and exact new-number challenge',async()=>{const s=await setup();const a=await s.register();const b=await s.beginRec(a.recoveryKit);for(const x of [{newPhone:other},{code:'999999'},{trustedClient:'another'},{newPassword:'123456'}])assert.equal(await s.finishRec(a.recoveryKit,b.challengeId,x),null);assert.equal(s.accounts.get(a.accountId).phone,phone);});
test('recovery retains account and listings, revokes earlier sessions and rotates code',async()=>{const s=await setup();const a=await s.register();s.accounts.get(a.accountId).sessions.push('old-session');const b=await s.beginRec(a.recoveryKit);const result=await s.finishRec(a.recoveryKit,b.challengeId);assert.equal(result.accountId,a.accountId);assert.notEqual(result.recoveryKit,a.recoveryKit);assert.deepEqual(s.accounts.get(a.accountId).listings,['original-listing']);assert.deepEqual(s.accounts.get(a.accountId).sessions,[]);assert.equal(s.accounts.get(a.accountId).phone,newPhone);assert.equal(await s.beginRec(a.recoveryKit),null);assert.equal(await s.finishRec(a.recoveryKit,b.challengeId),null);});
test('simultaneous recovery attempts accept only one compare-and-swap',async()=>{const s=await setup();const a=await s.register();const b=await s.beginRec(a.recoveryKit);const c=await s.beginRec(a.recoveryKit,{newPhone:other});const results=await Promise.all([s.finishRec(a.recoveryKit,b.challengeId),s.finishRec(a.recoveryKit,c.challengeId,{newPhone:other})]);assert.equal(results.filter(Boolean).length,1);assert.equal(s.accounts.size,1);});
test('wrong or mismatched provider results and adapter errors fail closed',async()=>{const s=await setup();const b=await s.begin();s.fake.identity.provision=async()=> '00000000-0000-4000-8000-000000000001';assert.equal(await s.finish(b.challengeId),null);s.fake.ownership.begin=async()=>{throw Error('failure')};assert.equal(await s.begin(),null);});
