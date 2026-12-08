import json
import tempfile
import unittest
from pathlib import Path

from scripts.audit_documentation_registry import ROOT, build_report, validate_registry


class DocumentationRegistryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        for relative in (
            "res/json/tree.json", "res/json/library-tree.json",
            "res/json/modding-tree.json", "res/json/glossary.json",
            "res/json/application-audit.json", "res/json/documentation-status.json",
            "subpags/ciberseguridad/index.html", "subpags/inicio.html",
            "subpags/diccionario/index.html", "subpags/diccionario/kernel/index.html",
        ):
            path = self.root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            if relative.endswith(".html"):
                path.write_text("<h1>Test</h1>", encoding="utf-8")
        (self.root / "res/json/tree.json").write_text(json.dumps({
            "startPage": "subpags/inicio.html",
            "sections": [{"path": "subpags/ciberseguridad/index.html", "children": []}]
        }), encoding="utf-8")
        for name in ("library-tree.json", "modding-tree.json"):
            (self.root / "res/json" / name).write_text('{"sections":[]}', encoding="utf-8")
        (self.root / "res/json/glossary.json").write_text(json.dumps({
            "concepts": [{"path": "subpags/diccionario/kernel/index.html"}]
        }), encoding="utf-8")
        (self.root / "res/json/application-audit.json").write_text('{"applications":[]}', encoding="utf-8")
        (self.root / "res/json/documentation-status.json").write_text(
            '{"version":2,"documents":[]}', encoding="utf-8"
        )

    def tearDown(self):
        self.temp.cleanup()

    def test_inventory_joins_sources_without_assigning_editorial_states(self):
        report = build_report(self.root)
        self.assertEqual(report["totalDocuments"], 4)
        self.assertEqual(report["classifiedDocuments"], 0)
        self.assertEqual(report["unclassifiedDocuments"], 4)
        self.assertEqual(report["integrity"]["missingPages"], 0)
        start = next(item for item in report["documents"] if item["path"] == "subpags/inicio.html")
        self.assertEqual(start["areas"], ["indice"])
        kernel = next(item for item in report["documents"] if item["path"].endswith("/kernel/index.html"))
        self.assertEqual(kernel["areas"], ["diccionario"])
        self.assertEqual(kernel["status"], "unclassified")

    def test_dictionary_index_does_not_require_external_provenance(self):
        path = "subpags/diccionario/index.html"
        registry = {"version": 2, "documents": [{
            "path": path, "status": "active",
            "notes": "Página de navegación derivada de glossary.json."
        }]}
        (self.root / "res/json/documentation-status.json").write_text(
            json.dumps(registry), encoding="utf-8"
        )
        report = build_report(self.root)
        self.assertFalse(any(
            issue["code"] == "missing-provenance" and issue["path"] == path
            for issue in report["issues"]
        ))

    def test_dictionary_articles_are_registered_with_technical_sources(self):
        glossary = json.loads((ROOT / "res/json/glossary.json").read_text(encoding="utf-8"))
        registry = json.loads((ROOT / "res/json/documentation-status.json").read_text(encoding="utf-8"))
        article_paths = {
            concept["path"] for concept in glossary["concepts"]
            if isinstance(concept, dict) and isinstance(concept.get("path"), str)
        }
        entries = {entry["path"]: entry for entry in registry["documents"]}
        self.assertTrue(article_paths)
        self.assertTrue(article_paths.issubset(entries))
        for path in article_paths:
            entry = entries[path]
            self.assertEqual(entry["status"], "stable")
            self.assertTrue(entry.get("lastTechnicalVerification"))
            self.assertTrue(entry.get("sources"))
            self.assertNotIn("lastEditorialReview", entry)

        index = entries["subpags/diccionario/index.html"]
        self.assertEqual(index["status"], "active")
        self.assertIn("glossary.json", index["notes"])
        self.assertNotIn("lastEditorialReview", index)

    def test_library_navigation_pages_do_not_require_external_provenance(self):
        library = {
            "startPage": "subpags/software/index.html",
            "sections": [{
                "path": "subpags/software/apps/index.html",
                "children": [{
                    "path": "subpags/software/categories/tools/index.html",
                    "children": [],
                }],
            }],
        }
        (self.root / "res/json/library-tree.json").write_text(
            json.dumps(library), encoding="utf-8"
        )
        for relative in (
            "subpags/software/index.html",
            "subpags/software/apps/index.html",
            "subpags/software/categories/tools/index.html",
        ):
            page = self.root / relative
            page.parent.mkdir(parents=True, exist_ok=True)
            page.write_text("<h1>Library</h1>", encoding="utf-8")
        registry = {"version": 2, "documents": [
            {"path": "subpags/software/index.html", "status": "active"},
            {"path": "subpags/software/apps/index.html", "status": "active"},
            {"path": "subpags/software/categories/tools/index.html", "status": "active"},
        ]}
        (self.root / "res/json/documentation-status.json").write_text(
            json.dumps(registry), encoding="utf-8"
        )
        report = build_report(self.root)
        self.assertFalse(any(
            issue["code"] == "missing-provenance"
            and issue["path"].startswith("subpags/software/")
            for issue in report["issues"]
        ))

    def test_modding_navigation_pages_do_not_require_external_provenance(self):
        navigation = [
            "subpags/modding/index.html",
            "subpags/modding/windows/index.html",
            "subpags/modding/linux/index.html",
            "subpags/modding/android/index.html",
            "subpags/android/so/index.html",
        ]
        for relative in navigation:
            page = self.root / relative
            page.parent.mkdir(parents=True, exist_ok=True)
            page.write_text("<h1>Modding</h1>", encoding="utf-8")
        tree = {
            "startPage": navigation[0],
            "sections": [
                {"path": navigation[0], "children": [
                    {"path": navigation[1], "children": []},
                    {"path": navigation[2], "children": []},
                    {"path": navigation[3], "children": [
                        {"path": navigation[4], "children": []}
                    ]},
                ]}
            ],
        }
        (self.root / "res/json/modding-tree.json").write_text(
            json.dumps(tree), encoding="utf-8"
        )
        registry = {"version": 2, "documents": [
            {"path": path, "status": "active", "notes": "Índice de navegación."}
            for path in navigation
        ]}
        (self.root / "res/json/documentation-status.json").write_text(
            json.dumps(registry), encoding="utf-8"
        )
        report = build_report(self.root)
        self.assertFalse(any(
            issue["code"] == "missing-provenance" and issue["path"] in navigation
            for issue in report["issues"]
        ))

    def test_index_navigation_pages_do_not_require_external_provenance(self):
        navigation = [
            "subpags/inicio.html",
            "subpags/ciberseguridad/index.html",
            "subpags/ciberseguridad/adfb/index.html",
            "subpags/android/index.html",
            "subpags/ia/index.html",
            "subpags/ia/proyecto_local/index.html",
            "subpags/ia/proyecto_local/dualvers/index.html",
        ]
        for relative in navigation:
            page = self.root / relative
            page.parent.mkdir(parents=True, exist_ok=True)
            page.write_text("<h1>Índice</h1>", encoding="utf-8")
        tree = {
            "startPage": navigation[0],
            "sections": [
                {"path": navigation[1], "children": [
                    {"path": navigation[2], "children": []}
                ]},
                {"path": navigation[3], "children": []},
                {"path": navigation[4], "children": [
                    {"path": navigation[5], "children": [
                        {"path": navigation[6], "children": []}
                    ]}
                ]},
            ],
        }
        (self.root / "res/json/tree.json").write_text(
            json.dumps(tree), encoding="utf-8"
        )
        registry = {"version": 2, "documents": [
            {"path": path, "status": "active", "notes": "Índice de navegación."}
            for path in navigation
        ]}
        (self.root / "res/json/documentation-status.json").write_text(
            json.dumps(registry), encoding="utf-8"
        )
        report = build_report(self.root)
        self.assertFalse(any(
            issue["code"] == "missing-provenance" and issue["path"] in navigation
            for issue in report["issues"]
        ))

    def test_application_editorial_state_stays_unclassified_and_uses_existing_technical_audit(self):
        path = "subpags/software/apps/demo.html"
        page = self.root / path
        page.parent.mkdir(parents=True, exist_ok=True)
        page.write_text("<h1>Demo</h1>", encoding="utf-8")
        library = {
            "startPage": "subpags/inicio.html",
            "sections": [{"path": "subpags/software/index.html", "children": [
                {"path": "subpags/software/apps/index.html", "children": [
                    {"path": path}
                ]}
            ]}],
        }
        (self.root / "res/json/library-tree.json").write_text(
            json.dumps(library), encoding="utf-8"
        )
        audit = {"applications": [{
            "id": "demo", "name": "Demo", "path": path, "status": "verified",
            "lastVerified": "2026-12-01",
            "sources": ["https://example.org/official"],
            "licenseStatus": "verified", "licenseType": "open-source",
            "pricingModel": "free",
        }]}
        (self.root / "res/json/application-audit.json").write_text(
            json.dumps(audit), encoding="utf-8"
        )
        report = build_report(self.root)
        document = next(item for item in report["documents"] if item["path"] == path)
        self.assertEqual(document["status"], "unclassified")
        self.assertEqual(document["technicalAuditStatus"], "verified")
        self.assertEqual(document["lastTechnicalVerification"], "2026-12-01")
        self.assertEqual(document["verificationSource"], "application-audit")
        self.assertEqual(document["sources"][0]["url"], audit["applications"][0]["sources"][0])

    def test_accepts_closed_and_retired_reasons_and_typed_sources(self):
        path = "subpags/ciberseguridad/index.html"
        registry = {"version": 2, "documents": [{
            "path": path, "status": "closed", "lastEditorialReview": "2026-12-01",
            "lastTechnicalVerification": "2026-12-02",
            "reason": "Alcance completo y contrastado.",
            "sources": [{"url": "https://example.org/docs", "type": "technical-documentation"}],
        }]}
        self.assertEqual(validate_registry(registry, {path}), [])

    def test_rejects_closed_without_reason(self):
        registry = {"version": 2, "documents": [{
            "path": "subpags/ciberseguridad/index.html", "status": "closed"
        }]}
        errors = validate_registry(registry, {"subpags/ciberseguridad/index.html"})
        self.assertTrue(any("reason es obligatorio" in error for error in errors))

    def test_rejects_duplicate_and_unknown_paths(self):
        path = "subpags/ciberseguridad/index.html"
        registry = {"version": 2, "documents": [
            {"path": path, "status": "active"},
            {"path": path, "status": "stable"},
            {"path": "subpags/missing/index.html", "status": "draft"}
        ]}
        errors = validate_registry(registry, {path})
        self.assertTrue(any("repite la ruta" in error for error in errors))
        self.assertTrue(any("no apunta" in error for error in errors))

    def test_rejects_invalid_status_dates_and_provenance(self):
        registry = {"version": 2, "documents": [{
            "path": "subpags/ciberseguridad/index.html", "status": "finished",
            "lastEditorialReview": "ayer",
            "sources": [{"url": "http://example.org", "type": "unknown"}],
        }]}
        errors = validate_registry(registry, {"subpags/ciberseguridad/index.html"})
        self.assertTrue(any("status debe ser" in error for error in errors))
        self.assertTrue(any("fecha ISO válida" in error for error in errors))
        self.assertTrue(any("URL HTTPS válida" in error for error in errors))
        self.assertTrue(any(".type debe ser" in error for error in errors))

    def test_valid_compatibility_redirects_are_not_reported_as_unindexed_pages(self):
        redirects = {
            "subpags/windows/index.html": (
                "../software/index.html", "subpags/software/index.html"
            ),
            "subpags/windows/apps/index.html": (
                "../../software/apps/index.html", "subpags/software/apps/index.html"
            ),
            "subpags/ciberseguridad/portmaster/index.html": (
                "../../software/apps/portmaster.html", "subpags/software/apps/portmaster.html"
            ),
        }
        for source, (reference, target) in redirects.items():
            source_page = self.root / source
            target_page = self.root / target
            source_page.parent.mkdir(parents=True, exist_ok=True)
            target_page.parent.mkdir(parents=True, exist_ok=True)
            target_page.write_text("<h1>Destino</h1>", encoding="utf-8")
            html = f'<a href="{reference}">Abrir destino</a>'
            if source.endswith("portmaster/index.html"):
                canonical = "https://noocoks.github.io/Libreta/" + target
                html = (
                    f'<meta http-equiv="refresh" content="0; url={reference}">'
                    f'<link rel="canonical" href="{canonical}">' + html
                )
            source_page.write_text(html, encoding="utf-8")

        report = build_report(self.root)
        redirect_paths = set(redirects)
        unindexed = {
            issue["path"] for issue in report["issues"]
            if issue["code"] == "unindexed-page"
        }
        self.assertTrue(redirect_paths.isdisjoint(unindexed))
        for document in report["documents"]:
            if document["path"] in redirect_paths:
                self.assertEqual(document["areas"], ["compatibilidad"])

    def test_reports_unindexed_pages_as_information_not_validation_failure(self):
        report = build_report(self.root)
        self.assertGreaterEqual(report["integrity"]["unindexedPages"], 0)
        self.assertIn("issues", report)
        self.assertIn("issueSummary", report)


if __name__ == "__main__":
    unittest.main()
