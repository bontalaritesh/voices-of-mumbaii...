from fastapi import APIRouter, Request
from app.models.progress import Progress

router = APIRouter()

@router.get("/progress", response_model=Progress | None)
def get_progress(request: Request) -> Progress | None:
    return request.app.state.store.load()

@router.put("/progress", response_model=Progress)
def put_progress(progress: Progress, request: Request) -> Progress:
    request.app.state.store.save(progress)
    return progress
