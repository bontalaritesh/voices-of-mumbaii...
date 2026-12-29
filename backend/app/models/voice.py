from typing import Literal
from pydantic import BaseModel, Field

Language = Literal["hi-IN", "ta-IN", "en-IN", "mr-IN"]
Character = Literal["tea_vendor", "narrator", "station_guide"]
Scene = Literal["coastal_market", "station"]
Flag = Literal["ordered_tea"]

class StoryState(BaseModel):
    flags: list[Flag] = Field(default_factory=list, max_length=1)

class RespondRequest(BaseModel):
    turn_id: str | None = Field(default=None, min_length=8, max_length=80)
    story_mode: bool = False
    transcript: str = Field(min_length=1, max_length=500)
    character_id: Character
    scene_id: Scene
    story_state: StoryState = Field(default_factory=StoryState)
    language: Language = "hi-IN"

Action = Literal["reply", "clarify", "stop", "move", "go_to", "directions", "dog_follow", "dog_wait", "dog_find", "talk", "identify", "help", "follow_road", "ride", "exit_vehicle", "complete"]
Target = Literal["north", "south", "east", "west", "tea_stall", "station", "home", "school", "beach", "playground", "ball"]

class Dialogue(BaseModel):
    dialogue: str = Field(min_length=1, max_length=500)
    action: Action
    target: Target | None = None
    story_flags: list[Flag] = Field(default_factory=list)
    source: Literal["local", "sarvam", "mock"]
    learning: "DialogueLearning | None" = None

class DialogueLearning(BaseModel):
    understood: str = Field(min_length=1,max_length=300)
    natural: str = Field(min_length=1,max_length=300)
    explanation_ta: str = Field(min_length=1,max_length=400)

Dialogue.model_rebuild()

class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    character_id: Character
    language: Language

class AssistRequest(BaseModel):
    original_sentence: str = Field(min_length=1, max_length=1000)
    source_language: Language | Literal["auto"] = "auto"
    target_language: Language
    explanation_language: Language

class AssistResult(BaseModel):
    sentence: str
    explanation: str
    source: Literal["local", "sarvam", "mock"]

class ModelReply(BaseModel):
    dialogue: str = Field(min_length=1, max_length=500)
    action: Literal["reply", "clarify"]
