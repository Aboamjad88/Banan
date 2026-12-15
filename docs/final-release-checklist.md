# Release checklist — December 20 target

## Verified development work

- [x] [Banana-Test privacy migration](https://github.com/Aboamjad88/Banan/commit/7cb6e4475aa6b430bf143286de722e50f22564db) applied as version 20261215194000. Function bodies and permissions match the tested source. Checked listing, chat, message, block and moderator counts were unchanged.
- [x] Live ordinary-user denial and temporary moderator queue checks passed. The temporary grant was rolled back.
- [x] [Full regression](https://github.com/Aboamjad88/Banan/actions/runs/49630354983) passed 242 JavaScript tests, eight isolated database suites, mobile type/lint, both exports and iOS native generation.
- [x] [Private Android APK](https://expo.dev/accounts/aboamjad/projects/banana-marketplace/builds/4e7d67b7-5e0d-4a76-a983-1711d3c3e302) built from 7cb6e4475aa6b430bf143286de722e50f22564db. [Signature, Banana-Test isolation and zero recorded spend verified](https://github.com/Aboamjad88/Banan/actions/runs/49635290995). SHA-256 df6d30115ad2b90b9b7a9dd438f6cd9b12b638050263e5545e303011590401dd.
- [x] [Chat history refresh fix](https://github.com/Aboamjad88/Banan/commit/d929e2f552043bd5c22b0a3bb74553c6f67be792) preserves loaded older messages while revalidating them. The guarded build passed 250 JavaScript tests, eight isolated database suites, type checking, lint and Android export. [Build workflow](https://github.com/Aboamjad88/Banan/actions/runs/49643311076).
- [x] [Updated private Android APK](https://expo.dev/accounts/aboamjad/projects/banana-marketplace/builds/63931af4-457d-40c5-b2bd-820fbebb12be) built from d929e2f552043bd5c22b0a3bb74553c6f67be792. [Signature, Banana-Test-only endpoints, chat fix and zero recorded EAS spend verified](https://github.com/Aboamjad88/Banan/actions/runs/49652878661). SHA-256 84910878b2957087f5ffc3c4296a5b0fae1996c157cc4b64e462cd5e39f9f914.
- [x] Offline Android and iOS native prebuilds passed with staging identities and icons. No signed iPhone build was produced.
- [x] Offline iOS staging configuration, export, native project and icon verified in the full regression.
- [x] Store copy and privacy disclosure drafts prepared. See store-review-preparation.md and store-privacy-disclosures.md.
- [x] [All 18 security-definer warnings reviewed](security-definer-review-2026-12-15.md). The chat privacy fix is deployed to Banana-Test. Intentional authenticated RPC warnings remain.

## Subsequent development and verification

- [x] [Web SDK integrity hardening](https://github.com/Aboamjad88/Banan/commit/7429184de00cc833631a4c99adcf28cc7a28804f) pins the credential-handling web pages to the same SHA-384 protected SDK as the admin page. The unprotected fallback was removed.
- [x] [Signed APK permission audit](https://github.com/Aboamjad88/Banan/actions/runs/49656114031) identified overlay and legacy external-storage write permissions in the current APK.
- [x] [Permission hardening](https://github.com/Aboamjad88/Banan/commit/8531da40aa6201b32cc08de2373d24cd765ef69e) blocks those permissions in the development configuration. Offline Android prebuild confirms manifest merge removal directives and disabled backups. Related tests passed.
- [x] [Hardened private Android APK](https://expo.dev/accounts/aboamjad/projects/banana-marketplace/builds/ff8b6f11-1062-43af-abbd-b9c8323d9c56) built from 8531da40aa6201b32cc08de2373d24cd765ef69e. [Build succeeded](https://github.com/Aboamjad88/Banan/actions/runs/49656570838) after the exact SHA approval and free-allowance checks passed.
- [x] [Signed APK verification](https://github.com/Aboamjad88/Banan/actions/runs/49661282177) confirmed the source SHA, Banana-Test-only Supabase configuration, signature, chat fix, and absence of overlay, legacy write, camera and microphone permissions. SHA-256 a03914809094ce309f7b65be0d166f6bbd048da07c04d7a3a4345fe9c53e059e. Post-build recorded EAS spend was zero.

## Owner-dependent gates

- [ ] Test the signed APK on Android and check device behavior.
- [ ] Provide eligible Apple signing and provisioning, then authorize a signed iPhone build and test it.
- [ ] Confirm privacy disclosures, data retention, support and deletion URLs, store accounts, agreements, screenshots and reviewer access.
- [ ] Approve any paid services or upgrades. Leaked-password protection remains a paid-plan consideration.
- [ ] Authorize production configuration, store submission and release separately.

No production changes or store submissions were made. Automated checks cannot establish physical-device behavior or store approval.
