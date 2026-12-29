from collections import OrderedDict, deque
from threading import RLock
from time import monotonic
from hashlib import sha256
import base64
import json

from sarvamai import SarvamAI
from app.config.settings import Settings
from app.services.usage import UsageStore

class ProviderUnavailable(Exception):
    pass

class ProviderLimit(Exception):
    pass

class ProviderFailure(Exception):
    pass

SPEAKERS = {
    "tea_vendor": {"hi-IN":"ritu_hi_customer_warm", "ta-IN":"aravind_ta_ads",
                   "en-IN":"simran_en_customer", "mr-IN":"nilesh_mr_conversation"},
    "narrator": {"hi-IN":"shilpa_hi_narration", "ta-IN":"vijay_ta_narration",
                 "en-IN":"shubh_en_narration", "mr-IN":"ritu_mr_narration"},
    "station_guide": {"hi-IN":"aayan_hi_conversational", "ta-IN":"vijay_ta_narration",
                      "en-IN":"simran_en_conversation", "mr-IN":"nilesh_mr_conversation"},
}

class SarvamService:
    def __init__(self, settings: Settings, usage: UsageStore):
        self.settings, self.usage = settings, usage
        self._client = None
        self._lock = RLock()
        self._requests = deque()
        self._cache = OrderedDict()

    def cached(self, key, operation):
        digest = sha256(json.dumps(key, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
        with self._lock:
            item = self._cache.get(digest)
            if item and monotonic()-item[0] < 3600:
                self._cache.move_to_end(digest)
                return item[1]
            result = operation()
            self._cache[digest] = (monotonic(), result)
            self._cache.move_to_end(digest)
            while len(self._cache)>128:
                self._cache.popitem(last=False)
            return result

    def call(self, model, fn, seconds=0, characters=0):
        if self.settings.mock_mode:
            raise ProviderUnavailable("Mock mode cannot contact Sarvam")
        if not self.settings.sarvam_api_key:
            raise ProviderUnavailable("Sarvam key is not configured")
        with self._lock:
            now=monotonic()
            while self._requests and now-self._requests[0]>=60:
                self._requests.popleft()
            if len(self._requests)>=self.settings.requests_per_minute:
                raise ProviderLimit("Local request limit reached")
            self._requests.append(now)
            if self._client is None:
                self._client=SarvamAI(api_subscription_key=self.settings.sarvam_api_key, timeout=20.0)
        try:
            result=fn(self._client)
        except Exception as exc:
            status=getattr(exc, "status_code", None)
            code=str(status) if isinstance(status,int) else "timeout_or_provider_error"
            self.usage.record(model,False,seconds,characters,error=code)
            raise ProviderFailure("Sarvam request failed") from None
        it=ot=0
        if model=="saaras:v4":
            cost=seconds/60*.49
        elif model=="bulbul:v4-flash":
            cost=characters/1000*2
        elif model=="mayura:v1":
            cost=characters/1000*2
        else:
            usage=getattr(result,"usage",None)
            it=int(getattr(usage,"prompt_tokens",0) or 0)
            ot=int(getattr(usage,"completion_tokens",0) or 0)
            cost=(it*self.settings.chat_input_rate+ot*self.settings.chat_output_rate)/1_000_000 if usage else None
        self.usage.record(model,True,seconds,characters,it,ot,cost)
        return result

    def transcribe(self, audio: bytes, seconds: float, language: str | None):
        import io
        args={"file":("clip.wav",io.BytesIO(audio),"audio/wav"), "model":"saaras:v4",
              "mode":"codemix", "request_options":{"max_retries":0}}
        if language:
            args["language_code"]=language
        return self.call("saaras:v4",lambda c:c.speech_to_text.transcribe(**args),seconds=seconds)

    def speak(self, text, character, language):
        speaker=SPEAKERS[character][language]
        def generate():
            result=self.call("bulbul:v4-flash",lambda c:c.text_to_speech.convert(
                text=text,language_code=language,speaker=speaker,model="bulbul:v4-flash",
                output_audio_codec="wav",request_options={"max_retries":0}),characters=len(text))
            try:
                return base64.b64decode(result.audios[0],validate=True)
            except (ValueError,IndexError,TypeError):
                raise ProviderFailure("Invalid audio response") from None
        return self.cached(["speak",text,character,language],generate)

    def translate(self,text,source,target):
        def generate():
            result=self.call("mayura:v1",lambda c:c.text.translate(input=text,
                source_language_code=source,target_language_code=target,model="mayura:v1",
                mode="modern-colloquial",request_options={"max_retries":0}),characters=len(text))
            return result.translated_text
        return self.cached(["translate",text,source,target],generate)

    def json_chat(self, instruction, payload):
        def generate():
            result=self.call("sarvam-105b",lambda c:c.chat.completions_v2(
                model="sarvam-105b", messages=[
                  {"role":"system","content":instruction},
                  {"role":"user","content":json.dumps(payload,ensure_ascii=False)}],
                reasoning_effort="none",max_tokens=450,temperature=.3,
                response_format={"type":"json_object"},request_options={"max_retries":0}))
            try:
                return json.loads(result.choices[0].message.content)
            except (ValueError,AttributeError,IndexError,TypeError):
                raise ProviderFailure("Invalid dialogue response") from None
        return self.cached(["chat",instruction,payload],generate)
