"""Bound local runner process output and apply OS resource limits."""
import subprocess
import tempfile
from pathlib import Path
from typing import Sequence

from app.services.runners.limits import local_limit_kwargs

OUTPUT_LIMIT_BYTES = 64 * 1024


def run_user_process(
    args: Sequence[str],
    *,
    cwd: str,
    env: dict[str, str],
    timeout: int,
    input: str | None = None,
    memory_limit_mb: int | None = 256,
) -> subprocess.CompletedProcess[str]:
    """Capture combined stdout/stderr in a size-limited temp file."""
    with tempfile.NamedTemporaryFile(dir=cwd, delete=False) as output_file:
        output_path = Path(output_file.name)
    try:
        with output_path.open("wb") as output:
            result = subprocess.run(
                args,
                input=input,
                stdout=output,
                stderr=subprocess.STDOUT,
                text=input is not None,
                timeout=timeout,
                env=env,
                cwd=cwd,
                check=False,
                **local_limit_kwargs(
                    output_limit=OUTPUT_LIMIT_BYTES,
                    memory_limit_mb=memory_limit_mb,
                ),
            )
        output = output_path.read_bytes()[:OUTPUT_LIMIT_BYTES]
        return subprocess.CompletedProcess(
            args,
            result.returncode,
            stdout=output.decode("utf-8", errors="replace"),
            stderr="",
        )
    finally:
        output_path.unlink(missing_ok=True)
