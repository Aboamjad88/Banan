"""Check an Expo iOS export made with the offline production preflight settings."""

import argparse
import re
from pathlib import Path

MARKER = 'https://banana-offline-production.invalid'
MAX_BUNDLE = 128 * 1024 * 1024
PROJECT_HOSTS = (
    re.compile(rb'[a-z0-9]{20}\.supabase\.co'),
    re.compile(rb'(?:[a-z0-9]\x00){20}' + re.escape('.supabase.co'.encode('utf-16-le'))),
    re.compile(rb'(?:\x00[a-z0-9]){20}' + re.escape('.supabase.co'.encode('utf-16-be'))),
)


def verify_export(root):
    bundles = list(Path(root).glob('_expo/static/js/ios/*.hbc'))
    if len(bundles) != 1:
        raise ValueError('Expected exactly one iOS Hermes bundle')
    bundle = bundles[0]
    if not 0 < bundle.stat().st_size <= MAX_BUNDLE:
        raise ValueError('Invalid iOS bundle size')
    data = bundle.read_bytes()
    if not any(MARKER.encode(enc) in data for enc in ('ascii', 'utf-16-le', 'utf-16-be')):
        raise ValueError('Offline production marker missing')
    if any(pattern.search(data) for pattern in PROJECT_HOSTS):
        raise ValueError('A Supabase project host is embedded in the offline export')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('export_directory', type=Path)
    args = parser.parse_args()
    try:
        verify_export(args.export_directory)
    except (OSError, ValueError) as error:
        parser.exit(1, f'iOS offline export check failed: {error}\n')
    print('iOS offline export marker verified; no standard Supabase project hosts found.')


if __name__ == '__main__':
    main()
