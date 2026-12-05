// store.js — SmallTube persistence (Updates 26, 31, 32).
//
// Two modes, chosen at boot, and the database is NEVER a gate (Update 31):
//   postgres — DATABASE_URL is set AND the server can connect. Votes,
//              durations and the video cache live in Postgres (Neon free
//              tier is the recommended default — see README "Database").
//              Pushing code to GitHub redeploys the same Render service
//              and does NOT wipe Postgres data.
//   local    — fallback for local dev and for running before Neon is set
//              up. Votes/durations live in ratings.json / durations.json
//              and videos live only in memory. EVERYTHING still works —
//              videos, search, filters, voting, durations, channel and
//              watch pages. Data just won't survive a redeploy/restart
//              on Render. The in-site banner (driven by /api/health)
//              reminds Justin to finish setup; it never blocks anything.
//
// A bad DATABASE_URL (unreachable host, wrong password) logs a warning
// and falls back to local mode — the site still boots and serves.
//
// Future accounts (Update 32): the votes table has a nullable user_id
// column from the start (NULL in v1 — no accounts, no login UI). When
// accounts are added later, anonymous votes can be linked to users
// without a schema rebuild. Future tables (users, follows, favorites,
// watch_history) are documented in schema.sql as NOT IMPLEMENTED in v1.
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const SCHEMA = `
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
  is_short BOOLEAN NOT NULL DEFAULT FALSE,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS videos_channel_id_idx ON videos (channel_id);
CREATE INDEX IF NOT EXISTS videos_published_at_idx ON videos (published_at DESC);

CREATE TABLE IF NOT EXISTS votes (
  item_key TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  vote TEXT NOT NULL CHECK (vote IN ('up', 'down')),
  changes INTEGER NOT NULL DEFAULT 0,
  cookie_hash TEXT,
  ua_hash TEXT,
  user_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (item_key, ip_hash)
);
CREATE INDEX IF NOT EXISTS votes_user_id_idx ON votes (user_id);

CREATE TABLE IF NOT EXISTS durations (
  video_id TEXT PRIMARY KEY,
  -- Update 71: seconds is nullable now — a video can have a view count
  -- before its duration is known (and vice versa). CHECK still forbids
  -- seconds <= 0; NULL passes a CHECK, so only the NOT NULL had to go.
  seconds INTEGER CHECK (seconds IS NULL OR seconds > 0),
  source TEXT,
  fetched_at TIMESTAMPTZ,
  failures INTEGER NOT NULL DEFAULT 0,
  last_tried_at TIMESTAMPTZ,
  views BIGINT CHECK (views IS NULL OR views >= 0),
  views_source TEXT,
  views_fetched_at TIMESTAMPTZ
);
-- Update 71: migrate databases created before view counts existed.
ALTER TABLE durations ADD COLUMN IF NOT EXISTS views BIGINT;
ALTER TABLE durations ADD COLUMN IF NOT EXISTS views_source TEXT;
ALTER TABLE durations ADD COLUMN IF NOT EXISTS views_fetched_at TIMESTAMPTZ;
ALTER TABLE durations ALTER COLUMN seconds DROP NOT NULL;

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
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Seen Shorts (Update 38): which Shorts a visitor has already watched.
-- Keyed by the browser cookie hash (stable per browser even if the IP
-- changes — e.g. mobile data / DHCP). The IP hash is stored alongside as
-- a second signal. Raw IPs and raw cookie values are NEVER stored.
-- A Short is marked seen after ~3s watched or played to the end (the
-- frontend decides when; see README "Shorts — seen tracking"). Seen
-- Shorts are excluded ONLY from the /shorts feed, never from the main
-- feed, channel pages, search or watch pages (Update 39).
CREATE TABLE IF NOT EXISTS seen_shorts (
  viewer_hash TEXT NOT NULL,
  video_id TEXT NOT NULL,
  ip_hash TEXT,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (viewer_hash, video_id)
);
CREATE INDEX IF NOT EXISTS seen_shorts_viewer_idx ON seen_shorts (viewer_hash);

-- Suggestions (Update 47, reworked Update 70): channel suggestions +
-- general feedback + bug reports from the header "Suggest" button.
-- LIST-ONLY in v1 (Update 48): they sit in the private admin list at
-- /admin/suggestions for Justin to review. Suggested channels are NEVER
-- auto-added to the site — Justin checks them (including the under-500K
-- rule) and adds them to channels.json himself. status: pending (new) |
-- approved (Justin will add it) | rejected | reviewed (read, no action).
-- No email/Discord notification is wired in v1 — see the TODO in
-- server.js notifyNewSuggestion(). subs_check: subscriber count found
-- by the server's optional YouTube API check (only when
-- YOUTUBE_API_KEY is set AND the suggestion gave a UC channel ID);
-- NULL means "not checked — Justin verifies by hand".
-- Update 70: type 'bug' added; where_happened holds a bug report's
-- "Where it happened" (page / video / link). channel_name is kept only
-- for suggestions sent by old cached clients — the form no longer asks
-- for it and it is never used for validation or dedupe.
CREATE TABLE IF NOT EXISTS suggestions (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('channel', 'comment', 'bug')),
  channel_name TEXT,
  channel_url TEXT,
  genre TEXT,
  message TEXT,
  where_happened TEXT,
  name TEXT,
  email TEXT,
  ip_hash TEXT,
  subs_check INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'reviewed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS suggestions_status_idx ON suggestions (status);
CREATE INDEX IF NOT EXISTS suggestions_created_idx ON suggestions (created_at DESC);
-- Update 70: migrate databases created before 'bug' / where_happened
-- existed (CREATE TABLE IF NOT EXISTS does not alter an old table).
-- The type CHECK cannot be altered by ADD COLUMN, so a pre-Update-70
-- table still rejects 'bug' rows at the CHECK level; Postgres
-- databases created before Update 70 need this one manual step in the
-- Neon SQL Editor (new databases get the CHECK above):
--   ALTER TABLE suggestions DROP CONSTRAINT suggestions_type_check;
--   ALTER TABLE suggestions ADD CONSTRAINT suggestions_type_check
--     CHECK (type IN ('channel', 'comment', 'bug'));
ALTER TABLE suggestions ADD COLUMN IF NOT EXISTS where_happened TEXT;
`;

