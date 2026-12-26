import { ScrollView, StyleSheet, Text, View } from 'react-native';

/** @param {{policy: typeof import('./productionPolicy').PRODUCTION_POLICY, section: 'terms'|'privacy'}} props */
export function PublishedPolicyDocument({ policy, section }) {
  const document = policy.sections[section];
  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.heading} accessibilityRole="header">{document.title}</Text>
    <Text style={styles.date}>Effective date: {policy.effective_date}</Text>
    {document.blocks.map((block, i) => <View key={i} style={styles.block}>
      {block.items.map((item, j) => <Text key={j}
        accessibilityRole={block.kind === 'heading' ? 'header' : 'text'}
        selectable style={block.kind === 'heading' ? styles.section : styles.body}>
        {block.kind === 'ul' ? '• ' : block.kind === 'ol' ? `${j + 1}. ` : ''}{item}
      </Text>)}
    </View>)}
    <Text selectable style={styles.reference}>{policy.public_urls[section]}</Text>
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { backgroundColor: '#f7f8f5', flexGrow: 1, gap: 14, padding: 18 },
  heading: { fontSize: 26, fontWeight: '700', color: '#173b2b' },
  date: { fontSize: 15, color: '#526057' },
  block: { gap: 8 },
  section: { fontSize: 18, fontWeight: '700', color: '#173b2b' },
  body: { fontSize: 16, lineHeight: 24, color: '#173b2b' },
  reference: { fontSize: 14, color: '#184b35' },
});
