"""Expected failures. FastAPI-free, so ingest/ and rag/ can raise them too."""


class AppError(Exception):
    """An expected failure. `message` is shown to the user, so say what happened and what to do."""

    def __init__(self, code: str, message: str, status: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
