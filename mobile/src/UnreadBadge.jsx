import { StyleSheet, Text, View } from 'react-native';
import { unreadBadge, unreadLabel } from './unreadMessages';
/** @param {{count: number, overlay?: boolean}} props */
export function UnreadBadge({ count, overlay = false }) {
  if (!count) return null;
  return <View accessible accessibilityLabel={unreadLabel(count)} style={[styles.badge, overlay && styles.overlay]}>
    <Text style={styles.label}>{unreadBadge(count)}</Text>
  </View>;
}
const styles = StyleSheet.create({
  badge: { backgroundColor: '#a12828', minWidth: 22, minHeight: 22, paddingHorizontal: 5, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  overlay: { position: 'absolute', right: -5, top: -4 },
  label: { color: '#fff', fontWeight: '800', fontSize: 12 },
});
