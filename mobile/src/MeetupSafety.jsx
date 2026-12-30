import { t, useLanguage } from './language';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export const meetupSafetyTips = [
  'Choose a busy, well-lit public place, preferably during daylight. A shop or supermarket entrance can be a good option.',
  'Bring someone you trust or tell them where you are going. Avoid sharing your home address with strangers.',
  'Inspect the item and confirm the agreed price before paying. Never share passwords or verification codes.',
  'If you feel unsafe or pressured, leave or cancel the deal. Your safety comes first.',
];

/** @param {{initiallyExpanded?: boolean}} props */
export function MeetupSafety({ initiallyExpanded = false }) {
  useLanguage();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  return <View style={styles.card}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("Safe meet-up tips")}
      accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={styles.toggle}>
      <Text style={styles.title}>{t("Meet safely")}</Text>
      <Text style={styles.action}>{expanded ? t("Hide tips") : t("Read tips")}</Text>
    </Pressable>
    {expanded && <View style={styles.tips}>
      {meetupSafetyTips.map(tip => <Text key={tip} style={styles.tip}>{t(tip)}</Text>)}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff9db', borderColor: '#ead577', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  toggle: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingVertical: 8 },
  title: { fontWeight: '700', color: '#173b2b', fontSize: 16 },
  action: { color: '#173b2b', fontWeight: '600', fontSize: 14 },
  tips: { gap: 10, paddingBottom: 12 },
  tip: { color: '#173b2b', fontSize: 15, lineHeight: 21 },
});
