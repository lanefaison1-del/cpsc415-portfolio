"""Build tests. Each broken profile stops the build with a message naming the entry and the rule (behavior 20),
the page and the instructions come only from the profile and the grounding rules (behavior 21), and the committed
generated files match what build.py makes now. No key needed.

    python3 -m unittest tests/test_build.py
"""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import build  # noqa: E402


def good():
    """A small profile that passes every rule. Company names are fictional."""
    return {
        "person": {"name": "Test Person", "headline": "A headline.", "education": [], "languages": ["English"],
                   "personal": [], "background": [],
                   "contact": {"email": "test@example.com", "linkedin": "https://www.linkedin.com/in/test/"}},
        "experience": [{"id": "job", "org": "Globex Aerospace", "org_description": "d", "role": "Intern",
                        "dates": "2025", "summary": "Did the work."}],
        "projects": [{"id": "proj", "name": "A project", "kind": "k", "status": "shipped", "summary": "s",
                      "links": ["https://example.com/proj"],
                      "annotation": {"what": "w", "why": "y", "breaks": "b", "learned": "l"}}],
        "skills": [{"name": "A skill", "evidence": ["job", "proj"], "proof": "Intern"}],
        "learning": [{"name": "Something", "detail": "In progress."}],
        "not_yet": [{"name": "SQL", "why": "A reason."}],
    }


class CheckRules(unittest.TestCase):
    def messages(self, profile, deny=()):
        return "\n".join(build.check(profile, list(deny)))

    def test_good_profile_passes(self):
        self.assertEqual(build.check(good()), [])

    def test_evidence_id_that_matches_nothing(self):
        p = good()
        p["skills"][0]["evidence"] = ["job", "nowhere"]
        self.assertIn("skill 'A skill': evidence id 'nowhere' matches no experience or project", self.messages(p))

    def test_skill_without_evidence(self):
        p = good()
        p["skills"][0]["evidence"] = []
        self.assertIn("skill 'A skill': no evidence", self.messages(p))

    def test_skill_without_proof(self):
        p = good()
        del p["skills"][0]["proof"]
        self.assertIn("skill 'A skill': no proof", self.messages(p))

    def test_skill_whose_evidence_does_not_say_it(self):
        """The directed energy case: the evidence ids exist, but neither entry mentions the skill (behavior 63)."""
        p = good()
        p["skills"][0].update({"name": "Directed energy", "proof": "directed energy"})
        self.assertIn("skill 'Directed energy': its proof isn't word for word in any entry it points to", self.messages(p))

    def test_proof_from_an_entry_the_skill_does_not_point_to(self):
        p = good()
        p["skills"][0]["evidence"] = ["proj"]
        self.assertIn("skill 'A skill': its proof isn't word for word", self.messages(p))

    def test_not_yet_without_reason(self):
        p = good()
        p["not_yet"][0]["why"] = "   "
        self.assertIn("not_yet 'SQL': no reason", self.messages(p))

    def test_duplicate_id(self):
        p = good()
        p["projects"][0]["id"] = "job"
        self.assertIn("id 'job': used more than once", self.messages(p))

    def test_http_url(self):
        p = good()
        p["projects"][0]["links"] = ["http://example.com/proj"]
        self.assertIn("projects[0].links[0]: 'http://example.com/proj' is not https", self.messages(p))

    def test_url_outside_links_or_contact(self):
        p = good()
        p["projects"][0]["summary"] = "See https://example.com/elsewhere for more."
        self.assertIn("projects[0].summary: URLs belong only in a project's links or in contact", self.messages(p))

    def test_empty_annotation(self):
        p = good()
        p["projects"][0]["annotation"]["learned"] = None
        self.assertIn("project 'proj': annotation 'learned' is empty", self.messages(p))

    def test_bad_status(self):
        p = good()
        p["projects"][0]["status"] = "planned"
        self.assertIn("project 'proj': status must be one of", self.messages(p))

    def test_denylisted_term_is_reported_by_number_not_by_name(self):
        p = good()
        p["experience"][0]["summary"] = "Diligence on the Acme Unmanned Systems deal."
        out = self.messages(p, ["Initech", "acme unmanned systems"])
        self.assertIn("profile: contains denylist term #2", out)
        self.assertNotIn("Acme", out)

    def test_denylist_matches_whole_words_only(self):
        p = good()
        p["experience"][0]["summary"] = "Worked near Acmeville."
        self.assertEqual(build.check(p, ["Acme"]), [])


class Instructions(unittest.TestCase):
    def test_rules_first_then_heading_then_profile(self):
        text = build.instructions(good(), "Rules.\n\n" + build.HEADING + "\n")
        rules, profile_json = text.split(build.HEADING)
        self.assertEqual(rules, "Rules.\n\n")
        self.assertEqual(json.loads(profile_json), good())

    def test_grounding_without_the_heading_stops_the_build(self):
        with self.assertRaises(build.BuildError):
            build.instructions(good(), "Rules only.\n")


class Page(unittest.TestCase):
    def test_profile_text_is_escaped(self):
        p = good()
        p["projects"][0]["summary"] = "<script>alert(1)</script>"
        page = build.render_page(p)
        self.assertNotIn("<script>alert(1)", page)
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", page)

    def test_whole_profile_shows_without_javascript(self):
        page = build.render_page(good())
        for text in ("Globex Aerospace", "A project", "What breaks?", "A skill", "SQL", "A reason.", "<noscript>"):
            self.assertIn(text, page)


class RealProfile(unittest.TestCase):
    def test_real_profile_passes_every_rule(self):
        self.assertEqual(build.check(build.load_profile(), build.load_denylist()), [])

    def test_committed_generated_files_are_current(self):
        page, prompt_js = build.build(write=False)
        self.assertEqual((ROOT / "site" / "index.html").read_text(encoding="utf-8"), page,
                         "site/index.html is stale: run python3 build.py")
        self.assertEqual((ROOT / "functions" / "api" / "_prompt.js").read_text(encoding="utf-8"), prompt_js,
                         "functions/api/_prompt.js is stale: run python3 build.py")


if __name__ == "__main__":
    unittest.main()
