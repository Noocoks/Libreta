import tempfile
import unittest
from datetime import date
from pathlib import Path

from scripts.validate_catalog import (
    CatalogParser, validate_svg_file, MAX_SVG_BYTES,
    is_supported_spdx_license_id, is_supported_license_type, is_supported_pricing_model,
    validate_license_metadata,
)
from scripts.audit_documentation import audit_documentation, github_repository_url, repository_license_mismatch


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


class SpdxIdentifierTests(unittest.TestCase):
    def test_accepts_common_official_spdx_identifier(self):
        self.assertTrue(is_supported_spdx_license_id('MIT'))
        self.assertTrue(is_supported_spdx_license_id('GPL-3.0-or-later'))
        self.assertTrue(is_supported_spdx_license_id('GPL-3.0'))  # Identificador heredado devuelto por GitHub para Portmaster
        self.assertTrue(is_supported_spdx_license_id('MS-PL'))

    def test_rejects_unknown_identifier(self):
        self.assertFalse(is_supported_spdx_license_id('MadeUp-License-1.0'))

    def test_repository_comparison_ignores_ambiguous_github_license_metadata(self):
        self.assertFalse(repository_license_mismatch('GPL-2.0-or-later', 'GPL-2.0'))
        self.assertFalse(repository_license_mismatch('GPL-3.0-or-later', 'NOASSERTION'))
        self.assertTrue(repository_license_mismatch('MIT', 'Apache-2.0'))
    def test_accepts_valid_compound_spdx_expressions(self):
        for expression in (
            'GPL-2.0-only OR GPL-3.0-only',
            'MIT AND Apache-2.0',
            '(MIT OR Apache-2.0) AND BSD-3-Clause',
            'GPL-2.0-only WITH Classpath-exception-2.0',
        ):
            with self.subTest(expression=expression):
                self.assertTrue(is_supported_spdx_license_id(expression))

    def test_rejects_malformed_or_unsupported_spdx_expressions(self):
        for expression in (
            'MadeUp-License-1.0',
            'MIT OR',
            'AND MIT',
            '(MIT OR Apache-2.0',
            'MIT WITH Unknown-exception',
            'MIT AND (Apache-2.0 OR)',
            'MIT OR OR Apache-2.0',
        ):
            with self.subTest(expression=expression):
                self.assertFalse(is_supported_spdx_license_id(expression))

class LicenseMetadataTests(unittest.TestCase):
    def test_accepts_supported_license_types(self):
        for value in ("open-source", "proprietary", "source-available", "unknown"):
            with self.subTest(value=value):
                self.assertTrue(is_supported_license_type(value))

    def test_rejects_pricing_terms_as_license_types(self):
        for value in ("free", "freemium", "paid", "subscription", "", None):
            with self.subTest(value=value):
                self.assertFalse(is_supported_license_type(value))

    def test_accepts_supported_pricing_models(self):
        for value in ("free", "freemium", "paid", "subscription", "trial", "unknown"):
            with self.subTest(value=value):
                self.assertTrue(is_supported_pricing_model(value))

    def test_rejects_license_types_as_pricing_models(self):
        for value in ("open-source", "proprietary", "source-available", "libre", "", None):
            with self.subTest(value=value):
                self.assertFalse(is_supported_pricing_model(value))


