# iPhone and moderation staging preparation

## iPhone

Run `node mobile/scripts/verify-ios-staging.cjs` from the repository root.
It checks the preview and simulator profiles, the staging bundle identifier,
and the shared icon and store asset dimensions without contacting EAS.

The preview profile targets the private Banana-Test environment. The simulator
profile inherits preview and is intended for an iOS simulator. A physical
iPhone installation requires a signed device build and an eligible Apple
Developer account with the tester's device registered for internal
distribution. Confirm available EAS allowance and any Apple account costs with
the owner before requesting a cloud build. No submission is configured here.

For local native generation, use a temporary copy of `mobile` with dependencies
installed and the verified Banana-Test URL and publishable key supplied as
`EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Set `EAS_BUILD_PROFILE=preview`, then
run `npx expo prebuild --no-install --platform all`. Never commit generated
native directories or credentials. The generated iOS icon is 1024 × 1024.
Inspect masking on a physical device when a signed build becomes available.

## Moderation

The development dashboard requires the new
`20261215054828_moderation_queue_pagination.sql` migration before it can
load queues. Review and apply it through the supported migration process to
Banana-Test only after authorization. No migration has been applied by this
work. The SQL test runs against a local schema fixture.

Copy `admin-config.example.js` to the ignored `admin-config.js` and supply
the Banana-Test publishable key locally. Serve the repository over localhost
and open `admin.html`. The preview refuses other project URLs. Use an
authorized moderator account. The queue supports loading older items and
reviewed listing reports. Closing a message report preserves its copied body and review record.
The owner should decide the retention policy before any cleanup is deployed.

Never commit the local configuration or use a secret/service-role key.

## Android build from the development branch

The development-only workflow `banana-android-staging.yml` runs when that
workflow file changes on `development/ios-admin-privacy-20261215`. Its first
run performs read-only EAS checks and stops before building unless
`APPROVED_EAS_PREVIEW_BUILD_SHA` equals the run's exact commit SHA. The owner
must verify the commit and approve that SHA for the checked preview
environment and the private Android build. After setting the variable, rerun
the failed job for that same commit. The workflow rechecks EAS privacy,
Banana-Test configuration, free allowance, and all existing build guards.
No store submission or public artifact upload is configured.

For physical iPhone testing, an eligible Apple Developer team, distribution
certificate, and an ad hoc provisioning profile containing the test device
are required. EAS can manage these after an authorized Apple sign-in.
The offline simulator profile can be prepared without device signing.
Do not purchase membership or request a cloud iOS build without confirming
costs and receiving owner approval for any additional charge.
