# Easy Access: no-email/no-SMS registration candidate

Status: **offline security candidate; not a live sign-in method**.

Owner goal: a customer who does not use email can create a Banana account, sign in without paying for SMS, and keep the same account even if their phone number changes. Existing email accounts, account IDs, listings, messages, account deletion, moderation and visitor read-only restrictions must remain intact.

## Proposed user experience

- Choose a private Banana username (4–24 letters, digits or underscores, starting with a letter). It is not the public seller name. It is never treated as proof of ownership of a phone number.
- Choose a password. Single-factor passwords use a 15-character minimum, accept spaces and Unicode, and must pass a common/compromised-password check. NIST SP 800-63B-4 recommends 15 characters for passwords alone or at least 8 when used with independent MFA; a six-character password alone is not the proposed policy. Do not change the current server's minimum until an approved security configuration supports it.
- Save a private one-time recovery credential (128 bits of random entropy, shown in groups). A recovery operation requires it, updates the password, invalidates the old credential, and supplies a replacement. A lost phone number alone cannot authorize recovery. If both password and recovery credential are lost, support must not bypass ownership checks.
- No email/SMS is needed in the local candidate. In production this requires a supported account provider, durable controls, client UI and approval.

## Why it is not wired into the app yet

The current Supabase password API uses either an email or a phone number, not a standalone username. The experimental passkey API needs an existing confirmed account. A new phone number must be verified by an SMS channel before it represents an owned number; a recycled number is not a safe sole recovery factor. We must not create fake user email addresses, auto-confirm unverified phone numbers, let anonymous sessions inherit marketplace privileges, or mint our own tokens from the client.

The branch includes an isolated review module and test-only provider adapter. It demonstrates registration, password verification, immutable account ID, private HMAC recovery digest bound to that ID, atomic compare-and-swap recovery, rotation, generic failures and denied rate-limit behavior. It does **not** create Supabase accounts or sessions, deploy an endpoint, implement a production password store, or demonstrate real provider atomicity. A successful test fixture is not a real account or a proof that a distributed rate limiter or provider exists.

## Gates before activation in Banana-Test

1. Select an identity-provider architecture that supports a username-only account while preserving the UUID and existing Supabase authorization model. Verify cost and actual supported account lifecycle. This decision cannot be simulated by inventing fake contact identities. Existing Apple/Google sign-in is a separate no-email-entry alternative and needs explicit configuration if selected.
2. Implement a private server adapter, supported provider password checks, compromised-password checks, durable per-user/per-network/global throttles, bounded request sizes, CAPTCHA/abuse protections, generic failure responses, and log redaction. No public service-role key or recovery digest; server secrets must be generated and stored securely. Do not expose the adapter or its credentials in the mobile bundle.
3. Prove creation and uniqueness, one-time recovery and rotation, old-session revocation, recovery failure/partial-write handling, concurrent claims, timing/identity enumeration, and safe deletion on the **actual** provider. A provider that cannot make reset+rotation+session revocation fail closed needs a reviewed durable protocol, not the in-memory test adapter.
4. Update English/Somali registration and recovery UI, privacy declaration and support instructions. Keep existing email and guest experiences available. Do not add an unverified phone field as a login or recovery identity.
5. In isolated Banana-Test, test two accounts and confirm no cross-account access to listings, messages, photos, saved items or moderator privileges; confirm server-side eligibility and rules. Verify no real SMS, no mandatory provider charge, and no production credentials. Require a real iPhone device test before release.

No production changes, migrations, deployments, purchases, signed builds, submissions, merges, or public release from this candidate. Production build interlock remains in place.

References:
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/auth/passkeys
- https://pages.nist.gov/800-63-4/sp800-63b.html
