# Banana Marketplace release readiness

Development candidate only. No merge, store publication, production change or paid action is approved by this checklist.

## Security and data

- [ ] Review the new signup declaration migration and client compatibility. It rejects missing, false, malformed or stale declarations on new Auth records. Existing accounts are unaffected. It is self-attestation and does not verify age or grant marketplace rights.
- [ ] Confirm the identity-bound age and marketplace acceptance gates on listing publication and chat. Preserve blocking, unrelated-account probe restrictions and private photo access.
- [ ] Run the JavaScript, database, mobile typecheck/lint, unsigned Android and iOS exports, iOS native checks and signing-input tests. Check the candidate's GitHub Actions run.
- [ ] Verify real signup and login on Banana-Test after a separately approved migration and compatible build. Check that normal users cannot access moderator queues or complete deletion.
- [ ] Verify real private photo upload, signing, publication, moderation and cleanup. The Banana-Test function inventory and scheduler inspection found no deployed photo-cleanup worker or cron job. Simulated Storage tests do not prove real uploads or cleanup.
- [ ] Verify live two-user chat, Realtime delivery and blocking using temporary staging accounts. Remove all temporary records afterward.
- [ ] Verify account deletion through the actual operational workflow, including Auth, Storage, cleanup queue and restricted completion checks. A deletion request alone does not erase data.

## Android

- [ ] Use the play-internal profile with the Banana-Test staging package and isolated update channel. Check exact source SHA, signed AAB, upload key, unique version code and Play Console package.
- [ ] Confirm free build quota and no extra cost. The zero-cost variable is an owner attestation, not a billing check.
- [ ] Separately authorize any signed build, Play Console upload, internal release and tester invitations. Keep Play Protect enabled.

## iPhone

- [ ] Run unsigned staging export and native configuration checks. Review bundle ID, entitlements, permissions, icons and privacy manifest.
- [ ] Validate the existing Apple team, distribution certificate and staging provisioning profile locally. Never commit keys or device identifiers.
- [ ] Physical testing and signed distribution require the owner's valid signing setup and separate cost approval.

## Store and privacy

- [ ] Review Somalia Data Protection Act requirements for cross-border transfers and controller registration where applicable. Check Canadian privacy obligations for the operator and confirm all processor terms. See the [Somalia DPA legislation](https://dpa.gov.so/regulatory-framework/reg1) and [BC privacy guidance](https://www.oipc.bc.ca/documents/guidance-documents/1371).
- [ ] Approve the [privacy policy](privacy-policy-for-approval-20261216.md), terms, support contact and retention targets.
- [ ] Implement and verify deletion operations, photo cleanup, log retention and backup/restore retention. Verify provider settings and data regions before public claims.
- [ ] Confirm public support, privacy and account-deletion URLs; prepare final screenshots from verified devices and complete age, content, data-safety and App Privacy declarations.
- [ ] Approve the [SMS proposal](sms-provider-approval-20261217.md) before any paid messages or phone-auth activation.
- [ ] Complete device tests and independent release review before requesting any production or store action.

## Verification evidence

The [safety run for 86e39f7](https://github.com/Aboamjad88/Banan/actions/runs/50242908161) passed 319 JavaScript tests, 12 isolated database suites, 8 iOS verifier tests, TypeScript, lint, Android export and unsigned iOS export/native checks. The signup guard is a candidate migration and is not deployed to Banana-Test.

Banana-Test catalog and authorization checks passed for private photos, moderator denial, eligibility and chat restrictions. The [transaction-only marketplace regression](../tests/supabase-marketplace-staging-regression.sql) also passed with synthetic identities, including age denial, listing and photo-path gates, chat and blocking, deletion requests, and moderator access. Its fixtures were rolled back. The messages and chats tables are in the Realtime publication. A live synthetic sign-in attempt failed because the manually created fixture had a null confirmation token. This does not establish whether normal signup works. Live delivery and actual upload/cleanup remain unverified. Temporary test records require cleanup confirmation.
