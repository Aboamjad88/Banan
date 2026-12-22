"""Inspect a local pre-upload iOS IPA. Does not authenticate its signature."""

import argparse
import hashlib
import hmac
import plistlib
import re
import stat
import zipfile
from pathlib import Path
from xml.parsers.expat import ExpatError


BUNDLE_ID = "com.bananamarketplace.app"
MAX_ENTRIES = 20000
MAX_TOTAL = 1024 * 1024 * 1024
MAX_PLIST = 4 * 1024 * 1024
REQUIRED_DATA = {
    "NSPrivacyCollectedDataType" + name for name in (
        "Name", "EmailAddress", "UserID", "PhotosorVideos",
        "EmailsOrTextMessages", "OtherUserContent", "CustomerSupport", "OtherDataTypes")
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(stream):
    result = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b""):
        result.update(chunk)
    return result.hexdigest()


def read_plist(archive, names, path):
    require(path in names, "Required plist is missing")
    entry = names[path]
    require(0 < entry.file_size <= MAX_PLIST, "Invalid plist size")
    result = plistlib.loads(archive.read(entry))
    require(isinstance(result, dict), "Invalid plist dictionary")
    return result


def verify_info(info, version, build):
    require(info.get("CFBundleIdentifier") == BUNDLE_ID, "Wrong bundle identifier")
    require(info.get("CFBundlePackageType") == "APPL", "Wrong package type")
    require(info.get("CFBundleShortVersionString") == version, "Version mismatch")
    require(info.get("CFBundleVersion") == build, "Build mismatch")
    require(info.get("CFBundleSupportedPlatforms") == ["iPhoneOS"], "Expected iPhoneOS")
    families = info.get("UIDeviceFamily")
    require(isinstance(families, list) and all(type(x) is int for x in families)
            and 1 in families and set(families) <= {1, 2}, "Unexpected device family")
    url_types = info.get("CFBundleURLTypes")
    require(isinstance(url_types, list) and all(isinstance(item, dict) and
            isinstance(item.get("CFBundleURLSchemes"), list) for item in url_types),
            "Invalid URL scheme declarations")
    schemes = [scheme for item in url_types for scheme in item["CFBundleURLSchemes"]]
    require("bananamarket" in schemes and "bananamarket-test" not in schemes,
            "Unexpected URL scheme")
    require(info.get("ITSAppUsesNonExemptEncryption") is False, "Review encryption declaration")
    ats = info.get("NSAppTransportSecurity", {})
    require(isinstance(ats, dict) and not ats.get("NSExceptionDomains") and
            not any(ats.get(key, False) for key in (
                "NSAllowsArbitraryLoads", "NSAllowsArbitraryLoadsInWebContent",
                "NSAllowsArbitraryLoadsForMedia", "NSAllowsLocalNetworking")), "Review transport exceptions")
    photo = info.get("NSPhotoLibraryUsageDescription")
    require(isinstance(photo, str) and bool(photo.strip()), "Missing photo explanation")
    unexpected = {"NSCameraUsageDescription", "NSMicrophoneUsageDescription",
                  "NSUserTrackingUsageDescription"}
    require(not any(key in unexpected or
                    (key.startswith("NSLocation") and key.endswith("UsageDescription"))
                    for key in info), "Unexpected permission explanation")
    executable = info.get("CFBundleExecutable")
    require(isinstance(executable, str) and executable not in ("", ".", "..") and
            "/" not in executable and "\\" not in executable, "Invalid executable name")
    return executable, 2 in families


