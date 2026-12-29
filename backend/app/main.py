from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from app.api import health, progress, voice, usage, learning, story
from app.config.settings import Settings, get_settings
from app.services.progress_store import ProgressStore
from app.services.usage import UsageStore
from app.services.learning_store import LearningStore
from app.services.story_engine import StoryEngine
from app.services.sarvam import SarvamService, ProviderUnavailable, ProviderLimit, ProviderFailure

def create_app(settings: Settings | None = None) -> FastAPI:
    config=settings or get_settings()
    store=ProgressStore(config.database_path)
    usage_store=UsageStore(config.database_path)
    learning_store=LearningStore(config.database_path)
    story_engine=StoryEngine(config.database_path)
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        store.initialize()
        usage_store.initialize()
        learning_store.initialize()
        story_engine.initialize()
        app.state.settings=config
        app.state.store=store
        app.state.usage=usage_store
        app.state.learning=learning_store
        app.state.story=story_engine
        app.state.sarvam=SarvamService(config,usage_store)
        yield
    app=FastAPI(title=config.app_name,version="0.2.0",lifespan=lifespan)
    async def provider_error(request: Request, exc: Exception):
        code=503 if isinstance(exc,ProviderUnavailable) else 429 if isinstance(exc,ProviderLimit) else 502
        message={503:"Sarvam is not configured",429:"Local request limit reached",502:"Sarvam request failed"}[code]
        return JSONResponse({"detail":message},status_code=code)
    for error in (ProviderUnavailable,ProviderLimit,ProviderFailure):
        app.add_exception_handler(error,provider_error)
    for router in (health.router,progress.router,voice.router,usage.router,learning.router,story.router):
        app.include_router(router,prefix="/api")
    return app

app=create_app()
