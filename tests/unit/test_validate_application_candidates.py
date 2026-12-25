import json
import tempfile
import unittest
from pathlib import Path

from scripts.validate_application_candidates import validate_candidate_register, normalize_name, weighted_score


class CandidateRegisterTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "docs").mkdir()
        (self.root / "images" / "apps").mkdir(parents=True)
        self.register = {
            "version": 1,
            "updated": "2026-12-01",
            "scoreScale": {"minimum": 0, "maximum": 5},
            "scoringWeights": {"utility": 0.25, "maintenance": 0.2, "privacy": 0.15, "freeTier": 0.25, "distinctiveness": 0.15},
            "approvalThreshold": 3.5,
            "applications": [{
                "id": "demo-app", "name": "Demo App", "category": "Utilities",
                "purpose": "A useful tool", "officialSource": "https://example.org/",
                "status": "pending-research",
                "scores": {"utility": None, "maintenance": None, "privacy": None, "freeTier": None, "distinctiveness": None},
                "reviewedAt": None, "reviewNotes": "", "decisionReason": ""
            }]
        }
        self.write()

    def tearDown(self):
        self.temp.cleanup()

    def write(self):
        (self.root / "docs" / "application-candidate-register.json").write_text(json.dumps(self.register), encoding="utf-8")
        (self.root / "images" / "apps" / "INVENTORY.md").write_text("| Nombre | slug |\n| --- | --- |\n| Existing App | existing-app |\n", encoding="utf-8")

    def test_accepts_pending_candidate_with_unscored_dimensions(self):
        self.assertEqual(validate_candidate_register(self.root), [])

    def test_normalizes_names_for_duplicate_detection(self):
        self.assertEqual(normalize_name("f.lux"), "f lux")
        self.assertEqual(normalize_name("F-LUX"), "f lux")

    def test_rejects_candidate_already_in_inventory(self):
        self.register["applications"][0]["name"] = "Existing App"
        self.write()
        self.assertTrue(any("ya figura en INVENTORY" in error for error in validate_candidate_register(self.root)))

    def test_rejects_duplicate_candidate_ids_and_names(self):
        self.register["applications"].append(dict(self.register["applications"][0]))
        self.write()
        errors = validate_candidate_register(self.root)
        self.assertTrue(any("Identificador de candidata duplicado" in error for error in errors))
        self.assertTrue(any("Nombre de candidata duplicado" in error for error in errors))

    def test_rejects_invalid_score_scale(self):
        self.register["scoreScale"] = {"minimum": 1, "maximum": 5}
        self.write()
        self.assertTrue(any("scoreScale" in error for error in validate_candidate_register(self.root)))

    def test_already_in_catalog_requires_matching_inventory_slug(self):
        item = self.register["applications"][0]
        item["name"] = "Existing App"
        item["status"] = "already-in-catalog"
        item["matchedInventorySlug"] = "wrong-slug"
        self.write()
        self.assertTrue(any("matchedInventorySlug" in error for error in validate_candidate_register(self.root)))

    def test_accepts_implemented_candidate_with_inventory_match_and_decimal_scores(self):
        item = self.register["applications"][0]
        item.update({
            "id": "existing-app",
            "name": "Existing App",
            "status": "implemented",
            "matchedInventorySlug": "existing-app",
            "reviewedAt": "2026-12-01",
            "reviewNotes": "Reviewed against primary sources.",
            "decisionReason": "Implemented in the application library.",
            "scores": {
                "utility": 4.5,
                "maintenance": 4.0,
                "privacy": 4.0,
                "freeTier": 5.0,
                "distinctiveness": 4.0
            }
        })
        self.write()
        self.assertEqual(validate_candidate_register(self.root), [])

    def test_implemented_candidate_below_threshold_needs_explicit_override(self):
        item = self.register["applications"][0]
        item.update({
            "id": "existing-app",
            "name": "Existing App",
            "status": "implemented",
            "matchedInventorySlug": "existing-app",
            "reviewedAt": "2026-12-01",
            "reviewNotes": "Maintenance is limited but the tool remains useful.",
            "decisionReason": "Included under the user's explicit approval.",
            "scores": {
                "utility": 4.0,
                "maintenance": 2.5,
                "privacy": 4.0,
                "freeTier": 5.0,
                "distinctiveness": 3.5
            }
        })
        self.write()
        errors = validate_candidate_register(self.root)
        self.assertTrue(any("necesita una justificación explícita" in error for error in errors))
        item["approvalOverride"] = "Explicit user approval to implement this candidate."
        self.write()
        self.assertEqual(validate_candidate_register(self.root), [])

    def test_rejects_semantic_overlap_without_editorial_notes(self):
        first = self.register["applications"][0]
        second = dict(first, id="demo-app-two", name="Demo App Two")
        first["overlapGroup"] = "same-purpose"
        first["overlapNotes"] = ""
        second["overlapGroup"] = "same-purpose"
        second["overlapNotes"] = ""
        self.register["applications"].append(second)
        self.write()
        self.assertTrue(any("overlapNotes" in error for error in validate_candidate_register(self.root)))

    def test_rejects_related_catalog_slug_that_does_not_exist(self):
        self.register["applications"][0]["relatedCatalogSlugs"] = ["missing-app"]
        self.register["applications"][0]["overlapNotes"] = "Compare against the existing tool."
        self.write()
        self.assertTrue(any("relatedCatalogSlugs" in error for error in validate_candidate_register(self.root)))

    def test_rejects_non_https_sources(self):
        self.register["applications"][0]["officialSource"] = "javascript:alert(1)"
        self.write()
        self.assertTrue(any("officialSource" in error for error in validate_candidate_register(self.root)))

    def test_rejects_partial_scores_for_pending_candidate(self):
        self.register["applications"][0]["scores"]["utility"] = 4
        self.write()
        self.assertTrue(any("puntuaciones parciales" in error for error in validate_candidate_register(self.root)))

    def test_approval_requires_complete_scores_and_thresholds(self):
        item = self.register["applications"][0]
        item["status"] = "approved"
        item["reviewedAt"] = "2026-12-01"
        item["reviewNotes"] = "Verified from primary sources."
        item["scores"] = {"utility": 5, "maintenance": 4, "privacy": 4, "freeTier": 5, "distinctiveness": 4}
        self.write()
        self.assertEqual(validate_candidate_register(self.root), [])
        item["scores"]["privacy"] = 2
        self.write()
        self.assertTrue(any("no alcanza los umbrales" in error for error in validate_candidate_register(self.root)))

    def test_weighted_score_uses_configured_weights(self):
        scores = {"utility": 5, "maintenance": 4, "privacy": 3, "freeTier": 5, "distinctiveness": 2}
        weights = {"utility": 0.25, "maintenance": 0.2, "privacy": 0.15, "freeTier": 0.25, "distinctiveness": 0.15}
        self.assertAlmostEqual(weighted_score(scores, weights), 4.05)


if __name__ == "__main__":
    unittest.main()