let pool = null;
let mode = 'local'; // 'postgres' | 'local'
let dbError = null;

function isPostgres() { return mode === 'postgres' && !!pool; }
function getMode() { return mode; }
function getDbError() { return dbError; }

// Connect + ensure schema. Returns true on success. On ANY failure returns
// false (caller falls back to local mode) — never throws, never blocks boot.
async function initPostgres(connectionString) {
  if (!connectionString) return false;
  const needsSsl = /sslmode=require/i.test(connectionString) || connectionString.includes('neon.tech');
  try {
    pool = new Pool({ connectionString, ssl: needsSsl ? { rejectUnauthorized: false } : false, max: 5, connectionTimeoutMillis: 8000 });
    await pool.query('SELECT 1');
    await pool.query(SCHEMA);
    mode = 'postgres';
    dbError = null;
    console.log('[db] Postgres connected — votes, durations and video cache will persist in the database');
    return true;
  } catch (e) {
    dbError = e.message || String(e);
    console.warn('[db] Postgres unavailable, falling back to local files (site still fully works):', dbError);
    if (pool) { try { await pool.end(); } catch (_) { /* ignore */ } pool = null; }
    mode = 'local';
    return false;
  }
}

async function query(text, params) {
  if (!isPostgres()) return null;
  return pool.query(text, params);
}

// ---------- Videos ----------
// Rows are stored per video_id. New videos are upserted on every poll;
// videos that fall out of a channel's latest-15 RSS window are KEPT in
// the DB on purpose — the cache accumulates history over time, so a
// channel page gradually shows more than the latest 15. That is by
// design, not a bug (see README "RSS limit").
async function persistVideos(videoList) {
  if (!isPostgres() || !videoList.length) return;
  try {
    const values = [];
    const params = [];
    videoList.forEach((v, i) => {
      const o = i * 14;
      values.push(`($${o + 1},$${o + 2},$${o + 3},$${o + 4},$${o + 5},$${o + 6},$${o + 7},$${o + 8},$${o + 9},$${o + 10},$${o + 11},$${o + 12},$${o + 13},$${o + 14})`);
      params.push(v.videoId, v.title || 'Untitled', v.link || '', v.channelId, v.channelName || null, v.channelHandle || null,
        v.genres || [], typeof v.subscribers === 'number' ? v.subscribers : null, v.thumbnail || null,
        v.description || '', v.descriptionSource || 'none', v.publishedAt || null, v.updatedAt || null,
        !!v.isShort);
    });
    await pool.query(
      `INSERT INTO videos (video_id, title, link, channel_id, channel_name, channel_handle, genres, subscribers, thumbnail, description, description_source, published_at, updated_at, is_short)
       VALUES ${values.join(',')}
       ON CONFLICT (video_id) DO UPDATE SET
         title = EXCLUDED.title, link = EXCLUDED.link, channel_name = EXCLUDED.channel_name,
         channel_handle = EXCLUDED.channel_handle, genres = EXCLUDED.genres,
         subscribers = EXCLUDED.subscribers, thumbnail = EXCLUDED.thumbnail,
         description = EXCLUDED.description, description_source = EXCLUDED.description_source,
         published_at = EXCLUDED.published_at, updated_at = EXCLUDED.updated_at,
         is_short = EXCLUDED.is_short`,
      params);
  } catch (e) {
    console.warn('[db] persistVideos failed (in-memory cache still works):', e.message);
  }
}

