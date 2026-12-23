import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { backend } from './backend';
import { usePrivateView } from './usePrivateView';
import { isPrivateViewCurrent } from './privateViewGate';
import { createUnreadChannelTopic, emptyUnread, fetchUnread } from './unreadMessages';

/** Account-scoped, foreground-only counts. Realtime is a refresh hint, never
 * proof of authorization. Polling also reconciles reads on another device.
 * @param {string|undefined} userId @param {string} screen
 */
export function useUnreadMessages(userId, screen) {
  const [unread, setUnread] = useState(emptyUnread);
  const [request, setRequest] = useState(0);
  const hide = useCallback(() => setUnread(emptyUnread()), []);
  const resume = useCallback(() => setRequest(n => n + 1), []);
  const gate = usePrivateView(hide, resume);
  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client || !userId || !gate.current.active) return;
    const epoch = gate.current.version;
    let current = true, version = 0;
    async function load() {
      if (!client || !userId || !current || !isPrivateViewCurrent(gate.current, epoch)) return;
      const started = ++version;
      const valid = () => current && started === version && isPrivateViewCurrent(gate.current, epoch);
      try {
        const counts = await fetchUnread(client, userId);
        if (valid()) setUnread(counts);
      } catch { if (valid()) setUnread(emptyUnread()); }
    }
    void load();
    const channel = client.channel(createUnreadChannelTopic(screen, userId, request))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => { void load(); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chats' }, () => { void load(); })
      .subscribe(status => { if (status === 'SUBSCRIBED') void load(); });
    const timer = setInterval(() => { void load(); }, 30000);
    return () => { current = false; clearInterval(timer); void client.removeChannel(channel); };
  }, [gate, request, userId, screen]));
  return unread;
}
