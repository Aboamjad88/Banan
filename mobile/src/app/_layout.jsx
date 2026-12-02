import { Stack } from 'expo-router';

export default function Layout() {
  return (
    <Stack screenOptions={{ headerTintColor: '#513b10', headerStyle: { backgroundColor: '#fff3bf' } }}>
      <Stack.Screen name="index" options={{ title: 'Banana Marketplace' }} />
      <Stack.Screen name="listings/[id]" options={{ title: 'Listing' }} />
      <Stack.Screen name="sell" options={{ title: 'Sell' }} />
      <Stack.Screen name="account" options={{ title: 'Account' }} />
    </Stack>
  );
}
