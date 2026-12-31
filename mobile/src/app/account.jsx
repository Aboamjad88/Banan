import { t, useLanguage } from '../language';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { BananaButton as Button } from '../BananaButton';
import * as Linking from 'expo-linking';
import { CryptoDigestAlgorithm, CryptoEncoding, digestStringAsync, randomUUID } from 'expo-crypto';
import { Link, router, useFocusEffect } from 'expo-router';
import { mayShowModeratorLink } from '../moderatorAccess';
import { backend, backendUrl, cities, createAppleAuthClient, createDeletionRequestClient } from '../backend';
import { submitVerifiedDeletionRequest } from '../accountDeletion';
import { useSession } from '../useSession';
import { registrationAcceptance, TERMS_VERSION } from '../registrationEligibility';
import * as AppleAuthentication from 'expo-apple-authentication';
import { appleAuthEnabled, completeAppleSignIn, appleAuthFeedback } from '../appleAuth';
import { accountAuthFailureMessage, RESET_REQUEST_NOTICE, CONFIRMATION_REQUEST_NOTICE, EMAIL_LINK_NOTICE, PASSWORD_HINT, EMAIL_RETRY_SECONDS, emailRetrySeconds, validateAccountInput, emailLinkFlowOptions } from '../accountAuthFeedback';
import { phoneAuthEnabled } from '../phoneAuth';
import { LanguageSelector } from '../LanguageSelector';
import { ProfilePictureEditor } from '../ProfilePictureEditor';
import { PhoneAuth } from '../PhoneAuth';
import { pushEnabled } from '../pushSettings';

const emailRedirect = Linking.createURL('account');

