import { useEffect } from 'react';
import { AppState } from 'react-native';
import { backend } from '../backend';
import { Stack } from 'expo-router';

export default function Layout() {
  useEffect(() => {
    const client = backend;
    if (!client) return;
    const update = (/** @type {string | null | undefined} */ state) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    };
    update(AppState.currentState);
    const listener = AppState.addEventListener('change', update);
    return () => { listener.remove(); void client.auth.stopAutoRefresh(); };
  }, []);
  return (
    <Stack screenOptions={{ headerTintColor: '#184b35', headerStyle: { backgroundColor: '#ffffff' }, contentStyle: { backgroundColor: '#f7f8f5' } }}>
      <Stack.Screen name="index" options={{ title: 'Banana Marketplace', headerShown: false }} />
      <Stack.Screen name="listings/[id]" options={{ title: 'Listing' }} />
      <Stack.Screen name="sell" options={{ title: 'Sell' }} />
      <Stack.Screen name="inbox" options={{ title: 'Messages', headerShown: false }} />
      <Stack.Screen name="chat/[id]" options={{ title: 'Conversation' }} />
      <Stack.Screen name="saved" options={{ title: 'Saved listings' }} />
      <Stack.Screen name="my-listings" options={{ title: "My listings" }} />
      <Stack.Screen name="blocked" options={{ title: "Blocked accounts" }} />
      <Stack.Screen name="rules" options={{ title: 'Marketplace rules' }} />
      <Stack.Screen name="terms" options={{ title: 'Terms of Service' }} />
      <Stack.Screen name="privacy" options={{ title: 'Privacy Policy' }} />
      <Stack.Screen name="support" options={{ title: 'Help & support' }} />
      <Stack.Screen name="licenses" options={{ title: 'Open-source licenses' }} />
      <Stack.Screen name="account" options={{ title: 'Account' }} />
    </Stack>
  );
}
