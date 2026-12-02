import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { backend } from '../backend';
import { useSession } from '../useSession';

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

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client) return;
    let current = true;
    let version = 0;
    setStatus(request ? 'Refreshing conversations…' : 'Loading conversations…');
    const load = async () => {
      const started = ++version;
      try {
        const chats = await client.from('chats').select('id,listing_id,last_text')
          .or('buyer_id.eq.' + userId + ',seller_id.eq.' + userId)
          .order('last_at', { ascending: false, nullsFirst: false }).limit(100);
        if (chats.error) throw chats.error;
        const ids = [...new Set(chats.data.map(chat => chat.listing_id).filter(Boolean))];
        const listings = ids.length ? await client.from('listings').select('id,title').in('id', ids) : null;
        if (listings?.error) throw listings.error;
        const names = new Map((listings?.data || []).map(listing => [listing.id, listing.title]));
        if (current && started === version) {
          setItems(chats.data.map(chat => ({ ...chat, title: names.get(chat.listing_id) || 'Listing conversation' })));
          setStatus(chats.data.length ? '' : 'No conversations yet.');
        }
      } catch {
        if (current && started === version) {
          setItems([]);
          setStatus('Could not load messages. Tap to retry.');
        }
      }
    };
    void load();
    const channel = client.channel('native-inbox:' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, () => { void load(); })
      .subscribe();
    return () => { current = false; void client.removeChannel(channel); };
  }, [request, userId]));

  return <FlatList data={items} keyExtractor={item => item.id} contentContainerStyle={styles.content}
    refreshing={false} onRefresh={() => setRequest(value => value + 1)}
    ListEmptyComponent={<Pressable onPress={() => setRequest(value => value + 1)}><Text>{status}</Text></Pressable>}
    renderItem={({ item }) => <Link href={{ pathname: '/chat/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.card}><Text style={styles.title}>{item.title}</Text>
        <Text numberOfLines={1}>{item.last_text || 'Open conversation'}</Text></Pressable>
    </Link>} />;
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, backgroundColor: '#fffcf0', padding: 16, gap: 10 },
  card: { padding: 14, backgroundColor: 'white', borderRadius: 8 },
  title: { fontWeight: '700', marginBottom: 4 },
});
