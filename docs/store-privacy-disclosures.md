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
| Optional profile photo, review state and revision | Small JPEG thumbnail linked to account, moderation before display to eligible signed-in buyers or conversation partners; active thumbnail removable by owner and cascades on account deletion | Photos or Videos, Other User Content, User ID | Photos, Other user-generated content, User IDs |
| Messages | Buyer and seller conversations, reported message copies | Emails or Text Messages | Other in-app messages |
| Account-specific read markers (account and incoming message IDs) | Unread-message count; not shown to other users as read receipts; active rows removed when associated message or account is deleted | Product Interaction or Other Usage Data; linked to account, app functionality; verify final Apple category | App interactions; linked to account, app functionality; verify final classification |
| Saved listings, blocked accounts | Personal preferences and safety | Other User Content or Other Data | App activity and user-generated content as applicable |
| Reports, deletion requests and moderation decisions | Safety and account management | Other User Content, User ID | Other user-generated content, User IDs |
| Phone number and CAPTCHA data (optional staging feature) | Phone identifier for SMS authentication, plus hCaptcha device/network processing for abuse prevention when enabled | Phone Number, and review any provider-collected diagnostics or identifiers | Phone number and review provider-collected device identifiers or diagnostics; verify sharing, purpose and retention |
| Age eligibility assertion and accepted notice versions/timestamp | Age self-attestation and Terms/Privacy acceptance; signup metadata and a separate Banana-Test database acceptance record | Other Data, User ID | Other user-generated content or other relevant data type; verify console definitions |

Source review found no device-location, camera, microphone or analytics SDK call in the current mobile app. The app selects photos using the photo library. Recheck the final dependency inventory, permissions and network traffic because SDK and platform behavior may change. Public seller names and cities are entered by users. Confirm whether each data type is linked to the account and which fields are optional.

## Production-only draft after December 24 provider-log review

This extends the eight staging/provisional form rows below. It is an
**owner-review draft, not submitted store answers**; no staging manifest or
real production build is changed. The separate `release/ios-production-privacy-manifest-draft.json`
includes the eight existing categories and these five additional conservative
App Functionality categories, linked to the user when the service can associate
requests with accounts, and provisionally not used for advertising tracking.

| Apple data type | Native manifest type | Evidence |
| --- | --- | --- |
| Coarse Location | NSPrivacyCollectedDataTypeCoarseLocation | Seller/listing cities; provider network-derived city/country in gateway logs; no device GPS permission |
| Product Interaction | NSPrivacyCollectedDataTypeProductInteraction | Favorites and account-specific read markers |
| Search History | NSPrivacyCollectedDataTypeSearchHistory | Browse sends title search as a REST query; an anonymous fictional search returned HTTP 200 and its marker was independently found in retained production gateway logs |
| Performance Data | NSPrivacyCollectedDataTypePerformanceData | Production gateway stores response timing |
| Other Diagnostic Data | NSPrivacyCollectedDataTypeOtherDiagnosticData | Gateway stores network IP, user agent, connection fingerprint and security/diagnostic metadata; some events have account linkage |

Only aggregate field-presence counts and a fictional search marker were checked;
no customer values or raw logs were exported. Current Supabase documentation
states that the Free plan retains API and database logs for one day; this does
not prove deletion of every provider-internal record. Supabase's transfer FAQ
explains that operational telemetry and logs may be processed outside the
selected database region. Do not claim that no technical information is collected.
Review whether any additional provider identifiers, support/email service,
retention, non-functional purpose or tracking disclosure applies. No evidence
was established of an advertising identifier or a unique device identifier
being used to identify a device; do not equate a TLS connection fingerprint with
a verified device identifier. Apple directs developers to classify stored IP
addresses by use (for example coarse location or diagnostics), and to disclose
retained third-party collection. Review final signed-app behavior and reconcile
the final store answers, policy and manifest before submission.

Sources: https://supabase.com/docs/guides/observability/logs ;
https://supabase.com/docs/guides/observability/log-field-reference ;
https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq ;
https://developer.apple.com/app-store/app-privacy-details/ .

## Apple form answers to review

These are proposed answers for the email-based production configuration.
They are a worksheet for the owner, and remain subject to verification of
the signed binary and service settings. The native privacy manifest and
App Store Connect answers are separate records.

For each row, the proposed purpose is App Functionality, linked to the
user is Yes, and used for tracking is No. The tracking answer is provisional
until all SDKs and provider practices have been checked. No advertising or
analytics SDK was found in the reviewed app source.

| Apple data type | Native manifest type | Purpose | Linked | Tracking | Source evidence |
| --- | --- | --- | --- | --- | --- |
| Name | NSPrivacyCollectedDataTypeName | App Functionality | Yes | No | User-entered seller profile name |
| Email Address | NSPrivacyCollectedDataTypeEmailAddress | App Functionality | Yes | No | Email sign-in and account recovery |
| User ID | NSPrivacyCollectedDataTypeUserID | App Functionality | Yes | No | Account IDs link profiles and marketplace activity |
| Photos or Videos | NSPrivacyCollectedDataTypePhotosorVideos | App Functionality | Yes | No | Users upload listing photos and optional reviewed profile-photo thumbnails; video upload was not observed |
| Emails or Text Messages | NSPrivacyCollectedDataTypeEmailsOrTextMessages | App Functionality | Yes | No | Stored buyer and seller messages and report evidence |
| Other User Content | NSPrivacyCollectedDataTypeOtherUserContent | App Functionality | Yes | No | Listings, saved items, reports, profile-photo review state, account requests and account-specific read markers |
| Customer Support | NSPrivacyCollectedDataTypeCustomerSupport | App Functionality | Yes | No | Support email can contain account-linked request information |
| Other Data Types | NSPrivacyCollectedDataTypeOtherDataTypes | App Functionality | Yes | No | Age and legal-capacity assertions and notice versions |

