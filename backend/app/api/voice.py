import io
import wave
from typing import Annotated
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ValidationError

from app.models.voice import (Language, RespondRequest, Dialogue, SpeakRequest,
                              AssistRequest, AssistResult)
from app.services.dialogue import respond
from app.services.sarvam import ProviderFailure

router=APIRouter()

def validate_wav(data: bytes, max_seconds: int) -> float:
    try:
        with wave.open(io.BytesIO(data), "rb") as wav:
            rate, frames = wav.getframerate(), wav.getnframes()
            if wav.getcomptype()!="NONE" or wav.getsampwidth()!=2 or wav.getnchannels()!=1 or not 8000<=rate<=48000:
                raise ValueError()
            duration=frames/rate
            if duration<.2 or duration>max_seconds:
                raise ValueError()
            if len(wav.readframes(frames))!=frames*2:
                raise ValueError()
            return duration
    except (wave.Error, EOFError, ValueError, ZeroDivisionError):
        raise HTTPException(422,"Expected a complete mono 16-bit PCM WAV within the clip limit") from None

@router.get("/voice/config")
def voice_config(request: Request):
    s=request.app.state.settings
    return {"mock_mode":s.mock_mode,"configured":bool(s.sarvam_api_key),
            "max_clip_seconds":s.max_clip_seconds}

@router.post("/voice/transcribe")
def transcribe(request: Request, file: Annotated[UploadFile, File()],
               language: Annotated[Language | None, Form()] = None):
    if file.content_type not in ("audio/wav","audio/x-wav","audio/wave"):
        raise HTTPException(415,"Upload a PCM WAV file")
    limit=3_000_000
    data=file.file.read(limit+1)
    if len(data)>limit:
        raise HTTPException(413,"Audio file too large")
    settings=request.app.state.settings
    seconds=validate_wav(data,settings.max_clip_seconds)
    if settings.mock_mode:
        return {"transcript":"[MOCK] Recorded clip","language_code":language,
                "language_probability":None,"seconds":seconds,"source":"mock"}
    result=request.app.state.sarvam.transcribe(data,seconds,language)
    return {"transcript":result.transcript,"language_code":result.language_code,
            "language_probability":result.language_probability,"seconds":seconds,"source":"sarvam"}

@router.post("/voice/respond",response_model=Dialogue)
def voice_respond(req: RespondRequest, request: Request):
    if (req.character_id,req.scene_id) not in {
        ("tea_vendor","coastal_market"),("station_guide","station"),
        ("narrator","coastal_market"),("narrator","station")}:
        raise HTTPException(422,"Character is not present in this scene")
    story=request.app.state.story.load() if req.story_mode else None
    result=respond(req,request.app.state.sarvam,request.app.state.settings.mock_mode,story)
    if req.turn_id and not request.app.state.settings.mock_mode and result.source!="mock":
        events={}
        if result.action in ("reply","complete","directions"):
            events["conversation"]="exchange"
        if result.source=="local" and result.action!="clarify":
            events["intention"]=result.action
        if events:
            request.app.state.learning.record(req.turn_id,events)
    return result

@router.post("/voice/speak")
def speak(req: SpeakRequest, request: Request):
    if request.app.state.settings.mock_mode:
        return JSONResponse({"source":"mock","message":"[MOCK] No audio synthesized"})
    audio=request.app.state.sarvam.speak(req.text,req.character_id,req.language)
    return Response(audio,media_type="audio/wav",headers={"X-Voice-Mode":"sarvam"})

class Correction(BaseModel):
    sentence: str
    explanation: str

EXPLANATIONS={
    "hi-IN":"इस वाक्य को रोज़ की बातचीत में ऐसे कह सकते हैं।",
    "ta-IN":"அன்றாட உரையாடலில் இதை இவ்வாறு சொல்லலாம்.",
    "en-IN":"This is a natural way to say it in everyday conversation.",
    "mr-IN":"रोजच्या संभाषणात असे म्हणता येईल."
}

@router.post("/language/assist",response_model=AssistResult)
def assist(req: AssistRequest, request: Request):
    if request.app.state.settings.mock_mode:
        return AssistResult(sentence="[MOCK] "+req.original_sentence,
                            explanation="[MOCK] No translation generated",source="mock")
    service=request.app.state.sarvam
    if req.source_language==req.target_language:
        data=service.json_chat(
            "Correct the sentence gently in the target language. Give a short explanation in the "
            "explanation language. Return JSON with sentence and explanation only.",
            req.model_dump())
        try:
            correction=Correction.model_validate(data)
            if not correction.sentence.strip() or not correction.explanation.strip():
                raise ValueError()
        except (ValidationError,ValueError):
            raise ProviderFailure("Invalid correction response") from None
        return AssistResult(**correction.model_dump(),source="sarvam")
    sentence=service.translate(req.original_sentence,req.source_language,req.target_language)
    return AssistResult(sentence=sentence,explanation=EXPLANATIONS[req.explanation_language],source="sarvam")
