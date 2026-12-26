import contextlib
import io
import json
from pathlib import Path
import plistlib
import tempfile
import unittest
from inspect_unsigned_ios_inventory import inspect_bundle, inspect_pod_notices, sha256

class InventoryTests(unittest.TestCase):
    def test_bundle_inventory_exact_values(self):
        with tempfile.TemporaryDirectory() as tmp:
            app=Path(tmp)/"BananaMarketplace.app"
            app.mkdir()
            (app/"Info.plist").write_bytes(plistlib.dumps({"CFBundleIdentifier":"com.bananamarketplace.app","CFBundleExecutable":"BananaMarketplace"}))
            (app/"BananaMarketplace").write_bytes(b"dummy")
            value={"NSPrivacyCollectedDataType":"NSPrivacyCollectedDataTypeName","NSPrivacyCollectedDataTypeLinked":True,"NSPrivacyCollectedDataTypeTracking":False,"NSPrivacyCollectedDataTypePurposes":["NSPrivacyCollectedDataTypePurposeAppFunctionality"]}
            manifest={"NSPrivacyCollectedDataTypes":[value],"NSPrivacyTracking":False,"NSPrivacyAccessedAPITypes":[]}
            (app/"PrivacyInfo.xcprivacy").write_bytes(plistlib.dumps(manifest))
            sdk=(app/"SDK.bundle");sdk.mkdir()
            (sdk/"PrivacyInfo.xcprivacy").write_bytes(plistlib.dumps({"NSPrivacyTracking":False,"NSPrivacyAccessedAPITypes":[{"NSPrivacyAccessedAPIType":"NSPrivacyAccessedAPICategoryUserDefaults","NSPrivacyAccessedAPITypeReasons":["CA92.1"]}]}))
            (sdk/"font.ttf").write_bytes(b"fake font")
            out=io.StringIO()
            with contextlib.redirect_stdout(out):
                inspect_bundle(app,manifest)
            self.assertIn("CA92.1",out.getvalue())
            self.assertIn("SDK.bundle/font.ttf",out.getvalue())
            (app/"embedded.mobileprovision").write_bytes(b"dummy")
            with self.assertRaises(AssertionError):
                inspect_bundle(app,manifest)
    def test_notices_hash_and_uncovered_composite(self):
        with tempfile.TemporaryDirectory() as tmp:
            mobile=Path(tmp)
            folder=mobile/"config"/"notices";folder.mkdir(parents=True)
            notice=b"Sample fictional notice\n"
            (folder/"ios-third-party-notices-distribution.json").write_text(json.dumps({"text":notice.decode()}))
            (folder/"ios-third-party-notices-distribution-index.json").write_text(json.dumps({"distribution_sha256":sha256(notice)}))
            root=mobile/"ios"/"Pods"/"ReactNativeDependencies";root.mkdir(parents=True)
            (root/"LICENSE").write_bytes(notice)
            (root/"NOTICE").write_bytes(b"Uncovered fictional notice")
            (root/"private.env").write_bytes(b"never print")
            out=io.StringIO()
            with contextlib.redirect_stdout(out):
                inspect_pod_notices(mobile)
            self.assertIn('"exact_text_in_candidate": true',out.getvalue())
            self.assertIn('"exact_text_in_candidate": false',out.getvalue())
            self.assertIn("COMPOSITE_NOTICE_TEXT",out.getvalue())
            self.assertNotIn("private.env",out.getvalue())

if __name__=="__main__":
    unittest.main()
