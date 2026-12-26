#!/usr/bin/env python3
"""Fail-closed pre-signing verification of the resolved iOS WebP source pods.

Run after a clean, unsigned CocoaPods install on the reviewed release source.
This does not certify the final linked binary or permit signing by itself.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path

PINS = {"SDWebImage": "5.21.6", "SDWebImageWebPCoder": "0.15.0", "libwebp": "1.6.0"}
SOURCE_POD = "ExpoImageManipulator"
SOURCE_POD_VERSION = "58.0.16"
SOURCE_PACKAGE = "expo-image-manipulator"
# Exact public upstream v1.6.0 Git blobs, not a version string alone.
UPSTREAM_BLOBS = {
    "src/dec/vp8i_dec.h": "6d4c092bcc5378997698150edec3e6b959adc8bb",
    "src/utils/huffman_utils.c": "b3f93a0f057303664e910a3a6b5e3257c8ad7d1d",
    "src/dec/vp8l_dec.c": "cf8cd82ccb94029c439f4c1a90df68b391038e2e",
}
OLD_BUNDLES = tuple(name + ".xcframework" for name in (SOURCE_POD, "SDWebImage", "SDWebImageWebPCoder"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def git_blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()


def installed_pod_versions(lock):
    """Read only the top-level installed PODS entries, not dependency constraints."""
    entries = lock.splitlines()
    start = entries.index("PODS:")
    versions = {}
    for line in entries[start + 1:]:
        if line and not line[0].isspace():
            break
        match = re.fullmatch(r"  - ([\w.+/-]+) \(([^)]+)\):?", line)
        if match:
            family = match.group(1).split("/")[0]
            versions.setdefault(family, set()).add(match.group(2))
    return versions


def verify(mobile, expected_blobs=UPSTREAM_BLOBS):
    mobile = Path(mobile)
    ios = mobile / "ios"
    pods = ios / "Pods"
    package = json.loads((mobile / "package.json").read_text())
    build_from_source = package.get("expo", {}).get("autolinking", {}).get("ios", {}).get("buildFromSource", [])
    require(SOURCE_PACKAGE in build_from_source, "Missing Expo ImageManipulator source-build override")
    podfile = (ios / "Podfile").read_text()
    for name, version in PINS.items():
        declaration = f"pod '{name}', '= {version}'"
        require(len(re.findall(rf"^\s*{re.escape(declaration)}\s*$", podfile, re.M)) == 1,
                f"Generated Podfile must pin {name} exactly to {version}")
    lock = (ios / "Podfile.lock").read_bytes()
    require((pods / "Manifest.lock").read_bytes() == lock, "CocoaPods installed sandbox lock differs")
    lock_text = lock.decode("utf-8")
    versions = installed_pod_versions(lock_text)
    dependency_lines = lock_text.split("DEPENDENCIES:\n", 1)[1].splitlines()
    direct = set()
    for line in dependency_lines:
        if line and not line[0].isspace():
            break
        direct.add(line.strip())
    for name, version in PINS.items():
        require(f"- {name} (= {version})" in direct,
                f"Podfile.lock missing direct exact requirement for {name}")
    for name, version in {**PINS, SOURCE_POD: SOURCE_POD_VERSION}.items():
        require(versions.get(name) == {version}, f"Unexpected or missing installed version for {name}: {versions.get(name)}")
    spec = json.loads((pods / "Local Podspecs" / (SOURCE_POD + ".podspec.json")).read_text())
    require(spec.get("name") == SOURCE_POD and spec.get("version") == SOURCE_POD_VERSION,
            "ImageManipulator local podspec identity mismatch")
    require(spec.get("source_files"), "ImageManipulator source files missing from installed podspec")
    require(not spec.get("vendored_frameworks"), "ImageManipulator still uses vendored frameworks")
    project = (pods / "Pods.xcodeproj" / "project.pbxproj").read_text()
    require(not any(name in project for name in OLD_BUNDLES),
            "Old precompiled image XCFramework remains referenced in Pods project")
    for relative, sha in expected_blobs.items():
        source = (pods / "libwebp" / relative).read_bytes()
        require(git_blob(source) == sha, f"libwebp installed source does not match pinned upstream blob: {relative}")
    return {"resolved_versions": dict(PINS), "image_manipulator": SOURCE_POD_VERSION,
            "source_blobs_verified": sorted(expected_blobs)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mobile", type=Path, help="Project mobile directory after unsigned pod install")
    args = parser.parse_args()
    try:
        result = verify(args.mobile)
    except (OSError, ValueError, TypeError, KeyError) as exc:
        parser.exit(1, f"FAIL: {exc}\n")
    print("PASS: exact image pod resolution and source-build configuration verified (not signed artifact verification)")
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
