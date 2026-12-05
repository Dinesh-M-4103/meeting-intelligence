import logging
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.base import BaseHTTPMiddleware

from app.errors import AppError
from app.logging import REQUEST_ID_HEADER, get_request_id

logger = logging.getLogger(__name__)

_HTTP_ERRORS = {
    404: ("not_found", "The requested resource was not found."),
    405: ("method_not_allowed", "This method is not allowed for this address."),
}


def error_response(
    code: str, message: str, status: int, headers: dict[str, str] | None = None
) -> JSONResponse:
    """The one error shape of the API: { "error": { "code", "message" } }."""
    return JSONResponse(
        {"error": {"code": code, "message": message}},
        status_code=status,
        headers=headers,
    )


async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
    return error_response(exc.code, exc.message, exc.status)


async def handle_http_exception(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    code, message = _HTTP_ERRORS.get(exc.status_code, ("http_error", str(exc.detail)))
    return error_response(code, message, exc.status_code, headers=exc.headers)


async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0]
    field = ".".join(str(part) for part in first["loc"] if part not in ("body", "query"))
    detail = f"{field}: {first['msg']}" if field else first["msg"]
    return error_response("validation_error", f"Invalid request. {detail}", 422)


async def catch_unexpected_errors(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Turn any unhandled exception into the 500 envelope from inside the CORS middleware.

    Starlette runs the `Exception` handler outside every middleware, so a 500 made there would
    have no CORS headers and the browser would hide it behind a generic network error.
    """
    try:
        return await call_next(request)
    except Exception as exc:
        return await handle_unexpected_error(request, exc)


async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    # The stack trace goes to the log only; the client gets a generic message.
    logger.error("unhandled exception", exc_info=exc)
    request_id = get_request_id()
    headers = {REQUEST_ID_HEADER: request_id} if request_id else None
    return error_response(
        "internal_error", "Something went wrong on the server. Try again.", 500, headers
    )


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, handle_app_error)  # type: ignore[arg-type]
    app.add_exception_handler(StarletteHTTPException, handle_http_exception)  # type: ignore[arg-type]
    app.add_exception_handler(RequestValidationError, handle_validation_error)  # type: ignore[arg-type]
    app.add_exception_handler(Exception, handle_unexpected_error)
    app.add_middleware(BaseHTTPMiddleware, dispatch=catch_unexpected_errors)
