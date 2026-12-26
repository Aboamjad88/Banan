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


## 2026-12-26 follow-up — exact upstream and prior native install reconciliation

Review evidence only; supersedes the six-root-notice status in the JavaScript table above, not the release lock. No production change or signed artifact created. This is not legal clearance or a final distribution notice.

### JavaScript root notices

- **Four exact version matches:** React Native `v0.88.2` monorepo root [LICENSE](https://github.com/react/react-native/blob/v0.88.2/LICENSE), Git blob `b93be90515ccd0b9daedaa589e42bf5929693f1f`, exactly equals the locally installed React Native LICENSE by Git object hash and is already included above (SHA-256 `da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93`). Upstream package.json for each package confirms version 0.88.2 and MIT:
  - @react-native/asset-utils: [package.json](https://github.com/react/react-native/blob/v0.88.2/packages/asset-utils/package.json), blob `fd85b4d1b00b003b736e8a0520d4759ce72cc7fa`.
  - @react-native/js-polyfills: [package.json](https://github.com/react/react-native/blob/v0.88.2/packages/polyfills/package.json), blob `dd72d2117297c203680cc2d918dc4e417000df3d`.
  - @react-native/normalize-colors: [package.json](https://github.com/react/react-native/blob/v0.88.2/packages/normalize-color/package.json), blob `d4b6df8b2418ce45962e3e575d0be02977570461`.
  - @react-native/virtualized-lists: [package.json](https://github.com/react/react-native/blob/v0.88.2/packages/virtualized-lists/package.json), blob `faec6c8108e5e239961dfa5a9f8390c734e5b9be`.

- **Expo Router 58.1.1:** exact installed version declares MIT and identifies the Expo monorepo. The [SDK 58 branch changelog](https://github.com/expo/expo/blob/sdk-58/packages/expo-router/CHANGELOG.md) records 58.1.1 and its dependency-only changes; the [branch package.json](https://github.com/expo/expo/blob/sdk-58/packages/expo-router/package.json) is now 58.1.2, MIT. [SDK 58 root LICENSE](https://github.com/expo/expo/blob/sdk-58/LICENSE) blob `30b20e3b5f0f470947ba9480d90587ba07c137b4` exactly equals the installed Expo LICENSE Git object (SHA-256 `fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4`), already included above. The apparent expo-router@58.1.1 ref returned a mismatched 59.0.2 package.json and was rejected as version evidence. Candidate root notice corroborated, exact release commit not established.
- **standard-navigation 0.0.5:** exact [version-bump commit package.json](https://github.com/react-navigation/standard-navigation/blob/0016fae7800b9f27bab91326697b740a6d2266dc/package.json), blob `9b8edc7f71de6693d23deb5183fa040bf161de54`, explicitly says MIT. LICENSE is absent from that commit and the installed package. Upstream later [fix: add LICENSE](https://github.com/react-navigation/standard-navigation/commit/33f3d3c976a24bad9fe32583939318bc143fa41b) added the MIT text in blob `887f80b0b9ca1ec0fb56a435eaf25ca1a009a0f7`. Include that actual maintainer notice below as a conservative candidate; do not misstate it as a file in 0.0.5. Reconcile with distributor/reviewer before final bundled notices.
- Expo Router contains a vendored react-helmet-async Apache-2.0 license in its installed files. No path under its vendor directory appears in the previously exported 1,250-entry iOS source map; do not assume this proves the signed artifact has no vendored content. Recheck final artifact.

#### standard-navigation upstream later root license (candidate)

~~~~text
MIT License

Copyright (c) 2026 React Navigation Contributors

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

### Native dependencies: actual existing unsigned audit

Source: [previous successful native SDK audit run 51685078302](https://github.com/Aboamjad88/Banan/actions/runs/51685078302), job 159769542233, workflow source 1ce88f53a6cb9c7b4b1a11f2b3b371df9f575aeb. The retrieved CocoaPods log has exactly 113 `Installing <pod> (<version>)` records; also reports 114 direct Podfile dependencies and 113 pods installed. No downloadable audit artifact was listed. This is an actual install inventory, not a final linked-binary SBOM, lockfile, or proof of inclusion. All 113 records are mapped below: 76 React Native source, 26 installed npm source notice, 1 Expo Router candidate, 6 upstream external root notice candidates, 2 external notice retrieval unresolved, 2 prebuilt composites. Matched all local npm package versions for the explicitly mapped native modules.

| Installed native pod | Version | Evidence class | Notice evidence / remaining verification |
|---|---|---|---|
| DoubleConversion | 1.1.6 | exact upstream notice candidate | google/double-conversion@v1.1.6/COPYING blob 933718a9ef9dae4cb4afa56e490211760d8a949f |
| EXConstants | 58.0.16 | installed npm source notice | expo-constants@58.0.16 LICENSE `fb3ca4a837f5` |
| Expo | 58.1.4 | installed npm source notice | expo@58.1.4 LICENSE `fb3ca4a837f5` |
| ExpoAsset | 58.0.21 | installed npm source notice | expo-asset@58.0.21 LICENSE `fb3ca4a837f5` |
| ExpoCrypto | 58.0.9 | installed npm source notice | expo-crypto@58.0.9 LICENSE `fb3ca4a837f5` |
| ExpoDomWebView | 58.0.2 | installed npm source notice | @expo/dom-webview@58.0.2 LICENSE `fb3ca4a837f5` |
| ExpoFileSystem | 58.0.18 | installed npm source notice | expo-file-system@58.0.18 LICENSE `fb3ca4a837f5` |
| ExpoFont | 58.0.12 | installed npm source notice | expo-font@58.0.12 LICENSE `fb3ca4a837f5` |
| ExpoGlassEffect | 58.0.6 | installed npm source notice | expo-glass-effect@58.0.6 LICENSE `fb3ca4a837f5` |
| ExpoImageManipulator | 58.0.16 | installed npm source notice | expo-image-manipulator@58.0.16 LICENSE `fb3ca4a837f5` |
| ExpoImagePicker | 58.0.10 | installed npm source notice | expo-image-picker@58.0.10 LICENSE `fb3ca4a837f5` |
| ExpoKeepAwake | 58.0.4 | installed npm source notice | expo-keep-awake@58.0.4 LICENSE `fb3ca4a837f5` |
| ExpoLinking | 58.0.17 | installed npm source notice | expo-linking@58.0.17 LICENSE `fb3ca4a837f5` |
| ExpoLogBox | 58.0.16 | installed npm source notice | @expo/log-box@58.0.16 LICENSE `fb3ca4a837f5` |
| ExpoModulesCore | 58.2.3 | installed npm source notice | expo-modules-core@58.2.3 LICENSE `fb3ca4a837f5` |
| ExpoModulesJSI | 58.0.24 | installed npm source notice | expo-modules-jsi@58.0.24 LICENSE `fb3ca4a837f5` |
| ExpoModulesWorklets | 58.2.3 | installed npm source notice | expo-modules-core@58.2.3 LICENSE `fb3ca4a837f5` |
| ExpoModulesWorkletsAdapter | 58.2.3 | installed npm source notice | expo-modules-core@58.2.3 LICENSE `fb3ca4a837f5` |
| ExpoRouter | 58.1.1 | Expo Router notice candidate | expo-router@58.1.1 SDK 58 monorepo MIT notice (not exact upstream commit) |
| ExpoSecureStore | 58.0.4 | installed npm source notice | expo-secure-store@58.0.4 LICENSE `fb3ca4a837f5` |
| ExpoStatusBar | 58.0.6 | installed npm source notice | expo-status-bar@58.0.6 LICENSE `fb3ca4a837f5` |
| ExpoSymbols | 58.0.5 | installed npm source notice | expo-symbols@58.0.5 LICENSE `fb3ca4a837f5` |
| FBLazyVector | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| RCT-Folly | 2024.11.18.00 | upstream notice unresolved | facebook/folly@v2024.11.18.00/LICENSE not retrieved |
| RCTDeprecation | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| RCTRequired | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| RCTSwiftUI | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| RCTSwiftUIWrapper | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| RCTTypeSafety | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| RNGestureHandler | 3.5.1 | installed npm source notice | react-native-gesture-handler@3.5.1 LICENSE `f1ae22eddd3a` |
| RNReanimated | 4.7.1 | installed npm source notice | react-native-reanimated@4.7.1 LICENSE `f1ae22eddd3a` |
| RNScreens | 4.31.0 | installed npm source notice | react-native-screens@4.31.0 LICENSE `95b52e497653` |
| RNWorklets | 0.13.3 | installed npm source notice | react-native-worklets@0.13.3 LICENSE `92c22d327a66` |
| React | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-Core | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-Core-prebuilt | 0.88.2 | prebuilt composite | React Native 0.88.2 root notice matches; verify actual archive contents/embedded third-party notices |
| React-CoreModules | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-Fabric | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-FabricComponents | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-FabricImage | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-ImageManager | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-Mapbuffer | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-NativeModulesApple | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTActionSheet | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTAnimatedModuleProvider | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTAnimation | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTAppDelegate | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTBlob | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTFBReactNativeSpec | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTFabric | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTImage | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTLinking | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTNetwork | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTRuntime | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTSettings | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTText | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RCTVibration | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RuntimeApple | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RuntimeCore | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-RuntimeHermes | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-bridging | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-callinvoker | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-cxxreact | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-cxxstableapi | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-debug | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-defaultsnativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-domnativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-featureflags | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-featureflagsnativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-graphics | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-hermes | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-idlecallbacksnativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-intersectionobservernativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jserrorhandler | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jsi | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jsiexecutor | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jsinspector | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jsinspectorcdp | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jsinspectornetwork | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jsinspectortracing | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jsitooling | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-jsitracing | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-logger | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-microtasksnativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-mutationobservernativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-networking | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-oscompat | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-perflogger | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-performancecdpmetrics | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-performancetimeline | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-rendererconsistency | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-renderercss | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-rendererdebug | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-resizeobservernativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-runtimeexecutor | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-runtimescheduler | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-timing | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-utils | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-viewtransitionnativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| React-webperformancenativemodule | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| ReactAppDependencyProvider | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| ReactCodegen | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| ReactCommon | 0.88.2 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| ReactNativeDependencies | 0.88.2 | prebuilt composite | React Native podspec metadata and upstream source notice; archive-specific notices and transitive components unresolved |
| SocketRocket | 0.7.1 | exact upstream notice candidate | facebookincubator/SocketRocket@0.7.1/LICENSE blob 032b20673877f53f482e3318ca31c550cf18f313 |
| Yoga | 0.0.0 | React Native source | React Native v0.88.2 root MIT notice `da6d3703ed11` (Yoga source header refers to same root); confirm actual link/use |
| boost | 1.84.0 | exact upstream notice candidate | boostorg/boost@boost-1.84.0/LICENSE_1_0.txt blob 36b7cd93cdfbac762f5be4c6ce276df2ea6305c2 |
| fast_float | 8.0.0 | exact upstream notice candidate | fastfloat/fast_float@v8.0.0/LICENSE-MIT blob 2fb2a37ad7fda521092c8b7b16911176c3f8a81b |
| fmt | 12.1.0 | exact upstream notice candidate | fmtlib/fmt@12.1.0/LICENSE blob 1cd1ef92696b65b2ecb0e560e622f0a0e869dcf3 |
| glog | 0.3.5 | exact upstream notice candidate | google/glog@v0.3.5/COPYING blob 38396b580b37b961f2fc72b254de161cbafdc060 |
| hermes-engine | 260318099.0.5 | upstream notice unresolved | facebook/hermes@hermes-v260318099.0.5/LICENSE not retrieved |
| react-native-safe-area-context | 5.11.1 | installed npm source notice | react-native-safe-area-context@5.11.1 LICENSE `f5c7a4d52725` |
| react-native-webview | 14.0.1 | installed npm source notice | react-native-webview@14.0.1 LICENSE `22a28f29cff8` |

### Additional native notice evidence

The React Native and Expo monorepo notices are already reproduced above. Native-only npm roots checked against actual locally installed versions; preserve notices with package associations:

- `fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4`: expo@58.1.4/LICENSE, expo-asset@58.0.21/LICENSE, expo-constants@58.0.16/LICENSE, expo-crypto@58.0.9/LICENSE, @expo/dom-webview@58.0.2/LICENSE, expo-file-system@58.0.18/LICENSE, expo-font@58.0.12/LICENSE, expo-glass-effect@58.0.6/LICENSE, expo-image-manipulator@58.0.16/LICENSE, expo-image-picker@58.0.10/LICENSE, expo-keep-awake@58.0.4/LICENSE, expo-linking@58.0.17/LICENSE, @expo/log-box@58.0.16/LICENSE, expo-modules-core@58.2.3/LICENSE, expo-modules-jsi@58.0.24/LICENSE, expo-secure-store@58.0.4/LICENSE, expo-status-bar@58.0.6/LICENSE, expo-symbols@58.0.5/LICENSE (text already included above).

- `da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93`: react-native@0.88.2/LICENSE (text already included above).

- `f1ae22eddd3a96c3b7b8a494ef03749ae6a1e19574bacc9c195d83c916de09e2`: react-native-gesture-handler@3.5.1/LICENSE, react-native-reanimated@4.7.1/LICENSE (additional text below).

~~~~text
The MIT License (MIT)

Copyright (c) 2016 Software Mansion <swmansion.com>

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

- `95b52e497653b738fd50e4bd3a8197dc41593c63129acb4f8069dbf49530ef82`: react-native-screens@4.31.0/LICENSE (text already included above).

- `92c22d327a6644efda43527bfa6f136f4382359f40bc288eda0764f67be9c269`: react-native-worklets@0.13.3/LICENSE (additional text below).

~~~~text
MIT License

Copyright (c) 2024 nobody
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

- `f5c7a4d527258e11fdfe3d84eb73cd14fe6d64224ef051e59f6ee21fe378800c`: react-native-safe-area-context@5.11.1/LICENSE (text already included above).

- `22a28f29cff8f5ecf9f463301d9c03b8245a2952ebae0bcab633fd654c0792fb`: react-native-webview@14.0.1/LICENSE (text already included above).

#### Upstream native root notices retrieved at the recorded versions

**Important correction:** React Native's DoubleConversion podspec reports MIT, but the actual upstream v1.1.6 COPYING file is a BSD-style copyright, redistribution and disclaimer notice. Preserve upstream text rather than relying on the metadata. fast_float v8.0.0 provides MIT, Apache and Boost license files; preserve the exact alternatives and confirm applicable selection/components. These repository-root files are candidate notices; inspect actual prebuilt dependency archives and additional NOTICE/third-party files before final distribution.

#### DoubleConversion — [COPYING](https://github.com/google/double-conversion/blob/v1.1.6/COPYING)
Git blob `933718a9ef9dae4cb4afa56e490211760d8a949f`.

~~~~text
Copyright 2006-2011, the V8 project authors. All rights reserved.
Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

    * Redistributions of source code must retain the above copyright
      notice, this list of conditions and the following disclaimer.
    * Redistributions in binary form must reproduce the above
      copyright notice, this list of conditions and the following
      disclaimer in the documentation and/or other materials provided
      with the distribution.
    * Neither the name of Google Inc. nor the names of its
      contributors may be used to endorse or promote products derived
      from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
~~~~

#### boost — [LICENSE_1_0.txt](https://github.com/boostorg/boost/blob/boost-1.84.0/LICENSE_1_0.txt)
Git blob `36b7cd93cdfbac762f5be4c6ce276df2ea6305c2`.

~~~~text
Boost Software License - Version 1.0 - August 17th, 2003

Permission is hereby granted, free of charge, to any person or organization
obtaining a copy of the software and accompanying documentation covered by
this license (the "Software") to use, reproduce, display, distribute,
execute, and transmit the Software, and to prepare derivative works of the
Software, and to permit third-parties to whom the Software is furnished to
do so, all subject to the following:

The copyright notices in the Software and this entire statement, including
the above license grant, this restriction and the following disclaimer,
must be included in all copies of the Software, in whole or in part, and
all derivative works of the Software, unless such copies or derivative
works are solely in the form of machine-executable object code generated by
a source language processor.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE, TITLE AND NON-INFRINGEMENT. IN NO EVENT
SHALL THE COPYRIGHT HOLDERS OR ANYONE DISTRIBUTING THE SOFTWARE BE LIABLE
FOR ANY DAMAGES OR OTHER LIABILITY, WHETHER IN CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
~~~~

#### fast_float — [LICENSE-MIT](https://github.com/fastfloat/fast_float/blob/v8.0.0/LICENSE-MIT)
Git blob `2fb2a37ad7fda521092c8b7b16911176c3f8a81b`.

~~~~text
MIT License

Copyright (c) 2021 The fast_float authors

Permission is hereby granted, free of charge, to any
person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the
Software without restriction, including without
limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice
shall be included in all copies or substantial portions
of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF
ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT
SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
~~~~

#### fmt — [LICENSE](https://github.com/fmtlib/fmt/blob/12.1.0/LICENSE)
Git blob `1cd1ef92696b65b2ecb0e560e622f0a0e869dcf3`.

~~~~text
Copyright (c) 2012 - present, Victor Zverovich and {fmt} contributors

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

--- Optional exception to the license ---

As an exception, if, as a result of your compiling your source code, portions
of this Software are embedded into a machine-executable object form of such
source code, you may redistribute such embedded portions in such object form
without including the above copyright and permission notices.
~~~~

#### glog — [COPYING](https://github.com/google/glog/blob/v0.3.5/COPYING)
Git blob `38396b580b37b961f2fc72b254de161cbafdc060`.

~~~~text
Copyright (c) 2008, Google Inc.
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

    * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
    * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
    * Neither the name of Google Inc. nor the names of its
contributors may be used to endorse or promote products derived from
this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.


A function gettimeofday in utilities.cc is based on

http://www.google.com/codesearch/p?hl=en#dR3YEbitojA/COPYING&q=GetSystemTimeAsFileTime%20license:bsd

The license of this code is:

Copyright (c) 2003-2008, Jouni Malinen <j@w1.fi> and contributors
All Rights Reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the distribution.

3. Neither the name(s) of the above-listed copyright holder(s) nor the
   names of its contributors may be used to endorse or promote products
   derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
~~~~

#### SocketRocket — [LICENSE](https://github.com/facebookincubator/SocketRocket/blob/0.7.1/LICENSE)
Git blob `032b20673877f53f482e3318ca31c550cf18f313`.

~~~~text
BSD License

For SocketRocket software

Copyright (c) 2016-present, Facebook, Inc. All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

 * Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

 * Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

 * Neither the name Facebook nor the names of its contributors may be used to
   endorse or promote products derived from this software without specific
   prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
~~~~

#### fast_float exact additional alternative — [LICENSE-APACHE](https://github.com/fastfloat/fast_float/blob/v8.0.0/LICENSE-APACHE)
Git blob `26f4398f24999c3908a11653e3b5ba6f9d681123`.

~~~~text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   Copyright 2021 The fast_float authors

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
~~~~

#### fast_float exact additional alternative — [LICENSE-BOOST](https://github.com/fastfloat/fast_float/blob/v8.0.0/LICENSE-BOOST)
Git blob `127a5bc39ba030c7cb99cc0aedc4f280ffe27310`.

~~~~text
Boost Software License - Version 1.0 - August 17th, 2003

Permission is hereby granted, free of charge, to any person or organization
obtaining a copy of the software and accompanying documentation covered by
this license (the "Software") to use, reproduce, display, distribute,
execute, and transmit the Software, and to prepare derivative works of the
Software, and to permit third-parties to whom the Software is furnished to
do so, all subject to the following:

The copyright notices in the Software and this entire statement, including
the above license grant, this restriction and the following disclaimer,
must be included in all copies of the Software, in whole or in part, and
all derivative works of the Software, unless such copies or derivative
works are solely in the form of machine-executable object code generated by
a source language processor.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE, TITLE AND NON-INFRINGEMENT. IN NO EVENT
SHALL THE COPYRIGHT HOLDERS OR ANYONE DISTRIBUTING THE SOFTWARE BE LIABLE
FOR ANY DAMAGES OR OTHER LIABILITY, WHETHER IN CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
~~~~

### Remaining release limitations

- Exact Expo Router release commit and standard-navigation's historical root-file gap remain review items; neither is an unknown declared license type.
- RCT-Folly 2024.11.18.00 and Hermes 260318099.0.5: exact source notice retrieval through GitHub and web failed. Podspec/package metadata alone is not a complete redistributable notice. Verify the actual archive LICENSE/NOTICE (including nested and prebuilt third-party components), ReactNativeDependencies and React-Core-prebuilt, plus fonts/assets and signed artifact before final notices/public distribution. Do not substitute guessed source versions or infer completeness from the 113-pod count.
- Harun confirmed original Claude-generated Banana logo, without copying another company's logo; provenance attestation only. Distinct screenshot/asset rights where applicable and user-content permissions/legal review remain separate.
- Offline lint exit 0 (3 existing hook-dependency warnings, zero errors); TypeScript exit 0. No application/runtime changes. No production signing, live backend changes, legal signoff, final notices bundled, or store submission.


### 2026-12-26 — Exact Folly and Hermes source notice retrieval resolved

The two external exact-version source notice gaps in the 113-pod table are now resolved using the canonical `meta` repositories (legacy `facebook` connector calls failed). This supersedes only those two rows and their part of the remaining-limitations text.

- RCT-Folly 2024.11.18.00: [exact tagged root LICENSE](https://github.com/meta/folly/blob/v2024.11.18.00/LICENSE), blob `48bdb12823618e257fa32c8e387c4933947a899f`, Apache 2.0. The exact tag root NOTICE lookup returned 404. Preserve actual source notice below, including its copyright/appendix.
- Hermes 260318099.0.5: [exact tagged root LICENSE](https://github.com/meta/hermes/blob/hermes-v260318099.0.5/LICENSE), blob `b93be90515ccd0b9daedaa589e42bf5929693f1f`, MIT. The local RN `sdks/.hermesv1version` and `hermes-engine/version.properties` match this tag/version. Git SHA is identical to the already collected React Native root LICENSE; root NOTICE and LICENSE.txt lookups returned 404. Preserve the already included exact identical MIT text, map Hermes to it. Neither 404 proves that the prebuilt distributions do not contain additional third-party notices.
- All eight separately identified external pod source-root notices now have exact version evidence. Remaining actual archive/composite/linked-binary/asset notices and final IPA verification are not closed by this evidence; do not represent this source inventory as a complete release SBOM. Expo Router precise release reference and standard-navigation historical root-file caveats remain as above.

#### RCT-Folly exact Apache 2.0 root LICENSE

~~~~text

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS


Files in folly/external/farmhash licensed as follows

    Copyright (c) 2014 Google, Inc.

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


### 2026-12-26 — Exact Expo Router SDK 58 release and upstream missing-license issue resolved

- Using GitHub's SDK 58 branch history filtered to `packages/expo-router/package.json` (rather than default-branch commit search), identified [release commit bf80393d76828144c6591fabe0615743c9714e50](https://github.com/expo/expo/commit/bf80393d76828144c6591fabe0615743c9714e50), "Version packages (sdk-58) (#55421)", dated 2026-12-16, whose release message lists expo-router@58.1.1. Exact-commit [package.json](https://github.com/expo/expo/blob/bf80393d76828144c6591fabe0615743c9714e50/packages/expo-router/package.json) blob `b6854f6269a35a30c874486da3e0e77d6e61b613` gives name expo-router, version 58.1.1, MIT. Exact-commit [monorepo LICENSE](https://github.com/expo/expo/blob/bf80393d76828144c6591fabe0615743c9714e50/LICENSE) blob `30b20e3b5f0f470947ba9480d90587ba07c137b4` exactly equals previously collected local Expo LICENSE. This closes the specific exact Expo Router release-source notice gap, not final artifact verification.
- Exact-commit [vendored react-helmet-async LICENSE](https://github.com/expo/expo/blob/bf80393d76828144c6591fabe0615743c9714e50/packages/expo-router/vendor/react-helmet-async/LICENSE) blob `aa7a7d512e66c24abac5589084d11c3a6bdf6072` also exactly matches the installed file's Git hash (SHA-256 `c358ea82eed53098b2ee0913e1de8243c69d45862e11c48614db47fd5889d947`). The offline iOS JS source map had no mapped entries in this vendor directory. Preserve the actual vendored Apache 2.0 notice below as precautionary review evidence rather than claim distribution; check final artifact.
- standard-navigation 0.0.5 historical missing license file: owner-maintained repository [issue #7](https://github.com/react-navigation/standard-navigation/issues/7) records that the package and repository lacked the LICENSE file, impairing automated license extraction. It was closed by [exact fix commit 33f3d3c976a24bad9fe32583939318bc143fa41b](https://github.com/react-navigation/standard-navigation/commit/33f3d3c976a24bad9fe32583939318bc143fa41b), whose commit metadata says "fix: add LICENSE" and whose sole changed file is the 21-line MIT LICENSE addition. Exact installed/upstream 0.0.5 both declare MIT. The later author's MIT notice already copied above is strong evidence of a documented packaging omission and its fix, not a file shipped in the earlier version. No claim that the historical package included the license file; preserve actual notice and confirm with reviewer for distribution.
- Source-root evidence summary: 50 existing locally installed JS root notices + four exact React Native subpackage monorepo notices + one exact Expo Router release monorepo notice + one documented standard-navigation MIT omission with actual maintainer correction. All 56 mapped npm package paths now have source-root notice evidence (one historical omission explicitly explained); all eight separately identified native external pod root notices have exact-version evidence. Actual composite/prebuilt archive notices, the final signed IPA, applicable asset rights, and legal approval remain distinct release gates. No runtime/source candidate changes, app build or signing, charges, publishing or review submission.

#### Expo Router vendored react-helmet-async Apache license (precautionary candidate)

Git blob `aa7a7d512e66c24abac5589084d11c3a6bdf6072`.

~~~~text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright 2018 The New York Times Company

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
~~~~
