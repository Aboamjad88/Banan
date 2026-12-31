import { metricsEnabled } from '../GrowthMetricsPanel';
import { t, useLanguage } from '../language';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import bananaLogo from '../../assets/banana-marketplace-icon.png';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router, useFocusEffect } from 'expo-router';
import { backend, backendUrl, categories, cities, listingFields, priceLabel } from '../backend';

import { signListingPhotos } from '../listingApi';
import { classifyCoverPhoto, coverPhotoLabel } from '../coverPhoto';

import { browseEmptyMessage, hasBrowseFilters, listingPage, pageRange } from '../marketplacePage';
import { BananaButton } from '../BananaButton';
import { browseGrid, GRID_PADDING, GRID_GAP } from '../browseGrid';
import { SymbolView } from 'expo-symbols';
import { useSession } from '../useSession';
import { useUnreadMessages } from '../useUnreadMessages';
import { UnreadBadge } from '../UnreadBadge';
import { unreadLabel } from '../unreadMessages';

export default function Marketplace() {
  useLanguage();
  const userId = useSession()?.user.id;
  // Do not carry listing results or signed photo URLs across an auth change.
  return <MarketplaceFeed key={userId || 'visitor'} userId={userId} />;
}

/** @param {{userId?: string}} props */
function MarketplaceFeed({ userId }) {
  useLanguage();
  const unread = useUnreadMessages(userId, 'browse');
  const { fontScale, width } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const { columns, cardWidth } = browseGrid(measuredWidth || width, fontScale);
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [items, setItems] = useState(/** @type {(import('../backend').Listing & import('../coverPhoto').CoverPhoto)[]} */ ([]));
  const [request, setRequest] = useState(0);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState(backend ? 'loading' : 'configuration');

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client) return;
    let current = true;
    // Clear old cards immediately, not after the debounced search starts.
    // A previously approved listing may have been hidden since the last visit.
    setStatus(request ? 'refreshing' : 'loading');
    setItems([]);
    setHasOlder(false);
    const load = async () => {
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
        setItems(loaded.map(item => ({ ...item, photoStatus: 'loading' })));
        setStatus('ready');
        if (!loaded.length) return;

      } catch {
        if (current) setStatus('error');
        return;
      }

      try {
        const photos = await client.from('listing_photos').select('listing_id,path')
          .in('listing_id', loaded.map(item => item.id)).eq('position', 0);
        if (!current) return;
        if (photos.error) throw photos.error;
        const signed = await signListingPhotos(client, photos.data.map(photo => photo.path), backendUrl);
        if (!current) return;
        const thumbnails = new Map(photos.data.map(photo => [photo.listing_id, signed.get(photo.path)]));
        setItems(loaded.map(item => ({ ...item, ...classifyCoverPhoto(thumbnails, item.id) })));
      } catch {
        // Keep listings available, but distinguish failed photo requests from missing photos.
        if (current) setItems(loaded.map(item => ({ ...item, photoStatus: 'unavailable' })));
      }
    };
    const timer = setTimeout(load, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [availableOnly, city, category, query, request, page]));

  const filtered = hasBrowseFilters({ query, city, category, availableOnly });
  function resetFilters() {
    setQuery('');
    setCity('');
    setCategory('');
    setAvailableOnly(false);
    setPage(0);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image source={bananaLogo} style={styles.logo} accessible={false} />
          <Text style={styles.brand}>Banana</Text>
          <Text style={styles.tagline}>{t("Save Money. Make Money.")}</Text>
        </View>
        <View style={styles.searchBox}>
        <SymbolView name={{ ios: "magnifyingglass", android: "search", web: "search" }} tintColor="#184b35" size={20} />
        <TextInput
          accessibilityLabel={t("Search listing titles")}
          placeholder={t("Search phones, sofas, bikes")}
          placeholderTextColor="#657067"
          value={query}
          onChangeText={value => { setQuery(value); setPage(0); }}
          maxLength={100}
          style={styles.input}
        />
        </View>
      </View>
      <View style={styles.filterArea}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {['', ...cities].map(name => (
            <Pressable key={name} onPress={() => { setCity(name); setPage(0); }} accessibilityRole="button"
              accessibilityState={{ selected: city === name }} style={[styles.filter, city === name && styles.selected]}>
              <Text style={[styles.filterText, city === name && styles.selectedText]}>{t(name || 'All Somalia')}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {metricsEnabled && <Link href="/price-alerts" asChild><Pressable style={styles.filter} accessibilityRole="link"><Text style={styles.filterText}>{t("Price alerts")}</Text></Pressable></Link>}
          <Link href="/recent" asChild><Pressable style={styles.filter} accessibilityRole="link"><Text style={styles.filterText}>{t("Recently viewed")}</Text></Pressable></Link>
          <Link href="/saved" asChild><Pressable style={styles.filter} accessibilityRole="link"><Text style={styles.filterText}>♡ Saved</Text></Pressable></Link>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: availableOnly }}
            onPress={() => { setAvailableOnly(value => !value); setPage(0); }}
            style={[styles.filter, availableOnly && styles.selected]}>
            <Text style={[styles.filterText, availableOnly && styles.selectedText]}>{t("Available only")}</Text>
          </Pressable>
          {['', ...categories].map(name => (
            <Pressable key={name} onPress={() => { setCategory(name); setPage(0); }} accessibilityRole="button"
              accessibilityState={{ selected: category === name }} style={[styles.filter, category === name && styles.selected]}>
              <Text style={[styles.filterText, category === name && styles.selectedText]}>{t(name || 'All')}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {filtered && <View style={styles.activeFilters}>
          <Text style={styles.count}>{[city, t(category), availableOnly ? t("Available only") : '', query.trim() ? t("Search active") : ''].filter(Boolean).join(' · ')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Clear all browse filters" onPress={resetFilters} style={styles.clearFilters}>
            <Text style={styles.filterText}>{t("Clear all")}</Text>
          </Pressable>
        </View>}
      </View>
      <View style={styles.results} onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)}>
        {(status === 'loading' || status === 'refreshing') && <ActivityIndicator accessibilityLabel={status === 'refreshing' ? 'Refreshing listings' : 'Loading listings'} />}
        {status === 'configuration' && <Text>Connect a staging Supabase project to load listings.</Text>}
        {status === 'error' && (
          <Pressable accessibilityRole="button" onPress={() => setRequest(count => count + 1)}>
            <Text style={styles.link}>{t("Could not load listings. Tap to retry.")}</Text>
          </Pressable>
        )}
        {status === 'ready' && (
          <FlatList key={columns} numColumns={columns} data={items} keyExtractor={item => String(item.id)}
            contentContainerStyle={styles.listContent}
            columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
            refreshing={false} onRefresh={() => setRequest(count => count + 1)}
            ListHeaderComponent={<View style={styles.resultsHeading}><Text style={styles.resultsTitle}>{t("Browse listings")}</Text><Text style={styles.count}>{items.length}{hasOlder ? '+' : ''} listings · {city || 'All Somalia'}</Text></View>}
            ListEmptyComponent={<View style={styles.emptyResults}>
              <Text style={styles.resultsTitle}>{browseEmptyMessage(filtered, page).title}</Text>
              <Text style={styles.count}>{browseEmptyMessage(filtered, page).description}</Text>
              {page > 0 ? <BananaButton title="Back to first page" onPress={() => setPage(0)} />
                : filtered ? <BananaButton title={t("Clear filters")} onPress={resetFilters} variant="primary" />
                : <BananaButton title="Refresh listings" onPress={() => setRequest(count => count + 1)} />}
            </View>}
            ListFooterComponent={<View style={styles.filters}>
              {page > 0 && <Text style={styles.link} accessibilityRole="button" onPress={() => setPage(page - 1)}>Newer</Text>}
              {hasOlder && <Text style={styles.link} accessibilityRole="button" onPress={() => setPage(page + 1)}>Older</Text>}
            </View>}
            renderItem={({ item }) => (
              <View style={[styles.card, { width: cardWidth }]}>
                <Pressable style={styles.cardBody} accessibilityRole="link" onPress={() => router.push({ pathname: '/listings/[id]', params: { id: item.id } })}>
                  <ListingPhoto thumbnail={item.thumbnail} photoStatus={item.photoStatus} size={cardWidth} />
                  <View style={styles.description}>
                    <Text style={styles.price}>{priceLabel(item.price)}</Text>
                    <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                    <Text style={styles.meta}>{item.city}{item.sold ? ' · Sold' : ''}</Text>
                  </View>
                </Pressable>
                <FavoriteButton key={(userId || 'visitor') + '/' + item.id} userId={userId} listingId={item.id} />
              </View>
            )}
          />
        )}
      </View>
      <View style={styles.nav}>
        <View style={styles.navItem} accessibilityRole="tab" accessibilityState={{ selected: true }}>
          <View style={[styles.navIcon, styles.navSelected]}><SymbolView name={{ ios: "house.fill", android: "home", web: "home" }} tintColor="#ffffff" size={23} /></View><Text style={styles.navLabel}>{t("Browse")}</Text>
        </View>
        <Link href="/sell" asChild><Pressable style={styles.navItem} accessibilityRole="link">
          <View style={[styles.navIcon, styles.sellIcon]}><SymbolView name={{ ios: "plus", android: "add", web: "add" }} tintColor="#173b2b" size={25} /></View><Text style={styles.navLabel}>{t("Sell")}</Text>
        </Pressable></Link>
        <Link href="/inbox" asChild><Pressable style={styles.navItem} accessibilityRole="link" accessibilityLabel={unread.total ? "Messages, " + unreadLabel(unread.total) : t("Messages")}>
          <View style={styles.navIcon}><SymbolView name={{ ios: "bubble.left.and.bubble.right", android: "forum", web: "forum" }} tintColor="#173b2b" size={23} /><UnreadBadge count={unread.total} overlay /></View><Text style={styles.navLabel}>{t("Messages")}</Text>
        </Pressable></Link>
        <Link href="/account" asChild><Pressable style={styles.navItem} accessibilityRole="link">
          <View style={styles.navIcon}><SymbolView name={{ ios: "person.crop.circle", android: "account_circle", web: "account_circle" }} tintColor="#173b2b" size={23} /></View><Text style={styles.navLabel}>{t("Me")}</Text>
        </Pressable></Link>
      </View>
    </SafeAreaView>
  );
}

/** @param {{userId?: string, listingId: string}} props */
function FavoriteButton({ userId, listingId }) {
  useLanguage();
  const [saved, setSaved] = useState(/** @type {boolean|null} */ (null));
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const active = useRef(false);
  const generation = useRef(0);
  const loadSaved = useCallback(async () => {
    const client = backend;
    const epoch = ++generation.current;
    setSaved(null);
    if (!client || !userId) return;
    try {
      const { data, error } = await client.from('favorites').select('listing_id')
        .eq('user_id', userId).eq('listing_id', listingId).maybeSingle();
      if (!error && epoch === generation.current && active.current) setSaved(Boolean(data));
    } catch { /* The listing detail remains available. */ }
  }, [userId, listingId]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    setBusy(pending.current);
    void loadSaved();
    return () => { active.current = false; generation.current++; };
  }, [loadSaved]));

  async function toggle() {
    if (!userId) { router.push('/account'); return; }
    const client = backend;
    if (!client || pending.current || saved === null) return;
    const epoch = generation.current;
    pending.current = true;
    setBusy(true);
    try {
      const query = client.from('favorites');
      const { error } = saved
        ? await query.delete().eq('user_id', userId).eq('listing_id', listingId)
        : await query.insert({ user_id: userId, listing_id: listingId });
      if (error && (saved || error.code !== '23505')) throw error;
      if (epoch === generation.current) setSaved(!saved);
    } catch {
      if (epoch === generation.current) Alert.alert('Could not update saved listing', 'Please try again.');
    } finally {
      pending.current = false;
      if (active.current) {
        setBusy(false);
        if (epoch !== generation.current) void loadSaved();
      }
    }
  }
  return <Pressable accessibilityRole="button" accessibilityLabel={saved ? t("Remove from saved") : t("Save listing")}
    accessibilityState={{ selected: saved === true, disabled: busy || Boolean(userId && saved === null) }}
    disabled={busy || Boolean(userId && saved === null)} style={styles.favorite} onPress={toggle}>
    <SymbolView name={saved ? { ios: 'heart.fill', android: 'favorite', web: 'favorite' } : { ios: 'heart', android: 'favorite_border', web: 'favorite_border' }}
      size={21} tintColor={saved ? '#a12828' : '#173b2b'} />
  </Pressable>;
}

