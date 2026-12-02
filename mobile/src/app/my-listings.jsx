import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { backend, listingFields, priceLabel } from '../backend';
import { useSession } from '../useSession';

export default function MyListings() {
  const userId = useSession()?.user.id;
  return userId ? <Listings key={userId} userId={userId} /> : <Link href="/account">Sign in to view your listings</Link>;
}

/** @param {{userId: string}} props */
function Listings({ userId }) {
  const [items, setItems] = useState(/** @type {import('../backend').Listing[]} */ ([]));
  const [status, setStatus] = useState('Loading…');
  const [page, setPage] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!backend) return;
    let current = true;
    setStatus(page ? 'Loading older listings…' : 'Loading listings…');
    backend.from('listings').select(listingFields).eq('seller_id', userId).eq('banana_published', true)
      .order('created_at', { ascending: false }).order('id').range(page * 50, page * 50 + 49)
      .then(({ data, error }) => {
        if (!current) return;
        if (error) setStatus('Could not load your listings. Reopen this screen to try again.');
        else {
          setItems(data);
          setStatus(data.length ? '' : 'No listings on this page.');
        }
      });
    return () => { current = false; };
  }, [page, userId]));

  return <FlatList contentContainerStyle={styles.content} data={items} keyExtractor={item => item.id}
    ListHeaderComponent={<>
      <Link href="/sell" style={styles.link}>Post a listing</Link>
      {status ? <Text accessibilityRole="alert">{status}</Text> : null}
    </>}
    ListFooterComponent={<>
      {page > 0 && <Text style={styles.link} onPress={() => setPage(value => value - 1)} accessibilityRole="button">Newer listings</Text>}
      {items.length === 50 && !status && <Text style={styles.link} onPress={() => setPage(value => value + 1)} accessibilityRole="button">Older listings</Text>}
    </>}
    renderItem={({ item }) => <Link href={{ pathname: '/listings/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.card}><Text style={styles.link}>{item.title}</Text>
        <Text>{priceLabel(item.price)} · {item.city}{item.sold ? ' · Sold' : ''}</Text>
        {item.banana_review_state !== 'approved' && <Text>{item.banana_review_state === 'pending' ? 'Waiting for review' : 'Declined'}</Text>}</Pressable>
    </Link>} />;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, backgroundColor: '#fffcf0', flexGrow: 1 },
  card: { borderRadius: 8, padding: 12, backgroundColor: 'white' },
  link: { fontWeight: '700', paddingVertical: 6 },
});
