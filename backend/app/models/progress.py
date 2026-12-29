from pydantic import BaseModel, Field

class Progress(BaseModel):
    schema_version: int = Field(default=1, ge=1, le=1)
    checkpoint: str = Field(default="start", min_length=1, max_length=80)
    story_flags: list[str] = Field(default_factory=list, max_length=100)
