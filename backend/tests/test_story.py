import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.config.settings import Settings
from app.main import create_app
from app.services.story_engine import CHAPTERS

class StoryTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.settings=Settings("test",Path(self.tmp.name)/"game.sqlite3",sarvam_api_key="test")
        self.client=TestClient(create_app(self.settings))
        self.client.__enter__()
        self.addCleanup(self.client.__exit__,None,None,None)

    def advance(self,state,action,position=None,transcript=""):
        at=position or state["objective"]["at"]
        return self.client.post("/api/story/advance",json={
            "revision":state["revision"],"action":action,"position":at,
            "dog_position":at,"transcript":transcript}).json()

    @patch("app.services.sarvam.SarvamAI")
    def test_sequence_and_resume(self,provider):
        state=self.client.get("/api/story").json()
        first=state
        self.assertEqual(state["chapter"],1)
        self.assertFalse(self.advance(state,"speak")["advanced"])
        self.assertFalse(self.advance(state,"interact",[100,100])["advanced"])
        answers={
          "shop":"Mujhe chai chahiye", "join":"Can I play with you?",
          "explain":"I enjoyed the beach", "coast":"How do you use the boats?",
          "location":"We are on a ship near Mumbai", "happened":"A wave damaged the ship",
          "help":"Please help me and my dog"
        }
        actions={"interact":"interact","speak":"speak","ride":"ride","ride_arrival":"ride_arrived",
                 "dog":"dog","visit":"visit","cinematic":"cinematic_finished","listen":"listen"}
        count=0
        while not state["finished"]:
            objective=state["objective"]
            if objective["kind"]=="speak":
                self.assertFalse(self.advance(state,"speak",transcript="hello")["advanced"])
            result=self.advance(state,actions[objective["kind"]],transcript=answers.get(objective["id"],""))
            self.assertTrue(result["advanced"],(objective,result))
            state=result["state"]; count+=1
        self.assertEqual(state["completed_chapters"],[c["title"] for c in CHAPTERS])
        self.assertGreater(count,8)
        self.assertFalse(self.advance(first,"interact")["advanced"])
        self.assertEqual(len(self.client.get("/api/learning/progress").json()["chapters_completed"]),8)
        with TestClient(create_app(self.settings)) as reopened:
            self.assertTrue(reopened.get("/api/story").json()["finished"])
        provider.assert_not_called()

    def test_stale_revision_and_dog_requirement(self):
        initial=self.client.get("/api/story").json()
        self.assertTrue(self.advance(initial,"interact")["advanced"])
        self.assertFalse(self.advance(initial,"interact")["advanced"])
        from app.services.story_engine import accepts
        step={"id":"inland","kind":"visit","at":[-13,0]}
        self.assertFalse(accepts(step,"visit",(-13,0),(0,0),"")[0])

if __name__=="__main__":
    unittest.main()
