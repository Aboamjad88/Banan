"""Read-only audit evidence from the actual unsigned, dummy-backend device app.

No credentials, private build artifacts, or customer data are exported.
A successful audit captures inventory, NOT final privacy/licensing clearance.
"""
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import sys
import base64

def sha256(data):
    return hashlib.sha256(data).hexdigest()

def emit(kind, **fields):
    print(kind + " " + json.dumps(fields, ensure_ascii=True, sort_keys=True), flush=True)

def inspect_bundle(app, draft):
    assert app.is_dir() and app.suffix == ".app"
    info = plistlib.loads((app / "Info.plist").read_bytes())
    assert info["CFBundleIdentifier"] == "com.bananamarketplace.app"
    assert not (app / "embedded.mobileprovision").exists()
    assert not (app / "_CodeSignature").exists()
    assert (app / info["CFBundleExecutable"]).is_file()
    # These values originate in static plist files only; no app/customer data.
    paths = sorted(app.rglob("PrivacyInfo.xcprivacy"))
    assert paths and app / "PrivacyInfo.xcprivacy" in paths
    expected = {x["NSPrivacyCollectedDataType"]: x for x in draft["NSPrivacyCollectedDataTypes"]}
    root = plistlib.loads((app / "PrivacyInfo.xcprivacy").read_bytes())
    actual = {x["NSPrivacyCollectedDataType"]: x for x in root.get("NSPrivacyCollectedDataTypes", [])}
    assert all(actual.get(k) == v for k, v in expected.items()), "Root privacy declarations changed"
    for file in paths:
        raw = file.read_bytes()
        manifest = plistlib.loads(raw)
        emit("PRIVACY_MANIFEST", path=file.relative_to(app).as_posix(), sha256=sha256(raw), data=manifest)
    for path in sorted(app.rglob("*")):
        if path.is_dir() and path.suffix in {".framework", ".bundle"}:
            emit("NATIVE_CONTAINER", path=path.relative_to(app).as_posix())
        if not path.is_file() or path.is_symlink():
            continue
        suffix = path.suffix.lower()
        if suffix in {".ttf", ".otf", ".ttc", ".woff", ".woff2", ".png", ".jpg", ".jpeg", ".webp", ".car", ".pdf"} or re.match(r"(?i)^(license|licence|notice|copying|copyright|acknowledg)", path.name):
            emit("BUNDLE_ASSET", path=path.relative_to(app).as_posix(), size=path.stat().st_size, sha256=sha256(path.read_bytes()))
    emit("BUNDLE_SUMMARY", manifest_count=len(paths), root_expected_categories=len(expected), bundle_identifier=info["CFBundleIdentifier"])

def inspect_pod_notices(mobile):
    pods = mobile / "ios" / "Pods"
    assert pods.is_dir()
    known = json.loads((mobile / "config" / "notices" / "ios-third-party-notices-distribution.json").read_text())["text"].encode("utf-8")
    idx = json.loads((mobile / "config" / "notices" / "ios-third-party-notices-distribution-index.json").read_text())
    assert sha256(known) == idx["distribution_sha256"]
    seen = {}
    composite = {"ReactNativeDependencies", "React-Core-prebuilt", "hermes-engine", "RCT-Folly"}
    roots = sorted(p.name for p in pods.iterdir() if p.is_dir())
    for root in roots:
        if root in {"Headers", "Target Support Files", "Local Podspecs"}:
            continue
        dirpath = pods / root
        n = 0
        for folder, dirs, files in os.walk(dirpath, followlinks=False):
            dirs[:] = sorted(d for d in dirs if d not in {".git", "Headers", "PrivateHeaders"})
            for name in sorted(files):
                if not re.match(r"(?i)^(license|licence|notice|copying|copyright|acknowledg)(?:[._ -]|$)", name):
                    continue
                file = Path(folder) / name
                if file.is_symlink() or not file.is_file():
                    continue
                n += 1
                size = file.stat().st_size
                if size > 1024 * 1024:
                    emit("POD_NOTICE_OVERSIZE", path=file.relative_to(pods).as_posix(), size=size)
                    continue
                data = file.read_bytes()
                digest = sha256(data)
                covered = bool(data and data in known)
                emit("POD_NOTICE", path=file.relative_to(pods).as_posix(), size=size, sha256=digest, exact_text_in_candidate=covered)
                if not covered and size and root in composite:
                    seen.setdefault(digest, (file.relative_to(pods).as_posix(), data))
        if root in composite:
            emit("COMPOSITE_ROOT", pod=root, notice_files=n)
    # Capture unresolved open-source notice texts only, with a bounded log size.
    # Never dump arbitrary source files, configuration, or environment variables.
    budget = 240 * 1024
    for digest, (relative, data) in sorted(seen.items()):
        try:
            data.decode("utf-8")
        except UnicodeDecodeError:
            emit("COMPOSITE_NOTICE_UNCAPTURED", path=relative, sha256=digest, reason="not UTF-8")
            continue
        if len(data) > min(budget, 64 * 1024):
            emit("COMPOSITE_NOTICE_UNCAPTURED", path=relative, sha256=digest, reason="size bound")
            continue
        budget -= len(data)
        emit("COMPOSITE_NOTICE_TEXT", path=relative, sha256=digest, utf8_base64=base64.b64encode(data).decode("ascii"))
    for root in sorted(composite - set(roots)):
        emit("COMPOSITE_ROOT_ABSENT", pod=root)

def main():
    app = Path(sys.argv[1]).resolve()
    mobile = Path(sys.argv[2]).resolve()
    draft = json.loads((mobile / "config" / "ios-privacy-manifest-production-candidate.json").read_text())
    inspect_bundle(app, draft)
    inspect_pod_notices(mobile)
    print("Unsigned inventory captured; review remains required for final distribution.")
if __name__ == "__main__":
    main()
