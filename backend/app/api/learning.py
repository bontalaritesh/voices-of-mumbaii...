from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from app.models.learning import MomentRequest, LearningMoment, PracticeRequest, LearningStats
from app.services.learning import PHRASES, MEANING_TA, moment, practice_matches
from difflib import SequenceMatcher
from app.services.learning import normalize

router=APIRouter(prefix="/learning")

class Encounter(BaseModel):
    phrase_id: str = Field(min_length=1,max_length=80)

@router.post("/moment",response_model=LearningMoment | None)
def get_moment(req: MomentRequest, request: Request):
    result=moment(req)
    if result and not request.app.state.settings.mock_mode:
        from app.services.learning import PHRASES
        if PHRASES[result.phrase_id].word_hi:
            request.app.state.learning.record("word:"+result.phrase_id,{"word":result.phrase_id})
    return result

@router.get("/library")
def library():
    return [{"id":key,"category":p.category,"natural":p.natural,"meaning_en":p.meaning_en,
             "meaning_ta":MEANING_TA.get(key,""),
             "explanation_ta":p.explanation_ta,"word_hi":p.word_hi,"word_ta":p.word_ta,
             "word_mr":p.word_mr} for key,p in PHRASES.items()]

@router.get("/progress",response_model=LearningStats)
def progress(request: Request):
    return request.app.state.learning.stats()

@router.post("/encounter")
def encounter(req: Encounter, request: Request):
    if req.phrase_id not in PHRASES or not PHRASES[req.phrase_id].word_hi:
        raise HTTPException(422,"Unknown vocabulary word")
    request.app.state.learning.record("word:"+req.phrase_id,{"word":req.phrase_id})
    return {"recorded":True}

@router.post("/practice")
def practice(req: PracticeRequest, request: Request):
    if req.phrase_id not in PHRASES and req.phrase_id!="custom":
        raise HTTPException(422,"Unknown phrase")
    if req.phrase_id=="custom" and (not req.expected_sentence or req.mode=="listening"):
        raise HTTPException(422,"A practice example is required")
    if req.mode=="listening":
        if req.answer_id not in PHRASES:
            raise HTTPException(422,"Unknown answer")
        matched=req.answer_id==req.phrase_id
    else:
        if not req.transcript.strip():
            raise HTTPException(422,"A practice sentence is required")
        if req.phrase_id=="custom":
            a,b=normalize(req.transcript).strip(" .?!।"),normalize(req.expected_sentence).strip(" .?!।")
            matched=SequenceMatcher(None,a,b).ratio()>=.65
        else:
            matched=practice_matches(req.phrase_id,req.transcript)
    request.app.state.learning.record(req.event_id,{"practice":req.mode})
    return {"matched":matched,"feedback_ta":
        "நன்றாகச் சொல்லியுள்ளீர்கள்! உங்கள் கருத்து புரிகிறது." if matched else
        "பரவாயில்லை. உதாரணத்தைக் கேட்டு மீண்டும் முயற்சி செய்யலாம்."}
