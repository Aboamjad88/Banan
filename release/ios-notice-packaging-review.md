# iOS notice packaging review only — 2026-12-26

Offline preflight candidate, not distribution clearance. Exact notice/index
bytes from source review commit 64a7469c8c4c2d0e63395bb592ead62762e6c7c1
are preserved (47 verified texts; 56 mapped JS package paths). Only guarded
dummy-backend offline iOS preflight attaches ThirdPartyNotices-REVIEW-ONLY.txt.
Normal iOS builds reject residual review resource references; clean staging
generation excludes it. Production signing gate unchanged. No new dependency.

Verified indexed byte spans, single generated resource reference, generated
privacy declaration against draft (Expo normalizes the absent required-reason
list to empty), repeated prebuild, production config rejection, direct
residual resource rejection, clean staging prebuild, typecheck and lint.
The Python verifier can inspect notice bytes in a future unsigned .app.
This does not certify final compiled app privacy or distribution rights.

Remaining: reconcile linked SDKs, fonts/assets and actual SDK privacy
manifests, complete final notices and required presentation, verify final
archive, coordinate native/backend policy and reviewer access. Do not sign
or upload this review-only resource.
