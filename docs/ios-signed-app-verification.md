# Verify an exported iPhone app before upload

Use this optional check on an authorized Mac with an exported, locally extracted
App Store `.app`. Keep the app, profile and certificates outside the repository.
Verify the IPA checksum and metadata separately with
`release/validate_ios_ipa_metadata.py`.

Obtain the intended Apple team ID and distribution certificate SHA-256 from a
trusted Apple account or local certificate store. Then run from the repository
root, replacing the example paths and values with the verified inputs.

```sh
python3 release/verify_ios_signed_app.py /private/path/Banana.app \
  --expected-team TEAMID1234 --certificate-sha256 CERTIFICATE_SHA256
```

The check uses Apple's `codesign` and `security` tools. It checks the app's
signature, the pinned certificate, the embedded App Store profile, the app
identity and selected signed entitlements. Review other entitlements and complete
Apple's validation separately. The check does not upload, sign or modify the app.
An unsigned simulator build cannot pass this check.

The Python tests use fictional metadata. Actual signing verification requires
macOS and an authorized signed app. See Apple's
[provisioning profile technical note](https://developer.apple.com/documentation/technotes/tn3125-inside-code-signing-provisioning-profiles)
for the platform's signing rules.
