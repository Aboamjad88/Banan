# Android physical testing checklist

## Build under test

- Private EAS build: https://expo.dev/accounts/aboamjad/projects/banana-marketplace/builds/63931af4-457d-40c5-b2bd-820fbebb12be
- Source: [d929e2f](https://github.com/Aboamjad88/Banan/commit/d929e2f552043bd5c22b0a3bb74553c6f67be792)
- APK SHA-256: `84910878b2957087f5ffc3c4296a5b0fae1996c157cc4b64e462cd5e39f9f914`
- [Signature and staging isolation verification](https://github.com/Aboamjad88/Banan/actions/runs/49652878661)
- The app uses Banana-Test for Supabase. The chat permission protection also requires the deployed Banana-Test migration `20261215194000_restrict_chat_permission_probes`. Do not use production accounts or real personal data.

## Before testing

- [ ] Open the private build link using an authorized Expo account if required. Download the APK from that page. If access is denied, contact the project owner for authorized access.
- [ ] Confirm the build ID above. If a trusted SHA-256 checker is available, compare the downloaded file with the hash above. Stop if it differs.
- [ ] Install from the trusted download. Android may ask for permission to install unknown apps for the browser or file manager. Disable that permission after installation. Stop if Android reports a suspicious signature or incompatible package.
- [ ] Record phone model, Android version, build ID and date. Use two dedicated Banana-Test accounts on separate devices or sessions for buyer/seller tests. Use only synthetic listings and messages. Ask the owner to perform moderator-only checks using an already authorized test moderator.
- [ ] Allow camera/photos only when needed. Test denial as well. Never share passwords, tokens, private messages or identifying photos in feedback.

## Install and navigation

- [ ] Check the Banana icon on the home screen, launch screen and recent apps. Launch from a cold start and reopen after backgrounding.
- [ ] Browse as a visitor. Search and filter by category/location. Open a listing, use back navigation, try a search with no results, and clear filters.
- [ ] Confirm visitor posting and messaging require sign-in. Sign in, sign out, and sign in again. Check that an invalid login gives a safe error.
- [ ] Check text size, keyboard dismissal, scrolling and buttons on the actual screen. Note clipping, crashes or accessibility problems.

## Seller and listings

- [ ] Create a test listing with title, description, valid price and location. Verify required-field and invalid-price errors.
- [ ] Select a synthetic photo. Try denying photo access and retrying. Add up to four photos and check the limit. Confirm previews and upload failure feedback if offline.
- [ ] Submit and verify the expected moderation status. An authorized moderator can review and approve or reject a test listing. Confirm an ordinary account cannot access moderation controls.
- [ ] Edit the listing as its owner and confirm changes appear as expected. Check that another account cannot edit it. Mark it sold and check the buyer view and available actions.
- [ ] Delete only the disposable listing you created, if the app permits it. Confirm the expected result and that no unrelated content disappears.

## Buyer and conversations

- [ ] From the second account, open the approved listing, save it and remove it from saved items.
- [ ] Start a conversation with the actual seller. Send messages in both directions. Check ordering, unread indicators if shown, and that reopening retains the conversation.
- [ ] Try sending while offline, reconnect and check for clear error/retry behavior and duplicate messages.
- [ ] In a long disposable conversation, tap Load older messages. Have the other test account send a message and confirm the older page remains available after refresh. Background the app and switch accounts to confirm private history is cleared.
- [ ] Report a synthetic listing and check acknowledgement. Test block/unblock if available and verify the expected messaging restrictions. Do not probe other users' block status.
- [ ] Confirm a third ordinary account cannot view the conversation or private photos. Check that hidden or unavailable listings cannot start a new conversation.

## Privacy and resilience

- [ ] Check that phone numbers and private account details are not shown to another user without the intended permission.
- [ ] Switch accounts and confirm the previous account's chats, saved listings and private content are not visible. Sign out and reopen.
- [ ] Test weak network, airplane mode, reconnection, app background/resume and force-close/reopen. Record crashes and any lost or duplicate actions.
- [ ] Inspect privacy information and account controls. Test only reversible settings. Request account deletion only with a dedicated disposable account and owner approval.
- [ ] For moderator testing, verify queue pagination, review details and permitted actions using an authorized test moderator. Check that an ordinary user is denied. Have the owner revoke temporary access after testing.

## Report results

For each failed or skipped item record the section, steps, expected result, actual result, device/OS, and a redacted screenshot if useful. Mark each item Pass, Fail or Skipped. Send the owner the build ID and results privately. Stop testing and notify the owner if another account's private data appears, production data appears, or a security warning occurs. Avoid further actions on exposed data.

## Cleanup

Remove only your own disposable test content where supported. Ask the owner to handle any remaining moderation or test-account cleanup. Do not delete other users' data.
