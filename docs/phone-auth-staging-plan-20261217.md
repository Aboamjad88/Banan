# Optional phone registration — Banana-Test only
Prepared 17 December 2026. No SMS provider configured, no message sent, no backend configuration or production changes, no signed build generated.

## Client behavior
- Email/password registration, sign-in and password recovery remain available.
- The native account screen offers separate phone signup and phone sign-in only if EXPO_PUBLIC_PHONE_AUTH_ENABLED=true, the Supabase URL exactly matches Banana-Test, and a valid public hCaptcha site key and HTTPS origin are configured. Set EXPO_PUBLIC_PHONE_CAPTCHA_SITE_KEY and EXPO_PUBLIC_PHONE_CAPTCHA_ORIGIN only after verifying the origin with the provider. Production builds reject the flag. The flag is a rollout guard, not a security boundary.
- Use a valid international number (Somalia country code +252 is suggested), a six-digit SMS code and a one-minute local retry cooldown. A short-lived in-memory retry guard also survives screen remounts. Supabase must enforce its own quotas and expiry.
- Signup requires explicit age/capacity declaration and Terms/Privacy acknowledgement before requesting any code. Sign-in passes shouldCreateUser=false. Signup metadata is self-attestation, not verification or a source of authorization.
- Existing authenticated, identity-bound database eligibility and marketplace-rules acceptance remain required for sensitive marketplace actions; phone signup does not write acceptance directly or change those gates.
- The embedded hCaptcha challenge supplies a single-use token to Supabase before each SMS request. The server must validate it. The web view blocks untrusted navigation and restricts content to hCaptcha domains. This integration has only been tested offline.
- Phone numbers and one-time codes are not persisted by this UI or copied into listings/profiles. Supabase necessarily stores the authenticated phone identifier and session. SMS delivery requires a third-party provider; the phone identifier is not intended for public disclosure.

## Activation gates (not approved or completed)
1. Confirm compatible provider coverage and sender/OTP requirements for Somali carriers; obtain quotes, budget cap and Harun's approval before paying for anything. Do not assume SMS delivery or pricing. Compare number-recycling/SIM-swap risks and account recovery when someone loses their number.
2. Keep Banana-Test phone auth disabled until authorized. Use isolated local Auth with fixed test OTPs or a verified provider sandbox first, never real customer numbers. The candidate signup trigger requires explicit age, capacity and notice declarations on new Auth rows. It has not been deployed. Test actual Supabase Auth signup with the candidate clients before rollout, including existing clients, administrative invitations and any enabled OAuth flows. Identity-bound marketplace acceptance remains mandatory.
3. Verify host-side SMS rate limits, short OTP expiry, verification attempt limits, CAPTCHA/bot protection compatible with React Native, provider geo restrictions, usage alerts and spending limits. The UI passes hCaptcha tokens, but no provider, origin, secret, or server settings have been configured or verified. Confirm Supabase enforces CAPTCHA on the actual SMS endpoint and test the widget on both devices before enabling it. Keep production disabled.
4. Verify with a dedicated temporary test phone: signup requires 18+ and terms; repeated/invalid/expired codes rejected; existing-account login does not create a new account; no new session without successful verification; email signup/reset unaffected; signed-out/ordinary-user access restrictions unchanged; account deletion and block/report/chat/listing behavior work with phone-only identity. Confirm public listings, profiles and customer-accessible APIs do not expose phone identifiers or reveal whether a number is registered through differing Auth responses (account enumeration); treat phone number recycling and SIM swaps as recovery risks. Confirm consent and data-minimization for support and moderators.
5. Review the privacy notice before real use (draft wording: "If you choose phone registration or sign-in, we use your phone number and account identifier for authentication and fraud prevention. A contracted SMS provider processes your number to deliver verification codes. A CAPTCHA provider may process device and network information to prevent abuse. Your phone number is not displayed to other marketplace users. Contact support if you lose access to the number." Verify actual provider processing/retention and update store data declarations.) Do not silently change the current approved notice version.
6. Verify an updated signed Android and iOS staging build with physical devices. Only after owner approval of provider cost, revised privacy notice, security tests and release plan should a separate reviewed change allow production activation.

## Sources
- https://supabase.com/docs/guides/auth/auth-captcha
- https://docs.expo.dev/versions/v58.0.0/sdk/webview/
- https://supabase.com/docs/guides/auth/phone-login
- https://supabase.com/docs/guides/auth/rate-limits
- https://supabase.com/docs/reference/javascript/auth-signinwithotp
- https://supabase.com/docs/reference/javascript/auth-verifyotp
