"""Regression guards for independently bound accessible glossary buttons."""
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "res" / "js" / "page.js"


class GlossaryInteractionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = SOURCE.read_text(encoding="utf-8")
        start = cls.source.index("function enhanceText(root, concepts)")
        end = cls.source.index("function initGlossary()", start)
        cls.enhancer = cls.source[start:end]
        cls.handler_start = cls.enhancer.index("function toggleGlossaryTerm()")
        cls.handler_end = cls.enhancer.index("fragment.appendChild(term);", cls.handler_start)
        cls.handler = cls.enhancer[cls.handler_start:cls.handler_end]

    def test_current_glossary_article_is_resolved_from_the_page_script_base(self):
        self.assertIn("function getCurrentDocumentPath()", self.source)
        self.assertIn('new URL("../", new URL(script.src, document.baseURI))', self.source)
        self.assertIn('currentUrl.pathname.startsWith(baseUrl.pathname)', self.source)

    def test_own_concept_and_aliases_are_excluded_before_first_occurrence_tracking(self):
        init_start = self.source.index("function initGlossary()")
        init_end = self.source.index('enhanceText(root, concepts);', init_start)
        init = self.source[init_start:init_end]
        self.assertIn('item.path.replace(', init)
        self.assertIn('!== currentPath', init)
        self.assertIn("var concepts = currentPath ? data.concepts.filter", init)
        self.assertIn("enhanceText(root, concepts);", self.source)
        self.assertNotIn("enhanceText(root, data.concepts)", init)

    def test_other_glossary_concepts_remain_available_on_the_article(self):
        self.assertIn("return !item || typeof item.path !== \"string\" ||", self.source)
        self.assertIn("item.path.replace(", self.source)
        self.assertIn("!== currentPath", self.source)

    def test_glossary_term_is_a_native_button(self):
        self.assertIn('document.createElement("button")', self.enhancer)
        self.assertIn('let term = document.createElement("button");', self.enhancer)
        self.assertIn('term.type = "button";', self.enhancer)
        self.assertIn('term.setAttribute("aria-expanded", "false");', self.enhancer)

    def test_each_match_has_its_own_lexical_button_binding(self):
        # Multiple matches in one text node must not share the final button.
        self.assertIn('let term = document.createElement("button");', self.enhancer)
        self.assertIn('term.addEventListener("click"', self.handler)
        self.assertIn("toggleGlossaryTerm();", self.handler)

    def test_keyboard_uses_native_button_activation(self):
        self.assertNotIn('term.addEventListener("keydown"', self.enhancer)
        self.assertNotIn('term.addEventListener("keyup"', self.enhancer)
        glossary_tail = self.source[self.source.index("function initGlossary()"):]
        self.assertNotIn('document.addEventListener("keydown"', glossary_tail)
        self.assertNotIn('document.addEventListener("keyup"', glossary_tail)

    def test_each_click_toggles_only_its_own_definition(self):
        self.assertIn('term.getAttribute("aria-expanded") !== "true"', self.handler)
        self.assertIn('term.setAttribute("aria-expanded", String(expanded));', self.handler)
        self.assertIn('if (other !== term) other.setAttribute("aria-expanded", "false");', self.handler)

    def test_click_handler_is_registered_once_per_button(self):
        self.assertEqual(self.handler.count('term.addEventListener("click"'), 1)


if __name__ == "__main__":
    unittest.main()
