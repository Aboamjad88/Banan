import datetime as dt
import hashlib
import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('signed_app', ROOT / 'release/verify_ios_signed_app.py')
import sys
sys.path.insert(0, str(ROOT / 'release'))
signed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(signed)


class SignedAppTests(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 12, 22, tzinfo=dt.timezone.utc)
        self.team = 'ABCDEFGHI1'
        self.cert = b'fictional distribution certificate'
        self.sha = hashlib.sha256(self.cert).hexdigest()
        self.ent = {
            'application-identifier': self.team + '.' + signed.BUNDLE_ID,
            'com.apple.developer.team-identifier': self.team,
            'get-task-allow': False,
            'keychain-access-groups': [self.team + '.*'],
            'aps-environment': 'production',
        }
        self.profile = {
            'TeamIdentifier': [self.team], 'ApplicationIdentifierPrefix': [self.team],
            'Entitlements': self.ent.copy(), 'Platform': ['iOS'],
            'DeveloperCertificates': [self.cert],
            'ExpirationDate': self.now + dt.timedelta(days=30),
        }
        self.signed = dict(self.ent, **{'keychain-access-groups': [self.team + '.' + signed.BUNDLE_ID]})
        self.info = {'CFBundleIdentifier': signed.BUNDLE_ID, 'CFBundlePackageType': 'APPL',
                     'CFBundleSupportedPlatforms': ['iPhoneOS']}

    def check(self):
        return signed.verify_metadata(self.info, self.profile, self.signed, self.cert,
                                      self.team, self.sha, now=self.now)

    def test_accepts_matching_identity_and_authorized_groups(self):
        self.assertTrue(self.check())

    def test_rejects_wrong_certificate(self):
        self.cert = b'other fictional certificate'
        with self.assertRaisesRegex(ValueError, 'signing certificate'):
            self.check()

    def test_rejects_staging_bundle_and_wrong_platform(self):
        self.info['CFBundleIdentifier'] += '.staging'
        with self.assertRaisesRegex(ValueError, 'identity or platform'):
            self.check()
        self.info['CFBundleIdentifier'] = signed.BUNDLE_ID
        self.info['CFBundleSupportedPlatforms'] = ['iPhoneSimulator']
        with self.assertRaisesRegex(ValueError, 'identity or platform'):
            self.check()

    def test_rejects_debug_and_team_mismatch(self):
        self.signed['get-task-allow'] = True
        with self.assertRaisesRegex(ValueError, 'debugging entitlement'):
            self.check()
        self.signed['get-task-allow'] = False
        self.signed['com.apple.developer.team-identifier'] = 'ZZZZZZZZZ9'
        with self.assertRaises(ValueError):
            self.check()

    def test_rejects_unapproved_groups_and_development_push(self):
        self.signed['keychain-access-groups'] = ['OTHERTEAM1.secret']
        with self.assertRaisesRegex(ValueError, 'group entitlement'):
            self.check()
        self.signed['keychain-access-groups'] = [self.team + '.app']
        self.signed['aps-environment'] = 'development'
        with self.assertRaisesRegex(ValueError, 'Push entitlement'):
            self.check()

    def test_rejects_expired_and_device_profiles(self):
        self.profile['ExpirationDate'] = self.now
        with self.assertRaisesRegex(ValueError, 'expired'):
            self.check()
        self.profile['ExpirationDate'] = self.now + dt.timedelta(days=1)
        self.profile['ProvisionedDevices'] = ['fictional-device']
        with self.assertRaisesRegex(ValueError, 'Device or enterprise'):
            self.check()

    def test_wildcards_only_match_a_group_prefix(self):
        self.assertTrue(signed.authorized_group('ABC.app', ['ABC.*']))
        self.assertFalse(signed.authorized_group('ABC.', ['ABC.*']))
        self.assertFalse(signed.authorized_group('XYZ.app', ['ABC.*']))


if __name__ == '__main__':
    unittest.main()
