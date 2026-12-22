"""Check known Supabase origins in an embedded iOS bundle without networking."""

import argparse
import hmac
import re
import zipfile
from pathlib import Path
from xml.parsers.expat import ExpatError

from validate_ios_ipa_metadata import digest, require, verify


ORIGIN = re.compile(r"https://([a-z0-9]{20}\.supabase\.co)/?\Z")
PROJECT_URL = re.compile(rb"https://([a-z0-9]{20}\.supabase\.co)(?![a-zA-Z0-9.-])")
MAX_BUNDLE = 128 * 1024 * 1024


def host(origin):
    match = ORIGIN.fullmatch(origin) if isinstance(origin, str) else None
    require(match is not None, "Expected a canonical HTTPS Supabase project origin")
    return match.group(1)


def verify_bundle(bundle, expected_origin, forbidden_origins):
    expected = host(expected_origin)
    forbidden = {host(origin) for origin in forbidden_origins}
    require(forbidden and expected not in forbidden, "Provide distinct forbidden project origins")
    require(0 < len(bundle) <= MAX_BUNDLE, "Invalid embedded bundle size")
    # Hermes normally stores ASCII strings. Also check UTF-16 string tables.
    def encoded_host_present(value):
        return any(value.encode(encoding) in bundle for encoding in ("ascii", "utf-16-le", "utf-16-be"))

    def encoded_origin_present(value):
        origin = "https://" + value
        for encoding in ("ascii", "utf-16-le", "utf-16-be"):
            marker = origin.encode(encoding)
            offset = 0
            while (position := bundle.find(marker, offset)) >= 0:
                tail = position + len(marker)
                # A longer hostname must never count as the expected origin.
                if not any(bundle.startswith(char.encode(encoding), tail)
                           for char in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-"):
                    return True
                offset = tail
        return False

    require(encoded_origin_present(expected), "Expected project origin not found in embedded bundle")
    require(not any(encoded_host_present(value) for value in forbidden),
            "Forbidden project host found in embedded bundle")
    observed = {match.group(1).decode("ascii") for match in PROJECT_URL.finditer(bundle)}
    require(not (observed - {expected}), "Another Supabase project URL requires review")


def verify_ipa(path, sha256, version, build, expected_origin, forbidden_origins):
    # Reuse the archive and metadata checks, then pin the file again while reading.
    verify(path, sha256, version, build)
    with Path(path).open("rb") as stream:
        require(hmac.compare_digest(digest(stream), sha256.lower()), "IPA SHA-256 mismatch")
        stream.seek(0)
        with zipfile.ZipFile(stream) as archive:
            bundles = [entry for entry in archive.infolist() if
                       re.fullmatch(r"Payload/[^/]+\.app/main\.jsbundle", entry.filename)]
            require(len(bundles) == 1, "Expected one embedded main.jsbundle")
            require(0 < bundles[0].file_size <= MAX_BUNDLE, "Invalid embedded bundle size")
            verify_bundle(archive.read(bundles[0]), expected_origin, forbidden_origins)
        stream.seek(0)
        require(hmac.compare_digest(digest(stream), sha256.lower()), "IPA changed during check")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ipa", type=Path)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--version", required=True)
    parser.add_argument("--build", required=True)
    parser.add_argument("--expected-origin", required=True)
    parser.add_argument("--forbidden-origin", action="append", required=True)
    args = parser.parse_args()
    try:
        verify_ipa(args.ipa, args.sha256, args.version, args.build,
                   args.expected_origin, args.forbidden_origin)
    except (ValueError, TypeError, OSError, zipfile.BadZipFile, ExpatError) as error:
        parser.exit(1, "Embedded backend check failed: " + str(error) + "\n")
    print("PASS: expected host present and forbidden hosts absent in the embedded bundle.")
    print("Verify runtime configuration, updates and network behavior separately.")


if __name__ == "__main__":
    main()
