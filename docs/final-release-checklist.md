# Banana Marketplace — owner and device release checklist

Target December 20, 2026. This is the single list of remaining release gates.
No store submission, production change, merge or purchase is authorized.

## Completed and verified

- [x] [Latest private Android staging APK](https://expo.dev/artifacts/eas/Ad5iqiMr40ok89gQ-5w8T2CIBQWkhxTk4i09glObRyM.apk) built from `8531da40aa6201b32cc08de2373d24cd765ef69e`.
  [Verification](https://github.com/Aboamjad88/Banan/actions/runs/49661282177)
  checked the signature, staging identity, Banana-Test isolation and embedded
  security fixes. SHA-256 `a03914809094ce309f7b65be0d166f6bbd048da07c04d7a3a4345fe9c53e059e`.
  The build recorded zero EAS spend. Later web and documentation changes do not
  change the native binary.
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
- [x] Banana-Test's Supabase project is verified in US East (Ohio) on the Free
  tier. No automatic daily database backup is included on this plan; database
  backups do not cover Storage photo contents. No repository backup schedule
  was found. Production region and external/manual backups remain unverified.
- [x] Proposed age, retention and backup limits are recorded for review in
  [the recommendation](privacy-retention-age-backup-recommendation.md).
  These controls are not yet active; the app has no age gate.

## Owner approval and information

- [x] Owner confirmed that bananamarketplace015@gmail.com will be monitored.
- [ ] Approve or revise the unpublished policy pages, effective date, proposed
  retention periods, backup design and 19+ launch-age recommendation. Confirm
  production provider/location and obtain appropriate local privacy/legal
  review before final store declarations.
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
