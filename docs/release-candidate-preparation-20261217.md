# Release candidate preparation

Development only. The candidate inherits the verified phone-auth staging branch at
`018820c74bc48f296910e65422ac4ce8cb19a419`, which includes the earlier
listing eligibility and chat fixes. No production merge, store upload, signing,
paid build, SMS or production database change is authorized by this document.

## Android internal testing

The `play-internal` EAS profile inherits the preview environment and uses the
Banana-Test package `com.bananamarketplace.app.staging`, a separate update
channel and an Android App Bundle. The offline profile verifier rejects
unexpected overrides. There is no automated build or submission trigger.

The profile requires a clean exact commit, an owner-approved full SHA
(`BANANA_PLAY_INTERNAL_APPROVED_SHA`) and an owner-confirmed zero-cost
attestation (`BANANA_PLAY_INTERNAL_ZERO_COST_CONFIRMED=true`). These variables
are currently unset by this work. An attestation does not verify billing.
Review current EAS quota, signing credentials and Play Console status before
authorizing a build. The build worker must receive the exact approved SHA and
attestation through a separately reviewed, limited-scope handoff. Do not add
these values to shared preview variables or bypass existing APK build gates.
The worker also rejects non-Android builds. The current manual APK workflow remains unchanged.

Google Play internal testing requires an owner-controlled Play Console account,
a separate staging app entry and an approved signed AAB. Check that the
staging package and upload key match the Play entry, and that the version code
is unused. Then the owner can add the tester's Google account to the internal
test track, create the internal release and share the opt-in link. Uploading
and creating a release require separate approval. A new Play Console account
may require the one-time US$25 registration fee and identity verification. Check
the fee and availability in the console before paying. Keep Play Protect on.

## iPhone

Unsigned staging exports and native configuration can be verified without an
Apple membership or signing. For a physical ad hoc build, the owner must
provide a valid Apple team, distribution certificate and an explicit staging
provisioning profile covering the registered test devices. Confirm membership
eligibility and any fees before authorizing a build.

On a Mac, decode an existing profile locally with
`security cms -D -i profile.mobileprovision -o profile.plist`, then run
`python3 mobile/scripts/verify_ios_signing_inputs.py profile.plist` from the
repository root. The script checks metadata only. The optional `--certificate-sha256` argument checks the intended distribution certificate against the profile. Verify the actual signed archive with Xcode separately. Keep profiles, private keys and
device identifiers out of Git and support messages. Simulator builds require
no device provisioning. No signing credentials were created here.

## Security and release checks

Run `node --test tests/*.test.mjs`, install mobile dependencies and run
`npm run typecheck` and `npm run lint` from `mobile`. CI also runs isolated
database suites, the iOS verifier tests and unsigned platform exports. The
phone-only fixture checks that signup metadata cannot grant eligibility,
moderator access or deletion completion.

Phone sign-in remains off until the owner approves SMS costs, provider terms
and data disclosures. Follow the phone-auth staging plan for server-side abuse
limits, CAPTCHA enforcement and physical tests. Account deletion is a
reviewed request and requires an operator to complete cleanup. Retention targets,
backups, public support/privacy URLs, store screenshots and final store
declarations remain subject to owner review and implementation verification.
