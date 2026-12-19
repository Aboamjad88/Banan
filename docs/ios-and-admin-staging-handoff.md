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

[The latest staging APK verification](https://github.com/Aboamjad88/Banan/actions/runs/49746032690)
checked build `afa3eac8-18d5-44d2-b50f-253dd9ee007a` from
`46d1153ce2bd0345953a86acfa929d9eacd92881`. SHA-256 is
`5a2f435991de9992bd82387c224d3d89f658e34d84fd70f1c83f1ada5c7e7179`.
The owner can share the direct link privately. Later backend and web changes
do not change the native binary. Physical testing remains outstanding.

## Unsigned iOS checks

Safety CI exports the iOS bundle, generates an unsigned native project and
runs `python3 scripts/verify_generated_ios.py ios` from `mobile`. It checks
the staging bundle identifier, URL scheme, photo permission text, absence of
camera/microphone/tracking usage descriptions, encryption declaration and icon.
This does not verify Apple signing, provisioning, store acceptance or a
physical-device installation.

## TestFlight preparation (iOS only)

The owner has created the staging Apple app record **Banana Marketplace Beta**
and registered `com.bananamarketplace.app.staging`. The `ios-testflight` EAS
profile uses App Store signing with the isolated preview environment and a
separate TestFlight update channel. It does not auto-submit. The TestFlight-only profile increments the remote iOS build number on each approved build; verify the resulting number is higher than the last uploaded build before submission.
Never use `production` or `play-internal` to configure these iOS credentials.

Run `node mobile/scripts/verify-testflight-profile.cjs` from the repository root.
Before using EAS, verify the authenticated Expo account/project, exact
Banana-Test preview URL and publishable key (including comparison against the
production values), and remaining free build quota. Configure credentials only
from the clean reviewed development checkout, using the staging profile and
the owner's Apple team. The owner must authenticate directly in a trusted
session. No passwords, private signing keys or verification codes belong in
the repository, logs or chat.

From `mobile`, after supplying the verified preview environment securely:
```sh
npx eas-cli@latest credentials:configure-build --platform ios --profile ios-testflight
```
This is credential setup, not build or upload authorization. Once signing,
exact Git SHA, all tests and free quota are verified, request separate approval
before running a single iOS build. Verify the resulting signed IPA and bundle
identity; upload only the approved staging artifact to the staging app record
after separate authorization. Do not auto-submit or request public review.
