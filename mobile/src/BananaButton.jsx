import { t, useLanguage } from './language';
import { Pressable, StyleSheet, Text } from 'react-native';

/** @param {{title: string, onPress: () => void, disabled?: boolean, variant?: 'primary'|'secondary'|'danger', selected?: boolean}} props */
export function BananaButton({ title, onPress, disabled = false, variant = 'secondary', selected }) {
  useLanguage();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [
      styles.button, variant === 'primary' && styles.primary,
      variant === 'danger' && styles.danger, selected && styles.selected,
      disabled && styles.disabled, pressed && styles.pressed,
    ]}>
    <Text style={[styles.label, variant === 'danger' && styles.dangerLabel]}>{t(title)}</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  button: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#dce3dd', backgroundColor: '#fff', borderRadius: 14 },
  primary: { backgroundColor: '#ffd21f', borderColor: '#e9bb20' },
  selected: { backgroundColor: '#fff2ae', borderColor: '#42644c' },
  danger: { backgroundColor: '#fff', borderColor: '#d6a3a0' },
  label: { fontWeight: '700', fontSize: 15, color: '#173b2b', textAlign: 'center' },
  dangerLabel: { color: '#a12828' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
});
