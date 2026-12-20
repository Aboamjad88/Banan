import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { backend, backendUrl } from '../backend';
import { signListingPhotos } from '../listingApi';
import { messageTime } from '../chatPresentation';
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
  const [items, setItems] = useState(/** @type {{id: string, title: string, last_text: string | null, last_sender: string | null, last_at: string | null, thumbnail?: string}[]} */ ([]));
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
        const rows = /** @type {{id: string, listing_id: string | null, last_text: string | null, last_sender: string | null, last_at: string | null}[]} */ (chats.data ?? []);
        const ids = [...new Set(rows.flatMap(chat => chat.listing_id ? [chat.listing_id] : []))];
        const listings = ids.length ? await client.from('listings').select('id,title').in('id', ids) : null;
        const names = new Map((listings?.data || []).map(listing => [listing.id, listing.title]));
        const threads = rows.map(chat => ({ ...chat, title: (chat.listing_id && names.get(chat.listing_id)) || (chat.listing_id ? 'Listing conversation' : 'Removed listing') }));
        const valid = () => current && started === version && isPrivateViewCurrent(gate.current, epoch);
        if (!valid()) return;
        setItems(threads);
        setStatus(rows.length ? '' : 'No conversations yet.');
        // Covers are optional and must never delay or prevent opening a conversation.
        try {
          const visibleIds = [...names.keys()];
          if (!visibleIds.length) return;
          const photos = await client.from('listing_photos').select('listing_id,path')
            .in('listing_id', visibleIds).eq('position', 0);
          if (!valid() || photos.error) return;
          const urls = await signListingPhotos(client, photos.data.map(photo => photo.path), backendUrl);
          if (!valid()) return;
          const covers = new Map(photos.data.map(photo => [photo.listing_id, urls.get(photo.path)]));
          setItems(threads.map(thread => ({ ...thread, thumbnail: covers.get(thread.listing_id) })));
        } catch { /* Keep the conversation list usable without covers. */ }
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

  const loading = status === 'Loading conversations…' || status === 'Refreshing conversations…';
  return <FlatList data={items} keyExtractor={item => item.id} contentContainerStyle={styles.content}
    refreshing={loading} onRefresh={() => setRequest(value => value + 1)}
    ListEmptyComponent={<View style={styles.empty}>
      {loading ? <ActivityIndicator accessibilityLabel="Loading messages" /> : status === 'No conversations yet.' ? <>
        <View style={styles.emptyIcon}><SymbolView name={{ ios: 'bubble.left.and.bubble.right', android: 'forum', web: 'forum' }} size={38} tintColor="#184b35" /></View>
        <Text style={styles.heading}>No messages yet</Text>
        <Text style={styles.emptyText}>Open a listing and message the seller to start a conversation.</Text>
        <Link href="/" asChild><Pressable accessibilityRole="link" style={styles.browse}><Text style={styles.browseText}>Browse listings</Text></Pressable></Link>
      </> : status === 'Conversations hidden.' ? <Text style={styles.emptyText}>{status}</Text> :
        <Pressable accessibilityRole="button" style={styles.browse} onPress={() => setRequest(value => value + 1)}><Text style={styles.browseText}>{status}</Text></Pressable>}
    </View>}
    renderItem={({ item }) =>
      <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
        style={({ pressed }) => [styles.card, styles.thread, pressed && styles.pressed]}>
        <View style={styles.avatar}>
          <SymbolView name={{ ios: 'bubble.left', android: 'chat_bubble', web: 'chat_bubble' }} size={22} tintColor="#184b35" />
          {item.thumbnail ? <Image source={{ uri: item.thumbnail }} style={styles.cover} accessible={false}
            onError={() => setItems(previous => previous.map(thread => thread.id === item.id && thread.thumbnail === item.thumbnail ? { ...thread, thumbnail: undefined } : thread))} /> : null}
        </View>
        <View style={styles.threadText}>
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.preview} numberOfLines={2}>{item.last_text ? (item.last_sender === userId ? 'You: ' : '') + item.last_text : 'Open conversation'}</Text>
        </View>
        <View style={styles.trailing}>
          {!!messageTime(item.last_at) && <Text style={styles.time}>{messageTime(item.last_at)}</Text>}
        <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor="#5b665d" />
        </View>
      </Pressable>} />;
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, backgroundColor: '#f7f8f5', padding: 16, gap: 10 },
  heading: { fontSize: 22, fontWeight: '800', color: '#173b2b', textAlign: 'center' },
  empty: { alignItems: 'center', gap: 14, paddingVertical: 42, paddingHorizontal: 14 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff2ae', alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#5b665d', textAlign: 'center', lineHeight: 22, fontSize: 15 },
  browse: { backgroundColor: '#ffd21f', borderRadius: 14, padding: 14, minHeight: 44 },
  browseText: { color: '#173b2b', fontWeight: '700', textAlign: 'center' },
  pressed: { opacity: 0.75 },
  time: { color: '#5b665d', fontSize: 11, textAlign: 'right' },
  trailing: { alignItems: 'flex-end', gap: 6, maxWidth: '28%' },
  card: { padding: 14, backgroundColor: 'white', borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', marginBottom: 8 },
  thread: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  threadText: { flex: 1, minWidth: 0 },
  cover: { position: 'absolute', width: '100%', height: '100%' },
  avatar: { width: 52, height: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: '#fff2ae', alignItems: 'center', justifyContent: 'center' },
  preview: { color: '#5b665d' },
  title: { fontWeight: '700', marginBottom: 4, fontSize: 16, color: '#173b2b' },
});
