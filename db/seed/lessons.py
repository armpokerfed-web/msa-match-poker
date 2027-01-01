import asyncio
import json
import os
from pathlib import Path

import asyncpg
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]


async def main():
    load_dotenv(ROOT / ".env")
    connection = await asyncpg.connect(os.environ["DATABASE_URL"])
    try:
        async with connection.transaction():
            for path in sorted((ROOT / "content" / "msa").glob("*.json")):
                lesson = json.loads(path.read_text(encoding="utf-8"))
                await connection.execute(
                    """INSERT INTO lessons (id, title, text, task, answer)
                    VALUES ($1, $2, $3, $4, $5)
                    ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title,
                    text = EXCLUDED.text, task = EXCLUDED.task, answer = EXCLUDED.answer""",
                    *(lesson[key] for key in ("id", "title", "text", "task", "answer")),
                )
    finally:
        await connection.close()


if __name__ == "__main__":
    asyncio.run(main())
