# Google Play staging testing

Prepared December 16, 2026. No Play Console account, upload, test release or payment has been made or verified by this work.

## Recommended for the existing APK

If Harun already has a Play Console account, use **internal app sharing** for the one friend. This accepts the existing APK. Google re-signs the shared copy with a separate internal-sharing certificate, so its checksum and signing certificate will differ from the original. Confirm any certificate-bound integrations before sharing. Play Protect remains enabled.

1. The owner signs in at https://play.google.com/console/ and checks whether an account and a separate staging app are available. Use only package `com.bananamarketplace.app.staging`. The package name is fixed after the first upload. Keep the production app and its package untouched.
2. Obtain owner approval before uploading the APK to Google. Select the staging app and open Test and release → Setup → Internal app sharing (the menu may also appear under Internal testing). Restrict link availability to an email list containing the friend's Google account.
3. Upload the [verified staging APK](https://expo.dev/artifacts/eas/iMWJ8t1SFwv4u7FQjvpFoKUFOyXlzIPeyqxVwV4ChZ8.apk). The original SHA-256 is `5a2f435991de9992bd82387c224d3d89f658e34d84fd70f1c83f1ada5c7e7179`. Confirm the package and staging-only configuration before generating the link.
4. Copy the Google-generated link. The friend signs into the Play Store with the authorized account, enables the Play Store's internal app sharing option if prompted, and opens the link. Keep Play Protect enabled. If Google reports the app harmful, stop and use the official appeal process.
5. Record test results against Banana-Test. Google limits a link to 100 downloaders and expires it after 60 days. Do not share the link publicly.

## Internal testing track

For ongoing testing, a separate staging app in Play Console can use the internal testing track with up to 100 testers. New Play apps normally require an Android App Bundle (AAB). The existing APK is suitable for internal app sharing; do not start an EAS AAB build without separate cost approval.

After approval, configure a staging-only app and a signed AAB, add the tester's Google account under Testing → Internal testing → Testers, create the internal release and share its opt-in link. This creates a Play testing release and requires owner authorization. It does not authorize a production release.

## Owner decisions and costs

- If an existing Play Console account is available, verify its identity status and permissions. No additional registration fee should be needed for an existing account.
- A new Play Console account has a US$25 one-time registration fee. Google may require legal identity, payment and device verification. The owner must approve and complete registration and any payment. Some personal accounts also have separate closed-testing requirements for eventual production access.
- Android Developer Console offers a free limited-distribution account intended for personal testing. It requires a Google account with two-step verification and a payments profile, plus device authorization. Check current eligibility and device limits before using it for a commercial marketplace. It does not provide a Play testing track.
- If Google explicitly classifies the APK as harmful, stop installation and use the [official app-verification appeal](https://support.google.com/googleplay/android-developer/answer/2992033). Request the full warning text and Android version if the cause is unclear.

## Sources

- https://support.google.com/googleplay/android-developer/answer/9844679
- https://support.google.com/googleplay/android-developer/answer/9845334
- https://support.google.com/googleplay/android-developer/answer/6112435
- https://developer.android.com/developer-verification/guides/limited-distribution
