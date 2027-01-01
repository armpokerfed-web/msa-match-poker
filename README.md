# MSA Match Poker

MSA Mind Sport Academy Match Poker: rating only, no money bets or prizes. The
bot uses aiogram 3; the Telegram Mini App offers RU/HY/EN navigation and ten
Armenian lessons. This is an initial scaffold: tournament management and
player standings are not implemented. The tournament and player rating shown are
demo data; the rating screen also shows the points table.

## GitHub Pages preview

In the repository's Settings → Pages, choose "Deploy from a branch", then the
default branch and `/ (root)`. The root `index.html` opens the Mini App, which
runs in preview mode with demo data and needs no server or database. Preview
mode also applies when opening `index.html` from disk (lesson titles only).

## Requirements

Python 3.10+, PostgreSQL, a Telegram bot token, and an HTTPS URL reachable by
Telegram. The application serves HTTP on `127.0.0.1:8080`; use an HTTPS reverse
proxy or a secure tunnel. Set `PORT` if a different local port is needed.

## Local setup

From the project directory:

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Set `BOT_TOKEN`, `DATABASE_URL` (a PostgreSQL connection URI), `ADMIN_IDS`
(comma-separated numeric Telegram user IDs, optional), and `WEBAPP_URL` (the
public HTTPS URL of this app) in `.env`. Never commit `.env`. Create the
database and a user with permissions to create and modify tables, then run:

```sh
set -a; . ./.env; set +a
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/001_initial.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/seed/points.sql
python db/seed/lessons.py
python -m bot
```

Open the bot in Telegram and send `/start`; `/start ru` and `/start hy` select
the bot language explicitly. Buttons open the corresponding Mini App screens.
The API requires Telegram signed launch data, so opening the URL directly
in a browser does not authenticate and shows the demo preview. Without `WEBAPP_URL`, the bot starts but
does not offer Mini App buttons.

## Server deployment

Install the requirements and seed a PostgreSQL database as above. Configure an
HTTPS reverse proxy for the public `WEBAPP_URL` to `127.0.0.1:8080`, and run
`python -m bot` under a service manager as a dedicated unprivileged user, with
the project directory as its working directory and `.env` readable only by that
user. Restart the service on failure and after configuration changes. Only one
polling instance should run per bot token. Keep PostgreSQL private, back it up,
and protect the bot token and database credentials.

## Access and data

New users have the `player` role. IDs in `ADMIN_IDS` act as `superadmin` without
changing the stored role; removing an ID removes that override. A trusted
operator can assign `moderator`, `admin`, or `superadmin` in `players.role` in
PostgreSQL. All three can view the admin dashboard; regular players cannot.
Dashboard views are recorded in `admin_actions`. There are no admin mutation
operations yet; any future admin action must be authorized and logged on the
server. Direct database administration is outside the app's audit log and
requires separate operational auditing.

The migration and seeds can be run again safely. Lesson source files are in
`content/msa/`; rerun the lesson seed after editing them. Project requirements
and bot copy are in `docs/`.
