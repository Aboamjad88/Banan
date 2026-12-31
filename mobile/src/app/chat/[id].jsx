import { offerDraft } from '../../growthFeatures';
import { t, useLanguage } from '../../language';
import { MeetupSafety } from '../../MeetupSafety';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { backend, backendUrl, createChatSafetyClient } from '../../backend';
import { ProfileAvatar } from '../../ProfileAvatar';
import { profilePictures } from '../../profilePicture';
import { signListingPhotos } from '../../listingApi';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { conversationPeer, messageTime, newestFirst, publicPeerName } from '../../chatPresentation';
import { BananaButton as Button } from '../../BananaButton';
import { sendChatMessage, isValidMessageBody, MAX_MESSAGE_LENGTH } from '../../chatApi';
import { fetchMessagePage, refreshMessageHistory } from '../../messagePages';
import { useSession } from '../../useSession';
import { markLoadedRead } from '../../unreadMessages';
import { usePrivateView } from '../../usePrivateView';
import { isPrivateViewCurrent } from '../../privateViewGate';
import { submitConfirmedChatSafetyAction } from '../../chatSafetyApi';

export default function Chat() {
  useLanguage();
  const { id, offer } = useLocalSearchParams();
  const userId = useSession()?.user.id;
  if (!userId || !backend) return <Link href="/account" style={styles.content}>{t("Sign in to view messages")}</Link>;
  if (typeof id !== 'string') return <Text>{t("Conversation unavailable.")}</Text>;
  return <Thread key={userId + '/' + id} id={id} userId={userId} initialOffer={typeof offer === 'string' ? offer : ''} />;
}

