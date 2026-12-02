# Banana Marketplace mobile

This Expo app uses native React Native screens for iPhone and Android. It includes guest browsing, city and title search, listing photos and details, email sign-in for existing accounts, marking a listing sold and reporting a listing. The default city is Bosaso. Sessions are held in memory while secure session persistence is pending.

## Run locally

1. Run `npm ci`.
2. Copy `.env.example` to `.env.local` and set the staging Supabase URL and publishable key. Use a staging project with the same schema and storage policies as Banana. Only public client credentials belong in these variables.
3. Run `npm run ios` or `npm run android` with the appropriate simulator or development runtime.
4. Run `npx expo lint` and `npx expo export --platform ios --platform android` for local source checks.

The EAS profiles define internal and production build targets. Set the EAS project and environment variables after linking the owner's account. Confirm the proposed `com.bananamarketplace.app` identifiers before registering them with Apple or Google. Store signing, device tests and submission are pending.

## Moderation staging setup

The root `admin.html` uses the Banana Supabase project configured in that file. Point a staging copy at staging before testing. Apply the root moderation migration to staging and have the project owner insert the designated moderator's Auth UUID into `banana_private.moderators`. Verify the queue and both review decisions with moderator and ordinary test accounts. Review decisions close queue entries and appear under Reviewed reports. Content removal, account sanctions and a moderator activity screen remain pending.

## Public release gates

- Complete native posting and JPEG uploads, listing editing and deletion, favorites, inbox and chat, and account creation, recovery, blocking and deletion.
- Complete Somali copy and verify the Bosaso experience on both platforms over slow connections.
- Verify production-equivalent Supabase policies in staging and provide reliable recovery for any pending photo cleanup.
- Prepare app icons, screenshots, disclosures, public support and deletion URLs, and store reviewer access.
- Build and test signed binaries, complete any required Play closed test, and obtain owner approval for production submission.