def verify_privacy(privacy):
    require(privacy.get("NSPrivacyTracking") is False and
            not privacy.get("NSPrivacyTrackingDomains"), "Review tracking declaration")
    entries = privacy.get("NSPrivacyCollectedDataTypes")
    require(isinstance(entries, list) and all(isinstance(e, dict) for e in entries),
            "Invalid collected-data declarations")
    types = [e.get("NSPrivacyCollectedDataType") for e in entries]
    require(all(isinstance(t, str) for t in types) and len(set(types)) == len(types)
            and REQUIRED_DATA <= set(types), "Missing or duplicate collected-data types")
    require(all(e.get("NSPrivacyCollectedDataTypeTracking") is False and
                isinstance(e.get("NSPrivacyCollectedDataTypePurposes"), list) and
                all(isinstance(p, str) for p in e["NSPrivacyCollectedDataTypePurposes"])
                for e in entries),
            "Review collected-data tracking")
    require(all(e.get("NSPrivacyCollectedDataTypeLinked") is True and
                "NSPrivacyCollectedDataTypePurposeAppFunctionality" in
                (e.get("NSPrivacyCollectedDataTypePurposes") or [])
                for e in entries if e["NSPrivacyCollectedDataType"] in REQUIRED_DATA),
            "Review marketplace data purposes")


def verify(path, expected_sha256, version, build):
    require(isinstance(expected_sha256, str) and
            re.fullmatch(r"[0-9a-fA-F]{64}", expected_sha256), "Invalid expected SHA-256")
    require(isinstance(version, str) and re.fullmatch(r"\d+\.\d+(?:\.\d+)?", version),
            "Invalid expected version")
    require(isinstance(build, str) and re.fullmatch(r"\d+(?:\.\d+){0,2}", build),
            "Invalid expected build")
    with Path(path).open("rb") as stream:
        stream.seek(0, 2)
        require(0 < stream.tell() <= MAX_TOTAL, "IPA exceeds local size limit")
        stream.seek(0)
        require(hmac.compare_digest(digest(stream), expected_sha256.lower()), "IPA SHA-256 mismatch")
        stream.seek(0)
        with zipfile.ZipFile(stream) as archive:
            entries = archive.infolist()
            require(0 < len(entries) <= MAX_ENTRIES, "Invalid ZIP entry count")
            require(sum(e.file_size for e in entries) <= MAX_TOTAL, "IPA exceeds local size limit")
            names = {}
            apps = set()
            for entry in entries:
                name = entry.filename
                parts = name.rstrip("/").split("/")
                require(name and "\\" not in name and not name.startswith("/") and
                        all(p not in ("", ".", "..") for p in parts) and
                        entry.orig_filename == name and name not in names, "Unsafe ZIP path")
                require(not (entry.flag_bits & 1) and not stat.S_ISLNK(entry.external_attr >> 16)
                        and entry.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED),
                        "Unsupported ZIP entry")
                names[name] = entry
                if len(parts) >= 2 and parts[0] == "Payload" and parts[1].endswith(".app"):
                    apps.add(parts[1])
            require(len(apps) == 1, "Expected one top-level app")
            root = "Payload/" + next(iter(apps)) + "/"
            info = read_plist(archive, names, root + "Info.plist")
            executable, supports_ipad = verify_info(info, version, build)
            for required in (executable, "_CodeSignature/CodeResources", "embedded.mobileprovision"):
                require(root + required in names and names[root + required].file_size > 0,
                        "Missing executable or pre-upload signing material")
            verify_privacy(read_plist(archive, names, root + "PrivacyInfo.xcprivacy"))
            # Reading every member to EOF checks ZIP CRCs without extracting files.
            for entry in entries:
                with archive.open(entry) as member:
                    for _ in iter(lambda: member.read(1024 * 1024), b""):
                        pass
        stream.seek(0)
        require(hmac.compare_digest(digest(stream), expected_sha256.lower()), "IPA changed during check")
    return {"supports_ipad": supports_ipad}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ipa", type=Path)
    parser.add_argument("--sha256", required=True, help="Expected SHA-256 from a trusted release record")
    parser.add_argument("--version", required=True)
    parser.add_argument("--build", required=True)
    args = parser.parse_args()
    try:
        result = verify(args.ipa, args.sha256, args.version, args.build)
    except (ValueError, TypeError, OSError, zipfile.BadZipFile, plistlib.InvalidFileException, ExpatError) as error:
        parser.exit(1, "IPA metadata check failed: " + str(error) + "\n")
    print("PASS: IPA metadata and ZIP integrity. iPad support:", result["supports_ipad"])
    print("Verify the actual code signature, provisioning profile and backend separately.")


if __name__ == "__main__":
    main()
