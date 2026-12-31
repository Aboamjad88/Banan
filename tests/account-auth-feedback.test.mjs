import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accountAuthFailureMessage, isAccountRateLimited, RESET_REQUEST_NOTICE} from '../mobile/src/accountAuthFeedback.js';

test('rate limits are recognized without displaying provider messages', () => {
  for (const error of [{status: 429}, {code: 'over_email_send_rate_limit'}, {code: 'over_request_rate_limit'}]) {
    assert.equal(isAccountRateLimited(error), true);
    assert.match(accountAuthFailureMessage('signUp', error), /wait a few minutes/i);
  }
  for (const error of [null, '429', {status: 400, message: 'private provider detail'}]) {
    assert.equal(isAccountRateLimited(error), false);
    assert.doesNotMatch(accountAuthFailureMessage('signIn', error), /private provider detail/);
  }
});

test('recovery rate limits use the same neutral notice as a successful request', () => {
  assert.equal(accountAuthFailureMessage('reset', {status: 429}), RESET_REQUEST_NOTICE);
  assert.equal(accountAuthFailureMessage('reset', {code: 'over_email_send_rate_limit'}), RESET_REQUEST_NOTICE);
  const screen = readFileSync(new URL('../mobile/src/app/account.jsx', import.meta.url), 'utf8');
  assert.match(screen, /setStatus\(RESET_REQUEST_NOTICE\)/);
  assert.match(screen, /accountAuthFailureMessage\(action, error\)/);
});

import { validateAccountInput, passwordByteLength, validAccountEmail, emailRetrySeconds, CONFIRMATION_REQUEST_NOTICE, EMAIL_LINK_NOTICE, PASSWORD_HINT, EMAIL_RETRY_SECONDS, emailLinkFlowOptions } from '../mobile/src/accountAuthFeedback.js';
import { somali } from '../mobile/src/translations.js';

test('malformed email addresses are stopped without rejecting ordinary plus-addresses', () => {
  for (const input of ['', 'harun', 'u@', 'u@example', 'u@.com', 'u@ex..com', 'u @example.com', 'u@@example.com']) {
    for (const action of ['signUp', 'signIn', 'reset', 'resend']) assert.equal(validateAccountInput(action, input, 'long-passphrase'), 'Enter a valid email.');
  }
  for (const input of ['name@example.com', '  name+banana@example.co.uk  ', "o'neil@example.com"]) assert.equal(validAccountEmail(input), true);
});

test('password bounds apply to creation and recovery, not existing sign-in', () => {
  for (const action of ['signUp', 'changePassword']) {
    assert.equal(validateAccountInput(action, 'test@example.com', 'a'.repeat(5)), 'Use at least 6 characters for your password.');
    assert.equal(validateAccountInput(action, 'test@example.com', 'a'.repeat(6)), '');
    assert.equal(validateAccountInput(action, 'test@example.com', 'a'.repeat(72)), '');
    assert.equal(validateAccountInput(action, 'test@example.com', 'a'.repeat(73)), 'Your password is too long. Use fewer characters.');
    assert.equal(validateAccountInput(action, 'test@example.com', 'é'.repeat(36)), '');
    assert.equal(validateAccountInput(action, 'test@example.com', 'é'.repeat(37)), 'Your password is too long. Use fewer characters.');
  }
  assert.equal(passwordByteLength('😀'), 4);
  assert.equal(validateAccountInput('signIn', 'test@example.com', 'oldpass'), '');
  assert.equal(validateAccountInput('reset', 'test@example.com', ''), '');
});

test('cooldown counts down without rounding below one second', () => {
  assert.equal(EMAIL_RETRY_SECONDS, 60);
  assert.equal(emailRetrySeconds(61000, 1000), 60);
  assert.equal(emailRetrySeconds(61000, 60001), 1);
  assert.equal(emailRetrySeconds(61000, 61000), 0);
  assert.equal(emailRetrySeconds(61000, 62000), 0);
});

test('resend and login feedback do not reveal account existence or raw provider errors', () => {
  for (const error of [{code:'user_not_found'}, {code:'email_exists'}, {status:429}, {message:'private details'}, null]) {
    assert.equal(accountAuthFailureMessage('resend', error), CONFIRMATION_REQUEST_NOTICE);
  }
  assert.equal(accountAuthFailureMessage('signIn', {code:'invalid_credentials'}), accountAuthFailureMessage('signIn', {code:'email_not_confirmed'}));
});

test('registration help and resend messages have Somali translations', () => {
  for (const key of [CONFIRMATION_REQUEST_NOTICE, EMAIL_LINK_NOTICE, PASSWORD_HINT, RESET_REQUEST_NOTICE, 'Resend confirmation email', 'Please wait before requesting another email.', 'Wait before requesting another email:', 'Enter a valid email.', 'Your password is too long. Use fewer characters.', 'Could not sign in. Check your email and password, confirm your email, or reset your password.']) {
    assert.ok(somali[key], key);
    assert.notEqual(somali[key], key);
  }
});

