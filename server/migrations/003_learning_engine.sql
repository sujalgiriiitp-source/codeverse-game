BEGIN;
CREATE TABLE IF NOT EXISTS lab_mastery (
 user_id UUID NOT NULL REFERENCES users(id), concept TEXT NOT NULL,
 encounters INTEGER NOT NULL DEFAULT 0, successes INTEGER NOT NULL DEFAULT 0, mistakes INTEGER NOT NULL DEFAULT 0,
 hints INTEGER NOT NULL DEFAULT 0, independent INTEGER NOT NULL DEFAULT 0, variants JSONB NOT NULL DEFAULT '[]', review_days JSONB NOT NULL DEFAULT '[]',
 first_encounter TIMESTAMPTZ NOT NULL, last_review TIMESTAMPTZ, due TIMESTAMPTZ, interval_days INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,concept)
);
CREATE TABLE IF NOT EXISTS lab_attempts (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id), room_id UUID NOT NULL REFERENCES game_rooms(id), concept TEXT NOT NULL,
 variant INTEGER NOT NULL, seed INTEGER NOT NULL, operations JSONB NOT NULL DEFAULT '[]', hints INTEGER NOT NULL DEFAULT 0,
 wrong_count INTEGER NOT NULL DEFAULT 0, submitted BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS lab_attempt_owner_idx ON lab_attempts(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS lab_events (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id), attempt_id UUID REFERENCES lab_attempts(id),
 concept TEXT NOT NULL, fingerprint TEXT NOT NULL, kind TEXT NOT NULL, correct BOOLEAN NOT NULL DEFAULT false,
 assisted BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL,
 UNIQUE(user_id,attempt_id,kind,fingerprint)
);
CREATE INDEX IF NOT EXISTS lab_event_quota_idx ON lab_events(user_id,created_at);
CREATE TABLE IF NOT EXISTS lab_daily (
 user_id UUID NOT NULL REFERENCES users(id), day TEXT NOT NULL, concepts JSONB NOT NULL, completed JSONB NOT NULL DEFAULT '[]', bonus BOOLEAN NOT NULL DEFAULT false,
 PRIMARY KEY(user_id,day)
);
CREATE TABLE IF NOT EXISTS lab_expeditions (
 id UUID PRIMARY KEY, room_id UUID NOT NULL REFERENCES game_rooms(id), status TEXT NOT NULL DEFAULT 'active',
 assignments JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL, completed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS lab_one_expedition ON lab_expeditions(room_id) WHERE status='active';
CREATE TABLE IF NOT EXISTS lab_arena_evidence (
 user_id UUID NOT NULL REFERENCES users(id), match_id UUID NOT NULL REFERENCES arena_matches(id), objective TEXT NOT NULL,
 PRIMARY KEY(user_id,match_id,objective)
);
COMMIT;
