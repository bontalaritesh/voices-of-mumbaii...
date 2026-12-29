import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from app.config.settings import Settings
from app.main import create_app

class FoundationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        settings = Settings("Test game", Path(self.temp.name) / "test.sqlite3")
        self.client = TestClient(create_app(settings))
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)

    def test_health(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "status": "ok", "service": "Test game", "database": "ready"
        })

    def test_progress_round_trip(self):
        self.assertIsNone(self.client.get("/api/progress").json())
        save = {"schema_version": 1, "checkpoint": "market", "story_flags": ["met_vendor"]}
        self.assertEqual(self.client.put("/api/progress", json=save).status_code, 200)
        self.assertEqual(self.client.get("/api/progress").json(), save)

    def test_invalid_save(self):
        self.assertEqual(self.client.put("/api/progress", json={"checkpoint": ""}).status_code, 422)

if __name__ == "__main__":
    unittest.main()
