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
| 05-account | Me or saved listings | Use a dedicated test identity with no personal details. |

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
The current portrait checks accept 1179 × 2556, 1206 × 2622,
1260 × 2736, 1290 × 2796, 1320 × 2868, 1284 × 2778 and 1242 × 2688.
Use one display size for the set. Apple may require iPhone Duo screenshots
starting in April 2027 for apps built with iOS 27.1 SDK or later. Recheck the
requirement against the final SDK and current App Store Connect guidance.

## iPad

Check the final IPA device family. When iPad is supported, capture the same
screens on a 13-inch iPad simulator in `mobile/store/screenshots/ipad`.
The check accepts 2064 × 2752 or 2048 × 2732 portrait PNGs.

## Validate

```sh
node mobile/scripts/verify-store-assets.cjs
node mobile/scripts/verify-store-assets.cjs --require-ios-screenshots
node mobile/scripts/verify-store-assets.cjs --require-ios-screenshots --supports-ipad
node mobile/scripts/verify-store-assets.cjs --require-screenshots
```

The separate iOS inventory check accepts explicit PNG or JPEG capture paths.
Use `--supports-ipad` instead of `--iphone-only` when the signed app supports iPad.

~~~sh
node release/validate-ios-screenshot-inventory.mjs --iphone-only mobile/store/screenshots/ios/*.png
~~~

PNG files are checked for checksums, nontransparent RGB pixel data and consistent
dimensions within each display group. JPEG files receive header checks only and
need a full image decode during review. Visually inspect every capture for private
data and accuracy before approving it.

Use `--supports-ipad` when the final IPA supports iPad. The last command
requires both Android and iPhone sets. Add `--supports-ipad` to require iPad
as well. The checker validates dimensions, PNG checksums and image data.
Visual accuracy and privacy require manual inspection.
Keep captures out of Git until reviewed and approved.

## Store references

- https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/
- https://support.google.com/googleplay/android-developer/answer/9866151
