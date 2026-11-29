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

    def test_enter_activates_on_keydown_and_suppresses_native_duplicate(self):
        self.assertIn('term.addEventListener("keydown"', self.handler)
        self.assertIn('event.key === "Enter"', self.handler)
        self.assertIn("event.preventDefault();", self.handler)
        self.assertIn("toggleGlossaryTerm();", self.handler)

    def test_space_activates_on_keyup_and_suppresses_native_duplicate(self):
        self.assertIn('term.addEventListener("keyup"', self.handler)
        self.assertIn('event.key === " " || event.code === "Space"', self.handler)
        self.assertIn('event.key !== " " && event.code !== "Space"', self.handler)

    def test_pointer_click_remains_supported_and_contained(self):
        self.assertIn('term.addEventListener("click"', self.handler)
        self.assertIn("event.stopPropagation();", self.handler)
        self.assertIn('term.setAttribute("aria-expanded", String(expanded));', self.handler)

    def test_each_activation_path_is_registered_once(self):
        for event_name in ("click", "keydown", "keyup"):
            self.assertEqual(
                self.handler.count(f'term.addEventListener("{event_name}"'),
                1,
                f"Expected exactly one {event_name} listener",
            )


if __name__ == "__main__":
    unittest.main()