async function loadVideos() {
  if (!isPostgres()) return [];
  try {
    const r = await pool.query(
      `SELECT v.*, d.seconds AS duration_seconds, d.source AS duration_source
       FROM videos v LEFT JOIN durations d ON d.video_id = v.video_id
       ORDER BY v.published_at DESC NULLS LAST`);
    return r.rows.map((row) => ({
      videoId: row.video_id,
      title: row.title,
      link: row.link,
      channelId: row.channel_id,
      channelName: row.channel_name,
      channelHandle: row.channel_handle,
      genres: row.genres || [],
      subscribers: row.subscribers,
      thumbnail: row.thumbnail,
      description: row.description || '',
      descriptionSource: row.description_source || 'none',
      publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
      firstSeenAt: row.first_seen_at ? new Date(row.first_seen_at).toISOString() : null,
      durationSeconds: row.duration_seconds || null,
      durationSource: row.duration_source || null,
      isShort: !!row.is_short,
    }));
  } catch (e) {
    console.warn('[db] loadVideos failed:', e.message);
    return [];
  }
}

// ---------- Durations ----------
async function persistDurations(durationsMap) {
  if (!isPostgres()) return;
  const entries = Object.entries(durationsMap || {});
  if (!entries.length) return;
  try {
    const values = [];
    const params = [];
    entries.forEach(([id, d], i) => {
      const o = i * 8;
      values.push(`($${o + 1},$${o + 2},$${o + 3},$${o + 4},$${o + 5},$${o + 6},$${o + 7},$${o + 8})`);
      params.push(id, d.seconds || null, d.source || null, d.fetchedAt || null, d.failures || 0,
        d.views != null ? d.views : null, d.viewsSource || null, d.viewsFetchedAt || null);
    });
    await pool.query(
      `INSERT INTO durations (video_id, seconds, source, fetched_at, failures, views, views_source, views_fetched_at)
       VALUES ${values.join(',')}
       ON CONFLICT (video_id) DO UPDATE SET
         seconds = COALESCE(EXCLUDED.seconds, durations.seconds),
         source = COALESCE(EXCLUDED.source, durations.source),
         fetched_at = COALESCE(EXCLUDED.fetched_at, durations.fetched_at),
         failures = EXCLUDED.failures,
         views = COALESCE(EXCLUDED.views, durations.views),
         views_source = COALESCE(EXCLUDED.views_source, durations.views_source),
         views_fetched_at = COALESCE(EXCLUDED.views_fetched_at, durations.views_fetched_at)`,
      params);
    // Keep the videos table's duration columns in step (used by loadVideos).
    await pool.query(
      `UPDATE videos v SET duration_seconds = d.seconds, duration_source = d.source
       FROM durations d WHERE d.video_id = v.video_id AND d.seconds IS NOT NULL`);
  } catch (e) {
    console.warn('[db] persistDurations failed (in-memory cache still works):', e.message);
  }
}

async function loadDurations() {
  if (!isPostgres()) return {};
  try {
    const r = await pool.query('SELECT video_id, seconds, source, fetched_at, failures, last_tried_at, views, views_source, views_fetched_at FROM durations');
    const out = {};
    for (const row of r.rows) {
      out[row.video_id] = { seconds: row.seconds, source: row.source, fetchedAt: row.fetched_at ? new Date(row.fetched_at).toISOString() : null, failures: row.failures || 0, lastTriedAt: row.last_tried_at ? new Date(row.last_tried_at).toISOString() : null, views: row.views != null ? Number(row.views) : null, viewsSource: row.views_source || null, viewsFetchedAt: row.views_fetched_at ? new Date(row.views_fetched_at).toISOString() : null };
    }
    return out;
  } catch (e) {
    console.warn('[db] loadDurations failed:', e.message);
    return {};
  }
}

