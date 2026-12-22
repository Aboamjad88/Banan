"""Check decoded App Store provisioning-profile metadata without signing or uploading."""

import argparse
import datetime as dt
import hashlib
import hmac
import plistlib
import re
from pathlib import Path


BUNDLE_ID = "com.bananamarketplace.app"
TEAM_PATTERN = re.compile(r"[A-Z0-9]{10}")
MAX_PROFILE_BYTES = 4 * 1024 * 1024


def utc_date(value):
    if not isinstance(value, dt.datetime):
        raise ValueError("Missing or invalid profile date")
    if value.tzinfo is None:
        return value.replace(tzinfo=dt.timezone.utc)
    return value.astimezone(dt.timezone.utc)


def verify(profile, expected_team, certificate_sha256, now=None):
    """Validate a decoded profile. This does not authenticate its CMS signature."""
    if not isinstance(expected_team, str) or not TEAM_PATTERN.fullmatch(expected_team):
        raise ValueError("Expected a valid Apple team identifier")
    if not isinstance(certificate_sha256, str):
        raise ValueError("Expected a certificate SHA-256")
    fingerprint = certificate_sha256.replace(":", "").lower()
    if not re.fullmatch(r"[0-9a-f]{64}", fingerprint):
        raise ValueError("Expected a certificate SHA-256")
    if not isinstance(profile, dict):
        raise ValueError("Expected a profile dictionary")
    if profile.get("TeamIdentifier") != [expected_team]:
        raise ValueError("Profile team mismatch")
    prefixes = profile.get("ApplicationIdentifierPrefix")
    if (not isinstance(prefixes, list) or not prefixes or
            any(not isinstance(p, str) or not TEAM_PATTERN.fullmatch(p) for p in prefixes)):
        raise ValueError("Invalid App ID prefix")
    entitlements = profile.get("Entitlements")
    if not isinstance(entitlements, dict):
        raise ValueError("Missing profile entitlements")
    if entitlements.get("com.apple.developer.team-identifier") != expected_team:
        raise ValueError("Entitlement team mismatch")
    if entitlements.get("application-identifier") not in {p + "." + BUNDLE_ID for p in prefixes}:
        raise ValueError("Profile must explicitly match the production bundle identifier")
    platforms = profile.get("Platform")
    if not isinstance(platforms, list) or "iOS" not in platforms:
        raise ValueError("Profile must support iOS")
    # Apple App Store distribution profiles have no registered-device list.
    if "ProvisionedDevices" in profile or profile.get("ProvisionsAllDevices", False) is not False:
        raise ValueError("Device or enterprise profiles cannot be used for this check")
    if entitlements.get("get-task-allow") is not False:
        raise ValueError("Debugging must be disabled")
    certificates = profile.get("DeveloperCertificates")
    if (not isinstance(certificates, list) or len(certificates) != 1 or
            not isinstance(certificates[0], bytes) or not certificates[0]):
        raise ValueError("Expected one distribution certificate")
    actual = hashlib.sha256(certificates[0]).hexdigest()
    if not hmac.compare_digest(actual, fingerprint):
        raise ValueError("Distribution certificate fingerprint mismatch")
    current = utc_date(now or dt.datetime.now(dt.timezone.utc))
    if utc_date(profile.get("ExpirationDate")) <= current:
        raise ValueError("Profile has expired")
    if "CreationDate" in profile and utc_date(profile["CreationDate"]) > current:
        raise ValueError("Profile creation date is in the future")
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", type=Path, help="Locally decoded provisioning profile plist")
    parser.add_argument("--expected-team", required=True, help="Expected Apple team identifier")
    parser.add_argument("--certificate-sha256", required=True, help="SHA-256 of the intended DER certificate")
    args = parser.parse_args()
    try:
        with args.profile.open("rb") as stream:
            raw = stream.read(MAX_PROFILE_BYTES + 1)
        if len(raw) > MAX_PROFILE_BYTES:
            raise ValueError("Profile exceeds local size limit")
        verify(plistlib.loads(raw), args.expected_team, args.certificate_sha256)
    except (ValueError, TypeError, OSError, plistlib.InvalidFileException) as error:
        parser.exit(1, "App Store profile preflight failed: " + str(error) + "\n")
    print("PASS: production App Store profile metadata only. Verify CMS and actual app signing separately.")


if __name__ == "__main__":
    main()
