from fastapi import APIRouter, Request, Response

from app.schemas import HealthResponse

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def health(request: Request, response: Response) -> HealthResponse:
    """200 when the model is loaded and the database answers, 503 (status "degraded") if not."""
    deps = request.app.state.deps
    db_reachable = deps is not None and deps.repo.ping()
    model_loaded = deps is not None and deps.embedder.loaded
    ready = db_reachable and model_loaded
    if not ready:
        response.status_code = 503
    return HealthResponse(
        status="ok" if ready else "degraded", model_loaded=model_loaded, db_reachable=db_reachable
    )
