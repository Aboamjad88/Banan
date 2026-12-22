# Apple review declarations — working draft, not certified

Reviewed December 22, 2026 against the separate production draft Apple ID
6850812966 and development commit 5bb0cf5d1f5766f7af095200d971449471d69c3b.
Do not save these as final declarations, upload a build, or submit for
review until the exact signed production app, real service behavior and
owner/legal approvals are verified. The TestFlight app is a separate ID.

## Age rating: live Step 1 fields

The production App Information questionnaire was opened and cancelled
without changing any answers. These are recommended review positions,
not final declarations.

| Field | Review position | Evidence and remaining check |
| --- | --- | --- |
| Parental Controls | No, provisional | No parent-management interface observed; check final binary. |
| Age Assurance | Needs clarification | Registration records an 18+ self-declaration and legal capacity. It does not independently verify age or use Apple's Declared Age Range API. Confirm Apple's interpretation before choosing Yes; never imply ID verification. |
| Unrestricted Web Access | No, provisional | Native screen routes, static support mail link; phone CAPTCHA webview is staging-only. Check every final WebView and external link. |
| User-Generated Content | Yes | Seller listings with photos and text are visible in browse after moderation. |
| Social Media | Review; conservative Yes candidate | Browse discovers public seller content and supports saving listings and contacting sellers; Apple's broad discovery/interaction definition may encompass a marketplace even though the primary category is Shopping. Confirm against the exact binary and Apple guidance. |
| Social Media Disabled for Users Under 13 | No if applicable | No Declared Age Range API integration verified; anonymous browsing exists. The 18+ account checkbox is not enough to assert this capability. |
| Messaging and Chat | Yes | Direct buyer/seller messages, report and block actions. |
| Shared Location | Review | User-selected cities appear on listings and profiles; messages contain free text. No live GPS or device-location permission observed. Apple's scope includes approximate location, so do not equate no GPS with a final No. |
| Advertising | No, provisional | No ads or paid promotions configured in reviewed sources; check final services and SDKs. |

For later content-frequency sections, do not infer that each answer is
None merely because objectionable content is prohibited. Review the
actual moderation and approved feed, category scope, and actual reviewer
experience. Check mature themes, health/wellness, sexual content, violence
and chance-based features. No game, betting, contest or loot-box feature
was found during this limited review; verify final build. The marketplace
rules prohibit weapons, illegal drugs, sexual content and harassment.
Listing descriptions, photos and messages can contain user-created material.
Do not certify zero occurrences without the final operational evidence.

After accurate completion, recommend Apple's higher age-rating override
consistent with the owner-approved 18+ participation policy where offered.
This is a store rating, not an age-verification mechanism; regional ratings
may vary. Never designate as Made for Kids. No rating calculated or saved.

## Content rights: actual declaration needs owner verification

Apple's live dialog offers Yes (third-party content and necessary rights)
or No (no third-party content). Banana displays seller-supplied content:
do not choose No to bypass the rights confirmation. The existing draft
requires users to post material they may share, but that is not evidence
of an approved, enforceable platform content grant or rights to every
asset. Do not certify Yes until ownership/permission is verified for app
artwork, all marketing/screenshots, test content, and user content terms.

Proposed local legal-review item, not active terms: define a narrowly
scoped permission for Banana to host, display and process submitted
material for the listing service and necessary moderation, with timing,
removal and retention consistent with the approved privacy policy. The
owner must approve the actual language and any required version/consent
migration. Do not silently change the current terms version.

The new native and draft web support guidance gives rights holders a
direct way to flag an unauthorized photo/listing, including while signed
out. It uses the existing owner-monitored support inbox and does not
send an email automatically. Before launch, verify fictional reports
are received, correctly investigated by authorized moderators, tracked,
restricted/removed when warranted, and responded to; confirm any
applicable notice/counter-notice requirements with legal review.
Do not promise a takedown timeline or claim complete rights coverage.

## Privacy, encryption, and other declarations

Use docs/store-privacy-disclosures.md and the reviewed provisional native
manifest as inventory, not final store answers. Check the exact build,
provider logs/SDKs and network behavior; do not claim that the app collects
no data. Optional phone authentication remains disabled for production.
Check Apple's encryption classification against the final signed binary,
including libraries; do not set an exemption solely from use of HTTPS.
Final terms, public support and privacy HTTPS URLs, content rights,
age/rating, privacy, encryption, reviewer accounts and explicit submission
approval remain release gates.

Sources:
- https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/
- https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/
- https://developer.apple.com/news/?id=ks775ehf
- https://developer.apple.com/app-store/app-privacy-details/
- https://developer.apple.com/app-store/review/guidelines/
