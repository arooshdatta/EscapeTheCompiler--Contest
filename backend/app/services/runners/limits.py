"""POSIX process limits used by explicitly enabled local runners."""
import os


def local_limit_kwargs(output_limit: int = 64 * 1024) -> dict[str, object]:
    if os.name != "posix":
        return {}

    def apply_limits() -> None:
        import resource
        resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
        memory = 128 * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (memory, memory))
        resource.setrlimit(resource.RLIMIT_FSIZE, (output_limit, output_limit))

    return {"preexec_fn": apply_limits}
