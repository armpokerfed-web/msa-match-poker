import asyncio
import os
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import asyncpg
from aiohttp import web
from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import KeyboardButton, Message, ReplyKeyboardMarkup, WebAppInfo
from dotenv import load_dotenv

from webapp.server import create_app

ROOT = Path(__file__).resolve().parents[1]


def screen_url(url, screen):
    parts = urlsplit(url)
    query = [(key, value) for key, value in parse_qsl(parts.query) if key != "screen"]
    query.append(("screen", screen))
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


async def main():
    load_dotenv(ROOT / ".env")
    token = os.environ["BOT_TOKEN"]
    database_url = os.environ["DATABASE_URL"]
    admin_ids = {int(value.strip()) for value in os.getenv("ADMIN_IDS", "").split(",") if value.strip()}
    webapp_url = os.getenv("WEBAPP_URL", "")
    if webapp_url and not webapp_url.startswith("https://"):
        raise ValueError("WEBAPP_URL must use HTTPS")

    pool = await asyncpg.create_pool(database_url)
    bot = Bot(token)
    dispatcher = Dispatcher()

    @dispatcher.message(CommandStart())
    async def start(message: Message):
        language = (message.from_user.language_code or "").lower()
        argument = (message.text or "").split(maxsplit=1)
        if len(argument) == 2 and argument[1].lower() in ("ru", "hy"):
            language = argument[1].lower()
        armenian = language.startswith("hy")
        labels = (["Ուսուցում", "Մրցաշարեր", "Վարկանիշ", "Պրոֆիլ"] if armenian
                  else ["Обучение", "Турниры", "Рейтинг", "Профиль"])
        greeting = ("MSA Mind Sport Academy․ Match Poker՝ միայն վարկանիշ, առանց խաղադրույքների և մրցանակների։"
                    if armenian else
                    "MSA Mind Sport Academy. Match Poker: только рейтинг, без денежных ставок и призов.")
        if webapp_url:
            buttons = [[KeyboardButton(text=label, web_app=WebAppInfo(url=screen_url(webapp_url, screen)))]
                       for label, screen in zip(labels, ("lessons", "tournaments", "rating", "profile"))]
            await message.answer(greeting, reply_markup=ReplyKeyboardMarkup(keyboard=buttons, resize_keyboard=True))
        else:
            await message.answer(greeting + "\nWEBAPP_URL is not configured.")

    runner = web.AppRunner(create_app(pool, token, admin_ids))
    try:
        await runner.setup()
        await web.TCPSite(runner, "127.0.0.1", int(os.getenv("PORT", "8080"))).start()
        await dispatcher.start_polling(bot)
    finally:
        await runner.cleanup()
        await bot.session.close()
        await pool.close()


if __name__ == "__main__":
    asyncio.run(main())
