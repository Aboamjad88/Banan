import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { backend, cities, listingFields, priceLabel } from '../backend';

export default function Marketplace() {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('Bosaso');
  const [items, setItems] = useState(/** @type {import('../backend').Listing[]} */ ([]));
  const [request, setRequest] = useState(0);
  const [status, setStatus] = useState(backend ? 'loading' : 'configuration');

  useEffect(() => {
    const client = backend;
    if (!client) return;
    let current = true;
    const load = async () => {
      setStatus('loading');
      let listings = client.from('listings').select(listingFields)
        .eq('banana_published', true).order('created_at', { ascending: false }).limit(100);
      if (city) listings = listings.eq('city', city);
      if (query.trim()) listings = listings.ilike('title', '%' + query.trim() + '%');
      try {
        const { data, error } = await listings;
        if (error) throw error;
        if (current) {
          setItems(data);
          setStatus('ready');
        }
      } catch {
        if (current) setStatus('error');
      }
    };
    const timer = setTimeout(load, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [city, query, request]);

  return (
    <View style={styles.screen}>
      <View style={styles.filters}>
        <Link href="/account" style={styles.link}>Account</Link>
        <Link href="/sell" style={styles.link}>Sell</Link>
        <Link href="/saved" style={styles.link}>Saved</Link>
        <Link href="/inbox" style={styles.link}>Inbox</Link>
      </View>
      <TextInput
        accessibilityLabel="Search listing titles"
        placeholder="Search listings"
        value={query}
        onChangeText={setQuery}
        maxLength={100}
        style={styles.input}
      />
      <View style={styles.filters}>
        {['', ...cities].map(name => (
          <Pressable key={name} onPress={() => setCity(name)} accessibilityRole="button"
            accessibilityState={{ selected: city === name }} style={[styles.filter, city === name && styles.selected]}>
            <Text>{name || 'All Somalia'}</Text>
          </Pressable>
        ))}
      </View>
      {status === 'loading' && <ActivityIndicator accessibilityLabel="Loading listings" />}
      {status === 'configuration' && <Text>Connect a staging Supabase project to load listings.</Text>}
      {status === 'error' && (
        <Pressable accessibilityRole="button" onPress={() => setRequest(count => count + 1)}>
          <Text style={styles.link}>Could not load listings. Tap to retry.</Text>
        </Pressable>
      )}
      {status === 'ready' && (
        <FlatList data={items} keyExtractor={item => String(item.id)}
          refreshing={false} onRefresh={() => setRequest(count => count + 1)}
          ListEmptyComponent={<Text>No listings found.</Text>}
          renderItem={({ item }) => (
            <Link href={{ pathname: '/listings/[id]', params: { id: item.id } }} asChild>
              <Pressable style={styles.card} accessibilityRole="link">
                <Text style={styles.title}>{item.title}</Text>
                <Text>{priceLabel(item.price)} · {item.city}{item.sold ? ' · Sold' : ''}</Text>
              </Pressable>
            </Link>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fffcf0', padding: 16, gap: 14 },
  link: { color: '#684d00', fontWeight: '700', paddingVertical: 6 },
  input: { borderWidth: 1, borderColor: '#a48d48', borderRadius: 10, padding: 12, backgroundColor: 'white' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filter: { backgroundColor: '#f4ebd0', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 8 },
  selected: { backgroundColor: '#ffdb4d' },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 8, gap: 4 },
  title: { fontWeight: '700', fontSize: 17 },
});
