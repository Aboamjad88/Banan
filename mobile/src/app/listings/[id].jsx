import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { galleryIndex, galleryIndexAtOffset } from '../../galleryPresentation';
import { MeetupSafety } from '../../MeetupSafety';
import { ListingBadge } from '../../ListingBadge';
import { BananaButton as Button } from '../../BananaButton';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { backend, backendUrl, listingFields, priceLabel } from '../../backend';

import { deleteOwnedListing, signListingPhotos, updateOwnedListing } from '../../listingApi';
import { useSession } from '../../useSession';
import { observeListingExtra } from '../../listingExtras';

const reportReasons = [
  ['scam', 'Scam'], ['inappropriate', 'Inappropriate content'],
  ['prohibited', 'Prohibited item'], ['spam', 'Spam'], ['other', 'Other'],
];

export default function Listing() {
  const { id, refresh } = useLocalSearchParams();
  const session = useSession();
  const listingId = typeof id === 'string' ? id : '';
  const userId = session?.user.id || '';
  return <ListingDetails key={JSON.stringify([listingId, refresh, userId])} id={listingId} userId={userId} />;
}

/** @param {{id: string, userId: string}} props */
function ListingDetails({ id, userId }) {
  const [listing, setListing] = useState(/** @type {(import('../../backend').Listing & {urls: string[]})|null} */ (null));
  const [status, setStatus] = useState('loading');

  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);
  const [saved, setSaved] = useState(/** @type {boolean | null} */ (null));
  const [photosUnavailable, setPhotosUnavailable] = useState(false);
  const [photosLoading, setPhotosLoading] = useState(true);
  const [request, setRequest] = useState(0);
  const focus = useRef(0);
  const requestInFlight = useRef(false);

  useFocusEffect(useCallback(() => {
    const current = ++focus.current;
    setStatus('loading');
    if (request) setNotice('');
    setListing(null);
    setPhotosLoading(true);
    setPhotosUnavailable(false);
    setSaved(null);
    const client = backend;
    async function load() {
      if (!client || !id) {
        setStatus('unavailable');
        return;
      }
      try {
        const item = await client.from('listings').select(listingFields)
          .eq('id', id).eq('banana_published', true).maybeSingle();
        if (current !== focus.current) return;
        if (item.error) throw item.error;
        if (!item.data) {
          setListing(null);
          setStatus('unavailable');
          return;
        }
        const listingData = item.data;
        setListing({ ...listingData, urls: [] });
        setStatus('ready');

        const photos = (async () => {
          const { data, error } = await client.from('listing_photos').select('path').eq('listing_id', id).order('position').limit(4);
          if (error) throw error;
          const signed = await signListingPhotos(client, data.map(photo => photo.path), backendUrl);
          return { urls: data.flatMap(({ path }) => { const url = signed.get(path); return url ? [url] : []; }), count: data.length };
        })();
        const favorite = userId ? client.from('favorites').select('listing_id')
          .eq('user_id', userId).eq('listing_id', id).maybeSingle() : null;
        // These requests are independent: a slow favorites query must not hide
        // photos, and slow photo signing must not delay the save button.
        const isCurrent = () => current === focus.current;
        void observeListingExtra(photos, isCurrent, ({ urls, count }) => {
          setPhotosLoading(false);
          setPhotosUnavailable(urls.length !== count);
          setListing(previous => previous ? { ...previous, urls } : null);
        }, () => {
          setPhotosLoading(false);
          setPhotosUnavailable(true);
        });
        if (favorite) {
          void observeListingExtra(favorite, isCurrent, result => {
            if (!result.error) setSaved(Boolean(result.data));
          }, () => { /* Keep save unavailable when its state is unknown. */ });
        }
      } catch {
        if (current === focus.current) {
          setListing(null);
          setStatus('error');
        }
      }
    }
    const timer = setTimeout(load, 0);
    return () => { focus.current++; clearTimeout(timer); };
  }, [id, request, userId]));

  const owner = Boolean(userId && listing?.seller_id === userId);
  const canReport = Boolean(userId && listing?.seller_id && listing.seller_id !== 'seed' && listing.banana_review_state === 'approved' && !owner);

  async function markAvailability() {
    if (!backend || !listing || !userId || !owner || busy || requestInFlight.current) return;
    const current = focus.current;
    requestInFlight.current = true;
    const sold = !listing.sold;
    setBusy(true);
    setNotice('');
    try {
      const updated = await updateOwnedListing(backend, listing.id, userId, { sold });
      if (current === focus.current) {
        setListing(previous => previous && previous.id === updated.id ? { ...previous, sold: updated.sold } : previous);
        setNotice(updated.sold ? 'Listing marked sold.' : 'Listing marked available.');
      }
    } catch {
      if (current === focus.current) setNotice('Could not update availability. Try again.');
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  function removeListing() {
    const client = backend;
    if (!client || !listing || !owner || busy || requestInFlight.current) return;
    const current = focus.current;
    Alert.alert('Remove listing?', 'This listing will be removed from Banana Marketplace.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        if (current !== focus.current || requestInFlight.current) return;
        requestInFlight.current = true;
        setBusy(true);
        try {
          await deleteOwnedListing(client, listing.id, userId);
          if (current === focus.current) router.dismissTo('/');
        } catch {
          if (current === focus.current) setNotice('Could not confirm removal. Check your connection and try again.');
        } finally {
          requestInFlight.current = false;
          setBusy(false);
        }
      } },
    ]);
  }

  async function toggleSaved() {
    if (!backend || !userId || saved === null || busy || requestInFlight.current) return;
    const current = focus.current;
    requestInFlight.current = true;
    setBusy(true);
    setNotice('');
    try {
      const query = backend.from('favorites');
      const { error } = saved
        ? await query.delete().eq('user_id', userId).eq('listing_id', id)
        : await query.insert({ user_id: userId, listing_id: id });
      if (error && (saved || error.code !== '23505')) throw error;
      if (current === focus.current) setSaved(!saved);
    } catch {
      if (current === focus.current) setNotice('Could not update your saved listings. Try again.');
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  async function openChat() {
    if (!backend || !canReport || busy || requestInFlight.current) return;
    const current = focus.current;
    requestInFlight.current = true;
    setBusy(true);
    try {
      const { data, error } = await backend.rpc('banana_open_chat', { p_listing_id: id });
      if (error || !data) throw error || new Error('Conversation unavailable');
      if (current === focus.current) router.push({ pathname: '/chat/[id]', params: { id: data } });
    } catch {
      if (current === focus.current) setNotice('Could not open the conversation.');
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  async function submitReport() {
    if (!backend || !listing || !userId || !canReport || !reason || busy || reported || requestInFlight.current) return;
    const current = focus.current;
    requestInFlight.current = true;
    setBusy(true);
    setNotice('');
    try {
      const { error } = await backend.from('reports').insert({
        reporter_id: userId,
        listing_id: listing.id,
        reported_seller_id: listing.seller_id,
        listing_title: listing.title,
        reason,
        details: details.trim(),
      });
      if (error && error.code !== '23505') throw error;
      if (current === focus.current) {
        setReported(true);
        setReason('');
        setDetails('');
        setNotice(error ? 'You already reported this listing.' : 'Report sent.');
      }
    } catch {
      if (current === focus.current) setNotice('Could not send the report. Try again.');
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {status === 'loading' && <ActivityIndicator accessibilityLabel="Loading listing" />}
      {status === 'unavailable' && <Text>This listing is unavailable.</Text>}
      {status === 'error' && <Button title="Could not load listing. Retry" onPress={() => setRequest(value => value + 1)} />}
      {status === 'ready' && listing && (
        <>
          {photosLoading ? <ActivityIndicator accessibilityLabel="Loading photos" /> : listing.urls.length
            ? <PhotoGallery key={JSON.stringify(listing.urls)} urls={listing.urls} onRetry={() => setRequest(value => value + 1)} />
            : !photosUnavailable && <View style={styles.noPhoto}><Text style={styles.meta}>No photo</Text></View>}
          {photosUnavailable && <Button title="Could not load photos. Retry" onPress={() => setRequest(value => value + 1)} />}
          <View style={styles.summary}>
            <Text style={styles.price}>{priceLabel(listing.price)}</Text>
            <Text style={styles.heading}>{listing.title}</Text>
            {(owner || listing.sold) && <ListingBadge listing={listing} />}
            <Text style={styles.meta}>{listing.city} · {listing.category}</Text>
          </View>
          {owner && listing.banana_review_state !== 'approved' &&
            <Text>{listing.banana_review_state === 'pending' ? 'Waiting for listing review' : 'This listing was declined. Edit it to send it back for review.'}</Text>}
          {listing.description ? <View style={styles.summary}><Text style={styles.section}>Description</Text><Text style={styles.description}>{listing.description}</Text></View> : null}
          {saved !== null && <Button selected={saved} title={saved ? 'Remove from saved' : 'Save listing'} disabled={busy} onPress={toggleSaved} />}
          {!owner && !listing.sold && listing.banana_review_state === 'approved' && <MeetupSafety initiallyExpanded />}
          {canReport && <Button variant="primary" title="Message seller" disabled={busy} onPress={openChat} />}
          {owner && <>
            <Button title={listing.sold ? 'Mark available' : 'Mark sold'} onPress={markAvailability} disabled={busy} />
            {!busy && <Link href={{ pathname: '/sell', params: { id } }} asChild><Pressable accessibilityRole="link" style={styles.edit}><Text style={styles.section}>Edit listing</Text></Pressable></Link>}
            <Button variant="danger" title="Remove listing" onPress={removeListing} disabled={busy} />
          </>}
          {canReport && !reported && (
            <View style={styles.report}>
              <Text style={styles.price}>Report listing</Text>
              {reportReasons.map(([value, label]) => (
                <Button key={value} title={reason === value ? label + ' selected' : label}
                  disabled={busy} onPress={() => setReason(value)} />
              ))}
              {reason ? (
                <>
                  <TextInput style={styles.input} accessibilityLabel="Report details" placeholder="Details (optional)"
                    multiline maxLength={500} value={details} onChangeText={setDetails} />
                  <Button title="Send report" onPress={submitReport} disabled={busy} />
                </>
              ) : null}
            </View>
          )}
          {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
        </>
      )}
    </ScrollView>
  );
}

/** @param {{urls: string[], onRetry: () => void}} props */
function PhotoGallery({ urls, onRetry }) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const scroll = useRef(/** @type {import('react').ComponentRef<typeof ScrollView>|null} */ (null));
  const [failed, setFailed] = useState(/** @type {string[]} */ ([]));
  const [thumbnailFailed, setThumbnailFailed] = useState(/** @type {string[]} */ ([]));
  useFocusEffect(useCallback(() => () => setExpanded(false), []));
  /** @param {number} index */
  function goTo(index) {
    const next = galleryIndex(index, urls.length);
    scroll.current?.scrollTo({ x: next * width, animated: false });
    setSelected(next);
  }
  /** @param {string} url */
  function markFailed(url) {
    setFailed(previous => previous.includes(url) ? previous : [...previous, url]);
  }
  const currentUrl = urls[selected];
  const hasCurrentPhoto = Boolean(currentUrl && !failed.includes(currentUrl));
  const counter = <Text accessibilityLiveRegion="polite" style={styles.meta}>{selected + 1} / {urls.length}</Text>;
  return <View style={styles.gallery} onLayout={event => {
    const next = event.nativeEvent.layout.width;
    if (width !== next) { setSelected(0); setWidth(next); scroll.current?.scrollTo({ x: 0, animated: false }); }
  }}>
    {width > 0 && <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={event => setSelected(galleryIndexAtOffset(event.nativeEvent.contentOffset.x, width, urls.length))}>
      {urls.map((url, index) => <View key={url} style={[styles.photo, { width, height: Math.min(width, 380) }]}>
        {failed.includes(url) ? <View style={styles.photoFailure}><Text style={styles.meta}>Photo unavailable</Text><Button title="Retry photos" onPress={onRetry} /></View> :
          <Pressable style={styles.photoImage} accessibilityRole="button" accessibilityLabel={`Enlarge listing photo ${index + 1} of ${urls.length}`}
            onPress={() => { goTo(index); setExpanded(true); }}>
            <Image source={{ uri: url, cache: 'reload' }} style={styles.photoImage} resizeMode="contain"
              onError={() => markFailed(url)} accessible={false} />
          </Pressable>}
      </View>)}
    </ScrollView>}
    {urls.length > 1 && <View style={styles.thumbnailRow}>
      {urls.map((url, index) => <Pressable key={url} accessibilityRole="button"
        accessibilityLabel={`Photo ${index + 1} of ${urls.length}`} accessibilityState={{ selected: selected === index }}
        onPress={() => goTo(index)} style={[styles.thumbnail, selected === index && styles.selectedThumbnail]}>
        {failed.includes(url) || thumbnailFailed.includes(url) ? <Text style={styles.meta}>{index + 1}</Text> :
          <Image source={{ uri: url, cache: 'reload' }} resizeMode="cover" style={styles.thumbnailImage} accessible={false}
            onError={() => setThumbnailFailed(previous => previous.includes(url) ? previous : [...previous, url])} />}
      </Pressable>)}
    </View>}
    <View style={styles.galleryControls}>
      {urls.length > 1 && <Button title="Previous" disabled={selected === 0} onPress={() => goTo(selected - 1)} />}
      {counter}
      {urls.length > 1 && <Button title="Next" disabled={selected === urls.length - 1} onPress={() => goTo(selected + 1)} />}
    </View>
    <View style={styles.enlargeControl}><Button title="View full screen" disabled={!hasCurrentPhoto} onPress={() => setExpanded(true)} /></View>
    <Modal visible={expanded} animationType="fade" onRequestClose={() => setExpanded(false)}>
      <SafeAreaView style={styles.viewer} accessibilityViewIsModal>
        <View style={styles.galleryControls}>
          <Text style={styles.viewerLabel}>Photo {selected + 1} of {urls.length}</Text>
          <Button title="Close" onPress={() => setExpanded(false)} />
        </View>
        <View style={styles.viewerImageArea}>
          {hasCurrentPhoto ? <Image source={{ uri: currentUrl, cache: 'reload' }} resizeMode="contain" style={styles.photoImage}
            accessibilityLabel={`Listing photo ${selected + 1} of ${urls.length}`} accessible onError={() => markFailed(currentUrl)} /> :
            <View style={styles.photoFailure}><Text style={styles.viewerLabel}>Photo unavailable</Text>
              <Button title="Retry photos" onPress={() => { setExpanded(false); onRetry(); }} /></View>}
        </View>
        {urls.length > 1 && <View style={styles.galleryControls}>
          <Button title="Previous" disabled={selected === 0} onPress={() => goTo(selected - 1)} />
          <Button title="Next" disabled={selected === urls.length - 1} onPress={() => goTo(selected + 1)} />
        </View>}
      </SafeAreaView>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 12, backgroundColor: '#f7f8f5', flexGrow: 1 },
  heading: { fontSize: 26, fontWeight: '800', color: '#173b2b' },
  price: { fontSize: 24, fontWeight: '800', color: '#173b2b' },
  report: { gap: 8, marginTop: 16, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', backgroundColor: '#fff' },
  input: { borderWidth: 1, borderColor: '#bac9be', borderRadius: 8, padding: 10 },
  gallery: { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' },
  photo: { backgroundColor: '#edf1ed', alignItems: 'center', justifyContent: 'center' },
  photoImage: { width: '100%', height: '100%' },
  photoFailure: { alignItems: 'center', gap: 8, padding: 12 },
  noPhoto: { minHeight: 160, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf1ed', borderRadius: 14 },
  galleryControls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6, padding: 8, flexWrap: 'wrap' },
  thumbnailRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, padding: 10 },
  thumbnail: { width: 58, height: 58, padding: 3, borderRadius: 10, borderWidth: 2, borderColor: '#dce3dd', backgroundColor: '#edf1ed', alignItems: 'center', justifyContent: 'center' },
  selectedThumbnail: { borderColor: '#173b2b', backgroundColor: '#ffd21f' },
  thumbnailImage: { width: '100%', height: '100%', borderRadius: 5 },
  enlargeControl: { paddingHorizontal: 8, paddingBottom: 8 },
  viewer: { flex: 1, backgroundColor: '#10251d' },
  viewerLabel: { color: '#fff', fontSize: 16, fontWeight: '700' },
  viewerImageArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summary: { backgroundColor: '#fff', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', gap: 8 },
  section: { fontWeight: '700', color: '#173b2b', fontSize: 16 },
  meta: { color: '#5b665d', fontSize: 14 },
  description: { color: '#173b2b', fontSize: 16, lineHeight: 23 },
  edit: { padding: 12, minHeight: 44, alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', backgroundColor: '#fff' },
});
