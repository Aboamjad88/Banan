"""Verify a generated unsigned staging or offline production iOS project. No network access."""
import json
import plistlib
import re
import struct
import sys
from pathlib import Path


def verify(root, phone_auth=False, production=False):
    if production and phone_auth:
        raise ValueError("Phone authentication is not approved for production")
    root = Path(root)
    projects = list(root.glob("*.xcodeproj/project.pbxproj"))
    plists = list(root.glob("*/Info.plist"))
    if len(projects) != 1 or len(plists) != 1:
        raise ValueError("Expected one generated iOS project and Info.plist")
    project = projects[0].read_text()
    identifiers = re.findall(r'PRODUCT_BUNDLE_IDENTIFIER\s*=\s*"?([^";\s]+)"?\s*;', project)
    expected_identifier = "com.bananamarketplace.app" if production else "com.bananamarketplace.app.staging"
    other_identifier = "com.bananamarketplace.app.staging" if production else "com.bananamarketplace.app"
    if expected_identifier not in identifiers or other_identifier in identifiers:
        raise ValueError("Unexpected iOS bundle identifier")
    with plists[0].open("rb") as file:
        info = plistlib.load(file)
    schemes = [scheme for entry in info.get("CFBundleURLTypes", [])
               for scheme in entry.get("CFBundleURLSchemes", [])]
    expected_scheme = "bananamarket" if production else "bananamarket-test"
    other_scheme = "bananamarket-test" if production else "bananamarket"
    if expected_scheme not in schemes or other_scheme in schemes:
        raise ValueError("Unexpected iOS URL scheme")
    if info.get("ITSAppUsesNonExemptEncryption") is not False:
        raise ValueError("Review encryption declaration")
    transport = info.get("NSAppTransportSecurity", {})
    if (any(transport.get(key, False) for key in (
            "NSAllowsArbitraryLoads", "NSAllowsArbitraryLoadsInWebContent",
            "NSAllowsArbitraryLoadsForMedia"))
            or transport.get("NSExceptionDomains")):
        raise ValueError("Unexpected iOS transport security exception")
    if not info.get("NSPhotoLibraryUsageDescription"):
        raise ValueError("Missing photo library explanation")
    for key in ("NSCameraUsageDescription", "NSMicrophoneUsageDescription", "NSUserTrackingUsageDescription"):
        if key in info:
            raise ValueError("Unexpected permission: " + key)
    # Expo generates the app manifest before CocoaPods runs. The final Xcode
    # archive must also be checked after SDK manifests have been aggregated.
    properties = json.loads((root / "Podfile.properties.json").read_text())
    if properties.get("apple.privacyManifestAggregationEnabled") != "true":
        raise ValueError("Privacy manifest aggregation must remain enabled")
    privacy = plistlib.loads((plists[0].parent / "PrivacyInfo.xcprivacy").read_bytes())
    if privacy.get("NSPrivacyTracking") is not False or privacy.get("NSPrivacyTrackingDomains", []):
        raise ValueError("Review iOS tracking declarations")
    required_types = {
        "NSPrivacyCollectedDataType" + name for name in (
            "Name", "EmailAddress", "UserID", "PhotosorVideos",
            "EmailsOrTextMessages", "OtherUserContent", "CustomerSupport", "OtherDataTypes")
    }
    if production:
        required_types.update("NSPrivacyCollectedDataType" + name for name in (
            "CoarseLocation", "ProductInteraction", "SearchHistory", "PerformanceData", "OtherDiagnosticData"))
    if phone_auth:
        required_types.add("NSPrivacyCollectedDataTypePhoneNumber")
    entries = privacy.get("NSPrivacyCollectedDataTypes", [])
    by_type = {entry.get("NSPrivacyCollectedDataType"): entry for entry in entries}
    if len(by_type) != len(entries) or set(by_type) != required_types:
        raise ValueError("Missing or duplicate marketplace privacy data types")
    for name in required_types:
        entry = by_type[name]
        if (entry.get("NSPrivacyCollectedDataTypeLinked") is not True
                or entry.get("NSPrivacyCollectedDataTypeTracking") is not False
                or entry.get("NSPrivacyCollectedDataTypePurposes") !=
                ["NSPrivacyCollectedDataTypePurposeAppFunctionality"]):
            raise ValueError("Review iOS privacy declaration: " + name)
    icons = plists[0].parent / "Images.xcassets" / "AppIcon.appiconset"
    contents = json.loads((icons / "Contents.json").read_text())
    names = {image["filename"] for image in contents.get("images", []) if image.get("filename")}
    if not names:
        raise ValueError("Missing app icon")
    for name in names:
        if Path(name).name != name:
            raise ValueError("Invalid icon path")
        data = (icons / name).read_bytes()
        if data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR" or len(data) < 24:
            raise ValueError("Invalid PNG icon")
        if struct.unpack(">II", data[16:24]) != (1024, 1024):
            raise ValueError("Expected a 1024px native icon")
    return True


if __name__ == "__main__":
    args = sys.argv[1:]
    production = "--production" in args
    verify(args[0] if args else "ios", "--phone-auth" in args, production=production)
    target = "offline production (provisional declarations)" if production else "Banana-Test"
    print(f"Unsigned {target} iOS identity, permissions, transport, privacy manifest and icon verified.")