Review the following before entering final answers.

- Build 33 permits optional profile pictures selected from the photo library and reduced to JPEG thumbnails. Pending photos are visible to their owner and authorized moderators; approved images have authenticated, relationship- and block-aware access. No identity or age verification or biometric matching is provided. Verify active removal, revision/re-review, deletion cascade, database backup scope, backup expiry and actual signed-device behavior. Do not promise deletion of backup copies before the applicable retention period. This is a staging-source observation, not verified production practice.

- City is entered by the user for listings and profiles. Confirm whether
  the profile city describes the user's location under Apple's Coarse
  Location definition. The app does not request device location. If the
  definition applies, update both the manifest and the store worksheet.
- Phone Number and CAPTCHA-related data are outside the current production
  configuration. Reassess their collection and provider practices if phone
  authentication is enabled.
- Check actual production SDK and provider logging, diagnostics, identifiers,
  retention, and tracking before answering. Include additional collected types
  and purposes if the evidence warrants them.
- Confirm whether support correspondence is retained and linked to an account.
  Apple permits optional disclosure only when all of its criteria are met.
- Confirm the final signed build, current privacy policy URL and owner approval
  before entering or submitting answers in App Store Connect.

Apple's definitions are at https://developer.apple.com/app-store/app-privacy-details/.

## Answers to confirm

- **Verified hosting:** The production Supabase project is in South Asia
  (Mumbai), India (`ap-south-1`); Banana-Test is in US East (Ohio), United
  States (`us-east-2`). Both are listed in the same Free organization. These
  are primary project regions; Supabase says telemetry, logs and service
  metadata may be processed outside the selected region. Review the provider's
  processing terms before submission.
- **Verified backup status:** The current Free plan does not include automatic
  daily database backups. Supabase database backups, when available, do not
  contain Storage photo file contents. No automated database/photo backup job
  was found in the app repository. A one-time encrypted backup of marketplace database records and original photos completed on December 21, 2026, in the operator's private GitHub Actions workspace with a 30-day artifact retention setting. On December 22, 2026, a fresh encrypted snapshot was restored successfully in an isolated PostgreSQL database, with all 45 scoped tables and 12 original photos verified. Full managed Supabase service recovery remains unverified; no recurring backup schedule or recovery-time guarantee is in place. Backup-provider terms and cross-border processing require review before publication. The encrypted artifact includes sensitive authentication data; verify the backup provider's contractual safeguards and retention and applicable transfer obligations. Do not claim operational recoverability, automatic backups or a guaranteed recovery time.
- **Approved age rule and three owner-approved retention targets (not enforced):** 18+ minimum age, subject to local legal
  capacity and any higher local minimum; account and listing
  removal within 30 days after an approved, verified deletion request; safety
  evidence through case closure plus 90 days, subject to legal holds and any applicable one-year decision-record minimum; encrypted database and photo
  backups with a rolling maximum of 30 days. A quarterly isolated restore
  test remains a proposed practice. These three targets were approved on
  December 21 but are not existing operational controls. Do not
  describe these as current practices until implementation. Full detail is in
  [`privacy-retention-age-backup-recommendation.md`](privacy-retention-age-backup-recommendation.md).
- Registration screens request an 18+ and legal-capacity self-attestation.
  On Banana-Test, protected listing and chat operations require a separate
  database-owned acceptance record and current marketplace rules. Direct Auth
  API calls can still create an Auth account. The service does not independently
  verify age or collect DOB or ID. Recheck the production configuration before
  submission. This operational rule is separate from the store age rating.

- Review Supabase, Expo and all dependencies and actual network traffic for
  diagnostics, device identifiers, IP addresses, logs, crash reporting and
  retention. The current source has no advertising or analytics SDK configured, but no
  final tracking conclusion has been certified. Check the final
  binary and provider settings for tracking or data sharing. The operator and
  first market are listed above. Production's primary region is verified as
  Mumbai, India; review provider processing terms and cross-border handling
  before finalizing disclosures.
- Identify each collection purpose and whether a provider processes data on
  the developer's behalf. Apply each store's definitions of collection and
  sharing. Confirm encryption in transit for every release endpoint.
- Account deletion is a request reviewed by moderators. Confirm the actual
  deletion procedure, retention of reported messages, backups and review
  records, and the external HTTPS deletion request page. Test deletion completion and the verified requester completion notice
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

## Optional phone authentication

The phone flow remains disabled by default. Before activation, verify the SMS and hCaptcha provider contracts, data locations, retention, Play Data safety and Apple privacy answers. The staging manifest includes Phone Number when the flag is enabled. Test the actual native binary and network traffic. Do not declare a provider or retention period as verified until reviewed.

