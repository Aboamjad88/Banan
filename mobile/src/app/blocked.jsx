import { useCallback, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { backend } from '../backend';
import { useSession } from '../useSession';

export default function Blocked() {
  const userId = useSession()?.user.id;
  return userId ? <BlockedAccounts key={userId} userId={userId} /> : <Text>Sign in to manage blocked accounts.</Text>;
}

/** @param {{userId: string}} props */
function BlockedAccounts({ userId }) {
  const [items, setItems] = useState(/** @type {{id: string, name: string}[]} */ ([]));
  const [status, setStatus] = useState('Loading…');
  const [busy, setBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client) return;
    let current = true;
    const load = async () => {
      try {
        const blocks = await client.from('banana_user_blocks').select('blocked_id').eq('blocker_id', userId);
        if (blocks.error) throw blocks.error;
        const ids = blocks.data.map(block => block.blocked_id);
        const profiles = ids.length ? await client.from('profiles').select('id,name').in('id', ids) : null;
        if (profiles?.error) throw profiles.error;
        const names = new Map((profiles?.data || []).map(profile => [profile.id, profile.name]));
        if (current) {
          setItems(ids.map(id => ({ id, name: names.get(id) || 'Marketplace user' })));
          setStatus(ids.length ? '' : 'No blocked accounts.');
        }
      } catch {
        if (current) setStatus('Could not load blocked accounts.');
      }
    };
    void load();
    return () => { current = false; };
  }, [userId]));

  /** @param {string} id */
  async function unblock(id) {
    if (!backend || busy) return;
    setBusy(true);
    try {
      const { error } = await backend.from('banana_user_blocks').delete().eq('blocker_id', userId).eq('blocked_id', id);
      if (error) throw error;
      setItems(previous => previous.filter(item => item.id !== id));
      setStatus(items.length === 1 ? 'No blocked accounts.' : '');
    } catch {
      setStatus('Could not unblock this account.');
    } finally {
      setBusy(false);
    }
  }

  return <ScrollView contentContainerStyle={styles.content}>
    {status ? <Text accessibilityRole="alert">{status}</Text> : null}
    {items.map(item => <View style={styles.row} key={item.id}><Text>{item.name}</Text>
      <Button title="Unblock" onPress={() => unblock(item.id)} disabled={busy} /></View>)}
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 16, flexGrow: 1, backgroundColor: '#fffcf0' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 8, padding: 10, backgroundColor: 'white' },
});
