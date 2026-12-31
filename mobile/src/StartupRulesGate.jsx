import { useEffect, useState } from 'react';
import { router, usePathname } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { backend, createRulesAcceptanceClient } from './backend';
import { readRulesAcceptance } from './rulesAcceptance';
import { needsRulesScreen, RULES_VERSION } from './growthFeatures';
const GUEST_KEY = 'banana.guest.rules';
export async function acceptGuestRules() {
  await SecureStore.setItemAsync(GUEST_KEY, RULES_VERSION);
}
export function useKnownSession() {
  const [session, setSession] = useState(/** @type {import('@supabase/supabase-js').Session|null|undefined} */ (backend ? undefined : null));
  useEffect(() => {
    if (!backend) return;
    const { data } = backend.auth.onAuthStateChange((_event, value) => setSession(value));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}
export function StartupRulesGate() {
  const pathname = usePathname();
  const session = useKnownSession();
  useEffect(() => {
    if (!backend || session === undefined || !needsRulesScreen(pathname, false)) return;
    let active = true;
    // No account acceptance is inferred from a guest's local acknowledgement.
    void (async () => {
      let accepted = false;
      try {
        if (session) {
          const state = await readRulesAcceptance(createRulesAcceptanceClient(session.access_token));
          accepted = state.rules;
        } else accepted = (await SecureStore.getItemAsync(GUEST_KEY)) === RULES_VERSION;
      } catch { /* Rules screen provides an explicit retry; server guards remain in force. */ }
      if (active && needsRulesScreen(pathname, accepted)) router.push('/rules');
    })();
    return () => { active = false; };
  }, [pathname, session]);
  return null;
}
