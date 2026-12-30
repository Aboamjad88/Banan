import { t, useLanguage } from '../language';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { backend, backendUrl } from '../backend';
import { ProfileAvatar } from '../ProfileAvatar';
import { profilePictures } from '../profilePicture';
import { signListingPhotos } from '../listingApi';
import { conversationPeer, filterInboxThreads, messageTime, publicPeerName, retainAuthorizedPeerNames } from '../chatPresentation';
import { useSession } from '../useSession';
import { useUnreadMessages } from '../useUnreadMessages';
import { UnreadBadge } from '../UnreadBadge';
import { usePrivateView } from '../usePrivateView';
import { isPrivateViewCurrent } from '../privateViewGate';

export default function Inbox() {
  useLanguage();
  const userId = useSession()?.user.id;
  if (!userId || !backend) return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
    <InboxHeader />
    <View style={styles.content}><View style={styles.empty}>
      <Text style={styles.heading}>{t("Sign in to view messages")}</Text>
      <Link href="/account" asChild><Pressable accessibilityRole="link" style={styles.browse}><Text style={styles.browseText}>{t("Sign in")}</Text></Pressable></Link>
    </View></View>
    <InboxNav />
  </SafeAreaView>;
  return <Threads key={userId} userId={userId} />;
}

/** @param {{query?: string, onChange?: (value: string) => void}} props */
function InboxHeader({ query = '', onChange }) {
  useLanguage();
  return <View style={styles.header}>
    <Text accessibilityRole="header" style={styles.headerTitle}>{t("Messages")}</Text>
    {onChange ? <View style={styles.search}>
      <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={21} tintColor="#184b35" />
      <TextInput accessibilityLabel={t("Search conversations")} placeholder={t("Search conversations")} placeholderTextColor="#66736a"
        value={query} onChangeText={onChange} style={styles.searchInput} returnKeyType="search" autoCorrect={false} />
      {query ? <Pressable accessibilityRole="button" accessibilityLabel={t("Clear search")} onPress={() => onChange('')} hitSlop={10}>
        <SymbolView name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} tintColor="#66736a" size={22} />
      </Pressable> : null}
    </View> : null}
  </View>;
}

/** @param {{count?: number}} props */
function InboxNav({ count = 0 }) {
  useLanguage();
  return <View style={styles.nav}>
    <Pressable style={styles.navItem} accessibilityRole="link" onPress={() => { Keyboard.dismiss(); router.dismissTo('/'); }}>
      <View style={styles.navIcon}><SymbolView name={{ ios: 'house.fill', android: 'home', web: 'home' }} tintColor="#173b2b" size={23} /></View><Text style={styles.navLabel}>{t("Browse")}</Text>
    </Pressable>
    <Pressable style={styles.navItem} accessibilityRole="link" onPress={() => { Keyboard.dismiss(); router.replace('/sell'); }}>
      <View style={[styles.navIcon, styles.sellIcon]}><SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor="#173b2b" size={25} /></View><Text style={styles.navLabel}>{t("Sell")}</Text>
    </Pressable>
    <View style={styles.navItem} accessibilityRole="tab" accessibilityState={{ selected: true }}>
      <View style={[styles.navIcon, styles.navSelected]}><SymbolView name={{ ios: 'bubble.left.and.bubble.right', android: 'forum', web: 'forum' }} tintColor="#ffffff" size={23} /><UnreadBadge count={count} overlay /></View><Text style={styles.navLabel}>{t("Messages")}</Text>
    </View>
    <Pressable style={styles.navItem} accessibilityRole="link" onPress={() => { Keyboard.dismiss(); router.replace('/account'); }}>
      <View style={styles.navIcon}><SymbolView name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }} tintColor="#173b2b" size={23} /></View><Text style={styles.navLabel}>{t("Me")}</Text>
    </Pressable>
  </View>;
}

