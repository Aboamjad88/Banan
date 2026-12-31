import { t, useLanguage } from '../language';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { backend } from '../backend';
import { StartupRulesGate } from '../StartupRulesGate';
import { PushNotificationNavigation } from '../PushNotificationNavigation';
import { Stack } from 'expo-router';

export default function Layout() {
  useLanguage();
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
    <>
    <Stack screenOptions={{ headerTintColor: '#184b35', headerStyle: { backgroundColor: '#ffffff' }, contentStyle: { backgroundColor: '#f7f8f5' } }}>
      <Stack.Screen name="index" options={{ title: t("Banana Marketplace"), headerShown: false }} />
      <Stack.Screen name="listings/[id]" options={{ title: t("Listing") }} />
      <Stack.Screen name="sell" options={{ title: t("Sell") }} />
      <Stack.Screen name="inbox" options={{ title: t("Messages"), headerShown: false }} />
      <Stack.Screen name="chat/[id]" options={{ title: t("Conversation") }} />
      <Stack.Screen name="rating-review" options={{ title: t("Seller ratings moderation") }} />
      <Stack.Screen name="price-alerts" options={{ title: t("Price alerts") }} />
      <Stack.Screen name="recent" options={{ title: t("Recently viewed") }} />
      <Stack.Screen name="saved" options={{ title: t("Saved listings") }} />
      <Stack.Screen name="my-listings" options={{ title: t("My listings") }} />
      <Stack.Screen name="blocked" options={{ title: t("Blocked accounts") }} />
      <Stack.Screen name="rules" options={{ title: t("Marketplace rules") }} />
      <Stack.Screen name="terms" options={{ title: t("Terms of Service") }} />
      <Stack.Screen name="privacy" options={{ title: t("Privacy Policy") }} />
      <Stack.Screen name="support" options={{ title: t("Help & support") }} />
      <Stack.Screen name="licenses" options={{ title: t("Open-source licenses") }} />
      <Stack.Screen name="account" options={{ title: t("Account") }} />
    </Stack>
    <StartupRulesGate />
    <PushNotificationNavigation />
    </>
  );
}
