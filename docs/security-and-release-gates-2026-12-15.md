# Security review and release gates

## Banana-Test security review

The December 15 security advisor reported 18 authenticated SECURITY DEFINER
warnings and one leaked-password-protection warning. The reviewed Banana
functions have an empty search path and deny anonymous execution. Moderator
queue and action functions check membership in banana_private.moderators.
Background cleanup routines deny execution to authenticated users. User-facing
functions check identity or ownership where applicable. These RPCs remain
callable by signed-in users so their internal authorization checks matter.

The warnings for authenticated execution remain visible because these
functions intentionally use elevated privileges to access private tables or
perform controlled operations. Avoid blanket revocation or changing them to
invoker functions without checking their callers and RLS behavior. Review
new or changed functions individually before release.

Run tests/supabase-security-regression.sql as a database operator against
Banana-Test only. It checks function privileges and search paths and simulates
an ordinary account against read-only moderator queues. It restores the
session settings and makes no application data changes. Stop on any failure.

Supabase documents leaked-password protection as Pro or higher. Do not
upgrade without approval. Review the existing password requirements and
reauthentication settings in Banana-Test before release.

## Release gates

- Run the development branch safety CI, mobile lint and type checks.
- Verify moderator access and ordinary-user denial in Banana-Test. Confirm
  temporary moderator access has been revoked after testing.
- On the private Android staging APK, verify login, listing review, report
  handling, background privacy and permission loss on a real device.
- Verify the signed APK's staging identity, embedded Banana-Test settings,
  signature and recorded build spend using the guarded verification workflow.
- Generate the iOS staging project offline and check the staging bundle
  identifier and icon. A signed device build requires eligible Apple signing
  credentials and an approved distribution method.
- Prepare store descriptions, screenshots, privacy disclosures and reviewer
  access before requesting release approval. Keep production unchanged and
  do not submit or publish without owner approval.
