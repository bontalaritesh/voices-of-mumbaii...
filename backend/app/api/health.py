from fastapi import APIRouter, Request

router = APIRouter()

@router.get("/health")
def health(request: Request) -> dict[str, str]:
    request.app.state.store.ready()
    return {"status": "ok", "service": request.app.state.settings.app_name, "database": "ready"}
