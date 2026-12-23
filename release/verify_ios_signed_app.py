"""Inspect a locally exported, pre-upload App Store .app on macOS. Never signs."""

import argparse
import hashlib
import hmac
import plistlib
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from validate_ios_app_store_profile import BUNDLE_ID, MAX_PROFILE_BYTES, verify as verify_profile


def require(condition, message):
    if not condition:
        raise ValueError(message)


def fingerprint(value):
    require(isinstance(value, str), "Missing certificate fingerprint")
    value = value.replace(":", "").lower()
    require(re.fullmatch(r"[0-9a-f]{64}", value), "Invalid certificate fingerprint")
    return value


def authorized_group(group, allowed):
    return isinstance(group, str) and any(
        isinstance(rule, str) and (group == rule or
            (rule.endswith(".*") and group.startswith(rule[:-1]) and len(group) > len(rule) - 1))
        for rule in allowed
    )


def verify_metadata(info, profile, entitlements, leaf, team, certificate_sha256, now=None):
    """Check selected signed entitlements against the intended distribution profile."""
    expected = fingerprint(certificate_sha256)
    verify_profile(profile, team, expected, now=now)
    require(isinstance(info, dict) and info.get("CFBundleIdentifier") == BUNDLE_ID and
            info.get("CFBundlePackageType") == "APPL" and
            info.get("CFBundleSupportedPlatforms") == ["iPhoneOS"], "Wrong app identity or platform")
    require(isinstance(leaf, bytes) and leaf and
            hmac.compare_digest(hashlib.sha256(leaf).hexdigest(), expected),
            "App signing certificate differs from the intended certificate")
    require(isinstance(entitlements, dict), "Missing signed entitlements")
    allowed = profile["Entitlements"]
    for key in ("application-identifier", "com.apple.developer.team-identifier", "get-task-allow"):
        require(key in entitlements and entitlements[key] == allowed.get(key),
                "Signed identity or debugging entitlement differs from profile")
    require(entitlements["get-task-allow"] is False, "Debugging must be disabled")
    for key in ("keychain-access-groups", "com.apple.security.application-groups"):
        if key in entitlements:
            groups, permitted = entitlements[key], allowed.get(key)
            require(isinstance(groups, list) and isinstance(permitted, list) and
                    all(authorized_group(group, permitted) for group in groups),
                    "Signed group entitlement is not authorized by profile")
    if "aps-environment" in entitlements:
        require(entitlements["aps-environment"] == allowed.get("aps-environment") == "production",
                "Push entitlement must match the production profile")
    return True


def run_tool(*args):
    result = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    require(result.returncode == 0, "Apple signing tool rejected the app or profile")
    return result.stdout


def verify_app(app, team, certificate_sha256):
    require(sys.platform == "darwin", "Apple signing verification requires macOS")
    require(app.suffix == ".app" and app.is_dir() and not app.is_symlink(), "Expected a local .app directory")
    app = app.resolve()
    profile_path = app / "embedded.mobileprovision"
    info_path = app / "Info.plist"
    require(profile_path.is_file() and not profile_path.is_symlink() and
            0 < profile_path.stat().st_size <= MAX_PROFILE_BYTES, "Invalid embedded profile")
    require(info_path.is_file() and not info_path.is_symlink() and
            0 < info_path.stat().st_size <= MAX_PROFILE_BYTES, "Invalid app information")
    run_tool("/usr/bin/codesign", "--verify", "--deep", "--strict", "-R", "anchor apple generic", str(app))
    info = plistlib.loads(info_path.read_bytes())
    profile = plistlib.loads(run_tool("/usr/bin/security", "cms", "-D", "-i", str(profile_path)))
    entitlements = plistlib.loads(run_tool("/usr/bin/codesign", "--display", "--entitlements", ":-", str(app)))
    with tempfile.TemporaryDirectory() as directory:
        prefix = Path(directory) / "certificate"
        run_tool("/usr/bin/codesign", "--display", "--extract-certificates", str(prefix), str(app))
        leaf = Path(str(prefix) + "0").read_bytes()
    return verify_metadata(info, profile, entitlements, leaf, team, certificate_sha256)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("app", type=Path, help="Local pre-upload .app directory")
    parser.add_argument("--expected-team", required=True)
    parser.add_argument("--certificate-sha256", required=True)
    args = parser.parse_args()
    try:
        verify_app(args.app, args.expected_team, args.certificate_sha256)
    except (ValueError, TypeError, OSError, plistlib.InvalidFileException) as error:
        parser.exit(1, "Signed app check failed: " + str(error) + "\n")
    print("PASS: Apple code signature, certificate and selected App Store identity entitlements.")
    print("Review all other entitlements and complete Apple validation separately.")


if __name__ == "__main__":
    main()