/** @param {import('../coverPhoto').CoverPhoto & {size: number}} props */
function ListingPhoto({ thumbnail, photoStatus, size }) {
  useLanguage();
  const [failedUrl, setFailedUrl] = useState('');
  return thumbnail && thumbnail !== failedUrl
    ? <Image source={{ uri: thumbnail }} style={[styles.thumbnail, { height: size }]} resizeMode="cover" accessible={false}
        onError={() => setFailedUrl(thumbnail)} />
    : <View style={[styles.placeholder, { height: size }]}><SymbolView name={{ ios: "photo", android: "image", web: "image" }} size={30} tintColor="#819087" /><Text style={styles.placeholderText}>{coverPhotoLabel(photoStatus, Boolean(thumbnail && thumbnail === failedUrl))}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#ffffff' },
  header: { backgroundColor: '#ffd21f', borderBottomLeftRadius: 20, borderBottomRightRadius: 20, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, gap: 12 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 30, height: 30, borderRadius: 9 },
  brand: { color: '#173b2b', fontWeight: '800', fontSize: 27, flexShrink: 1 },
  tagline: { marginLeft: 'auto', color: '#184b35', flex: 1, minWidth: 0, textAlign: 'right', fontWeight: '600', fontSize: 13 },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderRadius: 13, backgroundColor: '#ffffff', paddingHorizontal: 13, gap: 9, minHeight: 48 },
  input: { flex: 1, minWidth: 0, color: '#173b2b', fontSize: 16, paddingVertical: 10 },
  filterArea: { paddingTop: 10, gap: 8, flexShrink: 0 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 2 },
  filter: { backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#dce3dd', paddingHorizontal: 13, paddingVertical: 9, minHeight: 44, justifyContent: 'center' },
  selected: { backgroundColor: '#184b35', borderColor: '#184b35' },
  selectedText: { color: '#ffffff' },
  filterText: { color: '#173b2b', fontWeight: '600' },
  activeFilters: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: GRID_PADDING, gap: 6 },
  clearFilters: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  emptyResults: { backgroundColor: '#f4f6f3', borderRadius: 14, padding: 16, gap: 12, marginVertical: 8 },
  results: { flex: 1, minWidth: 0, paddingTop: 4 },
  listContent: { paddingHorizontal: GRID_PADDING, paddingBottom: 14 },
  gridRow: { gap: GRID_GAP, alignItems: 'stretch' },
  resultsHeading: { paddingTop: 12, paddingBottom: 10, gap: 3 },
  resultsTitle: { color: '#173b2b', fontSize: 20, fontWeight: '800' },
  count: { color: '#5b665d', fontSize: 13 },
  card: { flexGrow: 0, flexShrink: 0, minWidth: 0, backgroundColor: 'white', borderRadius: 14, marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#dce3dd' },
  cardBody: { flex: 1, minWidth: 0 },
  favorite: { position: 'absolute', top: 8, right: 8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e1e7e1' },
  thumbnail: { width: '100%', backgroundColor: '#f0f3ee' },
  placeholder: { width: '100%', backgroundColor: '#edf1ed', alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#5b665d', fontWeight: '600', fontSize: 13 },
  description: { padding: 10, gap: 4, flex: 1, minWidth: 0 },
  price: { color: '#184b35', fontSize: 20, fontWeight: '800' },
  title: { color: '#173b2b', fontSize: 15, fontWeight: '600', flexGrow: 1 },
  meta: { color: '#5b665d', fontSize: 13 },
  link: { color: '#184b35', fontWeight: '700', padding: 10 },
  nav: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#dce3dd', backgroundColor: 'white', paddingVertical: 8, paddingHorizontal: 4 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 48 },
  navIcon: { width: 46, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  navSelected: { backgroundColor: '#184b35' },
  sellIcon: { backgroundColor: '#ffd21f' },
  navLabel: { fontWeight: '600', fontSize: 13, color: '#184b35', textAlign: 'center' },
});
