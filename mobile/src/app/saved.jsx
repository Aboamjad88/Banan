import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { backend, listingFields, priceLabel } from '../backend';
import { useSession } from '../useSession';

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

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client) return;
    let current = true;
    setStatus(request ? 'Refreshing saved listings…' : 'Loading saved listings…');
    const load = async () => {
      try {
        const favorites = await client.from('favorites').select('listing_id').eq('user_id', userId);
        if (favorites.error) throw favorites.error;
        const ids = favorites.data.map(item => item.listing_id);
        const results = [];
        // Keep the URL short for users with many favorites.
        for (let offset = 0; offset < ids.length && current; offset += 75) {
          const found = await client.from('listings').select(listingFields)
            .in('id', ids.slice(offset, offset + 75)).eq('banana_published', true)
            .eq('banana_review_state', 'approved').eq('hidden', false);
          if (found.error) throw found.error;
          results.push(...found.data);
        }
        if (current) {
          setListings(results);
          setStatus(results.length ? '' : 'No saved listings.');
        }
      } catch {
        if (current) {
          setListings([]);
          setStatus('Could not load saved listings.');
        }
      }
    };
    void load();
    return () => { current = false; };
  }, [request, userId]));

  return <FlatList contentContainerStyle={styles.content} data={listings} keyExtractor={item => item.id}
    refreshing={false} onRefresh={() => setRequest(value => value + 1)}
    ListEmptyComponent={<Pressable onPress={() => setRequest(value => value + 1)}><Text>{status}</Text></Pressable>}
    renderItem={({ item }) => <Link href={{ pathname: '/listings/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.card}><View><Text style={styles.title}>{item.title}</Text>
        <Text>{priceLabel(item.price)} · {item.city}{item.sold ? ' · Sold' : ''}</Text></View></Pressable>
    </Link>} />;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, flexGrow: 1, backgroundColor: '#fffcf0' },
  card: { padding: 14, backgroundColor: 'white', borderRadius: 8 },
  title: { fontWeight: '700' },
});
