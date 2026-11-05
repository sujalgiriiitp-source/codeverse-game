BEGIN;
ALTER TABLE game_rooms DROP CONSTRAINT IF EXISTS game_rooms_mode_check;
ALTER TABLE game_rooms ADD CONSTRAINT game_rooms_mode_check CHECK(mode IN ('learning','combat','coop','practice','arena'));
ALTER TABLE game_rooms DROP CONSTRAINT IF EXISTS game_rooms_capacity_check;
ALTER TABLE game_rooms ADD CONSTRAINT game_rooms_capacity_check CHECK(capacity BETWEEN 1 AND 8);
CREATE TABLE IF NOT EXISTS arena_matches (
 id UUID PRIMARY KEY REFERENCES game_rooms(id), organizer UUID NOT NULL REFERENCES users(id), settings JSONB NOT NULL,
 status TEXT NOT NULL DEFAULT 'waiting', winner TEXT, result JSONB, started_at TIMESTAMPTZ, ended_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS arena_participants (
 match_id UUID NOT NULL REFERENCES arena_matches(id), user_id UUID NOT NULL REFERENCES users(id), team TEXT NOT NULL,
 result JSONB NOT NULL DEFAULT '{}', PRIMARY KEY(match_id,user_id)
);
CREATE TABLE IF NOT EXISTS arena_objectives (
 match_id UUID NOT NULL REFERENCES arena_matches(id), objective TEXT NOT NULL, team TEXT NOT NULL,
 user_id UUID NOT NULL REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(match_id,objective)
);
CREATE TABLE IF NOT EXISTS arena_submissions (
 id UUID PRIMARY KEY, match_id UUID NOT NULL REFERENCES arena_matches(id), user_id UUID NOT NULL REFERENCES users(id),
 objective TEXT NOT NULL, correct BOOLEAN NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS arena_correct_once ON arena_submissions(match_id,user_id,objective) WHERE correct=true;
CREATE INDEX IF NOT EXISTS arena_history_idx ON arena_participants(user_id,match_id);
CREATE INDEX IF NOT EXISTS arena_schedule_idx ON arena_matches(status,created_at);
COMMIT;
