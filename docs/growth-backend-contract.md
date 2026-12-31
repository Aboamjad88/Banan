# Banana Marketplace growth development — isolated candidate

Created from the guest-first registration candidate. No production deployment, no new build, no hosted schema changes, and no notification spending are authorized by this branch.

## Working client candidates
- Startup marketplace rules: show the first-time guest acknowledgement (versioned locally) and check signed-in rules with the existing account-bound acceptance RPC. Guest acknowledgement is not proof of account/legal acceptance. Existing posting and messaging server guards remain. Account route is excluded so password recovery cannot be interrupted; check again on leaving that screen.
- Recently viewed: device-only, separate per account/guest, cap 20 IDs and last-view prices, clear button, re-fetch currently available public listings; no stored photos or seller details.
- Similar products: four recent public approved available same-category listings, excluding the current listing.
- Make an offer: validated USD amount becomes an editable chat draft. No automatic message, payment, binding agreement, or fake accepted offer.
- Sharing: native share sheet, including WhatsApp if installed, with a clearly labeled Banana-Test link. The matching web hash route lives on this branch and revalidates listing visibility. The website is NOT deployed; do not present that link as live. Production URL and universal link handling need a separate approved rollout.
- Price drops: compare device-local recent view price to newly fetched current listing price; display a factual in-app indicator. Push delivery remains a separate backend task.

## Server feature contracts — not deployed

These contracts were drafted after inspecting Banana-Test's existing UUID listing/chat/message/favorite columns and guest listing read privileges. No direct table access by clients should be added for private analytics.

1. **Seller reviews:** A verified, rules-accepted buyer may submit one review per eligible seller/listing interaction after both participants actually sent a message. The backend must derive participants from the chat, prevent self-review, block abuse, enforce one review per buyer/listing, require review moderation and support reporting/removal. Public aggregates only, minimum sample threshold (proposed 3 reviews); review text only after moderation; label them "interaction reviews," not verified purchases. Existing banned/blocked users and account deletion must be respected. Never disclose chat content or buyer email/phone.
2. **View counter:** Start with signed-in, non-owner unique viewers counted once per listing per UTC day; derive actor from authenticated session, listing must be published/approved/visible. Add anti-abuse rate limits; aggregate only, no device identifier, IP, or viewer list. Label accurately ("signed-in views"). Guest view counting requires a separate privacy review; do not silently create anonymous auth users.
3. **Seller response time:** Server computes the first seller reply after the first buyer message in each eligible conversation. Aggregate median only, and publish only with at least five qualifying conversations. No individual timestamps or message body. Exclude deleted/blocked conversations; distinguish "not enough data" from an invented response time.
4. **Price-drop notifications:** Explicit opt-in through a watch action; only notify when a public available opted-in listing decreases in price; deduplicate on account/listing/price-change event, revalidate on delivery, honor unsubscribe/device token deletion. Begin with in-app alerts; real mobile push requires credentials/setup, privacy review, and explicit spending approval as applicable.

## Staging acceptance gates
- Two fictional verified buyer/seller accounts; cross-account/guest denial tests; no fixture involving actual customers.
- Replay/deduplication/rate-limit cases, hidden/sold/moderation/blocked/deleted cases, evidence that no private chat rows or viewer IDs are exposed.
- Test first-time customer, signed-in accepted account, unaccepted account, offline retry, language switch, email callback/recovery, offer draft cancellation and no automatic messages.
- Verify list link from an installed and non-installed phone after a separately approved staging web deployment. Real WhatsApp messages require deliberate human action.
- Test actual iPhone guest screen and rules acceptance before submitting a new build. Current TestFlight and production remain unchanged.

The offline algorithms in tests/growth-metrics-prototype.mjs model expected semantics only. They are deliberately not a client authorization implementation and do not record metrics or send notifications.

## Second development pass — candidate implementation

The non-migration file `database-candidates/growth-metrics.sql` implements private RLS-enabled tables, a restricted dispatcher, one moderator-only queue/action, owner-independent daily deduplication, response-time thresholding, and opt-in in-app watches. The mobile client uses a default-off, Banana-Test-only feature flag. It is not a production migration and has not been executed. Static and helper tests are not a substitute for an actual PostgreSQL role/RLS test.

Design decisions: star ratings only in this candidate; one per eligible listing interaction, pending moderation; average per distinct buyer and minimum three buyers; withdrawing rejects the rating without allowing another submission. Moderators can reject a previously approved rating. View count means signed-in non-owner daily views in a rolling 30-day window, capped at 100 distinct views per actor per day, not unique people or all visits. Response time uses one earliest qualifying conversation per distinct buyer, rounded up to 15-minute intervals, minimum five buyers. No raw viewer IDs or chat content are exposed to customers. Price alerts are fetched on the app screen, not push notifications; customers may unsubscribe even when a listing is hidden or their rules acceptance has changed. An alert remains until acknowledged or unsubscribed; acknowledgement checks current price to prevent stale acknowledgement.

Before hosted testing: verify schema is not exposed, use fictional accounts, confirm no real customer identifiers enter tests, exercise moderator denial/approval, check account deletion and block changes, benchmark response aggregate and rate-limiting, establish periodic purging of expired views (the current candidate purges the acting account's expired views on new view; dormant-account retention requires a job), review App Store privacy declarations and privacy notice. Provide moderation UI/report workflow before customer rollout. No real notification delivery or native release is authorized.

## Rollback-only Banana-Test validation

On December 31, 2026, the candidate was executed inside one explicit transaction on Banana-Test only, with nine fictional auth rows at a reserved .invalid domain and one fictional listing. SQL assertions validated: guest and unconfirmed-account denial; no-rules denial; seller self-review denial; buyer-only rating and duplicate rejection; moderator-only queue and approval; three-buyer rating threshold and five-buyer response threshold; unique daily view counting; opt-in price drop visibility, wrong-price acknowledgement denial, successful acknowledgement, other-account watch isolation; blocked-user exclusion and unwatch; hidden-listing denial; direct table access denial. The final result verified that the candidate schema, fictional accounts, and fictional listing were all removed by rollback. No auth emails or SMS were sent and no real customer rows were selected or modified.

The iPhone code now includes a stage-flagged, server-authorized pending-rating queue with approve/reject confirmation. Approved-rating removal via a moderator investigation remains a separate workflow; this is not a production release. The full repository safety suite passed 629 JavaScript tests before the type-check step failed; the identified type errors were addressed in source and must pass the next CI run. The SQL candidate is intentionally not deployed and the client flag remains off by default.

CI run 1063 passed all 632 JavaScript safety tests, all existing isolated database regression suites, iPhone staging configuration and mobile TypeScript. It stopped on an email deep-link effect lint error. The next candidate defers incoming-link processing through a cancellable timer, keeps existing flow ID checks and email recovery behavior, and resolves the new recent-screen warnings. Local 61-test subset passed again. A successful full rerun is required before a device test.

CI run 1064 passed mobile TypeScript, lint, Android export and unsigned Banana-Test iOS export and native identity. Its offline production export guard detected a literal Banana-Test host in two growth client modules. Switched both to exact project-reference matching against supplied configuration; no route to a live host is constructed, and the existing export guard remains unchanged. Added near-match and source host regression checks. The next full run must pass before a private build.
