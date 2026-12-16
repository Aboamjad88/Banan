# Banana Marketplace — owner and device release checklist

Target December 20, 2026. This is the single list of remaining release gates.
No store submission, production change, merge or purchase is authorized.

## Completed and verified

- [x] [Android staging APK verification](https://github.com/Aboamjad88/Banan/actions/runs/49746032690)
  verified internal build `afa3eac8-18d5-44d2-b50f-253dd9ee007a` from
  `46d1153ce2bd0345953a86acfa929d9eacd92881`. APK signature, staging
  identity and Banana-Test isolation passed. SHA-256
  `5a2f435991de9992bd82387c224d3d89f658e34d84fd70f1c83f1ada5c7e7179`.
  Obtain the download link from the owner. Later backend and web changes do
  not change this native binary.
- [x] Banana-Test has the reviewed account eligibility and chat eligibility
  migrations `20261216000000` and `20261216010000`. The chat gate retains
  existing conversation, public-listing and blocking restrictions. A
  transactional test with temporary accounts passed and rolled back its data.
- [x] [Banana-Test privacy migration](https://github.com/Aboamjad88/Banan/commit/7cb6e4475aa6b430bf143286de722e50f22564db)
  and moderator/ordinary-user checks were verified. The temporary moderator
  grant was rolled back.
- [x] December 15 Banana-Test catalog checks found 21 public Banana definer
  functions, zero unsafe search paths, zero anonymous executions and zero
  authenticated executions of the three background worker routines.
  The read-only authorization regression passed. Account deletion procedures
  were rechecked on Banana-Test, including migration history and function grants.
- [x] [Review of all 18 authenticated definer warnings](security-definer-review-2026-12-15.md)
  documents the function-specific authorization. Current advisor results are
  unchanged. Leaked-password protection remains an explicit paid-plan warning.
- [x] Offline iPhone staging configuration, native generation and icon checks
  passed. A signed device build has not been produced.
- [x] [Store copy](store-review-preparation.md), [privacy declarations](store-privacy-disclosures.md),
  [screenshot instructions](store-screenshot-capture.md), icons and the
  [Play feature graphic](../mobile/store/google-play-feature.png) are prepared.
- [x] [Privacy and support page drafts](../site/README.md) are prepared locally.
  They have not been hosted or published.
- [x] Read-only Supabase metadata confirms production's primary region is
  South Asia (Mumbai), India (`ap-south-1`); Banana-Test is US East (Ohio)
  (`us-east-2`). Both are in the same Free organization. No production data or
  settings were modified.
- [x] Current backup entitlement verified: Free does not include automatic
  daily database backups; Supabase database backups exclude Storage file
  contents. No scheduled repository backup workflow or external/manual backup
  location was verified.
- [x] Owner approved an 18+ minimum subject to applicable law. The registration
  UI requests self-attestation. Banana-Test requires a separate database-owned
  eligibility record and current rules acceptance for protected listing and
  chat operations. Direct Auth API calls can still create an Auth account.
  The gate does not independently verify age.
- [x] Proposed retention periods and backup targets are documented in
  [the recommendation](privacy-retention-age-backup-recommendation.md); they
  are not active settings.
- [x] Draft Terms of Service are prepared at [terms.html](../site/terms.html).

## Owner approval and information

- [x] Owner confirmed that bananamarketplace015@gmail.com will be monitored.
- [ ] Review and approve the draft Terms, Privacy Policy, support and deletion
  pages, and choose an effective date. Obtain local legal review of 18+
  eligibility, capacity in each market, governing law, and whether
  self-attestation is sufficient. The UI records an assertion but does not
  verify age or prevent direct API bypass.
- [ ] Approve or revise proposed retention periods. Choose a backup plan that
  covers database and photos; verify its cost before enabling anything. The
  current Free plan has no automatic daily database backups.
- [ ] Review Supabase processing terms and any data processing outside the
  verified primary Mumbai region before final privacy declarations.
- [ ] Approve public HTTPS hosting and verify support, privacy and external
  account-deletion request URLs. The existing deletion web preview is
  Banana-Test-only. A working production request method needs separate
  authorization and verification.
- [ ] Review English and Somali store copy, app name, category, age/content
  ratings and storefront availability. Confirm store accounts, agreements,
  reviewer access and required Google Play testing for the actual account.
- [ ] Provide an eligible Apple team and signing/provisioning access for a
  device build. Approve any costs before requesting a build or membership.
- [ ] Decide whether to authorize the paid leaked-password protection
  feature. No upgrade has been made.
- [ ] Authorize production configuration, signed production builds, store
  submission and publication separately. Confirm costs first.

## Device and screenshot verification

- [ ] On an authorized Android test device, install the verified APK and
  follow the [physical test checklist](android-physical-test-checklist.md).
  Check sign-in, listing creation and review, messaging, blocking, privacy
  on backgrounding, account deletion requests and icon appearance.
- [ ] After signing approval, test the iPhone build on a registered device,
  including sign-in links, photo selection, messaging, privacy and icon.
- [ ] Capture real current app screens with fictional Banana-Test data using
  the [capture guide](store-screenshot-capture.md). Inspect for personal
  information and run `node mobile/scripts/verify-store-assets.cjs --require-screenshots`.
  Native screenshots are still outstanding.
- [ ] Resolve any critical issues found on devices before approving a release.

No production database changes, store uploads or publication are included
in this checklist.

## December 16 approval materials

- [Privacy policy approval draft](privacy-policy-for-approval-20261216.md)
- [Store and iPhone release preparation](store-release-preparation-20261216.md)
- [Banana-Test privacy boundary regression](../tests/supabase-privacy-release-regression.sql)

Retention periods remain proposed. Review the applicable one-year minimum for
records used to make decisions directly affecting a person before deleting
those records. No automated retention or backup process was enabled.
