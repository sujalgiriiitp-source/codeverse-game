BEGIN;
CREATE TABLE IF NOT EXISTS bridge_pairings (
  code_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  web_session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  challenge TEXT NOT NULL CHECK (length(challenge) = 64),
  extension_origin TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS bridge_pairing_expiry ON bridge_pairings(expires_at);
CREATE TABLE IF NOT EXISTS bridge_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  extension_origin TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS bridge_session_owner ON bridge_sessions(user_id, expires_at);
CREATE TABLE IF NOT EXISTS external_practice (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('leetcode','codechef')),
  problem_key TEXT NOT NULL CHECK (length(problem_key) BETWEEN 1 AND 120),
  url TEXT NOT NULL,
  topic TEXT CHECK (topic IN ('arrays','linked','stacks','queues','binary','sorting','trees','graphs','sql')),
  difficulty TEXT CHECK (difficulty IN ('easy','medium','hard')),
  outcome TEXT NOT NULL CHECK (outcome IN ('practiced','review')),
  verification TEXT NOT NULL DEFAULT 'user-reported' CHECK (verification = 'user-reported'),
  source TEXT NOT NULL CHECK (source IN ('extension','web')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id,platform,problem_key)
);
CREATE INDEX IF NOT EXISTS external_practice_owner ON external_practice(user_id,recorded_at DESC);
COMMIT;