export default function Account() {
  const language = useLanguage();
  const session = useSession();
  const url = Linking.useURL();
  const seenCode = useRef('');
  const pending = useRef(false);
  const currentAccountId = useRef(session?.user.id ?? null);
  useEffect(() => { currentAccountId.current = session?.user.id ?? null; }, [session?.user.id]);
  const [deletionNotice, setDeletionNotice] = useState(/** @type {{userId: string, message: string}|null} */ (null));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  // Reveal only on deliberate user action; never carry this across screens or app backgrounding.
  useFocusEffect(useCallback(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') setPasswordVisible(false);
    });
    return () => { listener.remove(); setPasswordVisible(false); };
  }, []));
  const [mode, setMode] = useState('welcome');
  const [phoneMode, setPhoneMode] = useState(/** @type {import('../phoneAuth').PhoneIntent|null} */ (null));
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [phoneAvailable, setPhoneAvailable] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const applePending = useRef(false);
  const emailExchangePending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  // One local cooldown for email-sending actions on this screen; the backend
  // still enforces its own limits, including across devices and app restarts.
  const emailRetryAt = useRef(0);
  const [retrySeconds, setRetrySeconds] = useState(0);
  const retryActive = retrySeconds > 0;
  useEffect(() => {
    if (!retryActive) return;
    const timer = setInterval(() => setRetrySeconds(emailRetrySeconds(emailRetryAt.current, Date.now())), 1000);
    return () => clearInterval(timer);
  }, [retryActive]);

  useEffect(() => {
    let active = true;
    void phoneAuthEnabled(process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED, backendUrl,
      process.env.EXPO_PUBLIC_PHONE_CAPTCHA_SITE_KEY, process.env.EXPO_PUBLIC_PHONE_CAPTCHA_ORIGIN,
      value => digestStringAsync(CryptoDigestAlgorithm.SHA256, value, { encoding: CryptoEncoding.HEX }))
      .then(enabled => { if (active) setPhoneAvailable(enabled); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void appleAuthEnabled(process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED, backendUrl, Platform.OS,
      value => digestStringAsync(CryptoDigestAlgorithm.SHA256, value, { encoding: CryptoEncoding.HEX }),
      AppleAuthentication.isAvailableAsync)
      .then(enabled => { if (active) setAppleAvailable(enabled); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    // Process an incoming external link on the next turn; cancel a queued link
    // if a newer URL replaces it before processing begins.
    const timer = setTimeout(() => {
      const client = backend;
      if (!client || !url || applePending.current) return;
      const parsed = Linking.parse(url);
      const code = parsed.queryParams?.code;
      if (parsed.path !== 'account' && parsed.hostname !== 'account') return;
      if (typeof code !== 'string' || !code) {
        if (parsed.queryParams?.error || parsed.queryParams?.error_code) setStatus(EMAIL_LINK_NOTICE);
        return;
      }
      const flowOptions = emailLinkFlowOptions(parsed.queryParams?.sb_flow_id);
      if (flowOptions === null) { setStatus(EMAIL_LINK_NOTICE); return; }
      if (code === seenCode.current) return;
      if (emailExchangePending.current) return;
      emailExchangePending.current = true;
      seenCode.current = code;
      setPasswordVisible(false);
      setPassword('');
      let recovery = false;
      const { data: listener } = client.auth.onAuthStateChange(event => {
        if (event === 'PASSWORD_RECOVERY') recovery = true;
      });
      client.auth.exchangeCodeForSession(code, flowOptions).then(({ error }) => {
        if (error) setStatus(EMAIL_LINK_NOTICE);
        else if (recovery) {
          setPhoneMode(null);
          setMode('changePassword');
          setStatus('Set a new password.');
        } else {
          setMode('signIn');
          setStatus('Email confirmed.');
        }
      }).catch(() => setStatus(EMAIL_LINK_NOTICE))
        .finally(() => { emailExchangePending.current = false; listener.subscription.unsubscribe(); });
    }, 0);
    return () => clearTimeout(timer);
  }, [url]);

  /** @param {string} action */
  async function authenticate(action) {
    if (pending.current || emailExchangePending.current || !backend) return;
    const invalid = validateAccountInput(action, email, password);
    if (invalid) { setStatus(invalid); return; }
    const sendingEmail = ['signUp', 'reset', 'resend'].includes(action);
    if (sendingEmail && emailRetrySeconds(emailRetryAt.current, Date.now()) > 0) {
      setStatus('Please wait before requesting another email.');
      return;
    }
    pending.current = true;
    setPasswordVisible(false);
    setBusy(true);
    setStatus('');
    try {
      if (action === 'signOut') {
        // Revocation is also backed by the server's session foreign key.
        if (pushEnabled) { try { await backend.rpc('banana_push_set_device', { p_enabled: false }); } catch {} }
        const { error } = await backend.auth.signOut({ scope: 'local' });
        if (error) throw error;
        setPhoneMode(null);
        setMode('signIn');
      } else if (action === 'reset') {
        emailRetryAt.current = Date.now() + EMAIL_RETRY_SECONDS * 1000;
        setRetrySeconds(EMAIL_RETRY_SECONDS);
        const { error } = await backend.auth.resetPasswordForEmail(email.trim(), { redirectTo: emailRedirect });
        if (error) throw error;
        setStatus(RESET_REQUEST_NOTICE);
      } else if (action === 'resend') {
        emailRetryAt.current = Date.now() + EMAIL_RETRY_SECONDS * 1000;
        setRetrySeconds(EMAIL_RETRY_SECONDS);
        const { error } = await backend.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: emailRedirect } });
        if (error) throw error;
        setStatus(CONFIRMATION_REQUEST_NOTICE);
      } else if (action === 'changePassword') {
        const { error } = await backend.auth.updateUser({ password });
        if (error) throw error;
        setMode('signIn');
        setStatus('Password updated.');
      } else if (action === 'signUp') {
        const acceptance = registrationAcceptance(legalAccepted);
        if (!acceptance) {
          setStatus('Confirm that you meet the age and legal-capacity requirement and accept the Terms of Service.');
          return;
        }
        emailRetryAt.current = Date.now() + EMAIL_RETRY_SECONDS * 1000;
        setRetrySeconds(EMAIL_RETRY_SECONDS);
        const { data, error } = await backend.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: emailRedirect, data: acceptance } });
        if (error) throw error;
        setMode(data.session ? 'signIn' : 'confirmEmail');
        setLegalAccepted(false);
        if (!data.session) setStatus(CONFIRMATION_REQUEST_NOTICE);
      } else {
        const { error } = await backend.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      setPassword('');
    } catch (error) {
      setStatus(accountAuthFailureMessage(action, error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function authenticateApple() {
    const client = backend;
    if (!client || !appleAvailable || !legalAccepted || pending.current || emailExchangePending.current || session) return;
    applePending.current = true;
    pending.current = true;
    setBusy(true);
    setStatus('');
    try {
      await completeAppleSignIn({
        enabled: appleAvailable,
        accepted: legalAccepted,
        version: TERMS_VERSION,
        random: randomUUID,
        hash: value => digestStringAsync(CryptoDigestAlgorithm.SHA256, value, { encoding: CryptoEncoding.HEX }),
        authorize: options => AppleAuthentication.signInAsync({
          ...options, requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
        }),
        prepare: async body => {
          const { data, error } = await client.functions.invoke('apple-signup-preparation', { body });
          if (error || !data || typeof data.userId !== 'string') throw new Error('Apple preparation unavailable');
          return {userId: data.userId};
        },
        auth: client.auth,
        isolatedAuth: createAppleAuthClient().auth,
      });
      setMode('signIn');
      setLegalAccepted(false);
    } catch (error) {
      setStatus(appleAuthFeedback(error));
    } finally {
      applePending.current = false;
      pending.current = false;
      setBusy(false);
    }
  }

  function requestDeletion() {
    const client = backend;
    const confirmedUserId = session?.user.id;
    if (!client || !confirmedUserId || pending.current) return;
    pending.current = true;
    setBusy(true);
    setDeletionNotice(null);
    let submitted = false;
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      pending.current = false;
      setBusy(false);
    }
    function cancel() {
      if (!submitted) close();
    }
    Alert.alert('Request account deletion?',
      'This requests deletion of your account and associated data. Our target is within 30 days after the request is verified and approved.', [
      { text: 'Cancel', style: 'cancel', onPress: cancel },
      { text: 'Request deletion', style: 'destructive', onPress: async () => {
        if (closed || submitted) return;
        submitted = true;
        try {
          await submitVerifiedDeletionRequest(client, createDeletionRequestClient, confirmedUserId, () => currentAccountId.current);
          if (currentAccountId.current === confirmedUserId) {
            setDeletionNotice({ userId: confirmedUserId, message: 'Deletion request received. Your account remains available during processing. Our target is within 30 days after verification and approval. Contact support for an update.' });
          }
        } catch {
          if (currentAccountId.current === confirmedUserId) {
            setDeletionNotice({ userId: confirmedUserId, message: 'Could not confirm the deletion request. Try again while signed in to this account.' });
          }
        } finally {
          close();
        }
      } },
    ], { cancelable: true, onDismiss: cancel });
  }

  const changing = mode === 'changePassword' && Boolean(session);
  const signedIn = Boolean(session) && !changing;
  /** @param {string} nextMode */
  function chooseAccess(nextMode) {
    setMode(nextMode);
    setPhoneMode(null);
    setLegalAccepted(false);
    setPassword('');
    setPasswordVisible(false);
    setStatus('');
  }
  function browseWithoutAccount() {
    chooseAccess('welcome');
    router.replace('/');
  }
  const label = changing ? 'Save new password' : mode === 'signUp' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in';

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <LanguageSelector />
      {!backend ? <Text>Connect a staging Supabase project to sign in.</Text> : signedIn && session ? (
        <View style={styles.accountBody}>
          <Text style={styles.heading}>{t("My account")}</Text>
          <Text style={styles.muted}>{session.user.app_metadata?.provider === 'apple' ? t('Signed in with Apple') : session.user.email ? 'Signed in as ' + session.user.email : 'Signed in with phone number'}</Text>
          <SellerProfile key={session.user.id} userId={session.user.id} />
          <View style={styles.menu}>
            <AccountRow title={t("My listings")} icon={{ ios: "tag", android: "sell", web: "sell" }} onPress={() => router.push("/my-listings")} />
            <AccountRow title={t("Saved listings")} icon={{ ios: "heart", android: "favorite_border", web: "favorite_border" }} onPress={() => router.push("/saved")} />
            {pushEnabled ? <AccountRow title={language === "so" ? "Ogeysiisyada" : "Notifications"} icon={{ ios: "bell", android: "notifications", web: "notifications" }} onPress={() => router.push("/notifications")} /> : null}
            <ModeratorLink key={session.user.id} />
            <AccountRow title={t("Blocked accounts")} icon={{ ios: "hand.raised", android: "block", web: "block" }} onPress={() => router.push("/blocked")} />
            <AccountRow title={t("Marketplace rules")} icon={{ ios: "doc.text", android: "description", web: "description" }} onPress={() => router.push("/rules")} />
          </View>
          <Button title={t("Sign out")} disabled={busy} onPress={() => authenticate('signOut')} />
          <Button variant="danger" title={t("Request account deletion")} disabled={busy} onPress={requestDeletion} />
          {deletionNotice?.userId === session.user.id ? <Text accessibilityRole="alert">{deletionNotice.message}</Text> : null}
        </View>
      ) : mode === 'welcome' && !changing ? (
        <>
          <Text style={styles.heading}>{t("Welcome to Banana")}</Text>
          <Text style={styles.muted}>{t("Browse without an account. Sign in to sell or message someone.")}</Text>
          <Button variant="primary" title={t("Browse as guest")} disabled={busy} onPress={browseWithoutAccount} />
          {phoneAvailable && <Button title={t("Continue with phone number")} disabled={busy} onPress={() => chooseAccess('phoneChoose')} />}
          <Button title={t("Create an account")} disabled={busy} onPress={() => chooseAccess('signUp')} />
          <Button title={t("Sign in")} disabled={busy} onPress={() => chooseAccess('signIn')} />
          {appleAvailable && <Button title={t("Use your Apple Account")} disabled={busy} onPress={() => chooseAccess('apple')} />}
        </>
      ) : mode === 'confirmEmail' && !changing ? (
        <>
          <Text style={styles.heading}>{t("Check your email")}</Text>
          <Text style={styles.muted}>{t("If you receive a confirmation email, tap Confirm email address to finish signing up.")}</Text>
          <Text selectable style={styles.muted}>{email.trim()}</Text>
          <Button variant="primary" title={t("Browse as guest")} disabled={busy} onPress={browseWithoutAccount} />
          <Button title={t("I confirmed my email — sign in")} disabled={busy} onPress={() => chooseAccess('signIn')} />
          <Button title={t("Resend confirmation email")} disabled={busy || retrySeconds > 0} onPress={() => authenticate('resend')} />
          {retrySeconds > 0 && <Text style={styles.muted}>{t("Wait before requesting another email:")} {retrySeconds}s</Text>}
          <Button title={t("Use a different email")} disabled={busy} onPress={() => chooseAccess('signUp')} />
        </>
      ) : mode === 'phoneChoose' && phoneAvailable && !phoneMode && !changing ? (
        <>
          <Text style={styles.heading}>{t("Continue with phone number")}</Text>
          <Button variant="primary" title={t("Sign up with phone number")} disabled={busy}
            onPress={() => { setPhoneMode('signUp'); setLegalAccepted(false); setStatus(''); }} />
          <Button title={t("Sign in with phone number")} disabled={busy}
            onPress={() => { setPhoneMode('signIn'); setStatus(''); }} />
          <Button title={t("Back to welcome")} disabled={busy} onPress={() => chooseAccess('welcome')} />
        </>
      ) : appleAvailable && mode === 'apple' && !changing ? (
        <>
          <Text style={styles.heading}>{t("Use your Apple Account")}</Text>
          <Text style={styles.muted}>{t("You can continue without typing an email or Banana password. Apple may let you hide your email.")}</Text>
          <Pressable style={styles.consent} accessibilityRole="checkbox" accessibilityState={{ checked: legalAccepted, disabled: busy }}
            onPress={() => setLegalAccepted(value => !value)} disabled={busy}>
            <Text style={styles.check}>{legalAccepted ? '☑' : '☐'}</Text>
            <Text style={styles.consentText}>{t("I confirm I am at least 18 and legally able to accept these terms where I live. If local law requires a higher age, I meet it. I agree to the Terms of Service and acknowledge the Privacy Policy.")}</Text>
          </Pressable>
          <View style={styles.legalLinks}>
            <Link href="/terms" style={styles.link}>{t("Terms of Service")}</Link>
            <Link href="/privacy" style={styles.link}>{t("Privacy Policy")}</Link>
          </View>
          {busy ? <Text accessibilityRole="alert">{t("Signing in…")}</Text> : legalAccepted ?
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={8} style={{ width: '100%', height: 48 }}
              onPress={() => void authenticateApple()} />
            : <Text style={styles.muted}>{t("Confirm your eligibility and accept the terms to continue.")}</Text>}
          <Button title={t("Back to welcome")} disabled={busy} onPress={() => chooseAccess('welcome')} />
        </>
      ) : phoneAvailable && phoneMode && !changing ? (
        <PhoneAuth key={phoneMode} auth={backend.auth} enabled={phoneAvailable} intent={phoneMode}
          onCancel={() => chooseAccess('welcome')}
          onVerified={() => { setPhoneMode(null); setMode('signIn'); setLegalAccepted(false); setStatus('Signed in.'); }} />
      ) : (
        <>
          <Text style={styles.heading}>{changing ? t("New password") : mode === "signUp" ? t("Join Banana") : mode === "reset" ? t("Reset password") : t("Welcome to Banana")}</Text>
          {!changing && <TextInput style={styles.input} accessibilityLabel={t("Email")} placeholder={t("Email")}
            autoCapitalize="none" autoCorrect={false} spellCheck={false} keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} editable={!busy} />}
          {mode !== 'reset' && <View style={styles.passwordRow}>
            <TextInput style={[styles.input, styles.passwordInput]} accessibilityLabel={t("Password")} placeholder={t("Password")}
              secureTextEntry={!passwordVisible || busy} autoComplete={changing || mode === 'signUp' ? 'new-password' : 'current-password'}
              autoCapitalize="none" autoCorrect={false} spellCheck={false}
              value={password} onChangeText={value => { setPassword(value); if (!value) setPasswordVisible(false); }} editable={!busy} />
            <Pressable style={styles.passwordToggle} accessibilityRole="button"
              accessibilityLabel={t(passwordVisible ? 'Hide password' : 'Show password')}
              accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => setPasswordVisible(value => !value)}>
              <SymbolView name={passwordVisible ? { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' } : { ios: 'eye', android: 'visibility', web: 'visibility' }} size={22} tintColor="#184b35" />
              <Text style={styles.passwordToggleText}>{t(passwordVisible ? 'Hide' : 'Show')}</Text>
            </Pressable>
          </View>}
          {(changing || mode === 'signUp') && <Text style={styles.muted}>{t(PASSWORD_HINT)}</Text>}
          {mode === 'signUp' && <>
            <Pressable style={styles.consent} accessibilityRole="checkbox" accessibilityState={{ checked: legalAccepted }}
              onPress={() => setLegalAccepted(value => !value)} disabled={busy}>
              <Text style={styles.check}>{legalAccepted ? '☑' : '☐'}</Text>
              <Text style={styles.consentText}>{t("I confirm I am at least 18 and legally able to accept these terms where I live. If local law requires a higher age, I meet it. I agree to the Terms of Service and acknowledge the Privacy Policy.")}</Text>
            </Pressable>
            <View style={styles.legalLinks}>
              <Link href="/terms" style={styles.link}>{t("Terms of Service")}</Link>
              <Link href="/privacy" style={styles.link}>{t("Privacy Policy")}</Link>
            </View>
          </>}
          <Button variant="primary" title={t(label)} disabled={busy || (retrySeconds > 0 && (mode === 'signUp' || mode === 'reset')) || (!changing && !email.trim()) || (mode !== 'reset' && !password) || (mode === 'signUp' && !legalAccepted)}
            onPress={() => authenticate(changing ? 'changePassword' : mode)} />
          {!changing && <>
            {mode === 'signIn' && <Button title={t("Create an account")} disabled={busy} onPress={() => { setMode('signUp'); setLegalAccepted(false); setPassword(''); setPasswordVisible(false); setStatus(''); }} />}
            {mode === 'signIn' && email.trim() && <Button title={t("Resend confirmation email")} disabled={busy || !email.trim() || retrySeconds > 0}
              onPress={() => authenticate('resend')} />}
            {retrySeconds > 0 && <Text style={styles.muted}>{t("Wait before requesting another email:")} {retrySeconds}s</Text>}
            {mode === 'signIn' && <Button title={t("Forgot password?")} disabled={busy} onPress={() => { setMode('reset'); setPassword(''); setPasswordVisible(false); setStatus(''); }} />}
            {mode === 'reset' ? <Button title={t("Back to sign in")} disabled={busy} onPress={() => chooseAccess('signIn')} /> :
              <Button title={t("Back to welcome")} disabled={busy} onPress={() => chooseAccess('welcome')} />}
          </>}
        </>
      )}
      {status ? <Text accessibilityRole="alert">{t(status)}</Text> : null}
      <Button title={t("Help & support")} disabled={busy} onPress={() => router.push('/support')} />
    </ScrollView>
  );
}

