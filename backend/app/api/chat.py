from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import get_deps
from app.rag.meetings import require_meetings
from app.rag.pipeline import RagDeps
from app.rag.qa import answer_question
from app.schemas import ChatRequest, ChatResponse

router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
def chat(body: ChatRequest, deps: Annotated[RagDeps, Depends(get_deps)]) -> ChatResponse:
    if body.meeting_ids is not None:
        require_meetings(deps, body.meeting_ids)
    return answer_question(body.question, body.meeting_ids, body.history, deps)
