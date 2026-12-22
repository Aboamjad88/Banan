# iOS embedded backend preflight

After an authorized pre-upload IPA exists, use this local check alongside
signature, provisioning and device verification. Keep the IPA and real project
origins outside Git. Supply the intended production origin and each known
nonproduction origin from trusted release records. No network access is used.

~~~sh
python3 release/check_ios_embedded_backend.py "$IPA_PATH" \
  --sha256 "$EXPECTED_SHA256" --version "$EXPECTED_VERSION" --build "$EXPECTED_BUILD" \
  --expected-origin "$EXPECTED_PRODUCTION_ORIGIN" \
  --forbidden-origin "$BANANA_TEST_ORIGIN"
~~~

Repeat `--forbidden-origin` for additional environments. The check first runs
the IPA metadata checks, then looks for the expected Supabase project origin and
rejects known forbidden hosts in `main.jsbundle`. It also flags other standard
Supabase project URLs found as ASCII. The tool accepts canonical
`https://<project-ref>.supabase.co` origins. Custom domains and unexpected
bundle formats require separate review.

This is a static string check. It cannot prove which backend the app actually
contacts, validate a code signature, or detect every encoded or dynamically
constructed URL. Verify the effective build configuration, any over-the-air
update configuration and observed device network traffic independently before
release. The tool does not print supplied origins or contact either project.

Expo documents that `EXPO_PUBLIC_` variables are inlined into the JavaScript
bundle. See https://docs.expo.dev/guides/tree-shaking/ and the iOS bundle
reference in https://docs.expo.dev/bare/installing-expo-modules/.
