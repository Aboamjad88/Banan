import hashlib
import plistlib
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

from ios_ipa_metadata_test import ROOT, info, privacy


RELEASE = Path(__file__).resolve().parents[1] / "release"
sys.path.insert(0, str(RELEASE))
import check_ios_embedded_backend as check

EXPECTED = "https://" + "a" * 20 + ".supabase.co"
STAGING = "https://" + "b" * 20 + ".supabase.co"
OTHER = "https://" + "c" * 20 + ".supabase.co"


class EmbeddedBackendTests(unittest.TestCase):
    def test_canonical_origins_only(self):
        for value in ("http://example.com", EXPECTED + ".evil.test", EXPECTED + "/rest/v1",
                      EXPECTED + "?key=value", "https://user@" + "a" * 20 + ".supabase.co"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                check.host(value)
        self.assertEqual(check.host(EXPECTED + "/"), "a" * 20 + ".supabase.co")

    def test_ascii_and_utf16(self):
        for encoding in ("ascii", "utf-16-le", "utf-16-be"):
            with self.subTest(encoding=encoding):
                check.verify_bundle(("prefix " + EXPECTED + "/rest/v1").encode(encoding), EXPECTED, [STAGING])
                with self.assertRaisesRegex(ValueError, "Forbidden"):
                    check.verify_bundle((EXPECTED + " " + STAGING).encode(encoding), EXPECTED, [STAGING])

    def test_missing_or_conflicting_origins(self):
        for bundle, forbidden in ((b"no origin", [STAGING]),
                                  ((EXPECTED + ".evil.test").encode(), [STAGING]),
                                  ((EXPECTED + " " + OTHER).encode(), [STAGING]),
                                  (EXPECTED.encode(), [EXPECTED]), (EXPECTED.encode(), [])):
            with self.subTest(bundle=bundle), self.assertRaises(ValueError):
                check.verify_bundle(bundle, EXPECTED, forbidden)

    def test_local_ipa(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "test.ipa"
            def make(bundle_name):
                with zipfile.ZipFile(path, "w") as archive:
                    for name, data in (("Info.plist", plistlib.dumps(info())),
                                       ("PrivacyInfo.xcprivacy", plistlib.dumps(privacy())),
                                       ("Banana", b"executable"),
                                       ("_CodeSignature/CodeResources", b"marker"),
                                       ("embedded.mobileprovision", b"marker"),
                                       (bundle_name, EXPECTED.encode())):
                        archive.writestr(ROOT + name, data)
                return hashlib.sha256(path.read_bytes()).hexdigest()
            sha = make("main.jsbundle")
            check.verify_ipa(path, sha, "1.0.0", "32", EXPECTED, [STAGING])
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                check.verify_ipa(path, "0" * 64, "1.0.0", "32", EXPECTED, [STAGING])
            sha = make("other.jsbundle")
            with self.assertRaisesRegex(ValueError, "main.jsbundle"):
                check.verify_ipa(path, sha, "1.0.0", "32", EXPECTED, [STAGING])


if __name__ == "__main__":
    unittest.main()
