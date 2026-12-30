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

## Free next-stage acceptance procedure (prepared; not executed)
The manual SDK review `release/easy-access-auth-candidate/phone-password-sdk-review.mjs` was run against the installed Auth SDK 2.120.0 with an intercepted fetch, fictional numbers, and no network; all five tests passed. Normal login serialized to the password grant only; signup serialized to the signup endpoint with SMS channel, then the verify endpoint. Failed password authentication did not call OTP; an unexpected auto-confirmed signup session was cleared. This proves client serialization/session handling only, not provider security. The separate existing 14 recovery-candidate local tests also passed; they do not prove the real phone-account recovery backend. CI 52766047530 passed 608/608 JS tests and all other existing regression checks before this manual review file was added.

For actual provider acceptance without SMS charges:
- Obtain explicit authorization to temporarily configure Banana-Test only. Snapshot the non-secret settings and baseline counts of users and identities; do not touch production, existing accounts, email, Apple login, or any paid credentials.
- Verify official Supabase hosted test-number support and whether a deliberately non-delivering placeholder provider is allowed. Stop if the dashboard requires real provider credentials, a payment, a broader permission, or disabling phone confirmation/CAPTCHA. Do not send any SMS. Test phone fixtures must be clearly reserved fictional numbers, unique to this run, with randomly generated private codes and short explicit expiry. Never publish or log codes.
- Prove a fixture account cannot log in before initial confirmation, that normal password login works afterward with no new OTP request, and that a wrong password never triggers delivery. Test direct OTP endpoints separately to prove that a recycled number does not gain access; if the native provider cannot enforce the policy, keep the feature disabled. The existing reviewed candidate is not yet wired to live SDK session state.
- Before implementing recovery, test independent recovery enrollment, identity-bound proof and rotation, and provider-side old-session revocation using only fictional accounts. Test that a phone change requires recent authenticated password confirmation plus new number ownership, retains the original UUID, and never uses the old number alone to recover. Confirm old identifiers cannot authenticate and no cross-account access is possible. Direct API authorization must be tested, not merely UI button visibility.
- Restore the exact prior Phone settings, remove all test-number overrides, invalidate test sessions, and clean up only the fictional accounts created for this test (requires explicit test/cleanup authorization). Recheck provider disabled, email and Apple settings unchanged, and pre-existing account count/identities unchanged. Record observed pass/fail and stop at any unexpected result.
- No new signed build is necessary for these API-level tests. No live user registration or international SMS coverage is claimed. Only after the actual security checks and separately authorized delivery budget is the phone registration UI eligible for a private device build.

## Hosted test result and remaining server gate
The owner-approved temporary Banana-Test hosted test used only reserved fictional
numbers, fixed test codes and non-delivering placeholder credentials. Signup
correctly required confirmation, password login succeeded after confirmation,
bad passwords failed, and the authenticated new-number verification retained the
same account UUID. The old phone/password login failed after the change. However
the native passwordless OTP endpoint also issued a session for the already
confirmed fictional account. Fixed test codes do not prove actual carrier
delivery or real-provider bypass; the exposed native path is a release blocker.
The temporary provider settings/fixtures were removed; global sign-out and
guarded deletion of the sole created fictional account restored the original
10 users, 10 identities and zero phone accounts, with email and Apple still
enabled and phone disabled. No production writes or real SMS.

## Next review: server-only initial verification guard
`phone-sms-guard/staging-sink.sql` and its manual PGlite review are a separate
**staging-only, no-delivery** harness. It is not an SMS provider, production
migration, mobile feature or real recovery system. It implements a narrowly
permissioned Postgres Send SMS Hook, restricted to private, pre-reserved
fictional NANP 555-01xx numbers with a maximum 15-minute fixture lifetime. It
cross-checks trusted auth.users state (exact UUID/phone, still unconfirmed,
nonempty password hash, not banned or deleted), invites no public calls and
captures one Auth-generated test OTP only in the private fixture. A repeated
or confirmed account request is denied even if the event omits confirmation.
No real outbound transport exists. It deliberately also denies native
phone changes; those must later use a separate, authenticated, recent-password
and verified-new-number reservation, never code ownership alone.

Eight local database review groups passed. The actual hosted GoTrue hook
configuration, transaction visibility of an unconfirmed auth row, and direct
verification/replay behavior require the separately approved temporary stage
test; no fixed OTP overrides may be enabled for that test, because those
could bypass delivery. The hook must be disabled and removed, with all fixture
codes, records and sessions eliminated, before restoring original provider
settings. If native verify still issues a confirmed-account session or
pre-registration collision can preserve an attacker's password, stop and
redesign enrollment rather than weakening security. A real deployment must
add a signed/authorized transport, atomic budget and retry controls, an
independent recovery path, and an approved policy on password length. No
actual provider or live account access is authorized by this review.


