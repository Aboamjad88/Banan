import { useEffect, useState } from 'react';
import { backend } from './backend';

export function useSession() {
  const [session, setSession] = useState(/** @type {import('@supabase/supabase-js').Session | null} */ (null));
  useEffect(() => {
    if (!backend) return;
    const { data } = backend.auth.onAuthStateChange((_event, value) => setSession(value));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}
