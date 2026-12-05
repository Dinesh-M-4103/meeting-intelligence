from fastapi import Request

from app.errors import AppError
from app.rag.pipeline import RagDeps


def get_deps(request: Request) -> RagDeps:
    """The services created at startup. Tests pass fakes to create_app instead."""
    deps: RagDeps | None = request.app.state.deps
    if deps is None:
        raise AppError("not_ready", "The server is still starting. Try again in a moment.", 503)
    return deps
