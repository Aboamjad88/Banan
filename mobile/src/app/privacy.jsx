import { ScrollView, StyleSheet, Text } from 'react-native';

export default function Privacy() {
  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.notice}>Unpublished draft · December 17, 2026 · Requires owner approval.</Text>
    <Text style={styles.heading}>Banana Marketplace Privacy</Text>
    <Text>Banana Marketplace is operated by Harun Warsame as an individual. The first launch market is Bosaso, Somalia. Contact bananamarketplace015@gmail.com for support or privacy requests.</Text>
    <Text style={styles.section}>Information and use</Text>
    <Text>The service uses email and account identifiers, seller names and cities, listings and photos, buyer-seller messages, saved listings, blocked accounts, and safety reports. On registration, the app records your self-declared age eligibility and the Terms and Privacy notice versions you accepted or acknowledged. It does not collect date of birth or government ID for this age gate.</Text>
    <Text>If optional phone sign-in is enabled, your number is used for SMS verification and is not shown on your public profile. An SMS provider processes the number and hCaptcha may process device and network information to prevent abuse. Provider details and retention require review before activation.</Text>
    <Text style={styles.section}>Primary hosting region</Text>
    <Text>The production Supabase project’s primary database, Auth and Storage region is South Asia (Mumbai), India. Supabase notes that operational telemetry, logs and service metadata may be processed outside a selected project region.</Text>
    <Text style={styles.section}>Retention proposals</Text>
    <Text>Proposed targets for owner approval: keep account and listing data while active; process approved and verified account deletion requests within 30 days; retain reported-message evidence until case closure plus 90 days; and target a maximum 30-day backup retention. These targets are not yet active commitments.</Text>
    <Text style={styles.section}>Current backup status</Text>
    <Text>The Supabase organization is on the Free plan, which does not include automatic daily database backups. Supabase database backups do not include stored photo files. No repository backup schedule or external backup location was verified.</Text>
    <Text>Use Account to request deletion, or contact support if you cannot sign in. Phone-only users can explain that they lost access to the number for ownership review. Requests are reviewed before completion. Never email a password or verification code.</Text>
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { backgroundColor: '#f7f8f5', flexGrow: 1, gap: 14, padding: 18 },
  heading: { fontSize: 24, fontWeight: '700' },
  section: { fontSize: 18, fontWeight: '700' },
  notice: { color: '#704f00', fontWeight: '600' },
});
