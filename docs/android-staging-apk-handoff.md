# Android staging APK handoff gate (Banana-Test only)

This checklist is **not** evidence that an APK exists. Do not share an APK with testers until every gate below is verified against the **same build**.

## Before building
- Use a development branch and an approved staging build profile (`preview` in `mobile/eas.json`); never use the production profile for friend testing.
- Confirm Expo account authentication and obtain explicit approval for any paid cloud build. Never put Expo tokens or Supabase credentials in issues, logs, PR descriptions, or screenshots.
- Confirm the staging Supabase URL resolves to the approved **Banana-Test** project reference and is **not** the production project. Validate the effective EAS preview environment, not merely local `.env` files.
- Confirm only a publishable/anon Supabase key is bundled; never include a service-role/secret key. A publishable key is not proof of staging isolation.
- Confirm the build's commit SHA, EAS build ID, profile, package identifier, and environment used. Keep the build private.


## Release identity and over-the-air update isolation
- Before building, confirm the resolved Android application ID is a staging-specific identifier and cannot overwrite the production app on a tester's device. Record the actual resolved identifier; do not infer it from the app display name.
- Verify the effective EAS update channel is `banana-test-preview` for the APK and that no production update branch is mapped to that channel. Check the EAS channel-to-branch mapping separately from `mobile/eas.json`; a local channel string alone is insufficient.
- Confirm any runtime update URL and project ID belong to the intended Expo project, and that the build's embedded update configuration does not accept production updates. If the mapping or embedded configuration cannot be verified, stop distribution.
- Record the Android signing certificate SHA-256 fingerprint and compare it with the expected staging signing identity before sending the APK. Never paste keystore files, private keys, or credentials into the handoff record.
- After installation, verify that a staging build and production build can coexist without replacing one another; if the production app is not available, mark coexistence unverified rather than assuming success.
- If a preview OTA update is delivered during testing, repeat Banana-Test backend isolation checks after the update. Do not deliver any OTA update as part of this checklist without separate authorization.

## Verify the resulting artifact
- Require an EAS build with `status=finished`, `platform=android`, and `profile=preview`; confirm output is an installable `.apk` (not an `.aab` or JavaScript export).
- Check the downloaded artifact's SHA-256 and save it alongside the build ID and source commit. Confirm the private download URL actually works for an authorized tester.
- On an Android device, install and open the APK, verify app identity, and sign in with **temporary Banana-Test accounts only**.
- Confirm test listings, photos, and messages appear in Banana-Test and **do not appear in production**. Do not use real customer data.
- Verify logout, read-only visitor access, listing/photo deletion permissions, and buyer/seller isolation before broadening access.
- Remove temporary test data after the smoke test; record any failures and stop distribution.

## Handoff record (fill only after verifying)
- Source commit SHA:
- GitHub CI run URL and result:
- EAS build ID and build URL:
- Effective staging Supabase project reference (non-secret):
- APK SHA-256:
- Resolved Android application ID:
- Android signing certificate SHA-256 fingerprint:
- Effective EAS update channel and channel-to-branch mapping:
- Embedded Expo update project ID/URL verification:
- Staging/production app coexistence result:
- Private installation URL and access check:
- Android device smoke-test result:
- Verified by/date:

**Stop conditions:** Any unknown environment, production project match, missing CI verification, exposed secret, failed isolation test, or unverified APK URL means **not ready to share**. Do not merge, deploy, publish, or modify production as part of this handoff.
