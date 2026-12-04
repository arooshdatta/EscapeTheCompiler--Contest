"""Centralized error handling for FastAPI.

In FastAPI, when an endpoint raises an ApiError, this handler automatically
catches it and sends a clean JSON response back to the frontend:
{
    "code": "bad_passcode",
    "message": "Wrong event passcode."
}
"""

import logging
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger("uvicorn.error")


class ApiError(Exception):
    """Custom exception for expected business/logic errors."""

    def __init__(
        self,
        code: str,
        message: str,
        status: int = 400,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.headers = headers or {}


def install_error_handler(app: FastAPI) -> None:
    """Registers exception handlers on the FastAPI app."""

    @app.exception_handler(ApiError)
    async def _handle_api_error(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status,
            content={"code": exc.code, "message": exc.message},
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def _handle_validation_error(
        _: Request, exc: RequestValidationError
    ) -> JSONResponse:
        error = exc.errors()[0]
        location = error.get("loc", ())
        field_parts = [
            str(part)
            for part in location
            if part not in {"body", "query", "path", "header"}
        ]
        field = ".".join(field_parts) or "request"
        detail = error.get("msg", "Invalid value.")
        message = f"{field}: {detail}"
        return JSONResponse(
            status_code=422,
            content={"code": "invalid_input", "message": message, "field": field},
        )

    @app.exception_handler(Exception)
    async def _handle_unexpected_error(_: Request, exc: Exception) -> JSONResponse:
        logger.exception(f"Unhandled error in API: {exc}")
        return JSONResponse(
            status_code=500,
            content={
                "code": "internal_error",
                "message": "A server error occurred. Check the backend console logs.",
            },
        )
