from typing import Annotated

from fastapi import APIRouter, Depends, Response, UploadFile

from app.api.deps import get_deps
from app.config import Settings
from app.errors import AppError
from app.rag import meetings
from app.rag.ingestion import ingest_meeting, load_meeting_detail
from app.rag.pipeline import RagDeps
from app.schemas import Meeting, MeetingDetail

router = APIRouter(prefix="/meetings")
Deps = Annotated[RagDeps, Depends(get_deps)]


@router.get("", response_model=list[Meeting])
def list_meetings(deps: Deps) -> list[Meeting]:
    return meetings.list_meetings(deps)


# A plain `def` route runs in FastAPI's thread pool, so embedding and Gemini calls do not
# block the event loop.
@router.post("", response_model=MeetingDetail, status_code=201)
def upload_meeting(file: UploadFile, deps: Deps) -> MeetingDetail:
    text = _read_transcript(file, deps.settings)
    return ingest_meeting(text, file.filename, deps)


@router.get("/{meeting_id}", response_model=MeetingDetail)
def get_meeting(meeting_id: str, deps: Deps) -> MeetingDetail:
    detail = load_meeting_detail(deps, meeting_id)
    if detail is None:
        raise meetings.meeting_not_found()
    return detail


@router.delete("/{meeting_id}", status_code=204)
def delete_meeting(meeting_id: str, deps: Deps) -> Response:
    meetings.delete_meeting(deps, meeting_id)
    return Response(status_code=204)


def _read_transcript(file: UploadFile, settings: Settings) -> str:
    """The upload as text, or an AppError for a wrong type, a too large file or bad encoding."""
    if not (file.filename or "").lower().endswith(".txt"):
        raise AppError(
            "unsupported_file_type", "Only .txt transcripts are supported. Choose a .txt file.", 415
        )
    too_large = AppError(
        "file_too_large",
        f"The file is larger than {settings.max_upload_mb} MB. Upload a shorter transcript.",
        413,
    )
    if file.size is not None and file.size > settings.max_upload_bytes:
        raise too_large
    data = file.file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise too_large
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError as error:
        raise AppError(
            "invalid_encoding",
            "The file is not UTF-8 text. Save it as UTF-8 and upload again.",
            422,
        ) from error
