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
   seller ID pairs from the approved pre-cutover snapshot. Preserve NULL
   seller IDs exactly for ownerless rows. Keep the manifest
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
   key) and nullable UUID `seller_id`; load the reviewed pairs using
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
   requirements. Keep ownerless listings pending until the operator verifies
   the real owner and separately approves a safe remediation. Never infer an
   owner from a display name, assign a random account, add fake photos or
   remove legacy rows automatically.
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


## Pre-cutover catalog drift control (read-only)

Run `supabase/ops/fingerprint-cutover-catalog-readonly.sql` separately on the
verified target through the operator's authorized read-only connection. Confirm
the exact project ID out of band, maintain the same database version, execution
role and search path for reproducible comparison, and export only its three-column
JSON result array (kind, object_name, fingerprint). Never export user rows,
credentials, plaintext function bodies or policy expressions. Keep the inventory
in a restricted operator workspace outside Git, CI logs and chat.

Use the offline comparator:

```sh
node supabase/ops/compare-cutover-catalog.cjs summarize approved-inventory.json
node supabase/ops/compare-cutover-catalog.cjs compare approved-inventory.json current-inventory.json
```

The first command reports a canonical inventory fingerprint and count. Confirm
the approved baseline is for the same target and exact reviewed point in time;
a prior aggregate fingerprint is not authorization. The comparison reports counts
by object kind, not names or definitions. Exit 0 means exact identity and hash
match within scope, 1 means added/missing/changed entries, 2 means invalid input.
Halt on either nonzero exit and investigate privately. In particular, a same-count
change to a policy, trigger, constraint or function must not pass. Capture the
fresh approved baseline before the maintenance window and repeat before applying
changes. Do not compare staging to production as if equality is expected; use the
two reviewed inventories to plan differences and explicitly verify the intended
post-migration state.

Scope includes app schemas, non-extension app relations and routines, selected
Auth/Storage boundaries, effective anon/authenticated/service-role relation,
column, schema and routine privileges, policies, constraints, noninternal triggers,
Realtime publication and photos bucket configuration. It is not a complete
catalog/backup or release authorization: sequences, indexes outside constraints,
default privileges, other roles, provider tables/routines outside scope, Auth
configuration, API exposure, object contents, data-level changes and old URLs
still require separate verification. Matching fingerprints cannot prove recovery,
operational quiescence or enforcement through hosted APIs. Do not expose the
public app or perform a migration based on this check alone.


## Exact migration inventory gate (offline)

The reviewed manifest pins 23 SQL files to source commit
`d8cfcd0a408e41a9ec5427a0667c60baf0027173`. Obtain the migration history
from the verified project using the read-only migration listing. Export only
the version strings as a JSON array (14 digits per version), outside Git and
CI. Never substitute guessed versions for an unavailable or failed listing.

From the repository root:

```sh
node supabase/ops/verify-reviewed-migrations.cjs legacy-empty production-history.json
node supabase/ops/verify-reviewed-migrations.cjs candidate-complete staging-history.json
```

Use the second mode for the fully migrated isolated recovery rehearsal and
for the separately approved production post-check. The legacy mode accepts
only an empty recorded migration history; this does not imply an empty
database or safe automatic migration. Both modes require the exact filename
inventory and exact SQL bytes (Git blob identity, not a signature or proof of
database execution). Exit nonzero on any mismatch; stop rather than repair,
mark, skip, rename or automatically apply any migration. Any intentional
migration change requires a freshly reviewed manifest and a new rehearsal.
The script never connects to a database and always reports
`authorizedToApply: false` on success.

The fresh Banana-Test recovery archive must also cover account-specific
message read markers, which were absent from the older 54-table staging
archive. Successful inventory verification does not prove schema equivalence,
data recovery, API restrictions, or the ability to roll back. All existing
production approval, backup, maintenance and visibility gates remain in force.

## Project-bound migration evidence (offline)

Before any separately approved cutover, capture a fresh migration inventory directly from the verified project dashboard or trusted management connection. Keep project-specific inventory files private. Record the observed project reference with the returned migration rows as an object with `projectRef` and `migrations` (each row has `version` and `name`). Obtain the expected project reference separately from the operator-approved target; never copy it blindly from the captured inventory.

Run `node supabase/ops/verify-target-migrations.cjs legacy-empty EXPECTED_PROJECT_REF PRIVATE_INVENTORY_JSON` for a verified legacy-empty history, or use `candidate-complete` for a fully recorded candidate. The checker verifies the declared project reference, exact migration version/name set and reviewed Git blob identities. It rejects unknown, partial, duplicate, or mismatched histories. Its result never authorizes applying migrations. This is a consistency check, not cryptographic proof of inventory origin, proof of actual database schema parity, or a migration/rollback command. An empty migration history does not mean an empty database. Stop on any mismatch and conduct separately authorized catalog and data review; never repair the history or apply automatically.
