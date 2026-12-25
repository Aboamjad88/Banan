"""Offline final iPhone IPA data/identity check against an independently reviewed inventory.

No signing, upload, network, or attestation of legal approval. The inventory must
come from the separately reviewed final native/SDK manifest audit, not the IPA
being checked. The caller supplies its trusted SHA-256 and the exact IPA digest.

Review JSON schema 1: {"schema": 1, "manifests": {"PrivacyInfo.xcprivacy":
{...reviewed root plist fields...}, "Frameworks/SDK.framework/PrivacyInfo.xcprivacy":
{...reviewed SDK plist fields...}}}. Paths are relative to the application
folder. Include every independently reviewed nested manifest, all declared data
types, purposes, tracking flags and required API reasons. The root must include
the actual reviewed data and API declarations, not the unsigned draft alone.
Pass the confirmed production and forbidden staging origins as tool arguments.
No inventory may be generated from the signed IPA and treated as prior approval.
"""
import argparse
import hashlib
import hmac
import json
import re
import zipfile
from pathlib import Path

from check_ios_embedded_backend import verify_ipa
from validate_ios_ipa_metadata import digest, read_plist, require

MAX_REVIEW = 4 * 1024 * 1024
ROOT_MANIFEST = "PrivacyInfo.xcprivacy"
EXACT_KEYS = {
    "NSPrivacyTracking", "NSPrivacyTrackingDomains",
    "NSPrivacyCollectedDataTypes", "NSPrivacyAccessedAPITypes",
}
DATA_KEYS = {
    "NSPrivacyCollectedDataType", "NSPrivacyCollectedDataTypeLinked",
    "NSPrivacyCollectedDataTypeTracking", "NSPrivacyCollectedDataTypePurposes",
}
API_KEYS = {"NSPrivacyAccessedAPIType", "NSPrivacyAccessedAPITypeReasons"}


def unique_object(pairs):
    obj = {}
    for name, value in pairs:
        require(name not in obj, "Duplicate JSON key in reviewed inventory")
        obj[name] = value
    return obj


def strings(value, label, nonempty=False):
    require(isinstance(value, list) and (not nonempty or bool(value)) and
            all(isinstance(v, str) and bool(v.strip()) for v in value) and
            len(set(value)) == len(value), "Invalid " + label)
    return sorted(value)


def normalized(manifest):
    """Compare plist/JSON dictionaries semantically, independent of array order."""
    require(isinstance(manifest, dict) and set(manifest) <= EXACT_KEYS,
            "Unreviewed privacy manifest field")
    out = {}
    if "NSPrivacyTracking" in manifest:
        require(manifest["NSPrivacyTracking"] is False, "Unexpected tracking")
        out["NSPrivacyTracking"] = False
    if "NSPrivacyTrackingDomains" in manifest:
        require(manifest["NSPrivacyTrackingDomains"] == [], "Unexpected tracking domains")
        out["NSPrivacyTrackingDomains"] = []
    if "NSPrivacyCollectedDataTypes" in manifest:
        data = manifest["NSPrivacyCollectedDataTypes"]
        require(isinstance(data, list), "Invalid data declarations")
        rows = {}
        for entry in data:
            require(isinstance(entry, dict) and set(entry) == DATA_KEYS, "Invalid data declaration")
            name = entry["NSPrivacyCollectedDataType"]
            linked = entry["NSPrivacyCollectedDataTypeLinked"]
            require(isinstance(name, str) and name.startswith("NSPrivacyCollectedDataType") and
                    name not in rows and type(linked) is bool and
                    entry["NSPrivacyCollectedDataTypeTracking"] is False,
                    "Unexpected or duplicate collected data")
            purposes = strings(entry["NSPrivacyCollectedDataTypePurposes"], "purposes", True)
            rows[name] = [linked, purposes]
        out["NSPrivacyCollectedDataTypes"] = rows
    if "NSPrivacyAccessedAPITypes" in manifest:
        api = manifest["NSPrivacyAccessedAPITypes"]
        require(isinstance(api, list), "Invalid required API declarations")
        rows = {}
        for entry in api:
            require(isinstance(entry, dict) and set(entry) == API_KEYS, "Invalid required API declaration")
            name = entry["NSPrivacyAccessedAPIType"]
            require(isinstance(name, str) and name.startswith("NSPrivacyAccessedAPICategory") and
                    name not in rows, "Invalid or duplicate required API category")
            rows[name] = strings(entry["NSPrivacyAccessedAPITypeReasons"], "API reasons", True)
        out["NSPrivacyAccessedAPITypes"] = rows
    return out


