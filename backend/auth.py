"""
Simple username + password authentication.
No email, no OTP, no third-party packages — stdlib only.
Users stored in backend/users.json (auto-created).
"""
import hashlib
import json
import os
import re
import secrets
import time
from pathlib import Path

ROOT = Path(__file__).parent.parent
USERS_FILE = ROOT / "backend" / "users.json"


def load_dotenv():
    """Load key-value pairs from .env into os.environ if not already set."""
    env_file = ROOT / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


load_dotenv()

# ── helpers ───────────────────────────────────────────────────────────────────

def _users_file() -> Path:
    # Serverless deployments (e.g. Vercel) mount the code bundle read-only; store runtime users in /tmp.
    return Path("/tmp/studyflow_users.json") if os.environ.get("VERCEL") else USERS_FILE


def _load_users() -> dict:
    target = _users_file()
    if target.exists():
        try:
            return json.loads(target.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            pass
    return {}


def _save_users(users: dict) -> None:
    _users_file().write_text(json.dumps(users, indent=2), encoding="utf-8")


def _hash_password(password: str, salt: str) -> str:
    return hashlib.sha256((salt + password).encode()).hexdigest()


def _make_token() -> str:
    return secrets.token_hex(20)


USERNAME_RE = re.compile(r"^[a-z0-9_\-]{3,30}$")

# ── public API ────────────────────────────────────────────────────────────────

def register_user(username: str, password: str, name: str = "") -> dict:
    """Register a new user. Returns {ok, token, user} or {ok: False, error}."""
    username = username.strip().lower() if username else ""
    name = name.strip()[:50] if name else ""

    if not USERNAME_RE.match(username):
        return {"ok": False, "error": "Username must be 3–30 characters: letters, numbers, _ or -"}
    if len(password) < 6:
        return {"ok": False, "error": "Password must be at least 6 characters"}

    users = _load_users()
    if username in users:
        return {"ok": False, "error": "Username already taken. Please choose another."}

    salt = secrets.token_hex(16)
    users[username] = {
        "password_hash": _hash_password(password, salt),
        "salt": salt,
        "name": name,
        "created_at": time.time(),
    }
    _save_users(users)

    user = {"username": username, "name": name}
    return {"ok": True, "token": _make_token(), "user": user}


def login_user(username: str, password: str) -> dict:
    """Verify credentials. Returns {ok, token, user} or {ok: False, error}."""
    username = username.strip().lower() if username else ""

    if not username or not password:
        return {"ok": False, "error": "Username and password are required"}

    users = _load_users()
    record = users.get(username)
    if not record:
        return {"ok": False, "error": "Incorrect username or password"}

    expected = _hash_password(password, record["salt"])
    if not secrets.compare_digest(expected, record["password_hash"]):
        return {"ok": False, "error": "Incorrect username or password"}

    user = {"username": username, "name": record.get("name", "")}
    return {"ok": True, "token": _make_token(), "user": user}
