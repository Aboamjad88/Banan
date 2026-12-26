import { ScrollView, StyleSheet, Text } from 'react-native';
import { PublishedPolicyDocument } from '../PublishedPolicyDocument';
import { productionPolicyForUrl } from '../productionPolicy';

export default function Terms() {
  const policy = productionPolicyForUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
  if (policy) return <PublishedPolicyDocument policy={policy} section="terms" />;
  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.notice}>Unpublished draft · December 15, 2026 · Requires owner and local legal review.</Text>
    <Text style={styles.heading}>Banana Marketplace Terms of Service</Text>
    <Text>Banana Marketplace is operated by Harun Warsame as an individual. The first launch market is Bosaso, Somalia. These draft terms govern use of the marketplace once approved and published.</Text>
    <Text style={styles.section}>Age and capacity</Text>
    <Text>You must be at least 18 years old and legally able to accept these terms where you live. If local law requires a higher age or additional consent, that higher requirement applies. British Columbia’s general age of majority is 19; an 18+ confirmation alone may not meet local legal-capacity requirements. You confirm this when creating an account. The age check is a self-declaration; the app does not collect your date of birth or identity document.</Text>
    <Text style={styles.section}>Accounts and marketplace rules</Text>
    <Text>Provide accurate account and listing information, protect your sign-in details, and only post items and photos you are allowed to share. Scams, counterfeit or stolen goods, weapons, illegal drugs, sexual content, threats, harassment and sharing private information without permission are prohibited.</Text>
    <Text>Listings may be reviewed, held, removed or restricted when they appear to break the rules or create a safety concern. You can report listings or messages and block accounts. Moderators may review reports and limited message evidence.</Text>
    <Text style={styles.section}>Buyer and seller transactions</Text>
    <Text>Banana Marketplace provides listings and communication tools. Buyers and sellers arrange payment, delivery and meeting details directly. The platform does not verify every listing, guarantee a transaction, or act as a party to the sale. Use caution and meet safely.</Text>
    <Text style={styles.section}>Privacy and account deletion</Text>
    <Text>Our privacy draft explains what information the service uses, where primary Supabase data is hosted, and how to request access, correction or deletion. Account deletion is requested in the app or through support and is reviewed before it is completed. The owner approved a processing target of 30 days after a request is verified and approved; a completion notice is planned. The process is not an active service commitment until operationally verified and the policy is finalized.</Text>
    <Text>For support or privacy requests, contact bananamarketplace015@gmail.com. Do not send passwords or sign-in codes.</Text>
    <Text style={styles.notice}>These draft terms do not choose governing law or dispute procedures. Obtain local review and owner approval before launch.</Text>
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { backgroundColor: '#f7f8f5', flexGrow: 1, gap: 14, padding: 18 },
  heading: { fontSize: 24, fontWeight: '700' },
  section: { fontSize: 18, fontWeight: '700' },
  notice: { color: '#704f00', fontWeight: '600' },
});
