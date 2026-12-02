import { useEffect, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { backend } from '../backend';

export default function Account() {
  const [session, setSession] = useState(/** @type {import('@supabase/supabase-js').Session|null} */ (null));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!backend) return;
    const { data } = backend.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, []);

  async function authenticate() {
    if (busy || !backend) return;
    setBusy(true);
    setStatus('');
    try {
      const result = session ? await backend.auth.signOut() :
        await backend.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      setPassword('');
    } catch {
      setStatus(session ? 'Could not sign out. Try again.' : 'Could not sign in. Check your email, password and connection.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {!backend ? <Text>Connect a staging Supabase project to sign in.</Text> : session ? (
        <>
          <Text>Signed in as {session.user.email}</Text>
          <Button title="Sign out" disabled={busy} onPress={authenticate} />
        </>
      ) : (
        <>
          <TextInput style={styles.input} accessibilityLabel="Email" placeholder="Email"
            autoCapitalize="none" keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} />
          <TextInput style={styles.input} accessibilityLabel="Password" placeholder="Password"
            secureTextEntry autoComplete="current-password" value={password} onChangeText={setPassword} />
          <Button title="Sign in" disabled={busy || !email.trim() || !password} onPress={authenticate} />
        </>
      )}
      {status ? <Text accessibilityRole="alert">{status}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 14, backgroundColor: '#fffcf0', flexGrow: 1 },
  input: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#a48d48', backgroundColor: 'white' },
});
