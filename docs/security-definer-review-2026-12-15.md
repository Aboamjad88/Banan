# Banana-Test security-definer review — 2026-12-15

The advisor returned 18 authenticated SECURITY DEFINER warnings. The catalog
review found empty search paths and no anonymous EXECUTE on each. These are
privileged RPCs, and the checks below are part of their security boundary.
They remain callable by authenticated clients where the app needs them.

| Function | Authorization and reason for elevated access |
| --- | --- |
| banana_accept_marketplace_rules | Requires the current user and exact rules version; writes private acceptance for that user. |
| banana_admin_queue | Checks moderator membership before reading private queues; bounds cursor and page size. |
| banana_can_write_listing_photo | Checks the current seller, canonical path and unpublished owned draft; locks the draft during storage writes. |
| banana_chat_allowed | Reads private block relationships for RLS. The applied Banana-Test migration restricts queries to existing conversations or buyer contact with an approved visible seller listing. |
| banana_close_message_report | Requires moderator membership and only closes an open report. |
| banana_complete_account_deletion | Requires moderator membership and checks for remaining account data and photos before marking a request complete. |
| banana_marketplace_rules_accepted | Reads only the current user's private acceptance. |
| banana_moderation_reports | Checks moderator membership; legacy bounded report reader. |
| banana_open_chat | Requires a signed-in buyer, visible approved listing and block check. The applied Banana-Test migration locks the listing against concurrent changes. |
| banana_pending_account_deletions | Checks moderator membership; legacy bounded private request reader. |
| banana_pending_listings | Checks moderator membership; legacy bounded pending-listing reader. |
| banana_pending_message_reports | Checks moderator membership; legacy bounded private report reader. |
| banana_publish_native_listing | Locks the current seller's draft and checks canonical storage objects before publishing. |
| banana_remove_reported_listing | Checks moderator membership, records a review and deletes only the reported seller's listing. |
| banana_report_message | Copies only a message from a conversation in which the current reporter participates. |
| banana_request_account_deletion | Requires an existing signed-in account and creates a request for that account only. |
| banana_review_listing | Checks moderator membership, pending revision and photo availability before changing review state. |
| banana_review_report | Checks moderator membership, decision and report existence; preserves the first decision. |

The background cleanup routines deny authenticated execution and are outside
the 18 warnings. banana_inbox is SECURITY INVOKER. Do not revoke all RPC
permissions or convert private-table operations to invoker functions without
checking the callers and RLS.

## Fix and verification

The development migration 20261215194000_restrict_chat_permission_probes.sql
reduces arbitrary block-status probes and excludes hidden listings from direct
chat creation. A buyer can still infer whether contact is available for a
public listing, and existing conversation participants can check their own
conversation. This is necessary for messaging. Tests cover unrelated account
pairs, participant access, blocking, hidden listings and direct inserts.

[Full isolated regression](https://github.com/Aboamjad88/Banan/actions/runs/49616181205)
passed. The migration was applied to Banana-Test using the supported migration API.
The API assigned version 20261215194000; this filename matches that recorded
version. Deployed function bodies and permissions were verified, ordinary-user
access was denied, and checked row counts remained unchanged. Production was
untouched. Repeat the checks after any future deployment.

The separate leaked-password advisor warning remains. Supabase documents
this feature as requiring Pro or above. No upgrade is authorized.


## Current confirmation — December 15, 2026

A fresh read-only Banana-Test advisor query still reports the same 18
authenticated function warnings and one leaked-password-protection warning.
The function-level read-only checks found 21 public Banana SECURITY DEFINER
functions in total, with empty search paths on all, no anonymous execution,
and no authenticated execution for the three background cleanup routines.

The account deletion migration versions 20261202063452, 20261215054828 and
20261215194000 are present in Banana-Test migration history. The three deletion
RPCs have no anonymous execution and use an empty search path. Request creation
requires the signed-in account. Queue reading and completion check moderator
membership. Completion also checks account data, messages and pending photo
cleanup before marking the request complete.

The isolated [deletion and moderation database regression](https://github.com/Aboamjad88/Banan/actions/runs/49630354983)
passed. It verified that repeated requests are idempotent, ordinary users cannot
read or complete moderator requests, deletion completion waits for the account
data and photos to be removed, and the request leaves the pending queue after
completion. The request was exercised with synthetic data, not a real user's
account.

Supabase documents leaked-password protection as available on Pro and above
(https://supabase.com/docs/guides/auth/password-security). It cannot be enabled
under the current no-purchase constraint. The setting remains unchanged.
