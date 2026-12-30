import { t, useLanguage } from '../language';
import { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import * as Linking from 'expo-linking';
import { BananaButton } from '../BananaButton';
import { SUPPORT_EMAIL, openSupportComposer } from '../supportContact';

// This page works offline and when signed out. Opening email is optional;
// the address remains selectable if no mail app is installed.
export default function Support() {
  useLanguage();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function contact() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice('');
    try {
      const opened = await openSupportComposer(Linking.openURL);
      if (!opened) setNotice('Could not open an email app. Copy the address above and email us from your preferred mail service.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.heading}>{t("Help & support")}</Text>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.section}>{t("Contact Banana Marketplace")}</Text>
        <Text style={styles.body}>For account, listing, safety or privacy questions, email us:</Text>
        <Text selectable style={styles.address}>{SUPPORT_EMAIL}</Text>
        <BananaButton variant="primary" title={t("Open email app")} disabled={busy} onPress={contact} />
        {notice ? <Text accessibilityRole="alert" style={styles.body}>{t(notice)}</Text> : null}
        <Text style={styles.muted}>Tell us briefly what happened. Do not share your password, verification codes or another person&apos;s private information.</Text>
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.section}>Can&apos;t sign in?</Text>
        <Text style={styles.body}>Use Forgot password on the Account screen. If you cannot access your account or need help requesting deletion, contact the address above.</Text>
        <Link style={styles.link} href="/account">{t("Open Account")}</Link>
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.section}>{t("Safety and reporting")}</Text>
        <Text style={styles.body}>Report suspicious listings or messages using the Report option. Block accounts from the conversation screen.</Text>
        <Link style={styles.link} href="/rules">{t("Marketplace rules and safety tips")}</Link>
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.section}>Report an unauthorized photo or listing</Text>
        <Text style={styles.body}>If a listing appears to use your photo, artwork or other content without permission, contact the support address above. Include the listing title and city, a brief explanation of what belongs to you and how we can contact you.</Text>
        <Text style={styles.muted}>Do not include passwords, private conversations or identity documents in your first message. If more information is needed, support can explain what to provide.</Text>
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.section}>Privacy and account deletion</Text>
        <Text style={styles.body}>When signed in, use Account → Request account deletion. Contact support if you cannot access your account.</Text>
        <Link style={styles.link} href="/privacy">{t("Privacy Policy")}</Link>
        <Link style={styles.link} href="/terms">{t("Terms of Service")}</Link>
        {Platform.OS === 'ios' ? <Link style={styles.link} href="/licenses">{t("Open-source licenses")}</Link> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, flexGrow: 1, backgroundColor: '#f7f8f5' },
  heading: { fontSize: 26, fontWeight: '700', color: '#173b2b' },
  card: { borderWidth: 1, borderColor: '#dce3dd', borderRadius: 16, gap: 12, padding: 16, backgroundColor: '#fff' },
  section: { fontSize: 18, fontWeight: '700', color: '#173b2b' },
  body: { color: '#173b2b', fontSize: 16, lineHeight: 23 },
  muted: { color: '#526057', fontSize: 14, lineHeight: 20 },
  address: { color: '#173b2b', fontSize: 16, fontWeight: '600' },
  link: { color: '#184b35', textDecorationLine: 'underline', fontSize: 16, fontWeight: '600', paddingVertical: 12 },
});