## Hosted Send SMS Hook acceptance — 2026-12-30 — FAIL / HOLD
Owner-approved $0 Banana-Test-only temporary test, without a real SMS provider
or fixed OTP overrides, exercised the actual private Postgres hook. Results:
- Phone/password signup: 200, no session; real Auth-generated fictional OTP
  captured once. Before verification password grant: 400 phone_not_confirmed.
- Generated-code verification: 200 with session; password grant afterward:
  200 with session. Both sessions globally signed out (204).
- Direct passwordless OTP request for the confirmed account: 403, no session.
  Replay of the original verification code: 403 otp_expired, no session.
- Direct passwordless creation for the second reserved fictional number:
  200, no session at that step, **but the hook captured an OTP and the
  provider created an unconfirmed user with a nonempty encrypted_password**.
  Therefore checking only the existence of a stored password hash is NOT
  proof that a customer chose a password. This is a failed acceptance
  condition; the second code was never verified. Do not deploy this harness
  as a security gate or enable live phone registration.

Restoration verified: phone provider OFF, email and Apple ON through live
settings; no existing or remaining Auth hooks; both exact fictional users,
temporary function/table/schema and OTP fixtures removed, no test sessions
left. Auth baseline restored to 10 users, 10 identities, 0 phone users. No
real SMS sent, no production modification, build, merge, release or spend.

Next source-only design: require trusted, server-issued enrollment proof
bound to a specific newly created Auth UUID and exact phone (not client
metadata or mere password-hash presence). Review supported provider
pre-creation/administrative enrollment controls; reject collisions rather
than adopt an existing unverified account, and enforce a single short-lived
atomic reservation for initial verification. After registration, do not
issue login SMS; independent recovery and recent-password/new-number change
need their own tightly bound authorization. Repeat hosted fictional-number
negative tests, including passwordless new-account creation, preclaimed
number/password, retries, replay and concurrency, before considering real
provider activation. No deployment or costs authorized by this design note.

## Replacement enrollment and independent recovery review — source only
The previous hosted failure is now addressed in a new **non-deployable**
review candidate under `release/easy-access-auth-candidate/phone-enrollment/`.
This intentionally replaces, rather than extends, the failed hash-presence
SMS harness. It is not imported by the iPhone app and does not enable phone login.

- Independently prove a phone using a separate carrier challenge before an Auth
  row exists. The server chooses an unguessable UUID, binds the verified proof
  to the exact UUID and canonical phone, and reserves it for <=5 minutes.
  Supabase Admin createUser supports a chosen UUID and confirmed phone in the
  installed SDK (hosted behavior still needs proof).
- The review before-user-created hook rejects phone creation without that
  reservation; a narrow AFTER INSERT / UPDATE OF phone Auth row guard consumes
  it atomically in the same transaction. This protects against alternate
  creation paths and rejects phone changes without a distinct fresh proof.
  No existing phone value is overwritten or account adopted on collision.
  Email/Apple/no-phone paths are unchanged by the candidate; actual hosted
  behavior must be verified. The separate Send SMS hook denies all native SMS;
  no native OTP bypass, no fixed OTP overrides, no provider configuration.
- Source-only server core holds no password before ownership is proved;
  requires a fresh CAPTCHA, current eligibility, server-side rate limits and
  compromised-password check. Account creation does not issue a session.
  Recovery requires an independent one-time 256-bit kit (random 128-bit
  locator + 128-bit secret; only account-bound keyed digest stored), plus
  verified new number. On success the adapter must retain the exact UUID and
  listings, revoke prior sessions, rotate the proof and reject reuse.
- Local review: seven PGlite security groups passed (including permissions,
  no metadata/hash shortcut, direct-write negative, rollback, replay,
  unchanged email/Apple-shaped rows, exact number change and deny-all SMS).
  Twelve Node review tests passed with **mock** rate, CAPTCHA, challenge,
  provider and recovery adapters. This is not proof of real provider atomicity
  or actual account recovery. No settings changed and no real SMS sent.
