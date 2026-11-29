"""Regression guards for native accessible glossary activation."""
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

    def test_glossary_term_is_a_native_button(self):
        self.assertIn('document.createElement("button")', self.source)
        self.assertIn('term.type = "button";', self.source)
        self.assertIn('term.setAttribute("aria-expanded", "false");', self.source)

    def test_keyboard_activation_is_not_reimplemented_manually(self):
        # Native buttons synthesize click for Enter and Space. Registering
        # key handlers here risks a second toggle across browser engines.
        self.assertNotIn('term.addEventListener("keydown"', self.handler)
        self.assertNotIn('term.addEventListener("keyup"', self.handler)
        self.assertNotIn("keyboardActivationPending", self.handler)
        self.assertNotIn("spaceActivationPending", self.handler)

    def test_all_activation_uses_one_contained_click_handler(self):
        self.assertEqual(self.handler.count('term.addEventListener("click"'), 1)
        self.assertIn("event.stopPropagation();", self.handler)
        self.assertIn("toggleGlossaryTerm();", self.handler)
        self.assertIn('term.setAttribute("aria-expanded", String(expanded));', self.handler)

    def test_only_one_activation_listener_is_registered(self):
        self.assertEqual(self.handler.count('term.addEventListener("click"'), 1)


if __name__ == "__main__":
    unittest.main()
