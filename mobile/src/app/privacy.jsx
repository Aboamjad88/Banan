import { t, useLanguage } from '../language';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { PublishedPolicyDocument } from '../PublishedPolicyDocument';
import { productionPolicyForUrl } from '../productionPolicy';

export default function Privacy() {
  useLanguage();
  const policy = productionPolicyForUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
  if (policy) return <PublishedPolicyDocument policy={policy} section="privacy" />;
  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.notice}>Unpublished draft · Revised December 21, 2026 · Requires final owner and legal review.</Text>
    <Text style={styles.heading}>Banana Marketplace Privacy</Text>
    <Text>Banana Marketplace is operated by Harun Warsame as an individual. The first launch market is Bosaso, Somalia. Contact bananamarketplace015@gmail.com for support or privacy requests.</Text>
    <Text style={styles.section}>{t("Information and use")}</Text>
    <Text>The service uses email and account identifiers, seller names and cities, listings and photos, buyer-seller messages, saved listings, blocked accounts, safety reports, account-deletion requests and support correspondence. On registration, the app records your self-declared age eligibility and the Terms and Privacy notice versions you accepted or acknowledged. It does not collect date of birth or government ID for this age gate.</Text>
    <Text>Optional profile pictures are reduced to small JPEG thumbnails and reviewed by moderators before being displayed to signed-in buyers and conversation partners. They are not identity or age verification. You may replace or remove your picture from Account; removing your account deletes the active thumbnail. Backup copies follow the backup retention policy.</Text>
    <Text>To show your unread-message count, the app records which incoming message IDs your account has read. These account-specific read markers are not shown to other users as read receipts and are removed from the active database when the associated message or account is deleted.</Text>
    <Text>If optional phone sign-in is enabled, your number is used for SMS verification and is not shown on your public profile. An SMS provider processes the number and hCaptcha may process device and network information to prevent abuse. Provider details and retention require review before activation.</Text>
    <Text style={styles.section}>Technical and search information</Text>
    <Text>Our hosting provider records technical information such as IP addresses, network-derived city and country, browser or app user agent, connection security signals, request details including listing search terms, and response timing. Requests may be associated with your account. This helps operate, secure and troubleshoot the service. The current Supabase Free plan retains API and database logs for one day; other provider records may follow different retention practices. This app does not request device GPS location.</Text>
    <Text style={styles.section}>Primary hosting region</Text>
    <Text>The production Supabase project’s primary database, Auth and Storage region is South Asia (Mumbai), India. Supabase notes that operational telemetry, logs and service metadata may be processed outside a selected project region.</Text>
    <Text style={styles.section}>Retention proposals</Text>
    <Text>The owner approved targets to process verified and approved account-deletion requests within 30 days, keep reported-message evidence through case closure plus 90 days unless an investigation or law requires longer, and expire encrypted backups within 30 days. Implementation, legal review and verification are still required. These targets are not yet active commitments.</Text>
    <Text style={styles.section}>Current backup status</Text>
    <Text>The Supabase organization is on the Free plan, which does not include automatic daily database backups. Supabase database backups do not include stored photo files. A one-time encrypted backup of marketplace database records and original photos completed on December 21, 2026, in the operator’s private GitHub Actions workspace with a 30-day artifact retention setting. On December 22, 2026, a fresh encrypted snapshot was restored successfully in an isolated PostgreSQL database, with all 45 scoped tables and 12 original photos verified. Full managed Supabase service recovery remains unverified; no recurring backup schedule or recovery-time guarantee is in place. Backup-provider terms and cross-border processing require review before publication.</Text>
    <Text>Use Account to request deletion, or contact support if you cannot sign in. Phone-only users can explain that they lost access to the number for ownership review. Requests are reviewed to verify account ownership and completed only after deletion has been verified. The planned process includes notifying you when deletion is complete; this process must be tested before publication. Never email a password or verification code.</Text>
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { backgroundColor: '#f7f8f5', flexGrow: 1, gap: 14, padding: 18 },
  heading: { fontSize: 24, fontWeight: '700' },
  section: { fontSize: 18, fontWeight: '700' },
  notice: { color: '#704f00', fontWeight: '600' },
});
