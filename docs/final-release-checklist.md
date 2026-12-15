# Release checklist — December 20 target

## Development checks

- [x] Marketplace listing, chat, photo and authorization regression suites in safety CI.
- [x] Moderator queue pagination, role denial, revocation and retained report tests in isolated PostgreSQL.
- [x] Private view lifecycle and deletion-preview isolation tests.
- [x] Mobile TypeScript, lint, Android export and offline iOS configuration checks.
- [x] Draft store copy and platform privacy disclosure mapping in store-privacy-disclosures.md.
- [x] Banana-Test private Android APK verified separately. See android-staging-apk-handoff.md and the signed build verification run for the exact source SHA.
- [ ] Verify any newer mobile changes in an updated signed APK before release. The saved-listing visibility fix requires a fresh build.

## Owner-dependent release gates

- [ ] Review final privacy answers against production SDK settings, retention and deletion practices. Confirm public privacy and support URLs.
- [ ] Approve any cost for a new Android build if free allowance cannot be verified.
- [ ] Provide eligible Apple signing and provisioning for a signed iPhone build.
- [ ] Complete real-device Android and iPhone checks, including background privacy, icon rendering and accessibility.
- [ ] Confirm store accounts, agreements, reviewer access, screenshots and final listing metadata.
- [ ] Authorize production configuration, submission and release separately. No production changes or submissions have been made.

Automated tests use isolated fixtures. They cannot establish device behavior,
production data retention or store approval. Record actual CI run links and
artifact source SHAs when approving a release.
