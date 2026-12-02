import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Button, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { backend, listingFields, priceLabel } from '../../backend';

import { deleteOwnedListing, updateOwnedListing } from '../../listingApi';
import { useSession } from '../../useSession';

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

  useEffect(() => {
    let current = true;
    const client = backend;
    async function load() {
      if (!client || !id) {
        setStatus('unavailable');
        return;
      }
      try {
        const [item, photos] = await Promise.all([
          client.from('listings').select(listingFields).eq('id', id).eq('banana_published', true).maybeSingle(),
          client.from('listing_photos').select('path').eq('listing_id', id).order('position').limit(4),
        ]);
        if (!current) return;
        if (item.error || photos.error) throw item.error || photos.error;
        if (!item.data) {
          setStatus('unavailable');
          return;
        }
        const urls = photos.data.map(photo => client.storage.from('photos').getPublicUrl(photo.path).data.publicUrl);
        setListing({ ...item.data, urls });
        setStatus('ready');
        if (userId) {
          const favorite = await client.from('favorites').select('listing_id')
            .eq('user_id', userId).eq('listing_id', id).maybeSingle();
          if (current && !favorite.error) setSaved(Boolean(favorite.data));
        }
      } catch {
        if (current) setStatus('error');
      }
    }
    const timer = setTimeout(load, 0);
    return () => { current = false; clearTimeout(timer); };
  }, [id, userId]);

  const owner = Boolean(userId && listing?.seller_id === userId);
  const canReport = Boolean(userId && listing?.seller_id && listing.seller_id !== 'seed' && listing.banana_review_state === 'approved' && !owner);

  async function markAvailability() {
    if (!backend || !listing || !userId || !owner || busy) return;
    const sold = !listing.sold;
    setBusy(true);
    setNotice('');
    try {
      const updated = await updateOwnedListing(backend, listing.id, userId, { sold });
      setListing(current => current && current.id === updated.id ? { ...current, sold: updated.sold } : current);
    } catch {
      setNotice('Could not update availability. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function removeListing() {
    const client = backend;
    if (!client || !listing || !owner || busy) return;
    Alert.alert('Remove listing?', 'This listing will be removed from Banana Marketplace.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        setBusy(true);
        try {
          await deleteOwnedListing(client, listing.id, userId);
          router.dismissTo('/');
        } catch {
          setNotice('Could not confirm removal. Check your connection and try again.');
          setBusy(false);
        }
      } },
    ]);
  }

  async function toggleSaved() {
    if (!backend || !userId || saved === null || busy) return;
    setBusy(true);
    try {
      const query = backend.from('favorites');
      const { error } = saved
        ? await query.delete().eq('user_id', userId).eq('listing_id', id)
        : await query.insert({ user_id: userId, listing_id: id });
      if (error && (saved || error.code !== '23505')) throw error;
      setSaved(!saved);
    } catch {
      setNotice('Could not update your saved listings. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function openChat() {
    if (!backend || !canReport || busy) return;
    setBusy(true);
    try {
      const { data, error } = await backend.rpc('banana_open_chat', { p_listing_id: id });
      if (error || !data) throw error || new Error('Conversation unavailable');
      router.push({ pathname: '/chat/[id]', params: { id: data } });
    } catch {
      setNotice('Could not open the conversation.');
    } finally {
      setBusy(false);
    }
  }

  async function submitReport() {
    if (!backend || !listing || !userId || !canReport || !reason || busy || reported) return;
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
      setReported(true);
      setReason('');
      setDetails('');
      setNotice(error ? 'You already reported this listing.' : 'Report sent.');
    } catch {
      setNotice('Could not send the report. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {status === 'loading' && <ActivityIndicator accessibilityLabel="Loading listing" />}
      {status === 'unavailable' && <Text>This listing is unavailable.</Text>}
      {status === 'error' && <Text>Could not load this listing. Go back and try again.</Text>}
      {listing && (
        <>
          <Text style={styles.heading}>{listing.title}</Text>
          <Text style={styles.price}>{priceLabel(listing.price)}{listing.sold ? ' · Sold' : ''}</Text>
          {owner && listing.banana_review_state !== 'approved' &&
            <Text>{listing.banana_review_state === 'pending' ? 'Waiting for listing review' : 'This listing was declined. Edit it to send it back for review.'}</Text>}
          <Text>{listing.city} · {listing.category}</Text>
          {listing.description ? <Text>{listing.description}</Text> : null}
          {listing.urls.map((url, index) => (
            <Image key={url} source={{ uri: url }} style={styles.photo}
              resizeMode="contain" accessible accessibilityLabel={`Listing photo ${index + 1}`} />
          ))}
          {saved !== null && <Button title={saved ? 'Remove from saved' : 'Save listing'} disabled={busy} onPress={toggleSaved} />}
          {canReport && <Button title="Message seller" disabled={busy} onPress={openChat} />}
          {owner && <>
            <Button title={listing.sold ? 'Mark available' : 'Mark sold'} onPress={markAvailability} disabled={busy} />
            {!busy && <Link href={{ pathname: '/sell', params: { id } }}>Edit listing</Link>}
            <Button title="Remove listing" onPress={removeListing} disabled={busy} />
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

const styles = StyleSheet.create({
  content: { padding: 18, gap: 12, backgroundColor: '#fffcf0', flexGrow: 1 },
  heading: { fontSize: 26, fontWeight: '700' },
  price: { fontSize: 19, fontWeight: '600' },
  report: { gap: 6, marginTop: 16 },
  input: { borderWidth: 1, borderColor: '#a48d48', borderRadius: 8, padding: 10 },
  photo: { width: '100%', aspectRatio: 1, backgroundColor: '#f4ebd0', borderRadius: 12 },
});
