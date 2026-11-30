"""Tests for app.py CLI host/port defaults across local and hosted (Render) environments."""
import os
import unittest
from unittest.mock import patch

import app


class AppEntryTests(unittest.TestCase):
    def test_default_host_local_vs_hosted(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(app.default_host(), "127.0.0.1")

        with patch.dict(os.environ, {"PORT": "10000"}, clear=True):
            self.assertEqual(app.default_host(), "0.0.0.0")

        with patch.dict(os.environ, {"RENDER": "true"}, clear=True):
            self.assertEqual(app.default_host(), "0.0.0.0")

        with patch.dict(os.environ, {"PORT": "10000", "HOST": "127.0.0.1"}, clear=True):
            self.assertEqual(app.default_host(), "127.0.0.1")


if __name__ == "__main__":
    unittest.main()