/** @param {{userId: string}} props */
function Threads({ userId }) {
  useLanguage();
  const unread = useUnreadMessages(userId, 'inbox');
  const [items, setItems] = useState(/** @type {{id: string, title: string, last_text: string | null, last_sender: string | null, last_at: string | null, thumbnail?: string, peerName?: string, peerPhoto?: string, peerId: string, peerRole: 'Buyer'|'Seller'}[]} */ ([]));
  const [status, setStatus] = useState('Loading conversations…');
  const [request, setRequest] = useState(0);
  const [query, setQuery] = useState('');
  const hide = useCallback(() => {
    setItems([]);
    setQuery('');
    setStatus('Conversations hidden.');
  }, []);
  const resume = useCallback(() => setRequest(value => value + 1), []);
  const gate = usePrivateView(hide, resume);

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client || !gate.current.active) return;
    const epoch = gate.current.version;
    let current = true;
    let version = 0;
    setStatus(request ? 'Refreshing conversations…' : 'Loading conversations…');
    const load = async () => {
      if (!current || !isPrivateViewCurrent(gate.current, epoch)) return;
      const started = ++version;
      try {
        const chats = await client.rpc('banana_inbox', { p_limit: 100 });
        if (!current || !isPrivateViewCurrent(gate.current, epoch)) return;
        if (chats.error) throw chats.error;
        const rows = /** @type {{id: string, listing_id: string | null, buyer_id: string, seller_id: string, last_text: string | null, last_sender: string | null, last_at: string | null}[]} */ (chats.data ?? []);
        const threads = rows.flatMap(chat => {
          const peer = conversationPeer(chat, userId);
          return peer ? [{ ...chat, peerId: peer.id, peerRole: peer.role, title: chat.listing_id ? 'Listing conversation' : t("Removed listing") }] : [];
        });
        const ids = [...new Set(threads.flatMap(chat => chat.listing_id ? [chat.listing_id] : []))];
        const valid = () => current && started === version && isPrivateViewCurrent(gate.current, epoch);
        if (!valid()) return;
        setItems(previous => retainAuthorizedPeerNames(previous, threads));
        setStatus(threads.length ? '' : 'No conversations yet.');
        // Names load independently of optional listing/cover requests.
        void (async () => {
          try {
            const peerIds = [...new Set(threads.map(chat => chat.peerId))];
            const profiles = peerIds.length ? await client.from('profiles').select('id,name').in('id', peerIds) : null;
            if (!valid()) return;
            if (profiles?.error && profiles.error.code !== '42501') return;
            const peerNames = new Map((profiles?.data || []).map(profile => [profile.id, publicPeerName(profile.name)]));
            setItems(previous => previous.map(thread => ({ ...thread, peerName: profiles?.error ? undefined : peerNames.get(thread.peerId) })));
          } catch { /* Retain already-authorized names on a transient failure. */ }
        })();
        // Show authorized conversations before requesting optional listing details.
        /** @type {Map<string, string>} */
        let names = new Map();
        try {
          const listings = ids.length ? await client.from('listings').select('id,title').in('id', ids) : null;
          if (!valid()) return;
          if (!listings?.error) {
            names = new Map((listings?.data || []).map(listing => [listing.id, listing.title]));
            setItems(previous => previous.map(thread => ({
              ...thread, title: names.get(rows.find(row => row.id === thread.id)?.listing_id ?? '') || thread.title,
            })));
          }
        } catch { /* Listing lookup failure must not hide authorized conversations. */ }
        if (!valid()) return;
        // Approved profile thumbnails never block the authorized inbox.
        void (async () => {
          try {
            const byChat = new Map(threads.map(row => [row.id, row.peerId]));
            const pictures = await profilePictures(client, [...byChat.values()]);
            if (valid()) setItems(previous => previous.map(thread => ({ ...thread, peerPhoto: pictures.get(byChat.get(thread.id))?.uri })));
          } catch { /* Retain initials. */ }
        })();
        // Covers are optional and must never delay or prevent opening a conversation.
        try {
          const visibleIds = [...names.keys()];
          if (!visibleIds.length) return;
          const photos = await client.from('listing_photos').select('listing_id,path')
            .in('listing_id', visibleIds).eq('position', 0);
          if (!valid() || photos.error) return;
          const urls = await signListingPhotos(client, photos.data.map(photo => photo.path), backendUrl);
          if (!valid()) return;
          const covers = new Map(photos.data.map(photo => [photo.listing_id, urls.get(photo.path)]));
          setItems(previous => previous.map(thread => ({ ...thread, thumbnail: covers.get(rows.find(row => row.id === thread.id)?.listing_id ?? '') })));
        } catch { /* Keep the conversation list usable without covers. */ }
      } catch {
        if (current && started === version && isPrivateViewCurrent(gate.current, epoch)) {
          setItems([]);
          setStatus('Could not load messages. Tap to retry.');
        }
      }
    };
    void load();
    const channel = client.channel('native-inbox:' + userId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chats' }, () => { void load(); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chats' }, () => { void load(); })
      // Realtime is only a refresh signal; message previews always come from banana_inbox.
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => { void load(); })
      .subscribe(status => { if (status === 'SUBSCRIBED') void load(); });
    return () => { current = false; void client.removeChannel(channel); };
  }, [request, userId, gate]));

  const loading = status === 'Loading conversations…' || status === 'Refreshing conversations…';
  const visible = filterInboxThreads(items, query);
  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
    <InboxHeader query={query} onChange={setQuery} />
    <FlatList style={styles.list} data={visible} keyExtractor={item => item.id} contentContainerStyle={styles.content}
    keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" refreshing={loading} onRefresh={() => setRequest(value => value + 1)}
    ListEmptyComponent={<View style={styles.empty}>
      {query.trim() && items.length ? <><Text style={styles.heading}>{t("No matching conversations")}</Text><Text style={styles.emptyText}>{t("Try another search.")}</Text><Pressable accessibilityRole="button" style={styles.browse} onPress={() => setQuery('')}><Text style={styles.browseText}>{t("Clear search")}</Text></Pressable></> : loading ? <ActivityIndicator accessibilityLabel={t("Loading messages")} /> : status === 'No conversations yet.' ? <>
        <View style={styles.emptyIcon}><SymbolView name={{ ios: 'bubble.left.and.bubble.right', android: 'forum', web: 'forum' }} size={38} tintColor="#184b35" /></View>
        <Text style={styles.heading}>{t("No messages yet")}</Text>
        <Text style={styles.emptyText}>{t("Open a listing and message the seller to start a conversation.")}</Text>
        <Link href="/" asChild><Pressable accessibilityRole="link" style={styles.browse}><Text style={styles.browseText}>{t("Browse listings")}</Text></Pressable></Link>
      </> : status === 'Conversations hidden.' ? <Text style={styles.emptyText}>{t(status)}</Text> :
        <Pressable accessibilityRole="button" style={styles.browse} onPress={() => setRequest(value => value + 1)}><Text style={styles.browseText}>{t(status)}</Text></Pressable>}
    </View>}
    renderItem={({ item }) =>
      <Pressable accessibilityRole="link" onPress={() => { Keyboard.dismiss(); router.push({ pathname: '/chat/[id]', params: { id: item.id } }); }}
        style={({ pressed }) => [styles.card, styles.thread, unread.byChat[item.id] > 0 && styles.unreadCard, pressed && styles.pressed]}>
        <View style={styles.avatar}>
          <ProfileAvatar uri={item.peerPhoto} name={item.peerName} />
        </View>
        <View style={styles.threadText}>
          <Text style={styles.title} numberOfLines={1}>{item.peerName || t(item.peerRole)}</Text>
          <View style={styles.listingRow}>
          {item.thumbnail ? <Image source={{ uri: item.thumbnail }} style={styles.cover} accessible={false}
            onError={() => setItems(previous => previous.map(thread => thread.id === item.id && thread.thumbnail === item.thumbnail ? { ...thread, thumbnail: undefined } : thread))} /> : null}
          <Text style={styles.listingTitle} numberOfLines={1}>{item.title}</Text>
          </View>
          <Text style={[styles.preview, unread.byChat[item.id] > 0 && styles.unreadPreview]} numberOfLines={2}>{item.last_text ? (item.last_sender === userId ? t("You: ") : '') + item.last_text : t("Open conversation")}</Text>
        </View>
        <View style={styles.trailing}>
          {!!messageTime(item.last_at) && <Text style={styles.time}>{messageTime(item.last_at)}</Text>}
        {unread.byChat[item.id] ? <UnreadBadge count={unread.byChat[item.id]} /> : <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor="#5b665d" />}
        </View>
      </Pressable>} />
    <InboxNav count={unread.total} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#ffffff' },
  header: { backgroundColor: '#ffd21f', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 18, gap: 12, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  headerTitle: { fontSize: 30, fontWeight: '800', color: '#173b2b' },
  search: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 14, borderRadius: 14, minHeight: 48 },
  searchInput: { flex: 1, minWidth: 0, color: '#173b2b', fontSize: 16, paddingVertical: 12 },
  list: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1, backgroundColor: '#fff', padding: 16, gap: 10 },
  nav: { flexDirection: 'row', paddingVertical: 8, borderTopWidth: 1, borderColor: '#dce3dd', backgroundColor: '#fff' },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 48 },
  navIcon: { width: 46, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  navSelected: { backgroundColor: '#184b35' },
  sellIcon: { backgroundColor: '#ffd21f' },
  navLabel: { color: '#173b2b', fontWeight: '600', fontSize: 13 },
  initial: { fontSize: 22, fontWeight: '800', color: '#184b35' },
  listingRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 3 },
  listingTitle: { flex: 1, color: '#66736a', fontSize: 13, fontWeight: '500' },
  heading: { fontSize: 22, fontWeight: '800', color: '#173b2b', textAlign: 'center' },
  empty: { alignItems: 'center', gap: 14, paddingVertical: 42, paddingHorizontal: 14 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff2ae', alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#5b665d', textAlign: 'center', lineHeight: 22, fontSize: 15 },
  browse: { backgroundColor: '#ffd21f', borderRadius: 14, padding: 14, minHeight: 44 },
  browseText: { color: '#173b2b', fontWeight: '700', textAlign: 'center' },
  pressed: { opacity: 0.75 },
  time: { color: '#5b665d', fontSize: 11, textAlign: 'right' },
  trailing: { alignItems: 'flex-end', gap: 6, maxWidth: '28%' },
  card: { padding: 14, backgroundColor: 'white', borderRadius: 14, borderWidth: 1, borderColor: '#dce3dd', marginBottom: 8 },
  thread: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  threadText: { flex: 1, minWidth: 0 },
  cover: { width: 22, height: 22, borderRadius: 5 },
  avatar: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', backgroundColor: '#fff2ae', alignItems: 'center', justifyContent: 'center' },
  unreadCard: { backgroundColor: '#fff9df', borderColor: '#e4cc53' },
  unreadPreview: { color: '#173b2b', fontWeight: '700' },
  preview: { color: '#5b665d' },
  title: { fontWeight: '700', marginBottom: 4, fontSize: 16, color: '#173b2b' },
});
