import { metricsEnabled } from '../GrowthMetricsPanel';
import { t, useLanguage } from '../language';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Button, FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { backend, backendUrl } from '../backend';
import { signListingPhotos } from '../listingApi';
import { mergeModerationItems, moderationAction, moderationPage, moderationResult, moderationScreeningText, photoScreeningText, aiTestSummary, reviewPriority } from '../moderationApi';
import { useSession } from '../useSession';

/** @typedef {import('../moderationApi').Queue} Queue */
/** @typedef {import('../moderationApi').Cursor} Cursor */
/** @typedef {import('../moderationApi').ModerationItem & {photos: string[]}} Item */
/** @typedef {'resolve'|'dismiss'|'remove'|'approve'|'decline'|'close'|'complete'} Action */

export default function Moderation() {
  useLanguage();
  const userId = useSession()?.user.id;
  if (!userId || !backend) return <Link href="/account">Sign in to access moderation.</Link>;
  return <ModerationQueue key={userId} />;
}

function ModerationQueue() {
  useLanguage();
  const [queue, setQueue] = useState(/** @type {Queue} */ ('listings'));
  const [reviewed, setReviewed] = useState(false);
  const [request, setRequest] = useState(0);
  const [items, setItems] = useState(/** @type {Item[]} */ ([]));
  const [cursor, setCursor] = useState(/** @type {Cursor|null} */ (null));
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Loading moderation…');
  const [notice, setNotice] = useState('');
  const generation = useRef(0);
  const pending = useRef(false);
  const active = useRef(false);

  const clear = useCallback(() => {
    generation.current++;
    pending.current = false;
    setBusy(false);
    setItems([]);
    setCursor(null);
    setAllowed(false);
  }, []);

  /** @param {unknown} error */
  const failed = useCallback((/** @type {unknown} */ error) => {
    clear();
    const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
    setStatus(code === '42501' ? 'Moderator access required.' : 'Could not load moderation. Retry when connected.');
    setNotice('');
  }, [clear]);

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client) return;
    let focused = true;
    const load = async () => {
      clear();
      if (!focused || !active.current) return;
      const version = generation.current;
      pending.current = true;
      setBusy(true);
      setStatus(request ? 'Refreshing moderation…' : 'Loading moderation…');
      try {
        const page = await moderationPage(client, queue, reviewed);
        if (version !== generation.current) return;
        const withPhotos = await attachPhotos(client, queue, page.items);
        if (version !== generation.current) return;
        setItems(withPhotos);
        setCursor(page.cursor);
        setAllowed(true);
        setStatus(withPhotos.length ? '' : 'No items in this queue.');
      } catch (error) {
        if (version === generation.current) failed(error);
      } finally {
        if (version === generation.current) { pending.current = false; setBusy(false); }
      }
    };
    const update = (/** @type {string|null} */ state) => {
      active.current = state === 'active';
      if (active.current) void load();
      else { clear(); setNotice(''); setStatus('Moderation hidden while the app is in the background.'); }
    };
    update(AppState.currentState ?? null);
    const listener = AppState.addEventListener('change', update);
    return () => {
      focused = false;
      active.current = false;
      generation.current++;
      pending.current = false;
      listener.remove();
      setItems([]);
      setCursor(null);
      setAllowed(false);
    };
  }, [queue, reviewed, request, clear, failed]));

  async function more() {
    const client = backend;
    if (!client || !cursor || pending.current || !allowed || !active.current) return;
    const version = generation.current;
    pending.current = true;
    setBusy(true);
    try {
      const page = await moderationPage(client, queue, reviewed, cursor);
      if (version !== generation.current) return;
      const next = await attachPhotos(client, queue, page.items);
      if (version !== generation.current) return;
      setItems(previous => /** @type {Item[]} */ (mergeModerationItems(queue, previous, next)));
      setCursor(page.cursor);
    } catch (error) {
      if (version === generation.current) failed(error);
    } finally {
      if (version === generation.current) { pending.current = false; setBusy(false); }
    }
  }

  /** @param {Action} action @param {Item} item @param {() => boolean} isAllowed */
  function confirmAction(action, item, isAllowed) {
    if (!allowed || pending.current || !active.current) return;
    const version = generation.current;
    const prompts = {
      remove: 'Remove this listing and queue its photos for cleanup?',
      complete: 'Confirm account deletion and all required data cleanup are complete.',
      approve: 'Approve only after you have personally reviewed the details and all photos. Continue?',
      decline: 'Decline this listing?',
    };
    const run = async () => {
      const client = backend;
      if (!client || version !== generation.current || pending.current || !active.current) return;
      if (!isAllowed()) {
        setNotice('A listing photo is unavailable. Refresh before approving.');
        return;
      }
      pending.current = true;
      setBusy(true);
      try {
        const result = await moderationAction(client, action, item);
        if (version !== generation.current) return;
        setNotice(moderationResult(action, result));
        setRequest(value => value + 1);
      } catch (error) {
        if (version !== generation.current) return;
        const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
        if (code === '42501') failed(error);
        else {
          // A failed write may also mean an expired session or lost authorization.
          // Hide private queue contents until a new server-authorized read succeeds.
          clear();
          setStatus('Moderation hidden. Refresh to verify access.');
          setNotice(code === '55000' ? 'Account data or photo cleanup still exists.'
            : code === '22023' ? 'The item changed or its photos are unavailable. Refresh before reviewing.'
            : 'Could not save the action. Refresh before retrying.');
        }
      } finally {
        if (version === generation.current) { pending.current = false; setBusy(false); }
      }
    };
    if (action in prompts) {
      const message = prompts[/** @type {keyof typeof prompts} */ (action)];
      Alert.alert('Confirm moderation action', message, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', style: action === 'remove' || action === 'decline' ? 'destructive' : 'default', onPress: () => { void run(); } },
      ]);
    } else {
      void run();
    }
  }

  /** @param {Queue} next */
  function select(next) {
    if (next === queue) return;
    clear();
    setNotice('');
    setReviewed(false);
    setQueue(next);
  }

  const testSummary = allowed ? aiTestSummary(backendUrl) : null;
  return <View style={styles.screen}>
    <Text style={styles.heading}>{t("Moderator dashboard")}</Text>
    <View style={styles.controls}>
      {/** @type {[Queue, string][]} */ ([['listings', 'Listing reports'], ['new', 'New listings'], ['messages', 'Message reports'], ['accounts', 'Account deletion']])
        .map(([value, title]) => <Button key={value} title={title} disabled={queue === value} onPress={() => select(value)} />)}
      {allowed && metricsEnabled && <Link href="/rating-review">{t("Seller ratings moderation")}</Link>}
      {allowed && <Link href="/profile-picture-review">{t("Profile pictures")}</Link>}
      {allowed && queue === 'listings' && <Button title={reviewed ? 'Show open reports' : 'Show reviewed reports'}
        onPress={() => { clear(); setNotice(''); setReviewed(value => !value); }} />}
      <Button title={t("Refresh")} onPress={() => { clear(); setNotice(''); setRequest(value => value + 1); }} disabled={busy} />
    </View>
    {testSummary ? <Text style={styles.screening}>{testSummary}</Text> : null}
    {allowed && queue === 'new' ? <Text>Priority flags are ordered within each loaded page. Every listing needs manual review.</Text> : null}
    {status ? <Text accessibilityRole="alert">{t(status)}</Text> : null}
    {notice ? <Text accessibilityRole="alert">{t(notice)}</Text> : null}
    {busy && <ActivityIndicator accessibilityLabel="Loading moderation" />}
    {allowed && <FlatList data={items} keyExtractor={(item, index) => (item.id || item.user_id || String(index)) + ':' + (item.revision ?? '')}
      renderItem={({ item }) => <ModerationCard key={item.id || item.user_id} item={item} queue={queue} busy={busy} onAction={confirmAction} />}
      ListFooterComponent={cursor ? <Button title={t("Load more")} disabled={busy} onPress={() => { void more(); }} /> : undefined} />}
  </View>;
}