// ---------- Ratings ----------
// In-memory shape (kept identical to the old ratings.json shape so the
// vote logic in server.js is unchanged):
// { version: 1, items: { "video:ID": { up, down, voters: { ipHash: { vote, changes, cookieHash, uaHash } }, ipLastChange: { ipHash: epochMs } } },
//   ipDay: { "YYYY-MM-DD": { ipHash: count } },
//   meta: { spikes: [...], admin: { "video:ID": { frozen, reset, note } } } }
async function loadRatings() {
  if (!isPostgres()) return null;
  try {
    const out = { version: 1, items: {}, ipDay: {}, meta: { spikes: [], admin: {} } };
    const votes = await pool.query('SELECT item_key, ip_hash, vote, changes, cookie_hash, ua_hash FROM votes');
    for (const row of votes.rows) {
      const it = out.items[row.item_key] || (out.items[row.item_key] = { up: 0, down: 0, voters: {}, ipLastChange: {} });
      it[row.vote === 'up' ? 'up' : 'down']++;
      it.voters[row.ip_hash] = { vote: row.vote, changes: row.changes || 0, cookieHash: row.cookie_hash || null, uaHash: row.ua_hash || null };
    }
    const changes = await pool.query('SELECT item_key, ip_hash, changed_at FROM ip_last_change');
    for (const row of changes.rows) {
      const it = out.items[row.item_key] || (out.items[row.item_key] = { up: 0, down: 0, voters: {}, ipLastChange: {} });
      it.ipLastChange[row.ip_hash] = new Date(row.changed_at).getTime();
    }
    const days = await pool.query("SELECT day, ip_hash, count FROM ip_day WHERE day >= CURRENT_DATE - INTERVAL '2 days'");
    for (const row of days.rows) {
      const d = new Date(row.day).toISOString().slice(0, 10);
      out.ipDay[d] = out.ipDay[d] || {};
      out.ipDay[d][row.ip_hash] = row.count;
    }
    const meta = await pool.query("SELECT key, value FROM meta WHERE key IN ('spikes', 'admin')");
    for (const row of meta.rows) {
      if (row.key === 'spikes' && Array.isArray(row.value)) out.meta.spikes = row.value;
      if (row.key === 'admin' && row.value && typeof row.value === 'object') out.meta.admin = row.value;
    }
    return out;
  } catch (e) {
    console.warn('[db] loadRatings failed:', e.message);
    return null;
  }
}

