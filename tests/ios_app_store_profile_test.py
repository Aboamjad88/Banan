import datetime as dt
import hashlib
import importlib.util
import plistlib
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "release" / "validate_ios_app_store_profile.py"
SPEC = importlib.util.spec_from_file_location("ios_app_store_profile", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)
TEAM = "ABCDE12345"
CERT = b"fictional certificate bytes"
SHA = hashlib.sha256(CERT).hexdigest()
NOW = dt.datetime(2026, 12, 22, tzinfo=dt.timezone.utc)


def fixture():
    return {
        "TeamIdentifier": [TEAM],
        "ApplicationIdentifierPrefix": ["OLDID12345"],
        "Platform": ["iOS"],
        "DeveloperCertificates": [CERT],
        "CreationDate": dt.datetime(2026, 1, 1),
        "ExpirationDate": dt.datetime(2030, 1, 1),
        "Entitlements": {
            "application-identifier": "OLDID12345.com.bananamarketplace.app",
            "com.apple.developer.team-identifier": TEAM,
            "get-task-allow": False,
        },
    }


class AppStoreProfileTests(unittest.TestCase):
    def test_valid_profile_and_legacy_prefix(self):
        self.assertTrue(MODULE.verify(fixture(), TEAM, SHA, NOW))
        self.assertTrue(MODULE.verify(fixture(), TEAM, ":".join(
            SHA[i:i+2].upper() for i in range(0, 64, 2)), NOW))

    def test_rejects_staging_wildcard_and_wrong_team(self):
        for app_id in ("OLDID12345.com.bananamarketplace.app.staging",
                       "OLDID12345.*", "OTHER12345.com.bananamarketplace.app"):
            profile = fixture()
            profile["Entitlements"]["application-identifier"] = app_id
            with self.subTest(app_id=app_id), self.assertRaises(ValueError):
                MODULE.verify(profile, TEAM, SHA, NOW)
        with self.assertRaises(ValueError):
            MODULE.verify(fixture(), "OTHER12345", SHA, NOW)
        profile = fixture()
        profile["Entitlements"]["com.apple.developer.team-identifier"] = "OTHER12345"
        with self.assertRaises(ValueError):
            MODULE.verify(profile, TEAM, SHA, NOW)

    def test_rejects_device_enterprise_and_debug_profiles(self):
        for field, value in (("ProvisionedDevices", []), ("ProvisionedDevices", ["device"]),
                             ("ProvisionsAllDevices", True), ("Platform", ["tvOS"])):
            profile = fixture()
            profile[field] = value
            with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                MODULE.verify(profile, TEAM, SHA, NOW)
        for value in (True, None, 0):
            profile = fixture()
            profile["Entitlements"]["get-task-allow"] = value
            with self.subTest(value=value), self.assertRaises(ValueError):
                MODULE.verify(profile, TEAM, SHA, NOW)

    def test_rejects_invalid_certificate_and_fingerprint(self):
        for certificates in ([], [b""], [CERT, CERT], ["not bytes"]):
            profile = fixture()
            profile["DeveloperCertificates"] = certificates
            with self.subTest(certificates=certificates), self.assertRaises(ValueError):
                MODULE.verify(profile, TEAM, SHA, NOW)
        for sha in ("bad", "0" * 64):
            with self.subTest(sha=sha), self.assertRaises(ValueError):
                MODULE.verify(fixture(), TEAM, sha, NOW)

    def test_rejects_expired_future_and_missing_dates(self):
        for field, value in (("ExpirationDate", NOW), ("CreationDate", NOW + dt.timedelta(days=1)),
                             ("ExpirationDate", None)):
            profile = fixture()
            profile[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                MODULE.verify(profile, TEAM, SHA, NOW)

    def test_rejects_invalid_team_prefix_and_entitlements(self):
        for field, value in (("TeamIdentifier", []), ("ApplicationIdentifierPrefix", []),
                             ("ApplicationIdentifierPrefix", ["*"]), ("Entitlements", None)):
            profile = fixture()
            profile[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                MODULE.verify(profile, TEAM, SHA, NOW)
        with self.assertRaises(ValueError):
            MODULE.verify(fixture(), "invalid", SHA, NOW)

    def test_cli_reads_profile_without_modifying_it(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "profile.plist"
            raw = plistlib.dumps(fixture())
            path.write_bytes(raw)
            command = [sys.executable, str(SCRIPT), str(path), "--expected-team", TEAM,
                       "--certificate-sha256", SHA]
            result = subprocess.run(command, capture_output=True, text=True, check=False)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("metadata only", result.stdout)
            self.assertEqual(path.read_bytes(), raw)
            command[-1] = "0" * 64
            self.assertNotEqual(subprocess.run(command, capture_output=True).returncode, 0)


if __name__ == "__main__":
    unittest.main()
