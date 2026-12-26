"""
Solo Leveling System — Local & Cloud Sync Server
Pure Python 3 standard library HTTP server + SQLite persistence + Cloud Sync auth.
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import http.server
import json
import mimetypes
import os
import re
import secrets
import socketserver
import sqlite3
import threading
import urllib.error
import urllib.request
import webbrowser
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

ROOT_DIR = Path(__file__).resolve().parent
WEB_DIR = ROOT_DIR / "web"
DEFAULT_DATA_DIR = Path(os.environ.get("SOLO_DATA_DIR") or (ROOT_DIR / "data"))
SAVE_FILE = DEFAULT_DATA_DIR / "hunter_save.json"
DB_FILE = DEFAULT_DATA_DIR / "system.db"

SYNC_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{3,24}$")
LOCAL_PROFILE_ID = "__local__"

DB_LOCK = threading.Lock()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_passcode(passcode: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", passcode.encode("utf-8"), salt, 120_000)
    return salt.hex(), digest.hex()


def verify_passcode(passcode: str, salt_hex: str, expected_hash_hex: str) -> bool:
    _, computed = hash_passcode(passcode, salt_hex)
    return hmac.compare_digest(computed, expected_hash_hex)


class SystemStore:
    """Thread-safe SQLite store with automatic migration from legacy hunter_save.json."""

    def __init__(self, db_path: Path, legacy_json_path: Path | None = None) -> None:
        self.db_path = db_path
        self.legacy_json_path = legacy_json_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()
        self._migrate_legacy_json()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), timeout=15)
        conn.row_factory = sqlite3.Row
        try:
            with conn:
                yield conn
        finally:
            conn.close()

    def _init_db(self) -> None:
        with DB_LOCK, self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS profiles (
                    sync_id TEXT PRIMARY KEY,
                    passcode_salt TEXT NOT NULL,
                    passcode_hash TEXT NOT NULL,
                    state_json TEXT,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    token TEXT PRIMARY KEY,
                    sync_id TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(sync_id) REFERENCES profiles(sync_id) ON DELETE CASCADE
                )
                """
            )
            conn.commit()

    def _migrate_legacy_json(self) -> None:
        if not self.legacy_json_path or not self.legacy_json_path.exists():
            return
        with DB_LOCK, self._connect() as conn:
            existing = conn.execute(
                "SELECT sync_id FROM profiles WHERE sync_id = ?", (LOCAL_PROFILE_ID,)
            ).fetchone()
            if existing is not None:
                return
            try:
                raw = self.legacy_json_path.read_text(encoding="utf-8")
                parsed = json.loads(raw)
                if isinstance(parsed, dict):
                    conn.execute(
                        """
                        INSERT INTO profiles (sync_id, passcode_salt, passcode_hash, state_json, updated_at)
                        VALUES (?, '', '', ?, ?)
                        """,
                        (LOCAL_PROFILE_ID, json.dumps(parsed, ensure_ascii=False), utc_now_iso()),
                    )
                    conn.commit()
            except (OSError, json.JSONDecodeError):
                pass

    def get_state(self, sync_id: str) -> tuple[dict[str, Any] | None, str | None]:
        with DB_LOCK, self._connect() as conn:
            row = conn.execute(
                "SELECT state_json, updated_at FROM profiles WHERE sync_id = ?",
                (sync_id,),
            ).fetchone()
            if row is None or not row["state_json"]:
                return None, None
            try:
                data = json.loads(row["state_json"])
                if isinstance(data, dict):
                    return data, row["updated_at"]
            except json.JSONDecodeError:
                return None, None
            return None, None

    def save_state(self, sync_id: str, state: dict[str, Any]) -> str:
        now = utc_now_iso()
        serialized = json.dumps(state, ensure_ascii=False)
        with DB_LOCK, self._connect() as conn:
            existing = conn.execute(
                "SELECT sync_id FROM profiles WHERE sync_id = ?",
                (sync_id,),
            ).fetchone()
            if existing is None:
                conn.execute(
                    """
                    INSERT INTO profiles (sync_id, passcode_salt, passcode_hash, state_json, updated_at)
                    VALUES (?, '', '', ?, ?)
                    """,
                    (sync_id, serialized, now),
                )
            else:
                conn.execute(
                    "UPDATE profiles SET state_json = ?, updated_at = ? WHERE sync_id = ?",
                    (serialized, now, sync_id),
                )
            conn.commit()

        # Mirror local solo profile to hunter_save.json as well for easy backup visibility
        if sync_id == LOCAL_PROFILE_ID and self.legacy_json_path is not None:
            try:
                self.legacy_json_path.parent.mkdir(parents=True, exist_ok=True)
                tmp = self.legacy_json_path.with_suffix(".json.tmp")
                tmp.write_text(json.dumps(state, indent=2, ensure_ascii=False), encoding="utf-8")
                os.replace(tmp, self.legacy_json_path)
            except OSError:
                pass
        return now

    def reset_local(self) -> None:
        with DB_LOCK, self._connect() as conn:
            conn.execute("DELETE FROM profiles WHERE sync_id = ?", (LOCAL_PROFILE_ID,))
            conn.commit()
        if self.legacy_json_path and self.legacy_json_path.exists():
            try:
                self.legacy_json_path.unlink()
            except OSError:
                pass

    def register_sync_profile(
        self, sync_id: str, passcode: str, initial_state: dict[str, Any] | None = None
    ) -> tuple[bool, str, str | None, str | None]:
        norm_id = sync_id.strip().lower()
        if not SYNC_ID_RE.match(norm_id):
            return False, "Sync ID must be 3-24 characters (letters, numbers, _ or -).", None, None
        if len(passcode) < 4 or len(passcode) > 128:
            return False, "Passcode must be between 4 and 128 characters.", None, None

        salt_hex, hash_hex = hash_passcode(passcode)
        now = utc_now_iso()
        token = secrets.token_urlsafe(32)
        state_json = json.dumps(initial_state, ensure_ascii=False) if isinstance(initial_state, dict) else None

        with DB_LOCK, self._connect() as conn:
            exists = conn.execute(
                "SELECT sync_id FROM profiles WHERE sync_id = ?", (norm_id,)
            ).fetchone()
            if exists is not None:
                return False, "Sync ID already exists. Use Sign In instead.", None, None
            conn.execute(
                """
                INSERT INTO profiles (sync_id, passcode_salt, passcode_hash, state_json, updated_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (norm_id, salt_hex, hash_hex, state_json, now),
            )
            conn.execute(
                "INSERT INTO sessions (token, sync_id, created_at) VALUES (?, ?, ?)",
                (token, norm_id, now),
            )
            conn.commit()
        return True, norm_id, token, now

    def login_sync_profile(
        self, sync_id: str, passcode: str
    ) -> tuple[bool, str, str | None, dict[str, Any] | None, str | None]:
        norm_id = sync_id.strip().lower()
        with DB_LOCK, self._connect() as conn:
            row = conn.execute(
                "SELECT sync_id, passcode_salt, passcode_hash, state_json, updated_at FROM profiles WHERE sync_id = ?",
                (norm_id,),
            ).fetchone()
            if row is None or not row["passcode_hash"]:
                return False, "Invalid Sync ID or Passcode.", None, None, None
            if not verify_passcode(passcode, row["passcode_salt"], row["passcode_hash"]):
                return False, "Invalid Sync ID or Passcode.", None, None, None

            token = secrets.token_urlsafe(32)
            conn.execute(
                "INSERT INTO sessions (token, sync_id, created_at) VALUES (?, ?, ?)",
                (token, norm_id, utc_now_iso()),
            )
            conn.commit()

            parsed_state = None
            if row["state_json"]:
                try:
                    parsed = json.loads(row["state_json"])
                    if isinstance(parsed, dict):
                        parsed_state = parsed
                except json.JSONDecodeError:
                    parsed_state = None
            return True, norm_id, token, parsed_state, row["updated_at"]

    def resolve_token(self, token: str | None) -> str | None:
        if not token:
            return None
        with DB_LOCK, self._connect() as conn:
            row = conn.execute(
                "SELECT sync_id FROM sessions WHERE token = ?",
                (token,),
            ).fetchone()
            return row["sync_id"] if row is not None else None

    def revoke_token(self, token: str | None) -> None:
        if not token:
            return
        with DB_LOCK, self._connect() as conn:
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            conn.commit()


class SystemRequestHandler(http.server.SimpleHTTPRequestHandler):
    """Serves the System PWA frontend, SQLite persistence, and Cloud Sync API."""

    store: SystemStore
    web_dir: Path = WEB_DIR
    cloud_mode: bool = False

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(self.web_dir), **kwargs)

    def end_headers(self) -> None:
        clean_path = self.path.split("?", 1)[0]
        if clean_path.startswith("/api/") or clean_path in ("/", "/index.html", "/sw.js"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format: str, *args: Any) -> None:
        pass

    def _send_json(self, status: int, body: dict[str, Any]) -> None:
        encoded = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def _extract_token(self) -> str | None:
        auth = self.headers.get("Authorization", "")
        if auth.lower().startswith("bearer "):
            return auth[7:].strip() or None
        x_token = self.headers.get("X-Sync-Token", "").strip()
        return x_token or None

    def _is_localhost_client(self) -> bool:
        if self.cloud_mode:
            return False
        host_header = (self.headers.get("Host") or "").split(":", 1)[0].strip("[]").lower()
        return host_header in ("127.0.0.1", "localhost", "::1", "")

    def _read_json_body(self) -> dict[str, Any] | None:
        content_length = int(self.headers.get("Content-Length", "0") or "0")
        if content_length <= 0 or content_length > 10 * 1024 * 1024:
            self._send_json(400, {"ok": False, "error": "Invalid payload size"})
            return None
        raw_body = self.rfile.read(content_length)
        try:
            payload = json.loads(raw_body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send_json(400, {"ok": False, "error": "Invalid JSON"})
            return None
        if not isinstance(payload, dict):
            self._send_json(400, {"ok": False, "error": "Expected JSON object"})
            return None
        return payload

    def do_GET(self) -> None:
        clean_path = self.path.split("?", 1)[0]
        if clean_path == "/api/health":
            self._send_json(
                200,
                {
                    "ok": True,
                    "system": "SOLO_LEVELING_HUD",
                    "cloudMode": not self._is_localhost_client(),
                },
            )
            return

        if clean_path == "/api/sync/me":
            token = self._extract_token()
            sync_id = self.store.resolve_token(token)
            if not sync_id:
                self._send_json(200, {"authenticated": False, "cloudMode": not self._is_localhost_client()})
                return
            _, updated_at = self.store.get_state(sync_id)
            self._send_json(
                200,
                {
                    "authenticated": True,
                    "syncId": sync_id,
                    "updatedAt": updated_at,
                    "cloudMode": not self._is_localhost_client(),
                },
            )
            return

        if clean_path == "/api/state":
            token = self._extract_token()
            if token:
                sync_id = self.store.resolve_token(token)
                if not sync_id:
                    self._send_json(401, {"ok": False, "error": "Invalid or expired sync session"})
                    return
                state, updated_at = self.store.get_state(sync_id)
                self._send_json(
                    200,
                    {
                        "exists": state is not None,
                        "state": state,
                        "updatedAt": updated_at,
                        "syncId": sync_id,
                        "cloudMode": not self._is_localhost_client(),
                    },
                )
                return

            if not self._is_localhost_client():
                self._send_json(
                    200,
                    {
                        "exists": False,
                        "state": None,
                        "requiresSyncAuth": True,
                        "cloudMode": True,
                    },
                )
                return

            state, updated_at = self.store.get_state(LOCAL_PROFILE_ID)
            self._send_json(
                200,
                {
                    "exists": state is not None,
                    "state": state,
                    "updatedAt": updated_at,
                    "syncId": None,
                    "cloudMode": False,
                },
            )
            return

        if clean_path == "/":
            self.path = "/index.html"

        super().do_GET()

    def do_POST(self) -> None:
        clean_path = self.path.split("?", 1)[0]
        payload = self._read_json_body()
        if payload is None:
            return

        if clean_path == "/api/sync/register":
            sync_id = str(payload.get("syncId") or "")
            passcode = str(payload.get("passcode") or "")
            initial_state = payload.get("state") if isinstance(payload.get("state"), dict) else None
            ok, result_msg, token, updated_at = self.store.register_sync_profile(
                sync_id, passcode, initial_state
            )
            if not ok:
                status = 409 if "already exists" in result_msg else 400
                self._send_json(status, {"ok": False, "error": result_msg})
                return
            self._send_json(
                200,
                {
                    "ok": True,
                    "syncId": result_msg,
                    "token": token,
                    "updatedAt": updated_at,
                    "hasState": initial_state is not None,
                },
            )
            return

        if clean_path == "/api/sync/login":
            sync_id = str(payload.get("syncId") or "")
            passcode = str(payload.get("passcode") or "")
            ok, result_msg, token, state, updated_at = self.store.login_sync_profile(sync_id, passcode)
            if not ok:
                self._send_json(401, {"ok": False, "error": result_msg})
                return
            self._send_json(
                200,
                {
                    "ok": True,
                    "syncId": result_msg,
                    "token": token,
                    "state": state,
                    "updatedAt": updated_at,
                },
            )
            return

        if clean_path == "/api/sync/logout":
            self.store.revoke_token(self._extract_token())
            self._send_json(200, {"ok": True})
            return

        if clean_path == "/api/state":
            if not isinstance(payload.get("state"), dict):
                self._send_json(400, {"ok": False, "error": "Expected {'state': {...}}"})
                return

            token = self._extract_token()
            if token:
                sync_id = self.store.resolve_token(token)
                if not sync_id:
                    self._send_json(401, {"ok": False, "error": "Invalid or expired sync session"})
                    return
                updated_at = self.store.save_state(sync_id, payload["state"])
                self._send_json(200, {"ok": True, "updatedAt": updated_at, "syncId": sync_id})
                return

            if not self._is_localhost_client():
                self._send_json(401, {"ok": False, "error": "Cloud Sync sign-in required"})
                return

            updated_at = self.store.save_state(LOCAL_PROFILE_ID, payload["state"])
            self._send_json(200, {"ok": True, "updatedAt": updated_at, "syncId": None})
            return

        if clean_path == "/api/reset":
            if self._extract_token() or not self._is_localhost_client():
                self._send_json(200, {"ok": True})
                return
            self.store.reset_local()
            self._send_json(200, {"ok": True})
            return

        self._send_json(404, {"ok": False, "error": "Endpoint not found"})

    def guess_type(self, path: str) -> str:
        if path.endswith(".js") or path.endswith(".mjs"):
            return "application/javascript; charset=utf-8"
        if path.endswith(".css"):
            return "text/css; charset=utf-8"
        if path.endswith(".webmanifest"):
            return "application/manifest+json; charset=utf-8"
        if path.endswith(".svg"):
            return "image/svg+xml"
        if path.endswith(".png"):
            return "image/png"
        if path.endswith(".jpg") or path.endswith(".jpeg"):
            return "image/jpeg"
        guessed, _ = mimetypes.guess_type(path)
        return guessed or "application/octet-stream"


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def create_server(
    host: str = "127.0.0.1",
    port: int = 8765,
    save_path: Path = SAVE_FILE,
    db_path: Path | None = None,
    web_dir: Path = WEB_DIR,
    cloud_mode: bool | None = None,
) -> ReusableTCPServer:
    resolved_db = db_path or save_path.with_name("system.db")
    store = SystemStore(db_path=resolved_db, legacy_json_path=save_path)
    is_cloud = bool(cloud_mode) if cloud_mode is not None else bool(
        os.environ.get("SOLO_CLOUD_MODE") == "1" or os.environ.get("PORT")
    )

    class ConfiguredHandler(SystemRequestHandler):
        pass

    ConfiguredHandler.store = store
    ConfiguredHandler.web_dir = web_dir
    ConfiguredHandler.cloud_mode = is_cloud
    return ReusableTCPServer((host, port), ConfiguredHandler)


def is_existing_system_server(host: str, port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://{host}:{port}/api/health", timeout=1.0) as resp:
            if resp.status == 200:
                payload = json.loads(resp.read().decode("utf-8"))
                return payload.get("system") == "SOLO_LEVELING_HUD"
    except (OSError, urllib.error.URLError, json.JSONDecodeError):
        return False
    return False


def main() -> None:
    env_port = os.environ.get("PORT")
    default_port = int(env_port) if env_port else 8765
    default_host = os.environ.get("HOST") or ("0.0.0.0" if env_port else "127.0.0.1")

    parser = argparse.ArgumentParser(description="Solo Leveling Self-Improvement System Server")
    parser.add_argument("--host", default=default_host, help="Bind address")
    parser.add_argument("--port", type=int, default=default_port, help="Port number")
    parser.add_argument("--no-browser", action="store_true", help="Do not auto-open browser")
    args = parser.parse_args()

    try:
        server = create_server(host=args.host, port=args.port)
    except OSError:
        probe_host = "127.0.0.1" if args.host == "0.0.0.0" else args.host
        if is_existing_system_server(probe_host, args.port):
            url = f"http://{probe_host}:{args.port}"
            print(f"[SYSTEM] Solo Leveling Interface already running at {url}")
            if not args.no_browser and not env_port:
                webbrowser.open(url)
            return
        server = create_server(host=args.host, port=0)

    actual_port = server.server_address[1]
    display_host = "127.0.0.1" if args.host == "0.0.0.0" else args.host
    url = f"http://{display_host}:{actual_port}"
    print(f"[SYSTEM] Solo Leveling Interface active at {url} (bind={args.host}:{actual_port})")
    print(f"[SYSTEM] SQLite DB path: {DB_FILE}")

    if not args.no_browser and not env_port:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[SYSTEM] Shutting down Gate cleanly.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
