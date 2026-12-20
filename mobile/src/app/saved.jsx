import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { backend, listingFields, priceLabel } from '../backend';
import { useSession } from '../useSession';
import { usePrivateView } from '../usePrivateView';
import { isPrivateViewCurrent } from '../privateViewGate';
import { listingPage, pageRange } from '../marketplacePage';

export default function Saved() {
  const userId = useSession()?.user.id;
  if (!userId || !backend) return <Link href="/account" style={styles.content}>Sign in to view saved listings</Link>;
  return <SavedListings key={userId} userId={userId} />;
}

/** @param {{userId: string}} props */
function SavedListings({ userId }) {
  const [listings, setListings] = useState(/** @type {import('../backend').Listing[]} */ ([]));
  const [status, setStatus] = useState('Loading saved listings…');
  const [request, setRequest] = useState(0);

  const [page, setPage] = useState(0);
  const [hasOlder, setHasOlder] = useState(false);
  const hide = useCallback(() => {
    setListings([]);
    setHasOlder(false);
    setStatus('Loading saved listings…');
  }, []);
  const reload = useCallback(() => setRequest(value => value + 1), []);
  const gate = usePrivateView(hide, reload);

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client || !gate.current.active) return;
    let current = true;
    const epoch = gate.current.version;
    const valid = () => current && isPrivateViewCurrent(gate.current, epoch);
    setListings([]);
    setHasOlder(false);
    setStatus(request ? 'Refreshing saved listings…' : 'Loading saved listings…');
    const load = async () => {
      try {
        const { start, end } = pageRange(page);
        const favorites = await client.from('favorites').select('listing_id').eq('user_id', userId)
          .order('listing_id').range(start, end);
        if (!valid()) return;
        if (favorites.error) throw favorites.error;
        const result = listingPage(favorites.data);
        const ids = result.items.map(item => item.listing_id);
        let results = /** @type {import('../backend').Listing[]} */ ([]);
        if (ids.length) {
          const found = await client.from('listings').select(listingFields)
            .in('id', ids).eq('banana_published', true)
            .eq('banana_review_state', 'approved').eq('hidden', false);
          if (!valid()) return;
          if (found.error) throw found.error;
          const visible = new Map(found.data.map(item => [item.id, item]));
          results = ids.flatMap(id => {
            const item = visible.get(id);
            return item ? [item] : [];
          });
        }
        if (valid()) {
          setListings(results);
          setHasOlder(result.hasOlder);
          setStatus(results.length ? '' : result.hasOlder || page ? 'No visible saved listings on this page.' : 'No saved listings.');
        }
      } catch {
        if (valid()) {
          setListings([]);
          setHasOlder(false);
          setStatus('Could not load saved listings. Tap to retry.');
        }
      }
    };
    void load();
    return () => { current = false; };
  }, [gate, page, request, userId]));

  const refreshing = status === 'Loading saved listings…' || status === 'Refreshing saved listings…';
  return <FlatList contentContainerStyle={styles.content} data={listings} keyExtractor={item => item.id}
    refreshing={refreshing} onRefresh={reload}
    ListEmptyComponent={<Pressable accessibilityRole="button" onPress={reload}><Text>{status}</Text></Pressable>}
    ListFooterComponent={<View style={styles.pagination}>
      {page > 0 && !refreshing && <Text accessibilityRole="button" style={styles.link} onPress={() => setPage(value => Math.max(0, value - 1))}>Previous page</Text>}
      {hasOlder && !refreshing && <Text accessibilityRole="button" style={styles.link} onPress={() => setPage(value => value + 1)}>Next page</Text>}
    </View>}
    renderItem={({ item }) => <Link href={{ pathname: '/listings/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.card}><View><Text style={styles.title}>{item.title}</Text>
        <Text>{priceLabel(item.price)} · {item.city}{item.sold ? ' · Sold' : ''}</Text></View></Pressable>
    </Link>} />;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, flexGrow: 1, backgroundColor: '#f7f8f5' },
  card: { padding: 14, backgroundColor: 'white', borderRadius: 8 },
  title: { fontWeight: '700' },
  pagination: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  link: { color: '#184b35', fontWeight: '700', paddingVertical: 12 },
});
