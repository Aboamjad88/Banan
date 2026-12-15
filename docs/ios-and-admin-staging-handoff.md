# iPhone and moderation staging handoff

## iPhone preparation

Run `node mobile/scripts/verify-ios-staging.cjs` from the repository root.
This offline check verifies the staging bundle identifier, internal preview
and simulator profiles, and native and store icon dimensions. The staging
identity is `com.bananamarketplace.app.staging` and the display name is
Banana Test. The preview environment must contain the verified Banana-Test
URL and publishable key only.

To generate a local native project, use a temporary copy of `mobile` with
dependencies installed. Supply the Banana-Test values as
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, set
`EAS_BUILD_PROFILE=preview`, and run
`npx expo prebuild --no-install --platform ios`. Do not commit generated
native directories or credentials. The simulator profile does not require
device signing. A physical iPhone installation requires an eligible Apple
Developer team, a signing certificate and provisioning for the test device.
Confirm costs and owner authorization before any cloud build. Store
submission requires separate authorization and distribution signing.

## Moderation and web preview

The moderation queue pagination migration
`20261215054828_moderation_queue_pagination.sql` and privacy migration
`20261215194000` were verified on Banana-Test. Live ordinary-user denial
and temporary moderator queue checks passed, and the temporary grant was
rolled back. See the [release checklist](final-release-checklist.md) for
verification evidence.

For a local dashboard or marketplace preview, copy
`admin-config.example.js` to the ignored `admin-config.js` and supply the
Banana-Test publishable key. Serve the repository over localhost and open
`admin.html` or `index.html`. These previews reject other project URLs.
Use an authorized test account for moderation. Closing a message report
preserves its copied body and review record. The owner must confirm the
retention policy before any cleanup is deployed.

Never commit the local configuration or use a secret or service-role key.

## Android

The [latest verified private APK](https://expo.dev/artifacts/eas/Ad5iqiMr40ok89gQ-5w8T2CIBQWkhxTk4i09glObRyM.apk)
was built from `8531da40aa6201b32cc08de2373d24cd765ef69e`.
[Verification](https://github.com/Aboamjad88/Banan/actions/runs/49661282177)
checked the signature and Banana-Test isolation. The current web preview
changes do not change the native application. Physical testing remains
outstanding. Do not request a new build solely for web or documentation changes.