const screen = readFileSync(new URL('../mobile/src/app/account.jsx', import.meta.url), 'utf8');
// Run the real screen handler in isolation with mock Supabase calls and state.
// No network, email, SMS, credentials, account writes or native build.
function handler({email='test@example.com', password='valid-password', legalAccepted=true, retryAt=0, errors={}, pendingStart=false, exchangePending=false}={}) {
  const calls=[], statuses=[], modes=[], retries=[];
  const pending={current:pendingStart}, emailExchangePending={current:exchangePending}, emailRetryAt={current:retryAt};
  const auth=Object.fromEntries(['signUp','signInWithPassword','resetPasswordForEmail','updateUser','resend','signOut'].map(name=>[name,async (...args)=>{
    calls.push([name,...args]);
    return {data:{session:null},error:errors[name]??null};
  }]));
  const body=screen.slice(screen.indexOf('  async function authenticate(action)'),screen.indexOf('  async function authenticateApple()'));
  const names=['backend','pending','emailExchangePending','emailRetryAt','email','password','legalAccepted','emailRedirect','registrationAcceptance','setStatus','setBusy','setPasswordVisible','setRetrySeconds','setMode','setLegalAccepted','setPassword','setPhoneMode','validateAccountInput','emailRetrySeconds','EMAIL_RETRY_SECONDS','RESET_REQUEST_NOTICE','CONFIRMATION_REQUEST_NOTICE','accountAuthFailureMessage'];
  const noop=()=>{};
  const values=[{auth},pending,emailExchangePending,emailRetryAt,email,password,legalAccepted,'bananamarket-test://account',accepted=>accepted?{terms:'test'}:null,v=>statuses.push(v),noop,noop,v=>retries.push(v),v=>modes.push(v),noop,noop,noop,validateAccountInput,emailRetrySeconds,EMAIL_RETRY_SECONDS,RESET_REQUEST_NOTICE,CONFIRMATION_REQUEST_NOTICE,accountAuthFailureMessage];
  const authenticate=new Function(...names,body+'\nreturn authenticate;')(...values);
  return {authenticate,calls,statuses,modes,retries,pending,emailRetryAt};
}
test('screen blocks invalid signup before touching auth and does not start a cooldown', async () => {
  for(const opts of [{email:'not-email'}, {password:'short'}, {password:'a'.repeat(73)}, {legalAccepted:false}]) {
    const h=handler(opts); await h.authenticate('signUp');
    assert.equal(h.calls.length,0); assert.equal(h.retries.length,0);
    assert.ok(h.statuses.at(-1)); assert.equal(h.pending.current,false);
  }
});
test('screen submits valid signup with the exact accepted metadata and blocks immediate resend', async () => {
  const h=handler({email:'  test@example.com  '});
  await h.authenticate('signUp');
  assert.deepEqual(h.calls[0],['signUp',{email:'test@example.com',password:'valid-password',options:{emailRedirectTo:'bananamarket-test://account',data:{terms:'test'}}}]);
  assert.equal(h.statuses.at(-1),CONFIRMATION_REQUEST_NOTICE);
  assert.equal(h.modes.at(-1),'confirmEmail');
  assert.equal(h.retries.at(-1),60);
  await h.authenticate('resend'); assert.equal(h.calls.length,1);
});
test('screen resends only existing signup confirmation, not a new signup or password reset', async () => {
  for(const error of [undefined,{status:429},{code:'user_not_found'}]) {
    const h=handler({errors:{resend:error}});
    await h.authenticate('resend');
    assert.deepEqual(h.calls,[['resend',{type:'signup',email:'test@example.com',options:{emailRedirectTo:'bananamarket-test://account'}}]]);
    assert.equal(h.statuses.at(-1),CONFIRMATION_REQUEST_NOTICE); assert.equal(h.pending.current,false);
  }
});
test('screen recovery and change-password preserve the server controls',async () => {
  const reset=handler({password:'',errors:{resetPasswordForEmail:{status:429}}});
  await reset.authenticate('reset');
  assert.deepEqual(reset.calls,[['resetPasswordForEmail','test@example.com',{redirectTo:'bananamarket-test://account'}]]);
  assert.equal(reset.statuses.at(-1),RESET_REQUEST_NOTICE);
  const changed=handler(); await changed.authenticate('changePassword');
  assert.deepEqual(changed.calls,[['updateUser',{password:'valid-password'}]]);
  const bad=handler({password:'short'}); await bad.authenticate('changePassword'); assert.equal(bad.calls.length,0);
});
test('screen preserves existing short-password login and blocks concurrent auth',async () => {
  const old=handler({password:'oldpass'}); await old.authenticate('signIn');
  assert.deepEqual(old.calls,[['signInWithPassword',{email:'test@example.com',password:'oldpass'}]]);
  for(const opts of [{pendingStart:true},{exchangePending:true},{retryAt:Date.now()+60000}]) {
    const h=handler(opts); await h.authenticate('resend'); assert.equal(h.calls.length,0);
  }
});
test('screen includes help, retry guard, secure password toggle, and safe invalid-link status', () => {
  assert.match(screen,/t\(PASSWORD_HINT\)/);
  assert.match(screen,/retrySeconds > 0/);
  assert.match(screen,/secureTextEntry=\{!passwordVisible \|\| busy\}/);
  assert.match(screen,/parsed\.queryParams\?\.error_code\) setStatus\(EMAIL_LINK_NOTICE\)/);
  assert.match(screen,/emailExchangePending\.current = true/);
  assert.doesNotMatch(screen,/setStatus\(parsed\.queryParams/);
});


