"""
Solo Leveling System — Local & Cloud Sync Server
Pure Python 3 standard library HTTP server + SQLite persistence + hardened Cloud Sync + Leaderboard.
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
import time
import urllib.error
import urllib.request
import webbrowser
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterator
from urllib.parse import parse_qs, urlparse

ROOT_DIR = Path(__file__).resolve().parent
WEB_DIR = ROOT_DIR / "web"
DEFAULT_DATA_DIR = Path(os.environ.get("SOLO_DATA_DIR") or (ROOT_DIR / "data"))
SAVE_FILE = DEFAULT_DATA_DIR / "hunter_save.json"
DB_FILE = DEFAULT_DATA_DIR / "system.db"

SYNC_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{3,24}$")
DATA_IMAGE_RE = re.compile(r"^data:image/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$")
VALID_PRESET_BADGES = frozenset(
    {
        "monarch",
        "igris",
        "beru",
        "tank",
        "iron",
        "tusk",
        "kaisel",
        "hunters",
        "white-tiger",
        "fiend",
        "knights",
        "fame",
    }
)
VOTER_CLIENT_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{4,48}$")
MAX_AVATAR_LEN = 220_000  # ~160KB base64 cap
SESSION_TTL_DAYS = 30
LOCAL_PROFILE_ID = "__local__"

DB_LOCK = threading.Lock()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def utc_now_iso() -> str:
    return utc_now().isoformat()


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def hash_passcode(passcode: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", passcode.encode("utf-8"), salt, 120_000)
    return salt.hex(), digest.hex()


def verify_passcode(passcode: str, salt_hex: str, expected_hash_hex: str) -> bool:
    _, computed = hash_passcode(passcode, salt_hex)
    return hmac.compare_digest(computed, expected_hash_hex)


def is_valid_avatar(avatar: Any) -> bool:
    if not isinstance(avatar, str):
        return False
    if avatar.startswith("preset:"):
        return avatar[7:] in VALID_PRESET_BADGES
    return len(avatar) <= MAX_AVATAR_LEN and bool(DATA_IMAGE_RE.match(avatar))


def sanitize_state(state: dict[str, Any]) -> dict[str, Any]:
    """Validate and sanitize avatar payloads, pins, & core fields before persistence."""
    cleaned = dict(state)
    avatar = cleaned.get("customAvatar")
    if avatar is not None and not is_valid_avatar(avatar):
        cleaned["customAvatar"] = None
    pin = cleaned.get("equippedPin")
    if pin is not None and (not isinstance(pin, str) or pin not in VALID_PRESET_BADGES):
        cleaned["equippedPin"] = None
    return cleaned


class LoginRateLimiter:
    """In-memory sliding-window brute-force guard for passcode login attempts."""

    def __init__(self, max_failures: int = 8, window_seconds: int = 300) -> None:
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self._failures: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def is_blocked(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            attempts = [t for t in self._failures.get(key, []) if t > cutoff]
            self._failures[key] = attempts
            return len(attempts) >= self.max_failures

    def record_failure(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            attempts = [t for t in self._failures.get(key, []) if t > cutoff]
            attempts.append(now)
            self._failures[key] = attempts

    def clear(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)


class SystemStore:
    """Thread-safe SQLite store with hashed tokens, strict profile isolation, and public leaderboard."""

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
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS leaderboard_reactions (
                    target_sync_id TEXT NOT NULL,
                    voter_key TEXT NOT NULL,
                    badge_id TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    PRIMARY KEY (target_sync_id, voter_key, badge_id)
                )
                """
            )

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
                        (
                            LOCAL_PROFILE_ID,
                            json.dumps(sanitize_state(parsed), ensure_ascii=False),
                            utc_now_iso(),
                        ),
                    )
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
        clean_state = sanitize_state(state)
        serialized = json.dumps(clean_state, ensure_ascii=False)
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

        if sync_id == LOCAL_PROFILE_ID and self.legacy_json_path is not None:
            try:
                self.legacy_json_path.parent.mkdir(parents=True, exist_ok=True)
                tmp = self.legacy_json_path.with_suffix(".json.tmp")
                tmp.write_text(json.dumps(clean_state, indent=2, ensure_ascii=False), encoding="utf-8")
                os.replace(tmp, self.legacy_json_path)
            except OSError:
                pass
        return now

    def reset_local(self) -> None:
        with DB_LOCK, self._connect() as conn:
            conn.execute("DELETE FROM profiles WHERE sync_id = ?", (LOCAL_PROFILE_ID,))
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
        raw_token = secrets.token_urlsafe(32)
        token_digest = hash_token(raw_token)
        state_json = (
            json.dumps(sanitize_state(initial_state), ensure_ascii=False)
            if isinstance(initial_state, dict)
            else None
        )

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
                (token_digest, norm_id, now),
            )
        return True, norm_id, raw_token, now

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

            raw_token = secrets.token_urlsafe(32)
            token_digest = hash_token(raw_token)
            conn.execute(
                "INSERT INTO sessions (token, sync_id, created_at) VALUES (?, ?, ?)",
                (token_digest, norm_id, utc_now_iso()),
            )

            parsed_state = None
            if row["state_json"]:
                try:
                    parsed = json.loads(row["state_json"])
                    if isinstance(parsed, dict):
                        parsed_state = parsed
                except json.JSONDecodeError:
                    parsed_state = None
            return True, norm_id, raw_token, parsed_state, row["updated_at"]

    def resolve_token(self, raw_token: str | None) -> str | None:
        if not raw_token:
            return None
        token_digest = hash_token(raw_token)
        cutoff = (utc_now() - timedelta(days=SESSION_TTL_DAYS)).isoformat()
        with DB_LOCK, self._connect() as conn:
            row = conn.execute(
                "SELECT sync_id, created_at FROM sessions WHERE token = ?",
                (token_digest,),
            ).fetchone()
            if row is None:
                return None
            if row["created_at"] < cutoff:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token_digest,))
                return None
            return row["sync_id"]

    def revoke_token(self, raw_token: str | None) -> None:
        if not raw_token:
            return
        token_digest = hash_token(raw_token)
        with DB_LOCK, self._connect() as conn:
            conn.execute("DELETE FROM sessions WHERE token = ?", (token_digest,))

    def toggle_reaction(
        self, target_sync_id: str, voter_key: str, badge_id: str
    ) -> tuple[bool, str, dict[str, Any] | None]:
        norm_target = target_sync_id.strip().lower()
        target_db_id = LOCAL_PROFILE_ID if norm_target == "local" else norm_target
        if badge_id not in VALID_PRESET_BADGES:
            return False, "Unsupported reaction badge.", None

        with DB_LOCK, self._connect() as conn:
            target_row = conn.execute(
                "SELECT sync_id FROM profiles WHERE sync_id = ?",
                (target_db_id,),
            ).fetchone()
            if target_row is None:
                return False, "Hunter not found.", None

            existing = conn.execute(
                """
                SELECT 1 FROM leaderboard_reactions
                WHERE target_sync_id = ? AND voter_key = ? AND badge_id = ?
                """,
                (target_db_id, voter_key, badge_id),
            ).fetchone()
            if existing is not None:
                conn.execute(
                    """
                    DELETE FROM leaderboard_reactions
                    WHERE target_sync_id = ? AND voter_key = ? AND badge_id = ?
                    """,
                    (target_db_id, voter_key, badge_id),
                )
                active = False
            else:
                conn.execute(
                    """
                    INSERT INTO leaderboard_reactions (target_sync_id, voter_key, badge_id, created_at)
                    VALUES (?, ?, ?, ?)
                    """,
                    (target_db_id, voter_key, badge_id, utc_now_iso()),
                )
                active = True

            rows = conn.execute(
                """
                SELECT badge_id, COUNT(*) AS cnt
                FROM leaderboard_reactions
                WHERE target_sync_id = ?
                GROUP BY badge_id
                """,
                (target_db_id,),
            ).fetchall()
            mine_rows = conn.execute(
                """
                SELECT badge_id
                FROM leaderboard_reactions
                WHERE target_sync_id = ? AND voter_key = ?
                """,
                (target_db_id, voter_key),
            ).fetchall()

        counts = {r["badge_id"]: int(r["cnt"]) for r in rows if int(r["cnt"]) > 0}
        my_list = [r["badge_id"] for r in mine_rows]
        return True, "updated", {
            "targetSyncId": "local" if target_db_id == LOCAL_PROFILE_ID else target_db_id,
            "badgeId": badge_id,
            "active": active,
            "reactions": counts,
            "myReactions": my_list,
        }

    def get_leaderboard(
        self,
        *,
        include_local: bool = False,
        limit: int = 50,
        ref_date: date | None = None,
        voter_key: str | None = None,
    ) -> list[dict[str, Any]]:
        """Return ONLY public sanitized hunter rankings with weekly, monthly, all-time EXP, pins, and reactions."""
        today = ref_date or utc_now().date()
        current_iso_year, current_iso_week, _ = today.isocalendar()
        current_month_prefix = today.strftime("%Y-%m-")

        with DB_LOCK, self._connect() as conn:
            if include_local:
                rows = conn.execute(
                    "SELECT sync_id, state_json, updated_at FROM profiles"
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT sync_id, state_json, updated_at FROM profiles WHERE sync_id != ?",
                    (LOCAL_PROFILE_ID,),
                ).fetchall()
            reaction_rows = conn.execute(
                """
                SELECT target_sync_id, badge_id, COUNT(*) AS cnt
                FROM leaderboard_reactions
                GROUP BY target_sync_id, badge_id
                """
            ).fetchall()
            my_reaction_rows = (
                conn.execute(
                    """
                    SELECT target_sync_id, badge_id
                    FROM leaderboard_reactions
                    WHERE voter_key = ?
                    """,
                    (voter_key,),
                ).fetchall()
                if voter_key
                else []
            )

        reaction_map: dict[str, dict[str, int]] = {}
        for r in reaction_rows:
            reaction_map.setdefault(r["target_sync_id"], {})[r["badge_id"]] = int(r["cnt"])
        my_reaction_map: dict[str, list[str]] = {}
        for r in my_reaction_rows:
            my_reaction_map.setdefault(r["target_sync_id"], []).append(r["badge_id"])

        entries: list[dict[str, Any]] = []
        for row in rows:
            raw_id = row["sync_id"]
            public_id = "local" if raw_id == LOCAL_PROFILE_ID else raw_id
            state: dict[str, Any] = {}
            if row["state_json"]:
                try:
                    parsed = json.loads(row["state_json"])
                    if isinstance(parsed, dict):
                        state = parsed
                except json.JSONDecodeError:
                    state = {}

            try:
                exp = max(0, int(float(state.get("exp") or 0)))
            except (TypeError, ValueError):
                exp = 0

            hunter_name = str(state.get("hunterName") or public_id.upper())[:32]
            avatar = state.get("customAvatar")
            if not is_valid_avatar(avatar):
                avatar = None
            equipped_pin = state.get("equippedPin")
            if not isinstance(equipped_pin, str) or equipped_pin not in VALID_PRESET_BADGES:
                equipped_pin = None
            shadow_archive = state.get("shadowArchive")
            bosses_slain = len(shadow_archive) if isinstance(shadow_archive, list) else 0

            weekly_exp = 0
            monthly_exp = 0
            weekly_quests = 0
            monthly_quests = 0
            daily_activity = state.get("dailyActivity")
            if isinstance(daily_activity, dict):
                for day_key, stats in daily_activity.items():
                    if not isinstance(day_key, str) or not isinstance(stats, dict):
                        continue
                    try:
                        d_obj = date.fromisoformat(day_key[:10])
                    except ValueError:
                        continue
                    try:
                        day_exp = max(0, int(float(stats.get("exp") or 0)))
                        day_quests = max(0, int(float(stats.get("quests") or 0)))
                    except (TypeError, ValueError):
                        day_exp = 0
                        day_quests = 0

                    d_iso = d_obj.isocalendar()
                    if d_iso[0] == current_iso_year and d_iso[1] == current_iso_week:
                        weekly_exp += day_exp
                        weekly_quests += day_quests
                    if day_key.startswith(current_month_prefix):
                        monthly_exp += day_exp
                        monthly_quests += day_quests

            entries.append(
                {
                    "syncId": public_id,
                    "hunterName": hunter_name,
                    "exp": exp,
                    "weeklyExp": weekly_exp,
                    "monthlyExp": monthly_exp,
                    "weeklyQuests": weekly_quests,
                    "monthlyQuests": monthly_quests,
                    "avatar": avatar,
                    "equippedPin": equipped_pin,
                    "bossesSlain": bosses_slain,
                    "reactions": reaction_map.get(raw_id, {}),
                    "myReactions": my_reaction_map.get(raw_id, []),
                    "updatedAt": row["updated_at"],
                }
            )

        entries.sort(key=lambda item: (-item["exp"], item["updatedAt"]))
        return entries[:limit]


