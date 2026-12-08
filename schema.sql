-- SmallTube — Postgres schema (Updates 26 + 32 + 111)
--
-- This file documents the tables the server creates on boot
-- (server.js -> store.js ensure-schema). It is also the manual reference
-- if you ever want to inspect the database in Neon: open the Neon SQL
-- Editor, paste a SELECT, and run it.
--
-- Tables created and used in v1:
--   videos         — cached video list (title, link, channel, published
--                     date from RSS, cleaned description, duration).
--                     New videos are upserted on every poll. Videos that
--                     fall out of a channel's latest-15 RSS window are
--                     KEPT — the cache accumulates history over time.
--   votes          — one row per (item, IP hash). user_id is NULL in v1
--                     (no accounts yet) and is there so anonymous votes
--                     can be linked to accounts later without a rebuild.
--   durations      — duration cache per video ID (API or page parse).
--   ip_day         — per-IP daily vote counts (20/day cap).
--   ip_last_change — per-IP cooldown after a vote change (1 hour).
--   meta           — JSON blobs: vote spikes log + admin freeze/reset.
--   seen_shorts    — Shorts a visitor has already watched (Update 38).
--   suggestions    — channel suggestions + site feedback from the header
--                     "Suggest" button (Update 47). List-only in v1:
--                     Justin reviews them at /admin/suggestions.
--                     Suggested channels are NEVER auto-added.
--
-- Raw IPs are NEVER stored — only SHA-256 hashes (see README "Ratings").

