import tempfile
import unittest
from pathlib import Path

from scripts.validate_application_template import validate_template


class ApplicationTemplateTests(unittest.TestCase):
    def test_accepts_complete_editorial_template(self):
        root = Path(__file__).resolve().parents[2]
        self.assertEqual(validate_template(root), [])

    def test_reports_missing_required_sections(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "docs").mkdir()
            (root / "docs/application-editorial-template.md").write_text(
                "# Incomplete\n", encoding="utf-8"
            )
            errors = validate_template(root)
        self.assertTrue(any("Compatibilidad y requisitos" in error for error in errors))
        self.assertTrue(any("enlaces externos" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
