# Store privacy declarations

Draft for owner verification. These answers describe the current development
source and Banana-Test flows. They are not certified store answers. Recheck
against the exact production binary, service configuration, SDK behavior,
retention policy and contracts before submission.

## Operator and first market

The app is operated by Harun Warsame as an individual. The first launch market is Bosaso, Somalia. Privacy and support requests use bananamarketplace015@gmail.com. The owner confirmed that this inbox will be monitored.

## Data inventory

| Data | Observed use | Apple category to review | Google Play category to review |
| --- | --- | --- | --- |
| Email, account ID | Sign-in, recovery and account ownership | Email Address, User ID | Email address, User IDs |
| Public seller name and city entered by user | Seller profile and listing location; no device-GPS request found in the current app source | Name and Other User Content; do not report device location based only on a user-entered city | Name and user-generated content; check Play data-type definitions before submission |
| Listing title, description, price, photos | User posts and moderation | Other User Content, Photos or Videos | Other user-generated content, Photos |
| Messages | Buyer and seller conversations, reported message copies | Emails or Text Messages | Other in-app messages |
| Saved listings, blocked accounts | Personal preferences and safety | Other User Content or Other Data | App activity and user-generated content as applicable |
| Reports, deletion requests and moderation decisions | Safety and account management | Other User Content, User ID | Other user-generated content, User IDs |

Source review found no device-location, camera, microphone or analytics SDK call in the current mobile app. The app selects photos using the photo library. Recheck the final dependency inventory, permissions and network traffic because SDK and platform behavior may change. Public seller names and cities are entered by users. Confirm whether each data type is linked to the account and which fields are optional.

## Answers to confirm

- **Verified staging hosting:** Banana-Test is hosted in US East (Ohio), United
  States, on Supabase Free. Its production counterpart was not verified. The
  current Supabase Free plan does not provide automatic daily database
  backups. Supabase database backups, when available, do not contain Storage
  photo file contents. No automated database or photo backup job was found in
  the repository. No backup copies outside the connected project were
  verifiable. These are current staging facts; confirm production facts before
  disclosing a live service location or backup practice.
- **Recommended but not yet active:** 19+ minimum age; account and listing
  removal within 30 days after an approved, verified deletion request; safety
  evidence through case closure plus 90 days; encrypted database and photo
  backups with a rolling maximum of 30 days and a quarterly isolated restore
  test. Do not describe these as current practices until implementation and
  owner approval. Full detail is in
  [`privacy-retention-age-backup-recommendation.md`](privacy-retention-age-backup-recommendation.md).
- The app currently has no age gate, so age eligibility is not enforced.
  Choose and implement a low-data eligibility check, then test it before
  store submission. The proposed 19+ rule is an operating recommendation for
  owner review, not a statement that Somali law sets its minimum age at 19.

- Review Supabase, Expo and all dependencies and actual network traffic for
  diagnostics, device identifiers, IP addresses, logs, crash reporting and
  retention. The current source has no advertising or analytics SDK configured, but no
  final tracking conclusion has been certified. Check the final
  binary and provider settings for tracking or data sharing. The operator
  and first market are listed above. Verify Supabase project region, data
  processing terms and any cross-border handling before finalizing disclosures.
- Identify each collection purpose and whether a provider processes data on
  the developer's behalf. Apply each store's definitions of collection and
  sharing. Confirm encryption in transit for every release endpoint.
- Account deletion is a request reviewed by moderators. Confirm the actual
  deletion procedure, retention of reported messages, backups and review
  records, and the external HTTPS deletion request page. Test completion
  before declaring the deletion process ready.
- The owner confirmed that bananamarketplace015@gmail.com is monitored.
  Verify that account deletion requests are handled end to end. Publish
  owner-approved policy and support
  pages at public HTTPS URLs only after reviewing retention, backups, project
  region, applicable-law considerations and final data practices.
- Record the final Apple App Privacy and Google Play Data safety answers in
  the store consoles only after the owner verifies them. No forms have been
  submitted.

## References

- https://developer.apple.com/app-store/app-privacy-details/
- https://support.google.com/googleplay/android-developer/answer/10787469
- https://support.google.com/googleplay/android-developer/answer/10144311
