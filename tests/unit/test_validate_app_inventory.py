import tempfile
import unittest
from pathlib import Path

from scripts.validate_app_inventory import validate_inventory


class ApplicationInventoryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "subpags/software").mkdir(parents=True)
        (self.root / "images/apps").mkdir(parents=True)
        (self.root / "res/js").mkdir(parents=True)
        (self.root / "subpags/software/index.html").write_text(
            '<section class="library-category" id="library-category-1">'
            '<article data-app-card><h3 class="library-card-title">Alpha</h3>'
            '<a class="library-card-link" href="./apps/alpha.html">Open</a></article>'
            '<article data-app-card><h3 class="library-card-title">Beta Tool</h3>'
            '<a class="library-card-link" href="./apps/beta-tool.html">Open</a></article>'
            '</section>', encoding="utf-8"
        )
        (self.root / "res/js/application-library.js").write_text(
            'var icons = {"alpha":"alpha"}; var iconExtensions = {"alpha":"svg"};',
            encoding="utf-8"
        )
        (self.root / "images/apps/alpha.svg").write_text(
            '<svg viewBox="0 0 1 1"/>', encoding="utf-8"
        )

    def tearDown(self):
        self.temp.cleanup()

    def write_inventory(self, rows, total=None):
        count = len(rows) if total is None else total
        content = (
            "# Inventario maestro de aplicaciones\n\n"
            f"Total registrado: **{count} aplicaciones**.\n\n"
            "| Aplicación | Identificador de ficha |\n| --- | --- |\n"
            + "".join(f"| {name} | {slug} |\n" for name, slug in rows)
        )
        (self.root / "images/apps/INVENTORY.md").write_text(content, encoding="utf-8")

    def test_exact_inventory_parity_and_alphabetical_order(self):
        self.write_inventory([("Alpha", "alpha"), ("Beta Tool", "beta-tool")])
        errors, notices = validate_inventory(self.root)
        self.assertEqual(errors, [])
        self.assertEqual(len(notices), 1)
        self.assertEqual(notices[0], "Faltan logos en 1 de 2 aplicaciones (1 con logo local).")

    def test_short_inventory_is_an_error(self):
        self.write_inventory([("Alpha", "alpha")])
        errors, _ = validate_inventory(self.root)
        self.assertTrue(any("desincronizado" in error for error in errors))

    def test_out_of_order_inventory_is_an_error(self):
        self.write_inventory([("Beta Tool", "beta-tool"), ("Alpha", "alpha")])
        errors, _ = validate_inventory(self.root)
        self.assertTrue(any("orden alfabético" in error for error in errors))

    def test_missing_logo_is_only_a_notice(self):
        self.write_inventory([("Alpha", "alpha"), ("Beta Tool", "beta-tool")])
        errors, notices = validate_inventory(self.root)
        self.assertEqual(errors, [])
        self.assertEqual(len(notices), 1)
        self.assertEqual(notices[0], "Faltan logos en 1 de 2 aplicaciones (1 con logo local).")
        self.assertNotIn("beta-tool", notices[0])


if __name__ == "__main__":
    unittest.main()
