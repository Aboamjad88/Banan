# Store screenshot capture

The feature graphic and icons in `mobile/store` are prepared. App screenshots
must show the real app. No native screenshots have been captured in this
workspace, so the screenshot set remains open.

## Capture order

| File stem | Screen | Preparation |
| --- | --- | --- |
| 01-browse | Browse in Bosaso | Use approved fictional listings with clear photos. |
| 02-listing | Listing details | Show title, price and city on a test listing. |
| 03-sell | Create listing | Use fictional content and test photos. |
| 04-inbox | Inbox or conversation | Use two dedicated test accounts and fictional messages. |

Use Banana-Test and a clean test account. Hide notifications and avoid real
names, email addresses, phone numbers, private messages and location metadata.
Review every image manually before sharing. Do not use moderator screens or
production data in the listing. Capture the current approved release candidate
before submission, and recapture if the UI changes.

## Android

On a computer with Android platform tools and an authorized test device or
emulator, open each screen and capture it individually. The APK can be tested
on Banana-Test using the private staging build. Example commands from the
repository root, after creating `mobile/store/screenshots/android` locally

```sh
adb exec-out screencap -p > mobile/store/screenshots/android/01-browse.png
```

Repeat for the remaining screens. Use 24-bit RGB PNG without transparency.
Google Play accepts standard phone screenshots with dimensions from 320 to
3840 pixels and a maximum aspect ratio of 2.3. Supply at least two screenshots.
The preferred set has four clear screens.

## iPhone

On a Mac with Xcode and a booted iPhone simulator, run the local simulator
build configured for Banana-Test. Open each screen and capture it individually
after creating `mobile/store/screenshots/ios` locally

```sh
xcrun simctl io booted screenshot mobile/store/screenshots/ios/01-browse.png
```

Repeat for the remaining screens. Use a supported iPhone display size, for
example 1206 × 2622 or 1320 × 2868. Remove any alpha channel without resizing
the image. A simulator capture can be prepared without Apple device signing.
Verify the accepted sizes in App Store Connect before submission.

## Validate

```sh
node mobile/scripts/verify-store-assets.cjs
node mobile/scripts/verify-store-assets.cjs --require-screenshots
```

The second command requires both screenshot sets. It checks format and
dimensions only. Visual accuracy and privacy require manual inspection.
Keep captures out of Git until reviewed and approved.

## Store references

- https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/
- https://support.google.com/googleplay/android-developer/answer/9866151
