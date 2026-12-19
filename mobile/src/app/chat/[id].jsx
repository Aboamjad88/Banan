import { randomUUID } from 'expo-crypto';
import { useCallback, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { backend } from '../../backend';
import { BananaButton as Button } from '../../BananaButton';
import { sendChatMessage } from '../../chatApi';
import { fetchMessagePage, refreshMessageHistory } from '../../messagePages';
import { useSession } from '../../useSession';
import { usePrivateView } from '../../usePrivateView';
import { isPrivateViewCurrent } from '../../privateViewGate';

export default function Chat() {
  const { id } = useLocalSearchParams();
  const userId = useSession()?.user.id;
  if (!userId || !backend) return <Link href="/account" style={styles.content}>Sign in to view messages</Link>;
  if (typeof id !== 'string') return <Text>Conversation unavailable.</Text>;
  return <Thread key={userId + '/' + id} id={id} userId={userId} />;
}

/** @param {{id: string, userId: string}} props */
function Thread({ id, userId }) {
  const [items, setItems] = useState(/** @type {import('../../messagePages').MessageRow[]} */ ([]));
  const [older, setOlder] = useState(/** @type {import('../../messagePages').MessageRow[]} */ ([]));
  const [cursor, setCursor] = useState(/** @type {import('../../messagePages').MessageCursor|null} */ (null));
  const [loadingOlder, setLoadingOlder] = useState(false);
  const historyRequest = useRef(0);
  const historyDepth = useRef(1);
  const refreshingHistory = useRef(false);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('Loading conversation…');
  const [peer, setPeer] = useState('');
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
        const messages = await refreshMessageHistory(client, id, historyDepth.current, isCurrent);
        if (messages && isCurrent()) {
          setPeer(chat.data.buyer_id === userId ? chat.data.seller_id : chat.data.buyer_id);
          setArchived(chat.data.listing_id === null);
          historyDepth.current = messages.depth;
          setOlder(messages.older);
          setCursor(messages.next);
          setItems(messages.items);
          setNotice('');
        }
      } catch {
        if (current === generation.current && started === version && isPrivateViewCurrent(gate.current, epoch)) {
          historyRequest.current++;
          historyDepth.current = 1;
          setOlder([]);
          setCursor(null);
          setLoadingOlder(false);
          setPeer('');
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

  async function send() {
    if (!backend || pending.current || !peer || archived || !text.trim()) return;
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
      if (current === generation.current) setNotice('Could not send the message. Try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  /** @param {string} messageId */
  function report(messageId) {
    const client = backend;
    if (!client || pending.current) return;
    const current = generation.current;
    Alert.alert('Report this message?', 'This sends a copy of the message to Banana Marketplace moderators.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Report', onPress: async () => {
        if (pending.current || current !== generation.current) return;
        pending.current = true;
        setBusy(true);
        try {
          const { error } = await client.rpc('banana_report_message', { p_message_id: messageId });
          if (error) throw error;
          if (current === generation.current) setNotice('Message reported.');
        } catch {
          if (current === generation.current) setNotice('Could not report the message.');
        } finally {
          pending.current = false;
          setBusy(false);
        }
      } },
    ]);
  }

  function block() {
    const client = backend;
    if (!client || !peer || pending.current) return;
    const current = generation.current;
    Alert.alert('Block this user?', 'You will no longer be able to message each other.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: async () => {
        if (pending.current || current !== generation.current) return;
        pending.current = true;
        setBusy(true);
        try {
          const { error } = await client.from('banana_user_blocks').insert({ blocker_id: userId, blocked_id: peer });
          if (error && error.code !== '23505') throw error;
          if (current === generation.current) router.dismissTo('/inbox');
        } catch {
          if (current === generation.current) setNotice('Could not block this user. Try again.');
        } finally {
          pending.current = false;
          setBusy(false);
        }
      } },
    ]);
  }

  return <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {peer ? <Button title="Block user" onPress={block} disabled={busy} /> : null}
    {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
    <FlatList data={[...older, ...items]} keyExtractor={item => item.id} refreshing={false}
      ListHeaderComponent={cursor ? <Button title={loadingOlder ? 'Loading older messages…' : 'Load older messages'}
        disabled={loadingOlder} onPress={() => { void loadOlder(); }} /> : undefined}
      onRefresh={() => setRequest(value => value + 1)}
      renderItem={({ item }) => <View style={[styles.bubble, item.sender_id === userId && styles.own]}>
        <Text>{item.body}</Text>
        {item.sender_id !== userId && <Text accessibilityRole="button" style={styles.report} onPress={() => report(item.id)}>Report message</Text>}
      </View>} />
    {archived ? <Text>This listing was removed. You can still read the conversation.</Text> : peer ? <View style={styles.compose}>
      <TextInput accessibilityLabel="Message" placeholder="Message" style={styles.input}
        value={text} onChangeText={setText} editable={!busy} maxLength={1000} multiline />
      <Button variant="primary" title="Send" onPress={send} disabled={busy || !text.trim()} />
    </View> : null}
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  content: { flex: 1, padding: 16, backgroundColor: '#fffcf0' },
  bubble: { backgroundColor: 'white', padding: 12, marginVertical: 5, borderRadius: 16, borderBottomLeftRadius: 4, alignSelf: 'flex-start', maxWidth: '85%' },
  report: { marginTop: 8, textDecorationLine: 'underline', color: '#513b10' },
  own: { backgroundColor: '#ffdf63', alignSelf: 'flex-end', borderBottomLeftRadius: 16, borderBottomRightRadius: 4 },
  compose: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: 1, borderColor: '#e5d99e' },
  input: { flex: 1, minHeight: 44, backgroundColor: 'white', borderColor: '#a48d48', borderWidth: 1, borderRadius: 20, padding: 12, maxHeight: 120 },
});
