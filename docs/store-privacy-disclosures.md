# Privacy disclosures for store review

Draft answers for owner verification in App Store Connect and Play Console. No forms have been submitted. Reconcile these with the actual release build and provider settings before certifying.

| Data in the app | Apple category to review | Google Play category to review | Purpose |
| --- | --- | --- | --- |
| Email and account ID | Email Address, User ID | Email address, User IDs | Account management, authentication |
| City entered on a listing | Coarse Location or user content, depending on collection | Approximate location if derived from device; review user-entered city classification | Display listing location |
| Listing title, description and photos | Other User Content, Photos or Videos | Other user-generated content, Photos | Marketplace functionality, moderation |
| Buyer/seller messages | Emails or Text Messages | Other in-app messages | Messaging, abuse reporting |
| Reports and deletion requests | Other User Content | Other user-generated content | Safety, account management |

## Answers requiring verification

- Data is sent to Supabase for the features above. Review all SDKs and hosting providers for additional collection, sharing, retention and diagnostics. Determine whether each data type is linked to the user and whether any use qualifies as tracking.
- Confirm encryption in transit for every production endpoint and SDK. The staging Android configuration disables cleartext traffic.
- Determine which collection is required versus optional from the actual user flow. Listing and messaging content is supplied when users use those features.
- Account deletion is a request reviewed by moderators. Confirm the full deletion process, retention of reported messages and backups, and the external deletion URL before declaring deletion capabilities. The development web deletion page now requires explicit Banana-Test configuration.
- Verify support and privacy-policy URLs and complete the store questionnaires for all included third-party SDKs. Do not certify unknown answers.

## Official guidance

- https://developer.apple.com/app-store/app-privacy-details/
- https://support.google.com/googleplay/android-developer/answer/10787469
- https://support.google.com/googleplay/android-developer/answer/13327111

## Review handoff

Provide a dedicated reviewer account through the store's secure fields once approved. Include sign-in instructions, listing creation and reporting flows, and the account deletion request path. Keep credentials out of Git. Confirm final policy text, retention periods and production settings with the owner before submission.
