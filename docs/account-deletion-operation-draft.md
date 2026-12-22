# Account deletion operation — draft, not authorized for live use

Revision: December 22, 2026. Owner approved the target of 30 calendar days
after verified approval; the actual process, legal policy and completion
notice still require verification. Start with a fictional disposable
Banana-Test account only and obtain separate authorization before any real
deletion. Never test by deleting Harun's existing account.

Apple requires the deletion process to be transparent, with a communicated
timeframe and confirmation of actual completion for manual deletion.
Reference: https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/

## Operator acceptance checklist

- [ ] Assign the authorized operator monitoring the support inbox every day
      and a backup operator, without giving ordinary users moderator access.
      Restrict account requests, evidence and the private request ledger to
      necessary authorized personnel; do not record personal data in Git,
      public notes, chat, screenshots, CI logs or test artifacts.
- [ ] Receive an in-app request or an email from the requester. Verify
      ownership promptly through the approved account access/recovery process;
      do not request a password, a one-time code or unnecessary identity
      documents. Do not rely solely on the text of an email or a display name.
      If ownership is uncertain, inform the requester through a safe channel
      and escalate; do not erase a different person's account.
- [ ] Privately record the opaque case ID, exact account ID, original request
      timestamp, verified approval timestamp, approver, due date (30 calendar
      days after verified approval, or earlier if applicable requirements
      demand it), current status and minimal proof of communication. Do not
      delay verification to meet the target. The current request table does
      not record verified approval/due date; this ledger is a separate required
      operational control, not an existing deployed feature.
- [ ] After verified approval, acknowledge the request, communicate the due
      date, and explain that the completion notice comes later. Capture only
      the minimum necessary verified contact method while the account still
      exists; do not create a new permanent user record to send a notice.
- [ ] Review applicable holds or minimum decision-record retention with the
      authorized reviewer. Record the reason, scoped records, owner, review
      deadline and lawful basis where required. Never automatically delete
      case evidence solely because 90 days have elapsed. Separate retained
      evidence from the active account and keep access restricted.
- [ ] Obtain the exact deletion authorization. An authorized operator must
      remove the account and associated personal data in the correct project,
      including Auth, profiles, listings and drafts, saved listings, chats,
      messages and related storage objects, except documented required retained
      records. Verify foreign-key cascades, session invalidation, storage bytes
      and any photo-cleanup jobs; do not manipulate Storage metadata as a
      substitute for file deletion. Do not proceed if any verification fails,
      or a required backup/recovery safeguard is missing.
- [ ] In the moderator tool, the existing
      `banana_complete_account_deletion` RPC is a **completion guard**, not a
      deletion operation. It rejects an account that still exists or has
      checked residual records or photos; it is not proof of absence in every
      possible data store. Check all release-specific data and documented
      exceptions separately. Confirm the guarded result and actual completion
      timestamp; a received-request timestamp is not a completion receipt.
- [ ] Only after verified removal and successful completion recording, send
      the completion notice through the verified contact channel. Record
      whether delivery succeeded, and handle failures without revealing that
      an unrelated address owns an account. Remove unnecessary contact details
      according to the approved legal retention schedule.
- [ ] Before restoring any encrypted backup, reconcile all completed deletion
      requests and reapply required deletions; never expose restored personal
      records before this is done. Backup target is a maximum 30 days. A one-time encrypted snapshot and
      isolated native database/photo recovery passed December 22; full managed
      service recovery and recurring backup operations remain unverified.

## Offline deadline diagnostic — synthetic testing only until authorized

The repository includes `supabase/ops/review-deletion-deadlines.cjs` to
calculate the maximum 30-calendar-day deadline and detect late, due-today,
unverified or inconsistent requests and missing completion notices. It uses
UTC calendar dates (YYYY-MM-DD) consistently; the restricted ledger must still
keep the exact approval/request timestamps, applicable earlier deadlines,
case/account identifiers and verified evidence. Do not use the date-only tool
as a substitute for a legally required exact deadline or for ownership review.

Example (fictional date):
`node supabase/ops/review-deletion-deadlines.cjs maximum-due-date 2026-12-22`
prints 2027-01-21. To run the aggregate review, use
`node supabase/ops/review-deletion-deadlines.cjs review /secure/local/projection.json 2026-12-22`.

The JSON file must be a private, non-identifying projection with one row per
in-scope request. Each row has exactly these keys:

```json
[
  {
    "requestedDate": "2026-12-20",
    "approvedDate": null,
    "dueDate": null,
    "completedDate": null,
    "completionGuardVerified": false,
    "notice": "not-applicable"
  }
]
```

Fields are UTC dates or null as shown; approval requires a due date on or
before the maximum (earlier if applicable); completed records also require
the exact actually verified guard outcome and a notice of pending, sent, or
failed. Incomplete rows must use not-applicable and false guard. No names,
emails, notes, account IDs, case IDs, tokens or actual evidence may be passed
to the diagnostic. The operator must separately reconcile projection coverage,
duplicates, active legal holds and evidence with the restricted ledger. Keep
live projections out of Git, chat, build workflows and shared logs. No
network, DB writes, automatic deletion or messages. Exit 0 indicates no
flagged rows in the supplied projection, 1 calls for follow-up, and 2 is
invalid input: stop and reconcile. The result never verifies completeness or
actual removal, and never authorizes deletion. Use the separate operator
acceptance procedure and legal review above.

## Message templates — do not send until the workflow is authorized

**Acknowledgment, only after verified approval**

> We have verified and approved your Banana Marketplace account-deletion
> request. We aim to finish by [verified due date]. We will contact you when
> deletion has been verified complete. If an applicable legal or safety
> requirement prevents removal of particular information, we will explain
> the applicable limits as appropriate. Never share your password or codes.

**Completion, only after verified removal and guard success**

> Your Banana Marketplace account-deletion request was completed on
> [verified date]. Your account and associated data have been removed,
> except any records we are required to retain and have documented. If you
> have questions, contact bananamarketplace015@gmail.com.

The confirmation must accurately describe actual exceptions and verified
backup status; do not claim that all stored copies are erased if that is
unverified or backups still hold eligible data.

## Staging evidence and release checks

Use synthetic test identities and photos with separate ordinary and moderator
accounts. Verify in-app and email ownership review, duplicate/rejected requests,
cross-account denial, the 30-day due date, no false completion with residual
data, cleanup of actual synthetic photo objects, inability to sign in after
deletion, guarded completion and delivery of a notice to the dedicated test
inbox. Record only non-personal evidence. Complete a legal review and publish
approved policy/support/deletion pages at verified HTTPS URLs, then validate
against the exact signed app. The current isolated database and native tests
are not proof that the operator workflow or delivery is live.
