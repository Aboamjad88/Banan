# Unread message subscription verification

Each focused subscription now uses a distinct account-scoped channel topic. This avoids reusing a channel while its previous removal is in progress.

## Local results

- 539 JavaScript tests passed, including the new refocus and account isolation check.
- TypeScript and Expo lint passed with no warnings.
- An offline Supabase SDK check confirmed distinct channel instances.
- The unsigned iOS staging JavaScript export passed offline.

These checks used a local copy. Live message delivery and refocus behavior still require verification in a signed build. No hosted database, production service, or TestFlight build was changed.
