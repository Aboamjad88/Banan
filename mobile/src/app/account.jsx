import { useEffect, useRef, useState } from 'react';
import { Alert, Button, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { backend } from '../backend';
import { useSession } from '../useSession';

const emailRedirect = Linking.createURL('account');

export default function Account() {
  const session = useSession();
  const url = Linking.useURL();
  const seenCode = useRef('');
  const pending = useRef(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('signIn');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const client = backend;
    if (!client || !url) return;
    const parsed = Linking.parse(url);
    const code = parsed.queryParams?.code;
    if ((parsed.path !== 'account' && parsed.hostname !== 'account') ||
      typeof code !== 'string' || code === seenCode.current) return;
    seenCode.current = code;
    let recovery = false;
    const { data: listener } = client.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') recovery = true;
    });
    client.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) setStatus('This email link could not be used. Request a new one on this device.');
      else if (recovery) {
        setMode('changePassword');
        setStatus('Set a new password.');
      } else {
        setMode('signIn');
        setStatus('Email confirmed.');
      }
    }).catch(() => setStatus('Could not verify that email link. Try again.'))
      .finally(() => listener.subscription.unsubscribe());
  }, [url]);

  /** @param {string} action */
  async function authenticate(action) {
    if (pending.current || !backend) return;
    pending.current = true;
    setBusy(true);
    setStatus('');
    try {
      if (action === 'signOut') {
        const { error } = await backend.auth.signOut({ scope: 'local' });
        if (error) throw error;
        setMode('signIn');
      } else if (action === 'reset') {
        const { error } = await backend.auth.resetPasswordForEmail(email.trim(), { redirectTo: emailRedirect });
        if (error) throw error;
        setStatus('If an account matches that email, you will receive a reset link.');
      } else if (action === 'changePassword') {
        const { error } = await backend.auth.updateUser({ password });
        if (error) throw error;
        setMode('signIn');
        setStatus('Password updated.');
      } else if (action === 'signUp') {
        const { data, error } = await backend.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: emailRedirect } });
        if (error) throw error;
        setMode('signIn');
        if (!data.session) setStatus('Check your email on this device to confirm your account.');
      } else {
        const { error } = await backend.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      setPassword('');
    } catch {
      setStatus('Could not complete that request. Check your details and connection.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function requestDeletion() {
    const client = backend;
    if (!client || !session || pending.current) return;
    Alert.alert('Request account deletion?', 'This asks Banana Marketplace to delete your account and its associated data.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Request deletion', style: 'destructive', onPress: async () => {
        pending.current = true;
        setBusy(true);
        try {
          const { error } = await client.rpc('banana_request_account_deletion');
          if (error) throw error;
          setStatus('Deletion request received. Your account is still available while it is processed.');
        } catch {
          setStatus('Could not request account deletion. Try again.');
        } finally {
          pending.current = false;
          setBusy(false);
        }
      } },
    ]);
  }

  const changing = mode === 'changePassword' && Boolean(session);
  const signedIn = Boolean(session) && !changing;
  const label = changing ? 'Save new password' : mode === 'signUp' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in';

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {!backend ? <Text>Connect a staging Supabase project to sign in.</Text> : signedIn && session ? (
        <View style={styles.content}>
          <Text>Signed in as {session.user.email}</Text>
          <Link href="/my-listings" style={styles.link}>My listings</Link>
          <Link href="/blocked" style={styles.link}>Blocked accounts</Link>
          <Link href="/rules" style={styles.link}>Marketplace rules</Link>
          <Button title="Sign out" disabled={busy} onPress={() => authenticate('signOut')} />
          <Button title="Request account deletion" disabled={busy} onPress={requestDeletion} />
        </View>
      ) : (
        <>
          {!changing && <TextInput style={styles.input} accessibilityLabel="Email" placeholder="Email"
            autoCapitalize="none" keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} editable={!busy} />}
          {mode !== 'reset' && <TextInput style={styles.input} accessibilityLabel="Password" placeholder="Password"
            secureTextEntry autoComplete={changing || mode === 'signUp' ? 'new-password' : 'current-password'}
            value={password} onChangeText={setPassword} editable={!busy} />}
          <Button title={label} disabled={busy || (!changing && !email.trim()) || (mode !== 'reset' && !password)}
            onPress={() => authenticate(changing ? 'changePassword' : mode)} />
          {!changing && <>
            {mode === 'signIn' && <Button title="Create an account" disabled={busy} onPress={() => { setMode('signUp'); setPassword(''); setStatus(''); }} />}
            {mode === 'signIn' && <Button title="Forgot password?" disabled={busy} onPress={() => { setMode('reset'); setPassword(''); setStatus(''); }} />}
            {mode !== 'signIn' && <Button title="Back to sign in" disabled={busy} onPress={() => { setMode('signIn'); setPassword(''); setStatus(''); }} />}
          </>}
        </>
      )}
      {status ? <Text accessibilityRole="alert">{status}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 14, backgroundColor: '#fffcf0', flexGrow: 1 },
  input: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#a48d48', backgroundColor: 'white' },
  link: { fontWeight: '700', textDecorationLine: 'underline' },
});
