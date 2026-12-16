import json
import plistlib
import struct
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mobile" / "scripts"))
from verify_generated_ios import verify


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


if __name__ == "__main__":
    unittest.main()
