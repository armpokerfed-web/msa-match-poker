CREATE TABLE IF NOT EXISTS players (
    telegram_id BIGINT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'player'
        CHECK (role IN ('player', 'moderator', 'admin', 'superadmin'))
);

CREATE TABLE IF NOT EXISTS placement_points (
    place INTEGER PRIMARY KEY CHECK (place BETWEEN 1 AND 27),
    points INTEGER NOT NULL CHECK (points >= 0)
);

CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    text TEXT NOT NULL,
    task TEXT NOT NULL,
    answer TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_actions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id BIGINT NOT NULL REFERENCES players(telegram_id),
    action TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
