"""Regression guards for deterministic accessible glossary activation."""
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

    def test_enter_and_space_have_explicit_single_activation_paths(self):
        self.assertIn('term.addEventListener("keydown"', self.handler)
        self.assertIn('event.key === "Enter"', self.handler)
        self.assertIn('term.addEventListener("keyup"', self.handler)
        self.assertIn('event.key === " " || event.code === "Space"', self.handler)
        self.assertIn("spacePressed = false;", self.handler)
        self.assertIn('term.addEventListener("blur"', self.handler)

    def test_synthesized_keyboard_click_is_consumed_but_pointer_click_is_not(self):
        self.assertIn("suppressKeyboardClick && event.detail === 0", self.handler)
        self.assertIn('term.addEventListener("pointerdown"', self.handler)
        self.assertIn('term.addEventListener("click"', self.handler)
        self.assertIn("toggleGlossaryTerm();", self.handler)

    def test_exactly_one_listener_per_activation_event(self):
        for event_name in ("click", "keydown", "keyup", "blur", "pointerdown"):
            self.assertEqual(
                self.handler.count(f'term.addEventListener("{event_name}"'),
                1,
                f"Expected exactly one {event_name} listener",
            )


if __name__ == "__main__":
    unittest.main()
