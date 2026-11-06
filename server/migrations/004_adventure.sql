BEGIN;
ALTER TABLE game_rooms DROP CONSTRAINT IF EXISTS game_rooms_mode_check;
ALTER TABLE game_rooms ADD CONSTRAINT game_rooms_mode_check CHECK(mode IN ('learning','combat','coop','practice','arena','adventure'));
CREATE TABLE IF NOT EXISTS adventure_runs (
 id UUID PRIMARY KEY,room_id UUID NOT NULL REFERENCES game_rooms(id),owner UUID NOT NULL REFERENCES users(id),mission TEXT NOT NULL,
 state JSONB NOT NULL,status TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS adventure_active_room ON adventure_runs(room_id) WHERE status='active';
CREATE INDEX IF NOT EXISTS adventure_owner_checkpoint ON adventure_runs(owner,updated_at DESC);
CREATE TABLE IF NOT EXISTS adventure_clears (
 user_id UUID NOT NULL REFERENCES users(id),run_id UUID NOT NULL REFERENCES adventure_runs(id),mission TEXT NOT NULL,xp INTEGER NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),PRIMARY KEY(user_id,run_id)
);
CREATE INDEX IF NOT EXISTS adventure_personal_history ON adventure_clears(user_id,mission);
CREATE TABLE IF NOT EXISTS adventure_actions (
 id UUID PRIMARY KEY,user_id UUID NOT NULL REFERENCES users(id),run_id UUID NOT NULL REFERENCES adventure_runs(id),revision INTEGER NOT NULL,
 kind TEXT NOT NULL,fingerprint TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(run_id,revision)
);
CREATE INDEX IF NOT EXISTS adventure_action_quota ON adventure_actions(user_id,created_at);
CREATE TABLE IF NOT EXISTS adventure_learning_evidence (
 user_id UUID NOT NULL REFERENCES users(id),run_id UUID NOT NULL REFERENCES adventure_runs(id),concept TEXT NOT NULL,
 PRIMARY KEY(user_id,run_id,concept)
);
COMMIT;
