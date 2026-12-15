# Store privacy declarations

Draft for owner verification. These answers describe the current development
source and Banana-Test flows. They are not certified store answers. Recheck
against the exact production binary, service configuration, SDK behavior,
retention policy and contracts before submission.

## Data inventory

| Data | Observed use | Apple category to review | Google Play category to review |
| --- | --- | --- | --- |
| Email, account ID | Sign-in, recovery and account ownership | Email Address, User ID | Email address, User IDs |
| Public seller name and city | Seller profile and listing location | Name, Other User Content or Coarse Location as applicable | Name, user-generated content or approximate location as applicable |
| Listing title, description, price, photos | User posts and moderation | Other User Content, Photos or Videos | Other user-generated content, Photos |
| Messages | Buyer and seller conversations, reported message copies | Emails or Text Messages | Other in-app messages |
| Saved listings, blocked accounts | Personal preferences and safety | Other User Content or Other Data | App activity and user-generated content as applicable |
| Reports, deletion requests and moderation decisions | Safety and account management | Other User Content, User ID | Other user-generated content, User IDs |

The app asks users to enter a city. Verify whether any release SDK collects
device location before selecting location categories. Public seller names
are user-entered. Determine which optional fields are required for each
feature and whether data is linked to the user.

## Answers to confirm

- Review Supabase, Expo and all dependencies and actual network traffic for
  diagnostics, device identifiers, IP addresses, logs, crash reporting and
  retention. No tracking conclusion has been certified. Check the final
  binary and provider settings for tracking or data sharing.
- Identify each collection purpose and whether a provider processes data on
  the developer's behalf. Apply each store's definitions of collection and
  sharing. Confirm encryption in transit for every release endpoint.
- Account deletion is a request reviewed by moderators. Confirm the actual
  deletion procedure, retention of reported messages, backups and review
  records, and the external HTTPS deletion request page. Test completion
  before declaring the deletion process ready.
- Obtain owner-approved privacy policy and support URLs and contact details.
  Confirm they match the final data practices and are publicly accessible.
- Record the final Apple App Privacy and Google Play Data safety answers in
  the store consoles only after the owner verifies them. No forms have been
  submitted.

## References

- https://developer.apple.com/app-store/app-privacy-details/
- https://support.google.com/googleplay/android-developer/answer/10787469
- https://support.google.com/googleplay/android-developer/answer/10144311