CREATE TABLE IF NOT EXISTS videos (
  video_id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT 'Untitled',
  link TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  channel_name TEXT,
  channel_handle TEXT,
  genres TEXT[] NOT NULL DEFAULT '{}',
  subscribers INTEGER,
  thumbnail TEXT,
  description TEXT NOT NULL DEFAULT '',
  description_source TEXT NOT NULL DEFAULT 'none',
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  duration_seconds INTEGER,
  duration_source TEXT,
  language TEXT,                   -- Update 111: 'en' | 'non-en' (heuristic at ingest, API overwrites)
  video_genres TEXT,               -- Update 111: per-video classified lanes, JSON-encoded array (NOT the channel's genres TEXT[])
  is_short BOOLEAN NOT NULL DEFAULT FALSE,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS videos_channel_id_idx ON videos (channel_id);
CREATE INDEX IF NOT EXISTS videos_published_at_idx ON videos (published_at DESC);
-- Update 111: migrate databases created before language / video_genres
-- existed (CREATE TABLE IF NOT EXISTS does not alter an old table).
-- NOTE: no index on videos(first_seen_at) — it is only read back per
-- row, never filtered or sorted on, so an index would be pure overhead.
ALTER TABLE videos ADD COLUMN IF NOT EXISTS language TEXT;
ALTER TABLE videos ADD COLUMN IF NOT EXISTS video_genres TEXT;

CREATE TABLE IF NOT EXISTS votes (
  item_key TEXT NOT NULL,              -- 'video:<id>' or 'channel:<id>'
  ip_hash TEXT NOT NULL,               -- SHA-256 hash of the voter IP (never the raw IP)
  vote TEXT NOT NULL CHECK (vote IN ('up', 'down')),
  changes INTEGER NOT NULL DEFAULT 0,  -- vote changes used (max 1 per item)
  cookie_hash TEXT,                    -- browser cookie hash (second check)
  ua_hash TEXT,                        -- user-agent hash (second check)
  user_id TEXT,                        -- NULL in v1. Future accounts: set to users.id
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (item_key, ip_hash)
);
CREATE INDEX IF NOT EXISTS votes_user_id_idx ON votes (user_id);
-- Update 111 (audit §12): vote-age lookups for retention / audit
-- queries. Safe no-op on the live DB (IF NOT EXISTS). No current query
-- filters on created_at — deliberately in this reference file only, not
-- in store.js's boot schema.
CREATE INDEX IF NOT EXISTS votes_created_at_idx ON votes (created_at);

CREATE TABLE IF NOT EXISTS durations (
  video_id TEXT PRIMARY KEY,
  -- Update 71: seconds is nullable now — a video can have a view count
  -- before its duration is known (and vice versa). CHECK still forbids
  -- seconds <= 0; NULL passes a CHECK, so only the NOT NULL had to go.
  seconds INTEGER CHECK (seconds IS NULL OR seconds > 0),
  source TEXT,                         -- 'api' | 'page'
  fetched_at TIMESTAMPTZ,
  failures INTEGER NOT NULL DEFAULT 0,
  last_tried_at TIMESTAMPTZ,
  views BIGINT CHECK (views IS NULL OR views >= 0),
  views_source TEXT,                   -- 'api' | 'page'
  views_fetched_at TIMESTAMPTZ,
  language TEXT                        -- Update 111: API language ('en' | 'non-en') for this video.
                                       -- Needed here, not just on videos: server.js storeLanguage
                                       -- stamps the language onto the durations entry, and
                                       -- persistDurations is what saves it after a sweep.
);
-- Update 71: migrate databases created before view counts existed.
ALTER TABLE durations ADD COLUMN IF NOT EXISTS views BIGINT;
ALTER TABLE durations ADD COLUMN IF NOT EXISTS views_source TEXT;
ALTER TABLE durations ADD COLUMN IF NOT EXISTS views_fetched_at TIMESTAMPTZ;
-- Update 111: migrate databases created before the language column.
ALTER TABLE durations ADD COLUMN IF NOT EXISTS language TEXT;
ALTER TABLE durations ALTER COLUMN seconds DROP NOT NULL;
-- Update 111 (audit §12): lookup indexes for duration-staleness sweeps
-- and vote-age checks. Safe no-ops on the live DB (IF NOT EXISTS).
-- Neither column is filtered on by a current query — these exist for
-- retention / audit queries (e.g. durations never re-fetched) — so it
-- is deliberately in this reference file only, not in store.js's boot
-- schema.
CREATE INDEX IF NOT EXISTS durations_fetched_at_idx ON durations (fetched_at);

CREATE TABLE IF NOT EXISTS ip_day (
  day DATE NOT NULL,
  ip_hash TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ip_hash)
);

CREATE TABLE IF NOT EXISTS ip_last_change (
  item_key TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (item_key, ip_hash)
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,                -- 'spikes' | 'admin'
  value JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Seen Shorts (Update 38): which Shorts a visitor has already watched.
-- Keyed by the browser cookie hash (stable per browser even if the IP
-- changes). The IP hash is stored alongside as a second signal. Raw IPs
-- and raw cookie values are NEVER stored. Seen Shorts are excluded ONLY
-- from the /shorts feed, never from the main feed, channel pages, search
-- or watch pages (Update 39).
CREATE TABLE IF NOT EXISTS seen_shorts (
  viewer_hash TEXT NOT NULL,
  video_id TEXT NOT NULL,
  ip_hash TEXT,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (viewer_hash, video_id)
);
CREATE INDEX IF NOT EXISTS seen_shorts_viewer_idx ON seen_shorts (viewer_hash);

-- Suggestions (Update 47 + 48): LIST-ONLY in v1. A visitor's suggestion
-- lands here and Justin reads it in the private admin list at
-- /admin/suggestions (password from ADMIN_PASSWORD env var). Suggested
-- channels are NEVER auto-added to the site — Justin checks each one
-- (including the under-500K subscriber rule) and adds it to channels.json
-- himself. Approve in the admin list just marks it approved; it does not
-- edit channels.json. No email or Discord notification is wired in v1
-- (see the TODO in server.js notifyNewSuggestion); the banner reminder
-- for notifications disappears once RESEND_API_KEY or
-- DISCORD_WEBHOOK_URL is set in Render.
CREATE TABLE IF NOT EXISTS suggestions (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('channel', 'comment', 'bug')),
  channel_name TEXT,                 -- only from old cached clients (Update 70 removed the name field)
  channel_url TEXT,                  -- handle or YouTube URL (if given)
  genre TEXT,                        -- sub-genre from the site taxonomy
  message TEXT,                      -- "why it fits" / general comment / bug description
  where_happened TEXT,               -- Update 70: bug report's "Where it happened" (page / video / link)
  name TEXT,                         -- visitor name (optional)
  email TEXT,                        -- visitor contact email (optional)
  ip_hash TEXT,                      -- SHA-256 hash of the sender IP (never the raw IP)
  channel_key TEXT,                  -- Update 65, reworked Update 70: normalised suggested-channel identity
                                     -- ('uc:<UC id>' | 'handle:<lower handle>') — from the URL only, never the name
  cookie_hash TEXT,                  -- Update 65: SHA-256 hash of the sender's st_voter cookie (never the raw cookie)
  subs_check INTEGER,                -- server-checked sub count, NULL = not checked (Justin verifies by hand)
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'reviewed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS suggestions_status_idx ON suggestions (status);
CREATE INDEX IF NOT EXISTS suggestions_created_idx ON suggestions (created_at DESC);
-- Update 65: migrate databases created before channel_key / cookie_hash
-- existed (CREATE TABLE IF NOT EXISTS does not alter an old table), and
-- enforce one open suggestion per person per channel. The unique index
-- is the backstop for two identical submissions racing each other; the
-- server also pre-checks (same key + same IP hash OR same cookie hash,
-- status <> 'rejected') and answers with the friendly message instead.
ALTER TABLE suggestions ADD COLUMN IF NOT EXISTS channel_key TEXT;
ALTER TABLE suggestions ADD COLUMN IF NOT EXISTS cookie_hash TEXT;
-- Update 70: migrate databases created before 'bug' / where_happened
-- existed. The type CHECK cannot be altered by ADD COLUMN, so a
-- pre-Update-70 table still rejects 'bug' rows at the CHECK level;
-- Postgres databases created before Update 70 need this one manual
-- step in the Neon SQL Editor (new databases get the CHECK above):
--   ALTER TABLE suggestions DROP CONSTRAINT suggestions_type_check;
--   ALTER TABLE suggestions ADD CONSTRAINT suggestions_type_check
--     CHECK (type IN ('channel', 'comment', 'bug'));
ALTER TABLE suggestions ADD COLUMN IF NOT EXISTS where_happened TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS suggestions_channel_person_idx
  ON suggestions (channel_key, ip_hash)
  WHERE channel_key IS NOT NULL AND status <> 'rejected';

-- ======================================================================
-- FUTURE ONLY — NOT created, NOT used in v1. Documented here so accounts
-- can be added later on this same database without a redesign.
-- When accounts are built (a separate future step, NOT v1):
--   * Passwords must be hashed with bcrypt/argon2 — NEVER plain text.
--   * Sessions + email verification are required.
--   * Then add the foreign key: ALTER TABLE votes
--       ADD CONSTRAINT votes_user_id_fk FOREIGN KEY (user_id)
--       REFERENCES users(id);
--     (not added now — the users table does not exist yet).
-- ======================================================================
-- CREATE TABLE users (
--   id TEXT PRIMARY KEY,               -- e.g. 'user_' || gen_random_uuid()
--   email TEXT UNIQUE NOT NULL,
--   password_hash TEXT NOT NULL,       -- bcrypt/argon2 hash, never plain text
--   created_at TIMESTAMPTZ NOT NULL DEFAULT now()
-- );
--
-- -- Channels a user follows (for a "My subscriptions" feed later).
-- CREATE TABLE follows (
--   user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
--   channel_id TEXT NOT NULL,
--   created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
--   PRIMARY KEY (user_id, channel_id)
-- );
--
-- -- Videos a user saved/favourited.
-- CREATE TABLE favorites (
--   user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
--   video_id TEXT NOT NULL REFERENCES videos(video_id) ON DELETE CASCADE,
--   created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
--   PRIMARY KEY (user_id, video_id)
-- );
--
-- -- Watch history (for "continue watching" later).
-- CREATE TABLE watch_history (
--   user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
--   video_id TEXT NOT NULL REFERENCES videos(video_id) ON DELETE CASCADE,
--   watched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
--   PRIMARY KEY (user_id, video_id)
-- );
