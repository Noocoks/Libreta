import tempfile
import unittest
from datetime import date
from pathlib import Path

from scripts.validate_catalog import CatalogParser, validate_svg_file, MAX_SVG_BYTES
from scripts.audit_documentation import audit_documentation


class CatalogParserTests(unittest.TestCase):
    def test_counts_cards_inside_real_library_category_sections(self):
        html = """
        <section class="library-category" id="library-category-1">
          <article data-app-card>
            <h3 class="library-card-title">Application One</h3>
            <a class="library-card-link" href="./one.html">Open</a>
          </article>
          <article data-app-card>
            <h3 class="library-card-title">Application Two</h3>
            <a class="library-card-link" href="./two.html">Open</a>
          </article>
        </section>
        <section class="library-category" id="library-category-2">
          <article data-app-card>
            <h3 class="library-card-title">Application Three</h3>
            <a class="library-card-link" href="./three.html">Open</a>
          </article>
        </section>
        """
        parser = CatalogParser()
        parser.feed(html)

        self.assertEqual(len(parser.cards), 3)
        self.assertEqual(parser.category_counts, {
            "library-category-1": 2,
            "library-category-2": 1,
        })
        self.assertEqual(
            [card["title"] for card in parser.cards],
            ["Application One", "Application Two", "Application Three"],
        )
        self.assertEqual(
            [card["category"] for card in parser.cards],
            ["library-category-1", "library-category-1", "library-category-2"],
        )

    def test_ignores_sections_that_are_not_library_categories(self):
        parser = CatalogParser()
        parser.feed("""
            <section id="unrelated">
              <article data-app-card><h3 class="library-card-title">Not categorized</h3></article>
            </section>
        """)
        self.assertEqual(parser.category_counts, {})
        self.assertEqual(parser.cards[0]["category"], "")


class SvgValidationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.svg = self.root / "icon.svg"

    def tearDown(self):
        self.temp.cleanup()

    def validate(self, source):
        self.svg.write_text(source, encoding="utf-8")
        return validate_svg_file(self.svg, self.root)

    def test_accepts_local_svg_and_internal_url_references(self):
        errors = self.validate(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'
            '<defs><linearGradient id="paint"/></defs>'
            '<path fill="url(#paint)" d="M0 0h10v10z"/>'
            '<use href="#shape"/>'
            '</svg>'
        )
        self.assertEqual(errors, [])

    def test_rejects_external_css_urls_and_external_references(self):
        for source in (
            '<svg viewBox="0 0 10 10"><path fill="url(https://evil.invalid/a.svg#x)"/></svg>',
            '<svg viewBox="0 0 10 10"><image href="https://evil.invalid/a.png"/></svg>',
            '<svg viewBox="0 0 10 10"><path style="fill:url(data:image/svg+xml,x)"/></svg>',
            '<svg viewBox="0 0 10 10"><style>@import url(https://evil.invalid/x.css);</style></svg>',
            '<svg viewBox="0 0 10 10"><style>path{fill:url(https://evil.invalid/x.svg)}</style></svg>',
        ):
            with self.subTest(source=source):
                self.assertTrue(self.validate(source))

    def test_accepts_embedded_styles_with_local_references(self):
        errors = self.validate(
            '<svg viewBox="0 0 10 10"><defs><linearGradient id="paint"/></defs>'
            '<style>path{fill:url(#paint)}</style><path d="M0 0h10v10z"/></svg>'
        )
        self.assertEqual(errors, [])

    def test_rejects_active_svg_content(self):
        for source in (
            '<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>',
            '<svg viewBox="0 0 10 10"><path onload="alert(1)"/></svg>',
            '<svg viewBox="0 0 10 10"><foreignObject/></svg>',
        ):
            with self.subTest(source=source):
                self.assertTrue(self.validate(source))

    def test_rejects_doctype_entities_and_oversized_files(self):
        self.assertTrue(self.validate(
            '<!DOCTYPE svg [<!ENTITY x "boom">]><svg viewBox="0 0 10 10">&x;</svg>'
        ))
        self.svg.write_bytes(b"<svg viewBox='0 0 10 10'></svg>" + b" " * MAX_SVG_BYTES)
        self.assertTrue(any("demasiado grande" in error for error in validate_svg_file(self.svg, self.root)))


class SvgValidationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.svg = self.root / "icon.svg"

    def tearDown(self):
        self.temp.cleanup()

    def validate(self, source):
        self.svg.write_text(source, encoding="utf-8")
        return validate_svg_file(self.svg, self.root)

    def test_accepts_local_svg_and_internal_url_references(self):
        errors = self.validate(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'
            '<defs><linearGradient id="paint"/></defs>'
            '<path fill="url(#paint)" d="M0 0h10v10z"/>'
            '<use href="#shape"/>'
            '</svg>'
        )
        self.assertEqual(errors, [])

    def test_rejects_external_css_urls_and_external_references(self):
        for source in (
            '<svg viewBox="0 0 10 10"><path fill="url(https://evil.invalid/a.svg#x)"/></svg>',
            '<svg viewBox="0 0 10 10"><image href="https://evil.invalid/a.png"/></svg>',
            '<svg viewBox="0 0 10 10"><path style="fill:url(data:image/svg+xml,x)"/></svg>',
        ):
            with self.subTest(source=source):
                self.assertTrue(self.validate(source))

    def test_rejects_embedded_styles_and_active_content(self):
        for source in (
            '<svg viewBox="0 0 10 10"><style>path{fill:red}</style></svg>',
            '<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>',
            '<svg viewBox="0 0 10 10"><path onload="alert(1)"/></svg>',
            '<svg viewBox="0 0 10 10"><foreignObject/></svg>',
        ):
            with self.subTest(source=source):
                self.assertTrue(self.validate(source))

    def test_rejects_doctype_entities_and_oversized_files(self):
        self.assertTrue(self.validate(
            '<!DOCTYPE svg [<!ENTITY x "boom">]><svg viewBox="0 0 10 10">&x;</svg>'
        ))
        self.svg.write_bytes(b"<svg viewBox='0 0 10 10'></svg>" + b" " * MAX_SVG_BYTES)
        self.assertTrue(any("demasiado grande" in error for error in validate_svg_file(self.svg, self.root)))


class DocumentationAuditTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        page = self.root / "subpags" / "software" / "apps" / "demo.html"
        page.parent.mkdir(parents=True)
        page.write_text("<h1>Demo</h1>", encoding="utf-8")
        self.record = {
            "id": "demo",
            "name": "Demo",
            "path": "subpags/software/apps/demo.html",
            "status": "verified",
            "lastVerified": "2026-05-30",
            "sources": ["https://example.org/official"]
        }

    def tearDown(self):
        self.temp.cleanup()

    def test_flags_documents_older_than_six_months_without_mutating_data(self):
        data = {"applications": [dict(self.record)]}
        findings = audit_documentation(data, self.root, date(2026, 11, 30))
        self.assertTrue(any(item["kind"] == "review-overdue" for item in findings))
        self.assertTrue(any(item["kind"] == "license-and-project-status" for item in findings))
        self.assertEqual(data["applications"][0]["lastVerified"], "2026-05-30")

    def test_does_not_flag_a_recent_document_as_overdue(self):
        record = {**self.record, "lastVerified": "2026-11-29"}
        findings = audit_documentation({"applications": [record]}, self.root, date(2026, 11, 30))
        self.assertFalse(any(item["kind"] == "review-overdue" for item in findings))

    def test_flags_missing_pages_and_invalid_sources(self):
        record = {**self.record, "path": "subpags/software/apps/missing.html", "sources": ["javascript:alert(1)"]}
        findings = audit_documentation({"applications": [record]}, self.root, date(2026, 11, 30))
        kinds = {item["kind"] for item in findings}
        self.assertIn("missing-page", kinds)
        self.assertIn("invalid-source", kinds)


if __name__ == "__main__":
    unittest.main()
