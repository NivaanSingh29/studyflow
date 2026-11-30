"""Unit tests for backend.ai_client helpers, doubt solver, and plan enhancer."""
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from backend.ai_client import ask_ai_doubt, enhance_study_plan, extract_json_from_text, get_ai_status
from backend.planner import generate_plan

BASE = json.loads((Path(__file__).resolve().parents[1] / "test-data/cases.json").read_text())[0]["input"]


class AiClientTests(unittest.TestCase):
    def test_extract_json_from_fenced_and_prose_text(self):
        self.assertEqual(extract_json_from_text('```json\n{"a": 1}\n```'), '{"a": 1}')
        self.assertEqual(extract_json_from_text('Here you go:\n{"days": []}\nThanks!'), '{"days": []}')

    def test_ai_status_reports_boolean_flags(self):
        status = get_ai_status()
        self.assertTrue(status["ok"])
        self.assertIsInstance(status["geminiReady"], bool)
        self.assertIsInstance(status["nvidiaReady"], bool)

    def test_ask_ai_doubt_validation_and_mocked_response(self):
        empty = ask_ai_doubt("   ", provider="gemini")
        self.assertFalse(empty["ok"])
        self.assertIn("question", empty["error"].lower())

        with patch("backend.ai_client._call_provider") as mock_call:
            mock_call.return_value = {"ok": True, "model": "Gemini 3.1 Flash Lite", "text": "**Step 1:** Focus on fundamentals."}
            res = ask_ai_doubt(
                "How should I prepare?",
                provider="gemini",
                history=[{"role": "user", "text": "Hi"}],
                study_context=BASE,
            )
            self.assertTrue(res["ok"])
            self.assertIn("Step 1", res["answer"])
            mock_call.assert_called_once()
            _, kwargs = mock_call.call_args
            self.assertIn("Studyflow workspace", kwargs["system_prompt"])

    def test_enhance_study_plan_preserves_mathematical_validity(self):
        plan = generate_plan(BASE)["plan"]
        first_day = plan["days"][0]
        first_session = first_day["sessions"][0]
        fake_ai_json = json.dumps({
            "tasks": [{
                "date": first_day["date"],
                "subjectId": first_session["subjectId"],
                "task": "Review key theorems and solve 5 past exam problems",
            }],
            "summary": "Tackle your high-priority exam first while building steady daily habits.",
            "tips": ["Start with active recall", "Take 10-min breaks every hour"],
        })

        with patch("backend.ai_client._call_provider") as mock_call:
            mock_call.return_value = {"ok": True, "model": "NVIDIA Nemotron 3.5 Lightning", "text": fake_ai_json}
            res = enhance_study_plan(BASE, plan, provider="nvidia")
            self.assertTrue(res["ok"])
            self.assertTrue(res["validation"]["valid"])
            self.assertEqual(res["source"], "ai")
            self.assertEqual(res["updatedTasks"], 1)
            self.assertEqual(res["plan"]["days"][0]["sessions"][0]["task"], "Review key theorems and solve 5 past exam problems")
            self.assertEqual(len(res["insights"]["tips"]), 2)


if __name__ == "__main__":
    unittest.main()