class LicenseStatusTests(unittest.TestCase):
    def test_accepts_unverified_without_inventing_license_details(self):
        self.assertEqual(validate_license_metadata({"id": "demo", "licenseStatus": "unverified"}), [])

    def test_accepts_verified_open_source_with_spdx_and_canonical_repository(self):
        record = {"id": "demo", "licenseStatus": "verified", "licenseType": "open-source", "licenseSpdx": "MIT", "licenseRepository": "https://github.com/example/demo"}
        self.assertEqual(validate_license_metadata(record), [])

    def test_rejects_unverified_record_with_inferred_license_claims(self):
        errors = validate_license_metadata({"id": "demo", "licenseStatus": "unverified", "licenseType": "open-source"})
        self.assertTrue(any("sin verificar" in error for error in errors))

    def test_rejects_verified_without_license_type(self):
        errors = validate_license_metadata({"id": "demo", "licenseStatus": "verified"})
        self.assertTrue(any("licenseType obligatorio" in error for error in errors))

    def test_rejects_open_source_without_confirmed_spdx(self):
        errors = validate_license_metadata({"id": "demo", "licenseStatus": "verified", "licenseType": "open-source"})
        self.assertTrue(any("necesita licenseSpdx" in error for error in errors))

    def test_rejects_noncanonical_github_repository_urls(self):
        for url in ("https://github.com/example/demo/tree/main", "https://github.com/example", "https://github.com.example.invalid/example/demo"):
            with self.subTest(url=url):
                errors = validate_license_metadata({"id": "demo", "licenseStatus": "verified", "licenseType": "proprietary", "licenseRepository": url})
                self.assertTrue(any("URL canónica" in error for error in errors))

    def test_accepts_spdx_with_official_license_source_without_github_repository(self):
        record = {"id": "demo", "licenseStatus": "verified", "licenseType": "open-source", "licenseSpdx": "MIT", "licenseSource": "https://example.org/LICENSE.txt"}
        self.assertEqual(validate_license_metadata(record), [])

    def test_rejects_non_https_license_source(self):
        errors = validate_license_metadata({"id": "demo", "licenseStatus": "verified", "licenseType": "open-source", "licenseSpdx": "MIT", "licenseSource": "http://example.org/LICENSE.txt"})
        self.assertTrue(any("licenseSource no válido" in error for error in errors))

    def test_rejects_spdx_without_repository_or_official_license_source(self):
        errors = validate_license_metadata({"id": "demo", "licenseStatus": "verified", "licenseType": "open-source", "licenseSpdx": "MIT"})
        self.assertTrue(any("licenseRepository o licenseSource" in error for error in errors))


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
        self.assertTrue(any(item["kind"] == "license-baseline-missing" for item in findings))
        self.assertEqual(data["applications"][0]["lastVerified"], "2026-05-30")

    def test_does_not_flag_a_recent_document_as_overdue(self):
        record = {**self.record, "lastVerified": "2026-11-29"}
        findings = audit_documentation({"applications": [record]}, self.root, date(2026, 11, 30))
        self.assertFalse(any(item["kind"] == "review-overdue" for item in findings))

    def test_extracts_only_real_github_repository_sources(self):
        self.assertEqual(
            github_repository_url("https://github.com/blender/blender/releases"),
            "https://api.github.com/repos/blender/blender",
        )
        self.assertIsNone(github_repository_url("https://github.com/topics/security"))
        self.assertIsNone(github_repository_url("https://example.org/project"))

    def test_distinguishes_unverified_license_from_unknown_classification(self):
        record = {**self.record, "licenseStatus": "unverified"}
        findings = audit_documentation({"applications": [record]}, self.root, date(2026, 11, 30))
        self.assertTrue(any(item["kind"] == "license-unverified" for item in findings))
        self.assertFalse(any(item["kind"] == "license-baseline-missing" for item in findings))

    def test_flags_missing_license_baseline_for_human_verification(self):
        findings = audit_documentation({"applications": [dict(self.record)]}, self.root, date(2026, 11, 30))
        baseline = [item for item in findings if item["kind"] == "license-baseline-missing"]
        self.assertEqual(len(baseline), 1)
        self.assertEqual(baseline[0]["severity"], "manual")

    def test_does_not_require_spdx_baseline_for_verified_proprietary_apps(self):
        record = {
            **self.record,
            "licenseStatus": "verified",
            "licenseType": "proprietary",
        }
        findings = audit_documentation({"applications": [record]}, self.root, date(2026, 11, 30))
        self.assertFalse(any(item["kind"] == "license-baseline-missing" for item in findings))

    def test_still_requires_spdx_baseline_for_verified_nonproprietary_apps(self):
        record = {
            **self.record,
            "licenseStatus": "verified",
            "licenseType": "open-source",
        }
        findings = audit_documentation({"applications": [record]}, self.root, date(2026, 11, 30))
        self.assertTrue(any(item["kind"] == "license-baseline-missing" for item in findings))

    def test_flags_missing_pages_and_invalid_sources(self):
        record = {**self.record, "path": "subpags/software/apps/missing.html", "sources": ["javascript:alert(1)"]}
        findings = audit_documentation({"applications": [record]}, self.root, date(2026, 11, 30))
        kinds = {item["kind"] for item in findings}
        self.assertIn("missing-page", kinds)
        self.assertIn("invalid-source", kinds)


if __name__ == "__main__":
    unittest.main()
