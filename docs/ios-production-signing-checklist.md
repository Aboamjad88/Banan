# iPhone production cutover and signing acceptance checklist

**Draft, preparation only. No approval to change production, purchase services, merge, sign, submit or publish.** This checklist complements `production-cutover-legacy-review.md` and the release metadata draft; it does not replace the individual approvals or test evidence.

## 1. Recovery and live-backend change plan
- [x] December 22: one-time encrypted archive, exact 45 app/Auth/Storage tables and 12 original images; isolated native PostgreSQL and photo recovery passed. Temporary secrets removed. Archive expires under the configured 30-day retention; no recurring backup promise.
- [ ] A separate managed Supabase recovery target, supported provider recovery procedure, isolation and any cost approved. Verify Auth login/session handling, storage API/object bytes, ownership, roles/grants/RLS, custom auth/storage triggers and policies, relevant extensions/configuration and Realtime. Do not restore actual accounts into Banana-Test.
- [ ] Reconfirm fresh production state and reconcile writes since the archive; capture any fresh approved encrypted backup needed. Confirm maintenance and rollback criteria before changes. Verify exact migration order and legacy web client dependencies.
- [ ] Receive specific production authorization for the reviewed change set, including private bucket changes through supported Storage operations, legacy listing hold and Realtime changes. Do not alter managed provider DDL or publish any unreviewed items.
- [ ] In an approved maintenance window, apply only reviewed changes and halt on unexpected counts, identities, permissions or data access. Follow the operator sequence in `production-cutover-legacy-review.md`; no automated deletion or batch approval. Keep users isolated until post-change checks pass.
- [ ] Verify production buyer/seller/visitor and moderator boundaries, direct Storage and cached public URL behavior, photo upload and access, account eligibility, two-account chat, reports/blocking, verified deletion handling, and rollback readiness. Keep evidence redacted and avoid production personal data in CI or GitHub.

## 2. Store and policy gates
- [ ] Owner and applicable legal review of actual terms, privacy policy, retention and account deletion operations; no draft banner or unverified promises in production.
- [ ] Publish owner-approved public HTTPS support, privacy and account deletion instruction pages; verify on an unauthenticated device. Publish only with approval.
- [ ] Confirm Apple App Store Connect production record, correct production bundle ID `com.bananamarketplace.app`, store name and countries/regions actually available, release settings and accurate app privacy/age declarations. Provide approved reviewer access and instructions with safe testing data, valid contact and real screenshots. Keep credentials in the approved secure provider channels.
- [ ] Review final built-app data collection and bundled SDK manifests/reasons; reconcile with App Store privacy answers and the final policy. Do not use the provisional offline manifest as approval.

## 3. Production EAS guard and signed release
- [x] Production EAS profile is fail-closed; profile and explicit client-side marker block real production builds on this development candidate. Unexpected non-staging EAS workers are also blocked. TestFlight stays on Banana-Test. Only exact offline provisional identity generation is allowed.
- [ ] After the backend and final privacy gates above pass, implement and review a narrow replacement for the temporary hard lock: exact approved production backend and non-privileged publishable configuration; verified final privacy manifest; production app identity; explicitly authorized iOS-only build profile and reviewed immutable commit. No bypass through offline preflight or generic environment toggles. Android production remains deferred.
- [ ] Verify Apple's valid production distribution signing capability and credentials via secure account access, available no-additional-cost build capacity, and exact owner authorization for the signed iOS build. Do not buy a membership, upgrade provider plans, or expose private keys.
- [ ] Generate and verify the actual signed artifact for the approved commit: bundle ID, version/build, entitlements, signing, embedded privacy manifest and production backend selection. Upload only with approval. No TestFlight staging artifact may be mistaken for the production App Store artifact.
- [ ] Complete physical build acceptance and approved reviewer access; verify the exact selected build and final listing and obtain specific public submission/release authorization. Apple approval and regional availability are external gates, not a guaranteed launch date.

A failed or unverified prerequisite remains a stop condition for the corresponding live or signing action, not a reason to stop independent preparation.
