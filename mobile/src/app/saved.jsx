import { t, useLanguage } from '../language';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { backend, backendUrl, listingFields, priceLabel } from '../backend';
import { useSession } from '../useSession';
import { usePrivateView } from '../usePrivateView';
import { isPrivateViewCurrent } from '../privateViewGate';
import { listingPage, pageRange } from '../marketplacePage';
import { BananaButton } from '../BananaButton';
import { signListingPhotos } from '../listingApi';
import { classifyCoverPhoto, coverPhotoLabel } from '../coverPhoto';

export default function Saved() {
  useLanguage();
  const userId = useSession()?.user.id;
  if (!userId || !backend) return <Link href="/account" style={styles.content}>{t("Sign in to view saved listings")}</Link>;
  return <SavedListings key={userId} userId={userId} />;
}

/** @param {{userId: string}} props */
function SavedListings({ userId }) {
  useLanguage();
  const [listings, setListings] = useState(/** @type {(import('../backend').Listing & import('../coverPhoto').CoverPhoto)[]} */ ([]));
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
      let loaded = /** @type {import('../backend').Listing[]} */ ([]);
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
          loaded = results;
          setListings(results.map(item => ({ ...item, photoStatus: 'loading' })));
          setHasOlder(result.hasOlder);
          setStatus(results.length ? '' : result.hasOlder || page ? 'No visible saved listings on this page.' : 'No saved listings.');
        }
      } catch {
        if (valid()) {
          setListings([]);
          setHasOlder(false);
          setStatus('Could not load saved listings. Tap to retry.');
        }
        return;
      }
      if (!valid() || !loaded.length) return;
      // Never look up photos for hidden, declined or unpublished saved IDs.
      try {
        const photos = await client.from('listing_photos').select('listing_id,path')
          .in('listing_id', loaded.map(item => item.id)).eq('position', 0);
        if (!valid()) return;
        if (photos.error) throw photos.error;
        const urls = await signListingPhotos(client, photos.data.map(photo => photo.path), backendUrl);
        if (!valid()) return;
        const thumbnails = new Map(photos.data.map(photo => [photo.listing_id, urls.get(photo.path)]));
        setListings(loaded.map(item => ({ ...item, ...classifyCoverPhoto(thumbnails, item.id) })));
      } catch {
        if (valid()) setListings(loaded.map(item => ({ ...item, photoStatus: 'unavailable' })));
      }
    };
    void load();
    return () => { current = false; };
  }, [gate, page, request, userId]));

  const refreshing = status === 'Loading saved listings…' || status === 'Refreshing saved listings…';
  /** @param {number} target */
  function changePage(target) {
    if (refreshing || target < 0 || target === page || (target > page && !hasOlder)) return;
    setListings([]);
    setHasOlder(false);
    setStatus('Loading saved listings…');
    setPage(target);
  }

  return <FlatList contentContainerStyle={styles.content} data={listings} keyExtractor={item => item.id}
    refreshing={refreshing} onRefresh={reload}
    ListEmptyComponent={refreshing ? <ActivityIndicator accessibilityLabel={t("Loading saved listings")} /> :
      status.startsWith('Could not load') ? <BananaButton title={status} onPress={reload} /> :
      <View style={styles.empty}><Text style={styles.title}>{t(status)}</Text>
        {!page && !hasOlder && <Link href="/" asChild><Pressable accessibilityRole="link" style={styles.browse}><Text style={styles.title}>{t("Browse listings")}</Text></Pressable></Link>}
      </View>}
    ListFooterComponent={<View style={styles.pagination}>
      {page > 0 && !refreshing && <BananaButton title={t("Previous page")} onPress={() => changePage(page - 1)} />}
      {hasOlder && !refreshing && <BananaButton title={t("Next page")} onPress={() => changePage(page + 1)} />}
    </View>}
    renderItem={({ item }) => <Link href={{ pathname: '/listings/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.card} accessibilityRole="link">
        <SavedThumbnail key={item.thumbnail || item.id} thumbnail={item.thumbnail} photoStatus={item.photoStatus} />
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.price}>{priceLabel(item.price)}</Text>
          <Text style={styles.meta}>{item.city} · {item.category}{item.sold ? ' · Sold' : ''}</Text>
        </View>
        <Text style={styles.chevron} accessible={false}>›</Text>
      </Pressable>
    </Link>} />;
}

/** @param {import('../coverPhoto').CoverPhoto} props */
function SavedThumbnail({ thumbnail: uri, photoStatus }) {
  useLanguage();
  const [failed, setFailed] = useState(false);
  return uri && !failed ? <Image source={{ uri, cache: 'reload' }} style={styles.thumb} onError={() => setFailed(true)} accessible={false} /> :
    <View style={[styles.thumb, styles.placeholder]}><Text style={styles.placeholderText}>{coverPhotoLabel(photoStatus, failed)}</Text></View>;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, flexGrow: 1, backgroundColor: '#f7f8f5' },
  card: { padding: 12, backgroundColor: 'white', borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', flexDirection: 'row', gap: 12, alignItems: 'center' },
  info: { flex: 1, gap: 5 },
  title: { fontWeight: '700', color: '#173b2b', fontSize: 16 },
  price: { color: '#173b2b', fontWeight: '800', fontSize: 20 },
  meta: { color: '#5b665d', fontSize: 13 },
  thumb: { width: 88, height: 88, borderRadius: 10, backgroundColor: '#edf1ed' },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#5b665d', fontSize: 11, fontWeight: '600', textAlign: 'center' },
  chevron: { color: '#184b35', fontSize: 25 },
  empty: { alignItems: 'center', padding: 24, gap: 16 },
  browse: { backgroundColor: '#ffd21f', borderRadius: 12, padding: 14 },
  pagination: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
});
