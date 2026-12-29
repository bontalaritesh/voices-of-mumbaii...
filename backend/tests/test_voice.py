import io
import json
import tempfile
import unittest
import wave
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from app.config.settings import Settings
from app.main import create_app

def wav(seconds=.5):
    output=io.BytesIO()
    with wave.open(output,"wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(16000)
        f.writeframes(b"\x00\x00"*int(16000*seconds))
    return output.getvalue()

class VoiceTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.settings=Settings("test",Path(self.temp.name)/"test.sqlite3",sarvam_api_key="test-key")
        self.app=create_app(self.settings)
        self.client=TestClient(self.app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__,None,None,None)
        self.sdk=MagicMock()
        self.patch=patch("app.services.sarvam.SarvamAI",return_value=self.sdk)
        self.factory=self.patch.start()
        self.addCleanup(self.patch.stop)

    def test_transcribe_validates_audio(self):
        self.sdk.speech_to_text.transcribe.return_value=SimpleNamespace(
            transcript="नमस्ते",language_code="hi-IN",language_probability=.9)
        r=self.client.post("/api/voice/transcribe",files={"file":("clip.wav",wav(),"audio/wav")})
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json()["transcript"],"नमस्ते")
        self.assertEqual(self.sdk.speech_to_text.transcribe.call_args.kwargs["model"],"saaras:v4")
        bad=self.client.post("/api/voice/transcribe",files={"file":("clip.wav",b"bad","audio/wav")})
        self.assertEqual(bad.status_code,422)
        long=self.client.post("/api/voice/transcribe",files={"file":("clip.wav",wav(13),"audio/wav")})
        self.assertEqual(long.status_code,422)
        self.assertEqual(self.sdk.speech_to_text.transcribe.call_count,1)

    def test_speech_cache_and_usage(self):
        import base64
        self.sdk.text_to_speech.convert.return_value=SimpleNamespace(audios=[base64.b64encode(wav()).decode()])
        body={"text":"नमस्ते","character_id":"tea_vendor","language":"hi-IN"}
        for _ in range(2):
            r=self.client.post("/api/voice/speak",json=body)
            self.assertEqual(r.headers["content-type"],"audio/wav")
            self.assertEqual(r.content,wav())
        self.assertEqual(self.sdk.text_to_speech.convert.call_count,1)
        self.assertEqual(self.sdk.text_to_speech.convert.call_args.kwargs["speaker"],"ritu_hi_customer_warm")
        summary=self.client.get("/api/usage").json()
        self.assertEqual(summary["models"]["bulbul:v4-flash"]["requests"],1)

    def test_local_actions_do_not_call_provider(self):
        r=self.client.post("/api/voice/respond",json={"transcript":"go north",
            "character_id":"tea_vendor","scene_id":"coastal_market","language":"en-IN"})
        self.assertEqual(r.json()["action"],"move")
        self.assertEqual(r.json()["target"],"north")
        self.factory.assert_not_called()
        self.assertEqual(self.client.get("/api/usage").json()["models"],{})

    def test_voice_commands_stay_local(self):
        for phrase,action,target in [
            ("Let's go home","go_to","home"),("Bruno, find the ball","dog_find","ball"),
            ("Please stop here","stop",None),("Talk to that man","talk",None),
            ("Take an auto to the station","ride","station"),("What is this?","identify",None)
        ]:
            with self.subTest(phrase=phrase):
                r=self.client.post("/api/voice/respond",json={
                    "transcript":phrase,"character_id":"tea_vendor",
                    "scene_id":"coastal_market","language":"en-IN"})
                self.assertEqual(r.status_code,200)
                self.assertEqual((r.json()["action"],r.json()["target"]),(action,target))
                self.assertEqual(r.json()["source"],"local")
        self.factory.assert_not_called()

    def test_dynamic_dialogue_validates_model(self):
        self.sdk.chat.completions_v2.return_value=SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(
                {"dialogue":"Welcome to the market.","action":"reply"})))],
            usage=SimpleNamespace(prompt_tokens=20,completion_tokens=10))
        body={"transcript":"Tell me about this neighborhood","character_id":"tea_vendor",
              "scene_id":"coastal_market","language":"en-IN"}
        r=self.client.post("/api/voice/respond",json=body)
        self.assertEqual(r.json()["source"],"sarvam")
        self.assertEqual(self.sdk.chat.completions_v2.call_args.kwargs["model"],"sarvam-105b")
        self.assertEqual(self.client.post("/api/voice/respond",json=body).status_code,200)
        self.assertEqual(self.sdk.chat.completions_v2.call_count,1)

    def test_dynamic_learning_is_optional(self):
        learning={"understood":"You asked about the market.","natural":"बाज़ार कैसा है?",
                  "explanation_ta":"‘कैसा’ என்று கேள்வி கேட்கலாம்."}
        self.sdk.chat.completions_v2.return_value=SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(
                {"dialogue":"The market is lively.","action":"reply","learning":learning})))],
            usage=SimpleNamespace(prompt_tokens=20,completion_tokens=10))
        body={"transcript":"Describe the lively market","character_id":"tea_vendor",
              "scene_id":"coastal_market","language":"en-IN"}
        self.assertEqual(self.client.post("/api/voice/respond",json=body).json()["learning"],learning)

    def test_translation_and_provider_error(self):
        self.sdk.text.translate.return_value=SimpleNamespace(translated_text="नमस्ते")
        body={"original_sentence":"Hello","source_language":"en-IN","target_language":"hi-IN",
              "explanation_language":"ta-IN"}
        r=self.client.post("/api/language/assist",json=body)
        self.assertEqual(r.json()["sentence"],"नमस्ते")
        self.assertEqual(self.sdk.text.translate.call_args.kwargs["model"],"mayura:v1")
        self.sdk.text.translate.side_effect=RuntimeError("private provider detail")
        body["original_sentence"]="Another sentence"
        r=self.client.post("/api/language/assist",json=body)
        self.assertEqual(r.status_code,502)
        self.assertNotIn("private",r.text)
        self.assertEqual(self.client.get("/api/usage").json()["models"]["mayura:v1"]["errors"],1)

    def test_mock_never_calls_provider(self):
        from dataclasses import replace
        with TestClient(create_app(replace(self.settings,mock_mode=True))) as c:
            r=c.post("/api/voice/transcribe",files={"file":("clip.wav",wav(),"audio/wav")})
            self.assertEqual(r.json()["source"],"mock")
            r=c.post("/api/voice/speak",json={"text":"Hello","character_id":"narrator","language":"en-IN"})
            self.assertEqual(r.json()["source"],"mock")
            self.assertEqual(c.get("/api/usage").json()["models"],{})
        self.factory.assert_not_called()

    def test_missing_key_and_invalid_context(self):
        from dataclasses import replace
        with TestClient(create_app(replace(self.settings,sarvam_api_key=""))) as c:
            self.assertEqual(c.post("/api/voice/speak",json={
                "text":"Hello","character_id":"narrator","language":"en-IN"}).status_code,503)
            self.assertEqual(c.post("/api/voice/respond",json={
                "transcript":"hello","character_id":"tea_vendor","scene_id":"station"}).status_code,422)

if __name__=="__main__":
    unittest.main()