/** @param {{id: string, userId: string, initialOffer: string}} props */
function Thread({ id, userId, initialOffer }) {
  useLanguage();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const [items, setItems] = useState(/** @type {import('../../messagePages').MessageRow[]} */ ([]));
  const [older, setOlder] = useState(/** @type {import('../../messagePages').MessageRow[]} */ ([]));
  const [cursor, setCursor] = useState(/** @type {import('../../messagePages').MessageCursor|null} */ (null));
  const [loadingOlder, setLoadingOlder] = useState(false);
  const historyRequest = useRef(0);
  const historyDepth = useRef(1);
  const refreshingHistory = useRef(false);
  const [text, setText] = useState(() => offerDraft(initialOffer));
  const [notice, setNotice] = useState('Loading conversation…');
  const [peer, setPeer] = useState('');
  const [context, setContext] = useState(/** @type {{peerId?: string, role?: 'Buyer'|'Seller', title?: string, name?: string, thumbnail?: string, profilePhoto?: string}} */ ({}));
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [request, setRequest] = useState(0);
  const generation = useRef(0);
  const pending = useRef(false);
  const attempt = useRef(/** @type {import('../../chatApi').OutgoingMessage | null} */ (null));
  const hide = useCallback(() => {
    generation.current++;
    historyRequest.current++;
    historyDepth.current = 1;
    refreshingHistory.current = false;
    setOlder([]);
    setCursor(null);
    setLoadingOlder(false);
    setItems([]);
    setPeer('');
    setContext({});
    setArchived(false);
    setText('');
    setNotice('Conversation hidden.');
    attempt.current = null;
  }, []);
  const resume = useCallback(() => setRequest(value => value + 1), []);
  const gate = usePrivateView(hide, resume);

  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client || !gate.current.active) return;
    const epoch = gate.current.version;
    const current = ++generation.current;
    let version = 0;
    if (request) setNotice('Refreshing messages…');
    const load = async () => {
      if (current !== generation.current || !isPrivateViewCurrent(gate.current, epoch)) return;
      const started = ++version;
      historyRequest.current++;
      refreshingHistory.current = true;
      setLoadingOlder(false);
      const isCurrent = () => current === generation.current && started === version &&
        isPrivateViewCurrent(gate.current, epoch);
      try {
        const chat = await client.from('chats').select('buyer_id,seller_id,listing_id').eq('id', id).maybeSingle();
        if (current !== generation.current || !isPrivateViewCurrent(gate.current, epoch)) return;
        if (chat.error || !chat.data) throw chat.error || new Error('Conversation unavailable');
        const participant = conversationPeer(chat.data, userId);
        if (!participant) throw new Error('Conversation unavailable');
        const messages = await refreshMessageHistory(client, id, historyDepth.current, isCurrent);
        if (messages && isCurrent()) {
          const peerId = participant.id;
          setPeer(peerId);
          setArchived(chat.data.listing_id === null);
          historyDepth.current = messages.depth;
          setOlder(messages.older);
          setCursor(messages.next);
          setItems(messages.items);
          void markLoadedRead(client, userId, [...messages.older, ...messages.items], isCurrent).catch(() => {});
          setNotice('');
          // Keep the last authorized name for this exact peer during realtime refresh.
          // Revalidate independently of listing information; never use a product title as a name.
          setContext(previous => ({
            peerId, role: participant.role,
            name: previous.peerId === peerId ? previous.name : undefined,
          }));
          const listingId = chat.data.listing_id;
          void (async () => {
            try {
              const profile = await client.from('profiles').select('name').eq('id', peerId).maybeSingle();
              if (!isCurrent()) return;
              if (!profile.error || profile.error.code === '42501') {
                setContext(previous => ({ ...previous, name: profile.error ? undefined : publicPeerName(profile.data?.name) }));
              }
            } catch { /* Keep the last authorized name through a transient lookup failure. */ }
          })();
          void profilePictures(client,[peerId]).then(pictures=>{ if(isCurrent())setContext(previous=>({...previous,profilePhoto:pictures.get(peerId)?.uri})); }).catch(()=>{});
          void (async () => {
            try {
              const listing = listingId ? await client.from('listings').select('title').eq('id', listingId).maybeSingle() : null;
              if (!isCurrent() || !listing?.data || listing.error || !listingId) return;
              const title = listing.data.title;
              setContext(previous => ({ ...previous, title }));
              const photos = await client.from('listing_photos').select('path').eq('listing_id', listingId).eq('position', 0);
              if (!isCurrent() || photos.error) return;
              const urls = await signListingPhotos(client, photos.data.map(photo => photo.path), backendUrl);
              if (isCurrent()) setContext(previous => ({ ...previous, thumbnail: urls.get(photos.data[0]?.path) }));
            } catch { /* Message history works even without listing context. */ }
          })();
        }
      } catch {
        if (current === generation.current && started === version && isPrivateViewCurrent(gate.current, epoch)) {
          historyRequest.current++;
          historyDepth.current = 1;
          setOlder([]);
          setCursor(null);
          setLoadingOlder(false);
          setPeer('');
          setContext({});
          setArchived(false);
          setItems([]);
          setNotice('This conversation is unavailable. Pull down to retry.');
        }
      } finally {
        if (isCurrent()) refreshingHistory.current = false;
      }
    };
    void load();
    const channel = client.channel('native-thread:' + userId + ':' + id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'chat_id=eq.' + id }, () => { void load(); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chats', filter: 'id=eq.' + id },
        ({ new: chat }) => { if (chat.listing_id === null) void load(); })
      .subscribe(status => { if (status === 'SUBSCRIBED') void load(); });
    return () => {
      generation.current++;
      historyRequest.current++;
      refreshingHistory.current = false;
      void client.removeChannel(channel);
    };
  }, [id, request, userId, gate]));

  async function loadOlder() {
    if (!backend || !cursor || loadingOlder || refreshingHistory.current || !gate.current.active) return;
    const request = ++historyRequest.current;
    const current = generation.current;
    const epoch = gate.current.version;
    setLoadingOlder(true);
    try {
      const page = await fetchMessagePage(backend, id, cursor);
      if (request !== historyRequest.current || current !== generation.current ||
          !isPrivateViewCurrent(gate.current, epoch)) return;
      // A cursor implies an older row existed. An empty page may mean access was revoked.
      if (page.items.length === 0) throw new Error('Conversation history unavailable');
      setOlder(previous => [...page.items, ...previous]);
      void markLoadedRead(backend, userId, page.items, () => request === historyRequest.current && current === generation.current && isPrivateViewCurrent(gate.current, epoch)).catch(() => {});
      historyDepth.current++;
      setCursor(page.next);
      setNotice('');
    } catch {
      if (request === historyRequest.current && current === generation.current &&
          isPrivateViewCurrent(gate.current, epoch)) {
        // Access could not be revalidated; discard cached private content and pending reads.
        hide();
        setNotice('This conversation is unavailable. Pull down to retry.');
      }
    } finally {
      if (request === historyRequest.current) setLoadingOlder(false);
    }
  }

  const canSend = isValidMessageBody(text.trim());

  async function send() {
    if (!backend || pending.current || !peer || archived || !canSend) return;
    const current = generation.current;
    pending.current = true;
    setBusy(true);
    try {
      const accepted = await backend.rpc('banana_marketplace_rules_accepted');
      if (accepted.error) throw accepted.error;
      if (current !== generation.current) return;
      if (accepted.data !== true) {
        router.push('/rules');
        return;
      }
      const body = text.trim();
      if (attempt.current?.body !== body) attempt.current = { id: randomUUID(), chat_id: id, sender_id: userId, body };
      const outgoing = attempt.current;
      await sendChatMessage(backend, outgoing);
      if (attempt.current === outgoing) attempt.current = null;
      if (current === generation.current) {
        setText(value => value.trim() === body ? '' : value);
        setRequest(value => value + 1);
      }
    } catch {
      if (current === generation.current) setNotice('Message delivery could not be confirmed. Tap Send again to retry.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  /** @param {import('../../chatSafetyApi').ChatSafetyAction} action */
  function confirmSafetyAction(action) {
    const client = backend;
    if (!client || pending.current || !gate.current.active) return;
    const current = generation.current;
    const epoch = gate.current.version;
    const isCurrent = () => current === generation.current && isPrivateViewCurrent(gate.current, epoch);
    const reporting = action.kind === 'report';
    // Lock while the dialog is visible, not merely after confirmation.
    pending.current = true;
    setBusy(true);
    let submitted = false;
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      pending.current = false;
      setBusy(false);
    }
    function cancel() {
      if (!submitted) close();
    }
    Alert.alert(
      reporting ? 'Report this message?' : 'Block this user?',
      reporting ? 'This sends a copy of the message to Banana Marketplace moderators.' : 'You will no longer be able to message each other.',
      [
        { text: 'Cancel', style: 'cancel', onPress: cancel },
        { text: reporting ? 'Report' : 'Block', style: reporting ? 'default' : 'destructive', onPress: async () => {
          if (submitted || closed) return;
          submitted = true;
          if (!isCurrent()) { close(); return; }
          try {
            await submitConfirmedChatSafetyAction(client, createChatSafetyClient, userId, action, isCurrent);
            if (isCurrent()) {
              if (reporting) setNotice('Message reported.');
              else router.dismissTo('/inbox');
            }
          } catch {
            if (isCurrent()) setNotice(reporting ? 'Could not confirm the report. Try again.' : 'Could not confirm the block. Try again.');
          } finally {
            close();
          }
        } },
      ], { cancelable: true, onDismiss: cancel },
    );
  }

  /** @param {string} messageId */
  function report(messageId) {
    confirmSafetyAction({ kind: 'report', messageId });
  }

  function block() {
    if (peer) confirmSafetyAction({ kind: 'block', peerId: peer });
  }

  return <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}>
    <View style={[styles.content, { paddingBottom: keyboardVisible ? 0 : Math.max(8, insets.bottom) }]}>
    {peer ? <View style={styles.toolbar}>
      <View style={styles.toolbarInfo}>
        <View style={styles.toolbarAvatar}>
          <ProfileAvatar uri={context.profilePhoto} name={context.name} size={40} />
          {!context.profilePhoto && context.thumbnail ? <Image source={{ uri: context.thumbnail }} style={styles.cover} accessible={false}
            onError={() => setContext(previous => previous.thumbnail === context.thumbnail ? { ...previous, thumbnail: undefined } : previous)} /> : null}
        </View>
        <View style={styles.toolbarLabels}>
          <Text style={styles.toolbarText} numberOfLines={1}>{context.name || t(context.role || "Marketplace chat")}</Text>
          {context.title ? <Text numberOfLines={1} style={styles.toolbarSubtitle}>{context.title}</Text> : null}
        </View>
      </View>
      <Pressable accessibilityRole="button" disabled={busy} onPress={block} style={styles.block}><Text style={styles.blockText}>{t("Block user")}</Text></Pressable>
    </View> : null}
    {notice ? <View style={styles.notice}><Text accessibilityRole="alert" style={styles.noticeText}>{t(notice)}</Text>
      {notice.includes('retry') && !notice.includes('Tap Send again') && <Pressable accessibilityRole="button" onPress={() => setRequest(value => value + 1)} style={styles.block}><Text style={styles.blockText}>{t("Retry")}</Text></Pressable>}
    </View> : null}
    <FlatList inverted data={newestFirst(older, items)} keyExtractor={item => item.id} refreshing={false}
      style={styles.messageList} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      ListHeaderComponent={peer && !archived && !keyboardVisible ? <MeetupSafety /> : undefined}
      ListFooterComponent={cursor ? <Button title={loadingOlder ? t("Loading older messages…") : t("Load older messages")}
        disabled={loadingOlder} onPress={() => { void loadOlder(); }} /> : undefined}
      ListEmptyComponent={peer && !notice ? <View style={styles.empty}><Text style={styles.noticeText}>{archived ? t("No messages in this conversation.") : t("Start the conversation with a message.")}</Text></View> : undefined}
      onRefresh={() => setRequest(value => value + 1)}
      renderItem={({ item }) => <View style={[styles.bubble, item.sender_id === userId && styles.own]}>
        {item.sender_id === peer && context.peerId === peer ? <Text style={styles.senderName} numberOfLines={1}>{context.name || t(context.role || "Marketplace chat")}</Text> : null}
        <Text style={[styles.body, item.sender_id === userId && styles.ownBody]}>{item.body}</Text>
        <View style={styles.messageMeta}>
          {!!messageTime(item.created_at) && <Text style={[styles.time, item.sender_id === userId && styles.ownTime]}>{messageTime(item.created_at)}</Text>}
          {item.sender_id !== userId && <Pressable accessibilityRole="button" accessibilityLabel={t("Report message")} disabled={busy} onPress={() => report(item.id)} style={styles.report}><Text style={styles.reportText}>{t("Report")}</Text></Pressable>}
        </View>
      </View>} />
    {archived ? <View style={styles.notice}><Text style={styles.noticeText}>{t("This listing was removed. You can still read the conversation.")}</Text></View> : peer ? <View style={styles.compose}>
      <TextInput accessibilityLabel={t("Message")} placeholder={t("Write a message…")} placeholderTextColor="#657067" style={styles.input}
        value={text} onChangeText={setText} editable={!busy} maxLength={MAX_MESSAGE_LENGTH} multiline />
      <Pressable accessibilityRole="button" accessibilityLabel={t("Send message")} accessibilityState={{ disabled: busy || !canSend }} disabled={busy || !canSend}
        onPress={send} style={[styles.send, (busy || !canSend) && styles.disabled]}>
        <SymbolView name={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }} size={23} tintColor="#173b2b" />
      </Pressable>
    </View> : null}
    </View>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  content: { flex: 1, backgroundColor: '#f7f8f5' },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#dce3dd' },
  toolbarInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  toolbarAvatar: { width: 40, height: 40, borderRadius: 10, overflow: 'hidden', backgroundColor: '#fff2ae', alignItems: 'center', justifyContent: 'center' },
  cover: { position: 'absolute', width: '100%', height: '100%' },
  toolbarLabels: { flex: 1, minWidth: 0 },
  toolbarSubtitle: { fontSize: 12, color: '#5b665d' },
  toolbarText: { color: '#173b2b', fontSize: 14, fontWeight: '700', flexShrink: 1 },
  block: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  blockText: { color: '#9d2e2b', fontWeight: '600', fontSize: 13 },
  notice: { backgroundColor: '#fff0bc', padding: 12, marginHorizontal: 14, marginTop: 8, borderRadius: 10, gap: 4 },
  noticeText: { color: '#305840', lineHeight: 20, textAlign: 'center' },
  messageList: { flex: 1, minHeight: 0 },
  messages: { paddingHorizontal: 16, paddingVertical: 10 },
  empty: { paddingVertical: 24 },
  bubble: { backgroundColor: 'white', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, marginVertical: 3, borderRadius: 16, borderBottomLeftRadius: 4, alignSelf: 'flex-start', maxWidth: '88%', borderWidth: 1, borderColor: '#e1e7e1' },
  body: { color: '#173b2b', fontSize: 16, lineHeight: 22 },
  senderName: { color: '#184b35', fontWeight: '700', fontSize: 13, marginBottom: 4 },
  ownBody: { color: '#ffffff' },
  messageMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', columnGap: 10 },
  time: { color: '#5b665d', fontSize: 11 },
  ownTime: { color: '#dcebe2' },
  report: { minHeight: 44, justifyContent: 'center' },
  reportText: { color: '#5b665d', fontSize: 12, textDecorationLine: 'underline' },
  own: { backgroundColor: '#184b35', alignSelf: 'flex-end', borderColor: '#184b35', borderBottomLeftRadius: 16, borderBottomRightRadius: 4 },
  compose: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: '#dce3dd' },
  input: { flex: 1, minHeight: 46, backgroundColor: '#f7f8f5', color: '#173b2b', fontSize: 16, borderColor: '#dce3dd', borderWidth: 1, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 11, maxHeight: 120 },
  send: { width: 46, height: 46, backgroundColor: '#ffd21f', borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
});

