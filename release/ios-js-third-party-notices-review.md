# Banana iOS JavaScript notices — review only

**Not a final distribution notice, legal opinion, signed artifact or App Store declaration.** No app code or runtime changes. Complete native SDK/CocoaPods and asset provenance review; reconcile actual signed IPA and include approved notices before release.

## Scope and evidence

- Frozen candidate: `b1bec1c99e13fdc83ee8cecf5e15f35e0bce0a95`. Local source snapshot `1b3cfa33157008e4bfc113a4d5286d800f718d39`; GitHub comparison identified exact mobile source/config changes, which were reconstructed using verified GitHub blobs. Lockfile blob `e511c158b3f4723b714d6a73be2deef605b24533` matched byte-for-byte.
- Offline Expo SDK 58.1.4 production preflight, invalid dummy backend; unsigned iOS JS export with source map and asset map. No live data, credentials, signing, publishing or cloud build.
- Bundle SHA-256: `9ac02ed0baae6f77423858761b76349df6194da84cac0241bf92151af559994d`
- Source map SHA-256: `85a951549aa4dde67f868d943c07c011fbc92b81bbcd4221376bac1e271379ce`
- 1,250 mapped entries: 1,192 third-party source paths associated with 56 locked packages; 58 app/config/virtual entries. All observed dependency paths map to exact locked package versions. Package metadata licenses: MIT 54, ISC 1, 0BSD 1. This is not an exhaustive native or binary inventory.
- 50 packages have a locally installed root license/notice file. Six have no such file: four React Native monorepo packages, Expo Router, standard-navigation. For the React Native packages, source headers reference their monorepo MIT license; same 0.88.2 React Native distribution has a root MIT notice. Expo Router has MIT metadata and references the Expo monorepo; same local Expo distribution has its MIT notice. These are candidate source notices, not independently pinned upstream package-license records. Standard-navigation upstream main LICENSE blob `887f80b0b9ca1ec0fb56a435eaf25ca1a009a0f7` ([source](https://github.com/react-navigation/standard-navigation/blob/main/LICENSE)) states MIT; confirm the exact 0.0.5 upstream release before treating as complete.
- The asset map contains 13 asset entries (24 asset variants): the app icon and Expo Router assets. App icon Git blob `2f812b286258b51e4550b6defeb42cdd36b1af1b`; store icon Git blob `dba31e93a2b938ea057854727c1cb374ed2d3900`. Both matched the frozen source. This proves identity, not ownership. Verify original artwork/permissions, all reviewer screenshots and sample photos, and lawful terms for user content before final content-rights declaration.
- The 566 non-dev locked package paths include build tooling and platform-specific optional packages, NOT automatically all part of the shipped app. Do not use their count to imply distribution. Native SDK/CocoaPods/Hermes and fonts may add obligations beyond this JS audit.

## Package-by-package results

| Installed package path | Version | Declared license | Mapped source paths | Root notice evidence |
|---|---|---|---:|---|
| `node_modules/@expo/metro-runtime` | 58.0.19 | MIT | 4 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/@radix-ui/react-compose-refs` | 1.1.7 | MIT | 1 | `LICENSE` (`0e80a2d229d2`) |
| `node_modules/@radix-ui/react-slot` | 1.5.4 | MIT | 1 | `LICENSE` (`0e80a2d229d2`) |
| `node_modules/@radix-ui/utils` | 0.0.6 | MIT | 2 | `LICENSE` (`0e80a2d229d2`) |
| `node_modules/@react-native/asset-utils` | 0.88.2 | MIT | 2 | **Missing packaged root notice — verify upstream** |
| `node_modules/@react-native/js-polyfills` | 0.88.2 | MIT | 2 | **Missing packaged root notice — verify upstream** |
| `node_modules/@react-native/normalize-colors` | 0.88.2 | MIT | 1 | **Missing packaged root notice — verify upstream** |
| `node_modules/@react-native/virtualized-lists` | 0.88.2 | MIT | 15 | **Missing packaged root notice — verify upstream** |
| `node_modules/@supabase/auth-js` | 2.120.0 | MIT | 18 | `LICENSE` (`334dd6820e2e`) |
| `node_modules/@supabase/functions-js` | 2.120.0 | MIT | 4 | `LICENSE` (`334dd6820e2e`) |
| `node_modules/@supabase/phoenix` | 0.4.5 | MIT | 1 | `LICENSE.md` (`41a686069f01`) |
| `node_modules/@supabase/postgrest-js` | 2.120.0 | MIT | 1 | `LICENSE` (`334dd6820e2e`) |
| `node_modules/@supabase/realtime-js` | 2.120.0 | MIT | 14 | `LICENSE` (`334dd6820e2e`) |
| `node_modules/@supabase/storage-js` | 2.120.0 | MIT | 1 | `LICENSE` (`334dd6820e2e`) |
| `node_modules/@supabase/supabase-js` | 2.120.0 | MIT | 2 | `LICENSE` (`334dd6820e2e`) |
| `node_modules/@ungap/structured-clone` | 1.4.0 | ISC | 4 | `LICENSE` (`dc6d4961d8b6`) |
| `node_modules/base64-arraybuffer` | 1.0.2 | MIT | 1 | `LICENSE` (`f3eca6ff7625`) |
| `node_modules/base64-js` | 1.5.1 | MIT | 1 | `LICENSE` (`5b37224c080c`) |
| `node_modules/escape-string-regexp` | 4.0.0 | MIT | 1 | `license` (`5c932d88256b`) |
| `node_modules/expo` | 58.1.4 | MIT | 43 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-asset` | 58.0.21 | MIT | 12 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-constants` | 58.0.16 | MIT | 3 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-crypto` | 58.0.9 | MIT | 7 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-glass-effect` | 58.0.6 | MIT | 5 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-image-manipulator` | 58.0.16 | MIT | 5 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-image-picker` | 58.0.10 | MIT | 4 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-linking` | 58.0.17 | MIT | 7 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-modules-core` | 58.2.3 | MIT | 29 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-router` | 58.1.1 | MIT | 398 | **Missing packaged root notice — verify upstream** |
| `node_modules/expo-secure-store` | 58.0.4 | MIT | 2 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-status-bar` | 58.0.6 | MIT | 4 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo-symbols` | 58.0.5 | MIT | 3 | `LICENSE` (`fb3ca4a837f5`) |
| `node_modules/expo/node_modules/@expo/cli` | 58.1.26 | MIT | 1 | `LICENSE` (`fb3ca4a837f5`), `LICENSE-third-party` (`377f1a9763b9`) |
| `node_modules/flow-enums-runtime` | 0.0.6 | MIT | 1 | `LICENSE` (`52412d7bc7ce`) |
| `node_modules/iceberg-js` | 0.8.1 | MIT | 1 | `LICENSE` (`e6e972dba808`) |
| `node_modules/invariant` | 2.2.4 | MIT | 1 | `LICENSE` (`f657f99d3fb9`) |
| `node_modules/memoize-one` | 5.2.1 | MIT | 1 | `LICENSE` (`b1c501095de7`) |
| `node_modules/nanoid` | 3.3.20 | MIT | 1 | `LICENSE` (`da4db1480d9b`) |
| `node_modules/nullthrows` | 1.1.1 | MIT | 1 | `LICENSE` (`dd5f97aa2543`) |
| `node_modules/promise` | 8.3.0 | MIT | 3 | `LICENSE` (`5e733eb92ed0`) |
| `node_modules/react` | 19.3.0 | MIT | 4 | `LICENSE` (`da6d3703ed11`) |
| `node_modules/react-fast-compare` | 3.2.4 | MIT | 1 | `LICENSE` (`1e187eec147d`) |
| `node_modules/react-freeze` | 1.0.4 | MIT | 1 | `LICENSE` (`19ba4296d350`) |
| `node_modules/react-native` | 0.88.2 | MIT | 463 | `LICENSE` (`da6d3703ed11`) |
| `node_modules/react-native-safe-area-context` | 5.11.1 | MIT | 8 | `LICENSE` (`f5c7a4d52725`) |
| `node_modules/react-native-screens` | 4.31.0 | MIT | 87 | `LICENSE` (`95b52e497653`) |
| `node_modules/react-native-url-polyfill` | 4.0.0 | MIT | 5 | `LICENSE` (`44c9dad53093`) |
| `node_modules/react-native-webview` | 14.0.1 | MIT | 6 | `LICENSE` (`22a28f29cff8`) |
| `node_modules/regenerator-runtime` | 0.13.11 | MIT | 1 | `LICENSE` (`51887a3d4705`) |
| `node_modules/scheduler` | 0.28.0 | MIT | 2 | `LICENSE` (`da6d3703ed11`) |
| `node_modules/stacktrace-parser` | 0.1.11 | MIT | 1 | `LICENSE` (`e1898814043c`) |
| `node_modules/standard-navigation` | 0.0.5 | MIT | 1 | **Missing packaged root notice — verify upstream** |
| `node_modules/tslib` | 2.8.1 | 0BSD | 1 | `CopyrightNotice.txt` (`da16ddb65f8c`), `LICENSE.txt` (`210b19e54313`) |
| `node_modules/warn-once` | 0.1.1 | MIT | 1 | `LICENSE` (`f9a72660f8b9`) |
| `node_modules/whatwg-fetch` | 3.6.20 | MIT | 1 | `LICENSE` (`c887d1c97797`) |
| `node_modules/whatwg-url-minimum` | 0.2.0 | MIT | 1 | `LICENSE.md` (`c2ecf83f830f`) |

## Collected notices from installed package files

Deduplicated by original SHA-256, with every associated package/file identified. Notice file content follows verbatim except surrounding Markdown delimiters; review any obligations and confirm final coverage before distribution.

### Notice `0e80a2d229d2fd4fc7e8636142ec5d0ff0bc031f14c15b682e2ac01dfd5b5138`

- `node_modules/@radix-ui/react-compose-refs 1.1.7 / LICENSE`
- `node_modules/@radix-ui/react-slot 1.5.4 / LICENSE`
- `node_modules/@radix-ui/utils 0.0.6 / LICENSE`

~~~~text
MIT License

Copyright (c) 2022 WorkOS

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `19ba4296d3501ae3a71920bc9872a5c50ce94105bbf4c2a21d5172658cedd6ae`

- `node_modules/react-freeze 1.0.4 / LICENSE`

~~~~text
The MIT License (MIT)

Copyright (c) 2021 Software Mansion

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `1e187eec147d04bcbb3b7aef9f3b0ea82228961fa7d390d3efb9e57751dbe0cb`

- `node_modules/react-fast-compare 3.2.4 / LICENSE`

~~~~text
MIT License

Copyright (c) 2018 Formidable Labs
Copyright (c) 2017 Evgeny Poberezkin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `210b19e543130388c68654b7497e967119ce17145f66ab7d85688fbd70f08751`

- `node_modules/tslib 2.8.1 / LICENSE.txt`

~~~~text
Copyright (c) Microsoft Corporation.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
~~~~

### Notice `22a28f29cff8f5ecf9f463301d9c03b8245a2952ebae0bcab633fd654c0792fb`

- `node_modules/react-native-webview 14.0.1 / LICENSE`

~~~~text
MIT License

Copyright (c) 2015-present, Facebook, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `334dd6820e2eaeab2064e7c59001b810566728a28a41a7c1dbf69bbee17d0936`

- `node_modules/@supabase/auth-js 2.120.0 / LICENSE`
- `node_modules/@supabase/functions-js 2.120.0 / LICENSE`
- `node_modules/@supabase/postgrest-js 2.120.0 / LICENSE`
- `node_modules/@supabase/realtime-js 2.120.0 / LICENSE`
- `node_modules/@supabase/storage-js 2.120.0 / LICENSE`
- `node_modules/@supabase/supabase-js 2.120.0 / LICENSE`

~~~~text
MIT License

Copyright (c) 2020 Supabase

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `377f1a9763b9dd9dad730c1534fe2f215496eda131553a16f3f9251f559e3a59`

- `node_modules/expo/node_modules/@expo/cli 58.1.26 / LICENSE-third-party`

~~~~text
The MIT License (MIT)

Copyright (c) 2018 Drifty Co

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `41a686069f0199ff369d7e5277d5267385cc54d9199f1efc960bacbe2e799255`

- `node_modules/@supabase/phoenix 0.4.5 / LICENSE.md`

~~~~text
# MIT License

Copyright (c) 2014 Chris McCord

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
~~~~

### Notice `44c9dad53093c40f55d0de5faf29797074d7c72003d158fff6bb6a69ba3a13dc`

- `node_modules/react-native-url-polyfill 4.0.0 / LICENSE`

~~~~text
MIT License

Copyright (c) 2019 Nicolas Charpentier

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `51887a3d47051ac2fce1210562e5b9fe0830a8a8fabeb272c2d586eeb18a05fd`

- `node_modules/regenerator-runtime 0.13.11 / LICENSE`

~~~~text
MIT License

Copyright (c) 2014-present, Facebook, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `52412d7bc7ce4157ea628bbaacb8829e0a9cb3c58f57f99176126bc8cf2bfc85`

- `node_modules/flow-enums-runtime 0.0.6 / LICENSE`

~~~~text
MIT License

Copyright (c) Facebook, Inc. and its affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `5b37224c080cdcc97c871ada971c224e9926370fe74f11b539aa1cf9f3b1aca1`

- `node_modules/base64-js 1.5.1 / LICENSE`

~~~~text
The MIT License (MIT)

Copyright (c) 2014 Jameson Little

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

### Notice `5c932d88256b4ab958f64a856fa48e8bd1f55bc1d96b8149c65689e0c61789d3`

- `node_modules/escape-string-regexp 4.0.0 / license`

~~~~text
MIT License

Copyright (c) Sindre Sorhus <sindresorhus@gmail.com> (https://sindresorhus.com)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
~~~~

### Notice `5e733eb92ed0c571da3f27c5da203e0a9f975b4f96e7692c9fa3660ca54820ec`

- `node_modules/promise 8.3.0 / LICENSE`

~~~~text
Copyright (c) 2014 Forbes Lindesay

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

### Notice `95b52e497653b738fd50e4bd3a8197dc41593c63129acb4f8069dbf49530ef82`

- `node_modules/react-native-screens 4.31.0 / LICENSE`

~~~~text
The MIT License (MIT)

Copyright (c) 2018 Software Mansion <swmansion.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `b1c501095de70182748cb8e8d97ac5577701a4ef3b755ba30d59fd87b24bdb0f`

- `node_modules/memoize-one 5.2.1 / LICENSE`

~~~~text
MIT License

Copyright (c) 2019 Alexander Reardon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `c2ecf83f830f226f662c99d003162002c78edd8b59f1105621bdcc2c44043a7d`

- `node_modules/whatwg-url-minimum 0.2.0 / LICENSE.md`

~~~~text
MIT License

Copyright (c) Phil Pluckthun,
Copyright (c) 650 Industries, Inc. (aka Expo),
Copyright (c) Sebastian Mayr

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `c887d1c97797646dbb216925ab44a93c6b3e7f03bbe6ef6e0f92b8b8ade63014`

- `node_modules/whatwg-fetch 3.6.20 / LICENSE`

~~~~text
Copyright (c) 2014-2023 GitHub, Inc.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
~~~~

### Notice `da16ddb65f8ca390998fb99223d0112498b56b45784d00afd77ff8ce1ac4de8b`

- `node_modules/tslib 2.8.1 / CopyrightNotice.txt`

~~~~text
/******************************************************************************
Copyright (c) Microsoft Corporation.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
***************************************************************************** */

~~~~

### Notice `da4db1480d9beea3483a2eda5c53b22238d0827d57da162b48f122e04d2d9987`

- `node_modules/nanoid 3.3.20 / LICENSE`

~~~~text
The MIT License (MIT)

Copyright 2017 Andrey Sitnik <andrey@sitnik.ru>

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
~~~~

### Notice `da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93`

- `node_modules/react 19.3.0 / LICENSE`
- `node_modules/react-native 0.88.2 / LICENSE`
- `node_modules/scheduler 0.28.0 / LICENSE`

~~~~text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `dc6d4961d8b6ee747231582ae9c53ce1d66bf76bc9f5a28f554c0e97210953bf`

- `node_modules/@ungap/structured-clone 1.4.0 / LICENSE`

~~~~text
ISC License

Copyright (c) 2021, Andrea Giammarchi, @WebReflection

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE
OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
~~~~

### Notice `dd5f97aa25431e25fea6654f12f4ce167dc19b3148ab515cc271aa8efe6eb0be`

- `node_modules/nullthrows 1.1.1 / LICENSE`

~~~~text
The MIT License (MIT)
Copyright (c) 2016 Andres Suarez

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
~~~~

### Notice `e1898814043cb5500483d9c8517edda824b352f696d35e5043fcfb537c221531`

- `node_modules/stacktrace-parser 0.1.11 / LICENSE`

~~~~text
MIT License

Copyright (c) 2014-2019 Georg Tavonius

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `e6e972dba808fb9d80863fe90ca222a47710cb850f6e6e2af95cdc0d022f79bd`

- `node_modules/iceberg-js 0.8.1 / LICENSE`

~~~~text
MIT License

Copyright (c) 2025 Supabase

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `f3eca6ff762533fa5a77caf954a143e48afa204668cf97dce758c45a9e006be3`

- `node_modules/base64-arraybuffer 1.0.2 / LICENSE`

~~~~text
Copyright (c) 2012 Niklas von Hertzen

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use,
copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.
~~~~

### Notice `f5c7a4d527258e11fdfe3d84eb73cd14fe6d64224ef051e59f6ee21fe378800c`

- `node_modules/react-native-safe-area-context 5.11.1 / LICENSE`

~~~~text
MIT License

Copyright (c) 2019 Th3rd Wave

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `f657f99d3fb9647db92628e96007aabb46e5f04f33e49999075aab8e250ca7ce`

- `node_modules/invariant 2.2.4 / LICENSE`

~~~~text
MIT License

Copyright (c) 2013-present, Facebook, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `f9a72660f8b9b8a9ae3773ecaab64f61d1412a4f1c9eb945e455d22608fdc348`

- `node_modules/warn-once 0.1.1 / LICENSE`

~~~~text
MIT License

Copyright (c) 2022 Satyajit Sahoo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### Notice `fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4`

- `node_modules/@expo/metro-runtime 58.0.19 / LICENSE`
- `node_modules/expo 58.1.4 / LICENSE`
- `node_modules/expo-asset 58.0.21 / LICENSE`
- `node_modules/expo-constants 58.0.16 / LICENSE`
- `node_modules/expo-crypto 58.0.9 / LICENSE`
- `node_modules/expo-glass-effect 58.0.6 / LICENSE`
- `node_modules/expo-image-manipulator 58.0.16 / LICENSE`
- `node_modules/expo-image-picker 58.0.10 / LICENSE`
- `node_modules/expo-linking 58.0.17 / LICENSE`
- `node_modules/expo-modules-core 58.2.3 / LICENSE`
- `node_modules/expo-secure-store 58.0.4 / LICENSE`
- `node_modules/expo-status-bar 58.0.6 / LICENSE`
- `node_modules/expo-symbols 58.0.5 / LICENSE`
- `node_modules/expo/node_modules/@expo/cli 58.1.26 / LICENSE`

~~~~text
The MIT License (MIT)

Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~
