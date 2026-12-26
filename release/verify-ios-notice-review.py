"""Verify exact distribution-form notices and generated iOS resource membership.
Review only: does not certify distribution rights, signed archive, or privacy.
Usage: python release/verify-ios-notice-review.py [unsigned-app-bundle]
"""
import hashlib
import json
from pathlib import Path
import plistlib
import re
import sys

root = Path(__file__).resolve().parents[1]
mobile = root / "mobile"
notices = mobile / "config" / "notices"
source = json.loads((notices / "ios-third-party-notices-distribution.json").read_text())["text"].encode("utf-8")
index = json.loads((notices / "ios-third-party-notices-distribution-index.json").read_text())
assert index["signed_archive_verified"] is False
assert hashlib.sha256(source).hexdigest() == index["distribution_sha256"] == "a0c7f0ed78a8e890cc73d41303c3cbf5efe13fe87a8d22f2297518efa8aa633d"
spans = index["source_notice_byte_spans"]
assert len(spans) == index["notice_blocks"] == 47
last = 0
for n, span in enumerate(spans, 1):
    a, z = span["start_byte"], span["end_byte_exclusive"]
    assert span["number"] == n and last <= a < z <= len(source)
    data = source[a:z]
    if span["source_hash_type"] == "sha256":
        digest = hashlib.sha256(data).hexdigest()
    elif span["source_hash_type"] == "git_blob_sha1":
        digest = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
    else:
        raise ValueError("Unknown notice hash method")
    assert digest == span["source_hash"], n
    last = z
print("47/47 exact source notice byte spans verified")

name = "ThirdPartyNotices.txt"
if len(sys.argv) == 2:
    bundle = Path(sys.argv[1])
    assert bundle.is_dir() and bundle.suffix == ".app"
    assert (bundle / name).read_bytes() == source
    assert not (bundle / "ThirdPartyNotices-REVIEW-ONLY.txt").exists()
    print("Unsigned app bundle resource bytes verified; not final distribution clearance")
elif len(sys.argv) == 1:
    ios = mobile / "ios"
    (project,) = ios.glob("*.xcodeproj/project.pbxproj")
    contents = project.read_text()
    (resource,) = ios.glob("*/" + name)
    assert resource.read_bytes() == source
    assert "ThirdPartyNotices-REVIEW-ONLY.txt" not in contents
    assert len(re.findall(r"/\* ThirdPartyNotices\.txt in Resources \*/ = \{isa = PBXBuildFile;", contents)) == 1
    assert len(re.findall(r"/\* ThirdPartyNotices\.txt \*/ = \{isa = PBXFileReference;", contents)) == 1
    phase, = re.findall(r"/\* Begin PBXResourcesBuildPhase section \*/(.*?)/\* End PBXResourcesBuildPhase section \*/", contents, re.S)
    assert phase.count("/* ThirdPartyNotices.txt in Resources */") == 1
    manifest = plistlib.loads((resource.parent / "PrivacyInfo.xcprivacy").read_bytes())
    draft = json.loads((mobile / "config" / "ios-privacy-manifest-production-candidate.json").read_text())
    # Expo normalizes an absent required-reason list to an empty list.
    draft.setdefault("NSPrivacyAccessedAPITypes", [])
    assert manifest == draft
    print("Generated app resource and production-candidate privacy manifest exact; resource linked once")
else:
    raise SystemExit("Expected zero arguments or one unsigned .app path")
