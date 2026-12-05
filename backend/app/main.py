from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware

from app.api import chat, health, meetings
from app.api.errors import register_error_handlers
from app.config import Settings, get_settings
from app.logging import REQUEST_ID_HEADER, RequestContextMiddleware, configure_logging
from app.rag.pipeline import RagDeps, build_deps


def create_app(settings: Settings | None = None, deps: RagDeps | None = None) -> FastAPI:
    """Build the app. Without `deps`, the real services are created when the server starts
    (this loads the embedding model); tests pass fakes instead."""
    settings = settings or get_settings()
    configure_logging(settings.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        owns_deps = app.state.deps is None
        if owns_deps:
            app.state.deps = await run_in_threadpool(build_deps, settings)
        yield
        if owns_deps:
            app.state.deps.repo.close()

    app = FastAPI(title="Meeting Intelligence API", lifespan=lifespan)
    app.state.settings = settings
    app.state.deps = deps

    # First, so its middleware sits inside CORS and RequestContext (last added = outermost).
    register_error_handlers(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=[REQUEST_ID_HEADER],
    )
    # Added last, so it is the outermost middleware and sees every response.
    app.add_middleware(RequestContextMiddleware)

    app.include_router(health.router, prefix="/api")
    app.include_router(meetings.router, prefix="/api")
    app.include_router(chat.router, prefix="/api")
    return app


app = create_app()
