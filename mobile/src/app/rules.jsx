import { MeetupSafety } from '../MeetupSafety';
import { useRef, useState } from 'react';
import { Button, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { backend } from '../backend';
import { useSession } from '../useSession';

export default function Rules() {
  const userId = useSession()?.user.id;
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [eligibilityAccepted, setEligibilityAccepted] = useState(false);
  const [notice, setNotice] = useState('');

  async function accept() {
    if (!backend || !userId || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      if (!eligibilityAccepted) {
        setNotice('Confirm the age and legal-capacity requirements before continuing.');
        return;
      }
      const legal = await backend.rpc('banana_accept_account_eligibility', {
        p_terms_version: '2026-12-15',
        p_privacy_version: '2026-12-15',
        p_age_confirmed: true,
        p_capacity_confirmed: true,
      });
      if (legal.error || legal.data !== true) throw legal.error || new Error('Eligibility acceptance was not confirmed');
      const { data, error } = await backend.rpc('banana_accept_marketplace_rules', { p_version: '2026-12' });
      if (error || data !== true) throw error || new Error('Acceptance was not confirmed');
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch {
      setNotice('Could not save your acceptance. Try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.heading}>Marketplace rules</Text>
    <Text>To register and use marketplace features, you must be at least 18 and legally able to accept these terms where you live. A higher age or additional consent may apply under local law. This is a self-attestation; the app does not independently verify age.</Text>
    <View style={styles.links}><Link href="/terms">Read the Terms of Service</Link><Link href="/privacy">Read the Privacy Notice</Link></View>
    {userId ? <Pressable style={styles.consent} accessibilityRole="checkbox" accessibilityState={{ checked: eligibilityAccepted }} onPress={() => setEligibilityAccepted(!eligibilityAccepted)}>
      <Text style={styles.check}>{eligibilityAccepted ? '☑' : '☐'}</Text>
      <Text>I confirm I meet the 18+ and applicable legal-capacity requirements, and accept the current Terms of Service and acknowledge the Privacy Notice.</Text>
    </Pressable> : null}
    <Text>Post accurate information about items you have the right to sell. Use your own photos or photos you have permission to use.</Text>
    <Text>Scams, counterfeit or stolen goods, weapons, illegal drugs, sexual content, threats, harassment, and sharing someone else’s private information without permission are prohibited.</Text>
    <Text>Use Report on a listing or message to contact moderators. You can block an account from its conversation.</Text>
    <Link href="/support" style={styles.supportLink}>Help &amp; support</Link>
    <MeetupSafety initiallyExpanded />
    <Text>Listings can be held for review and removed when they break these rules.</Text>
    {userId ? <Button title="Accept and continue" onPress={accept} disabled={busy || !eligibilityAccepted} />
      : <Link href="/account">Sign in to accept the rules</Link>}
    {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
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
