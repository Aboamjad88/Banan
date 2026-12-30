import { t, useLanguage } from '../language';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { backend, backendUrl, listingFields, priceLabel } from '../backend';
import { signListingPhotos } from '../listingApi';
import { classifyCoverPhoto, coverPhotoLabel } from '../coverPhoto';
import { ListingBadge } from '../ListingBadge';
import { useSession } from '../useSession';
import { usePrivateView } from '../usePrivateView';
import { isPrivateViewCurrent } from '../privateViewGate';
import { listingPage, pageRange } from '../marketplacePage';
import { BananaButton } from '../BananaButton';

const ownerPageSize = 50;

export default function MyListings() {
  useLanguage();
  const userId = useSession()?.user.id;
  return userId ? <Listings key={userId} userId={userId} /> : <Link href="/account">{t("Sign in to view your listings")}</Link>;
}

/** @param {{userId: string}} props */
function Listings({ userId }) {
  useLanguage();
  const [items, setItems] = useState(/** @type {(import('../backend').Listing & import('../coverPhoto').CoverPhoto)[]} */ ([]));
  const [status, setStatus] = useState('loading');
  const [page, setPage] = useState(0);
  const [hasOlder, setHasOlder] = useState(false);
  const [request, setRequest] = useState(0);

  const hide = useCallback(() => { setItems([]); setHasOlder(false); setStatus('loading'); }, []);
  const reload = useCallback(() => setRequest(value => value + 1), []);
  const gate = usePrivateView(hide, reload);

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client) { setStatus('error'); return; }
    if (!gate.current.active) return;
    let current = true;
    const epoch = gate.current.version;
    const valid = () => current && isPrivateViewCurrent(gate.current, epoch);
    setStatus(request ? 'refreshing' : 'loading');
    setItems([]);
    setHasOlder(false);
    const load = async () => {
      let loaded = /** @type {import('../backend').Listing[]} */ ([]);
      try {
        const { start, end } = pageRange(page, ownerPageSize);
        const { data, error } = await client.from('listings').select(listingFields).eq('seller_id', userId).eq('banana_published', true)
          .order('created_at', { ascending: false }).order('id').range(start, end);
        if (!valid()) return;
        if (error) throw error;
        const result = listingPage(data, ownerPageSize);
        loaded = result.items;
        setItems(loaded.map(item => ({ ...item, photoStatus: 'loading' })));
        setHasOlder(result.hasOlder);
        setStatus('ready');
      } catch {
        if (valid()) setStatus('error');
        return;
      }
      if (!loaded.length) return;
      try {
        const photos = await client.from('listing_photos').select('listing_id,path')
          .in('listing_id', loaded.map(item => item.id)).eq('position', 0);
        if (!valid()) return;
        if (photos.error) throw photos.error;
        const urls = await signListingPhotos(client, photos.data.map(photo => photo.path), backendUrl);
        if (!valid()) return;
        const thumbnails = new Map(photos.data.map(photo => [photo.listing_id, urls.get(photo.path)]));
        setItems(loaded.map(item => ({ ...item, ...classifyCoverPhoto(thumbnails, item.id) })));
      } catch {
        // Keep owner listings usable without mistaking access failures for missing photos.
        if (valid()) setItems(loaded.map(item => ({ ...item, photoStatus: 'unavailable' })));
      }
    };
    void load();
    return () => { current = false; };
  }, [gate, page, userId, request]));

  const refreshing = status === 'loading' || status === 'refreshing';
  /** @param {number} target */
  function changePage(target) {
    if (refreshing || target < 0 || target === page) return;
    if (target > page && (status !== 'ready' || !hasOlder)) return;
    setItems([]);
    setHasOlder(false);
    setStatus('loading');
    // Repeated taps from the same render target the same page, never skip one.
    setPage(target);
  }

  return <FlatList contentContainerStyle={styles.content} data={status === 'ready' ? items : []} keyExtractor={item => item.id}
    refreshing={refreshing} onRefresh={reload}
    ListHeaderComponent={<>
      <Link href="/sell" asChild><Pressable style={styles.primary} accessibilityRole="link"><Text style={styles.primaryText}>+ Post a listing</Text></Pressable></Link>
      {(status === 'loading' || status === 'refreshing') && <ActivityIndicator accessibilityLabel={t("Loading your listings")} />}
      {status === 'error' && <Pressable accessibilityRole="button" onPress={() => setRequest(value => value + 1)}><Text style={styles.link}>{t("Could not load your listings. Tap to retry.")}</Text></Pressable>}
      {status === 'ready' && !items.length && <Text style={styles.meta}>{page ? 'No older listings.' : 'You have not posted any listings yet.'}</Text>}
    </>}
    ListFooterComponent={<View style={styles.pagination}>
      {page > 0 && <BananaButton title={t("Newer listings")} disabled={refreshing} onPress={() => changePage(page - 1)} />}
      {hasOlder && status === 'ready' && <BananaButton title={t("Older listings")} onPress={() => changePage(page + 1)} />}
    </View>}
    renderItem={({ item }) => <View style={styles.card}>
      <Link href={{ pathname: '/listings/[id]', params: { id: item.id } }} asChild>
        <Pressable style={styles.row} accessibilityRole="link">
          <Thumbnail key={item.thumbnail || item.id} thumbnail={item.thumbnail} photoStatus={item.photoStatus} />
          <View style={styles.info}>
            <ListingBadge listing={item} showAvailability />
            <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
            <Text style={styles.price}>{priceLabel(item.price)}</Text>
            <Text style={styles.meta}>{item.city} · {item.category}</Text>
          </View>
          <Text style={styles.chevron} accessible={false}>›</Text>
        </Pressable>
      </Link>
      <Link href={{ pathname: '/sell', params: { id: item.id } }} asChild>
        <Pressable accessibilityRole="link" style={styles.edit}><Text style={styles.link}>{t("Edit listing")}</Text></Pressable>
      </Link>
    </View>} />;
}

/** @param {import('../coverPhoto').CoverPhoto} props */
function Thumbnail({ thumbnail: uri, photoStatus }) {
  useLanguage();
  const [failed, setFailed] = useState(false);
  return uri && !failed ? <Image source={{ uri, cache: 'reload' }} style={styles.thumb} onError={() => setFailed(true)} accessible={false} />
    : <View style={[styles.thumb, styles.placeholder]}><Text style={styles.placeholderText}>{coverPhotoLabel(photoStatus, failed)}</Text></View>;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, backgroundColor: '#f7f8f5', flexGrow: 1 },
  primary: { backgroundColor: '#ffd21f', borderRadius: 14, padding: 14, alignItems: 'center', marginBottom: 12 },
  primaryText: { fontWeight: '800', color: '#173b2b', fontSize: 16 },
  card: { borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', backgroundColor: 'white', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  info: { flex: 1, gap: 5 },
  thumb: { width: 88, height: 88, borderRadius: 10, backgroundColor: '#edf1ed' },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#5b665d', fontSize: 11, fontWeight: '600' },
  title: { fontWeight: '700', fontSize: 16, color: '#173b2b' },
  price: { fontWeight: '800', fontSize: 17, color: '#173b2b' },
  meta: { color: '#5b665d', fontSize: 13 },
  chevron: { color: '#42644c', fontSize: 28 },
  edit: { borderTopWidth: 1, borderColor: '#e7ece8', minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  link: { fontWeight: '700', color: '#305840', paddingVertical: 6 },
  pagination: { gap: 12, flexDirection: 'row', flexWrap: 'wrap' },
});
