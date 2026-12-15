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
reviewed listing reports. Closing a message report clears its copied body
while preserving its review record. Existing closed reports retain their
previous bodies; the owner should decide the retention policy before any
historical cleanup.

Never commit the local configuration or use a secret/service-role key.
