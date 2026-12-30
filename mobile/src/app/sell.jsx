import { t, useLanguage } from '../language';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { BananaButton as Button } from '../BananaButton';
import { Link, router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { randomUUID } from 'expo-crypto';
import { decode } from 'base64-arraybuffer';
import { backend, categories, cities, listingFields } from '../backend';
import { checkListingPublication, ListingPublicationUnconfirmed, postListing, updateOwnedListing } from '../listingApi';
import { useSession } from '../useSession';
import { chooseCoverPhoto } from '../galleryPresentation';
import { prepareListingPhoto, ListingPhotoPreparationError } from '../listingPhotoQuality';

export default function Sell() {
  useLanguage();
  const session = useSession();
  const params = useLocalSearchParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const seller = session?.user.id;
  if (!seller || !backend) return <Link href="/account" style={styles.link}>{t("Sign in to sell")}</Link>;
  return <ListingForm key={seller + '/' + id} seller={seller} id={id} />;
}

/** @param {{seller: string, id: string}} props */
function ListingForm({ seller, id }) {
  useLanguage();
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('Bosaso');
  // Require deliberate categorization for new listings; edits restore the saved value.
  const [category, setCategory] = useState('');
  const [photos, setPhotos] = useState(/** @type {ImagePicker.ImagePickerAsset[]} */ ([]));
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState('');
  const [needsProfile, setNeedsProfile] = useState(false);
  const [ready, setReady] = useState(!id);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState('');
  const unconfirmedId = useRef('');
  const pending = useRef(false);
  const active = useRef(false);

  useEffect(() => {
    const client = backend;
    active.current = true;

    async function load() {
      if (!client) return;
      try {
        if (!id) {
          const picked = await ImagePicker.getPendingResultAsync();
          if (active.current && picked && 'assets' in picked && picked.assets) setPhotos(picked.assets.slice(0, 4));
          return;
        }
        const { data, error } = await client.from('listings').select(listingFields)
          .eq('id', id).eq('seller_id', seller).maybeSingle();
        if (!active.current) return;
        if (error || !data) throw error || new Error('Listing not found');
        setTitle(data.title);
        setPrice(String(data.price));
        setDescription(data.description || '');
        setCity(data.city);
        setCategory(data.category);
        setReady(true);
      } catch {
        if (active.current) setStatus('Could not load the listing. Go back and try again.');
      }
    }

    void load();
    return () => { active.current = false; };
  }, [id, seller]);

  async function pickPhotos() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 4 - photos.length,
      });
      if (active.current && result.assets) setPhotos(previous => [...previous, ...result.assets].slice(0, 4));
    } catch {
      if (active.current) setStatus('Could not open photos. Try again.');
    } finally {
      pending.current = false;
      if (active.current) setBusy(false);
    }
  }

  async function save() {
    if (!backend || !ready || pending.current) return;
    // Never create another listing while an earlier publication is unresolved.
    if (unconfirmedId.current) {
      const previousId = unconfirmedId.current;
      pending.current = true;
      setBusy(true);
      try {
        const outcome = await checkListingPublication(backend, seller, previousId);
        if (!active.current) return;
        if (outcome === 'published') {
          router.replace({ pathname: '/listings/[id]', params: { id: previousId } });
        } else if (outcome === 'missing') {
          unconfirmedId.current = '';
          setUnconfirmed('');
          setStatus('Your earlier listing was not posted. You can try posting again.');
        } else {
          setStatus('Your previous draft is still being cleaned up. Check again later or go to My listings.');
        }
      } catch {
        if (active.current) setStatus('Still unable to confirm your listing. Check your connection and try again.');
      } finally {
        pending.current = false;
        if (active.current) setBusy(false);
      }
      return;
    }
    if (title.trim().length > 80 || description.trim().length > 400) {
      setStatus('Use up to 80 characters for the title and 400 for the description.');
      return;
    }
    if (title.trim().length < 3 || !/^\d{1,8}(\.\d{1,2})?$/.test(price.trim()) || Number(price) <= 0 || (!id && !photos.length)) {
      setStatus('Enter a title, a valid price and at least one photo for a new listing.');
      return;
    }

    if (!category) {
      setStatus('Choose a category that matches your item before posting.');
      return;
    }

    pending.current = true;
    setBusy(true);
    setStatus('');
    setProgress('Checking listing details…');
    setNeedsProfile(false);
    const input = { title: title.trim(), price: Number(price), description: description.trim(), city, category };
    let attemptId = '';
    try {
      if (!id) {
        const { data, error } = await backend.from('profiles').select('id').eq('id', seller).maybeSingle();
        if (!active.current) return;
        if (error) throw error;
        if (!data) {
          setNeedsProfile(true);
          setStatus('Save your public seller profile before posting your first listing.');
          return;
        }
      }
      const accepted = await backend.rpc('banana_marketplace_rules_accepted');
      if (accepted.error) throw accepted.error;
      if (!active.current) return;
      if (accepted.data !== true) {
        router.push('/rules');
        return;
      }
      if (id) {
        setProgress('Saving changes…');
        await updateOwnedListing(backend, id, seller, input);
        if (active.current) router.dismissTo({ pathname: '/listings/[id]', params: { id, refresh: String(Date.now()) } });
        return;
      }
      const imageBytes = [];
      for (const photo of photos) {
        if (!active.current) return;
        setProgress(`Preparing photo ${imageBytes.length + 1} of ${photos.length}…`);
        const prepared = await prepareListingPhoto(photo.width, photo.height, async (resize, quality) => {
          // Encode from the original image on each bounded attempt.
          const context = ImageManipulator.manipulate(photo.uri);
          try {
            if (resize) context.resize(resize);
            const image = await context.renderAsync();
            try {
              const jpeg = await image.saveAsync({ compress: quality, format: SaveFormat.JPEG, base64: true });
              if (!jpeg.base64) throw new Error('JPEG conversion failed');
              return decode(jpeg.base64);
            } finally {
              image.release();
            }
          } finally {
            context.release();
          }
        }, () => active.current);
        if (!prepared || !active.current) return;
        imageBytes.push(prepared);
      }
      if (!active.current) return;
      attemptId = randomUUID();
      setProgress('Connecting to upload photos…');
      const listingId = await postListing(backend, seller, attemptId, input, imageBytes, (stage, completed, total) => {
        if (active.current) setProgress(stage === 'publish' ? 'Submitting listing for review…' : `Uploading photos (${completed}/${total} complete)…`);
      });
      if (active.current) router.replace({ pathname: '/listings/[id]', params: { id: listingId } });
    } catch (error) {
      if (active.current && error instanceof ListingPublicationUnconfirmed && attemptId) {
        unconfirmedId.current = attemptId;
        setUnconfirmed(attemptId);
        setStatus('We could not confirm whether your listing was posted. Check its status before trying again.');
      } else if (active.current && error instanceof ListingPhotoPreparationError && !attemptId) {
        setStatus(error.message);
      } else if (active.current) setStatus('Could not confirm the save. Check your connection and listings before retrying.');
    } finally {
      pending.current = false;
      if (active.current) { setBusy(false); setProgress(''); }
    }
  }

  const formLocked = busy || Boolean(unconfirmed);
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {ready && <>
        <Text style={styles.heading}>{id ? t("Edit your listing") : t("Create a listing")}</Text>
        {!id && <View style={styles.photoSection}>
          <Text style={styles.label}>Photos ({photos.length}/4)</Text>
          <Text style={styles.hint}>Add at least one clear photo. Choose which photo buyers see first.</Text>
          <View style={styles.choices}>
            {photos.map((photo, index) => <View style={styles.photoChoice} key={photo.uri + index}>
              <View style={styles.photoSlot}>
              <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityLabel={`Photo ${index + 1}`} />
              <Pressable style={styles.removePhoto} accessibilityRole="button" accessibilityLabel={`Remove photo ${index + 1}`}
                disabled={formLocked} onPress={() => setPhotos(p => p.filter((_photo, i) => i !== index))}>
                <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={18} tintColor="#173b2b" />
              </Pressable>
              </View>
              {index === 0 ? <View style={styles.coverBadge}><Text style={styles.coverLabel}>{t("Cover photo")}</Text></View>
                : <Pressable accessibilityRole="button" accessibilityLabel={`Make photo ${index + 1} the cover`}
                    accessibilityState={{ disabled: formLocked }} disabled={formLocked}
                    onPress={() => setPhotos(previous => chooseCoverPhoto(previous, index))} style={styles.coverAction}>
                    <Text style={styles.coverLabel}>{t("Make cover")}</Text>
                  </Pressable>}
            </View>)}
            {photos.length < 4 && <Pressable style={styles.addPhoto} accessibilityRole="button" accessibilityLabel={t("Add photos")} disabled={formLocked} onPress={pickPhotos}>
              <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={28} tintColor="#184b35" />
              <Text style={styles.label}>{t("Add photos")}</Text>
            </Pressable>}
          </View>
        </View>}
        <Text style={styles.label}>{t("Item name")}</Text>
        <TextInput style={styles.input} accessibilityLabel={t("Title")} placeholder={t("Title")} value={title} onChangeText={setTitle} maxLength={80} editable={!formLocked} />
        <Text style={styles.label}>{t("Price (USD)")}</Text>
        <TextInput style={styles.input} accessibilityLabel={t("Price in US dollars")} placeholder={t("Price in US dollars")} keyboardType="decimal-pad" value={price} onChangeText={setPrice} editable={!formLocked} />
        <Text style={styles.label}>{t("Description")}</Text>
        <TextInput style={[styles.input, styles.description]} accessibilityLabel={t("Description")} placeholder={t("Description")} value={description} onChangeText={setDescription} maxLength={400} multiline editable={!formLocked} />
        <Text style={styles.label}>{t("City")}</Text>
        <View style={styles.choices}>
          {cities.map(name => <Button key={name} selected={name === city} title={name === city ? name + ' ✓' : name} onPress={() => setCity(name)} disabled={formLocked} />)}
        </View>
        <Text style={styles.label}>{t("Category")}</Text>
        {!category && <Text style={styles.hint}>Choose a category for your item.</Text>}
        <View style={styles.choices}>
          {categories.map(name => <Button key={name} selected={name === category} title={name === category ? name + ' ✓' : name} onPress={() => setCategory(name)} disabled={formLocked} />)}
        </View>
        <Button variant="primary" title={unconfirmed ? t("Check listing status") : id ? t("Save changes") : t("Post listing")} onPress={save} disabled={busy} />
        {progress ? <Text accessibilityLiveRegion="polite" style={styles.hint}>{progress}</Text> : null}
        {unconfirmed ? <Link href="/my-listings" style={styles.link}>Go to My listings</Link> : null}
      </>}
      {status ? <Text accessibilityRole="alert">{t(status)}</Text> : null}
      {needsProfile ? <Link href="/account" style={styles.link}>Open account settings</Link> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, backgroundColor: '#f7f8f5', flexGrow: 1, padding: 18 },
  link: { padding: 18, textDecorationLine: 'underline' },
  input: { borderWidth: 1, borderColor: '#bac9be', backgroundColor: '#fff', padding: 12, borderRadius: 8 },
  heading: { fontSize: 26, fontWeight: '800', color: '#173b2b', marginBottom: 4 },
  label: { fontSize: 15, fontWeight: '700', color: '#184b35' },
  description: { minHeight: 96, textAlignVertical: 'top' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  photoSection: { backgroundColor: 'white', borderRadius: 16, padding: 14, gap: 10, borderWidth: 1, borderColor: '#dce3dd' },
  hint: { color: '#5b665d', fontSize: 14 },
  photoChoice: { width: 104, gap: 4 },
  coverBadge: { minHeight: 44, backgroundColor: '#fff2ae', borderRadius: 10, alignItems: 'center', justifyContent: 'center', padding: 4 },
  coverAction: { minHeight: 44, borderColor: '#dce3dd', borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', padding: 4 },
  coverLabel: { color: '#173b2b', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  photoSlot: { width: 104, height: 112, position: 'relative' },
  photo: { width: 104, height: 112, borderRadius: 12 },
  addPhoto: { width: 104, minHeight: 112, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#bac9be', backgroundColor: '#fff9e4', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 6 },
  removePhoto: { position: 'absolute', top: 3, right: 3, width: 44, height: 44, borderRadius: 22, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' },
});
