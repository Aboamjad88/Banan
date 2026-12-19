import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { backend } from '../backend';
import { useSession } from '../useSession';
import { usePrivateView } from '../usePrivateView';
import { isPrivateViewCurrent } from '../privateViewGate';

export default function Inbox() {
  const userId = useSession()?.user.id;
  if (!userId || !backend) return <Link href="/account" style={styles.content}>Sign in to view messages</Link>;
  return <Threads key={userId} userId={userId} />;
}

/** @param {{userId: string}} props */
function Threads({ userId }) {
  const [items, setItems] = useState(/** @type {{id: string, title: string, last_text: string | null}[]} */ ([]));
  const [status, setStatus] = useState('Loading conversations…');
  const [request, setRequest] = useState(0);
  const hide = useCallback(() => {
    setItems([]);
    setStatus('Conversations hidden.');
  }, []);
  const resume = useCallback(() => setRequest(value => value + 1), []);
  const gate = usePrivateView(hide, resume);

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client || !gate.current.active) return;
    const epoch = gate.current.version;
    let current = true;
    let version = 0;
    setStatus(request ? 'Refreshing conversations…' : 'Loading conversations…');
    const load = async () => {
      if (!current || !isPrivateViewCurrent(gate.current, epoch)) return;
      const started = ++version;
      try {
        const chats = await client.rpc('banana_inbox', { p_limit: 100 });
        if (!current || !isPrivateViewCurrent(gate.current, epoch)) return;
        if (chats.error) throw chats.error;
        const rows = /** @type {{id: string, listing_id: string | null, last_text: string | null}[]} */ (chats.data ?? []);
        const ids = [...new Set(rows.flatMap(chat => chat.listing_id ? [chat.listing_id] : []))];
        const listings = ids.length ? await client.from('listings').select('id,title').in('id', ids) : null;
        const names = new Map((listings?.data || []).map(listing => [listing.id, listing.title]));
        if (current && started === version && isPrivateViewCurrent(gate.current, epoch)) {
          setItems(rows.map(chat => ({ ...chat, title: (chat.listing_id && names.get(chat.listing_id)) || (chat.listing_id ? 'Listing conversation' : 'Removed listing') })));
          setStatus(rows.length ? '' : 'No conversations yet.');
        }
      } catch {
        if (current && started === version && isPrivateViewCurrent(gate.current, epoch)) {
          setItems([]);
          setStatus('Could not load messages. Tap to retry.');
        }
      }
    };
    void load();
    const channel = client.channel('native-inbox:' + userId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chats' }, () => { void load(); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chats' }, () => { void load(); })
      .subscribe(status => { if (status === 'SUBSCRIBED') void load(); });
    return () => { current = false; void client.removeChannel(channel); };
  }, [request, userId, gate]));

  return <FlatList data={items} keyExtractor={item => item.id} contentContainerStyle={styles.content}
    refreshing={false} onRefresh={() => setRequest(value => value + 1)}
    ListHeaderComponent={<Text style={styles.heading}>Messages</Text>}
    ListEmptyComponent={<Pressable style={styles.card} onPress={() => setRequest(value => value + 1)}><Text>{status}</Text></Pressable>}
    renderItem={({ item }) => <Link href={{ pathname: '/chat/[id]', params: { id: item.id } }} asChild>
      <Pressable style={[styles.card, styles.thread]}><View style={styles.avatar}><SymbolView name={{ ios: 'bubble.left', android: 'chat_bubble', web: 'chat_bubble' }} size={22} tintColor="#513b10" /></View><View style={styles.threadText}><Text style={styles.title}>{item.title}</Text>
        <Text style={styles.preview} numberOfLines={1}>{item.last_text || 'Open conversation'}</Text></View><SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor="#6c5b2c" /></Pressable>
    </Link>} />;
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, backgroundColor: '#fffcf0', padding: 16, gap: 10 },
  heading: { fontSize: 26, fontWeight: '800', color: '#302405', marginBottom: 4 },
  card: { padding: 14, backgroundColor: 'white', borderRadius: 14, borderWidth: 1, borderColor: '#e5d99e', marginBottom: 8 },
  thread: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  threadText: { flex: 1, minWidth: 0 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff0a1', alignItems: 'center', justifyContent: 'center' },
  preview: { color: '#6c5b2c' },
  title: { fontWeight: '700', marginBottom: 4 },
});
