// Source-only review. No HTTP endpoint, carrier, credential, real account,
// secret or session issuer. Off by default. The trusted store/identity
// contracts must be implemented and independently verified before deployment.
import { normalizePhoneNumber } from '../../../mobile/src/phoneAuth.js';
import { registrationAcceptance } from '../../../mobile/src/registrationEligibility.js';

const encoder = new TextEncoder();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const hex = (bytes) => Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const randomHex = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const token = /^[0-9a-f]{32}$/;
const digestPattern = /^[0-9a-f]{64}$/;
const exactPhone = (p) => typeof p==='string' && p.length<=40 ? normalizePhoneNumber(p) : null;
const newPassword = (p) => typeof p==='string' && [...p].length>=15 &&
  encoder.encode(p).length<=72 && !/[\u0000-\u001f\u007f]/u.test(p) && !/^\s+$/u.test(p);
const clientValid = c => typeof c==='string' && c.length>0 && c.length<=128;
const captchaValid = c => typeof c==='string' && c.length>0 && c.length<=4096;
const codeValid = c => typeof c==='string' && /^[0-9]{6}$/.test(c);
const isId = i => typeof i==='string' && uuid.test(i);
const isToken = i => typeof i==='string' && token.test(i);
const parse = kit => {
  if(typeof kit!=='string' || !/^[0-9a-f]{32}\.[0-9a-f]{32}$/.test(kit)) return null;
  const [locator,secret]=kit.split('.');
  return {locator,secret};
};
const unhex = h => Uint8Array.from(h.match(/../g),x=>parseInt(x,16));

/**
 * All caller-supplied parameters are untrusted except trustedClient, which
 * MUST be supplied by authenticated server infrastructure (not headers).
 * abuse.reserve atomically enforces per-phone/account/client/global limits;
 * isCompromised and CAPTCHA fail closed. ownership.begin is a separate
 * carrier challenge service using its own random OTP, atomic budget,
 * expiry, attempt cap and initiating-client binding; no native Auth OTP.
 * It returns an opaque challenge ID even for suppressed requests to avoid
 * enumeration. ownership.claim verifies and atomically consumes exactly
 * one code, returning only a server-side claim bound to account, purpose,
 * phone and client. It never creates an Auth account.
 * identity.provision reserves SQL proof and uses server-only Admin createUser
 * with exact server UUID, submitted password and independently verified phone;
 * MUST reject existing accounts, enforce current consent and ensure durable
 * recovery enrollment before reporting success. No adopt/upsert.
 * identity.recover atomically compares-and-swaps the expected recovery
 * digest, reserves exact new-number proof, changes password/phone on the SAME
 * UUID, rotates the recovery kit, and invalidates all previous sessions.
 * On partial failure, the adapter must quarantine the account, persist a
 * recovery journal and deny access until resolved. This is an unimplemented
 * integration contract, not a claim of Supabase cross-service atomicity.
 */
