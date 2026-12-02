"""Build a minimal subprocess environment for executing submitted code."""

import os


_WINDOWS_ENV_KEYS = (
    "PATH",
    "SYSTEMROOT",
    "COMSPEC",
    "PATHEXT",
    "WINDIR",
    "TEMP",
    "TMP",
)


def build_safe_env() -> dict[str, str]:
    """Keep only platform runtime variables and never inherit application secrets."""
    if os.name == "nt":
        parent_env = {key.upper(): value for key, value in os.environ.items()}
        return {
            key: parent_env[key]
            for key in _WINDOWS_ENV_KEYS
            if key in parent_env
        }

    return {"PATH": "/usr/local/bin:/usr/bin:/bin", "LANG": "C.UTF-8"}
