# Banana Marketplace mobile

This Expo SDK 56 project uses native React Native screens for iPhone and Android. It starts in Bosaso. The release branch includes guest browsing, search, category and city filters, photos, posting and editing, favorites, sold status, chat, blocking, moderation, and account deletion requests.

## Run and test

1. Run `npm ci` here. Copy `.env.example` to `.env.local` and set the staging Supabase URL and publishable key. Keep service-role credentials outside the client.
2. Run `npm run lint`, `npm run typecheck`, and `npx expo export --platform ios --platform android`.
3. From the repository root, run `node --test tests/*.test.mjs`. Each `tests/*-db.cjs` runs against PGlite. Install `@electric-sql/pglite` in a separate test tools directory and point `BANAN_PGLITE_MODULE` at its CommonJS entry file, then run each file with Node.
4. From this folder, run `npm run ios` on a Mac with Xcode 26.4+ or `npm run android` with Java and Android SDK 36. Local native project generation uses `npx expo prebuild --no-install --platform all`. The generated projects are ignored by Git.

## Staging setup

- Apply the root Supabase migrations in order in a **separate staging project** with the existing Banana tables and policies. Point the staging admin page and account deletion page at that project. Use test accounts and photos only.
- Add the staging native redirect recorded by Expo to the Supabase Auth allow list. The standalone app uses `bananamarket://account`. Verify email confirmation and password recovery on the same phone that initiated the request. Enable and verify Realtime updates for chats and messages.
- Have the owner grant moderator access by inserting each designated staging Auth UUID into `banana_private.moderators`. Test with an ordinary account too.
- Deploy the `photo-cleanup` Edge Function **to staging only after approval** with `--no-verify-jwt` and a strong `PHOTO_CLEANUP_TOKEN`. It enforces its own secret. Configure Vault, `pg_cron` and `pg_net`, then use `supabase/ops/schedule_photo_cleanup.sql` to start photo cleanup and draft expiry. For PR #2 alone, run only the photo cleanup job until the native listings migration is present.
- In staging use two signed-in accounts and one guest. Verify signup, reset, posting up to four photos, moderation approval, edit and re-review, favorites, messages, blocking in both directions, listing and message reports, takedown, and deletion requests. Verify denied access as an ordinary user and after switching accounts.
- To verify retries, use a staging-only worker configuration that makes a Storage call fail. Delete a test listing, confirm the durable job records a retry, restore Storage access and confirm the next attempt clears the objects. Repeat after rolling back a database delete and with a photo-less listing.

## Builds

The EAS configuration uses SDK 56 build images. `preview` targets an internal Android APK and an iOS device build. `simulator` targets an iOS simulator when invoked with `--platform ios`. `production` targets a signed Android AAB and iOS IPA. The configured app identifier is `com.bananamarketplace.app` on both stores and still requires owner confirmation and registration.

Sign in through the owner-authorized Expo account and link the project from this folder. Add the staging Supabase variables to the Expo `preview` environment. Run `npx eas-cli@latest build --platform all --profile preview` once the owner grants build access. Verify physical devices before creating production artifacts. See the [release notes](STORE_SUBMISSION.md) for signing and submission requirements.

## Restore the release branch

```bash
git clone -b development/release-readiness Banana_Marketplace_Release_Readiness.bundle Banan-release
cd Banan-release
git remote set-url origin https://github.com/Aboamjad88/Banan.git
```

After GitHub grants the connected integration **Contents: Read and write**, push the named development branch. The `fix-photo-cleanup` ref carries the separate PR #2 patch. Keep both branches for review.
