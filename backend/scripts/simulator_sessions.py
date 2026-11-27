"""Private local session storage for the interactive simulator."""

from contextlib import contextmanager
import fcntl
import hashlib
import json
import os
from pathlib import Path
import stat
import tempfile


DEFAULT_STATE_DIR = Path.home() / ".local" / "state" / "mafija-simulator"
REPOSITORY = Path(__file__).resolve().parents[2]


def check_permissions(info, expected_type):
    if not expected_type(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise RuntimeError("Simulator state must be owned by you and inaccessible to other users.")


class SessionStore:
    def __init__(self, directory, base_url, code):
        directory = directory.expanduser().resolve()
        if directory == REPOSITORY or REPOSITORY in directory.parents:
            raise RuntimeError("Keep simulator session storage outside the Git repository.")
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        check_permissions(directory.stat(), stat.S_ISDIR)
        key = hashlib.sha256(f"{base_url}/{code}".encode()).hexdigest()
        self.path = directory / f"{key}.json"
        self.lock_path = directory / f"{key}.lock"

    @contextmanager
    def locked(self):
        fd = os.open(self.lock_path, os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
        try:
            check_permissions(os.fstat(fd), stat.S_ISREG)
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise RuntimeError("Another simulator is already using this room and state directory.") from None
            yield
        finally:
            os.close(fd)

    def load(self):
        try:
            fd = os.open(self.path, os.O_RDONLY | os.O_NOFOLLOW)
        except FileNotFoundError:
            return None
        with os.fdopen(fd, encoding="utf-8") as file:
            check_permissions(os.fstat(file.fileno()), stat.S_ISREG)
            try:
                state = json.load(file)
            except (ValueError, TypeError):
                raise RuntimeError("Simulator session file is invalid.") from None
        if not self.valid(state):
            raise RuntimeError("Simulator session file is invalid.")
        return state

    @staticmethod
    def valid(state):
        if not isinstance(state, dict):
            return False
        bots = state.get("bots")
        count = state.get("count")
        return (
            isinstance(state.get("roomId"), str)
            and type(count) is int and 3 <= count <= 19
            and isinstance(bots, list)
            and all(isinstance(bot, dict) and all(
                isinstance(bot.get(key), str) and bot[key] for key in ("id", "nickname", "token")
            ) for bot in bots)
            and len({bot["id"] for bot in bots}) == len(bots)
            and (state.get("pending") is None or isinstance(state.get("pending"), str))
        )

    def save(self, state):
        write_private_json(self.path, state)


def write_private_json(destination, value):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=destination.parent, mode="w", encoding="utf-8",
                                         delete=False) as file:
            temporary = Path(file.name)
            json.dump(value, file)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temporary, destination)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
