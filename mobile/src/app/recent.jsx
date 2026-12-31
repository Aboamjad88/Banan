import { t, useLanguage } from '../language';
import { useCallback, useState } from 'react';
import { ScrollView, Pressable, Text, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { BananaButton as Button } from '../BananaButton';
import { backend, listingFields, priceLabel } from '../backend';
import { useKnownSession } from '../StartupRulesGate';
import { getRecent, clearRecent } from '../recentListings';
import { previousHigherPrice } from '../growthFeatures';

export default function Recent() {
  useLanguage();
  const session = useKnownSession();
  if (session === undefined) return <Text>{t('Loading listings…')}</Text>;
  const userId = session?.user.id;
  return <RecentList key={userId || 'guest'} userId={userId} />;
}
/** @param {{userId?: string}} props */
function RecentList({ userId }) {
  useLanguage();
  const [items, setItems] = useState(/** @type {import('../backend').Listing[]} */ ([]));
  const [history, setHistory] = useState(/** @type {{id:string,price:number}[]} */ ([]));
  const [notice, setNotice] = useState('Loading listings…');
  const [generation, setGeneration] = useState(0);
  useFocusEffect(useCallback(() => {
    let current = true;
    setItems([]);
    setHistory([]);
    setNotice(generation ? 'Refreshing listings…' : 'Loading listings…');
    void (async () => {
      try {
        const rows = await getRecent(userId);
        if (!current) return;
        if (!rows.length) { setNotice('No recently viewed items.'); return; }
        if (!backend) throw new Error('Unavailable');
        const { data, error } = await backend.from('listings').select(listingFields)
          .in('id', rows.map(row => row.id)).eq('banana_published', true)
          .eq('banana_review_state', 'approved').eq('hidden', false).eq('sold', false);
        if (error) throw error;
        if (!current) return;
        setHistory(rows);
        const byId = new Map(data.map(item => [item.id, item]));
        setItems(rows.flatMap(row => { const item = byId.get(row.id); return item ? [item] : []; }));
        setNotice('');
      } catch { if (current) setNotice('Could not load listings. Tap to retry.'); }
    })();
    return () => { current = false; };
  }, [userId, generation]));
  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.heading}>{t("Recently viewed")}</Text>
    <Text>{t("Your history is stored on this device.")}</Text>
    {notice ? <Text>{t(notice)}</Text> : null}
    {items.map(item => {
      const previous = previousHigherPrice(history, item);
      return <Pressable key={item.id} style={styles.card} accessibilityRole="link" onPress={() => router.push({ pathname: '/listings/[id]', params: { id: item.id } })}>
        <Text style={styles.heading}>{item.title}</Text>
        <Text>{priceLabel(item.price)} · {item.city}</Text>
        {previous !== null && <Text style={styles.drop}>{t("Price dropped")} · {priceLabel(previous)} → {priceLabel(item.price)}</Text>}
      </Pressable>;
    })}
    <Button title={t("Refresh listings")} onPress={() => setGeneration(v => v + 1)} />
    <Button title={t("Clear viewing history")} onPress={async () => {
      try { await clearRecent(userId); setGeneration(v => v + 1); }
      catch { setNotice('Could not clear history. Try again.'); }
    }} />
  </ScrollView>;
}
const styles = StyleSheet.create({
  content:{ padding:18,gap:14,flexGrow:1,backgroundColor:'#f7f8f5' },
  heading:{ fontSize:20,fontWeight:'700',color:'#173b2b' },
  card:{padding:14,gap:5,borderRadius:12,backgroundColor:'#fff',borderWidth:1,borderColor:'#dce3dd'},
  drop:{color:'#173b2b',fontWeight:'700'},
});
