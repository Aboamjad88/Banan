# Banana Marketplace store submission draft

## Listing copy

**Name:** Banana Marketplace
**Apple subtitle:** Buy and sell locally
**Google Play short description:** Find and sell used items in Bosaso and across Somalia.

**Description:** Banana Marketplace helps you buy and sell locally, starting in Bosaso. Look for phones, furniture, clothing, vehicles and home goods by city or category. Save listings you want to come back to, post items with photos, and message buyers or sellers inside the app. You can report suspicious listings or messages and block a user.

**Somali promotional copy for review:** Banana Marketplace waa suuq aad alaabta kaga iibsan karto ama ku iibin karto. Ka bilow Boosaaso, ka raadi alaabta magaaladaada, oo farriin u dir iibiyaha ama iibsadaha.

## Store assets and review information

- The owner’s supplied Banana icon was exported as the [1024 × 1024 Apple icon](store/app-store-icon.png) and [512 × 512 Google Play icon](store/google-play-icon.png). Review Play’s masking preview and prepare its separate 1024 × 500 feature graphic before upload.
- Capture screenshots from the verified preview builds. Show Bosaso browse, listing details, create listing, and inbox. Use test accounts and demo items and exclude private messages, emails and phone numbers from screenshots.
- Supply an owner-approved support contact and public Support and Privacy Policy URLs. Host the external account-deletion request page over HTTPS after approval and supply its URL in Play Console.
- For reviewer access, provision temporary test credentials without real customer data. Explain how to browse as a guest, sign in, post a listing awaiting review, find approved sample listings, report content, block a user, and request account deletion.
- Confirm the in-app marketplace rules and verify that new contributors accept them before posting listings or sending messages. [Google Play user-generated content policy](https://support.google.com/googleplay/android-developer/answer/9876937)
- Complete age rating and content declarations based on the verified app. Complete Apple App Privacy and Google Play Data Safety with the owner, based on the actual deployed code, service vendors and retention rules.
- Apple requires an iOS 26 SDK and Xcode 26 or later. Google Play requires target Android API 36 for new apps. The selected Expo SDK 58 iOS image uses Xcode 27.2 and the Android profile targets API 36. Verify final binaries in the respective consoles. [Apple SDK requirements](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a) · [Google Play API requirements](https://support.google.com/googleplay/android-developer/answer/11926878) · [Expo SDK reference](https://docs.expo.dev/versions/latest/)
- Apple does not list Somalia in its App Store availability reference. Check pricing and availability in App Store Connect and ask a Bosaso tester to verify access using their existing Apple Account. Verify Google Play distribution using a Somalia-region device/account before setting a launch date. [Apple media services](https://support.apple.com/en-us/118205) · [App Store region settings](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/manage-availability-for-your-app-on-the-app-store/)
- For affected Google Play personal developer accounts, allow 12 testers opted in continuously for at least 14 days before applying for production access. The December 10 target can therefore be code/build readiness rather than production approval if this requirement applies and the test has not already started. [Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)

## Data and moderation to verify before signing off

| Data | How this branch uses it |
| --- | --- |
| Email and account identifiers | Sign-in, email confirmation, password recovery, identity and deletion requests. Auth credentials are handled by Supabase. |
| Listing text, price, city, category and photos | Reviewed new or edited listings and public display after approval. Existing listings should be reviewed for compliance before releasing this client. |
| Favorites, blocked accounts and chat | Favorites and block lists belong to the user. Chat is shared with the other participant. A reported message is copied into the moderation queue. |
| Reports and deletion requests | Access is restricted to moderators, with review and completion records. Confirm the business reason and duration for retained records before publishing privacy disclosures. |

The release owner still needs to approve the privacy policy, prohibited-items policy, moderation coverage and deletion procedures. Operate the queue during staging. A moderator verifies the removal request and the authorized Supabase operator removes the account and associated data using the project’s actual foreign keys and retention rules. Do not mark a request completed until the identity and linked records are gone and pending photo cleanup finishes. Verify end-to-end deletion and publicly posted support contact information before submission. [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)

## Submission approvals

- Confirm the app name, package identifiers, signing ownership and storefronts with the account holder.
- Record verified staging checks and create signed production builds in the owner-authorized Apple, Google and Expo projects.
- Wait for owner approval before uploading final artifacts to an external release track, submitting to review, or publishing. Build preparation here does not start a submission.
