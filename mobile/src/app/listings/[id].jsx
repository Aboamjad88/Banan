import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { backend, listingFields, priceLabel } from '../../backend';

const reportReasons = [
  ['scam', 'Scam'], ['inappropriate', 'Inappropriate content'],
  ['prohibited', 'Prohibited item'], ['spam', 'Spam'], ['other', 'Other'],
];

export default function Listing() {
  const { id } = useLocalSearchParams();
  return <ListingDetails key={typeof id === 'string' ? id : ''} id={typeof id === 'string' ? id : ''} />;
}

/** @param {{id: string}} props */
function ListingDetails({ id }) {
  const [listing, setListing] = useState(/** @type {(import('../../backend').Listing & {urls: string[]})|null} */ (null));
  const [status, setStatus] = useState('loading');

  const [session, setSession] = useState(/** @type {import('@supabase/supabase-js').Session|null} */ (null));
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);

  useEffect(() => {
    if (!backend) return;
    const { data } = backend.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, []);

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
          client.from('listings').select(listingFields).eq('id', id).maybeSingle(),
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
      } catch {
        if (current) setStatus('error');
      }
    }
    const timer = setTimeout(load, 0);
    return () => { current = false; clearTimeout(timer); };
  }, [id]);

  const owner = Boolean(session && listing?.seller_id === session.user.id);
  const canReport = Boolean(session && listing?.seller_id && listing.seller_id !== 'seed' && !owner);

  async function markAvailability() {
    if (!backend || !listing || !session || !owner || busy) return;
    const sold = !listing.sold;
    setBusy(true);
    setNotice('');
    try {
      const result = await backend.from('listings').update({ sold })
        .eq('id', listing.id).eq('seller_id', session.user.id).select('id,sold').maybeSingle();
      if (result.error || !result.data) throw new Error('Update was not confirmed');
      const updated = result.data;
      setListing(current => current && current.id === updated.id ? { ...current, sold: updated.sold } : current);
    } catch {
      setNotice('Could not update availability. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submitReport() {
    if (!backend || !listing || !session || !canReport || !reason || busy || reported) return;
    setBusy(true);
    setNotice('');
    try {
      const { error } = await backend.from('reports').insert({
        reporter_id: session.user.id,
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
          <Text>{listing.city} · {listing.category}</Text>
          {listing.description ? <Text>{listing.description}</Text> : null}
          {listing.urls.map((url, index) => (
            <Image key={url} source={{ uri: url }} style={styles.photo}
              resizeMode="contain" accessible accessibilityLabel={`Listing photo ${index + 1}`} />
          ))}
          {owner && <Button title={listing.sold ? 'Mark available' : 'Mark sold'}
            onPress={markAvailability} disabled={busy} />}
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
