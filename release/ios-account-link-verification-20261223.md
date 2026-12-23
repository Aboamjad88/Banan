# iPhone account link verification

The development app now checks the callback against its generated account URL,
handles expired-link errors without displaying provider details, and shares each
one-time code exchange across Account screen remounts.

## Local results

- 545 JavaScript tests passed, including link validation and exchange tests.
- TypeScript and Expo lint passed.
- An offline Supabase SDK test with a fake HTTP transport passed confirmation and
  password-recovery exchanges.

The iOS staging export was checked separately. Real email delivery, the hosted
redirect allowlist and the signed iPhone callback still need verification. PKCE
links require the verifier retained on the device that started the flow. No hosted
settings, production service or TestFlight build were changed.
