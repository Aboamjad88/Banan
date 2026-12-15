# Release checklist — December 20 target

## Verified development work

- [x] [Banana-Test privacy migration](https://github.com/Aboamjad88/Banan/commit/7cb6e4475aa6b430bf143286de722e50f22564db) applied as version 20261215194000. Function bodies and permissions match the tested source. Checked listing, chat, message, block and moderator counts were unchanged.
- [x] Live ordinary-user denial and temporary moderator queue checks passed. The temporary grant was rolled back.
- [x] [Full regression](https://github.com/Aboamjad88/Banan/actions/runs/49630354983) passed 242 JavaScript tests, eight isolated database suites, mobile type/lint, both exports and iOS native generation.
- [x] [Private Android APK](https://expo.dev/accounts/aboamjad/projects/banana-marketplace/builds/4e7d67b7-5e0d-4a76-a983-1711d3c3e302) built from 7cb6e4475aa6b430bf143286de722e50f22564db. [Signature, Banana-Test isolation and zero recorded spend verified](https://github.com/Aboamjad88/Banan/actions/runs/49635290995). SHA-256 df6d30115ad2b90b9b7a9dd438f6cd9b12b638050263e5545e303011590401dd.
- [x] Offline iOS staging configuration, export, native project and icon verified in the full regression.
- [x] English and Somali store copy drafts, privacy disclosure inventory, icons and Google Play feature graphic prepared. See [store review preparation](store-review-preparation.md) and [privacy declarations](store-privacy-disclosures.md).
- [x] Offline store asset validation passes with `node mobile/scripts/verify-store-assets.cjs`.
- [ ] Capture real native screenshots and validate them using the [capture guide](store-screenshot-capture.md).
- [x] [All 18 security-definer warnings reviewed](security-definer-review-2026-12-15.md). The chat privacy fix is deployed to Banana-Test. Intentional authenticated RPC warnings remain.

## Owner-dependent gates

- [ ] Test the signed APK on Android and check device behavior.
- [ ] Provide eligible Apple signing and provisioning, then authorize a signed iPhone build and test it.
- [ ] Confirm privacy disclosures, data retention, support and deletion URLs, store accounts, agreements and reviewer access. Capture and inspect native screenshots.
- [ ] Approve any paid services or upgrades. Leaked-password protection remains a paid-plan consideration.
- [ ] Authorize production configuration, store submission and release separately.

No production changes or store submissions were made. Automated checks cannot establish physical-device behavior or store approval.
