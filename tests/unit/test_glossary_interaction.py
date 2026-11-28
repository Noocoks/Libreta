"""Regression guard for native keyboard activation of glossary buttons."""
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "res" / "js" / "page.js"


class GlossaryInteractionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = SOURCE.read_text(encoding="utf-8")
        start = cls.source.index("function toggleGlossaryTerm()")
        end = cls.source.index("fragment.appendChild(term);", start)
        cls.handler = cls.source[start:end]

    def test_glossary_uses_one_native_click_activation_path(self):
        self.assertIn('term.addEventListener("click"', self.handler)
        self.assertNotIn('term.addEventListener("keydown"', self.handler)
        self.assertNotIn("event.detail === 0", self.handler)

    def test_click_handler_keeps_event_contained_and_toggles_definition(self):
        self.assertIn("event.stopPropagation();", self.handler)
        self.assertIn("toggleGlossaryTerm();", self.handler)
        self.assertIn('term.setAttribute("aria-expanded", String(expanded));', self.handler)

    def test_only_one_click_listener_is_registered_for_each_term(self):
        self.assertEqual(self.handler.count('term.addEventListener("click"'), 1)


if __name__ == "__main__":
    unittest.main()