// Write-through for ONE changed item (called after each vote) + today's
// per-IP counts + spikes/admin meta. Whole-table rewrites are avoided:
// a vote touches a handful of rows.
async function persistRatingState(ratings, key) {
  if (!isPostgres()) return;
  try {
    const keys = key ? [key] : Object.keys(ratings.items || {});
    for (const k of keys) {
      const it = ratings.items[k];
      if (!it) {
        await pool.query('DELETE FROM votes WHERE item_key = $1', [k]);
        await pool.query('DELETE FROM ip_last_change WHERE item_key = $1', [k]);
        continue;
      }
      // Replace this item's voter rows with the current in-memory set.
      await pool.query('DELETE FROM votes WHERE item_key = $1', [k]);
      for (const [ipHash, v] of Object.entries(it.voters || {})) {
        await pool.query(
          `INSERT INTO votes (item_key, ip_hash, vote, changes, cookie_hash, ua_hash, user_id)
           VALUES ($1,$2,$3,$4,$5,$6,NULL)`,
          [k, ipHash, v.vote, v.changes || 0, v.cookieHash || null, v.uaHash || null]);
      }
      await pool.query('DELETE FROM ip_last_change WHERE item_key = $1', [k]);
      for (const [ipHash, ms] of Object.entries(it.ipLastChange || {})) {
        await pool.query('INSERT INTO ip_last_change (item_key, ip_hash, changed_at) VALUES ($1,$2,$3)',
          [k, ipHash, new Date(ms).toISOString()]);
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    for (const [ipHash, count] of Object.entries((ratings.ipDay || {})[today] || {})) {
      await pool.query(
        `INSERT INTO ip_day (day, ip_hash, count) VALUES ($1,$2,$3)
         ON CONFLICT (day, ip_hash) DO UPDATE SET count = EXCLUDED.count`,
        [today, ipHash, count]);
    }
    await pool.query(
      `INSERT INTO meta (key, value) VALUES ('spikes', $1), ('admin', $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify((ratings.meta || {}).spikes || []), JSON.stringify((ratings.meta || {}).admin || {})]);
  } catch (e) {
    console.warn('[db] persistRatingState failed (in-memory votes still work):', e.message);
  }
}

// ---------- Seen Shorts (Update 38) ----------
// In-memory fallback for local mode: viewer_hash -> Set(videoId). In
// Postgres mode the seen_shorts table is the store. The client ALSO keeps
// its own copy in localStorage and re-syncs it on each /shorts visit, so
// in local mode a redeploy does not actually lose the list for a returning
// browser (the server just re-learns it). Viewer identity = the browser
// cookie hash (stable per browser even if the IP changes); the IP hash is
// stored alongside as a second signal. Raw IPs / cookies never stored.
const seenMemory = new Map(); // viewerHash -> Set(videoId)

async function getSeen(viewerHash) {
  if (!viewerHash) return new Set();
  if (isPostgres()) {
    try {
      const r = await pool.query('SELECT video_id FROM seen_shorts WHERE viewer_hash = $1', [viewerHash]);
      return new Set(r.rows.map((row) => row.video_id));
    } catch (e) {
      console.warn('[db] getSeen failed:', e.message);
      return seenMemory.get(viewerHash) || new Set();
    }
  }
  return seenMemory.get(viewerHash) || new Set();
}

async function addSeen(viewerHash, ipHash, videoIds) {
  const ids = [...new Set((videoIds || []).filter(Boolean))].slice(0, 500);
  if (!viewerHash || !ids.length) return 0;
  let set = seenMemory.get(viewerHash);
  if (!set) { set = new Set(); seenMemory.set(viewerHash, set); }
  for (const id of ids) set.add(id);
  if (isPostgres()) {
    try {
      for (const id of ids) {
        await pool.query(
          `INSERT INTO seen_shorts (viewer_hash, video_id, ip_hash) VALUES ($1,$2,$3)
           ON CONFLICT (viewer_hash, video_id) DO NOTHING`,
          [viewerHash, id, ipHash || null]);
      }
    } catch (e) {
      console.warn('[db] addSeen failed (in-memory + localStorage copies still work):', e.message);
    }
  }
  return ids.length;
}

async function resetSeen(viewerHash) {
  if (!viewerHash) return;
  seenMemory.delete(viewerHash);
  if (isPostgres()) {
    try { await pool.query('DELETE FROM seen_shorts WHERE viewer_hash = $1', [viewerHash]); }
    catch (e) { console.warn('[db] resetSeen failed:', e.message); }
  }
}

// ---------- Suggestions (Update 47 + 48) ----------
// List-only in v1: stored in Postgres when connected, otherwise in a
// local suggestions.json (same fallback as ratings/durations — works
// everywhere, resets on redeploy without a database). The admin list
// reads through these same functions, so it works in both modes.
const SUGGESTIONS_FILE = path.join(__dirname, 'suggestions.json');
function loadSuggestionsFile() {
  try { return JSON.parse(fs.readFileSync(SUGGESTIONS_FILE, 'utf8') || '[]'); }
  catch (e) { return []; }
}
function saveSuggestionsFile(list) {
  try { fs.writeFileSync(SUGGESTIONS_FILE + '.tmp', JSON.stringify(list, null, 2)); fs.renameSync(SUGGESTIONS_FILE + '.tmp', SUGGESTIONS_FILE); }
  catch (e) { console.warn('[suggestions] could not save suggestions file:', e.message); }
}
function suggestionRow(r) {
  return {
    id: r.id, type: r.type, channel_name: r.channel_name || null, channel_url: r.channel_url || null,
    genre: r.genre || null, message: r.message || null, where_happened: r.where_happened || null,
    name: r.name || null, email: r.email || null,
    subs_check: r.subs_check != null ? Number(r.subs_check) : null, status: r.status || 'pending',
    created_at: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
  };
}
async function saveSuggestion(s) {
  if (isPostgres()) {
    try {
      const r = await pool.query(
        `INSERT INTO suggestions (type, channel_name, channel_url, genre, message, where_happened, name, email, ip_hash, subs_check, channel_key, cookie_hash)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [s.type, s.channel_name || null, s.channel_url || null, s.genre || null, s.message || null,
         s.where_happened || null, s.name || null, s.email || null, s.ip_hash || null, s.subs_check != null ? s.subs_check : null,
         s.channel_key || null, s.cookie_hash || null]);
      return suggestionRow(r.rows[0]);
    } catch (e) {
      // 23505 = unique-violation on (channel_key, ip_hash): a second
      // identical submission from the same person lost the race with the
      // first (Update 65). Report it as a duplicate, not an error.
      if (e && e.code === '23505') return { duplicate: true };
      console.warn('[db] saveSuggestion failed, falling back to local file:', e.message);
    }
  }
  const list = loadSuggestionsFile();
  // File fallback dedupe (Update 65, reworked Update 70): same channel
  // key (from the URL only — never the name) + same person (IP hash or
  // cookie hash), still open (pending/approved/reviewed).
  if (s.channel_key) {
    const dup = list.find((x) => x.status !== 'rejected'
      && (x.ip_hash === s.ip_hash || (s.cookie_hash && x.cookie_hash === s.cookie_hash))
      && x.channel_key === s.channel_key);
    if (dup) return { duplicate: true };
  }
  const row = { ...s, id: Date.now() + Math.floor(Math.random() * 1000), status: 'pending', created_at: new Date().toISOString() };
  list.push(row);
  saveSuggestionsFile(list);
  return suggestionRow(row);
}
// Update 65, reworked Update 70 — has this person (same IP hash OR
// same cookie hash) already suggested this channel, with the suggestion
// still open (pending / approved / reviewed — a rejected one may be
// suggested again)? Matches on the normalised channel key (from the
// URL only) only. Used for the pre-check; the DB unique index on
// (channel_key, ip_hash) is the backstop for two identical submissions
// racing each other.
async function findDuplicateSuggestion({ channelKey, ipHash, cookieHash }) {
  const isDup = (row) => {
    if (!row || row.status === 'rejected') return false;
    if (channelKey && row.channel_key === channelKey) return true;
    return false;
  };
  const matchesSubmitter = (row) => row.ip_hash === ipHash || (cookieHash && row.cookie_hash === cookieHash);
  if (isPostgres()) {
    try {
      const r = await pool.query(
        `SELECT * FROM suggestions WHERE (ip_hash = $1 OR cookie_hash = $2)
         AND status <> 'rejected' ORDER BY created_at DESC LIMIT 50`,
        [ipHash || null, cookieHash || null]);
      const row = r.rows.map(suggestionRow).find((x) => matchesSubmitter(x) && isDup(x));
      return row || null;
    } catch (e) {
      console.warn('[db] findDuplicateSuggestion failed:', e.message);
    }
  }
  const list = loadSuggestionsFile();
  const row = list.map(suggestionRow).find((x) => matchesSubmitter(x) && isDup(x));
  return row || null;
}
async function listSuggestions() {
  if (isPostgres()) {
    try {
      const r = await pool.query('SELECT * FROM suggestions ORDER BY created_at DESC, id DESC');
      return r.rows.map(suggestionRow);
    } catch (e) {
      console.warn('[db] listSuggestions failed:', e.message);
      return loadSuggestionsFile().map(suggestionRow).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }
  }
  return loadSuggestionsFile().map(suggestionRow).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}
async function setSuggestionStatus(id, status) {
  const allowed = ['pending', 'approved', 'rejected', 'reviewed'];
  if (!allowed.includes(status)) return null;
  if (isPostgres()) {
    try {
      const r = await pool.query('UPDATE suggestions SET status = $1 WHERE id = $2 RETURNING *', [status, Number(id)]);
      if (r.rows.length) return suggestionRow(r.rows[0]);
    } catch (e) {
      console.warn('[db] setSuggestionStatus failed:', e.message);
    }
    return null;
  }
  const list = loadSuggestionsFile();
  const row = list.find((x) => String(x.id) === String(id));
  if (!row) return null;
  row.status = status;
  saveSuggestionsFile(list);
  return suggestionRow(row);
}

async function close() {
  if (pool) { try { await pool.end(); } catch (_) { /* ignore */ } pool = null; mode = 'local'; }
}

module.exports = {
  SCHEMA,
  initPostgres, isPostgres, getMode, getDbError, query,
  persistVideos, loadVideos,
  persistDurations, loadDurations,
  loadRatings, persistRatingState,
  getSeen, addSeen, resetSeen,
  saveSuggestion, findDuplicateSuggestion, listSuggestions, setSuggestionStatus,
  close,
};
