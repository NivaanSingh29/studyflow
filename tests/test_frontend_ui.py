"""Verification tests for Studyflow 1st-year presets, Team view markup, and UI consistency."""
from datetime import date, timedelta
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest

from backend.planner import export_csv, generate_plan

ROOT = Path(__file__).resolve().parents[1]
INDEX_HTML = (ROOT / "code" / "index.html").read_text(encoding="utf-8")
APP_MJS = (ROOT / "code" / "app.mjs").read_text(encoding="utf-8")
STYLES_CSS = (ROOT / "code" / "styles.css").read_text(encoding="utf-8")


class StructureParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.nav_views = []
        self.presets = []
        self.tag_stack = []
        self.unbalanced = []

    def handle_starttag(self, tag, attrs):
        attr_map = dict(attrs)
        if "id" in attr_map:
            self.ids.add(attr_map["id"])
        if tag == "a" and "data-view" in attr_map:
            self.nav_views.append(attr_map["data-view"])
        if tag == "button" and "data-preset" in attr_map:
            self.presets.append(attr_map["data-preset"])
        if tag in {"section", "nav", "footer", "aside", "main", "header", "form"}:
            self.tag_stack.append(tag)

    def handle_endtag(self, tag):
        if tag in {"section", "nav", "footer", "aside", "main", "header", "form"}:
            if not self.tag_stack or self.tag_stack[-1] != tag:
                self.unbalanced.append((tag, list(self.tag_stack)))
            else:
                self.tag_stack.pop()


class FrontendUiTests(unittest.TestCase):
    def test_views_and_nav_consistency(self):
        parser = StructureParser()
        parser.feed(INDEX_HTML)

        self.assertEqual(parser.unbalanced, [])
        self.assertEqual(parser.tag_stack, [])
        self.assertEqual(parser.nav_views, ["planner", "lab", "evaluation", "guide", "team"])
        for view in parser.nav_views:
            self.assertIn(f"{view}-view", parser.ids)

        for required_id in (
            "team-view",
            "team-grid",
            "team-roster-banner",
            "team-count-pill",
            "team-status-pill",
        ):
            self.assertIn(required_id, parser.ids)

        self.assertIn("['planner','lab','evaluation','guide','team']", APP_MJS)
        self.assertIn("repeat(5, minmax(0, 1fr))", STYLES_CSS)
        self.assertIn("#schedule-content {\n  overflow-x: auto;\n}", STYLES_CSS)
        self.assertIn("grid-template-columns: minmax(0, 1fr);", STYLES_CSS)
        self.assertIn("@media (max-width: 420px)", STYLES_CSS)
        self.assertLess(
            APP_MJS.index("addEventListener('hashchange',route)"),
            APP_MJS.index("await api('/api/prompts')"),
            "Event listeners must attach before awaiting startup network requests",
        )
        self.assertEqual(STYLES_CSS.count("{"), STYLES_CSS.count("}"))

    def test_presets_exist_in_html_and_app(self):
        parser = StructureParser()
        parser.feed(INDEX_HTML)
        self.assertEqual(parser.presets, ["firstyear", "finals", "stem", "shortfall"])
        for preset in parser.presets:
            self.assertRegex(APP_MJS, rf"\b{preset}\s*:\s*\{{")
        self.assertIn("example('firstyear')", APP_MJS)
        self.assertIn("loadExamplePreset('firstyear')", APP_MJS)

    def test_firstyear_preset_schedules_validly_and_exports_csv(self):
        expected_subjects = [
            ("calculus", "Calculus", 5, 7, "high"),
            ("ctp", "Computational Thinking and Programming", 8, 8.5, "high"),
            ("webdev", "Web Development", 11, 6.5, "medium"),
            ("digital", "Digital Design", 14, 6, "medium"),
        ]
        for sid, name, _, _, _ in expected_subjects:
            self.assertIn(f"id:'{sid}'", APP_MJS)
            self.assertIn(f"name:'{name}'", APP_MJS)

        availability = [2.5, 3, 2.5, 3, 2.5, 4.5, 4]
        base_monday = date(2026, 11, 23)
        test_starts = [base_monday + timedelta(days=offset) for offset in range(7)] + [date(2026, 12, 28)]

        last_payload = None
        last_plan = None
        for start in test_starts:
            payload = {
                "startDate": start.isoformat(),
                "availability": availability,
                "subjects": [
                    {
                        "id": sid,
                        "name": name,
                        "examDate": (start + timedelta(days=offset)).isoformat(),
                        "hours": hours,
                        "priority": priority,
                    }
                    for sid, name, offset, hours, priority in expected_subjects
                ],
            }
            res = generate_plan(payload)
            self.assertTrue(res["ok"], f"Failed for start={start}: {res.get('errors')}")
            self.assertTrue(res["validation"]["valid"])
            self.assertTrue(res["validation"]["complete"], f"Expected complete schedule for start={start}")
            self.assertEqual(res["validation"]["scheduledHours"], 28)
            last_payload, last_plan = payload, res["plan"]

        csv_text = export_csv(last_payload, last_plan)
        for _, name, _, _, _ in expected_subjects:
            self.assertIn(f'"{name}"', csv_text)

    def test_team_members_data_and_safe_links(self):
        match = re.search(r"const teamMembers\s*=\s*\[(.*?)\];", APP_MJS, re.DOTALL)
        self.assertIsNotNone(match, "teamMembers array missing in code/app.mjs")
        block = match.group(1)

        slots = re.findall(r"slot\s*:\s*(\d+)", block)
        self.assertEqual(slots, ["1", "2", "3", "4", "5"])

        expected_members = [
            ("Nivaan Singh", "S26CSEU3459", "www.linkedin.com/in/nivaansingh", "https://github.com/NivaanSingh29"),
            ("Moh Sameer Pasha", "S26CSEU3466", "www.linkedin.com/in/sameer-pasha-3a6418270", "https://github.com/0x-sxmeer"),
            ("Harpreet Kaur", "S26CSEU3447", "https://www.linkedin.com/in/harpreet-kaur-4ab20642b", "https://github.com/Harpreet151"),
            ("Mouli Nandan", "S26CSEU3463", "https://www.linkedin.com/in/mouli-nandan-3a9047444", "https://github.com/Moulinandan"),
            ("Shatakshi Raj", "S26CSEU3468", "https://www.linkedin.com/in/shatakshi-raj-373366453", "https://github.com/shatakshiii12"),
        ]
        for name, enrollment_id, linkedin, github in expected_members:
            self.assertIn(name, block)
            self.assertIn(enrollment_id, block)
            self.assertIn(linkedin, block)
            self.assertIn(github, block)

        self.assertIn("Group Leader & Creator", block)
        self.assertIn("isLeader:true", block)

        # Ensure URL normalization helper and safe external link attributes are used.
        self.assertIn("normalizeExternalUrl", APP_MJS)
        self.assertIn('rel="noopener noreferrer"', APP_MJS)
        self.assertNotIn('href="www.', INDEX_HTML)
        self.assertNotIn('href="www.', APP_MJS)


if __name__ == "__main__":
    unittest.main()
