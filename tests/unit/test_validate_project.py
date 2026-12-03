import tempfile
import unittest
from pathlib import Path

from scripts.validate_project import strict_json_loads, resolve_local_reference, validate_tree_data, dictionary_page_paths, compatibility_redirect_paths


class TreeValidationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        page = self.root / "subpags" / "example" / "index.html"
        page.parent.mkdir(parents=True)
        page.write_text("<h1>Example</h1>", encoding="utf-8")
        self.valid = {
            "title": "Libreta",
            "sections": [{
                "name": "Example",
                "path": "subpags/example/index.html",
                "cat": "example",
                "tags": ["test"],
                "children": []
            }]
        }

    def tearDown(self):
        self.temp.cleanup()

    def test_accepts_valid_tree(self):
        paths, errors = validate_tree_data(self.valid, self.root)
        self.assertEqual(paths, {"subpags/example/index.html"})
        self.assertEqual(errors, [])

    def test_requires_start_page_when_configured_for_a_navigation_facet(self):
        _, errors = validate_tree_data(self.valid, self.root, require_start_page=True)
        self.assertTrue(any("startPage es obligatorio" in error for error in errors))

    def test_start_page_may_be_the_root_section_route(self):
        data = {**self.valid, "startPage": "subpags/example/index.html"}
        paths, errors = validate_tree_data(data, self.root, require_start_page=True)
        self.assertIn("subpags/example/index.html", paths)
        self.assertEqual(errors, [])

    def test_accepts_valid_start_page_as_a_declared_route(self):
        page = self.root / "subpags" / "start.html"
        page.write_text("<h1>Start</h1>", encoding="utf-8")
        data = {**self.valid, "startPage": "subpags/start.html"}
        paths, errors = validate_tree_data(data, self.root)
        self.assertIn("subpags/start.html", paths)
        self.assertEqual(errors, [])

    def test_rejects_invalid_or_missing_start_page(self):
        for start_page in ("../outside.html", "/subpags/start.html", "subpags/missing.html"):
            with self.subTest(start_page=start_page):
                data = {**self.valid, "startPage": start_page}
                _, errors = validate_tree_data(data, self.root)
                self.assertTrue(any("startPage" in error for error in errors))

    def test_rejects_traversal_and_absolute_paths(self):
        for path in ("../outside.html", "/etc/passwd", "subpags/../outside.html",
                     "subpags/%2e%2e/outside.html", "subpags\\outside.html"):
            data = {**self.valid, "sections": [{**self.valid["sections"][0], "path": path}]}
            _, errors = validate_tree_data(data, self.root)
            self.assertTrue(any("ruta canónica" in error for error in errors), path)

    def test_rejects_duplicate_paths(self):
        node = self.valid["sections"][0]
        data = {**self.valid, "sections": [node, {**node, "name": "Duplicate"}]}
        _, errors = validate_tree_data(data, self.root)
        self.assertTrue(any("Ruta duplicada" in error for error in errors))

    def test_rejects_removed_show_in_index_field(self):
        node = {**self.valid["sections"][0], "showInIndex": False}
        _, errors = validate_tree_data({**self.valid, "sections": [node]}, self.root)
        self.assertTrue(any("claves no permitidas" in error for error in errors))

    def test_rejects_unknown_fields_and_bad_tags(self):
        node = {**self.valid["sections"][0], "unexpected": True, "tags": ["", " " * 61]}
        _, errors = validate_tree_data({**self.valid, "sections": [node]}, self.root)
        self.assertTrue(any("claves no permitidas" in error for error in errors))
        self.assertTrue(any("etiqueta no válida" in error for error in errors))

    def test_rejects_excessive_depth(self):
        node = self.valid["sections"][0]
        for index in range(13):
            node = {"name": f"level-{index}", "path": "subpags/example/index.html", "children": [node]}
        _, errors = validate_tree_data({**self.valid, "sections": [node]}, self.root)
        self.assertTrue(any("Profundidad máxima" in error for error in errors))

    def test_rejects_invalid_tree_shapes(self):
        _, errors = validate_tree_data({"title": "x", "sections": [{}]}, self.root)
        self.assertTrue(any(".name" in error for error in errors))
        _, errors = validate_tree_data({"title": "x", "sections": "bad"}, self.root)
        self.assertTrue(any("sections debe ser una lista" in error for error in errors))

    def test_strict_json_rejects_duplicate_object_keys(self):
        with self.assertRaisesRegex(ValueError, "clave JSON duplicada"):
            strict_json_loads('{"title":"first","title":"second","sections":[]}')

    def test_strict_json_rejects_non_standard_numeric_constants(self):
        for constant in ("NaN", "Infinity", "-Infinity"):
            with self.subTest(constant=constant):
                with self.assertRaisesRegex(ValueError, "constante JSON no estándar"):
                    strict_json_loads('{"title":"Libreta","sections":[],"value":' + constant + '}')

    def test_local_reference_rejects_encoded_traversal_and_malformed_urls(self):
        source = self.root / "subpags" / "example" / "index.html"
        for reference in (
            "../../../outside.html",
            "%2e%2e/%2e%2e/outside.html",
            "bad%2",
            "http://[invalid-ipv6",
        ):
            with self.subTest(reference=reference):
                target = resolve_local_reference(source, reference, self.root)
                self.assertIsNotNone(target)
                self.assertFalse(target.is_file())

    def test_local_reference_allows_external_http_urls(self):
        source = self.root / "subpags" / "example" / "index.html"
        self.assertIsNone(resolve_local_reference(source, "https://example.com/page", self.root))

    def test_dictionary_articles_are_allowed_outside_the_navigation_tree(self):
        glossary = self.root / "res" / "json" / "glossary.json"
        glossary.parent.mkdir(parents=True)
        glossary.write_text(
            '{"concepts":[{"path":"subpags/diccionario/kernel/index.html"},'
            '{"path":"subpags/diccionario/../outside/index.html"},'
            '{"path":"subpags/other/index.html"}]}',
            encoding="utf-8",
        )
        self.assertEqual(
            dictionary_page_paths(self.root),
            {"subpags/diccionario/index.html", "subpags/diccionario/kernel/index.html"},
        )

    def test_compatibility_redirects_are_allowed_only_when_they_reach_the_new_destination(self):
        old_page = self.root / "subpags" / "windows" / "index.html"
        old_page.parent.mkdir(parents=True, exist_ok=True)
        old_page.write_text('<a href="../software/index.html">Open library</a>', encoding="utf-8")
        new_page = self.root / "subpags" / "software" / "index.html"
        new_page.parent.mkdir(parents=True, exist_ok=True)
        new_page.write_text("<h1>Library</h1>", encoding="utf-8")
        self.assertEqual(compatibility_redirect_paths(self.root), {"subpags/windows/index.html"})

        old_page.write_text("<p>Orphaned content</p>", encoding="utf-8")
        self.assertEqual(compatibility_redirect_paths(self.root), set())
    def test_portmaster_legacy_path_is_allowed_when_it_links_to_the_new_app_sheet(self):
        old_page = self.root / "subpags" / "ciberseguridad" / "portmaster" / "index.html"
        old_page.parent.mkdir(parents=True, exist_ok=True)
        old_page.write_text(
            '<head><meta http-equiv="refresh" content="0; url=../../software/apps/portmaster.html">'
            '<link rel="canonical" href="https://noocoks.github.io/Libreta/subpags/software/apps/portmaster.html"></head>'
            '<body><a href="../../software/apps/portmaster.html">Portmaster</a></body>',
            encoding="utf-8",
        )
        new_page = self.root / "subpags" / "software" / "apps" / "portmaster.html"
        new_page.parent.mkdir(parents=True, exist_ok=True)
        new_page.write_text("<h1>Portmaster</h1>", encoding="utf-8")

        self.assertIn(
            "subpags/ciberseguridad/portmaster/index.html",
            compatibility_redirect_paths(self.root),
        )

        old_page.write_text(
            '<meta http-equiv="refresh" content="0; url=https://evil.invalid/">'
            '<link rel="canonical" href="https://noocoks.github.io/Libreta/subpags/software/apps/portmaster.html">'
            '<a href="../../software/apps/portmaster.html">Portmaster</a>',
            encoding="utf-8",
        )
        self.assertNotIn(
            "subpags/ciberseguridad/portmaster/index.html",
            compatibility_redirect_paths(self.root),
        )

        new_page.unlink()
        self.assertNotIn(
            "subpags/ciberseguridad/portmaster/index.html",
            compatibility_redirect_paths(self.root),
        )

    def test_strict_json_accepts_standard_json(self):
        self.assertEqual(
            strict_json_loads('{"title":"Libreta","sections":[]}'),
            {"title": "Libreta", "sections": []},
        )



if __name__ == "__main__":
    unittest.main()
