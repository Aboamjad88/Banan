# Local iOS IPA metadata preflight

Use this optional check on the intended pre-upload production IPA after an
authorized build exists. It reads the ZIP without extracting it or connecting
to any service. Obtain the expected SHA-256, version and build number from a
trusted release record. Keep the IPA outside Git.

~~~sh
python3 release/validate_ios_ipa_metadata.py "$IPA_PATH" \
  --sha256 "$EXPECTED_SHA256" --version "$EXPECTED_VERSION" --build "$EXPECTED_BUILD"
~~~

The check verifies the archive digest and member CRCs, safe ZIP paths, one
top-level production app, version, device family, URL scheme, basic permission
and transport declarations, and the app's privacy manifest. It checks for
the presence of signing material. A successful result does not authenticate
that material or establish App Store eligibility. Review iPad screenshot
requirements if the result reports iPad support.

On an authorized Mac, verify the actual code signature with Apple's tools,
inspect the signed entitlements and embedded provisioning profile, and check
the final SDK privacy reports. Independently verify the intended backend,
permissions, device acceptance and release approvals. This check cannot prove
those facts or authorize a submission. Its size and ZIP restrictions are
conservative local safeguards, not Apple upload limits.