class SystemRequestHandler(http.server.SimpleHTTPRequestHandler):
    """Serves the System PWA frontend, SQLite persistence, Cloud Sync API, and Leaderboard."""

    store: SystemStore
    rate_limiter: LoginRateLimiter
    web_dir: Path = WEB_DIR
    cloud_mode: bool = False

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(self.web_dir), **kwargs)

    def end_headers(self) -> None:
        clean_path = self.path.split("?", 1)[0]
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "same-origin")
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

    def _client_ip(self) -> str:
        forwarded = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        return forwarded or self.client_address[0]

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

    def _extract_voter_key(self, client_voter_id: str = "") -> str:
        sync_id = self.store.resolve_token(self._extract_token())
        if sync_id:
            return f"user:{sync_id}"
        if client_voter_id and VOTER_CLIENT_ID_RE.match(client_voter_id):
            return f"guest:{client_voter_id}"
        return f"ip:{self._client_ip()}"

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

        if clean_path == "/api/leaderboard":
            parsed_url = urlparse(self.path)
            qs = parse_qs(parsed_url.query)
            ref_date: date | None = None
            today_param = (qs.get("today") or [""])[0].strip()
            if today_param:
                try:
                    ref_date = date.fromisoformat(today_param[:10])
                except ValueError:
                    ref_date = None
            client_voter = (qs.get("voter") or [""])[0].strip()
            voter_key = self._extract_voter_key(client_voter)
            entries = self.store.get_leaderboard(
                include_local=self._is_localhost_client(),
                limit=50,
                ref_date=ref_date,
                voter_key=voter_key,
            )
            used_date = ref_date or utc_now().date()
            iso_yr, iso_wk, _ = used_date.isocalendar()
            self._send_json(
                200,
                {
                    "ok": True,
                    "weekLabel": f"{iso_yr}-W{iso_wk:02d}",
                    "monthLabel": used_date.strftime("%B %Y"),
                    "entries": entries,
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
            rate_key = f"{self._client_ip()}:{sync_id.strip().lower()}"
            if self.rate_limiter.is_blocked(rate_key):
                self._send_json(
                    429,
                    {"ok": False, "error": "Too many failed passcode attempts. Please wait 5 minutes."},
                )
                return

            ok, result_msg, token, state, updated_at = self.store.login_sync_profile(sync_id, passcode)
            if not ok:
                self.rate_limiter.record_failure(rate_key)
                self._send_json(401, {"ok": False, "error": result_msg})
                return

            self.rate_limiter.clear(rate_key)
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

        if clean_path == "/api/leaderboard/react":
            target_id = str(payload.get("targetSyncId") or "").strip()
            badge_id = str(payload.get("badgeId") or "").strip()
            client_voter = str(payload.get("voterId") or "").strip()
            voter_key = self._extract_voter_key(client_voter)
            ok, msg, data = self.store.toggle_reaction(target_id, voter_key, badge_id)
            if not ok or data is None:
                status = 404 if "not found" in msg.lower() else 400
                self._send_json(status, {"ok": False, "error": msg})
                return
            self._send_json(200, {"ok": True, **data})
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
    limiter = LoginRateLimiter()
    is_cloud = bool(cloud_mode) if cloud_mode is not None else bool(
        os.environ.get("SOLO_CLOUD_MODE") == "1" or os.environ.get("PORT")
    )

    class ConfiguredHandler(SystemRequestHandler):
        pass

    ConfiguredHandler.store = store
    ConfiguredHandler.rate_limiter = limiter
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
