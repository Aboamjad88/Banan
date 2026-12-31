import { t, useLanguage } from './language';
import { useEffect, useRef, useState } from 'react';
import { Button, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { PhoneCaptcha } from './PhoneCaptcha';
import { CountryCodePicker } from './CountryCodePicker';
import {
  normalizePhoneNumber, PHONE_CODE_COOLDOWN_MS, phoneCooldownSeconds,
  requestPhoneCode, validPhoneCode, verifyPhoneCode,
} from './phoneAuth';

/**
 * @param {{
 *   auth: import('@supabase/supabase-js').SupabaseClient['auth'],
 *   enabled: boolean,
 *   intent: import('./phoneAuth').PhoneIntent,
 *   onCancel: () => void,
 *   onVerified: () => void,
 * }} props
 */
export function PhoneAuth({ auth, enabled, intent, onCancel, onVerified }) {
  useLanguage();
  const pending = useRef(false);
  const [phone, setPhone] = useState('+252');
  const [challengePhone, setChallengePhone] = useState('');
  const [token, setToken] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaAttempt, setCaptchaAttempt] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(0);
  const creating = intent === 'signUp';
  const seconds = phoneCooldownSeconds(cooldownUntil, now);

  useEffect(() => {
    if (seconds === 0) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [seconds, now]);

  async function send() {
    const number = challengePhone || normalizePhoneNumber(phone);
    if (!enabled || pending.current || !number || !captchaToken || (creating && !accepted) || Date.now() < cooldownUntil) return;
    pending.current = true;
    setBusy(true);
    setStatus('');
    setToken('');
    // Also cool down unsuccessful requests; authoritative throttling is server-side.
    const askedAt = Date.now();
    setNow(askedAt);
    setCooldownUntil(askedAt + PHONE_CODE_COOLDOWN_MS);
    // A CAPTCHA token is single-use, even when the SMS request fails.
    const challengeToken = captchaToken;
    setCaptchaToken('');
    setCaptchaAttempt(value => value + 1);
    try {
      const canonical = await requestPhoneCode({ enabled, auth, phone: number, intent, accepted, captchaToken: challengeToken });
      setChallengePhone(canonical);
      setStatus('If this request is eligible, a verification code will arrive by SMS.');
    } catch {
      setStatus('Could not request a code. Check your number and try again after the wait.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function verify() {
    if (!enabled || pending.current || !challengePhone || !validPhoneCode(token)) return;
    pending.current = true;
    setBusy(true);
    setStatus('');
    try {
      await verifyPhoneCode({ enabled, auth, challengePhone, token });
      setToken('');
      onVerified();
    } catch {
      setToken('');
      setStatus('Could not verify the code. Check it or request a new one.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!enabled) return null;
  return <View style={styles.content}>
    <Text style={styles.title}>{t(creating ? 'Create an account with phone' : 'Sign in with phone')}</Text>
    <Text>{t("Enter your number with its country code, such as +252 for Somalia. We use the number to verify your access through an SMS delivery provider; it does not appear on your public seller profile.")}</Text>
    {!challengePhone && <CountryCodePicker disabled={busy} onSelect={code => { setPhone(code); setStatus(''); }} />}
    <TextInput style={styles.input} accessibilityLabel={t("Phone number")} placeholder="+252 ..."
      autoComplete="tel" keyboardType="phone-pad" value={challengePhone || phone} maxLength={26}
      editable={!busy && !challengePhone} onChangeText={setPhone} />
    {creating && !challengePhone && <>
      <Pressable style={styles.consent} accessibilityRole="checkbox" accessibilityState={{ checked: accepted }}
        onPress={() => setAccepted(value => !value)} disabled={busy}>
        <Text style={styles.check}>{accepted ? '☑' : '☐'}</Text>
        <Text style={styles.consentText}>{t("I confirm I am at least 18 and legally able to accept these terms where I live. If local law requires a higher age, I meet it. I agree to the Terms of Service and acknowledge the Privacy Policy.")}</Text>
      </Pressable>
      <View style={styles.links}>
        <Link href="/terms" style={styles.link}>{t("Terms of Service")}</Link>
        <Link href="/privacy" style={styles.link}>{t("Privacy Policy")}</Link>
      </View>
    </>}
    <Text>{t("The security check is provided by hCaptcha, which may process device and network information to prevent abuse.")}</Text>
    <Text>{t(challengePhone ? 'Complete this check if you need another code.' : 'Complete the security check before requesting an SMS.')}</Text>
    <PhoneCaptcha key={captchaAttempt} siteKey={process.env.EXPO_PUBLIC_PHONE_CAPTCHA_SITE_KEY || ''}
      origin={process.env.EXPO_PUBLIC_PHONE_CAPTCHA_ORIGIN || ''} onToken={setCaptchaToken} />
    {challengePhone ? <>
      <TextInput style={styles.input} accessibilityLabel={t("SMS verification code")} placeholder={t("6-digit code")}
        keyboardType="number-pad" autoComplete="one-time-code"
        maxLength={6} value={token} onChangeText={setToken} editable={!busy} />
      <Button title={t("Verify code")} onPress={verify} disabled={busy || !validPhoneCode(token)} />
      <Button title={seconds ? t('Wait before requesting another code:') + ' ' + seconds + 's' : t('Send another code')} onPress={send} disabled={busy || seconds > 0 || !captchaToken} />
      <Button title={t("Edit phone number")} disabled={busy} onPress={() => {
        setChallengePhone('');
        setToken('');
        setStatus('');
      }} />
    </> : <Button title={seconds ? t('Wait before requesting another code:') + ' ' + seconds + 's' : t('Send SMS code')} onPress={send}
      disabled={busy || seconds > 0 || !captchaToken || !normalizePhoneNumber(phone) || (creating && !accepted)} />}
    <Button title={t("Back to welcome")} onPress={onCancel} disabled={busy} />
    {status ? <Text accessibilityRole="alert">{t(status)}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  content: { gap: 14 },
  title: { fontSize: 22, fontWeight: '700' },
  input: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#a48d48', backgroundColor: 'white' },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  consentText: { flex: 1 },
  check: { fontSize: 22, lineHeight: 26 },
  links: { flexDirection: 'row', gap: 16, flexWrap: 'wrap' },
  link: { fontWeight: '700', textDecorationLine: 'underline' },
});
