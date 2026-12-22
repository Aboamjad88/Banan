# Production cutover: unreviewed legacy listings

**Preparation only. Not authorized to run against production.** The old
listing-review migration assigns existing rows approved state by default,
without a moderator decision. The current release candidate must not expose
unreviewed old content, including old rows without a valid photo.

## Operator sequence and stop conditions

1. Verify an encrypted production database/Auth and original-photo backup and
   isolated recovery. Review the exact production target, pre-change catalog,
   row counts, and complete migration set. Verify consumer dependencies and
   approve a maintenance window in which old clients cannot serve or change
   listings, messages or photo URLs. Plan for previously cached/signed/public
   URLs and test the actual Storage API; database state alone is not proof
   that older public URLs stopped working.
2. Capture a private, operator-reviewed manifest of existing listing ID and
   seller ID pairs from the approved pre-cutover snapshot. Keep the manifest
   encrypted and out of Git, CI, public reports and chat. Determine the exact
   count from that snapshot (never assume the earlier observed aggregate is
   still current). Do not add synthetic or already moderated listings to the
   manifest. Review existing rows and history without deleting anything.
3. Apply only the separately approved, rehearsed migration sequence with
   maintenance still enforced. The historical migration default briefly
   creates approved states, so do not reopen public access before the hold
   and all privacy checks. Do not remove an older photo policy or change
   Realtime publication membership without the exact approved change set.
4. After the migration set has been verified, the separate operator SQL
   candidate `supabase/ops/hold-unreviewed-legacy-listings.sql` can be
   evaluated only with the separately authorized exact manifest and count.
   Use a verified database-operator connection, explicit transaction, and
   session-local settings. Create an **ON COMMIT DROP** temporary table
   `pg_temp.banana_legacy_hold_manifest` with UUID `listing_id` (primary
   key) and UUID `seller_id` (not null); load the reviewed pairs using
   parameters, and set `banana.cutover_expected_legacy_listings` using
   `set_config(..., ..., true)` with the verified positive count. The script
   requires operator role, checks the entire candidate population and exact
   ID/owner pairs, and fails closed if rows, count, status, revision or
   moderation history differ. It requests bounded locks/timeouts and updates
   only review status to pending; it does not create a permanent function,
   change listing identity, or delete rows. Roll back on any error or
   unexpected count. Commit only on separate exact authorization and verified
   state, and keep maintenance in place if anything fails.
5. Reconcile pre/post counts, IDs, listing contents, photo metadata and actual
   objects, conversations, messages and moderation records. Verify anonymous
   and buyer listing and photo visibility, owner access, moderator pending
   queue, no new chat on held listings, and existing conversation history.
   A photo-less legacy listing must stay held until it meets the real review
   requirements. Do not add fake photos or remove legacy rows automatically.
6. Only appropriately authorized moderators may individually approve
   legitimate listings using the existing guarded review flow. Recheck that
   approved photos and buyer messaging work while held listings remain
   private. No batch approval or automatic test-fixture publication.
7. Do not expose or sign the final production app until the production
   cutover, actual Storage and mobile flows, legal/support pages, store
   declarations and reviewer access are verified. The current candidate has
   only isolated test evidence.

Any mismatch, incomplete backup/recovery, unverified maintenance mode,
unexpected RLS result, unverified photo operation, or missing specific owner
approval stops the cutover. This candidate is not a recovery strategy or
authorization to alter the live database.
