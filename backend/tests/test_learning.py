import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.config.settings import Settings
from app.main import create_app
from app.services.learning import practice_matches

class LearningTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.client=TestClient(create_app(Settings("test",Path(self.tmp.name)/"game.sqlite3",
                                                  sarvam_api_key="test")))
        self.client.__enter__()
        self.addCleanup(self.client.__exit__,None,None,None)

    @patch("app.services.sarvam.SarvamAI")
    def test_imperfect_hindi_and_local_moment(self, provider):
        r=self.client.post("/api/voice/respond",json={"turn_id":"turn-0001",
            "transcript":"Main station jaana","character_id":"tea_vendor",
            "scene_id":"coastal_market","language":"hi-IN"})
        self.assertEqual((r.json()["action"],r.json()["target"]),("go_to","station"))
        m=self.client.post("/api/learning/moment",json={"original":"Main station jaana",
            "action":"go_to","target":"station"}).json()
        self.assertEqual(m["natural"],"मुझे स्टेशन जाना है।")
        self.assertTrue(m["explanation_ta"])
        self.client.post("/api/learning/moment",json={"original":"Main station jaana",
            "action":"go_to","target":"station"})
        stats=self.client.get("/api/learning/progress").json()
        self.assertEqual(stats["communicated_intentions"],1)
        self.assertEqual(stats["new_words_encountered"],["स्टेशन"])
        provider.assert_not_called()

    def test_practice_and_progress_are_idempotent(self):
        body={"event_id":"practice-0001","phrase_id":"station","mode":"speech",
              "transcript":"Mujhe station jaana hai"}
        for _ in range(2):
            r=self.client.post("/api/learning/practice",json=body)
            self.assertTrue(r.json()["matched"])
        self.assertFalse(practice_matches("station","Don't go to the station"))
        self.assertEqual(self.client.get("/api/learning/progress").json()["practice_attempts"],1)
        body.update(event_id="practice-0002",mode="listening",answer_id="home",transcript="")
        self.assertFalse(self.client.post("/api/learning/practice",json=body).json()["matched"])
        body.update(phrase_id="unknown")
        self.assertEqual(self.client.post("/api/learning/practice",json=body).status_code,422)

    def test_word_and_chapter_tracking(self):
        r=self.client.post("/api/learning/moment",json={"original":"What is this?",
            "action":"identify","target":"ball"})
        self.assertEqual(r.json()["natural"],"यह क्या है?")
        self.assertEqual(self.client.post("/api/learning/encounter",json={"phrase_id":"bad"}).status_code,422)
        self.client.put("/api/progress",json={"checkpoint":"market","story_flags":["ordered_tea"]})
        stats=self.client.get("/api/learning/progress").json()
        self.assertIn("गेंद",stats["new_words_encountered"])
        self.assertEqual(stats["chapters_completed"],[])
        self.assertEqual(stats["difficulty"],"guided")

    def test_difficulty_adapts(self):
        store=self.client.app.state.learning
        for n in range(5):
            store.record("intent-"+str(n),{"intention":"go_to"})
        for n in range(2):
            store.record("practice-"+str(n),{"practice":"sentence"})
        self.assertEqual(self.client.get("/api/learning/progress").json()["difficulty"],"steady")

    def test_custom_practice(self):
        body={"event_id":"custom-0001","phrase_id":"custom","mode":"speech",
              "expected_sentence":"आज मौसम अच्छा है।","transcript":"आज मौसम अच्छा है"}
        self.assertTrue(self.client.post("/api/learning/practice",json=body).json()["matched"])
        body["expected_sentence"]=None
        self.assertEqual(self.client.post("/api/learning/practice",json=body).status_code,422)

if __name__=="__main__":
    unittest.main()
