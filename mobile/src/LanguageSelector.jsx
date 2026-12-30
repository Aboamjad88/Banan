import { Pressable, StyleSheet, Text, View } from 'react-native';
import { setLanguage, t, useLanguage } from './language';

export function LanguageSelector() {
  const language = useLanguage();
  return <View style={styles.section}>
    <Text style={styles.heading}>{t('Language')}</Text>
    <View style={styles.row}>
      {/** @type {const} */ (['en', 'so']).map(value =>
        <Pressable key={value} accessibilityRole="button"
          accessibilityState={{ selected: language === value }}
          onPress={() => setLanguage(value)}
          style={[styles.option, language === value && styles.selected]}>
          <Text style={styles.label}>{value === 'en' ? 'English' : 'Soomaali'}</Text>
        </Pressable>
      )}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  heading: { color: '#173b2b', fontWeight: '700', fontSize: 16 },
  row: { flexDirection: 'row', gap: 10 },
  option: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderWidth: 1, borderColor: '#dce3dd', borderRadius: 12, backgroundColor: '#fff' },
  selected: { backgroundColor: '#fff2ae', borderColor: '#42644c' },
  label: { color: '#173b2b', fontWeight: '600' },
});
