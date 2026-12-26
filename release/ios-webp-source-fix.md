# iOS image dependency correction — isolated candidate, not approved for signing

## Verified issue

- Frozen source b1bec1c99e13fdc83ee8cecf5e15f35e0bce0a95, Expo SDK 58, expo-image-manipulator 58.0.16.
- Prior unsigned native audit run 51685078302, job 159769542233, recorded two additional bundled SPM frameworks outside the 113 CocoaPods entries: SDWebImage 5.21.6 and SDWebImageWebPCoder 0.15.0. Installed expo-image-manipulator spm.config.json and the actual local release arm64 frameworks corroborate both exact versions. The WebPCoder device framework SHA-256 is `35f2601173eb4ec20a03131a8ecd2529e120ed2a900f1e98cff6ea44a08abc7c`; SDWebImage SHA-256 `37fbf2bccc43bfb40f471aca84ee6901c554790e83c8d14e0d985dacc5106f7a`.
- Mach-O symbol and instruction inspection (no binary execution) independently shows that the exported decoder, encoder, mux and demux version functions all return packed value 0x010100 (1.1.0). This corroborates the WebPCoder 0.15.0 upstream Package.resolved entry for libwebp-Xcode 1.1.0, despite the other dependency version differing from Expo's framework. Source tag v1.1.0 also declares version 1.1.0. [NVD CVE-2023-4863](https://nvd.nist.gov/vuln/detail/cve-2023-4863) documents a serious issue in libwebp prior to 1.3.2. A backport or exploitability in Banana is not established; do not sign the old production candidate without a verified fix. Both sell and profile image flows use this module for user-selected pictures; server JPEG filtering is not a sufficient native-decoder mitigation.
- The latest examined Expo SDK 58 branch image manipulator package was still 58.0.16 with the same bundled SPM dependency configuration. No arbitrary SDK upgrade.

## Minimal review candidate

