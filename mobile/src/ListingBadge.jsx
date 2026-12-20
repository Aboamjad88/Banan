import { StyleSheet, Text, View } from 'react-native';
import { listingStatus } from './listingStatus';

/** @param {{listing: Pick<import('./backend').Listing, 'banana_review_state'|'sold'>}} props */
export function ListingBadge({ listing }) {
  const { label, tone } = listingStatus(listing);
  return <View style={[styles.badge, tone === 'pending' ? styles.pending : tone === 'declined' ? styles.declined : tone === 'approved' ? styles.approved : styles.neutral]}>
    <Text style={styles.label}>{label}</Text>
  </View>;
}
const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  pending: { backgroundColor: '#fff2ae' },
  declined: { backgroundColor: '#fbe3e1' },
  approved: { backgroundColor: '#d8efdb' },
  neutral: { backgroundColor: '#eeeae0' },
  label: { color: '#173b2b', fontWeight: '700', fontSize: 12 },
});
