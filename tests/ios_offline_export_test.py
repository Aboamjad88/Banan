import importlib.util
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'release' / 'check_ios_offline_export.py'
SPEC = importlib.util.spec_from_file_location('ios_offline_export', SCRIPT)
CHECK = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CHECK)


class OfflineExportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.folder = self.root / '_expo/static/js/ios'
        self.folder.mkdir(parents=True)

    def test_marker_and_no_project_host(self):
        for encoding in ('ascii', 'utf-16-le', 'utf-16-be'):
            with self.subTest(encoding=encoding):
                (self.folder / 'entry.hbc').write_bytes(CHECK.MARKER.encode(encoding))
                CHECK.verify_export(self.root)

    def test_rejects_embedded_project_in_each_encoding(self):
        for encoding in ('ascii', 'utf-16-le', 'utf-16-be'):
            with self.subTest(encoding=encoding):
                data = CHECK.MARKER.encode() + ('a' * 20 + '.supabase.co').encode(encoding)
                (self.folder / 'entry.hbc').write_bytes(data)
                with self.assertRaisesRegex(ValueError, 'Supabase'):
                    CHECK.verify_export(self.root)

    def test_missing_marker_or_ambiguous_bundle(self):
        with self.assertRaisesRegex(ValueError, 'exactly one'):
            CHECK.verify_export(self.root)
        (self.folder / 'entry.hbc').write_bytes(b'no marker')
        with self.assertRaisesRegex(ValueError, 'marker'):
            CHECK.verify_export(self.root)
        (self.folder / 'other.hbc').write_bytes(CHECK.MARKER.encode())
        with self.assertRaisesRegex(ValueError, 'exactly one'):
            CHECK.verify_export(self.root)


if __name__ == '__main__':
    unittest.main()
