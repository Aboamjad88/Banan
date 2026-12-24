import datetime as dt
import hashlib
import json
import plistlib
import struct
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mobile" / "scripts"))
from verify_generated_ios import verify
from verify_ios_signing_inputs import verify as verify_signing


class GeneratedIosTests(unittest.TestCase):
    def fixture(self, root):
        project = root / "BananaTest.xcodeproj"
        project.mkdir()
        (project / "project.pbxproj").write_text(
            "PRODUCT_BUNDLE_IDENTIFIER = com.bananamarketplace.app.staging;")
        app = root / "BananaTest"
        app.mkdir()
        info = {
            "CFBundleURLTypes": [{"CFBundleURLSchemes": ["bananamarket-test"]}],
            "ITSAppUsesNonExemptEncryption": False,
            "NSPhotoLibraryUsageDescription": "Choose photos",
        }
        with (app / "Info.plist").open("wb") as file:
            plistlib.dump(info, file)
        (root / "Podfile.properties.json").write_text(json.dumps({
            "apple.privacyManifestAggregationEnabled": "true"}))
        types = ("Name", "EmailAddress", "UserID", "PhotosorVideos",
                 "EmailsOrTextMessages", "OtherUserContent", "CustomerSupport", "OtherDataTypes")
        privacy = {
            "NSPrivacyTracking": False,
            "NSPrivacyCollectedDataTypes": [{
                "NSPrivacyCollectedDataType": "NSPrivacyCollectedDataType" + name,
                "NSPrivacyCollectedDataTypeLinked": True,
                "NSPrivacyCollectedDataTypeTracking": False,
                "NSPrivacyCollectedDataTypePurposes": ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
            } for name in types],
        }
        (app / "PrivacyInfo.xcprivacy").write_bytes(plistlib.dumps(privacy))
        icons = app / "Images.xcassets" / "AppIcon.appiconset"
        icons.mkdir(parents=True)
        (icons / "Contents.json").write_text(json.dumps({"images": [{"filename": "icon.png"}]}))
        (icons / "icon.png").write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIHDR" + struct.pack(">II", 1024, 1024))
        return project, app, icons, info

    def test_valid_and_rejects_production_identity(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            project, _, _, _ = self.fixture(root)
            self.assertTrue(verify(root))
            (project / "project.pbxproj").write_text(
                "PRODUCT_BUNDLE_IDENTIFIER = com.bananamarketplace.app;")
            with self.assertRaises(ValueError):
                verify(root)

    def test_offline_production_identity_and_no_phone(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            project, app, _, info = self.fixture(root)
            with self.assertRaises(ValueError):
                verify(root, production=True)
            (project / "project.pbxproj").write_text(
                "PRODUCT_BUNDLE_IDENTIFIER = com.bananamarketplace.app;")
            info["CFBundleURLTypes"] = [{"CFBundleURLSchemes": ["bananamarket"]}]
            (app / "Info.plist").write_bytes(plistlib.dumps(info))
            with self.assertRaises(ValueError):
                verify(root, production=True)  # staging-only privacy categories are insufficient
            production_manifest = json.loads((Path(__file__).resolve().parents[1] / "release" / "ios-production-privacy-manifest-draft.json").read_text())
            (app / "PrivacyInfo.xcprivacy").write_bytes(plistlib.dumps(production_manifest))
            self.assertTrue(verify(root, production=True))
            with self.assertRaises(ValueError):
                verify(root, production=True, phone_auth=True)
            with self.assertRaises(ValueError):
                verify(root)
            info["CFBundleURLTypes"][0]["CFBundleURLSchemes"].append("bananamarket-test")
            (app / "Info.plist").write_bytes(plistlib.dumps(info))
            with self.assertRaises(ValueError):
                verify(root, production=True)

    def test_rejects_unrestricted_transport(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            _, app, _, info = self.fixture(root)
            info["NSAppTransportSecurity"] = {"NSAllowsArbitraryLoads": True}
            with (app / "Info.plist").open("wb") as file:
                plistlib.dump(info, file)
            with self.assertRaises(ValueError):
                verify(root)

    def test_rejects_missing_or_unsafe_privacy_declarations(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            _, app, _, _ = self.fixture(root)
            manifest = app / "PrivacyInfo.xcprivacy"
            original = manifest.read_bytes()
            manifest.unlink()
            with self.assertRaises(FileNotFoundError):
                verify(root)
            privacy = plistlib.loads(original)
            privacy["NSPrivacyTracking"] = True
            manifest.write_bytes(plistlib.dumps(privacy))
            with self.assertRaises(ValueError):
                verify(root)
            privacy = plistlib.loads(original)
            privacy["NSPrivacyCollectedDataTypes"].pop()
            manifest.write_bytes(plistlib.dumps(privacy))
            with self.assertRaises(ValueError):
                verify(root)
            privacy = plistlib.loads(original)
            privacy["NSPrivacyCollectedDataTypes"][0]["NSPrivacyCollectedDataTypeTracking"] = True
            manifest.write_bytes(plistlib.dumps(privacy))
            with self.assertRaises(ValueError):
                verify(root)
            manifest.write_bytes(original)
            (root / "Podfile.properties.json").write_text("{}")
            with self.assertRaises(ValueError):
                verify(root)

    def test_phone_manifest_requires_explicit_phone_mode(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            _, app, _, _ = self.fixture(root)
            manifest = app / "PrivacyInfo.xcprivacy"
            privacy = plistlib.loads(manifest.read_bytes())
            phone = dict(privacy["NSPrivacyCollectedDataTypes"][0])
            phone["NSPrivacyCollectedDataType"] = "NSPrivacyCollectedDataTypePhoneNumber"
            privacy["NSPrivacyCollectedDataTypes"].append(phone)
            manifest.write_bytes(plistlib.dumps(privacy))
            with self.assertRaises(ValueError):
                verify(root)
            self.assertTrue(verify(root, phone_auth=True))

    def test_rejects_unexpected_permission_and_wrong_icon(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            _, app, icons, info = self.fixture(root)
            info["NSCameraUsageDescription"] = "Camera"
            with (app / "Info.plist").open("wb") as file:
                plistlib.dump(info, file)
            with self.assertRaises(ValueError):
                verify(root)
            del info["NSCameraUsageDescription"]
            with (app / "Info.plist").open("wb") as file:
                plistlib.dump(info, file)
            (icons / "icon.png").write_bytes(b"invalid")
            with self.assertRaises(ValueError):
                verify(root)


class SigningInputsTests(unittest.TestCase):
    def fixture(self):
        return {
            "TeamIdentifier": ["ABCDE12345"],
            "ApplicationIdentifierPrefix": ["ABCDE12345"],
            "Platform": ["iOS"],
            "DeveloperCertificates": [b"test-certificate"],
            "ProvisionedDevices": ["test-device"],
            "ExpirationDate": dt.datetime(2030, 1, 1),
            "Entitlements": {
                "application-identifier": "ABCDE12345.com.bananamarketplace.app.staging",
                "com.apple.developer.team-identifier": "ABCDE12345",
                "get-task-allow": False,
            },
        }

    def test_valid_ad_hoc_profile(self):
        self.assertTrue(verify_signing(self.fixture(), dt.datetime(2026, 12, 17, tzinfo=dt.timezone.utc)))

    def test_certificate_fingerprint(self):
        profile = self.fixture()
        expected = hashlib.sha256(b"test-certificate").hexdigest()
        self.assertTrue(verify_signing(profile, certificate_sha256=expected))
        with self.assertRaises(ValueError):
            verify_signing(profile, certificate_sha256="0" * 64)

    def test_rejects_wrong_identity_expiry_and_unsafe_profile(self):
        mutations = [
            lambda p: p.update(TeamIdentifier=["OTHER12345"]),
            lambda p: p["Entitlements"].update({"application-identifier": "ABCDE12345.*"}),
            lambda p: p["Entitlements"].update({"application-identifier": "ABCDE12345.com.bananamarketplace.app"}),
            lambda p: p["Entitlements"].update({"get-task-allow": True}),
            lambda p: p.update(ProvisionedDevices=[]),
            lambda p: p.update(ProvisionsAllDevices=True),
            lambda p: p.update(Platform=["tvOS"]),
            lambda p: p.update(DeveloperCertificates=[]),
            lambda p: p.update(ExpirationDate=dt.datetime(2020, 1, 1)),
        ]
        for mutate in mutations:
            profile = self.fixture()
            mutate(profile)
            with self.assertRaises(ValueError):
                verify_signing(profile, dt.datetime(2026, 12, 17, tzinfo=dt.timezone.utc))


if __name__ == "__main__":
    unittest.main()