- `mobile/package.json`: Expo's supported iOS-specific `autolinking.ios.buildFromSource` opts only expo-image-manipulator out of precompiled modules.
- `mobile/app.json`: Expo BuildProperties iOS extraPods exact-pins SDWebImage 5.21.6, SDWebImageWebPCoder 0.15.0 (same wrapper versions), and libwebp 1.6.0. CocoaPods metadata and upstream source verify existence: CocoaPods Specs master `Specs/1/9/2/libwebp/1.6.0/libwebp.podspec.json` blob e3b3c3edf8f20d4970fb4f4e766d8dea84efd681; [upstream v1.6.0](https://chromium.googlesource.com/webm/libwebp/+/refs/tags/v1.6.0) is described as binary-compatible. WebPCoder exact source podspec requires libwebp ~>1.0 and SDWebImage/Core ~>5.17; these exact pins satisfy the declared ranges. Sources: [Expo precompiled guide](https://docs.expo.dev/guides/prebuilt-expo-modules/), [SDK 58 build-properties](https://docs.expo.dev/versions/v58.0.0/sdk/build-properties/). No Android changes; JS APIs, dependencies/lock, runtime and hard production signing interlock unchanged.
- Actual offline Expo prebuild --platform ios --no-install succeeded. Generated Podfile.properties.json contains all three exact extraPods, native-directory actual Expo autolinking resolve output contains same pins and buildFromSource expo-image-manipulator. Expo verifier passed unsigned production dummy-backend identity, permissions, transport, provisional privacy, icon. Lint exit 0 (3 existing warnings) and typecheck exit 0. New `release/verify_ios_image_dependency.py` tests 10/10 synthetic fixtures passed. This environment has no CocoaPods/Xcode; actual iOS native source install and compile are NOT yet verified.
- Before signing: use a clean authorized unsigned macOS pod install from this reviewed candidate; inspect resulting privacy manifests and run `python3 release/verify_ios_image_dependency.py mobile`. It verifies exact installed version families, matching sandbox lock, source-built ImageManipulator podspec, absence of old precompiled image XCFramework references, and exact upstream source blobs including the libwebp decoder header and two relevant implementation files. Verify the actual compiled/distributed binary and no old precompiled image framework, real device listing/profile image selection and resizing, moderation/retry behavior, and updated source/asset/final IPA notice inventory. A passed offline test cannot authorize signing. No new cost, build, production or Banana-Test backend change, release merge, submission or publication.

## Actual release archive privacy evidence

Five local SDK 58 release-mode archives were inspected without extraction or execution. ExpoFileSystem release archive SHA-256 90eb336d03d905161ce0591b18b3b8f057b567d31c8243ea2b53b97aac344ed2 contains identical device/simulator SDK PrivacyInfo.xcprivacy SHA-256 33b0e074f273f588a64ba5632909c6a8cf1f16db8e4cd84c6978bd222dfd65bd: no collected data/tracking, file timestamp 0A2A.1 and 3B52.1, disk space E174.1 and 85F4.1. Prior root aggregation logged only RN core C617.1, CA92.1, 35F9.1; the additional ExpoFileSystem bundled manifest explains why aggregate root alone is incomplete. Other inspected release tarballs (ExpoFont 7e9b25969b690aa5e576a1590e9adbe656186c7c07f086e0f063b553e5815b82, ExpoImageManipulator 4cc2e7e2c294bdbaecb22bab6c7b99950c8cd28a976ac743fa1721cffe7ebf08, ExpoModulesCore 31a032719a416e4467abf3e417756cc76bbd9ec487533b74c8aa1ed0d6d1dc51, ExpoModulesWorklets c979509d8eb2b93a68615e3fda350f54adbccac77f9de4c9d2547764d070a1eb) had no files by privacy/notice filename search. SDWebImage and WebPCoder local release framework trees had no matching privacy or license files. Exact SDWebImage 5.21.6 [upstream privacy manifest](https://github.com/SDWebImage/SDWebImage/blob/5.21.6/SDWebImage/Resources/PrivacyInfo.xcprivacy) blob 44bc9be3b2201ae92b6758d703e5a616f7263f37 declares no tracking/collection and timestamp C617.1; actual source build's resource bundle and final archive paths must be independently verified. Never invent privacy manifest paths or set a final privacy inventory from the signed IPA itself. Root app declarations remain provisional.

## Additional license notices to reconcile

These actual source-root notices for the two image wrappers, plus libwebp v1.6.0, must accompany the independently verified final distribution notices. The libwebp COPYRIGHT and PATENTS blobs are byte-identical at the observed older candidate submodule commit and new tag, but source provenance alone isn't a final binary inventory. Preserve these notices when assembling final attribution.

### SDWebImage 5.21.6 — exact [LICENSE](https://github.com/SDWebImage/SDWebImage/blob/5.21.6/LICENSE), blob 2f5785d2dd067d252967590e749d928fd524c344

~~~~text
Copyright (c) 2009-2020 Olivier Poitrey rs@dailymotion.com
 
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished
to do so, subject to the following conditions:
 
The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.
 
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
~~~~

### SDWebImageWebPCoder 0.15.0 — exact [LICENSE](https://github.com/SDWebImage/SDWebImageWebPCoder/blob/0.15.0/LICENSE), blob 2e8432d9cbabddc1e3d1e41a7fc393444376fee2

~~~~text
Copyright (c) 2018 Bogdan Poplauschi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
~~~~

### libwebp v1.6.0 — [COPYING](https://github.com/webmproject/libwebp/blob/v1.6.0/COPYING), blob 7a6f99547d4d6b4c5e6d5321acfaeba313e08de3

~~~~text
Copyright (c) 2010, Google Inc. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

  * Redistributions of source code must retain the above copyright
    notice, this list of conditions and the following disclaimer.

  * Redistributions in binary form must reproduce the above copyright
    notice, this list of conditions and the following disclaimer in
    the documentation and/or other materials provided with the
    distribution.

  * Neither the name of Google nor the names of its contributors may
    be used to endorse or promote products derived from this software
    without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
~~~~

### libwebp v1.6.0 — [PATENTS](https://github.com/webmproject/libwebp/blob/v1.6.0/PATENTS), blob caedf607e95ae4c3dc84d057fddcc301cd0e4863

~~~~text
Additional IP Rights Grant (Patents)
------------------------------------

"These implementations" means the copyrightable works that implement the WebM
codecs distributed by Google as part of the WebM Project.

Google hereby grants to you a perpetual, worldwide, non-exclusive, no-charge,
royalty-free, irrevocable (except as stated in this section) patent license to
make, have made, use, offer to sell, sell, import, transfer, and otherwise
run, modify and propagate the contents of these implementations of WebM, where
such license applies only to those patent claims, both currently owned by
Google and acquired in the future, licensable by Google that are necessarily
infringed by these implementations of WebM. This grant does not include claims
that would be infringed only as a consequence of further modification of these
implementations. If you or your agent or exclusive licensee institute or order
or agree to the institution of patent litigation or any other patent
enforcement activity against any entity (including a cross-claim or
counterclaim in a lawsuit) alleging that any of these implementations of WebM
or any code incorporated within any of these implementations of WebM
constitute direct or contributory patent infringement, or inducement of
patent infringement, then any patent rights granted to you under this License
for these implementations of WebM shall terminate as of the date such
litigation is filed.
~~~~
