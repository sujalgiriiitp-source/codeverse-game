CREATE TABLE IF NOT EXISTS users (
 id UUID PRIMARY KEY, username TEXT NOT NULL, username_key TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS player_profiles (
 user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 avatar TEXT NOT NULL DEFAULT 'explorer' CHECK (avatar IN ('explorer','jade','violet')),
 xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0), allow_requests BOOLEAN NOT NULL DEFAULT true,
 show_online BOOLEAN NOT NULL DEFAULT true, last_seen TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 access_hash TEXT NOT NULL UNIQUE, refresh_hash TEXT NOT NULL UNIQUE,
 access_expires TIMESTAMPTZ NOT NULL, refresh_expires TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE TABLE IF NOT EXISTS friend_requests (
 id UUID PRIMARY KEY, sender UUID NOT NULL REFERENCES users(id), recipient UUID NOT NULL REFERENCES users(id),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), CHECK(sender <> recipient)
);
CREATE UNIQUE INDEX IF NOT EXISTS friend_pending_unique ON friend_requests(LEAST(sender::text,recipient::text),GREATEST(sender::text,recipient::text)) WHERE status='pending';
CREATE TABLE IF NOT EXISTS friendships (
 a UUID NOT NULL REFERENCES users(id), b UUID NOT NULL REFERENCES users(id), PRIMARY KEY(a,b), CHECK(a::text < b::text)
);
CREATE TABLE IF NOT EXISTS blocks (
 owner UUID NOT NULL REFERENCES users(id), target UUID NOT NULL REFERENCES users(id), PRIMARY KEY(owner,target), CHECK(owner<>target)
);
CREATE TABLE IF NOT EXISTS parties (
 id UUID PRIMARY KEY, leader UUID NOT NULL REFERENCES users(id), capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 4),
 privacy TEXT NOT NULL CHECK(privacy IN ('private','friends','public')), world TEXT NOT NULL DEFAULT 'dbms' CHECK(world IN ('dbms','dsa','os')), topic TEXT NOT NULL DEFAULT 'general', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS party_members (
 party_id UUID NOT NULL REFERENCES parties(id) ON DELETE CASCADE, user_id UUID NOT NULL UNIQUE REFERENCES users(id),
 ready BOOLEAN NOT NULL DEFAULT false, joined_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(party_id,user_id)
);
CREATE TABLE IF NOT EXISTS party_invites (
 party_id UUID NOT NULL REFERENCES parties(id) ON DELETE CASCADE, user_id UUID NOT NULL REFERENCES users(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(party_id,user_id)
);
CREATE TABLE IF NOT EXISTS game_rooms (
 id UUID PRIMARY KEY, owner UUID NOT NULL REFERENCES users(id), name TEXT NOT NULL, world TEXT NOT NULL CHECK(world IN ('dbms','dsa','os')),
 topic TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('learning','combat','coop','practice')),
 privacy TEXT NOT NULL CHECK(privacy IN ('public','private','friends','squad')),
 capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 4), invite_code TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','active','complete','closed')),
 party_id UUID REFERENCES parties(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS room_discovery_idx ON game_rooms(world,topic,status,privacy);
CREATE TABLE IF NOT EXISTS room_members (
 room_id UUID NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE, user_id UUID NOT NULL UNIQUE REFERENCES users(id),
 ready BOOLEAN NOT NULL DEFAULT false, joined_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(room_id,user_id)
);
CREATE TABLE IF NOT EXISTS learning_progress (
 user_id UUID NOT NULL REFERENCES users(id), topic TEXT NOT NULL, state JSONB NOT NULL,
 completed BOOLEAN NOT NULL DEFAULT false, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(user_id,topic)
);
CREATE TABLE IF NOT EXISTS mission_results (
 user_id UUID NOT NULL REFERENCES users(id), reward_key TEXT NOT NULL, xp INTEGER NOT NULL CHECK(xp BETWEEN 0 AND 2000),
 detail JSONB NOT NULL DEFAULT '{}', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(user_id,reward_key)
);
CREATE TABLE IF NOT EXISTS player_inventory (
 user_id UUID PRIMARY KEY REFERENCES users(id), state JSONB NOT NULL DEFAULT '{}', updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS achievements (
 user_id UUID NOT NULL REFERENCES users(id), badge TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(user_id,badge)
);
CREATE TABLE IF NOT EXISTS chat_messages (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id), room_id UUID REFERENCES game_rooms(id) ON DELETE CASCADE,
 party_id UUID REFERENCES parties(id) ON DELETE CASCADE, text TEXT NOT NULL CHECK(length(text) BETWEEN 1 AND 240),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), CHECK((room_id IS NULL)<>(party_id IS NULL))
);
CREATE INDEX IF NOT EXISTS chat_room_history_idx ON chat_messages(room_id,created_at DESC);
CREATE TABLE IF NOT EXISTS reports (
 id UUID PRIMARY KEY, reporter UUID NOT NULL REFERENCES users(id), target UUID NOT NULL REFERENCES users(id),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 3 AND 500), message_id UUID REFERENCES chat_messages(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
