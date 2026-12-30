import { t, useLanguage } from '../language';
import { useCallback, useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { backend } from '../backend';
import { useSession } from '../useSession';
import { usePrivateView } from '../usePrivateView';
import { isPrivateViewCurrent } from '../privateViewGate';
import { blockedNames, listBlockedIds, unblockOwnedAccount } from '../blockedApi';

export default function Blocked() {
  useLanguage();
  const userId = useSession()?.user.id;
  return userId ? <BlockedAccounts key={userId} userId={userId} /> : <Text>{t("Sign in to manage blocked accounts.")}</Text>;
}

/** @param {{userId: string}} props */
function BlockedAccounts({ userId }) {
  useLanguage();
  const [items, setItems] = useState(/** @type {{id: string, name: string}[]} */ ([]));
  const [status, setStatus] = useState('Loading…');
  const [busy, setBusy] = useState(false);
  const [request, setRequest] = useState(0);
  const mutation = useRef(false);
  const generation = useRef(0);
  const hide = useCallback(() => { setItems([]); setStatus('Loading…'); }, []);
  const reload = useCallback(() => { generation.current += 1; setRequest(generation.current); }, []);
  const gate = usePrivateView(hide, reload);

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client || !gate.current.active) return;
    const epoch = gate.current.version;
    let current = true;
    const valid = () => current && request === generation.current && isPrivateViewCurrent(gate.current, epoch);
    setItems([]);
    setStatus('Loading blocked accounts…');
    const load = async () => {
      try {
        const ids = await listBlockedIds(client, userId, valid);
        if (!valid()) return;
        setItems(ids.map(id => ({ id, name: 'Marketplace user' })));
        setStatus(ids.length ? '' : 'No blocked accounts.');
        const names = await blockedNames(client, ids, valid);
        if (valid()) setItems(previous => previous.map(item => ({ ...item, name: names.get(item.id) || item.name })));
      } catch {
        if (valid()) setStatus('Could not load blocked accounts.');
      }
    };
    void load();
    return () => { current = false; };
  }, [gate, userId, request]));

  /** @param {string} id */
  async function unblock(id) {
    const client = backend;
    if (!client || mutation.current || !gate.current.active) return;
    const epoch = gate.current.version;
    mutation.current = true;
    setBusy(true);
    try {
      await unblockOwnedAccount(client, userId, id);
      if (isPrivateViewCurrent(gate.current, epoch)) {
        setItems(previous => previous.filter(item => item.id !== id));
        reload();
      } else if (gate.current.active) reload();
    } catch {
      if (isPrivateViewCurrent(gate.current, epoch)) setStatus('Could not confirm unblock. Refresh to check.');
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }

  return <ScrollView contentContainerStyle={styles.content}>
    {status ? <Text accessibilityRole="alert">{t(status)}</Text> : null}
    <Button title="Refresh blocked accounts" onPress={reload} disabled={busy} color="#184b35" />
    {items.map(item => <View style={styles.row} key={item.id}><Text style={styles.name}>{item.name}</Text>
      <Button title={t("Unblock")} accessibilityLabel={'Unblock ' + item.name} onPress={() => unblock(item.id)} disabled={busy} color="#184b35" /></View>)}
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 16, flexGrow: 1, backgroundColor: '#f7f8f5' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 12, padding: 12, backgroundColor: 'white' },
  name: { flex: 1, color: '#173b2b', fontWeight: '600' },
});