def read_review(path, sha256):
    require(isinstance(sha256, str) and re.fullmatch(r"[0-9a-fA-F]{64}", sha256),
            "Missing trusted reviewed inventory SHA-256")
    with Path(path).open("rb") as stream:
        raw = stream.read(MAX_REVIEW + 1)
    require(0 < len(raw) <= MAX_REVIEW and
            hmac.compare_digest(hashlib.sha256(raw).hexdigest(), sha256.lower()),
            "Reviewed inventory SHA-256 mismatch or size invalid")
    obj = json.loads(raw, object_pairs_hook=unique_object)
    require(isinstance(obj, dict) and set(obj) == {"schema", "manifests"} and
            type(obj["schema"]) is int and obj["schema"] == 1 and
            isinstance(obj["manifests"], dict), "Invalid review inventory")
    expected = obj["manifests"]
    require(ROOT_MANIFEST in expected, "Reviewed root manifest missing")
    result = {}
    for name, value in expected.items():
        require(name.split("/")[-1] == ROOT_MANIFEST and "\\" not in name and
                all(part not in ("", ".", "..") for part in name.split("/")),
                "Invalid reviewed manifest path")
        result[name] = normalized(value)
    root = result[ROOT_MANIFEST]
    require(root.get("NSPrivacyTracking") is False and root.get("NSPrivacyCollectedDataTypes") and
            root.get("NSPrivacyAccessedAPITypes"), "Root review must include data and required API reasons")
    return result


def verify_production_artifact(ipa, ipa_sha256, version, build, expected_origin,
                               forbidden_origin, review, review_sha256):
    expected = read_review(review, review_sha256)
    verify_ipa(ipa, ipa_sha256, version, build, expected_origin, [forbidden_origin])
    with Path(ipa).open("rb") as stream:
        require(hmac.compare_digest(digest(stream), ipa_sha256.lower()), "IPA SHA-256 mismatch")
        stream.seek(0)
        with zipfile.ZipFile(stream) as archive:
            names = {entry.filename: entry for entry in archive.infolist()}
            roots = [name for name in names if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", name)]
            require(len(roots) == 1, "Expected one application root")
            prefix = roots[0][:-len("Info.plist")]
            observed = {name[len(prefix):] for name in names if name.startswith(prefix) and
                        name.split("/")[-1] == ROOT_MANIFEST}
            require(observed == set(expected), "Privacy manifest inventory differs from review")
            # Also refuse manifests elsewhere in the IPA which were not reviewed.
            require(not any(name.split("/")[-1] == ROOT_MANIFEST and not name.startswith(prefix)
                            for name in names), "Privacy manifest outside the reviewed application")
            for name in sorted(observed):
                actual = normalized(read_plist(archive, names, prefix + name))
                require(actual == expected[name], "Privacy declaration differs from review: " + name)
        stream.seek(0)
        require(hmac.compare_digest(digest(stream), ipa_sha256.lower()), "IPA changed during check")
    return len(expected)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ipa", type=Path)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--version", required=True)
    parser.add_argument("--build", required=True)
    parser.add_argument("--expected-origin", required=True)
    parser.add_argument("--forbidden-origin", required=True)
    parser.add_argument("--review", type=Path, required=True)
    parser.add_argument("--review-sha256", required=True)
    args = parser.parse_args()
    try:
        count = verify_production_artifact(
            args.ipa, args.sha256, args.version, args.build, args.expected_origin,
            args.forbidden_origin, args.review, args.review_sha256)
    except Exception as error:
        # Do not emit archive data, credentials or file contents. Fail closed.
        parser.exit(1, "Production artifact check failed (" + type(error).__name__ + ")\n")
    print(f"PASS: IPA metadata, backend marker and {count} exact reviewed privacy manifests.")
    print("Not proof of code signature, legal approval, or live app behavior; verify separately.")


if __name__ == "__main__":
    main()
