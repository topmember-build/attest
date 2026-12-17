"""Tiny: a small HTTP client used as an Attest test fixture."""
import os

RETRIES = 3
DEFAULT_TIMEOUT = 60  # seconds
MAX_PAYLOAD_BYTES = 10 * 1024 * 1024


def get_mode():
    return os.environ.get("TINY_MODE", "normal")


def fetch(url, timeout=None):
    """Fetch a URL, retrying on failure."""
    t = timeout if timeout is not None else DEFAULT_TIMEOUT
    return _request(url, t)


def _request(url, timeout):
    raise NotImplementedError


class Server:
    def __init__(self, port=8000):
        self.port = port

    def start(self):
        return f"listening on {self.port}"
