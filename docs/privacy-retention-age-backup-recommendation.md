# Privacy retention, age and backup recommendation

Prepared for owner approval on December 16, 2026. These are recommended
operating limits, not settings currently enforced. Do not publish them as
current practices until the controls and service configuration match.

## What is verified

- The connected Supabase account lists two projects in the same Free
  organization: **Banana Marketplace** (production, `ap-south-1`, South Asia
  (Mumbai), India) and **Banana-Test** (`us-east-2`, East US (Ohio), United
  States). Project metadata and organization plan were read only; no production
  data or settings were changed. Supabase documents the selected region as the
  location for primary Postgres, Auth and Storage data.
- The shared organization is on the Free tier. Supabase's current backup
  documentation says automatic daily database backups are provided for Pro,
  Team and Enterprise projects, not Free. The repository has no scheduled
  database export or photo backup workflow.
- Supabase database backups do not include the file contents stored through
  the Storage API. A database backup by itself would not restore listing
  photos.
- No external or manually maintained backup location was visible through the
  connected project tools. Do not assume such a copy exists. No dedicated
  project backup-status endpoint was available, so the verified facts are the
  Free plan's backup entitlement and absence of repository automation.
- The app has no date-of-birth field. This update adds an 18+ self-attestation
  and Terms/Privacy acceptance step to new-account registration in the web and
  mobile apps. The assertion and accepted notice versions are included in
  Supabase Auth user metadata; this is not independent age verification and
  that metadata can be changed by the account holder. No government ID is
  requested.
- The Somali Data Protection Act defines a child as under 18. Article 16
  addresses representative consent and a limited electronic-service consent
  route for a child aged 16 or older. The operator is based in British
  Columbia, where the general age of majority is 19.

## Approved product age rule, subject to law

The owner approved **18+** for the initial marketplace, subject to applicable
legal requirements. Somalia's Data Protection Act defines a child as under 18
and contains a limited consent rule for some electronic services for children
aged 16 or older. Banana Marketplace's product policy will not intentionally
onboard anyone under 18. This does not determine contractual capacity or other
legal eligibility in every location.

British Columbia's general age of majority is 19. An 18-year-old in a location
where they lack legal capacity must not proceed on the strength of an 18+
checkbox. Registration therefore asks users to confirm both that they are at
least 18 and that they have legal capacity where they live; any higher local
minimum applies. Obtain qualified review of whether the proposed self-
attestation is sufficient, especially for the operator and each launch
jurisdiction. The UI records an affirmative assertion and terms/privacy
versions but does not prove age and can be bypassed through direct API calls.
Banana-Test now also records a database-owned acceptance and requires it
for protected listing and chat operations. Direct Auth API calls can still
create an Auth account. No DOB or government ID is collected. Do not claim
independent age verification or full server-enforced age assurance.

## Proposed retention schedule

| Information | Recommended limit |
| --- | --- |
| Account and seller profile | While the account remains active. Remove or de-identify it within 30 calendar days after a verified deletion request is approved. |
| Listings and listing photos | While the seller keeps the listing. Remove live records and photo objects as part of account deletion, targeted within 30 calendar days of a verified request. |
| Buyer/seller messages | Keep while the conversation is active. On account deletion, remove the user's messages and chats with the account data, except reported-message evidence described below. |
| Reported-message evidence and moderation decisions | Keep through case closure and for 90 days after closure, then delete or de-identify unless an open safety investigation or legal hold requires longer. Where applicable, retain the minimum record used for a decision directly affecting the person for at least one year after use. Restrict access to authorized moderators. |
| Account-deletion request record | Keep only the minimal completion record needed to prevent duplicate processing and demonstrate completion. Review after 90 days, then delete or de-identify unless a documented legal need requires longer, including the applicable one-year decision-record minimum. |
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

- The owner approved 18+ subject to applicable law. Obtain local legal review
  of capacity in each market, especially for 18-year-olds in British Columbia,
  and whether self-attestation is sufficient.
- Approve retention limits and assign someone to complete and audit requests.
- Approve a backup destination and any cost, then verify database and photo
  restoration and deletion expiry.
- Review the verified production primary region (Mumbai, India) and Supabase's
  provider processing terms. Selected-region residency covers primary data,
  not necessarily service telemetry and metadata; confirm this disclosure
  before publication.
- Set and document lawful processing bases, rights-request handling, and a
  response procedure consistent with the applicable privacy laws.

## Primary references

- [Somalia Data Protection Act No. 005 (2023), Articles 4, 15, 16, 18 and 20](https://dpa.gov.so/forms/data-protection-act-2023.pdf)
- [British Columbia Age of Majority Act](https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/96007_01)
- [Supabase regions and data residency](https://supabase.com/docs/guides/platform/regions)
- [Supabase database backup coverage and plan availability](https://supabase.com/docs/guides/platform/backups)
- [Office of the Privacy Commissioner of Canada, limiting use and retention](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/principles/p_use/)

- [British Columbia PIPA, section 35, retention of personal information](https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/03063_01#section35). Determine applicability with qualified counsel. The one-year requirement applies to information used to make a decision directly affecting an individual, where the law applies.
