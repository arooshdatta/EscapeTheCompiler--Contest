"""FastAPI application: middleware, routers, health.

Run it with:
    uvicorn app.main:app --reload --port 8000
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from collections import defaultdict, deque
import threading
import time

from app.clock import utcnow
from app.config import get_settings
from app.deps import get_repository
from app.errors import install_error_handler
from app.routers import admin, auth, game, leaderboard, rooms, teams

DESCRIPTION = """
The backend for Escape the Compiler: five coding rooms, a 90-minute clock,
hidden tests and a shared leaderboard.

Most endpoints need a team token from `POST /api/auth/login`.
"""

AUTH_REQUESTS_PER_MINUTE_PER_IP = 100
_auth_request_times: dict[str, deque[float]] = defaultdict(deque)
_auth_rate_lock = threading.Lock()


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="Escape the Compiler API",
        version="1.0.0",
        description=DESCRIPTION,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    install_error_handler(app)

    @app.middleware("http")
    async def limit_auth_by_ip(request, call_next):
        if not request.url.path.startswith("/api/auth/"):
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        with _auth_rate_lock:
            attempts = _auth_request_times[client_ip]
            while attempts and now - attempts[0] >= 60:
                attempts.popleft()
            if len(attempts) >= AUTH_REQUESTS_PER_MINUTE_PER_IP:
                retry_after = max(1, int(60 - (now - attempts[0])))
                return JSONResponse(
                    status_code=429,
                    content={
                        "code": "auth_rate_limited",
                        "message": "Too many sign-in requests. Please try again shortly.",
                    },
                    headers={"Retry-After": str(retry_after)},
                )
            attempts.append(now)
        return await call_next(request)

    for module in (auth, rooms, game, leaderboard, teams, admin):
        app.include_router(module.router)

    @app.get("/", include_in_schema=False)
    def index() -> dict:
        return {"name": "Escape the Compiler API", "docs": "/docs", "health": "/api/health"}

    @app.get("/api/health", tags=["ops"])
    def health():
        try:
            repo = get_repository()
            event = repo.get_active_event()
            return {
                "status": "ok",
                "repository": type(repo).__name__,
                "active_event": event.slug if event else None,
                "time": utcnow().isoformat(),
            }
        except Exception as exc:  # a misconfigured backend should say so loudly
            return JSONResponse(
                status_code=503,
                content={"status": "degraded", "message": str(exc)[:300]},
            )

    return app


app = create_app()
