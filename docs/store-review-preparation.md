# Store review preparation

Draft for owner review. No store submission or production configuration is included.

## Proposed listing copy

**Name** Banana Marketplace

**Short description** Buy and sell local items with Banana Marketplace.

**Description** Browse local listings, post items with photos, and message
sellers in Banana Marketplace. Manage your listings, mark items as sold, and
report content that needs moderator attention. Start by browsing items in
your city.

Confirm name availability, store character limits and supported locales in
the store consoles before submission. The staging app uses Banana Test and
has a separate package and bundle identifier.

## Privacy disclosure review

| Data | App use | Review before submission |
| --- | --- | --- |
| Email and account ID | Sign-in and account ownership | Confirm auth retention and account deletion handling |
| City entered for a listing | Show listing location | Confirm whether any other location data is collected |
| Listing photos and text | Display listings and support moderation | Confirm retention and deletion behavior |
| Messages | Buyer and seller conversations | Confirm retention, reporting copies and disclosure |
| Reports and moderation records | Review reported content and account deletion requests | Confirm access and retention policy with owner |

Review the SDK inventory, network traffic and provider policies before
answering Apple App Privacy and Google Play Data safety questions. Confirm
whether diagnostics, identifiers or tracking are collected by third parties.
The table is a starting inventory, and the final declarations require owner
verification. Do not claim deletion is automatic while requests need review.

## Reviewer and device checks

- Provide a working review account through the store's secure review fields.
  Keep passwords out of Git. Explain sign-in and moderation access as needed.
- Test browse, sign-up and sign-in, listing photos, listing creation, messaging,
  report submission, blocking, marking sold and account deletion requests.
- Check ordinary users cannot access moderation queues. Verify moderator
  approvals require loaded photos and a current listing revision.
- Test session expiry, sign-out, background and foreground privacy on both
  platforms. Check real-device icon rendering and accessibility.
- Capture current screenshots from approved builds for each required device
  size. Review support and privacy policy URLs and provide verified contacts.
- Confirm production identifiers, signing, store agreements, age/content
  ratings and release approval with the owner before any submission.