test('native callback selects the correct concurrent PKCE flow and rejects invalid IDs', () => {
  const first = 'a'.repeat(32), second = 'b'.repeat(32);
  assert.deepEqual(emailLinkFlowOptions(first), {flowId:first});
  assert.deepEqual(emailLinkFlowOptions(second), {flowId:second});
  assert.equal(emailLinkFlowOptions(undefined), undefined);
  for (const invalid of ['', null, [first, second], 'x'.repeat(32), first+'\n']) assert.equal(emailLinkFlowOptions(invalid), null);
  assert.match(screen,/emailLinkFlowOptions\(parsed\.queryParams\?\.sb_flow_id\)/);
  assert.match(screen,/exchangeCodeForSession\(code, flowOptions\)/);
  assert.match(screen,/flowOptions === null/);
});

test('welcome separates registration, login and phone choices without weakening the phone rollout gate', () => {
  assert.match(screen, /useState\('welcome'\)/);
  assert.match(screen, /mode === 'welcome' && !changing/);
  assert.match(screen, /phoneAvailable && <Button title=\{t\("Continue with phone number"\)\}/);
  assert.match(screen, /mode === 'phoneChoose' && phoneAvailable && !phoneMode/);
  assert.match(screen, /chooseAccess\('signUp'\)/);
  assert.match(screen, /chooseAccess\('signIn'\)/);
  assert.match(screen, /phoneAvailable && phoneMode && !changing/);
  assert.equal(PASSWORD_HINT, 'Use at least 6 characters. A longer password is safer.');
  assert.ok(somali['Continue with phone number']);
  assert.ok(somali['Back to welcome']);
  assert.ok(somali['Send SMS code']);
});

test('six-character password reaches hosted signup and recovery APIs while five is blocked', async () => {
  const signup=handler({password:'six123'}); await signup.authenticate('signUp');
  assert.equal(signup.calls[0][0],'signUp'); assert.equal(signup.calls[0][1].password,'six123');
  const recovery=handler({password:'six123'}); await recovery.authenticate('changePassword');
  assert.deepEqual(recovery.calls,[['updateUser',{password:'six123'}]]);
  for (const action of ['signUp','changePassword']) {
    const h=handler({password:'five1'}); await h.authenticate(action); assert.equal(h.calls.length,0);
  }
});

test('guest browsing is primary and does not create a user or send verification', () => {
  const welcome = screen.slice(screen.indexOf("mode === 'welcome' && !changing"),screen.indexOf("mode === 'confirmEmail' && !changing"));
  assert.ok(welcome.indexOf('Browse as guest') < welcome.indexOf('Create an account'));
  assert.match(welcome,/variant="primary" title=\{t\("Browse as guest"\)\}/);
  const browse = screen.slice(screen.indexOf('function browseWithoutAccount()'),screen.indexOf('const label = changing'));
  assert.match(browse,/router.replace\('\/'\)/);
  assert.doesNotMatch(browse,/auth\.|authenticate\(|signInAnonymously/);
});
test('unconfirmed email signup offers immediate guest browse, clear instructions and neutral resend', async () => {
  const h=handler({password:'six123'}); await h.authenticate('signUp');
  assert.equal(h.modes.at(-1),'confirmEmail');
  const confirm=screen.slice(screen.indexOf("mode === 'confirmEmail' && !changing"),screen.indexOf("mode === 'phoneChoose' && phoneAvailable"));
  for(const label of ['Check your email','Browse as guest','I confirmed my email — sign in','Resend confirmation email','Use a different email']) assert.ok(confirm.includes(label),label);
  assert.match(confirm,/retrySeconds > 0/);
  assert.match(confirm,/authenticate\('resend'\)/);
  assert.ok(somali['Check your email']);
  assert.ok(somali['Sign in to message seller']);
});
test('guest contact CTA navigates to account without calling chat APIs', () => {
  const listing=readFileSync(new URL('../mobile/src/app/listings/[id].jsx',import.meta.url),'utf8');
  assert.match(listing, /!userId && !listing.sold && listing.seller_id/);
  assert.match(listing, /title=\{t\("Sign in to message seller"\)\} onPress=\{\(\) => router.push\('\/account'\)\}/);
  assert.match(listing, /if \(!backend \|\| !canReport \|\| busy/);
});
