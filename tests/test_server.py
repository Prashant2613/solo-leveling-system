import json
import re
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from server import create_server, is_existing_system_server

ROOT_DIR = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT_DIR / "web"


class TestSystemServer(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.save_path = Path(self.tmp_dir.name) / "hunter_save.json"
        self.server = create_server(host="127.0.0.1", port=0, save_path=self.save_path)
        self.port = self.server.server_address[1]
        self.base_url = f"http://127.0.0.1:{self.port}"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.tmp_dir.cleanup()

    def test_health_and_static_assets(self) -> None:
        with urllib.request.urlopen(f"{self.base_url}/api/health") as resp:
            self.assertEqual(resp.status, 200)
            data = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(data["ok"])

        for path, expected_ct in [
            ("/", "text/html"),
            ("/styles.css", "text/css"),
            ("/ranks.js", "application/javascript"),
            ("/badges.js", "application/javascript"),
            ("/figures.js", "application/javascript"),
            ("/sound.js", "application/javascript"),
            ("/app.js", "application/javascript"),
            ("/sw.js", "application/javascript"),
            ("/manifest.webmanifest", "application/manifest+json"),
            ("/assets/icon-192.png", "image/png"),
            ("/assets/icon-512.png", "image/png"),
            ("/assets/icon-maskable-512.png", "image/png"),
        ]:
            with urllib.request.urlopen(f"{self.base_url}{path}") as resp:
                self.assertEqual(resp.status, 200)
                self.assertIn(expected_ct, resp.headers.get("Content-Type", ""))

        for rank_file in [
            "E.jpg",
            "D.jpg",
            "C.jpg",
            "B.jpg",
            "A.jpg",
            "S.jpg",
            "MARSHAL.jpg",
            "GRAND_MARSHAL.jpg",
            "MONARCH_RULER.jpg",
            "ABSOLUTE_BEING.jpg",
        ]:
            with urllib.request.urlopen(f"{self.base_url}/assets/figures/{rank_file}") as resp:
                self.assertEqual(resp.status, 200)
                self.assertIn("image/jpeg", resp.headers.get("Content-Type", ""))

    def test_state_persistence_lifecycle(self) -> None:
        with urllib.request.urlopen(f"{self.base_url}/api/state") as resp:
            initial = json.loads(resp.read().decode("utf-8"))
            self.assertFalse(initial["exists"])
            self.assertIsNone(initial["state"])

        sample_state = {"hunterName": "SUNG JINWOO", "exp": 350, "streak": 2}
        req = urllib.request.Request(
            f"{self.base_url}/api/state",
            data=json.dumps({"state": sample_state}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            self.assertEqual(resp.status, 200)

        with urllib.request.urlopen(f"{self.base_url}/api/state") as resp:
            loaded = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(loaded["exists"])
            self.assertEqual(loaded["state"], sample_state)

        reset_req = urllib.request.Request(
            f"{self.base_url}/api/reset",
            data=b"{}",
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(reset_req) as resp:
            self.assertEqual(resp.status, 200)

        with urllib.request.urlopen(f"{self.base_url}/api/state") as resp:
            after_reset = json.loads(resp.read().decode("utf-8"))
            self.assertFalse(after_reset["exists"])

    def test_invalid_payload_returns_400(self) -> None:
        bad_req = urllib.request.Request(
            f"{self.base_url}/api/state",
            data=b"not-json",
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(bad_req)
        self.assertEqual(ctx.exception.code, 400)

    def test_existing_server_detection(self) -> None:
        self.assertTrue(is_existing_system_server("127.0.0.1", self.port))
        self.assertFalse(is_existing_system_server("127.0.0.1", 1))

    def test_dom_ids_and_rank_definitions_integrity(self) -> None:
        html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
        app_js = (WEB_DIR / "app.js").read_text(encoding="utf-8")
        ranks_js = (WEB_DIR / "ranks.js").read_text(encoding="utf-8")

        html_ids = set(re.findall(r'id="([^"]+)"', html))
        referenced_ids = set(re.findall(r"document\.getElementById\(['\"]([^'\"]+)['\"]\)", app_js))
        missing_ids = sorted(referenced_ids - html_ids)
        self.assertEqual(missing_ids, [], f"DOM IDs missing from index.html: {missing_ids}")

        expected_classifications = [
            "Normal, Human",
            "Elite",
            "Elite +",
            "Knight",
            "Elite Knight",
            "Commander & General",
            "National Level",
            "Grand Marshal",
            "Monarchs & Rulers",
            "The Absolute Being",
        ]
        found_classifications = re.findall(r"classification:\s*'([^']+)'", ranks_js)
        self.assertEqual(found_classifications, expected_classifications)

    def test_cloud_sync_auth_and_isolation(self) -> None:
        # 1. Register Hunter A with initial state
        reg_req = urllib.request.Request(
            f"{self.base_url}/api/sync/register",
            data=json.dumps(
                {
                    "syncId": "Jinwoo_01",
                    "passcode": "arise123",
                    "state": {"hunterName": "JINWOO", "exp": 950},
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(reg_req) as resp:
            reg_data = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(reg_data["ok"])
            self.assertEqual(reg_data["syncId"], "jinwoo_01")
            token_a = reg_data["token"]

        # Duplicate registration -> 409
        with self.assertRaises(urllib.error.HTTPError) as dup_ctx:
            urllib.request.urlopen(reg_req)
        self.assertEqual(dup_ctx.exception.code, 409)

        # Wrong passcode -> 401
        bad_login = urllib.request.Request(
            f"{self.base_url}/api/sync/login",
            data=json.dumps({"syncId": "jinwoo_01", "passcode": "wrong"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.assertRaises(urllib.error.HTTPError) as bad_ctx:
            urllib.request.urlopen(bad_login)
        self.assertEqual(bad_ctx.exception.code, 401)

        # Second device login -> receives synced state
        good_login = urllib.request.Request(
            f"{self.base_url}/api/sync/login",
            data=json.dumps({"syncId": "jinwoo_01", "passcode": "arise123"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(good_login) as resp:
            login_data = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(login_data["ok"])
            self.assertEqual(login_data["state"]["exp"], 950)
            token_phone = login_data["token"]

        # Update from phone token, read from PC token
        post_phone = urllib.request.Request(
            f"{self.base_url}/api/state",
            data=json.dumps({"state": {"hunterName": "JINWOO", "exp": 2100}}).encode("utf-8"),
            headers={"Content-Type": "application/json", "X-Sync-Token": token_phone},
            method="POST",
        )
        with urllib.request.urlopen(post_phone) as resp:
            self.assertEqual(resp.status, 200)

        get_pc = urllib.request.Request(
            f"{self.base_url}/api/state",
            headers={"X-Sync-Token": token_a},
            method="GET",
        )
        with urllib.request.urlopen(get_pc) as resp:
            pc_data = json.loads(resp.read().decode("utf-8"))
            self.assertEqual(pc_data["state"]["exp"], 2100)

        # Logout revokes token_phone
        logout_req = urllib.request.Request(
            f"{self.base_url}/api/sync/logout",
            data=b"{}",
            headers={"Content-Type": "application/json", "X-Sync-Token": token_phone},
            method="POST",
        )
        with urllib.request.urlopen(logout_req) as resp:
            self.assertEqual(resp.status, 200)

        with self.assertRaises(urllib.error.HTTPError) as revoked_ctx:
            urllib.request.urlopen(
                urllib.request.Request(
                    f"{self.base_url}/api/state",
                    headers={"X-Sync-Token": token_phone},
                    method="GET",
                )
            )
        self.assertEqual(revoked_ctx.exception.code, 401)

    def test_cloud_mode_blocks_unauthenticated_state_access(self) -> None:
        tmp_dir = tempfile.TemporaryDirectory()
        try:
            save_path = Path(tmp_dir.name) / "cloud_save.json"
            cloud_srv = create_server(host="127.0.0.1", port=0, save_path=save_path, cloud_mode=True)
            port = cloud_srv.server_address[1]
            t = threading.Thread(target=cloud_srv.serve_forever, daemon=True)
            t.start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/state") as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    self.assertTrue(data.get("requiresSyncAuth"))
                    self.assertFalse(data["exists"])

                unauth_post = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/state",
                    data=json.dumps({"state": {"exp": 999}}).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with self.assertRaises(urllib.error.HTTPError) as ctx:
                    urllib.request.urlopen(unauth_post)
                self.assertEqual(ctx.exception.code, 401)
            finally:
                cloud_srv.shutdown()
                cloud_srv.server_close()
                t.join(timeout=2)
        finally:
            tmp_dir.cleanup()

    def test_legacy_json_migration_into_sqlite(self) -> None:
        tmp_dir = tempfile.TemporaryDirectory()
        try:
            legacy_json = Path(tmp_dir.name) / "hunter_save.json"
            legacy_json.write_text(json.dumps({"hunterName": "LEGACY", "exp": 420}), encoding="utf-8")
            srv = create_server(host="127.0.0.1", port=0, save_path=legacy_json)
            port = srv.server_address[1]
            t = threading.Thread(target=srv.serve_forever, daemon=True)
            t.start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/state") as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    self.assertTrue(data["exists"])
                    self.assertEqual(data["state"]["hunterName"], "LEGACY")
                    self.assertEqual(data["state"]["exp"], 420)
            finally:
                srv.shutdown()
                srv.server_close()
                t.join(timeout=2)
        finally:
            tmp_dir.cleanup()

    def test_leaderboard_privacy_avatar_sanitization_and_rate_limit(self) -> None:
        valid_img = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA=="
        # Register User A (lower total EXP, higher weekly EXP) and User B (higher total EXP, older month activity)
        for uid, code, payload in [
            (
                "hunter_a",
                "pass1111",
                {
                    "hunterName": "ALPHA",
                    "exp": 320,
                    "customAvatar": valid_img,
                    "dailyQuests": [{"title": "SECRET"}],
                    "dailyActivity": {
                        "2026-12-26": {"quests": 3, "exp": 220},
                        "2026-12-10": {"quests": 2, "exp": 100},
                    },
                },
            ),
            (
                "hunter_b",
                "pass2222",
                {
                    "hunterName": "OMEGA",
                    "exp": 1500,
                    "customAvatar": "javascript:alert(1)",
                    "dailyActivity": {
                        "2026-12-05": {"quests": 4, "exp": 500},
                        "2026-11-20": {"quests": 5, "exp": 1000},
                    },
                },
            ),
        ]:
            req = urllib.request.Request(
                f"{self.base_url}/api/sync/register",
                data=json.dumps({"syncId": uid, "passcode": code, "state": payload}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req) as resp:
                self.assertEqual(resp.status, 200)

        with urllib.request.urlopen(f"{self.base_url}/api/leaderboard?today=2026-12-26") as resp:
            lb = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(lb["ok"])
            self.assertEqual(lb["weekLabel"], "2026-W52")
            self.assertEqual(lb["monthLabel"], "December 2026")
            self.assertGreaterEqual(len(lb["entries"]), 2)
            self.assertEqual(lb["entries"][0]["hunterName"], "OMEGA")
            self.assertEqual(lb["entries"][0]["weeklyExp"], 0)
            self.assertEqual(lb["entries"][0]["monthlyExp"], 500)
            self.assertIsNone(lb["entries"][0]["avatar"])
            self.assertEqual(lb["entries"][1]["hunterName"], "ALPHA")
            self.assertEqual(lb["entries"][1]["weeklyExp"], 220)
            self.assertEqual(lb["entries"][1]["monthlyExp"], 320)
            self.assertEqual(lb["entries"][1]["avatar"], valid_img)
            # Ensure private tasks/passcodes are NEVER returned in leaderboard
            self.assertNotIn("dailyQuests", lb["entries"][1])
            self.assertNotIn("passcode_hash", lb["entries"][1])

        # Brute-force protection: 8 failed logins trigger HTTP 429
        bad_login = urllib.request.Request(
            f"{self.base_url}/api/sync/login",
            data=json.dumps({"syncId": "hunter_a", "passcode": "badpass"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        for _ in range(8):
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(bad_login)
            self.assertEqual(ctx.exception.code, 401)
        with self.assertRaises(urllib.error.HTTPError) as limit_ctx:
            urllib.request.urlopen(bad_login)
        self.assertEqual(limit_ctx.exception.code, 429)

    def test_starter_state_has_zero_premade_tasks(self) -> None:
        app_js = (WEB_DIR / "app.js").read_text(encoding="utf-8")
        self.assertIn("dailyQuests: [],", app_js)
        self.assertIn("bossQuests: [],", app_js)

    def test_branding_onboarding_and_quest_fields(self) -> None:
        manifest_text = (WEB_DIR / "manifest.webmanifest").read_text(encoding="utf-8")
        self.assertIn("Self Leveling", manifest_text)

        index_html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="auth-gate-overlay"', index_html)
        self.assertIn('id="qm-items"', index_html)
        self.assertNotIn('id="quick-daily-stat"', index_html)
        self.assertNotIn('id="quick-boss-stat"', index_html)
        self.assertNotIn('id="qm-stat"', index_html)

        with urllib.request.urlopen(f"{self.base_url}/manifest.webmanifest") as resp:
            self.assertEqual(resp.status, 200)
            self.assertIn(b"Self Leveling", resp.read())

        with urllib.request.urlopen(f"{self.base_url}/assets/icon-192.png") as resp:
            self.assertEqual(resp.status, 200)
            self.assertTrue(resp.read().startswith(b"\x89PNG"))

        # Opening splash, Solo Leveling Status frame, Modal schedule & subset builder, and Preset face/pin pickers
        for expected_id in [
            'id="app-splash-overlay"',
            'id="status-holo-window"',
            'id="btn-add-daily"',
            'id="btn-add-boss"',
            'id="quest-modal-card"',
            'id="qm-repeat"',
            'id="qm-subsets-list"',
            'id="profile-face-presets"',
            'id="profile-pin-presets"',
            'id="gate-avatar-presets"',
        ]:
            self.assertIn(expected_id, index_html)

        # Extra quick-add write bars removed so only + ADD DAILY / + ADD BOSS remain
        for removed_id in [
            'id="quick-daily-form"',
            'id="quick-boss-form"',
            'id="quick-daily-subsets-box"',
            'id="quick-boss-subsets-box"',
        ]:
            self.assertNotIn(removed_id, index_html)

        app_js = (WEB_DIR / "app.js").read_text(encoding="utf-8")
        self.assertIn("card-corner-pin", app_js)
        self.assertIn("is-boss-theme", app_js)
        self.assertNotIn("📌", app_js)

        for feature_id in [
            'id="topbar-streak-pill"',
            'id="topbar-streak-num"',
            'id="profile-streak-showcase"',
            'id="profile-streak-emblem"',
            'id="profile-streak-days"',
            'id="completed-quest-history-list"',
            'id="btn-open-quest-history"',
            'id="shield-clear-overlay"',
            'id="shield-clear-stage"',
            'id="shield-clear-tier"',
        ]:
            self.assertIn(feature_id, index_html)

        self.assertNotIn('id="daily-streak-shield"', index_html)
        self.assertIn("completedHistory:", app_js)
        self.assertIn("renderStreakEmblemSvg", app_js)
        self.assertIn("repeat-count", app_js)
        self.assertIn("Number(Boolean(a.completedToday)) - Number(Boolean(b.completedToday))", app_js)

    def test_preset_avatar_pin_and_leaderboard_reactions(self) -> None:
        reg_req = urllib.request.Request(
            f"{self.base_url}/api/sync/register",
            data=json.dumps(
                {
                    "syncId": "igris_fan",
                    "passcode": "knight123",
                    "state": {
                        "hunterName": "IGRIS FAN",
                        "exp": 500,
                        "customAvatar": "preset:igris",
                        "equippedPin": "hunters",
                    },
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(reg_req) as resp:
            reg = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(reg["ok"])
            token = reg["token"]

        # Toggle reaction on -> active True, count 1
        react_req = urllib.request.Request(
            f"{self.base_url}/api/leaderboard/react",
            data=json.dumps({"targetSyncId": "igris_fan", "badgeId": "beru"}).encode("utf-8"),
            headers={"Content-Type": "application/json", "X-Sync-Token": token},
            method="POST",
        )
        with urllib.request.urlopen(react_req) as resp:
            reacted = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(reacted["active"])
            self.assertEqual(reacted["reactions"].get("beru"), 1)
            self.assertIn("beru", reacted["myReactions"])

        with urllib.request.urlopen(
            urllib.request.Request(
                f"{self.base_url}/api/leaderboard",
                headers={"X-Sync-Token": token},
            )
        ) as resp:
            lb = json.loads(resp.read().decode("utf-8"))
            found = next(e for e in lb["entries"] if e["syncId"] == "igris_fan")
            self.assertEqual(found["avatar"], "preset:igris")
            self.assertEqual(found["equippedPin"], "hunters")
            self.assertEqual(found["reactions"].get("beru"), 1)
            self.assertIn("beru", found["myReactions"])

        # Toggle reaction off -> active False, count gone
        with urllib.request.urlopen(react_req) as resp:
            unreacted = json.loads(resp.read().decode("utf-8"))
            self.assertFalse(unreacted["active"])
            self.assertNotIn("beru", unreacted["reactions"])

        # Invalid badge -> 400
        bad_badge = urllib.request.Request(
            f"{self.base_url}/api/leaderboard/react",
            data=json.dumps({"targetSyncId": "igris_fan", "badgeId": "not_valid"}).encode("utf-8"),
            headers={"Content-Type": "application/json", "X-Sync-Token": token},
            method="POST",
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(bad_badge)
        self.assertEqual(ctx.exception.code, 400)


if __name__ == "__main__":
    unittest.main()
