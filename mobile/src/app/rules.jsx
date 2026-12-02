import { useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text } from 'react-native';
import { Link, router } from 'expo-router';
import { backend } from '../backend';
import { useSession } from '../useSession';

export default function Rules() {
  const userId = useSession()?.user.id;
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function accept() {
    if (!backend || !userId || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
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
    <Text>Post accurate information about items you have the right to sell. Use your own photos or photos you have permission to use.</Text>
    <Text>Scams, counterfeit or stolen goods, weapons, illegal drugs, sexual content, threats, harassment, and sharing someone else’s private information without permission are prohibited.</Text>
    <Text>Use Report on a listing or message to contact moderators. You can block an account from its conversation.</Text>
    <Text>Listings can be held for review and removed when they break these rules.</Text>
    {userId ? <Button title="Accept marketplace rules" onPress={accept} disabled={busy} />
      : <Link href="/account">Sign in to accept the rules</Link>}
    {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { backgroundColor: '#fffcf0', flexGrow: 1, gap: 16, padding: 18 },
  heading: { fontSize: 24, fontWeight: '700' },
});