// Check the existing server-authorized queue; never trust profile metadata or
// expose report content in the account screen. The dashboard retains its own checks.
function ModeratorLink() {
  useLanguage();
  const [allowed, setAllowed] = useState(false);
  useFocusEffect(useCallback(() => {
    const client = backend;
    if (!client) return;
    let generation = 0;
    let focused = true;
    const update = (/** @type {string|null} */ state) => {
      const version = ++generation;
      setAllowed(false);
      if (state !== 'active') return;
      void mayShowModeratorLink(client).then(result => {
        if (focused && version === generation) setAllowed(result);
      });
    };
    update(AppState.currentState ?? null);
    const listener = AppState.addEventListener('change', update);
    return () => {
      focused = false;
      generation++;
      listener.remove();
      setAllowed(false);
    };
  }, []));
  return allowed ? <Link href="/moderation" style={styles.menuLink}>{t("Moderator dashboard")}</Link> : null;
}

/** @param {{title: string, icon: import('react').ComponentProps<typeof SymbolView>['name'], onPress: () => void}} props */
function AccountRow({ title, icon, onPress }) {
  useLanguage();
  return <Pressable style={styles.menuRow} accessibilityRole="link" onPress={onPress}>
    <SymbolView name={icon} size={22} tintColor="#184b35" />
    <Text style={styles.menuText}>{t(title)}</Text>
    <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor="#806e3d" />
  </Pressable>;
}