export async function createPhoneEnrollmentReview({ enabled=false,pepper,abuse,ownership,identity,isCompromised,verifyCaptcha }) {
  if(!(pepper instanceof Uint8Array) || pepper.length!==32 || typeof abuse?.reserve!=='function' ||
      !['begin','claim'].every(k=>typeof ownership?.[k]==='function') ||
      !['provision','lookupRecovery','recover'].every(k=>typeof identity?.[k]==='function') ||
      typeof isCompromised!=='function' || typeof verifyCaptcha!=='function') throw new Error('Review dependencies unavailable');
  const key=await crypto.subtle.importKey('raw',pepper.slice(),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const digestBytes=(id,locator,secret)=>encoder.encode('banana-phone-recovery-v1:'+id+':'+locator+':'+secret);
  async function newKit(id) {
    const locator=randomHex(),secret=randomHex();
    return {kit:locator+'.'+secret,locator,digest:hex(await crypto.subtle.sign('HMAC',key,digestBytes(id,locator,secret)))};
  }
  async function allow(scope,subject,client) {
    return enabled===true && clientValid(client) && (await abuse.reserve({scope,subject,trustedClient:client}))===true;
  }
  async function captcha(c,client) {
    return captchaValid(c) && (await verifyCaptcha({token:c,trustedClient:client}))===true;
  }
  async function passwordAllowed(p) { return newPassword(p) && (await isCompromised(p))===false; }
  async function checkRecovery(kit,client,scope) {
    const p=parse(kit);
    if(!p || !(await allow(scope,p.locator,client))) return null;
    const r=await identity.lookupRecovery({locator:p.locator});
    const validRecord=isId(r?.accountId) && typeof r?.digest==='string' && digestPattern.test(r.digest);
    const id=validRecord?r.accountId:'00000000-0000-4000-8000-000000000000';
    const expected=validRecord?unhex(r.digest):new Uint8Array(32);
    const valid=await crypto.subtle.verify('HMAC',key,expected,digestBytes(id,p.locator,p.secret));
    return validRecord && valid ? {accountId:id,locator:p.locator,digest:r.digest} : null;
  }
  async function claim({challengeId,code,phone,purpose,client,accountId}) {
    if(!isToken(challengeId) || !codeValid(code)) return null;
    const c=await ownership.claim({challengeId,code,phone,purpose,trustedClient:client,...(accountId?{accountId}:{})});
    if(c?.challengeId!==challengeId || c?.phone!==phone || c?.purpose!==purpose || c?.trustedClient!==client ||
       !isId(c?.accountId) || (accountId && c.accountId!==accountId) || !isToken(c?.claimId)) return null;
    return c;
  }
  return Object.freeze({
    async beginSignup({phone,captchaToken,accepted,trustedClient}) {
      try{
        const p=exactPhone(phone);
        if(!p || accepted!==true || !(await allow('signup_begin',p,trustedClient)) || !(await captcha(captchaToken,trustedClient))) return null;
        const accountId=crypto.randomUUID();
        const challengeId=await ownership.begin({phone:p,purpose:'signup',accountId,trustedClient});
        return isToken(challengeId)?{challengeId}:null;
      }catch{return null;}
    },
    async finishSignup({phone,challengeId,code,password,accepted,trustedClient}) {
      try{
        const p=exactPhone(phone),consent=registrationAcceptance(accepted);
        if(!p || !consent || !(await allow('signup_finish',p,trustedClient)) || !(await passwordAllowed(password))) return null;
        const proof=await claim({challengeId,code,phone:p,purpose:'signup',client:trustedClient});
        if(!proof) return null;
        const r=await newKit(proof.accountId);
        const result=await identity.provision({accountId:proof.accountId,phone:p,claimId:proof.claimId,password,consent,
          recoveryLocator:r.locator,recoveryDigest:r.digest});
        if(result!==proof.accountId) return null;
        return {accountId:result,recoveryKit:r.kit}; // show once only; not a session
      }catch{return null;}
    },
    async beginRecovery({recoveryKit,newPhone,captchaToken,trustedClient}) {
      try{
        const phone=exactPhone(newPhone);
        if(!phone || !(await allow('recovery_phone',phone,trustedClient)) || !(await captcha(captchaToken,trustedClient))) return null;
        const r=await checkRecovery(recoveryKit,trustedClient,'recovery_begin');
        if(!r) return null;
        const challengeId=await ownership.begin({phone,purpose:'recovery',accountId:r.accountId,trustedClient});
        return isToken(challengeId)?{challengeId}:null;
      }catch{return null;}
    },
    async finishRecovery({recoveryKit,newPhone,challengeId,code,newPassword,trustedClient}) {
      try{
        const phone=exactPhone(newPhone);
        if(!phone || !(await allow('recovery_finish_phone',phone,trustedClient)) || !(await passwordAllowed(newPassword))) return null;
        const r=await checkRecovery(recoveryKit,trustedClient,'recovery_finish');
        if(!r) return null;
        const proof=await claim({challengeId,code,phone,purpose:'recovery',client:trustedClient,accountId:r.accountId});
        if(!proof) return null;
        const next=await newKit(r.accountId);
        const ok=await identity.recover({accountId:r.accountId,phone,claimId:proof.claimId,newPassword,
          expectedLocator:r.locator,expectedDigest:r.digest,nextLocator:next.locator,nextDigest:next.digest});
        if(ok!==true) return null;
        return {accountId:r.accountId,recoveryKit:next.kit};
      }catch{return null;}
    },
  });
}
