"""Unit tests for simple username + password authentication."""
import unittest
from pathlib import Path
from backend.auth import USERS_FILE, _save_users, login_user, register_user


class AuthTests(unittest.TestCase):
    def setUp(self):
        # Clean users file before each test
        self.orig_content = USERS_FILE.read_text(encoding="utf-8") if USERS_FILE.exists() else None
        _save_users({})

    def tearDown(self):
        if self.orig_content is not None:
            USERS_FILE.write_text(self.orig_content, encoding="utf-8")
        elif USERS_FILE.exists():
            USERS_FILE.unlink()

    def test_register_and_login_success(self):
        reg = register_user("priya", "password123", "Priya Singh")
        self.assertTrue(reg["ok"])
        self.assertEqual(reg["user"]["username"], "priya")
        self.assertEqual(reg["user"]["name"], "Priya Singh")
        self.assertTrue(reg["token"])

        # Login with correct credentials
        login = login_user("priya", "password123")
        self.assertTrue(login["ok"])
        self.assertEqual(login["user"]["username"], "priya")
        self.assertEqual(login["user"]["name"], "Priya Singh")

    def test_login_wrong_password(self):
        register_user("testuser", "secretpass", "Tester")
        res = login_user("testuser", "wrongpassword")
        self.assertFalse(res["ok"])
        self.assertIn("Incorrect username or password", res["error"])

    def test_login_nonexistent_user(self):
        res = login_user("nobody", "secretpass")
        self.assertFalse(res["ok"])
        self.assertIn("Incorrect username or password", res["error"])

    def test_duplicate_username(self):
        reg1 = register_user("alex", "pass123")
        self.assertTrue(reg1["ok"])
        reg2 = register_user("alex", "otherpass")
        self.assertFalse(reg2["ok"])
        self.assertIn("already taken", reg2["error"])

    def test_validation_rules(self):
        # Username too short
        res = register_user("ab", "pass123")
        self.assertFalse(res["ok"])

        # Username with invalid characters
        res = register_user("user@name!", "pass123")
        self.assertFalse(res["ok"])

        # Password too short
        res = register_user("validuser", "12345")
        self.assertFalse(res["ok"])
        self.assertIn("at least 6", res["error"])

    def test_vercel_uses_tmp_users_file(self):
        import os
        from unittest.mock import patch
        from backend.auth import _users_file

        with patch.dict(os.environ, {"VERCEL": "1"}, clear=False):
            self.assertEqual(_users_file(), Path("/tmp/studyflow_users.json"))


if __name__ == "__main__":
    unittest.main()
