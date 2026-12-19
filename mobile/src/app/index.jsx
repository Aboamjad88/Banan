import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import bananaLogo from '../../assets/banana-marketplace-icon.png';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useFocusEffect } from 'expo-router';
import { backend, backendUrl, categories, cities, listingFields, priceLabel } from '../backend';

import { signListingPhotos } from '../listingApi';

import { listingPage, pageRange } from '../marketplacePage';
import { browseGrid, GRID_PADDING, GRID_GAP } from '../browseGrid';

export default function Marketplace() {
  const { fontScale, width } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const { columns, cardWidth } = browseGrid(measuredWidth || width, fontScale);
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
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
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image source={bananaLogo} style={styles.logo} accessible={false} />
          <Text style={styles.brand}>Banana</Text>
          <Text style={styles.country}>for Somalia</Text>
        </View>
        <TextInput
          accessibilityLabel="Search listing titles"
          placeholder="Search phones, sofas, bikes"
          placeholderTextColor="#706b54"
          value={query}
          onChangeText={value => { setQuery(value); setPage(0); }}
          maxLength={100}
          style={styles.input}
        />
      </View>
      <View style={styles.filterArea}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {['', ...cities].map(name => (
            <Pressable key={name} onPress={() => { setCity(name); setPage(0); }} accessibilityRole="button"
              accessibilityState={{ selected: city === name }} style={[styles.filter, city === name && styles.selected]}>
              <Text style={styles.filterText}>{name || 'All Somalia'}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <Link href="/saved" asChild><Pressable style={styles.filter} accessibilityRole="link"><Text style={styles.filterText}>♡ Saved</Text></Pressable></Link>
          {['', ...categories].map(name => (
            <Pressable key={name} onPress={() => { setCategory(name); setPage(0); }} accessibilityRole="button"
              accessibilityState={{ selected: category === name }} style={[styles.filter, category === name && styles.selected]}>
              <Text style={styles.filterText}>{name || 'All'}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: availableOnly }}
            onPress={() => { setAvailableOnly(value => !value); setPage(0); }}
            style={[styles.filter, availableOnly && styles.selected]}>
            <Text style={styles.filterText}>Available only</Text>
          </Pressable>
        </ScrollView>
      </View>
      <View style={styles.results} onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)}>
        {status === 'loading' && <ActivityIndicator accessibilityLabel="Loading listings" />}
        {status === 'configuration' && <Text>Connect a staging Supabase project to load listings.</Text>}
        {status === 'error' && (
          <Pressable accessibilityRole="button" onPress={() => setRequest(count => count + 1)}>
            <Text style={styles.link}>Could not load listings. Tap to retry.</Text>
          </Pressable>
        )}
        {status === 'ready' && (
          <FlatList key={columns} numColumns={columns} data={items} keyExtractor={item => String(item.id)}
            contentContainerStyle={styles.listContent}
            columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
            refreshing={false} onRefresh={() => setRequest(count => count + 1)}
            ListHeaderComponent={<Text style={styles.count}>{items.length}{hasOlder ? '+' : ''} listings · {city || 'All Somalia'}</Text>}
            ListEmptyComponent={<Text>No listings found.</Text>}
            ListFooterComponent={<View style={styles.filters}>
              {page > 0 && <Text style={styles.link} accessibilityRole="button" onPress={() => setPage(page - 1)}>Newer</Text>}
              {hasOlder && <Text style={styles.link} accessibilityRole="button" onPress={() => setPage(page + 1)}>Older</Text>}
            </View>}
            renderItem={({ item }) => (
              <Link href={{ pathname: '/listings/[id]', params: { id: item.id } }} asChild>
                <Pressable style={[styles.card, { width: cardWidth }]} accessibilityRole="link">
                  <ListingPhoto thumbnail={item.thumbnail} size={cardWidth} />
                  <View style={styles.description}>
                    <Text style={styles.price}>{priceLabel(item.price)}</Text>
                    <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                    <Text style={styles.meta}>{item.city}{item.sold ? ' · Sold' : ''}</Text>
                  </View>
                </Pressable>
              </Link>
            )}
          />
        )}
      </View>
      <View style={styles.nav}>
        <View style={styles.navItem} accessibilityRole="tab" accessibilityState={{ selected: true }}>
          <Text style={[styles.navIcon, styles.navSelected]}>⌂</Text><Text style={styles.navLabel}>Browse</Text>
        </View>
        <Link href="/sell" asChild><Pressable style={styles.navItem} accessibilityRole="link">
          <Text style={[styles.navIcon, styles.navSelected]}>+</Text><Text style={styles.navLabel}>Sell</Text>
        </Pressable></Link>
        <Link href="/inbox" asChild><Pressable style={styles.navItem} accessibilityRole="link">
          <Text style={styles.navIcon}>▤</Text><Text style={styles.navLabel}>Messages</Text>
        </Pressable></Link>
        <Link href="/account" asChild><Pressable style={styles.navItem} accessibilityRole="link">
          <Text style={styles.navIcon}>◉</Text><Text style={styles.navLabel}>Me</Text>
        </Pressable></Link>
      </View>
    </SafeAreaView>
  );
}

/** @param {{thumbnail?: string, size: number}} props */
function ListingPhoto({ thumbnail, size }) {
  const [failedUrl, setFailedUrl] = useState('');
  return thumbnail && thumbnail !== failedUrl
    ? <Image source={{ uri: thumbnail }} style={[styles.thumbnail, { height: size }]} resizeMode="cover" accessible={false}
        onError={() => setFailedUrl(thumbnail)} />
    : <View style={[styles.placeholder, { height: size }]}><Text style={styles.placeholderIcon}>▧</Text><Text style={styles.placeholderText}>No photo</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fffbed' },
  header: { backgroundColor: '#ffd321', borderBottomLeftRadius: 22, borderBottomRightRadius: 22, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14, gap: 9 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 30, height: 30, borderRadius: 9 },
  brand: { color: '#302405', fontWeight: '900', fontSize: 25, flexShrink: 1 },
  country: { marginLeft: 'auto', color: '#513b10', flexShrink: 1, textAlign: 'right' },
  input: { borderWidth: 2, borderColor: '#342800', borderRadius: 16, padding: 11, backgroundColor: '#fffbed', color: '#302405', fontSize: 16 },
  filterArea: { paddingTop: 10, gap: 8, flexShrink: 0 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 2 },
  filter: { backgroundColor: '#fff2ae', borderRadius: 22, borderWidth: 1, borderColor: '#e8d98c', paddingHorizontal: 12, paddingVertical: 8 },
  selected: { backgroundColor: '#ffdb35', borderColor: '#493600' },
  filterText: { color: '#302405', fontWeight: '600' },
  results: { flex: 1, minWidth: 0, paddingTop: 4 },
  listContent: { paddingHorizontal: GRID_PADDING, paddingBottom: 14 },
  gridRow: { gap: GRID_GAP, alignItems: 'flex-start' },
  count: { color: '#6c5b2c', paddingVertical: 8 },
  card: { flexGrow: 0, flexShrink: 0, backgroundColor: 'white', borderRadius: 14, marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#e5d99e' },
  thumbnail: { width: '100%', backgroundColor: '#fff3bf' },
  placeholder: { width: '100%', backgroundColor: '#ffe57a', alignItems: 'center', justifyContent: 'center' },
  placeholderIcon: { fontSize: 30, color: '#735a19', marginBottom: 4 },
  placeholderText: { color: '#513b10', fontWeight: '600' },
  description: { padding: 10, gap: 5 },
  price: { color: '#302405', fontSize: 19, fontWeight: '900' },
  title: { color: '#302405', fontSize: 15, fontWeight: '600' },
  meta: { color: '#6c5b2c', fontSize: 13 },
  link: { color: '#684d00', fontWeight: '700', padding: 10 },
  nav: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#d9c77d', backgroundColor: 'white', paddingVertical: 8, paddingHorizontal: 4 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 48 },
  navIcon: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: '#302405', textAlign: 'center', minWidth: 46, borderRadius: 14, overflow: 'hidden' },
  navSelected: { backgroundColor: '#ffd321' },
  navLabel: { fontWeight: '600', fontSize: 13, color: '#513b10', textAlign: 'center' },
});
