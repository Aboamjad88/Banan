import { t, useLanguage } from '../../language';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { StatusBar } from 'expo-status-bar';
import bananaLogo from '../../../assets/banana-marketplace-icon.png';
import { galleryIndex, galleryIndexAtOffset, gallerySwipeStep, viewerPhotoFrame } from '../../galleryPresentation';
import { MeetupSafety } from '../../MeetupSafety';
import { ListingBadge } from '../../ListingBadge';
import { sellerReviewMessage } from '../../listingStatus';
import { BananaButton as Button } from '../../BananaButton';
import { Link, router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { backend, backendUrl, createRulesAcceptanceClient, listingFields, priceLabel } from '../../backend';
import { readRulesAcceptance } from '../../rulesAcceptance';

import { deleteOwnedListing, signListingPhotos, updateOwnedListing } from '../../listingApi';
import { useKnownSession } from '../../StartupRulesGate';
import { ProfileAvatar } from '../../ProfileAvatar';
import { profilePictures } from '../../profilePicture';
import { recordRecent } from '../../recentListings';
import { offerDraft, testListingShare } from '../../growthFeatures';
import { GrowthMetricsPanel, metricsEnabled } from '../../GrowthMetricsPanel';
import { observeListingExtra } from '../../listingExtras';

const reportReasons = [
  ['scam', 'Scam'], ['inappropriate', 'Inappropriate content'],
  ['prohibited', 'Prohibited item'], ['spam', 'Spam'], ['other', 'Other'],
];

export default function Listing() {
  useLanguage();
  const { id, refresh } = useLocalSearchParams();
  const session = useKnownSession();
  if (session === undefined) return <ActivityIndicator accessibilityLabel={t('Loading listing')} />;
  const listingId = typeof id === 'string' ? id : '';
  const userId = session?.user.id || '';
  return <ListingDetails key={JSON.stringify([listingId, refresh, userId])} id={listingId} userId={userId} session={session} />;
}

/** @param {{id: string, userId: string, session: import('@supabase/supabase-js').Session|null}} props */
function ListingDetails({ id, userId, session }) {
  useLanguage();
  const [listing, setListing] = useState(/** @type {(import('../../backend').Listing & {urls: string[],hidden:boolean,banana_published:boolean})|null} */ (null));
  const [seller, setSeller] = useState(/** @type {{name:string,uri?:string}|null} */ (null));
  const [similar, setSimilar] = useState(/** @type {import('../../backend').Listing[]} */ ([]));
  const [offerAmount, setOfferAmount] = useState('');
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
    setSimilar([]);
    setSeller(null);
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
        const item = await client.from('listings').select('id,title,description,price,city,category,sold,seller_id,banana_review_state,hidden,banana_published')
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
        void recordRecent(userId, listingData);
        // Approved, public, available items only; never use private listing data.
        void observeListingExtra(
          client.from('listings').select(listingFields).eq('banana_published', true)
            .eq('banana_review_state', 'approved').eq('hidden', false).eq('sold', false)
            .eq('category', listingData.category).neq('id', id).order('created_at', { ascending: false }).limit(4),
          () => current === focus.current, result => { if (!result.error) setSimilar(result.data ?? []); }, () => {});

        if (userId && listingData.seller_id && listingData.seller_id !== 'seed') {
          const sellerId = listingData.seller_id;
          void (async () => {
            try {
              const profile = await client.from('profiles').select('name').eq('id',sellerId).maybeSingle();
              const pictures = await profilePictures(client,[sellerId]);
              if (current === focus.current && profile.data?.name)
                setSeller({name:profile.data.name,uri:pictures.get(sellerId)?.approved ? pictures.get(sellerId)?.uri : undefined});
            } catch { /* Listing remains usable. */ }
          })();
        }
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

  /** @param {string} [amount] */
  async function openChat(amount) {
    const draft = amount === undefined ? '' : offerDraft(amount);
    if (amount !== undefined && !draft) { setNotice('Enter a valid offer amount.'); return; }
    if (!backend || !canReport || busy || requestInFlight.current) return;
    const current = focus.current;
    requestInFlight.current = true;
    setBusy(true);
    try {
      const { data, error } = await backend.rpc('banana_open_chat', { p_listing_id: id });
      if (error?.code === '42501') {
        const { data: sessionData, error: sessionError } = await backend.auth.getSession();
        if (!sessionError && sessionData.session?.user.id === userId) {
          const acceptance = await readRulesAcceptance(createRulesAcceptanceClient(sessionData.session.access_token));
          if (current !== focus.current) return;
          if (!acceptance.rules) {
            setNotice('Accept the marketplace rules to message this seller.');
            router.push('/rules');
            return;
          }
        }
      }
      if (error || !data) throw error || new Error('Conversation unavailable');
      if (current === focus.current) router.push({ pathname: '/chat/[id]', params: { id: data, ...(draft ? { offer: amount } : {}) } });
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
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false, statusBarStyle: 'dark' }} />
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.statusArea}>
        <View style={styles.masthead}>
        <View style={styles.brandRow}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("Go back")} style={styles.backButton}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={22} tintColor="#fff" />
          </Pressable>
          <Image source={bananaLogo} style={styles.brandLogo} accessible={false} />
          <View style={styles.brandText}><Text style={styles.brandName}>Banana</Text>
            <Text style={styles.slogan}>{t("Save Money. Make Money.")}</Text></View>
        </View>
        </View>
      </SafeAreaView>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {status === 'loading' && <ActivityIndicator accessibilityLabel={t("Loading listing")} />}
      {status === 'unavailable' && <Text>{t("This listing is unavailable.")}</Text>}
      {status === 'error' && <Button title={t("Could not load listing. Retry")} onPress={() => setRequest(value => value + 1)} />}
      {status === 'ready' && listing && (
        <>
          {photosLoading ? <ActivityIndicator accessibilityLabel={t("Loading photos")} /> : listing.urls.length
            ? <PhotoGallery key={JSON.stringify(listing.urls)} urls={listing.urls} onRetry={() => setRequest(value => value + 1)} />
            : !photosUnavailable && <View style={styles.noPhoto}><Text style={styles.meta}>{t("No photo")}</Text></View>}
          {photosUnavailable && <Button title="Could not load photos. Retry" onPress={() => setRequest(value => value + 1)} />}
          <View style={styles.summary}>
            <Text style={styles.price}>{priceLabel(listing.price)}</Text>
            <Text style={styles.heading}>{listing.title}</Text>
            {(owner || listing.sold) && <ListingBadge listing={listing} showAvailability={owner} />}
            <Text style={styles.meta}>{listing.city} · {t(listing.category)}</Text>
          </View>
          {seller && <View style={[styles.summary,{flexDirection:'row',alignItems:'center',gap:10}]}>
            <ProfileAvatar name={seller.name} uri={seller.uri} size={44}/><View><Text style={styles.section}>{seller.name}</Text><Text style={styles.meta}>{t("Seller")}</Text></View>
          </View>}
          {metricsEnabled && listing.hidden === false && listing.banana_published && listing.banana_review_state === 'approved' && <GrowthMetricsPanel listingId={listing.id} session={session} owner={owner} sold={listing.sold}/>}
          {owner && sellerReviewMessage(listing) && <Text style={styles.description}>{sellerReviewMessage(listing)}</Text>}
          {listing.description ? <View style={styles.summary}><Text style={styles.section}>{t("Description")}</Text><Text style={styles.description}>{listing.description}</Text></View> : null}
          {saved !== null && <Button selected={saved} title={saved ? t("Remove from saved") : t("Save listing")} disabled={busy} onPress={toggleSaved} />}
          {testListingShare(listing, backendUrl) && <Button title={t("Share test listing")} onPress={() => {
            const payload = testListingShare(listing, backendUrl);
            if (payload) void Share.share(payload).catch(() => setNotice('Could not open sharing. Try again.'));
          }} />}
          {canReport && !listing.sold && <View style={styles.summary}>
            <Text style={styles.section}>{t("Make an offer")}</Text>
            <TextInput style={styles.input} accessibilityLabel={t("Offer amount in USD")} placeholder={t("Offer amount in USD")} keyboardType="decimal-pad" maxLength={10} value={offerAmount} onChangeText={setOfferAmount} />
            <Button title={t("Prepare offer in chat")} disabled={busy || !offerDraft(offerAmount)} onPress={() => openChat(offerAmount)} />
            <Text style={styles.meta}>{t("Review your offer in chat before sending it.")}</Text>
          </View>}
          {similar.length > 0 && <View style={styles.summary}>
            <Text style={styles.section}>{t("Similar products")}</Text>
            {similar.map(item => <Pressable key={item.id} accessibilityRole="link" style={styles.edit} onPress={() => router.push({pathname:'/listings/[id]',params:{id:item.id}})}>
              <Text style={styles.section}>{item.title}</Text><Text style={styles.meta}>{priceLabel(item.price)} · {item.city}</Text>
            </Pressable>)}
          </View>}
          {!owner && !listing.sold && listing.banana_review_state === 'approved' && <MeetupSafety initiallyExpanded />}
          {owner && <>
            <Button title={listing.sold ? 'Mark available' : 'Mark sold'} onPress={markAvailability} disabled={busy} />
            {!busy && <Link href={{ pathname: '/sell', params: { id } }} asChild><Pressable accessibilityRole="link" style={styles.edit}><Text style={styles.section}>{t("Edit listing")}</Text></Pressable></Link>}
            <Button variant="danger" title={t("Remove listing")} onPress={removeListing} disabled={busy} />
          </>}
          {canReport && !reported && (
            <View style={styles.report}>
              <Text style={styles.price}>{t("Report listing")}</Text>
              {reportReasons.map(([value, label]) => (
                <Button key={value} title={reason === value ? label + ' selected' : label}
                  disabled={busy} onPress={() => setReason(value)} />
              ))}
              {reason ? (
                <>
                  <TextInput style={styles.input} accessibilityLabel={t("Report details")} placeholder={t("Details (optional)")}
                    multiline maxLength={500} value={details} onChangeText={setDetails} />
                  <Button title={t("Send report")} onPress={submitReport} disabled={busy} />
                </>
              ) : null}
            </View>
          )}
          {notice ? <Text accessibilityRole="alert">{t(notice)}</Text> : null}
        </>
      )}
      </ScrollView>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.footer}>
        {status === 'ready' && listing && canReport && <Button variant="primary" title={t("Message seller")} disabled={busy} onPress={() => openChat()} />}
        {status === 'ready' && listing && !userId && !listing.sold && listing.seller_id && listing.seller_id !== 'seed' && listing.banana_review_state === 'approved' &&
          <Button variant="primary" title={t("Sign in to message seller")} onPress={() => router.push('/account')} />}
      </SafeAreaView>
    </View>
  );
}

