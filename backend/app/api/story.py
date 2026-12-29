from typing import Literal
from fastapi import APIRouter, Request
from pydantic import BaseModel, Field, ConfigDict

router=APIRouter(prefix="/story")

class Advance(BaseModel):
    model_config=ConfigDict(allow_inf_nan=False)
    revision: int = Field(ge=0)
    action: Literal["interact","speak","ride","dog","visit","cinematic_finished","ride_arrived","listen"]
    position: tuple[float,float]
    dog_position: tuple[float,float]
    transcript: str = Field(default="",max_length=500)

@router.get("")
def get_story(request: Request):
    return request.app.state.story.load()

@router.post("/advance")
def advance(req: Advance, request: Request):
    return request.app.state.story.advance(req)
