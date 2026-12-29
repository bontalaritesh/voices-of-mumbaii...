from typing import Literal
from pydantic import BaseModel, Field
from app.models.voice import Action, Target

Difficulty = Literal["guided", "steady", "independent"]

class MomentRequest(BaseModel):
    original: str = Field(min_length=1, max_length=500)
    action: Action
    target: Target | None = None

class LearningMoment(BaseModel):
    phrase_id: str
    category: str
    original: str
    understood: str
    natural: str
    explanation_ta: str
    meaning_en: str

class PracticeRequest(BaseModel):
    event_id: str = Field(min_length=8, max_length=80)
    phrase_id: str = Field(min_length=1, max_length=80)
    mode: Literal["speech", "sentence", "listening"] = "sentence"
    transcript: str = Field(default="", max_length=500)
    answer_id: str | None = Field(default=None, max_length=80)
    expected_sentence: str | None = Field(default=None, max_length=300)

class LearningStats(BaseModel):
    conversations_completed: int
    new_words_encountered: list[str]
    practice_attempts: int
    communicated_intentions: int
    chapters_completed: list[str]
    difficulty: Difficulty