/** @param {{userId: string}} props */
function SellerProfile({ userId }) {
  useLanguage();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('Bosaso');
  const [state, setState] = useState('loading');
  const [notice, setNotice] = useState('');
  const [request, setRequest] = useState(0);
  const saving = useRef(false);

  useEffect(() => {
    const client = backend;
    if (!client) return;
    let active = true;
    client.from('profiles').select('name,city').eq('id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) { setState('error'); return; }
        if (data) {
          setName(data.name);
          setCity(cities.includes(data.city) ? data.city : 'Bosaso');
          setEditing(false);
        } else {
          setEditing(true);
        }
        setState('ready');
      }, () => { if (active) setState('error'); });
    return () => { active = false; };
  }, [userId, request]);

  async function save() {
    const client = backend;
    const displayName = name.trim();
    if (!client || saving.current || state !== 'ready' || displayName.length < 2) return;
    saving.current = true;
    setState('saving');
    setNotice('');
    try {
      const { data, error } = await client.from('profiles')
        .upsert({ id: userId, name: displayName, city }, { onConflict: 'id' }).select('id').single();
      if (error || data?.id !== userId) throw error || new Error('Profile save not confirmed');
      setName(displayName);
      setEditing(false);
      setNotice('Seller profile saved.');
    } catch {
      setNotice('Could not save your seller profile. Try again.');
    } finally {
      saving.current = false;
      setState('ready');
    }
  }

  return <View style={styles.profile}>
    {state === 'loading' ? <Text>{t("Loading profile…")}</Text> : state === 'error' ?
      <Button title={t("Could not load profile. Retry")} onPress={() => { setState('loading'); setRequest(value => value + 1); }} /> : !editing ? <>
        <View style={styles.profileHeader}>
          
          <View style={styles.profileCopy}><Text style={styles.sectionTitle}>{name}</Text><Text style={styles.muted}>{city} · Seller profile</Text></View>
        </View>
        <ProfilePictureEditor userId={userId} name={name} />
        <Button title={t("Edit seller profile")} onPress={() => { setEditing(true); setNotice(''); }} />
      </> : <>
        <Text style={styles.sectionTitle}>{t("Public seller profile")}</Text>
        <TextInput style={styles.input} accessibilityLabel={t("Public seller name")} placeholder={t("Display name")}
          value={name} onChangeText={setName} maxLength={60} editable={state === 'ready'} />
        <Text>{t("City")}</Text>
        <View style={styles.cities}>
          {cities.map(value => <Button key={value} selected={value === city} title={value === city ? value + ' ✓' : value}
            onPress={() => setCity(value)} disabled={state !== 'ready'} />)}
        </View>
        <Button variant="primary" title={t("Save seller profile")} onPress={save} disabled={state !== 'ready' || name.trim().length < 2} />
      </>}
    {notice ? <Text accessibilityRole="alert">{t(notice)}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 14, backgroundColor: '#f7f8f5', flexGrow: 1 },
  input: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#bac9be', backgroundColor: 'white' },
  passwordRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  passwordInput: { flex: 1, minWidth: 0, minHeight: 48 },
  passwordToggle: { minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 8, borderColor: '#bac9be', backgroundColor: '#fff', paddingHorizontal: 8, paddingVertical: 4 },
  passwordToggleText: { color: '#184b35', fontWeight: '600', fontSize: 12 },
  accountBody: { gap: 12 },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#ffd21f', alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 26, fontWeight: '800', color: '#173b2b' },
  profileCopy: { flex: 1, minWidth: 0, gap: 4 },
  menu: { borderRadius: 16, borderWidth: 1, borderColor: '#dce3dd', backgroundColor: 'white', paddingHorizontal: 14 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 12 },
  menuText: { flex: 1, color: '#173b2b', fontSize: 16, fontWeight: '600' },
  menuLink: { color: '#184b35', fontWeight: '700', paddingVertical: 14, minHeight: 48 },
  heading: { fontSize: 26, fontWeight: '800', color: '#173b2b' },
  muted: { color: '#5b665d', fontSize: 14 },
  sectionTitle: { fontWeight: '800', fontSize: 18, color: '#173b2b' },
  profile: { gap: 12, backgroundColor: '#fff', borderColor: '#dce3dd', borderWidth: 1, borderRadius: 16, padding: 14 },
  cities: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  consentText: { flex: 1, flexShrink: 1, minWidth: 0 },
  check: { fontSize: 22, lineHeight: 26 },
  legalLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  link: { color: '#184b35', fontWeight: '700', textDecorationLine: 'underline', paddingVertical: 8 },
});
