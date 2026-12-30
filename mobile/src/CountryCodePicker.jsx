import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { countryFlag, searchCountryCodes } from './countryCallingCodes';
import { BananaButton as Button } from './BananaButton';
import { t, useLanguage } from './language';

/** @param {{disabled: boolean, onSelect: (code: string) => void}} props */
export function CountryCodePicker({ disabled, onSelect }) {
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rows = useMemo(() => searchCountryCodes(query), [query]);
  function close() {
    setOpen(false);
    setQuery('');
  }
  return <>
    <Button title={t("Choose country code")} disabled={disabled} onPress={() => { setQuery(''); setOpen(true); }} />
    <Modal visible={open && !disabled} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={styles.screen} accessibilityViewIsModal>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>{t("Choose country code")}</Text>
          <Button title={t("Cancel")} onPress={close} />
        </View>
        <Text style={styles.hint}>{t("Selecting a code replaces the entered number.")}</Text>
        <TextInput style={styles.search} accessibilityLabel={t("Search country or calling code")}
          placeholder={t("Search country or calling code")} value={query} onChangeText={setQuery}
          autoCorrect={false} autoCapitalize="none" maxLength={80} />
        <FlatList data={rows} keyExtractor={item => item.region} keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={styles.hint}>{t("No matching countries.")}</Text>}
          renderItem={({ item }) => {
            const name = language === 'so' ? item.so : item.en;
            return <Pressable accessibilityRole="button" accessibilityLabel={name + ' ' + item.code}
              style={styles.row} onPress={() => { if (!disabled) onSelect(item.code); close(); }}>
              <Text style={styles.flag} accessible={false}>{countryFlag(item.region)}</Text>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.code}>{item.code}</Text>
            </Pressable>;
          }} />
      </SafeAreaView>
    </Modal>
  </>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, padding: 18, backgroundColor: '#f7f8f5', gap: 12 },
  header: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: '#173b2b' },
  hint: { color: '#5b665d', fontSize: 14 },
  search: { minHeight: 48, padding: 12, borderWidth: 1, borderRadius: 8, borderColor: '#bac9be', backgroundColor: 'white' },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: '#dce3dd', paddingVertical: 10 },
  flag: { fontSize: 24 },
  name: { flex: 1, minWidth: 0, color: '#173b2b', fontSize: 16 },
  code: { fontSize: 16, fontWeight: '700', color: '#184b35' },
});
