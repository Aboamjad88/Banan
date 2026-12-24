# iPhone offline release verification — 2026-12-23

The isolated local copy matched the GitHub tree at `31ea41a1266fea15efea2b7055015670cee9c3f1` after replacing the reviewer notes with the correction in `da8016cee27da0967f6b9d2e8deab46a09950438`. The corrected notes match the Account screen and its signed-out support link.

## Results

| Check | Local result |
| --- | --- |
| JavaScript tests | 538 passed, 0 failed |
| iOS Python verifier tests | 38 passed |
| Isolated database suites | 17 passed using PGlite 0.3.14 |
| Mobile typecheck | Passed |
| Mobile lint | Passed with one warning in useUnreadMessages.js about the request dependency |
| iPhone and Play staging preflight | Passed locally |
| iOS staging export and native prebuild | Passed offline |
| iOS production-profile export and native prebuild | Passed offline with placeholder backend values |

The local run used Node 24.24.0. The GitHub safety workflow specifies Node 22. Direct installed dependency versions matched the lockfile.

## Scope

The checks used an isolated copy and local database fixtures. The iOS exports and generated native projects were unsigned. The production-profile check used an invalid placeholder host. No hosted migration, production connection, upload, submission or beta change was performed.

The signed release candidate, real-device account lifecycle verification, approved screenshots, store declarations and owner submission approval remain open. The newer branch changes and unread-message migration have not been verified in a signed build or deployed to a hosted database.
