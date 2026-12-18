"""Offline validation of a decoded Apple ad hoc provisioning profile. Never signs."""
import argparse
import datetime as dt
import hashlib
import plistlib
import re
from pathlib import Path

BUNDLE = "com.bananamarketplace.app.staging"


def verify(profile, now=None, certificate_sha256=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    teams = profile.get("TeamIdentifier", [])
    prefixes = profile.get("ApplicationIdentifierPrefix", [])
    entitlements = profile.get("Entitlements", {})
    if len(teams) != 1 or not re.fullmatch(r"[A-Z0-9]{10}", teams[0]):
        raise ValueError("Expected one valid Apple team identifier")
    if not prefixes or any(not re.fullmatch(r"[A-Z0-9]{10}", p) for p in prefixes):
        raise ValueError("Invalid application identifier prefix")
    if entitlements.get("com.apple.developer.team-identifier") != teams[0]:
        raise ValueError("Team entitlement mismatch")
    if entitlements.get("application-identifier") not in {p + "." + BUNDLE for p in prefixes}:
        raise ValueError("Profile must explicitly match the staging bundle identifier")
    if "iOS" not in profile.get("Platform", []):
        raise ValueError("Profile must support iOS")
    if profile.get("ProvisionsAllDevices") or not isinstance(profile.get("ProvisionedDevices"), list) or not profile["ProvisionedDevices"]:
        raise ValueError("Ad hoc profile must contain registered devices")
    if entitlements.get("get-task-allow") is not False:
        raise ValueError("Ad hoc profile must disable debugging")
    certificates = profile.get("DeveloperCertificates", [])
    if not isinstance(certificates, list) or not certificates or any(not isinstance(c, bytes) or not c for c in certificates):
        raise ValueError("Profile must contain signing certificates")
    if certificate_sha256 is not None:
        expected = certificate_sha256.replace(":", "").lower()
        if not re.fullmatch(r"[0-9a-f]{64}", expected):
            raise ValueError("Invalid certificate SHA-256")
        if not any(hashlib.sha256(c).hexdigest() == expected for c in certificates):
            raise ValueError("Signing certificate is not included in the profile")
    expiry = profile.get("ExpirationDate")
    if not isinstance(expiry, dt.datetime):
        raise ValueError("Missing profile expiration")
    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=dt.timezone.utc)
    if expiry <= now:
        raise ValueError("Provisioning profile has expired")
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", type=Path, help="Locally decoded provisioning profile plist")
    parser.add_argument("--certificate-sha256", help="Optional SHA-256 of the intended distribution certificate in DER format")
    args = parser.parse_args()
    try:
        with args.profile.open("rb") as file:
            verify(plistlib.load(file), certificate_sha256=args.certificate_sha256)
    except (ValueError, TypeError, OSError, plistlib.InvalidFileException) as error:
        parser.exit(1, "Signing preflight failed: " + str(error) + "\n")
    print("PASS: staging ad hoc profile metadata. Certificate and actual signing still require Xcode verification.")


if __name__ == "__main__":
    main()
