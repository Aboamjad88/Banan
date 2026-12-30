# Banana Easy Access — verified phone plus password
Status: **offline, disabled candidate only.** Existing Build 36, live settings and customers are unchanged.

## Customer experience proposed by owner
1. Select an international calling code and enter a phone number, without email.
2. Choose a password, accept the current 18+ eligibility/terms/privacy notice, and verify ownership with one SMS.
3. On ordinary later logins, use the phone number and password; no SMS on the normal password API path. Keep existing email and Apple login routes.
4. Before changing or losing a number, establish an independent recovery method. A legitimate number change requires recent password re-authentication and successful confirmation of the new number; keep the account UUID, listings, chats, and profile unchanged. No access based solely on possession of a recycled SIM.

## Candidate scope and limitations
The isolated review module builds requests for documented Supabase phone/password signup, SMS verification and password sign-in. It reuses the existing international normalization, CAPTCHA input, signup attestation and request throttle; requires matching provider-confirmed phone and identity; rejects unintended auto-confirmation and never falls back to SMS at login. All tests use fictional numbers and mock providers. This module is intentionally outside the mobile bundle and is NOT an activation or proof of real delivery. No SMTP, SMS, API credential, test OTP, app auth setting, or signed build changed.

The offline signup candidate retains the prior security-review minimum of 15 characters for password-only authentication (and rejects more than 72 UTF-8 bytes, pending provider compatibility checks). The existing Banana-Test password configuration is six characters; this work does not change it. A short six-character password alone is not selected here; review a secure alternative with an independent factor and owner acceptance before choosing the final policy. Existing accounts are unaffected.

## Mandatory server gates before any real account registration
- Supabase's native phone provider may also expose passwordless endpoints and verification; merely hiding the OTP-login button does not prevent account takeover from a recycled number. Require a real provider test for direct OTP requests, repeated/unconfirmed signup, pre-registration collisions (including attacker-chosen passwords), existing-account enumeration, password resets, number reassignment, code replay and simultaneous requests. Do not enable phone confirmation bypass or auto-confirmation.
- Signed SMS hook must validate the webhook signature and replay window; obtain actual private account and reservation state, not mutable user metadata. Authorize only initial registration for an unconfirmed exact phone with an atomic, expiring per-account/per-number/per-network/global rate and budget reservation. No actual sending until explicit budget and provider route approval. Reject code-only access for confirmed accounts, including bypass paths; require an independently protected recovery path. The pure candidate predicate is not a hook or a durable store, and cannot demonstrate actual provider behavior.
- Before handset acceptance, verify no real SMS in the isolated test environment, exact staging identity, no test-number override in production, no secret leakage, no phone in public profiles or logs, no cross-account access, and verified existing 18+/consent enforcement. Use non-persisting test clients; prove pending/unverified accounts cannot acquire marketplace access before enrollment. Confirm the provider's phone value and session/identity semantics. Verify secure session invalidation after recovery or number change.
- Reuse the previous independent recovery credential review (high-entropy, private, single-use, rotation, throttling); do not implement SMS-only account recovery. Test actual provider atomicity, old-session revocation, recovery without the old number, new-number ownership, collisions and concurrent attempts. If native provider cannot safely prevent passwordless bypass, stop and select a supported alternative before enabling.
- Activate no actual provider without owner-approved costs and verified availability. Golis Dhambaal advertises a prepaid USD 10 domestic plan: 1,000 Golis or about 666 non-Golis Somali messages, three-month validity. Other countries need a separately verified international route/budget; the country picker is not a delivery guarantee. Provider pricing/coverage and sender approval must be checked before purchase. Do not send live messages without authorization.
- Review English/Somali UI and privacy wording for verified number and SMS processor, then stage actual two-account testing. Reuse existing onboarding and avoid duplicate builds. No public submission, production settings, merge, or release without separate approval.

## References
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook
- https://supabase.com/docs/guides/auth/phone-login/update-phone-number
- https://supabase.com/docs/guides/auth/testing-auth-flows
- https://dhambaal.golis.so/
