# Apple review fixture (preparation only)

No live fixture exists yet. Before creating accounts, verify the exact final
production backend policy version, the completed app and owner authorization.
Use two separate, clearly dedicated fictional accounts, with real owner-
controlled email aliases of the form +banana-apple-reviewer and
+banana-apple-seller. Never use an existing customer or moderator account,
personal photos, a service-role key or a real customer's listing. Use actual
signup, email confirmation, consent, profile setup and marketplace rules flows.
Do not directly fabricate acceptance records. Credentials must remain in
private secure storage, and only the reviewer credentials go into Apple's
private App Review fields with specific authorization. No credentials in Git.

- Buyer name Banana Apple Review; seller name Banana Demo Seller; city Bosaso.
- Seller creates a fictional listing titled exactly
  "DEMO - Apple review only - not for sale", Furniture, USD 1, description
  explicitly stating it is review-only and not a real offer. Only original or
  authorized fictional demo JPEG(s) within app upload limits. A normal
  authorized operator approves this listing through the actual moderation flow;
  never grant moderator access to the demo accounts. No public launch.
- Apps must both show eligibility/rules accepted only via real affirmative
  consent; reject accounts lacking current consent. Run the prepared verifier
  with the private supplied account IDs, distinct passwords and exact listing
  ID only after approval and fixture creation. Use publishable key only and
  opt-in BANANA_REVIEW_FIXTURE_VERIFY=approved-production-review-fixture-only.
  The verifier signs in and signs out local sessions, reads only exact fixture
  identities/listing/photo paths, checks both ordinary accounts' consent,
  asserts moderator access denied without reading report rows, and checks guest
  and reviewer photo signed-URL issuance. Does not test actual image retrieval,
  message exchange, reports, listing creation/deletion or physical-device UI.
- Confirm signed build on iPhone with the actual fixture: reviewer browse,
  save and message fictional seller, operator response, pending moderation,
  safety/report/block, account-deletion request with a different disposable
  account if needed. Keep primary reviewer credentials active until review
  ends; no operator password or real customer info in review notes.
- Before publishing, remove or clearly isolate all fictional fixture listings
  and accounts, using an approved scoped cleanup after Apple review.
  Never delete real customer data.
