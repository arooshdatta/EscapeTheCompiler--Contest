"""Self-hosted execution client with bounded concurrency and resource contract."""

import asyncio
import logging

import httpx

from app.config import get_settings
from app.content.rooms import Room
from app.services.js_runner import RunResult, _fatal
from app.services.code_runner import compare_results

logger = logging.getLogger(__name__)
RUNNER_SEMAPHORE = asyncio.Semaphore(4)
_semaphore_limit = 4
CPU_TIMEOUT_SECONDS = 2
MEMORY_LIMIT_MB = 128
OUTPUT_LIMIT_BYTES = 64 * 1024
RUNNER_TIMEOUT_SECONDS = 5


def _runner_semaphore(limit: int) -> asyncio.Semaphore:
    global RUNNER_SEMAPHORE, _semaphore_limit
    if limit != _semaphore_limit:
        RUNNER_SEMAPHORE = asyncio.Semaphore(limit)
        _semaphore_limit = limit
    return RUNNER_SEMAPHORE


async def execute(code: str, room: Room, language: str, team_id: str) -> RunResult:
    settings = get_settings()
    async with _runner_semaphore(settings.max_concurrent_runs):
        worker = asyncio.create_task(_execute(code, room, language, team_id, settings))
        try:
            return await asyncio.shield(worker)
        except asyncio.CancelledError:
            # Keep this slot occupied until a running thread or remote request
            # has finished, even if the client disconnects mid-run.
            try:
                await worker
            finally:
                raise


async def _execute(code: str, room: Room, language: str, team_id: str, settings) -> RunResult:
    try:
        if settings.runner_mode == "local":
            from app.services.code_runner import run_local_tests
            return await asyncio.to_thread(run_local_tests, code, room, language)
        if not settings.runner_url:
            raise RuntimeError("RUNNER_URL is required when RUNNER_MODE=remote")
        normalized_language = {"py": "python", "js": "javascript", "c++": "cpp", "cplusplus": "cpp"}.get(language.lower(), language.lower())
        payload = {
            "code": code,
            "language": normalized_language,
            "room_id": room.id,
            "entrypoint": room.entrypoints.get(normalized_language, room.entrypoint),
            "tests": [{"args": test.args} for test in room.tests],
            "limits": {
                "cpu_timeout_seconds_per_test": CPU_TIMEOUT_SECONDS,
                "memory_limit_mb": MEMORY_LIMIT_MB,
                "output_limit_bytes": OUTPUT_LIMIT_BYTES,
            },
        }
        async with httpx.AsyncClient(timeout=RUNNER_TIMEOUT_SECONDS) as client:
            async with asyncio.timeout(RUNNER_TIMEOUT_SECONDS):
                async with client.stream("POST", settings.runner_url.rstrip("/") + "/run", json=payload) as response:
                    response.raise_for_status()
                    chunks: list[bytes] = []
                    size = 0
                    async for chunk in response.aiter_bytes():
                        size += len(chunk)
                        if size > OUTPUT_LIMIT_BYTES:
                            raise ValueError("runner response exceeded output limit")
                        chunks.append(chunk)
                    body = b"".join(chunks)
        result = httpx.Response(200, content=body).json()
        if result.get("fatal"):
            return _fatal(room, str(result["fatal"])[:160])
        return compare_results(room, result.get("results", []))
    except (httpx.HTTPError, ValueError, RuntimeError, TimeoutError) as exc:
        logger.exception(
            "Code execution failed team_id=%s room_id=%s language=%s",
            team_id,
            room.id,
            language,
        )
        return _fatal(room, "The code runner is not available right now.")
