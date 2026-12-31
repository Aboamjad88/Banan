import { t, useLanguage } from '../language';
import { acceptGuestRules, useKnownSession } from '../StartupRulesGate';
import { LanguageSelector } from '../LanguageSelector';
import { MeetupSafety } from '../MeetupSafety';
import { useCallback, useRef, useState } from 'react';
import { Button, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, router, useFocusEffect } from 'expo-router';
import { backend, createRulesAcceptanceClient } from '../backend';
import { readRulesAcceptance, saveRulesAcceptance } from '../rulesAcceptance';

/** @param {{userId: string, token: string}} props */
function RulesConsent({ userId, token }) {
  useLanguage();
  const pending = useRef(false);
  const generation = useRef(0);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(/** @type {{legal: boolean, rules: boolean}|null} */ (null));
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);

  useFocusEffect(useCallback(() => {
    const current = ++generation.current;
    setSaved(null);
    setConfirmed(false);
    setNotice('');
    setBusy(false);
    pending.current = false;
    (async () => {
      try {
        const state = await readRulesAcceptance(createRulesAcceptanceClient(token));
        if (generation.current === current) setSaved(state);
      } catch {
        if (generation.current === current) setNotice('Could not check your saved acceptance. Try again.');
      }
    })();
    return () => { generation.current++; };
  }, [token, retry]));

  const checked = saved?.legal === true || confirmed;
  async function accept() {
    if (!backend || !saved || !checked || pending.current) return;
    const current = generation.current;
    pending.current = true;
    setBusy(true);
    setNotice('');
    try {
      const { data, error } = await backend.auth.getSession();
      if (error || data.session?.user.id !== userId || data.session?.access_token !== token ||
          generation.current !== current) throw new Error('Account changed');
      if (!saved.rules) {
        await saveRulesAcceptance(createRulesAcceptanceClient(token), saved.legal, checked);
      }
      if (generation.current !== current) return;
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch {
      if (generation.current === current) setNotice('Could not save your acceptance. Try again.');
    } finally {
      if (generation.current === current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return <>
    {saved ? <>
      <Pressable style={styles.consent} accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled: busy || saved.legal }}
        onPress={() => setConfirmed(value => !value)} disabled={busy || saved.legal}>
        <Text style={styles.check}>{checked ? '☑' : '☐'}</Text>
        <Text style={{ flex: 1 }}>{t("I confirm I meet the 18+ and applicable legal-capacity requirements, and accept the current Terms of Service and acknowledge the Privacy Notice.")}</Text>
      </Pressable>
      {saved.rules ? <Text accessibilityRole="text">{t("Marketplace rules accepted.")}</Text> : null}
      <Button title={saved.rules ? t("Continue") : t("Accept and continue")} onPress={accept} disabled={busy || !checked} />
    </> : notice ? <Button title={t("Retry checking acceptance")} onPress={() => setRetry(value => value + 1)} />
      : <Text>{t("Checking saved acceptance…")}</Text>}
    {notice ? <Text accessibilityRole="alert">{t(notice)}</Text> : null}
  </>;
}

function GuestRulesConsent() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  async function accept() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await acceptGuestRules();
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch { setNotice('Could not save your acceptance. Try again.'); }
    finally { pending.current = false; setBusy(false); }
  }
  return <>
    <Text>{t("You can browse without an account. You must sign in and accept the account rules before selling or messaging.")}</Text>
    <Button title={t("I agree — browse Banana")} onPress={accept} disabled={busy} />
    {notice ? <Text accessibilityRole="alert">{t(notice)}</Text> : null}
  </>;
}

export default function Rules() {
  useLanguage();
  const session = useKnownSession();
  return <ScrollView contentContainerStyle={styles.content}>
    <LanguageSelector />
    <Text style={styles.heading}>{t("Marketplace rules")}</Text>
    <Text>{t("To register and use marketplace features, you must be at least 18 and legally able to accept these terms where you live. A higher age or additional consent may apply under local law. This is a self-attestation; the app does not independently verify age.")}</Text>
    <View style={styles.links}><Link href="/terms">{t("Read the Terms of Service")}</Link><Link href="/privacy">{t("Read the Privacy Notice")}</Link></View>
    <Text>{t("Post accurate information about items you have the right to sell. Use your own photos or photos you have permission to use.")}</Text>
    <Text>{t("Scams, counterfeit or stolen goods, weapons, illegal drugs, sexual content, threats, harassment, and sharing someone else’s private information without permission are prohibited.")}</Text>
    <Text>{t("Use Report on a listing or message to contact moderators. You can block an account from its conversation.")}</Text>
    <Link href="/support" style={styles.supportLink}>{t("Help & support")}</Link>
    <Text>{t("Listings can be held for review and removed when they break these rules.")}</Text>
    {session === undefined ? <Text>{t("Checking saved acceptance…")}</Text> : session ? <RulesConsent key={session.user.id} userId={session.user.id} token={session.access_token} />
      : <GuestRulesConsent />}
    <MeetupSafety initiallyExpanded />
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { backgroundColor: '#f7f8f5', flexGrow: 1, gap: 16, padding: 18 },
  heading: { fontSize: 24, fontWeight: '700' },
  supportLink: { color: '#184b35', fontWeight: '600', textDecorationLine: 'underline', minHeight: 44, textAlignVertical: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  consent: { alignItems: 'flex-start', flexDirection: 'row', gap: 10 },
  check: { fontSize: 22 },
});
