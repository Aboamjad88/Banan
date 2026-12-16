# Android installation warning investigation

Reviewed December 16, 2026. No new build, upload, Play release or production change was made.

## Verified artifact

- EAS build `afa3eac8-18d5-44d2-b50f-253dd9ee007a` is an internal preview for Expo project `0b642f87-9adb-4b60-a27d-0a4ac543adbb`, source `46d1153ce2bd0345953a86acfa929d9eacd92881`.
- [Direct APK](https://expo.dev/artifacts/eas/iMWJ8t1SFwv4u7FQjvpFoKUFOyXlzIPeyqxVwV4ChZ8.apk) SHA-256 `5a2f435991de9992bd82387c224d3d89f658e34d84fd70f1c83f1ada5c7e7179`.
- Android SDK apksigner verified one v2 signer, RSA 2048. Certificate SHA-256 `b3af97f9a2fedecc4721abf0f85258530b87be220ac9b3a51431e762a9b6b54d`. The certificate subject has no developer name. An APK signature proves key possession and integrity, not Google verification of a person's identity.
- Package `com.bananamarketplace.app.staging`, target SDK 36, minimum SDK 24. Backup and cleartext traffic are disabled. The manifest does not enable debugging or test-only mode.
- Declared permissions are internet, vibration, biometric and fingerprint use, legacy read storage limited to SDK 32 and the app's non-exported dynamic receiver permission. No camera, microphone, overlay or write-storage permission was declared. The biometric declarations do not by themselves prove biometric authentication is used.
- The earlier [verification run](https://github.com/Aboamjad88/Banan/actions/runs/49746032690) checked Banana-Test-only Supabase configuration. Source config names Expo owner `aboamjad`. Google developer verification or registration of this package has not been established.

## Interpret the warning

An APK installed from an external download can trigger Play Protect scanning for an unknown app. Android developer verification is a separate mechanism, with regional and device-specific rollout. A harmful-app classification is more serious. The exact cause on the tester's device cannot be established without the complete warning text, device Android version and country. Ask for a screenshot with personal information hidden. Do not disable protections or instruct testers to override a harmful-app warning.

If Google says the app is harmful or incorrectly classified, stop installation and use the official [app verification appeal](https://support.google.com/googleplay/android-developer/answer/2992033). Include the artifact checksum and signing certificate fingerprint when relevant.

## Distribution options requiring approval

1. Prefer a Google Play internal testing track when a verified Play Console account and a separate staging app are available. Add the tester's Google account, create a staging-only release, then share the opt-in link. New Play apps normally require an AAB; the existing APK is not a substitute. This is a Play test release and requires explicit approval.
2. For an existing Play Console account, internal app sharing can accept the existing APK without rebuilding. Google re-signs uploads with a separate internal-sharing certificate, so the delivered checksum and signer differ. Restrict downloaders to the intended tester and verify app links or certificate-bound integrations if applicable. This still uploads the artifact to Google and requires approval.
3. A new Play Console account has a US$25 one-time fee. Do not create one or pay without approval. No Play upload or publication was performed.

## References

- https://support.google.com/android/answer/2812853
- https://developer.android.com/developer-verification
- https://support.google.com/googleplay/android-developer/answer/9845334
- https://support.google.com/googleplay/android-developer/answer/9844679
- https://support.google.com/googleplay/android-developer/answer/6112435
