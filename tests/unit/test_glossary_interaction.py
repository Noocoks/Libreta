"""Regression guards for delegated accessible glossary activation."""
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
        cls.delegated = cls.source[cls.source.index('document.addEventListener("keydown"', end):
                                      cls.source.index('document.addEventListener("click"', end)]

    def test_glossary_term_is_a_native_button(self):
        self.assertIn('document.createElement("button")', self.source)
        self.assertIn('term.type = "button";', self.source)
        self.assertIn('term.setAttribute("aria-expanded", "false");', self.source)

    def test_enter_is_handled_once_in_document_capture_phase(self):
        self.assertIn('document.addEventListener("keydown"', self.delegated)
        self.assertIn('event.key === "Enter"', self.delegated)
        self.assertIn('}, true);', self.delegated)
        self.assertIn('term.click();', self.delegated)
        self.assertNotIn('term.addEventListener("keydown"', self.handler)

    def test_space_activates_on_keyup_and_cleans_up_on_focusout(self):
        self.assertIn('document.addEventListener("keyup"', self.delegated)
        self.assertIn('event.key === " " || event.code === "Space"', self.delegated)
        self.assertIn('document.addEventListener("focusout"', self.delegated)
        self.assertIn('delete term.dataset.spacePressed;', self.delegated)

    def test_pointer_and_keyboard_share_one_click_activation(self):
        self.assertEqual(self.handler.count('term.addEventListener("click"'), 1)
        self.assertIn("toggleGlossaryTerm();", self.handler)
        self.assertNotIn("suppressKeyboardClick", self.source)

    def test_other_open_definitions_are_closed(self):
        self.assertIn('document.querySelectorAll(".glossary-term[aria-expanded=true]")', self.source)
        self.assertIn('other.setAttribute("aria-expanded", "false")', self.source)


if __name__ == "__main__":
    unittest.main()
