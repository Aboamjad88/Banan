import { t, useLanguage } from '../language';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import notices from '../../config/notices/ios-third-party-notices-distribution.json';
import { callingCodeLicense } from '../countryCallingCodes';

// Local, selectable attribution text. No network, account, or storage access.
const sections = notices.text.split('========================================================================\n');

export default function Licenses() {
  useLanguage();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>{t("Open-source licenses")}</Text>
      {Platform.OS === 'ios' ? sections.map((section, index) => (
        <View key={index} style={styles.section}>
          <Text selectable style={styles.notice}>{section.replace(/\r\n/g, '\n').trimEnd()}</Text>
        </View>
      )) : <Text>The notices on this page apply to the iPhone version of Banana Marketplace.</Text>}
      <View style={styles.section}><Text selectable style={styles.notice}>{callingCodeLicense}</Text></View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 14, flexGrow: 1, backgroundColor: '#f7f8f5' },
  title: { fontSize: 24, fontWeight: '700', color: '#173b2b' },
  section: { padding: 12, backgroundColor: '#fff', borderRadius: 10 },
  notice: { fontSize: 14, lineHeight: 21, color: '#173b2b' },
});