- The Auth table trigger is a managed-schema change with potential signup
  availability impact. It is a review file, not a migration. Separately
  authorize a brief Banana-Test-only reversible rehearsal, using exact
  server UUID/fictional numbers and no real delivery, to test direct public
  password and passwordless signup rejection, admin provision, ordinary
  password login, denied OTP/replay, exact number change and rollback,
  existing routes, session effects and baseline restoration. Never deploy
  to production until reviewed and authorized.
- Still required: durable independent carrier challenge (atomic budget and
  attempt limits, server-bound proof, no OTP logs), narrowly scoped trusted
  reservation writer, concrete admin and recovery/session-revocation adapter
  with fail-closed journaling for partial cross-service outcomes, CAPTCHA,
  provider approvals/coverage, and device testing. Security candidate keeps
  15-character single-factor password policy; requested six-character
  sign-in needs an independently reviewed stronger-factor design. No client
  rule, provider cost, build, merge or release is authorized here.

References: https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook
and https://supabase.com/docs/reference/javascript/auth-admin-createuser.


## Hosted replacement guard rehearsal — 2026-12-30 — security negatives PASS, overall HOLD
Owner-approved $0 Banana-Test-only rehearsal of source 27b1e603024b0fd5dbcbeac7af5b7df8c81c8bc9.
The temporary proof table was additionally restricted to three reserved
fictional NANP numbers; no live carrier, fixed OTP override, or real user.
Enabled the before-user-created and deny-native-SMS Postgres hooks, temporary
Auth phone row guard, and phone provider solely for API negatives. The actual
public API rejected: unreserved password signup (403), signup with forged
metadata on reserved number (403), reserved and unreserved passwordless
creation (403 each), unissued verification code (403 otp_expired), and
password login without account (400 invalid_credentials). No sessions or
accounts were created by any public test. This replaces the earlier observed
passwordless-new-account bypass for the tested routes.

A separate hosted SQL transaction (as connected postgres, not a real
Admin createUser API call) passed the exact reservation check, denied a direct
Auth insertion with wrong UUID, consumed the correct reservation once,
rejected replay, denied unverified phone modification/removal, and allowed an
exact new-number reservation while retaining the original UUID. No-phone
hook returned success and native SMS function denied. The entire transaction
rolled back; no fixture account persisted. This is database enforcement
evidence, **not** an end-to-end registration/recovery or provider test.
The first destructive confirmation expired; the transaction was retried
without deletion. Cleanup via dashboard SQL succeeded after the connector's
cleanup confirmation expired. No test trigger, functions, table, schema,
reservation, or hooks remain. Independently rechecked original attestation
trigger enabled, 10 users, 10 identities, 0 phone users; phone off/email on/
Apple on in actual API settings. No production writes, real SMS, costs,
builds, merges, submissions or releases.

Next: concrete independently verified delivery/ownership adapter, secure
admin provisioning and recovery/session-revocation adapters with actual
provider testing, then UI integration and device acceptance. The security
negatives passed but real phone registration remains disabled until those
gates and separate delivery approval are met.


## Durable ownership and identity journal review — 2026-12-30 — offline PASS, release HOLD

Added review-only SQL and JavaScript adapters plus integrated local PGlite
tests in `release/easy-access-auth-candidate/phone-enrollment/`:
- Ownership ledger: default-disabled zero delivery budget; serialized
  reservations, cooldown and per-destination/client/global daily limits;
  cryptographically random codes stored as keyed digests, five-minute
  expiry, five failed attempts, exact request/number/purpose/account binding,
  one-time transfer into the previously reviewed Auth guard. Failed delivery
  consumes budget and is not automatically retried.
- Identity journal: durable account states, exact UUID reservation, single-use
  independent recovery-kit digest, same-number password recovery and
  new-number recovery retaining UUID, rotation on successful completion,
  quarantine on uncertain provider or fence results. A candidate custom
  token gate denies new phone-account tokens for unready/quarantined
  accounts and native OTP while preserving non-phone token paths. The gate
  alone cannot invalidate existing access tokens.
- Restricted fictional number range and mock-only transport/admin adapters.
  No secrets or credential issuance, network delivery, or actual Admin API
  mutation. The no-login worker is a deliberately trusted backend role, not
  an endpoint for public clients; no real worker credential provisioned.
- Local combined regression: 32 substantive Node tests (20 new + 12 prior;
  Node reports 34 including two parent tests), all passed; seven separate
  guard groups passed. Tested actual local SQL with mock admin, carrier and
  session-fence dependencies. No hosted changes, real message delivery,
  actual session invalidation, iPhone build, merge or costs.

