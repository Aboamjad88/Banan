# Privacy retention, age and backup recommendation

Prepared for owner approval on December 15, 2026. These are recommended
operating limits, not settings currently enforced. Do not publish them as
current practices until the controls and service configuration match.

## What is verified

- Supabase identifies Banana-Test as a Free plan project in region
  `us-east-2`, listed as East US (Ohio). Supabase says the selected project
  region hosts primary Postgres, Auth and Storage data.
- The Banana-Test organization is on the Free tier. Supabase's current backup
  documentation says automatic daily database backups are provided for Pro,
  Team and Enterprise projects. The repository has no scheduled database
  export or photo backup workflow.
- Supabase database backups do not include the file contents stored through
  the Storage API. A database backup by itself would not restore listing
  photos.
- No external or manually maintained backup location was visible through the
  connected project tools. Do not assume such a copy exists.
- The mobile app currently has no date-of-birth field or age gate. It does not
  request device location, camera or microphone permission in the reviewed
  source.
- The Somali Data Protection Act defines a child as under 18. Article 16
  addresses representative consent and a limited electronic-service consent
  route for a child aged 16 or older. The operator is based in British
  Columbia, where the general age of majority is 19.

## Recommended age rule

Set the initial marketplace minimum at **19 years old** while the individual
operator is based in British Columbia and the first market is Somalia. This
avoids intentionally onboarding children and conservatively accounts for the
operator's location. It is a product recommendation, not a conclusion that
Somali law requires 19. The Somali Act has a specific provision for some
electronic services to children aged 16 and older, so obtain qualified local
review before considering any lower age.

Before launch, add a clear age gate at account creation and enforce it in the
server-controlled account and marketplace path. Avoid collecting full birth
dates or government ID unless a legal review establishes that age verification
needs them. A self-declaration alone may not satisfy every verification
obligation. Decide the appropriate low-data age check with a privacy
professional, test the denial path, and describe the actual check in the policy
and store declarations.

## Proposed retention schedule

| Information | Recommended limit |
| --- | --- |
| Account and seller profile | While the account remains active. Remove or de-identify it within 30 calendar days after a verified deletion request is approved. |
| Listings and listing photos | While the seller keeps the listing. Remove live records and photo objects as part of account deletion, targeted within 30 calendar days of a verified request. |
| Buyer/seller messages | Keep while the conversation is active. On account deletion, remove the user's messages and chats with the account data, except reported-message evidence described below. |
| Reported-message evidence and moderation decisions | Keep through case closure and for 90 days after closure, then delete or de-identify unless an open safety investigation or legal hold requires longer. Restrict access to authorized moderators. |
| Account-deletion request record | Keep only the minimal completion record needed to prevent duplicate processing and demonstrate completion. Review after 90 days, then delete or de-identify unless a documented legal need requires longer. |
| Operational and security logs | Use the shortest provider setting that supports security investigations. Verify the real provider settings and publish the actual period. A 30-day maximum is the recommended target. |
| Backups | If backups are approved and configured, encrypt them, protect access separately, include database and photo objects, keep a rolling maximum of 30 days, and test restore quarterly. Reapply completed deletions after restoring a backup. |

These periods are conservative initial targets. They need review against
business needs, applicable law, real provider capabilities and the privacy
principle of keeping personal data only as long as necessary.

## Recommended backup setup

Banana-Test currently has no automatic Supabase daily database backup under
its Free plan. No scheduled offsite backup process was found in the repository.
Do not promise recoverability today.

Before public launch, establish an encrypted daily backup process that covers
both the database and the actual photo objects, keeps no more than 30 days of
copies, restricts backup access to the operator, and completes a quarterly
restore test in an isolated project. Store copies separately from the live
project. Supabase database backups alone do not include Storage object
contents. Confirm any required storage or plan cost before enabling a service.
No backup service or export workflow has been configured by this work.

## Owner decisions before publication

- Approve or change the proposed age minimum and get local legal review.
- Approve retention limits and assign someone to complete and audit requests.
- Approve a backup destination and any cost, then verify database and photo
  restoration and deletion expiry.
- Confirm the production project's location and provider processing terms.
  Banana-Test is in Ohio; the production location has not been selected or
  verified.
- Set and document lawful processing bases, rights-request handling, and a
  response procedure consistent with the applicable privacy laws.

## Primary references

- [Somalia Data Protection Act No. 005 (2023), Articles 4, 15, 16, 18 and 20](https://dpa.gov.so/forms/data-protection-act-2023.pdf)
- [British Columbia Age of Majority Act](https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/96007_01)
- [Supabase regions and data residency](https://supabase.com/docs/guides/platform/regions)
- [Supabase database backup coverage and plan availability](https://supabase.com/docs/guides/platform/backups)
- [Office of the Privacy Commissioner of Canada, limiting use and retention](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/principles/p_use/)
