"""No actual app, network, provider keys or signing credentials are used."""
import copy
import hashlib
import json
import plistlib
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "release"))
from verify_ios_production_artifact import verify_production_artifact
from ios_ipa_metadata_test import ROOT, info

PROD = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co"
STAGE = "https://bbbbbbbbbbbbbbbbbbbb.supabase.co"
SDK = "Frameworks/Fictional.framework/PrivacyInfo.xcprivacy"
ROOT_PRIVACY = json.loads((REPO / "release" / "ios-production-privacy-manifest-draft.json").read_text())
ROOT_PRIVACY["NSPrivacyAccessedAPITypes"] = [{
    "NSPrivacyAccessedAPIType": "NSPrivacyAccessedAPICategoryUserDefaults",
    "NSPrivacyAccessedAPITypeReasons": ["CA92.1"],
}]
SDK_PRIVACY = {"NSPrivacyTracking": False, "NSPrivacyCollectedDataTypes": [],
               "NSPrivacyAccessedAPITypes": []}


class ProductionArtifactTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.ipa = Path(self.temp.name) / "fictional.ipa"
        self.review = Path(self.temp.name) / "independently-reviewed-fixture.json"
        self.manifests = {"PrivacyInfo.xcprivacy": copy.deepcopy(ROOT_PRIVACY),
                          SDK: copy.deepcopy(SDK_PRIVACY)}
        self.review_sha = self.write_review(self.manifests)

    def write_review(self, manifests):
        self.review.write_text(json.dumps({"schema": 1, "manifests": manifests}))
        return hashlib.sha256(self.review.read_bytes()).hexdigest()

    def make_ipa(self, manifests=None, bundle=None, extra=()):
        manifests = self.manifests if manifests is None else manifests
        files = {
            ROOT + "Info.plist": plistlib.dumps(info()),
            ROOT + "Banana": b"fictional executable",
            ROOT + "_CodeSignature/CodeResources": b"fictional marker",
            ROOT + "embedded.mobileprovision": b"fictional marker",
            ROOT + "main.jsbundle": PROD.encode() if bundle is None else bundle,
        }
        files.update({ROOT + path: plistlib.dumps(value) for path, value in manifests.items()})
        with zipfile.ZipFile(self.ipa, "w") as archive:
            for name, body in list(files.items()) + list(extra):
                archive.writestr(name, body)
        return hashlib.sha256(self.ipa.read_bytes()).hexdigest()

    def verify(self, sha, review_sha=None):
        return verify_production_artifact(self.ipa, sha, "1.0.0", "32", PROD, STAGE,
                                          self.review, review_sha or self.review_sha)

    def test_exact_root_and_sdk_manifests_accept_reordered_data(self):
        observed = copy.deepcopy(self.manifests)
        observed["PrivacyInfo.xcprivacy"]["NSPrivacyCollectedDataTypes"].reverse()
        self.assertEqual(self.verify(self.make_ipa(observed)), 2)

    def test_missing_any_of_13_data_categories_rejected(self):
        for index in range(13):
            observed = copy.deepcopy(self.manifests)
            observed["PrivacyInfo.xcprivacy"]["NSPrivacyCollectedDataTypes"].pop(index)
            with self.subTest(index=index), self.assertRaises(ValueError):
                self.verify(self.make_ipa(observed))

    def test_unexpected_data_rejected(self):
        observed = copy.deepcopy(self.manifests)
        row = copy.deepcopy(observed["PrivacyInfo.xcprivacy"]["NSPrivacyCollectedDataTypes"][0])
        row["NSPrivacyCollectedDataType"] = "NSPrivacyCollectedDataTypePhoneNumber"
        observed["PrivacyInfo.xcprivacy"]["NSPrivacyCollectedDataTypes"].append(row)
        with self.assertRaisesRegex(ValueError, "differs from review"):
            self.verify(self.make_ipa(observed))

    def test_changed_api_reason_and_tracking_rejected(self):
        for field, value in (
            ("NSPrivacyAccessedAPITypes", [{
                "NSPrivacyAccessedAPIType": "NSPrivacyAccessedAPICategoryUserDefaults",
                "NSPrivacyAccessedAPITypeReasons": ["NOT-REVIEWED"],
            }]),
            ("NSPrivacyTracking", True),
            ("NSPrivacyTrackingDomains", ["example.invalid"]),
            ("UnknownFutureField", True),
        ):
            observed = copy.deepcopy(self.manifests)
            observed["PrivacyInfo.xcprivacy"][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.verify(self.make_ipa(observed))

    def test_extra_missing_and_changed_sdk_manifest_rejected(self):
        added = copy.deepcopy(self.manifests)
        added["PlugIns/Other.appex/PrivacyInfo.xcprivacy"] = copy.deepcopy(SDK_PRIVACY)
        missing = {"PrivacyInfo.xcprivacy": copy.deepcopy(ROOT_PRIVACY)}
        changed = copy.deepcopy(self.manifests)
        changed[SDK]["NSPrivacyTracking"] = True
        for observed in (added, missing, changed):
            with self.subTest(paths=list(observed)), self.assertRaises(ValueError):
                self.verify(self.make_ipa(observed))

    def test_manifest_outside_app_rejected(self):
        sha = self.make_ipa(extra=[("Outside/PrivacyInfo.xcprivacy", plistlib.dumps(SDK_PRIVACY))])
        with self.assertRaisesRegex(ValueError, "outside the reviewed"):
            self.verify(sha)

    def test_wrong_backend_or_both_rejected(self):
        for bundle in (STAGE.encode(), (PROD+" "+STAGE).encode()):
            with self.subTest(bundle=bundle), self.assertRaises(ValueError):
                self.verify(self.make_ipa(bundle=bundle))

    def test_review_hash_tamper_rejected(self):
        sha = self.make_ipa()
        self.review.write_text(self.review.read_text() + "\n")
        with self.assertRaisesRegex(ValueError, "inventory SHA-256 mismatch"):
            self.verify(sha)

    def test_ipa_hash_mismatch_rejected(self):
        self.make_ipa()
        with self.assertRaisesRegex(ValueError, "IPA SHA-256 mismatch"):
            self.verify("0" * 64)

    def test_draft_without_required_api_review_rejected(self):
        review = copy.deepcopy(self.manifests)
        del review["PrivacyInfo.xcprivacy"]["NSPrivacyAccessedAPITypes"]
        self.review_sha = self.write_review(review)
        with self.assertRaisesRegex(ValueError, "Root review"):
            self.verify(self.make_ipa())

    def test_duplicate_review_json_and_unsafe_path_rejected(self):
        sha = self.make_ipa()
        self.review.write_text('{"schema":1,"schema":1,"manifests":{}}')
        review_sha = hashlib.sha256(self.review.read_bytes()).hexdigest()
        with self.assertRaisesRegex(ValueError, "Duplicate JSON key"):
            self.verify(sha, review_sha)
        review = copy.deepcopy(self.manifests)
        review["../PrivacyInfo.xcprivacy"] = SDK_PRIVACY
        with self.assertRaisesRegex(ValueError, "Invalid reviewed manifest path"):
            self.verify(sha, self.write_review(review))


if __name__ == "__main__":
    unittest.main()
