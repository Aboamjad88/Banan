# App Store profile preflight

This local check prepares the separate production iPhone signing review. It
does not create credentials, sign, upload, submit, change a backend, or release
an app. It is separate from the Banana Test ad hoc profile checker.

## Inputs

On an authorized Mac, obtain the intended App Store distribution provisioning
profile and the intended distribution certificate from the Apple team. Confirm
the team ID and SHA-256 fingerprint independently in the trusted Apple account
or local certificate store. Keep private keys and profile files outside Git.
The script accepts a locally decoded profile plist and never modifies it.

Apple documents that App Store profiles do not contain a registered-device
list and contain a single distribution certificate. The check requires the
explicit production bundle ID, matching team entitlement, iOS platform,
disabled debugging, a current expiry and the intended certificate fingerprint.
It also rejects device and enterprise profiles. An App ID prefix can differ
from the team ID for a legacy account.

## Run locally

Decode the profile with the supported macOS tool and keep the decoded file in
a private temporary directory. Substitute locally verified paths and values.

~~~sh
security cms -D -i "$PROFILE_PATH" -o "$PRIVATE_DIR/profile.plist"
openssl x509 -inform DER -in "$CERT_DER_PATH" -noout -fingerprint -sha256
python3 release/validate_ios_app_store_profile.py "$PRIVATE_DIR/profile.plist" \
  --expected-team "$EXPECTED_TEAM" --certificate-sha256 "$CERT_SHA256"
~~~

Remove the temporary decoded copy after review. Never commit credentials,
private keys, profile files or device identifiers. The check reads metadata
only and does not verify the profile's CMS signature, certificate trust,
revocation status, installed signing identity or the app's actual signature.
On the authorized Mac, verify the signed app with Apple's signing tools,
inspect its claimed entitlements against the profile, and verify the exact
bundle, build and backend identity. Complete the separate release, privacy,
device and owner approval gates before any submission.

Official references

- https://developer.apple.com/documentation/technotes/tn3125-inside-code-signing-provisioning-profiles
- https://developer.apple.com/help/account/provisioning-profiles/create-an-app-store-provisioning-profile
- https://developer.apple.com/documentation/technotes/tn3161-inside-code-signing-certificates