/** @param {import('@supabase/supabase-js').SupabaseClient} client @param {Queue} queue @param {import('../moderationApi').ModerationItem[]} items */
async function attachPhotos(client, queue, items) {
  if (queue !== 'new') return items.map(item => ({ ...item, photos: [] }));
  const paths = items.flatMap(item => Array.isArray(item.paths) && item.paths.length <= 4 ? item.paths : []);
  let signed = new Map();
  try { signed = await signListingPhotos(client, paths, backendUrl); } catch { /* Approval remains disabled. */ }
  return items.map(item => ({
    ...item,
    photos: Array.isArray(item.paths) && item.paths.length >= 1 && item.paths.length <= 4
      ? item.paths.map(path => signed.get(path) || '') : [],
  }));
}

/** @param {{item: Item, queue: Queue, busy: boolean, onAction: (action: Action, item: Item, isAllowed: () => boolean) => void}} props */
function ModerationCard({ item, queue, busy, onAction }) {
  useLanguage();
  const [loaded, setLoaded] = useState(/** @type {number[]} */ ([]));
  const [failed, setFailed] = useState(false);
  const approvalAllowed = useRef(false);
  const priority = reviewPriority(item);
  const canApprove = item.photos.length >= 1 && item.photos.length <= 4 &&
    item.photos.every(Boolean) && loaded.length === item.photos.length && !failed;
  useEffect(() => {
    approvalAllowed.current = canApprove;
    return () => { approvalAllowed.current = false; };
  }, [canApprove]);
  /** @param {Action} action @param {string} title @param {boolean} [disabled] */
  const button = (action, title, disabled = false) =>
    <Button title={title} disabled={busy || disabled} onPress={() => onAction(action, item, () => action !== 'approve' || approvalAllowed.current)} />;
  return <View style={styles.card}>
    {queue === 'listings' ? <>
      <Text style={styles.heading}>{item.listing_title || 'Listing report'}</Text>
      <Text>{item.reason || 'No reason supplied'}</Text>
      {item.details ? <Text>{item.details}</Text> : null}
      {item.review_decision ? <Text>Decision · {item.review_decision}</Text> : <>
        {button('resolve', 'Mark resolved')}{button('dismiss', 'Dismiss')}{button('remove', 'Remove listing')}
      </>}
    </> : queue === 'new' ? <>
      <Text style={styles.heading}>{item.title || 'Listing'}</Text>
      <Text>{item.city} · {item.category} · ${item.price}</Text>
      <Text style={styles.screening}>{moderationScreeningText(item.moderation_flags)}</Text>
      <Text style={styles.screening}>{photoScreeningText(item.photo_integrity_flags)}</Text>
      <Text style={[styles.priority, priority.rank === 3 ? styles.prioritySerious : priority.rank > 0 ? styles.priorityCaution : null]}>{priority.label}</Text>
      {item.description ? <Text>{item.description}</Text> : null}
      {item.photos.map((uri, index) => uri ? <Image key={index} source={{ uri }} style={styles.photo}
        accessibilityLabel={'Listing photo ' + (index + 1)}
        onLoad={() => setLoaded(previous => previous.includes(index) ? previous : [...previous, index])}
        onError={() => { approvalAllowed.current = false; setFailed(true); }} /> : <Text key={index}>{t("Photo unavailable.")}</Text>)}
      {!canApprove && <Text>All photos must load before approval.</Text>}
      {button('approve', 'Approve', !canApprove)}{button('decline', 'Decline')}
    </> : queue === 'messages' ? <>
      <Text style={styles.heading}>Reported message</Text><Text>{item.body}</Text>
      {item.submitted_at ? <Text>{new Date(item.submitted_at).toLocaleString()}</Text> : null}
      {button('close', 'Close report')}
    </> : <>
      <Text style={styles.heading}>Account {item.user_id}</Text>
      {item.requested_at ? <Text>Requested {new Date(item.requested_at).toLocaleString()}</Text> : null}
      {button('complete', 'Mark deletion complete')}
    </>}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 14, gap: 10, backgroundColor: '#f7f8f5' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  heading: { fontWeight: '700', fontSize: 18 },
  card: { padding: 12, gap: 8, marginBottom: 12, borderRadius: 10, backgroundColor: 'white' },
  screening: { fontSize: 14, fontWeight: '600', color: '#694C0C', backgroundColor: '#FFF5D4', padding: 8, borderRadius: 8 },
  priority: { padding: 8, borderRadius: 8, backgroundColor: '#edf2ec', color: '#24442a', fontWeight: '700' },
  prioritySerious: { backgroundColor: '#ffe5e1', color: '#85251d' },
  priorityCaution: { backgroundColor: '#fff0cd', color: '#694c0c' },
  photo: { width: '100%', height: 180, resizeMode: 'contain' },
});
