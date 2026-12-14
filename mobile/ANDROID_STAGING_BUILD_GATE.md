# Android Banana-Test staging APK: build gate

This is a **readiness checklist**, not proof that an APK was built. It applies only to the `preview` EAS profile and the separate Banana-Test Supabase project.

## Verified from repository configuration

- `mobile/eas.json`: `preview` is internal distribution, Android `buildType: apk`, environment `preview`, channel `banana-test-preview`.
- `mobile/app.json`: Expo project ID `0b642f87-9adb-4b60-a27d-0a4ac543adbb`, owner `aboamjad`, Android package `com.bananamarketplace.app`.
- `mobile/.gitignore` excludes local environment files. Never commit staging keys or tokens.

## Must be confirmed before any build

- [ ] Authorized Expo/EAS account has access to the linked project.
- [ ] Expo **preview** environment contains only Banana-Test project URL and client-safe publishable/anon key; confirm URL/project identity without printing secrets. Never include a Supabase service-role key.
- [ ] Verify any app configuration that could route traffic to production; **stop** if staging isolation cannot be proved.
- [ ] Confirm whether the chosen build route is free **before** triggering it. If cost or billing is uncertain, stop and ask the owner.
- [ ] Confirm required Android signing access is available; do not share keystore credentials in chat or commit them.
- [ ] Ensure the intended development branch contains all required fixes; do not assume local-only commit `fa7488d78f8b51011bc81895eab6e4982c1cc208` is on GitHub.

## Checks and build (only after gates pass)

From `mobile/`:

```sh
npm ci
npm run lint
npm run typecheck
npx expo-doctor
npx eas-cli@latest build --platform android --profile preview
```

The EAS command submits a cloud build: **do not run it until entitlement, zero additional cost, staging isolation, and owner authorization are confirmed**. Android SDK availability is only needed for local Android builds, not necessarily EAS cloud builds.

## Physical device acceptance

- [ ] Download/install APK privately on Android and record build ID, artifact URL, source commit SHA, and expiry.
- [ ] Confirm the app talks to **Banana-Test** and not production.
- [ ] Guest browsing works without posting or messaging.
- [ ] Buyer/seller sign-in and account recovery work.
- [ ] Create, edit, mark sold, and delete a staging listing with up to four photos.
- [ ] Messaging and Realtime updates work across two test accounts.
- [ ] Verify blocking, reporting, moderator actions, and cross-account access denial.
- [ ] Remove test data after testing, without touching production.

## Current blockers / reporting rules

Do not claim an APK exists without an actual EAS build result and downloadable artifact. Do not claim CI or tests passed unless logs exist for the exact branch/commit. Record blockers and next actions in the development handoff. Never merge, publish, change production Supabase, or incur costs without separate approval.
