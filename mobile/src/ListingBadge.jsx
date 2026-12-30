import { t, useLanguage } from './language';
import { StyleSheet, Text, View } from 'react-native';
import { listingStatus } from './listingStatus';

/** @param {{listing: Pick<import('./backend').Listing, 'banana_review_state'|'sold'>, showAvailability?: boolean}} props */
export function ListingBadge({ listing, showAvailability = false }) {
  useLanguage();
  const { label, tone } = listingStatus(listing);
  return <View style={styles.badges}><View style={[styles.badge, tone === 'pending' ? styles.pending : tone === 'declined' ? styles.declined : tone === 'approved' ? styles.approved : styles.neutral]}>
    <Text style={styles.label}>{t(label)}</Text>
  </View>
    {showAvailability && listing.sold && label !== 'Sold' && <View style={[styles.badge, styles.neutral]}><Text style={styles.label}>{t("Sold")}</Text></View>}
  </View>;
}
const styles = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignSelf: 'flex-start' },
  badge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  pending: { backgroundColor: '#fff2ae' },
  declined: { backgroundColor: '#fbe3e1' },
  approved: { backgroundColor: '#d8efdb' },
  neutral: { backgroundColor: '#eeeae0' },
  label: { color: '#173b2b', fontWeight: '700', fontSize: 12 },
});
