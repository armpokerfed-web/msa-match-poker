import hashlib
import hmac
import json
import re
import time
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock
from urllib.parse import urlencode

from aiohttp.test_utils import TestClient, TestServer

from bot.__main__ import screen_url
from webapp.server import create_app, verify_init_data

TOKEN = "test-token"
ROOT = Path(__file__).resolve().parents[1]


def signed_data(user_id=1, age=0):
    data = {"auth_date": str(int(time.time()) - age), "user": json.dumps({"id": user_id, "first_name": "Test"})}
    check_string = "\n".join(f"{key}={value}" for key, value in sorted(data.items()))
    secret = hmac.new(b"WebAppData", TOKEN.encode(), hashlib.sha256).digest()
    data["hash"] = hmac.new(secret, check_string.encode(), hashlib.sha256).hexdigest()
    return urlencode(data)


class AuthenticationTests(unittest.TestCase):
    def test_signed_and_invalid_data(self):
        raw = signed_data()
        self.assertEqual(verify_init_data(raw, TOKEN)["id"], 1)
        for invalid in (raw + "&user=other", raw.replace("Test", "Changed"), signed_data(age=86401), ""):
            with self.subTest(invalid=invalid), self.assertRaises((ValueError, KeyError)):
                verify_init_data(invalid, TOKEN)

    def test_screen_url_preserves_query(self):
        self.assertEqual(screen_url("https://example.com/?x=1&screen=home", "rating"),
                         "https://example.com/?x=1&screen=rating")


class StaticSiteTests(unittest.TestCase):
    def test_root_page_opens_mini_app(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('"webapp/index.html" + location.search + location.hash', html)

    def test_mini_app_assets_are_relative_and_exist(self):
        html = (ROOT / "webapp" / "index.html").read_text(encoding="utf-8")
        for path in re.findall(r'(?:href|src)="(?!https:)([^"]+)"', html):
            self.assertFalse(path.startswith("/"), path)
            self.assertTrue((ROOT / "webapp" / path).is_file(), path)

    def test_preview_lesson_titles_match_content(self):
        script = (ROOT / "webapp" / "static" / "app.js").read_text(encoding="utf-8")
        block = re.search(r"const lessonTitles = \[(.*?),\n\];", script, re.S).group(1)
        lessons = sorted((ROOT / "content" / "msa").glob("*.json"))
        self.assertEqual(json.loads(f"[{block}]"),
                         [json.loads(path.read_text(encoding="utf-8"))["title"] for path in lessons])


class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.pool = MagicMock()
        self.pool.fetchrow = AsyncMock(return_value={"role": "player"})
        self.connection = MagicMock()
        self.connection.execute = AsyncMock()
        self.connection.fetchval = AsyncMock(return_value=4)
        self.pool.acquire.return_value.__aenter__.return_value = self.connection
        self.client = TestClient(TestServer(create_app(self.pool, TOKEN, {2})))
        await self.client.start_server()

    async def asyncTearDown(self):
        await self.client.close()

    async def test_admin_requires_role_and_logs_access(self):
        response = await self.client.get("/api/admin", headers={"X-Telegram-Init-Data": signed_data(1)})
        self.assertEqual(response.status, 403)
        self.connection.execute.assert_not_awaited()
        response = await self.client.get("/api/admin", headers={"X-Telegram-Init-Data": signed_data(2)})
        self.assertEqual(response.status, 200)
        self.assertEqual(await response.json(), {"players": 4})
        self.connection.execute.assert_awaited_once()
        self.assertEqual(self.connection.execute.await_args.args[1:], (2, "view_admin"))

    async def test_invalid_identity_is_rejected_before_database(self):
        response = await self.client.get("/api/me", headers={"X-Telegram-Init-Data": "bad"})
        self.assertEqual(response.status, 401)
        self.pool.fetchrow.assert_not_awaited()

    async def test_database_moderator_can_access_admin(self):
        self.pool.fetchrow.return_value = {"role": "moderator"}
        response = await self.client.get("/api/admin", headers={"X-Telegram-Init-Data": signed_data(1)})
        self.assertEqual(response.status, 200)


if __name__ == "__main__":
    unittest.main()
