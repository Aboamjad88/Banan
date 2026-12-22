import hashlib
import importlib.util
import plistlib
import stat
import tempfile
import unittest
import warnings
import zipfile
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "release" / "validate_ios_ipa_metadata.py"
SPEC = importlib.util.spec_from_file_location("ios_ipa_metadata", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)
ROOT = "Payload/Banana.app/"


def info():
    return {
        "CFBundleIdentifier": "com.bananamarketplace.app",
        "CFBundlePackageType": "APPL",
        "CFBundleShortVersionString": "1.0.0",
        "CFBundleVersion": "32",
        "CFBundleSupportedPlatforms": ["iPhoneOS"],
        "UIDeviceFamily": [1],
        "CFBundleURLTypes": [{"CFBundleURLSchemes": ["bananamarket"]}],
        "ITSAppUsesNonExemptEncryption": False,
        "NSPhotoLibraryUsageDescription": "Select listing photos",
        "CFBundleExecutable": "Banana",
    }


def privacy():
    return {
        "NSPrivacyTracking": False,
        "NSPrivacyCollectedDataTypes": [
            {"NSPrivacyCollectedDataType": name, "NSPrivacyCollectedDataTypeLinked": True,
             "NSPrivacyCollectedDataTypeTracking": False,
             "NSPrivacyCollectedDataTypePurposes": ["NSPrivacyCollectedDataTypePurposeAppFunctionality"]}
            for name in sorted(MODULE.REQUIRED_DATA)
        ],
    }


class IpaMetadataTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "fixture.ipa"

    def make(self, app_info=None, manifest=None, omit=(), extras=()):
        files = {
            ROOT + "Info.plist": plistlib.dumps(app_info if app_info is not None else info()),
            ROOT + "PrivacyInfo.xcprivacy": plistlib.dumps(manifest if manifest is not None else privacy()),
            ROOT + "Banana": b"fictional executable",
            ROOT + "_CodeSignature/CodeResources": b"fictional marker",
            ROOT + "embedded.mobileprovision": b"fictional marker",
        }
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            with zipfile.ZipFile(self.path, "w", compression=zipfile.ZIP_STORED) as archive:
                for name, data in files.items():
                    if name not in omit:
                        archive.writestr(name, data)
                for name, data in extras:
                    archive.writestr(name, data)
        return hashlib.sha256(self.path.read_bytes()).hexdigest()

    def verify(self, sha, version="1.0.0", build="32"):
        return MODULE.verify(self.path, sha, version, build)

    def test_valid_and_ipad(self):
        self.assertFalse(self.verify(self.make())["supports_ipad"])
        data = info()
        data["UIDeviceFamily"] = [1, 2]
        self.assertTrue(self.verify(self.make(data))["supports_ipad"])

    def test_identity_and_version(self):
        for field, value in (("CFBundleIdentifier", "com.bananamarketplace.app.staging"),
                             ("CFBundleVersion", "31"), ("CFBundleShortVersionString", "2.0.0"),
                             ("CFBundleSupportedPlatforms", ["iPhoneSimulator"]),
                             ("UIDeviceFamily", [2]), ("CFBundleExecutable", "../other"),
                             ("CFBundleURLTypes", [{"CFBundleURLSchemes": ["bananamarket-test"]}])):
            data = info()
            data[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.verify(self.make(data))

    def test_permissions_and_transport(self):
        for field, value in (("NSCameraUsageDescription", "Camera"),
                             ("NSMicrophoneUsageDescription", "Mic"),
                             ("NSLocationWhenInUseUsageDescription", "Location"),
                             ("NSPhotoLibraryUsageDescription", ""),
                             ("NSAppTransportSecurity", {"NSAllowsArbitraryLoads": True}),
                             ("ITSAppUsesNonExemptEncryption", True)):
            data = info()
            data[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.verify(self.make(data))

    def test_privacy(self):
        for change in ("tracking", "domain", "missing", "duplicate", "linked", "purpose"):
            data = privacy()
            if change == "tracking":
                data["NSPrivacyTracking"] = True
            elif change == "domain":
                data["NSPrivacyTrackingDomains"] = ["example.com"]
            elif change == "missing":
                data["NSPrivacyCollectedDataTypes"].pop()
            elif change == "duplicate":
                data["NSPrivacyCollectedDataTypes"].append(data["NSPrivacyCollectedDataTypes"][0])
            elif change == "linked":
                data["NSPrivacyCollectedDataTypes"][0]["NSPrivacyCollectedDataTypeLinked"] = False
            else:
                data["NSPrivacyCollectedDataTypes"][0]["NSPrivacyCollectedDataTypePurposes"] = []
            with self.subTest(change=change), self.assertRaises(ValueError):
                self.verify(self.make(manifest=data))

    def test_required_files(self):
        for name in ("Info.plist", "PrivacyInfo.xcprivacy", "Banana",
                     "_CodeSignature/CodeResources", "embedded.mobileprovision"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.verify(self.make(omit=(ROOT + name,)))

    def test_rejects_unsafe_and_duplicate_paths(self):
        for name in ("../outside", "/absolute", "Payload/../outside", "Payload\\outside",
                     ROOT + "Info.plist", "Payload/Other.app/Info.plist"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.verify(self.make(extras=[(name, b"x")]))
        link = zipfile.ZipInfo(ROOT + "link")
        link.create_system = 3
        link.external_attr = (stat.S_IFLNK | 0o777) << 16
        with self.assertRaises(ValueError):
            self.verify(self.make(extras=[(link, b"target")]))

    def test_digest_and_crc(self):
        self.make()
        with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
            self.verify("0" * 64)
        raw = self.path.read_bytes()
        self.assertIn(b"fictional executable", raw)
        self.path.write_bytes(raw.replace(b"fictional executable", b"Fictional executable", 1))
        sha = hashlib.sha256(self.path.read_bytes()).hexdigest()
        with self.assertRaises(zipfile.BadZipFile):
            self.verify(sha)

    def test_invalid_expected_values(self):
        sha = self.make()
        for version, build in (("", "32"), ("1.0.0", "../32")):
            with self.assertRaises(ValueError):
                self.verify(sha, version, build)


if __name__ == "__main__":
    unittest.main()
