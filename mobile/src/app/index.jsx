import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { backend, backendUrl, categories, cities, listingFields, priceLabel } from '../backend';

import { signListingPhotos } from '../listingApi';

import { listingPage, pageRange } from '../marketplacePage';

export default function Marketplace() {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('Bosaso');
  const [category, setCategory] = useState('');
  const [items, setItems] = useState(/** @type {(import('../backend').Listing & {thumbnail?: string})[]} */ ([]));
  const [request, setRequest] = useState(0);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState(backend ? 'loading' : 'configuration');

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client) return;
    let current = true;
    if (request) setStatus('loading');
    const load = async () => {
      setStatus('loading');
      const { start, end } = pageRange(page);
      let listings = client.from('listings').select(listingFields)
        .eq('banana_published', true).eq('banana_review_state', 'approved').eq('hidden', false)
        .order('created_at', { ascending: false }).order('id').range(start, end);
      if (availableOnly) listings = listings.eq('sold', false);
      if (city) listings = listings.eq('city', city);
      if (category) listings = listings.eq('category', category);
      const search = query.trim();
      if (search) listings = listings.ilike('title', '%' + search.replace(/[\\%_]/g, '\\$&') + '%');
      let loaded = /** @type {import('../backend').Listing[]} */ ([]);
      try {
        const { data, error } = await listings;
        if (error) throw error;
        if (!current) return;
        const result = listingPage(data);
        loaded = result.items;
        setHasOlder(result.hasOlder);
        setItems(loaded);
        setStatus('ready');
        if (!loaded.length) return;

      } catch {
        if (current) setStatus('error');
        return;
      }

      try {
        const photos = await client.from('listing_photos').select('listing_id,path')
          .in('listing_id', loaded.map(item => item.id)).eq('position', 0);
        if (current && !photos.error) {
          const signed = await signListingPhotos(client, photos.data.map(photo => photo.path), backendUrl);
          if (!current) return;
          const thumbnails = new Map(photos.data.map(photo => [photo.listing_id, signed.get(photo.path)]));
          setItems(loaded.map(item => ({ ...item, thumbnail: thumbnails.get(item.id) })));
        }
      } catch {
        // Listing cards remain available while thumbnails cannot be loaded.
      }
    };
    const timer = setTimeout(load, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [availableOnly, city, category, query, request, page]));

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
        onChangeText={value => { setQuery(value); setPage(0); }}
        maxLength={100}
        style={styles.input}
      />
      <View style={styles.filters}>
        {['', ...cities].map(name => (
          <Pressable key={name} onPress={() => { setCity(name); setPage(0); }} accessibilityRole="button"
            accessibilityState={{ selected: city === name }} style={[styles.filter, city === name && styles.selected]}>
            <Text>{name || 'All Somalia'}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.filters}>
        {['', ...categories].map(name => (
          <Pressable key={name} onPress={() => { setCategory(name); setPage(0); }} accessibilityRole="button"
            accessibilityState={{ selected: category === name }} style={[styles.filter, category === name && styles.selected]}>
            <Text>{name || 'All categories'}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: availableOnly }}
          onPress={() => { setAvailableOnly(value => !value); setPage(0); }}
          style={[styles.filter, availableOnly && styles.selected]}>
          <Text>Available only</Text>
        </Pressable>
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
          ListFooterComponent={<View style={styles.filters}>
            {page > 0 && <Text style={styles.link} accessibilityRole="button" onPress={() => setPage(page - 1)}>Newer</Text>}
            {hasOlder && <Text style={styles.link} accessibilityRole="button" onPress={() => setPage(page + 1)}>Older</Text>}
          </View>}
          renderItem={({ item }) => (
            <Link href={{ pathname: '/listings/[id]', params: { id: item.id } }} asChild>
              <Pressable style={styles.card} accessibilityRole="link">
                {item.thumbnail ? <Image source={{ uri: item.thumbnail }} style={styles.thumbnail} accessible={false} /> : null}
                <View style={styles.description}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text>{priceLabel(item.price)} · {item.city}{item.sold ? ' · Sold' : ''}</Text>
                </View>
              </Pressable>
            </Link>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fffcf0', padding: 16, gap: 10 },
  link: { color: '#684d00', fontWeight: '700', paddingVertical: 6, marginRight: 8 },
  input: { borderWidth: 1, borderColor: '#a48d48', borderRadius: 10, padding: 12, backgroundColor: 'white' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filter: { backgroundColor: '#f4ebd0', borderRadius: 16, paddingHorizontal: 9, paddingVertical: 6 },
  selected: { backgroundColor: '#ffdb4d' },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 12, marginBottom: 8, gap: 12, flexDirection: 'row' },
  thumbnail: { width: 72, height: 72, borderRadius: 6, backgroundColor: '#fff3bf' },
  description: { flex: 1, justifyContent: 'center', gap: 4 },
  title: { fontWeight: '700', fontSize: 17 },
});
