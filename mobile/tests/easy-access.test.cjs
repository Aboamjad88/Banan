const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/app/account.jsx'), 'utf8');
const language = fs.readFileSync(path.join(__dirname, '../src/language.js'), 'utf8');
const generic = 'Could not complete that request. Check your details and connection.';

test('password visibility is opt-in, accessible and shares the same field for signup and recovery', () => {
  assert.match(source, /\[passwordVisible, setPasswordVisible\] = useState\(false\)/);
  assert.match(source, /secureTextEntry=\{!passwordVisible \|\| busy\}/);
  assert.match(source, /accessibilityLabel=\{t\(passwordVisible \? 'Hide password' : 'Show password'\)\}/);
  assert.match(source, /disabled=\{busy\} onPress=\{\(\) => setPasswordVisible\(value => !value\)\}/);
  assert.match(source, /autoComplete=\{changing \|\| mode === 'signUp' \? 'new-password' : 'current-password'\}/);
  assert.match(source, /autoCapitalize="none" autoCorrect=\{false\} spellCheck=\{false\}/);
});
test('password is hidden on submit, background, navigation and clearing', () => {
  assert.match(source, /pending\.current = true;\s+setPasswordVisible\(false\);\s+setBusy\(true\);/);
  assert.match(source, /if \(state !== 'active'\) setPasswordVisible\(false\)/);
  assert.match(source, /return \(\) => \{ listener\.remove\(\); setPasswordVisible\(false\); \}/);
  assert.match(source, /if \(!value\) setPasswordVisible\(false\)/);
  assert.match(source, /seenCode\.current = code;\s+setPasswordVisible\(false\);\s+setPassword\(''\)/);
});
test('guest entry only navigates to browse and clears the password', () => {
  assert.match(source, /mode === 'signIn' && <Button title=\{t\("Browse as guest"\)\} disabled=\{busy\} onPress=\{\(\) => \{ setPassword\(''\); setPasswordVisible\(false\); router\.push\('\/'\); \}\}/);
});
test('existing legal attestation and phone rollout remain intact', () => {
  assert.match(source, /registrationAcceptance\(legalAccepted\)/);
  assert.match(source, /phoneAuthEnabled\(process\.env\.EXPO_PUBLIC_PHONE_AUTH_ENABLED/);
  assert.match(source, /backend\.auth\.signInWithPassword\(\{ email: email\.trim\(\), password \}\)/);
});
test('new-password errors identify a verified minimum without exposing provider details', async () => {
  const { accountAuthFailureMessage: f } = await import('../src/accountAuthFeedback.js');
  for (const action of ['signUp', 'changePassword']) {
    assert.equal(f(action,{code:'weak_password',message:'Password should be at least 12 characters.'}), 'Use at least 12 characters for your password.');
    assert.equal(f(action,{name:'AuthWeakPasswordError',message:'Password should be at least 8 characters'}), 'Use at least 8 characters for your password.');
    assert.equal(f(action,{code:'weak_password',message:'private customer@example.invalid'}), 'Choose a stronger password. Try a longer passphrase.');
    assert.equal(f(action,{code:'weak_password',message:'Password should be at least 999 characters.'}), 'Choose a stronger password. Try a longer passphrase.');
    assert.equal(f(action,{code:'unexpected',message:'Password should be at least 12 characters.'}), generic);
  }
});
test('login and recovery continue to resist account enumeration', async () => {
  const { accountAuthFailureMessage:f, RESET_REQUEST_NOTICE } = await import('../src/accountAuthFeedback.js');
  for (const action of ['signIn','reset']) {
    assert.equal(f(action,{code:'weak_password',message:'Password should be at least 12 characters.'}),generic);
    assert.equal(f(action,{code:'user_not_found',message:'private customer@example.invalid'}),generic);
  }
  assert.equal(f('reset',{status:429}), RESET_REQUEST_NOTICE);
});
test('all new strings including dynamic minimum are translated', async () => {
  const { somali } = await import('../src/translations.js');
  for (const key of ['Hide password','Show password','Hide','Show','Browse as guest','Choose a stronger password. Try a longer passphrase.','Use at least {count} characters for your password.']) {
    assert.ok(somali[key] && somali[key] !== key, key);
  }
  assert.match(somali['Use at least {count} characters for your password.'].replace('{count}','12'), /12/);
  assert.ok(language.includes("somali['Use at least {count} characters for your password.'].replace('{count}', passwordLength[1])"));
});

test('international code picker covers every country/region in the source map', async () => {
  const { countryCallingCodes: rows, searchCountryCodes: search, countryFlag, callingCodeLicense } = await import('../src/countryCallingCodes.js');
  assert.equal(rows.length,245);
  assert.equal(new Set(rows.map(x=>x.region)).size,245);
  assert.equal(new Set(rows.map(x=>x.code)).size,206);
  for (const row of rows) {
    assert.match(row.region,/^[A-Z]{2}$/);
    assert.match(row.code,/^\+[1-9]\d{0,2}$/);
    assert.ok(row.en.trim() && row.so.trim());
    assert.equal(Array.from(countryFlag(row.region)).length,2);
  }
  assert.deepEqual(search('252').map(x=>x.region),['SO']);
  assert.deepEqual(search('Soomaaliya').map(x=>x.region),['SO']);
  assert.deepEqual(search('Canada').map(x=>x.code),['+1']);
  assert.ok(search('+1').some(x=>x.region==='US'));
  assert.ok(search('+1').some(x=>x.region==='CA'));
  assert.deepEqual(search('Kenya').map(x=>x.code),['+254']);
  assert.deepEqual(search('xx-not-a-country'),[]);
  assert.equal(countryFlag('001'),'');
  assert.match(callingCodeLicense,/The Libphonenumber Authors/);
  assert.match(callingCodeLicense,/Apache License/);
});
test('country picker cannot request SMS and the phone form still requires the existing rollout gate', () => {
  const picker=fs.readFileSync(path.join(__dirname,'../src/CountryCodePicker.jsx'),'utf8');
  const phone=fs.readFileSync(path.join(__dirname,'../src/PhoneAuth.jsx'),'utf8');
  assert.doesNotMatch(picker,/signInWithOtp|verifyOtp|fetch\(/);
  assert.match(picker,/visible=\{open && !disabled\}/);
  assert.match(phone,/if \(!enabled\) return null/);
  assert.match(phone,/!challengePhone && <CountryCodePicker disabled=\{busy\}/);
  assert.match(phone,/!enabled \|\| pending\.current \|\| !number \|\| !captchaToken/);
  assert.match(phone,/requestPhoneCode\(\{ enabled, auth, phone: number, intent, accepted, captchaToken: challengeToken \}\)/);
});
