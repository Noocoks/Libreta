import tempfile
import unittest
from pathlib import Path

from scripts.validate_readme_metrics import validate


class ReadmeMetricsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "res/json").mkdir(parents=True)
        (self.root / "res/json/application-audit.json").write_text(
            '{"applications": [{"id": "alpha"}, {"id": "beta"}]}', encoding="utf-8"
        )
        (self.root / "res/json/glossary.json").write_text(
            '{"concepts": [{"id": "api"}, {"id": "kernel", "path": "subpags/diccionario/kernel/index.html"}]}',
            encoding="utf-8"
        )
        self.readme = self.root / "README.md"
        self.readme.write_text(
            '<img src="https://img.shields.io/badge/APPLICATIONS-2-0D1117?style=flat-square" alt="2 aplicaciones"/>\n'
            '**2 aplicaciones · 1 categoría · 0 candidatas registradas**\n'
            '| **Diccionario** | 2 conceptos técnicos registrados; 1 cuentan con artículos desarrollados y fuentes técnicas. |',
            encoding="utf-8"
        )

    def tearDown(self):
        self.temp.cleanup()

    def test_accepts_metrics_matching_source_data(self):
        self.assertEqual(validate(self.root), [])

    def test_rejects_stale_application_and_glossary_counts(self):
        self.readme.write_text(
            self.readme.read_text(encoding="utf-8")
            .replace("APPLICATIONS-2-", "APPLICATIONS-3-")
            .replace('alt="2 aplicaciones"', 'alt="3 aplicaciones"')
            .replace("**2 aplicaciones ·", "**3 aplicaciones ·")
            .replace("2 conceptos técnicos", "3 conceptos técnicos")
            .replace("; 1 cuentan con artículos", "; 2 cuentan con artículos"),
            encoding="utf-8"
        )
        errors = validate(self.root)
        self.assertEqual(len(errors), 3)
        self.assertTrue(any("Badge de aplicaciones desactualizado" in error for error in errors))
        self.assertTrue(any("Resumen de Biblioteca desactualizado" in error for error in errors))
        self.assertTrue(any("Resumen del Diccionario desactualizado" in error for error in errors))

    def test_rejects_missing_readme_metrics(self):
        self.readme.write_text("# Libreta\n", encoding="utf-8")
        errors = validate(self.root)
        self.assertEqual(len(errors), 3)


if __name__ == "__main__":
    unittest.main()
