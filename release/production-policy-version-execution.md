# Production policy-version activation — 2026-12-26

Owner approved the coordinated production-only policy update and dedicated fictional Apple review fixtures, subject to preserving existing customer records and previously working registration. The actual GitHub Pages settings and deployment logs verified the old website deploys root of main, build revision bd13c68714701d650722dfc0be8d7497c3ba7512; index.html blob a52899e030d4523115ce8dc6e01b11eb2f88cca2 already omitted the metadata required by the prior production signup trigger. Do not weaken server security or claim the old website's signup works. No change to Pages or staging was made.

Production migration `20261226230004_banana_production_policy_20261226` succeeded, adding exactly one history entry. The reviewed `production-policy-version-candidate.sql` was applied with one additional production-only concurrency guard under the existing transaction locks. The exact executed SQL and usage evidence are kept in the operator's private release record (production-only; do not rerun or replay on staging). Existing customer rows and photos were preserved; no fabricated acceptance, new reviewer account or listing. The previous 25 migration entries are unchanged.

Post-apply definition fingerprints:
- signup: 8706fc03cac9e1c268eaf70cb979a8ec
- consent: ef89c8954b15e22b0a1b59de1c8add57
- eligibility: a4231c56c30c621ac12b94ab5ea5ba64

All three enforce 2026-12-26; historical and current exact version pairs may be stored, only the current version authorizes eligibility. Existing signup trigger enabled. Anonymous roles cannot execute either consent function; authenticated can execute the two public self-scoped functions, both SECURITY DEFINER with empty search_path. Signup trigger function remains invoker and not callable by anon/authenticated.

Actual reviewer credentials, consent and fixture must be set up via verified legitimate client flows; no real customer's data in Apple review. Production signing and upload are separate, no public release or additional spending. Current release signer remains locked until the production iOS-only build profile is prepared against the now-verified backend.
