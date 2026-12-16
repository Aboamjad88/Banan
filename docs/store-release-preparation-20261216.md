# Store release preparation — December 16, 2026

Status: development candidate only. No store submission, signing, publishing or paid build has been authorized. The public release must use separately reviewed production configuration.

## iPhone

- Offline preview and simulator configurations use the Banana-Test identity, isolated URL scheme, internal distribution and no automatic submission.
- Safety CI exports the iOS JavaScript bundle, generates an unsigned native project and checks its bundle ID, URL scheme, photo permission, absence of camera/microphone/tracking usage strings, encryption declaration and 1024px icon.
- A signed physical-device build requires an eligible Apple team, certificate, provisioning profile and registered test device for internal distribution. Confirm access and any costs before requesting it.
- On a device, check sign-in and recovery deep links, selected-photo permissions, listing review, chat and blocking, app background privacy, deletion requests and icon appearance. Verify network endpoints remain Banana-Test for staging.
- Recheck the final production binary and all dependency privacy manifests and required-reason API declarations in Xcode's archive report. The offline project check does not certify App Store acceptance.

## Store materials and review

- Prepared copy, icon, feature graphic and screenshot instructions are in [store-review-preparation.md](store-review-preparation.md) and [store-screenshot-capture.md](store-screenshot-capture.md). Capture actual approved release screens with fictional data and run `node mobile/scripts/verify-store-assets.cjs --require-screenshots` before submission.
- Complete the Apple privacy questionnaire and Google Play Data safety form against the final binary, service providers and actual retention practices. Review the [inventory](store-privacy-disclosures.md) and obtain owner confirmation.
- Approve and host public HTTPS privacy, support and account-deletion pages. Verify links work externally and that deletion requests actually lead to account and associated data deletion, with documented lawful exceptions. The current app creates a reviewed request; it does not automatically erase accounts.
- Verify in-app deletion initiation, reporting, blocking and moderation, reviewer access and support contact. Never supply real user credentials to reviewers.
- Set content ratings, category, availability and review notes. Check the actual Play account's closed-testing eligibility requirements. Confirm Apple agreements and signing access.
- Review all changes, capture real screenshots, test the signed release and obtain separate authorization for production configuration, costs, submission and publication.

## References

- https://developer.apple.com/app-store/review/guidelines/
- https://developer.apple.com/support/offering-account-deletion-in-your-app/
- https://developer.apple.com/app-store/app-privacy-details/
- https://support.google.com/googleplay/android-developer/answer/10787469
- https://support.google.com/googleplay/android-developer/answer/10144311
- https://support.google.com/googleplay/android-developer/answer/14151465

## Additional iPhone checks

The staging-only Expo configuration now includes a provisional app privacy
manifest for account identifiers, email, seller names, photos, messages, other
user content, support and remaining account data. It declares app functionality,
linked data and no tracking. Review these declarations against the final binary
and provider behavior before any submission. The production configuration is
unchanged.

The unsigned generated-project verifier checks the manifest, enables privacy
manifest aggregation, and rejects broad App Transport Security exceptions.
Expo prebuild was tested locally without signing. CocoaPods aggregation and the
Xcode archive privacy report still require macOS verification before submission.
See Apple's [privacy manifest guidance](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files).

The [Google Play staging runbook](google-play-staging-testing-runbook-20261216.md)
covers the existing APK and internal testing options. No upload or payment was
made.
