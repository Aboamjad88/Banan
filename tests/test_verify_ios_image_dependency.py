"""Synthetic fixtures for the unsigned iOS dependency verifier."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "release"))
from verify_ios_image_dependency import PINS, SOURCE_POD, SOURCE_POD_VERSION, git_blob, verify


class VerifyImageDependencyTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.mobile = Path(self.tmp.name)
        self.ios = self.mobile / "ios"
        self.pods = self.ios / "Pods"
        self.put("package.json", json.dumps({"expo": {"autolinking": {"ios": {"buildFromSource": ["expo-image-manipulator"]}}}}))
        self.put("ios/Podfile", "\n".join(f"  pod '{n}', '= {v}'" for n, v in PINS.items()) + "\n")
        self.lock = ("PODS:\n  - ExpoImageManipulator (58.0.16):\n    - SDWebImageWebPCoder\n"
                     "  - SDWebImage/Core (5.21.6)\n  - SDWebImageWebPCoder (0.15.0):\n"
                     "    - libwebp (~> 1.0)\n  - libwebp (1.6.0):\n    - libwebp/webp (= 1.6.0)\n"
                     "  - libwebp/webp (1.6.0)\nDEPENDENCIES:\n" +
                     "".join(f"  - {name} (= {version})\n" for name, version in PINS.items()))
        self.put_lock(self.lock)
        self.spec = {"name": SOURCE_POD, "version": SOURCE_POD_VERSION, "source_files": "**/*.swift"}
        self.put("ios/Pods/Local Podspecs/ExpoImageManipulator.podspec.json", json.dumps(self.spec))
        self.put("ios/Pods/Pods.xcodeproj/project.pbxproj", "source targets only")
        self.src = b"synthetic source\n"
        self.expected = {"src/dec/vp8i_dec.h": git_blob(self.src)}
        self.put("ios/Pods/libwebp/src/dec/vp8i_dec.h", self.src)

    def put(self, name, data):
        path = self.mobile / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data.encode() if isinstance(data, str) else data)

    def put_lock(self, lock):
        self.put("ios/Podfile.lock", lock)
        self.put("ios/Pods/Manifest.lock", lock)

    def check(self):
        return verify(self.mobile, self.expected)

    def test_pinned_source_passes(self):
        self.assertEqual(self.check()["resolved_versions"], PINS)

    def test_older_version_rejected(self):
        self.put_lock(self.lock.replace("1.6.0", "1.1.0"))
        with self.assertRaisesRegex(ValueError, "libwebp"):
            self.check()

    def test_mixed_subspec_versions_rejected(self):
        self.put_lock(self.lock.replace("libwebp/webp (1.6.0)", "libwebp/webp (1.1.0)"))
        with self.assertRaisesRegex(ValueError, "libwebp"):
            self.check()

    def test_missing_source_override_rejected(self):
        self.put("package.json", "{}")
        with self.assertRaisesRegex(ValueError, "source-build override"):
            self.check()

    def test_missing_exact_pin_rejected(self):
        self.put("ios/Podfile", "# Missing explicit declarations\n")
        with self.assertRaisesRegex(ValueError, "pin"):
            self.check()

    def test_missing_direct_requirement_rejected(self):
        self.put_lock(self.lock.replace("  - SDWebImage (= 5.21.6)\n", ""))
        with self.assertRaisesRegex(ValueError, "direct exact requirement"):
            self.check()

    def test_sandbox_mismatch_rejected(self):
        self.put("ios/Pods/Manifest.lock", self.lock + "\n")
        with self.assertRaisesRegex(ValueError, "sandbox lock"):
            self.check()

    def test_vendored_spec_rejected(self):
        self.spec["vendored_frameworks"] = "ExpoImageManipulator.xcframework"
        self.put("ios/Pods/Local Podspecs/ExpoImageManipulator.podspec.json", json.dumps(self.spec))
        with self.assertRaisesRegex(ValueError, "vendored"):
            self.check()

    def test_old_xcframework_reference_rejected(self):
        self.put("ios/Pods/Pods.xcodeproj/project.pbxproj", "SDWebImageWebPCoder.xcframework")
        with self.assertRaisesRegex(ValueError, "XCFramework"):
            self.check()

    def test_source_tampering_rejected(self):
        self.put("ios/Pods/libwebp/src/dec/vp8i_dec.h", "modified")
        with self.assertRaisesRegex(ValueError, "upstream blob"):
            self.check()

    def test_missing_source_rejected(self):
        (self.pods / "libwebp/src/dec/vp8i_dec.h").unlink()
        with self.assertRaises(FileNotFoundError):
            self.check()


if __name__ == "__main__":
    unittest.main()
