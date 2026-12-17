# Banana Marketplace release candidate preparation

Status as of December 16, 2026. This is a staging candidate record. No store
submission, production deployment, merge or paid build is authorized.

## Verified staging artifacts

- Android EAS build `afa3eac8-18d5-44d2-b50f-253dd9ee007a` uses source
  `46d1153ce2bd0345953a86acfa929d9eacd92881`. The [verification run](https://github.com/Aboamjad88/Banan/actions/runs/49746032690)
  verified its signature, staging package and embedded Banana-Test configuration.
  SHA-256 `5a2f435991de9992bd82387c224d3d89f658e34d84fd70f1c83f1ada5c7e7179`.
  The owner can share the download privately. Later web, test and backend
  changes do not change the native binary.
- Banana-Test migrations `20261216000000` and `20261216010000` are applied.
  Eligibility is a self-attestation stored in a private table. Protected
  listing and chat operations require current acceptance. Direct Auth signup
  can still create an account. Age is not independently verified.
- Temporary database accounts exercised the age, chat and blocking gates.
  A separate [transactional regression](../tests/supabase-admin-deletion-regression.sql)
  checked moderator access, deletion request idempotency and prevention of
  premature completion. Fixtures and temporary moderator access were rolled
  back. This test simulates authenticated database roles and does not test
  email delivery or an actual Auth sign-in.

## iPhone preparation

Safety CI exports the unsigned iOS bundle and generates a staging native
project without Apple signing. The generated project verifier checks bundle
identity, URL scheme, permissions, encryption declaration and icon. Physical
installation and distribution signing require an eligible Apple team,
certificate and provisioning. No signed iPhone build has been produced.

## Release gates

- Test the Android APK on a physical device, including sign-in, listing
  moderation, chat blocking, deletion requests and icon appearance.
- Verify real iPhone sign-in links, photo selection, messaging, privacy and
  icon after authorized signing.
- Review the privacy disclosures, legal terms and retention targets. Proposed
  retention periods and backup targets are not enforced commitments.
- Account deletion currently creates a reviewed request. A moderator marks it
  complete only after account data and photos have been removed. Verify the
  operational deletion procedure and evidence retention before launch.
- Approve and host public HTTPS privacy, support and deletion pages. Verify
  store declarations, screenshots and reviewer access against the final binary.
- Obtain separate approval for production configuration, any costs, store
  submission and publication. Production has not been changed.

## Additional verification

- The read-only [privacy and eligibility catalog regression](../tests/supabase-privacy-release-regression.sql) passed on Banana-Test. It checks private table access, legal acceptance cleanup, private photo storage, definer configuration and the deployed identity, eligibility and blocking gates. These catalog checks complement the behavioral suites.
- The mobile lockfile passed npm audit with zero reported vulnerabilities across production and development dependencies on December 16. This is an advisory snapshot and does not establish absence of vulnerabilities.
- The [privacy approval draft](privacy-policy-for-approval-20261216.md) includes a conditional minimum one-year decision-record retention requirement. Obtain qualified review of applicability. Retention automation and backup controls remain unverified.

## Verified listing eligibility and moderator privacy follow-up

- Banana-Test recorded migration `20261217064414_require_current_listing_eligibility`.
  The database migration statement exactly matched the previously tested GitHub
  SQL originally named `20261217063335_require_current_listing_eligibility.sql`.
  The development branch now uses the database-recorded version, with identical
  SQL. No migration was replayed and no database history was edited.
- Staging transactional verification denied submission and price edits for an
  account with legacy rules acceptance but without current eligibility.
  Acceptance enabled normal price edits; an attempt with no photo remained
  blocked. Marking a listing sold remained permitted. All temporary accounts,
  profiles, listings and acceptance records were rolled back.
- The moderator dashboard hides cached private data after failed actions, and
  current and legacy moderator endpoints rejected simulated ordinary users on
  Banana-Test. These are role simulations, not physical-device sign-ins.
- The security advisor still reports 20 authenticated security-definer
  warnings, one leaked-password protection warning and one private-table RLS
  informational notice. They are not resolved by renaming a migration.
- The existing signed Android APK predates the latest client-side privacy
  fixes. It may be used for the already approved private test flow but is not
  the final release binary. No paid build, production change or store upload
  has been performed by this reconciliation.
