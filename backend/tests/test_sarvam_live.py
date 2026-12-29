import os
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path
from app.config.settings import get_settings
from app.services.sarvam import SarvamService
from app.services.usage import UsageStore

settings=get_settings()

@unittest.skipUnless(bool(settings.sarvam_api_key) and not settings.mock_mode and
                     os.environ.get("RUN_SARVAM_LIVE_TESTS")=="1",
                     "Requires live key, MOCK_MODE=false and RUN_SARVAM_LIVE_TESTS=1")
class LiveSarvamTest(unittest.TestCase):
    def test_real_models(self):
        # This opt-in test makes four billable provider requests.
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"usage.sqlite3"
            store=UsageStore(path)
            store.initialize()
            service=SarvamService(replace(settings,database_path=path),store)
            audio=service.speak("नमस्ते","narrator","hi-IN")
            self.assertTrue(audio.startswith(b"RIFF"))
            transcript=service.transcribe(audio,1.0,"hi-IN")
            self.assertTrue(transcript.transcript.strip())
            translated=service.translate("Hello","en-IN","hi-IN")
            self.assertTrue(translated.strip())
            reply=service.json_chat("Return JSON with a short dialogue field.",{"message":"Hello"})
            self.assertTrue(reply.get("dialogue"))
