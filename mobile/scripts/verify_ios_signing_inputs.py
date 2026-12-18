"""Offline validation of a decoded Apple ad hoc provisioning profile. Never signs."""
import argparse
import datetime as dt
import plistlib
import re
from pathlib import Path

BUNDLE = "com.bananamarketplace.app.staging"


def verify(profile, now=None):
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
    args = parser.parse_args()
    try:
        with args.profile.open("rb") as file:
            verify(plistlib.load(file))
    except (ValueError, TypeError, OSError, plistlib.InvalidFileException) as error:
        parser.exit(1, "Signing preflight failed: " + str(error) + "\n")
    print("PASS: staging ad hoc profile metadata. Certificate and actual signing still require Xcode verification.")


if __name__ == "__main__":
    main()