/** @param {{urls: string[], onRetry: () => void}} props */
function PhotoGallery({ urls, onRetry }) {
  useLanguage();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const scroll = useRef(/** @type {import('react').ComponentRef<typeof ScrollView>|null} */ (null));
  const [failed, setFailed] = useState(/** @type {string[]} */ ([]));
  const [viewerSize, setViewerSize] = useState({ width: 0, height: 0 });
  const [viewerNavHeight, setViewerNavHeight] = useState(96);
  const [photoSizes, setPhotoSizes] = useState(/** @type {Record<string, {width: number, height: number}>} */ ({}));
  const zoom = useRef(1);
  const swipe = useRef(/** @type {{x: number, y: number, multi: boolean, zoom: number}|null} */ (null));
  useFocusEffect(useCallback(() => () => setExpanded(false), []));
  /** @param {number} index */
  function goTo(index) {
    const next = galleryIndex(index, urls.length);
    scroll.current?.scrollTo({ x: next * width, animated: false });
    if (next !== selected) { zoom.current = 1; swipe.current = null; }
    setSelected(next);
  }
  /** @param {string} url */
  function markFailed(url) {
    setFailed(previous => previous.includes(url) ? previous : [...previous, url]);
  }
  const currentUrl = urls[selected];
  const hasCurrentPhoto = Boolean(currentUrl && !failed.includes(currentUrl));
  const size = photoSizes[currentUrl];
  const { width: photoWidth, height: photoHeight } = viewerPhotoFrame(viewerSize.width, viewerSize.height, viewerNavHeight, size?.width ?? 0, size?.height ?? 0);
  /** @param {string} url @param {{source: {width: number, height: number}}} source */
  function rememberSize(url, source) {
    const { width, height } = source.source;
    if (width > 0 && height > 0) setPhotoSizes(previous =>
      previous[url]?.width === width && previous[url]?.height === height ? previous : { ...previous, [url]: { width, height } });
  }
  function closeViewer() { zoom.current = 1; swipe.current = null; setExpanded(false); }

  return <View style={styles.gallery} onLayout={event => {
    const next = event.nativeEvent.layout.width;
    if (width !== next) { setSelected(0); setWidth(next); scroll.current?.scrollTo({ x: 0, animated: false }); }
  }}>
    {width > 0 && <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={event => setSelected(galleryIndexAtOffset(event.nativeEvent.contentOffset.x, width, urls.length))}>
      {urls.map((url, index) => <View key={url} style={[styles.photo, { width, height: Math.min(width, 420) }]}>
        {failed.includes(url) ? <View style={styles.photoFailure}><Text style={styles.meta}>Photo unavailable</Text><Button title="Retry photos" onPress={onRetry} /></View> :
          <Pressable style={styles.photoImage} accessibilityRole="button" accessibilityLabel={`Enlarge listing photo ${index + 1} of ${urls.length}`}
            onPress={() => { goTo(index); setExpanded(true); }}>
            <Image source={{ uri: url, cache: 'reload' }} style={styles.photoImage} resizeMode="contain"
              onLoad={event => rememberSize(url, event.nativeEvent)} onError={() => markFailed(url)} accessible={false} />
          </Pressable>}
      </View>)}
    </ScrollView>}
    {width > 0 && <View style={styles.galleryToolbar}>
      <Text accessibilityLiveRegion="polite" style={styles.counterText}>{selected + 1} / {urls.length}</Text>
      {urls.length > 1 && <View style={styles.dots}>
        {urls.map((url, index) => <Pressable key={url} accessibilityRole="button"
          accessibilityLabel={`Photo ${index + 1} of ${urls.length}`} accessibilityState={{ selected: selected === index }}
          onPress={() => goTo(index)} style={styles.dotTarget}>
          <View style={[styles.dot, selected === index && styles.activeDot]} />
        </Pressable>)}
      </View>}
      <Pressable accessibilityRole="button" accessibilityLabel={t("View full screen")} accessibilityState={{ disabled: !hasCurrentPhoto }}
        disabled={!hasCurrentPhoto} onPress={() => setExpanded(true)} style={[styles.expandButton, !hasCurrentPhoto && styles.disabledExpand]}>
        <SymbolView name={{ ios: 'arrow.up.left.and.arrow.down.right', android: 'fullscreen', web: 'fullscreen' }} size={22} tintColor="#173b2b" />
      </Pressable>
    </View>}
    <Modal visible={expanded} animationType="fade" onRequestClose={closeViewer}>
      <SafeAreaView style={styles.viewer} accessibilityViewIsModal>
        <StatusBar style="dark" />
        <View style={styles.viewerHeader}>
          <Image source={bananaLogo} style={styles.viewerLogo} accessible={false} />
          <View style={styles.viewerHeading}>
            <Text style={styles.viewerLabel} accessibilityLiveRegion="polite">Photo {selected + 1} of {urls.length}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("Close photo gallery")} onPress={closeViewer} style={styles.viewerClose}>
            <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={20} tintColor="#173b2b" />
          </Pressable>
        </View>
        <View style={styles.viewerBody} onLayout={event => { const { width, height } = event.nativeEvent.layout; setViewerSize({ width, height }); }}>
          {hasCurrentPhoto && photoHeight > 0 ? <View style={[styles.viewerPhotoFrame, { width: photoWidth, height: photoHeight }]}
            onTouchStart={event => {
              const { touches, pageX, pageY } = event.nativeEvent;
              if (touches.length !== 1) { if (swipe.current) swipe.current.multi = true; return; }
              swipe.current = { x: pageX, y: pageY, multi: false, zoom: zoom.current };
            }}
            onTouchMove={event => { if (event.nativeEvent.touches.length > 1 && swipe.current) swipe.current.multi = true; }}
            onTouchCancel={() => { swipe.current = null; }}
            onTouchEnd={event => {
              const start = swipe.current;
              if (!start || event.nativeEvent.touches.length) return;
              swipe.current = null;
              const step = gallerySwipeStep(event.nativeEvent.pageX - start.x, event.nativeEvent.pageY - start.y, Math.max(start.zoom, zoom.current), start.multi);
              if (step) goTo(selected + step);
            }}>
            <ScrollView key={currentUrl} style={styles.zoomScroll} minimumZoomScale={1} maximumZoomScale={4}
              pinchGestureEnabled centerContent showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false}
              scrollEventThrottle={16} onScroll={event => { zoom.current = event.nativeEvent.zoomScale ?? 1; }}>
              <Image source={{ uri: currentUrl, cache: 'reload' }} resizeMode="contain" style={{ width: photoWidth, height: photoHeight }}
                accessibilityLabel={`Listing photo ${selected + 1} of ${urls.length}`} accessible
                onLoad={event => rememberSize(currentUrl, event.nativeEvent)} onError={() => markFailed(currentUrl)} />
            </ScrollView>
          </View> : !hasCurrentPhoto ?
            <View style={styles.photoFailure}><Text style={styles.viewerLabel}>Photo unavailable</Text>
              <Button title="Retry photos" onPress={() => { closeViewer(); onRetry(); }} /></View> : null}
          <View style={styles.viewerNavigation} onLayout={event => setViewerNavHeight(event.nativeEvent.layout.height)}>
            {urls.length > 1 && <View style={styles.viewerFilmstrip}>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Previous photo")} disabled={selected === 0}
                accessibilityState={{ disabled: selected === 0 }} onPress={() => goTo(selected - 1)} style={[styles.viewerArrow, selected === 0 && styles.disabledExpand]}>
                <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} size={20} tintColor="#173b2b" />
              </Pressable>
              <View style={styles.viewerThumbnails}>
                {urls.map((url, index) => <Pressable key={url} accessibilityRole="button" accessibilityLabel={`Show photo ${index + 1} of ${urls.length}`}
                  accessibilityState={{ selected: selected === index }} onPress={() => goTo(index)} style={[styles.viewerThumb, selected === index && styles.viewerThumbSelected]}>
                  {failed.includes(url) ? <Text style={styles.viewerLabel}>{index + 1}</Text> :
                    <Image source={{ uri: url, cache: 'reload' }} resizeMode="contain" style={styles.viewerThumbImage} accessible={false} />}
                </Pressable>)}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Next photo")} disabled={selected === urls.length - 1}
                accessibilityState={{ disabled: selected === urls.length - 1 }} onPress={() => goTo(selected + 1)} style={[styles.viewerArrow, selected === urls.length - 1 && styles.disabledExpand]}>
                <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={20} tintColor="#173b2b" />
              </Pressable>
            </View>}
            <Text style={styles.viewerHint}>Pinch to zoom{urls.length > 1 ? ' · Swipe or tap a photo' : ''}</Text>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  statusArea: { backgroundColor: '#fff' },
  masthead: { backgroundColor: '#154b35' },
  brandRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, gap: 10 },
  backButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  brandLogo: { width: 48, height: 48, borderRadius: 12 },
  brandText: { flex: 1 },
  brandName: { color: '#fff', fontSize: 24, fontWeight: '800' },
  slogan: { color: '#ffd21f', fontSize: 14, fontWeight: '600' },
  scroll: { flex: 1 },
  content: { padding: 14, gap: 12, backgroundColor: '#fff', flexGrow: 1 },
  footer: { backgroundColor: '#fff', paddingHorizontal: 14 },

  heading: { fontSize: 26, fontWeight: '800', color: '#173b2b' },
  price: { fontSize: 30, fontWeight: '800', color: '#173b2b' },
  report: { gap: 8, marginTop: 16, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', backgroundColor: '#fff' },
  input: { borderWidth: 1, borderColor: '#bac9be', borderRadius: 8, padding: 10 },
  gallery: { backgroundColor: '#f3f5f2', borderRadius: 16, overflow: 'hidden' },
  photo: { backgroundColor: '#f3f5f2', alignItems: 'center', justifyContent: 'center' },
  photoImage: { width: '100%', height: '100%' },
  photoFailure: { alignItems: 'center', gap: 8, padding: 12 },
  noPhoto: { minHeight: 160, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf1ed', borderRadius: 14 },
  galleryToolbar: { backgroundColor: '#fff', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, borderBottomWidth: 1, borderColor: '#dce3dd' },
  counterText: { color: '#173b2b', fontSize: 13, fontWeight: '700' },
  expandButton: { borderRadius: 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  disabledExpand: { opacity: 0.4 },
  dots: { flexDirection: 'row', justifyContent: 'center', flexShrink: 1, flexWrap: 'wrap' },
  dotTarget: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff', borderColor: '#173b2b', borderWidth: 1 },
  activeDot: { backgroundColor: '#ffd21f', width: 10, height: 10, borderRadius: 5 },
  zoomScroll: { flex: 1, width: '100%' },
  viewer: { flex: 1, backgroundColor: '#fff' },
  viewerLabel: { color: '#173b2b', fontSize: 16, fontWeight: '700' },
  viewerHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 10, borderBottomWidth: 1, borderColor: '#e3e8e3' },
  viewerLogo: { width: 34, height: 34, borderRadius: 8 },
  viewerHeading: { flex: 1 },
  viewerClose: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#f3f5f2', alignItems: 'center', justifyContent: 'center' },
  viewerBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  viewerPhotoFrame: { backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden' },
  viewerNavigation: { alignSelf: 'stretch', paddingHorizontal: 8, gap: 8 },
  viewerFilmstrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  viewerArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  viewerThumbnails: { flexDirection: 'row', justifyContent: 'center', flex: 1, maxWidth: 300, gap: 4 },
  viewerThumb: { flex: 1, maxWidth: 68, minHeight: 48, height: 60, borderRadius: 8, borderWidth: 2, borderColor: '#e3e8e3', padding: 2, backgroundColor: '#f3f5f2', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  viewerThumbSelected: { borderColor: '#173b2b', backgroundColor: '#ffd21f' },
  viewerThumbImage: { width: '100%', height: '100%', borderRadius: 4 },
  viewerHint: { textAlign: 'center', color: '#5b665d', fontSize: 13, paddingHorizontal: 12 },
  summary: { backgroundColor: '#fff', paddingHorizontal: 4, paddingVertical: 10, borderBottomWidth: 1, borderColor: '#dce3dd', gap: 5 },
  section: { fontWeight: '700', color: '#173b2b', fontSize: 16 },
  meta: { color: '#5b665d', fontSize: 14 },
  description: { color: '#173b2b', fontSize: 16, lineHeight: 23 },
  edit: { padding: 12, minHeight: 44, alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', backgroundColor: '#fff' },
});