Release remains HOLD. Required before enabling phone registration: real
carrier coverage and approved spend/no-cost arrangement, independently
reviewed CAPTCHA/trusted client and delivery transport integration, real
Admin API/session-revocation and data-plane enforcement covering previously
issued access tokens and all protected data, retention and abuse controls,
hosted and device acceptance tests, and separate deployment approval.
The proposed single-factor password minimum remains 15 until a reviewed
alternative meets account security requirements. No real user can register
by phone through these review-only files.


## Three remaining release gates — 2026-12-30 — local evidence, live HOLD

### 1. Verification delivery
Reviewed official provider pricing: Firebase no-cost Spark does not include
real SMS; paid Blaze bills by SMS. Twilio Verify charges a verification fee
plus messaging charges. A trial is not a confirmed zero-cost production
delivery plan for customers in Somalia or worldwide. No eligible existing
provider account or zero-cost real delivery has been verified. Do not enable
billing, real SMS, or substitute a username/unverified number as though it
were verified phone enrollment. Keep the delivery budget zero. Obtain
provider coverage, exact prices/limits and owner approval before connection.

Sources: https://firebase.google.com/pricing and
https://www.twilio.com/en-us/verify/pricing and
https://www.twilio.com/en-us/sms/pricing/so.

### 2. Account recovery and old-session barrier
Read-only Banana-Test catalog inspection: 10 client-accessible public tables
with RLS, Storage objects with existing photo policies, 27 authenticated
public RPCs (23 SECURITY DEFINER), chats/messages in the Postgres Changes
publication, no configured Data API pre-request, and no pg_graphql extension
observed. No user records or credentials read for this inventory.

Added `session-fence-review.sql` and integrated PGlite
`session-fence-review.test.mjs`: new-token hook binds signed claims to an
actual current Auth session born after the last completed ownership operation,
plus a private generation value. The application-side gate uses trusted
request claims, live session presence, journal state and generation; checks
also reject expired sessions, wrong-account sessions, unrecognized phone
accounts and old sessions refreshing after recovery. It preserves existing
non-phone account access. A narrowly scoped NOLOGIN reader owns the
SECURITY DEFINER helper; narrow column grants, explicit RLS read policies and
no recovery-secret or mutation privileges. Restrictive policies for the ten
public tables and Storage objects preserve the pre-existing ownership policy.
A candidate PostgREST pre-request function is included, not enabled.

Eight new local test groups passed. This is real local SQL on minimal fixture
tables, not live Supabase or provider session revocation. A previously issued
phone token cannot access guarded rows once the journal moves to recovering,
nor after the generation changes. The old session row cannot mint a new
token in the fixture tests. Actual hosted hook session timing, provider
password-change/session invalidation and concurrent old-password issuance
must be proven. The managed Auth grants/policies, pre-request config,
all 27 live RPCs, existing email/Apple flows, subscribed Postgres Changes,
Storage signed URL behavior, other service/edge paths and catalog drift
require a bounded approved hosted review. Pre-request covers only PostgREST;
existing downloaded/cached data and still-valid signed URLs cannot be
retroactively removed by this mechanism. No protected resource coverage or
real provider revocation is claimed complete. No staging changes made.

References: https://supabase.com/docs/guides/auth/sessions,
https://supabase.com/docs/guides/api/securing-your-api,
https://supabase.com/docs/guides/realtime/authorization.

### 3. iPhone acceptance
43 existing client/config tests passed (legacy/native OTP helpers,
password candidate, private TestFlight isolation, production interlock);
mobile lint and typecheck passed. These are source checks, not tests of the
new independent ownership flow on a device. The existing phone UI uses the
native OTP flow, which is incompatible with the reviewed independent proof
and must not be enabled for this candidate. Linux cannot run Xcode/iPhone
simulator; no suitable new private build verified or started. After
approved verified provider + hosted recovery security + actual independent
enrollment client integration, run one approved private iOS build only:
- Register a fictional test account with a country code, no email, verified
  one-time code, password, policy consent and recovery-kit acknowledgement.
- Sign in with number/password without a second SMS; wrong password fails.
- Verify code expiry, wrong-code limit, resend cooldown, no accidental
  account creation or leaked phone numbers in listings/messages.
- Recover on another phone / new number with independent recovery proof;
  old kit, old password/JWT/refresh token and already-connected session
  must fail; listings and messages remain under same account UUID.
- Recheck email and Apple, message names and retained build isolation.
- Confirm no real SMS until approved, no public submission or release.

All three live acceptance gates are still open. No production writes,
hosted test writes, purchases, SMS, builds, merges, or public submission made.
