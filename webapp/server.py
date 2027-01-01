import hashlib
import hmac
import json
import time
from pathlib import Path
from urllib.parse import parse_qsl

from aiohttp import web

ROOT = Path(__file__).resolve().parents[1]
ADMIN_ROLES = {"moderator", "admin", "superadmin"}


def verify_init_data(raw, token):
    pairs = parse_qsl(raw, keep_blank_values=True, strict_parsing=True)
    data = dict(pairs)
    if len(data) != len(pairs):
        raise ValueError("Duplicate init data")
    signature = data.pop("hash")
    check_string = "\n".join(f"{key}={value}" for key, value in sorted(data.items()))
    secret = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    expected = hmac.new(secret, check_string.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        raise ValueError("Invalid signature")
    auth_date = int(data["auth_date"])
    if not 0 <= time.time() - auth_date <= 86400:
        raise ValueError("Expired init data")
    user = json.loads(data["user"])
    if not isinstance(user, dict) or type(user.get("id")) is not int or not 0 < user["id"] < 2**63:
        raise ValueError("Invalid user")
    return user


@web.middleware
async def authenticate(request, handler):
    if not request.path.startswith("/api/"):
        return await handler(request)
    try:
        user = verify_init_data(request.headers.get("X-Telegram-Init-Data", ""), request.app["token"])
        name = user.get("first_name", "")
        if not isinstance(name, str):
            raise ValueError("Invalid name")
        row = await request.app["pool"].fetchrow(
            """INSERT INTO players (telegram_id, name) VALUES ($1, $2)
            ON CONFLICT (telegram_id) DO UPDATE SET name = EXCLUDED.name
            RETURNING role""",
            user["id"], name[:200],
        )
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        raise web.HTTPUnauthorized(text="Invalid Telegram authentication")
    request["user"] = user
    request["role"] = "superadmin" if user["id"] in request.app["admin_ids"] else row["role"]
    return await handler(request)


async def index(request):
    return web.FileResponse(ROOT / "webapp" / "index.html")


async def me(request):
    return web.json_response({"name": request["user"].get("first_name", ""), "role": request["role"]})


async def lessons(request):
    rows = await request.app["pool"].fetch("SELECT id, title, text, task, answer FROM lessons ORDER BY id")
    return web.json_response([dict(row) for row in rows])


async def points(request):
    rows = await request.app["pool"].fetch("SELECT place, points FROM placement_points ORDER BY place")
    return web.json_response([dict(row) for row in rows])


async def admin(request):
    if request["role"] not in ADMIN_ROLES:
        raise web.HTTPForbidden()
    async with request.app["pool"].acquire() as connection:
        async with connection.transaction():
            await connection.execute(
                "INSERT INTO admin_actions (actor_id, action) VALUES ($1, $2)",
                request["user"]["id"], "view_admin",
            )
            count = await connection.fetchval("SELECT count(*) FROM players")
    return web.json_response({"players": count})


def create_app(pool, token, admin_ids):
    app = web.Application(middlewares=[authenticate], client_max_size=16 * 1024)
    app["pool"] = pool
    app["token"] = token
    app["admin_ids"] = admin_ids
    app.router.add_get("/", index)
    app.router.add_static("/static/", ROOT / "webapp" / "static")
    app.router.add_static("/admin/", ROOT / "admin")
    app.router.add_get("/api/me", me)
    app.router.add_get("/api/lessons", lessons)
    app.router.add_get("/api/points", points)
    app.router.add_get("/api/admin", admin)
    return app
