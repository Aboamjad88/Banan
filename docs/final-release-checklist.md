# Release checklist — December 20 target

Full regression [CI run](https://github.com/Aboamjad88/Banan/actions/runs/49601984075) passed 241 JavaScript tests, eight isolated database suites, mobile type/lint checks, Android and iOS exports, and iOS native generation.

## Development checks

- [x] Marketplace listing, chat, photo and authorization regression suites in safety CI.
- [x] Moderator queue pagination, role denial, revocation and retained report tests in isolated PostgreSQL.
- [x] Private view lifecycle and deletion-preview isolation tests.
- [x] Mobile TypeScript, lint, Android export and offline iOS configuration checks.
- [x] Draft store copy and platform privacy disclosure mapping in store-privacy-disclosures.md.
- [x] Banana-Test private Android APK verified separately. See android-staging-apk-handoff.md and the signed build verification run for the exact source SHA.
- [x] Saved-listing visibility fix included in the [verified signed Banana-Test APK](https://expo.dev/accounts/aboamjad/projects/banana-marketplace/builds/f66e8e10-866b-4e9a-9a0e-9e9ba6599d96), source d44bd6b073fb1277f661f62f1de5bfed88017dde. [Signature and zero recorded spend verification](https://github.com/Aboamjad88/Banan/actions/runs/49608720123) passed.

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
