/**
 * SmallTube — server
 * Node + Express. No YouTube Data API key needed.
 *
 * How updates work (hybrid, all internal — no separate RSS service):
 *  1. WebSub push (Google hub, pubsubhubbub.appspot.com): YouTube pings us
 *     at POST /api/websub when a subscribed channel uploads / edits a video.
 *     Near-instant, zero polling. Subscriptions are renewed every 3 days.
 *  2. RSS polling as a backstop (Update 69 — rolling): the server cycles
 *     through the channels in small slices (45 channels every 5 minutes,
 *     ~1 request/second, 6h cooldown kept), so the whole list is re-checked
 *     roughly once an hour but polling is ALWAYS running in the background
 *     while the service is awake — no manual Refresh needed. A full sweep
 *     still runs at startup (in the background) and on manual Refresh.
 *     Results are cached in memory — the site NEVER fetches RSS on a page
 *     view. NOTE: polling only runs while the service is awake. On
 *     Render's free tier the service spins down after ~15 min idle, so
 *     polling pauses until the next visit wakes it; Starter ($7/mo)
 *     stays awake and polls continuously.
 *
 * Persistence (Update 26 + 31): votes, durations and the video cache live
 * in Postgres when DATABASE_URL is set and reachable (Neon free tier
 * recommended — see README "Database"). Without it, everything still
 * works from local JSON files + in-memory cache; data just won't survive
 * a redeploy/restart on Render. The database is a reminder, never a gate.
 *
 * Future accounts (Update 32): the votes table has a nullable user_id
 * column from the start (NULL in v1 — no accounts, no login UI).
 *
 * Embedded-video revenue: videos are embedded with YouTube's official
 * iframe player. Any ads shown in an embedded video pay YouTube and the
 * video owner, NOT the SmallTube site owner.
 */
const express = require('express');
const compression = require('compression'); // Mobile-load fix (2026-12-04): gzip everything — /api/channels was 3.5MB uncompressed because nothing gzipped at all
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const Parser = require('rss-parser');
const store = require('./store'); // Postgres persistence (Update 26) + local-file fallback
const { sleep, videoIdFromLink, thumbFor, cleanDescription, parseISO8601Duration, rawDescFor, isShortVideo, detectVideoLanguage, isEnglishVideo, SHORTS_MAX_SECONDS } = require('./util');
const { classifyVideo } = require('./video-classify'); // Video-level categories (Update 107)
const VIDEO_VOCAB = require('./video-vocab.json'); // lane -> parent map, for parent-token expansion

const app = express();
app.set('trust proxy', true); // so req.ip is the real visitor IP behind Render's proxy
// Mobile-load fix (2026-12-04): gzip all text responses (JSON API + static
// app.js / index.html / CSS). Before this, a mobile refresh downloaded
// 3.5MB of raw JSON for /api/channels alone. compression() must come
// before express.static and the routes so it wraps them.
app.use(compression());
const PORT = process.env.PORT || 3000;
const WEB_SUB_SECRET = process.env.WEB_SUB_SECRET || '';
const HUB_URL = 'https://pubsubhubbub.appspot.com/subscribe';
const POLL_INTERVAL_MS = 60 * 60 * 1000; // 60 minutes — full-cycle target for the rolling poller
const STAGGER_MS = 1000; // 1 second between channel fetches
// Rolling poller (Update 69): slice size / interval are env-overridable
// ONLY so tests can use a short interval (POLL_SLICE_INTERVAL_MS,
// POLL_SLICE_SIZE). Production defaults: 90 channels every 5 minutes —
// 2,469 channels cycle in ~2.3 hours. Update 97 (Justin: don't push
// YouTube — the old 4.5-hour cycle was already fine): slice doubled from
// 45, stagger UNCHANGED at 1 sec between fetches, so the fastest rate
// YouTube ever sees is still 1 request/sec — only the idle gap between
// slices shrinks, and each channel is checked ~10x/day instead of ~5x.
// The 429/503 Retry-After backoff in fetchChannel is still the guard
// if YouTube ever complains.
const ROLLING_SLICE_INTERVAL_MS = Math.max(1000, parseInt(process.env.POLL_SLICE_INTERVAL_MS || '300000', 10) || 300000);
const ROLLING_SLICE_SIZE = Math.max(1, parseInt(process.env.POLL_SLICE_SIZE || '90', 10) || 90);
const RENEW_INTERVAL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days
// Cooldown (Update 67): once a channel's fetch finds a NEW video, that
// channel is skipped by the RSS sweep for the next 6 hours — most
// creators upload at most daily/weekly, so re-checking a minute later is
// wasted requests. The next sweep after the cooldown still fetches the
// channel, so back-to-back uploads are still caught, just up to 6 hours
// later. WebSub push notifications are NOT cooled down: a push only fires
// when YouTube says something new, and its fetch is what (re)starts the
// cooldown. Only a fetch that already knew the channel counts: the very
// first fetch (startup, or a newly added channel) just populates its last
// 15 videos and does NOT start a cooldown, so a restart never silences
// the backstop sweep for 6 hours. In-memory only — a restart clears
// cooldowns, which is fine: the next sweep just checks everything once.
const COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours
const cooldownUntil = new Map(); // channel_id -> epoch ms when the cooldown ends

// ---------- SmallTube ratings (own rating, NOT YouTube's) ----------
// There is NO official public YouTube % liked: YouTube removed public
// dislike counts in Dec 2021, the API no longer returns them, and RSS
// gives no likes/views at all. So SmallTube keeps its OWN thumbs up/down
// rating per video and per channel. See README "Ratings" for the full
// rules and anti-gaming mitigations.
const RATINGS_FILE = process.env.RATINGS_FILE || path.join(__dirname, 'ratings.json');
const MIN_VOTES_TO_SHOW = parseInt(process.env.MIN_VOTES_TO_SHOW || '10', 10); // % shown only at/above this
const MAX_VOTES_PER_IP_PER_DAY = parseInt(process.env.MAX_VOTES_PER_IP_PER_DAY || '20', 10); // max total votes per IP per day
const IP_CHANGE_COOLDOWN_MS = parseInt(process.env.RATINGS_CHANGE_COOLDOWN_MS || '3600000', 10); // 1h per IP per item after a vote change
const SPIKE_THRESHOLD = parseInt(process.env.RATINGS_SPIKE_THRESHOLD || '20', 10); // votes on one item within 1 hour
const RATING_SALT = WEB_SUB_SECRET || 'smalltube-v1';

// ---------- Durations + view counts (Update 20 + 21 + 71) ----------
// RSS gives no duration and no view count. Two sources, both optional
// and best-effort:
//  PRIMARY: YouTube Data API key (YOUTUBE_API_KEY env) — videos.list
//           part=contentDetails,statistics, batched 50 IDs per call,
//           1 quota unit per call — one call returns BOTH the duration
//           and the viewCount for all 50 videos, so views cost no extra
//           quota. No key set = this path is skipped, site unaffected.
//  FALLBACK: parse the watch page's ytInitialPlayerResponse
//           lengthSeconds / viewCount. Bounded (newest 30 missing videos
//           per poll, 2s apart), cached, failures tolerated — never
//           blocks the feed.
// Durations AND view counts are cached per video ID in durations.json
// (local mode) and in the Postgres durations table when connected
// (Update 26) so they persist across restarts / redeploys. A new video
// shows immediately with NO badge and NO view count; both appear in
// place once the background fetch succeeds. Never invented, never 0:00,
// never a 0 view count — unknown means "not shown".
// Views CHANGE over time (durations don't), so cached view counts are
// re-fetched every 24h via the API (VIEW_REFRESH_MS). A full refresh of
// ~6,000 videos is ~120 API calls = ~120 quota units, well inside the
// free 10,000/day. The page-parse fallback only fills views that are
// missing entirely — stale views are refreshed by the API only, so the
// fallback never grinds through thousands of pages a day.
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || '';
// AdSense publisher ID (banner reminder only — see README "AdSense"):
// when set in Render as ADSENSE_CLIENT_ID (ca-pub-...), the AdSense setup
// item in the top banner auto-hides. No live ad code is wired to this
// flag yet — that is a follow-up once Google approves the site.
const ADSENSE_CLIENT_ID = process.env.ADSENSE_CLIENT_ID || '';
// Test override for the YouTube API base URL (Update 63 test only —
// defaults to the real API; a test can point it at a local mock).
const YT_API_BASE = (process.env.YOUTUBE_API_BASE || 'https://www.googleapis.com/youtube/v3').replace(/\/+$/, '');

// ---------- Suggestions (Update 47 + 48) ----------
// The header "Contact us" button collects channel suggestions +
// general feedback + bug reports. LIST-ONLY in v1: they are stored
// (Postgres when connected,
// suggestions.json fallback otherwise) and read in the private admin
// list at /admin/suggestions. Suggested channels are NEVER auto-added.
// Admin access: a simple password from the ADMIN_PASSWORD env var (set
// in Render > Environment). If ADMIN_PASSWORD is unset, the admin page
// is DISABLED entirely — there is no default/guessable password.
// Notification presence (Update 48): RESEND_API_KEY / DISCORD_WEBHOOK_URL
// are only CHECKED for presence here (to drive the banner reminder).
// Nothing is sent in v1 — see the TODO in notifyNewSuggestion().
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const NOTIFY_RESEND = !!process.env.RESEND_API_KEY;
const NOTIFY_DISCORD = !!process.env.DISCORD_WEBHOOK_URL;
const MAX_SUGGESTIONS_PER_IP_PER_HOUR = 5;
const suggestRate = new Map(); // ipHash -> [epochMs of accepted suggestions]
const adminSessions = new Map(); // token -> expiryMs (24h)
const DURATIONS_FILE = process.env.DURATIONS_FILE || path.join(__dirname, 'durations.json');
// Channel avatars (Update 96, Justin: via the YouTube Data API, NOT
// page-parse/download — no image files are stored anywhere, nothing to
// host, upload or commit. The server fetches each channel's thumbnail
// URL from channels.list snippet (batched 50, 1 quota unit per call —
// ~50 units for all 2,469 channels) and the browser loads the picture
// straight from YouTube's CDN. URLs are cached in avatars.json (same
// atomic tmp+rename pattern as durations.json) so a restart doesn't
// re-spend quota; without YOUTUBE_API_KEY nothing is fetched and no
// avatar is shown, exactly like the duration/view-count fallbacks.
const AVATARS_FILE = process.env.AVATARS_FILE || path.join(__dirname, 'avatars.json');
let channelAvatars = new Map(); // channel_id -> avatar URL (yt3.ggpht.com)
const FALLBACK_MAX_PER_POLL = parseInt(process.env.DURATION_FALLBACK_MAX_PER_POLL || '30', 10);
const FALLBACK_STAGGER_MS = 2000;
// Update 112 (Shorts-leak fix): how often the startup/manual full poll
// kicks the duration sweeper mid-poll (every N channels). Overridable
// for tests (MID_POLL_SWEEP_EVERY=2 fires it after every 2 channels).
const MID_POLL_SWEEP_EVERY = Math.max(1, parseInt(process.env.MID_POLL_SWEEP_EVERY || '500', 10) || 500);
const VIEW_REFRESH_MS = 24 * 60 * 60 * 1000; // re-fetch cached view counts daily via the API (Update 71)
const DURATION_FALLBACK_ENABLED = process.env.DURATION_FALLBACK_ENABLED !== '0';

const parser = new Parser({
  customFields: { item: [['media:thumbnail', 'thumbnail', { keepArray: false }], ['media:group', 'mediaGroup']] },
  timeout: 20000,
});

const channelsPath = path.join(__dirname, 'channels.json');
function loadChannelsFile() {
  try {
    const data = JSON.parse(fs.readFileSync(channelsPath, 'utf8'));
    return data.channels || [];
  } catch (e) {
    console.warn('[channels] could not read channels.json:', e.message);
    return channels;
  }
}
let channels = loadChannelsFile();
let byId = new Map(channels.map((c) => [c.channel_id, c]));

// ---------- Graduated channels (Update 63, final rule) ----------
// A channel added UNDER 500K that later grows OVER 500K is NOT removed
// and gets NO separate alumni page. It is marked graduated (one-way) and
// gets a "Graduated" badge on cards / channel / watch pages, a Graduated
// filter, and its videos move to the VERY END of the main feed (after
// all non-graduated videos, newest-first within the graduated section).
// It stays searchable and its channel/watch pages stay visitable.
// Channels over 500K at ADD time are still rejected outright —
// graduation only applies to channels that grew past it while listed.
// Data lives on the channel entry in channels.json: graduated (bool) +
// graduated_at ("YYYY-MM") + subscribers (latest known count).
const GRAD_THRESHOLD = 500000;
const isGraduated = (c) => !!c && c.graduated === true;
const graduatedLabel = (c) => {
  if (!isGraduated(c)) return '';
  const at = String(c.graduated_at || '');
  const m = at.match(/^(\d{4})-(\d{2})$/);
  if (!m) return 'Graduated';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `Graduated ${months[Number(m[2]) - 1] || ''} ${m[1]}`.trim();
};
function persistChannelsFile() {
  // Rewrite channels.json with the current in-memory channel list
  // (graduation flips). The file watcher reloads it; the in-memory list
  // is already updated by the caller, so a reload is a no-op.
  try {
    const data = JSON.parse(fs.readFileSync(channelsPath, 'utf8'));
    data.channels = channels;
    fs.writeFileSync(channelsPath + '.tmp', JSON.stringify(data, null, 1));
    fs.renameSync(channelsPath + '.tmp', channelsPath);
  } catch (e) { console.warn('[graduated] could not persist channels.json:', e.message); }
}

// Database mode (Update 26 + 31): 'postgres' when DATABASE_URL is set and
// the server can connect, otherwise 'local-files'. Never gates anything:
// the site works end-to-end in both modes.
let dbMode = 'local-files';
let dbOk = false;
let dbError = null;
const dbConfigured = !!process.env.DATABASE_URL;

// In-memory cache: videoId -> video object. Never persisted to disk
// (Render free tier loses disk on restart; the cache rebuilds on boot).
let videos = new Map();
// Warmup state (preload, Justin 2026-12-08 — Update 109 felt really
// slow right after deploy). feedWarm means the sorted feed + slim
// channel list have been precomputed once after boot, so the first
// visitor's request is served from a warm cache instead of paying for
// the first full sort + slim build. It does NOT mean the startup poll
// is done — pollRunning / lastPollAt still say that.
let feedWarm = false;
let feedWarmAt = null;
let slimChannelsCache = null;
let slimChannelsCacheVersion = -1;
let slimChannelsVersion = 0;
function invalidateSlimChannels() { slimChannelsVersion++; }
let channelStatus = new Map(); // channel_id -> { lastFetched, lastOk, lastError, count }
let lastPollAt = null;
let lastPollOk = 0;
let pollRunning = false; // guard: never run two polls/slices at once
let lastSliceAt = null;
let lastSliceChannels = 0;
let lastSliceOk = 0;
let rollingCursor = 0; // next channel index for the rolling poller
let rollingCycles = 0; // full cycles through all channels completed
let websubEvents = 0;

// ---------- Ratings storage ----------
// In-memory shape (same in both modes):
// { version: 1,
//   items: { "video:ID": { up, down, voters: { "<ipHash>": { vote: "up"|"down", changes: 0, cookieHash, uaHash } }, ipLastChange: { "<ipHash>": epochMs } },
//            "channel:ID": { ... } },
//   ipDay: { "2026-12-03": { "<ipHash>": count } },   // per-IP daily vote cap
//   meta: { spikes: [ { time, key, votesLastHour } ],  // vote-spike log for Justin to review
//           admin: { "video:ID": { frozen: false, reset: false, note: "" } } } }
// Raw IPs are NEVER stored — only SHA-256 hashes. No accounts, no logins.
// In Postgres mode this state is ALSO written to the votes / ip_day /
// ip_last_change / meta tables (store.persistRatingState). The votes table
// has a nullable user_id column (NULL in v1) so anonymous votes can later
// be linked to accounts without a schema rebuild (Update 32).
let ratings = { version: 1, items: {}, ipDay: {}, meta: { spikes: [], admin: {} } };
const spikeTimes = new Map(); // key -> [epoch ms of recent votes] (in-memory only)

function applyAdminResets() {
  // Admin reset: Justin can set meta.admin["video:ID"].reset = true in
  // ratings.json (or the meta table) to wipe that item's votes (e.g. after
  // spotting abuse). Applied once on boot, then the flag is cleared.
  let didReset = false;
  for (const [key, adm] of Object.entries(ratings.meta.admin)) {
    if (adm && adm.reset) {
      delete ratings.items[key];
      ratings.meta.admin[key].reset = false;
      didReset = true;
      console.log(`[ratings] admin reset applied: votes cleared for ${key}`);
    }
  }
  return didReset;
}
function loadRatings() {
  try {
    const raw = JSON.parse(fs.readFileSync(RATINGS_FILE, 'utf8'));
    if (raw && typeof raw === 'object' && raw.items) {
      ratings = { version: 1, items: raw.items || {}, ipDay: raw.ipDay || {}, meta: raw.meta || { spikes: [], admin: {} } };
      ratings.meta.spikes = ratings.meta.spikes || [];
      ratings.meta.admin = ratings.meta.admin || {};
      console.log(`[ratings] loaded ${Object.keys(ratings.items).length} rated items from ${RATINGS_FILE}`);
    }
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn('[ratings] could not load ratings file, starting empty:', e.message);
  }
  if (applyAdminResets()) saveRatings();
  pruneIpDay();
}
// ---------- Ratings file write, debounced (Update 111, audit item 10) ----------
// The ratings.json rewrite used to run on EVERY vote (full stringify +
// tmp write + rename). Now the file write is debounced: at most one
// write per 5s, with a pending write flushed by timer. The Postgres
// write-through in saveRatings() below is NOT debounced — a vote is
// still durable in Postgres before the response returns.
let ratingsFileDirty = false;
let ratingsFileTimer = null;
let lastRatingsFileWriteMs = 0;
function flushRatingsFile() {
  if (ratingsFileTimer) { clearTimeout(ratingsFileTimer); ratingsFileTimer = null; }
  if (!ratingsFileDirty) return;
  ratingsFileDirty = false;
  try {
    const tmp = RATINGS_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(ratings, null, 2));
    fs.renameSync(tmp, RATINGS_FILE);
    lastRatingsFileWriteMs = Date.now();
  } catch (e) { console.warn('[ratings] could not save ratings file:', e.message); }
}
function scheduleRatingsFileWrite() {
  ratingsFileDirty = true;
  if (ratingsFileTimer) return; // a flush is already scheduled
  const sinceLast = Date.now() - lastRatingsFileWriteMs;
  if (sinceLast >= 5000) { flushRatingsFile(); return; }
  ratingsFileTimer = setTimeout(flushRatingsFile, 5000 - sinceLast);
}
// Flush any pending debounced write on shutdown so a vote cast just
// before a SIGTERM/SIGINT is not lost from the local file. The handler
// only writes the file, then exits with the signal's usual code.
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => { try { flushRatingsFile(); } catch (_) { /* ignore */ } process.exit(0); });
}
async function saveRatings(changedKey) {
  // Local-file write (debounced, Update 111 — see above) + Postgres
  // write-through when connected. Callers await this so a vote is
  // durable (in Postgres) before the response returns.
  scheduleRatingsFileWrite();
  try { await store.persistRatingState(ratings, changedKey); } catch (e) { console.warn('[ratings] Postgres write-through failed:', e.message); }
}
function pruneIpDay() {
  const today = new Date().toISOString().slice(0, 10);
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  for (const d of Object.keys(ratings.ipDay)) if (d !== today && d !== y) delete ratings.ipDay[d];
}
function hashOf(str) { return crypto.createHash('sha256').update(RATING_SALT + '|' + str).digest('hex'); }
// Voter identity (Update 14): the IP hash is the main gate — one counted
// vote per IP per item. Cookie + user-agent hashes are the second check.
function voterIdentity(req) {
  return {
    ipHash: hashOf(`ip|${req.ip}`),
    cookieHash: hashOf(`cookie|${req.voterCookie}`),
    uaHash: hashOf(`ua|${req.headers['user-agent'] || ''}`),
  };
}
function userVoteFor(item, ident) {
  if (!item || !item.voters) return null;
  const e = item.voters[ident.ipHash];
  if (!e) return null;
  // Only the same browser (same cookie) sees its own vote as "mine".
  return e.cookieHash === ident.cookieHash ? e.vote : null;
}
function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function wilsonScore(up, down) {
  // Wilson score lower bound (95% confidence). Ranks a 200-vote 92% above
  // a 2-vote 100%, so a handful of early votes can't top the chart.
  const n = up + down;
  if (n === 0) return 0;
  const z = 1.96, phat = up / n, denom = 1 + (z * z) / n;
  const centre = phat + (z * z) / (2 * n);
  const delta = z * Math.sqrt((phat * (1 - phat) + (z * z) / (4 * n)) / n);
  return (centre - delta) / denom;
}
function ratingSummary(key, userVote) {
  const it = ratings.items[key] || { up: 0, down: 0 };
  const total = it.up + it.down;
  const frozen = !!(ratings.meta.admin[key] && ratings.meta.admin[key].frozen);
  return {
    key, up: it.up, down: it.down, total,
    // % liked is only shown once an item has enough votes to mean anything.
    pct: total >= MIN_VOTES_TO_SHOW ? Math.round((100 * it.up) / total) : null,
    display: total >= MIN_VOTES_TO_SHOW,
    wilson: wilsonScore(it.up, it.down),
    userVote: userVote || null,
    frozen,
  };
}
function recordSpike(key) {
  const now = Date.now();
  const arr = (spikeTimes.get(key) || []).filter((t) => now - t < 3600000);
  arr.push(now);
  spikeTimes.set(key, arr);
  if (arr.length >= SPIKE_THRESHOLD) {
    const last = ratings.meta.spikes.filter((sp) => sp.key === key).pop();
    if (!last || now - new Date(last.time).getTime() > 3600000) {
      const entry = { time: new Date(now).toISOString(), key, votesLastHour: arr.length };
      ratings.meta.spikes.push(entry);
      if (ratings.meta.spikes.length > 100) ratings.meta.spikes = ratings.meta.spikes.slice(-100);
      console.warn(`[ratings] SPIKE: ${arr.length} votes in the last hour on ${key} — review meta.spikes in ratings.json; freeze/reset via meta.admin if it looks like abuse`);
    }
  }
}
loadRatings();

// ---------- Duration cache ----------
let durations = { version: 1, durations: {} }; // videoId -> { seconds, source, fetchedAt, failures, lastTriedAt }
function loadDurations() {
  try {
    const raw = JSON.parse(fs.readFileSync(DURATIONS_FILE, 'utf8'));
    if (raw && typeof raw === 'object' && raw.durations) durations = raw;
    console.log(`[duration] loaded ${Object.keys(durations.durations).length} cached durations from ${DURATIONS_FILE}`);
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn('[duration] could not load durations file, starting empty:', e.message);
  }
}
async function saveDurations() {
  try {
    const tmp = DURATIONS_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(durations, null, 2));
    fs.renameSync(tmp, DURATIONS_FILE);
  } catch (e) { console.warn('[duration] could not save durations file:', e.message); }
  try { await store.persistDurations(durations.durations); } catch (e) { console.warn('[duration] Postgres write-through failed:', e.message); }
}

// ---------- Channel avatars (Update 96) ----------
function loadAvatars() {
  try {
    const raw = JSON.parse(fs.readFileSync(AVATARS_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      channelAvatars = new Map(Object.entries(raw).filter(([, v]) => typeof v === 'string' && v));
      console.log(`[avatar] loaded ${channelAvatars.size} cached avatars from ${AVATARS_FILE}`);
    }
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn('[avatar] could not load avatars file, starting empty:', e.message);
  }
}
async function saveAvatars() {
  try {
    const tmp = AVATARS_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(channelAvatars), null, 2));
    fs.renameSync(tmp, AVATARS_FILE);
  } catch (e) { console.warn('[avatar] could not save avatars file:', e.message); }
}
function applyAvatarsToChannels() {
  // Attach the cached URL onto each in-memory channel object, so every
  // endpoint that returns channels (full /api/channels via ...c spread,
  // /api/search, /api/video) carries it with no per-endpoint work.
  // The slim list builds explicit objects, so it reads c.avatar too.
  for (const c of channels) c.avatar = channelAvatars.get(c.channel_id) || null;
  // Avatars changed, so a cached slim list would serve stale pictures.
  invalidateSlimChannels();
}
async function fetchChannelAvatars(ids) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    try {
      const r = await fetch(`${YT_API_BASE}/channels?part=snippet&id=${batch.map(encodeURIComponent).join(',')}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) { console.warn(`[avatar] channels.list HTTP ${r.status} — skipping this round`); return out; }
      const d = await r.json();
      for (const item of (d.items || [])) {
        const th = item && item.snippet && item.snippet.thumbnails;
        const url = (th && th.medium && th.medium.url) || (th && th.default && th.default.url) || null;
        if (url) out.set(item.id, url);
      }
    } catch (e) {
      console.warn('[avatar] channels.list failed:', e.message);
      return out;
    }
  }
  return out;
}
async function refreshAvatars(reason, onlyMissing = false) {
  if (!YOUTUBE_API_KEY) {
    console.log('[avatar] no YOUTUBE_API_KEY — avatars skipped (channel cards show no picture until a key is set)');
    return 0;
  }
  const ids = onlyMissing
    ? channels.filter((c) => !channelAvatars.has(c.channel_id)).map((c) => c.channel_id)
    : channels.map((c) => c.channel_id);
  if (!ids.length) { console.log(`[avatar] refresh (${reason}): nothing to fetch — all ${channels.length} avatars cached`); return 0; }
  const fresh = await fetchChannelAvatars(ids);
  if (!fresh.size) return 0;
  let changed = 0;
  for (const [id, url] of fresh) if (channelAvatars.get(id) !== url) { channelAvatars.set(id, url); changed++; }
  applyAvatarsToChannels();
  if (changed) await saveAvatars();
  console.log(`[avatar] refresh (${reason}): ${fresh.size} avatars read, ${changed} new/changed`);
  return fresh.size;
}
function durationBackoffMs(failures) {
  // Retry on the next polling cycle, with backoff: 1h, 2h, 4h ... capped at 24h.
  return Math.min(60 * Math.pow(2, Math.min(failures || 0, 5)), 1440) * 60 * 1000;
}
function durationDue(videoId) {
  const d = durations.durations[videoId];
  if (!d || !d.seconds || d.seconds <= 0) {
    if (!d) return true;
    return Date.now() - new Date(d.lastTriedAt || 0).getTime() >= durationBackoffMs(d.failures || 0);
  }
  return false;
}
function storeDuration(videoId, seconds, source) {
  if (!seconds || seconds <= 0) return false;
  // Merge-preserving (Update 106): the old wholesale replace wiped the
  // views/language fields stored on the same entry. Keep them.
  const d = durations.durations[videoId] || { seconds: null, source: null, fetchedAt: null, failures: 0 };
  d.seconds = seconds; d.source = source; d.fetchedAt = new Date().toISOString(); d.failures = 0; d.lastTriedAt = new Date().toISOString();
  durations.durations[videoId] = d;
  const v = videos.get(videoId);
  if (v) {
    const wasUnknown = v.durationSeconds == null;
    const flipsToShort = seconds <= SHORTS_MAX_SECONDS && !v.isShort;
    v.durationSeconds = seconds; v.durationSource = source;
    // Update 111: keep the stamped isShort current — a duration learned
    // after ingest can newly qualify a video as a Short, and the
    // /api/videos + /api/shorts filters trust the stamped flag (they
    // only fall back to isShortVideo() when isShort is undefined).
    // Update 112: the cutoff is SHORTS_MAX_SECONDS (180s), not a
    // hardcoded 120 — a 2–3 min Short learned late must flip too.
    if (flipsToShort) v.isShort = true;
    // Update 114: a newly learned duration changes main-feed
    // eligibility either way — unknown-duration videos are hidden
    // there, so a long video must APPEAR once its duration is known
    // and a Short must drop out. Bump the version-keyed feed caches
    // on the first stamp (at most once per video: durationDue is
    // false once seconds exist) or on the Short flip.
    if (wasUnknown || flipsToShort) videosVersion++;
  }
  return true;
}
function markDurationFailed(videoId) {
  const d = durations.durations[videoId] || { seconds: null, source: null, fetchedAt: null, failures: 0 };
  d.failures = (d.failures || 0) + 1;
  d.lastTriedAt = new Date().toISOString();
  durations.durations[videoId] = d;
}
// ---------- View counts (Update 71) ----------
// Stored in the SAME per-video cache entry as the duration, so one
// durations.json / Postgres row carries both. views=null means unknown
// (never shown, never 0). viewsDue: no count yet, or the cached count is
// older than VIEW_REFRESH_MS (24h) — views change, durations don't.
function storeViews(videoId, views, source) {
  if (views == null || !Number.isFinite(views) || views < 0) return false;
  const d = durations.durations[videoId] || { seconds: null, source: null, fetchedAt: null, failures: 0 };
  d.views = Math.floor(views);
  d.viewsSource = source;
  d.viewsFetchedAt = new Date().toISOString();
  durations.durations[videoId] = d;
  const v = videos.get(videoId);
  if (v) { v.viewCount = d.views; v.viewCountSource = source; }
  return true;
}
// ---------- Video language (Update 106, Justin 2026-12-07 — C1 Cyberchase) ----------
// Stored on the SAME per-video cache entry as duration/views, so one
// durations.json / Postgres row carries all three. language is 'en' or
// 'non-en'; languageSource 'api' means the YouTube snippet fields said
// so (authoritative), 'heuristic' means the title/description check.
// Unknown (no entry) is treated as English by isEnglishVideo.
function storeLanguage(videoId, lang, source) {
  if (lang !== 'en' && lang !== 'non-en') return false;
  const d = durations.durations[videoId] || { seconds: null, source: null, fetchedAt: null, failures: 0 };
  d.language = lang;
  d.languageSource = source;
  d.languageFetchedAt = new Date().toISOString();
  durations.durations[videoId] = d;
  const v = videos.get(videoId);
  if (v) { v.language = lang; v.languageSource = source; }
  return true;
}
function viewsDue(videoId) {
  const d = durations.durations[videoId];
  if (!d || d.views == null) return true;
  const at = d.viewsFetchedAt ? new Date(d.viewsFetchedAt).getTime() : 0;
  return Date.now() - at >= VIEW_REFRESH_MS;
}
async function fetchDurationsApi(ids) {
  // Batched, 50 IDs per call. Returns the IDs still missing durations
  // afterwards. One call returns BOTH duration and viewCount for the
  // whole batch (part=contentDetails,statistics) — same 1 quota unit,
  // so view counts cost no extra quota (Update 71). Update 106: snippet
  // rides along in the same call (still 1 unit) for the video language.
  const missing = [];
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    try {
      // Uses YT_API_BASE so the endpoint is overridable in tests
      // (default is the real Google API). Same base as the
      // graduation subscriber check.
      const url = `${YT_API_BASE}/videos?part=contentDetails,statistics,snippet&id=${batch.join(',')}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) }); // Update 111: timeout (audit item 7) — a hung API call must not stall the sweeper
      if (!res.ok) { console.warn(`[duration] API videos.list HTTP ${res.status} — will fall back to page parse for this batch`); missing.push(...batch); continue; }
      const data = await res.json();
      const got = new Set();
      for (const item of data.items || []) {
        const sec = parseISO8601Duration(item.contentDetails && item.contentDetails.duration);
        if (sec && sec > 0) { storeDuration(item.id, sec, 'api'); got.add(item.id); }
        const vc = item.statistics && item.statistics.viewCount != null ? Number(item.statistics.viewCount) : null;
        if (vc != null && Number.isFinite(vc) && vc >= 0) storeViews(item.id, vc, 'api');
        // Update 106: snippet rides along in the same call (still 1 quota
        // unit) — capture the video language; authoritative over the
        // title/description heuristic.
        const sn = item.snippet || {};
        const apiLang = (sn.defaultAudioLanguage || sn.defaultLanguage || '').toLowerCase();
        if (apiLang) storeLanguage(item.id, apiLang.startsWith('en') ? 'en' : 'non-en', 'api');
      }
      for (const id of batch) if (!got.has(id)) missing.push(id);
    } catch (e) {
      console.warn('[duration] API fetch failed:', e.message);
      missing.push(...batch);
    }
    await sleep(200);
  }
  return missing;
}
function parseViewCountFromWatchPage(html) {
  // Best-effort only (Update 71): prefer the viewCount inside
  // videoDetails (the VIDEO's count, not the channel's), bounded so a
  // huge page cannot run away. Falls back to the first viewCount in the
  // page. Returns a number or null — never guessed.
  const m = html.match(/"videoDetails":[\s\S]{0,8000}?"viewCount":"?(\d+)"?/)
    || html.match(/"viewCount":"?(\d+)"?/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
async function fetchDurationsFallback(ids) {
  // Bounded, slow, failure-tolerated watch-page parse. Only the newest
  // missing videos, 2s apart, so YouTube is never hammered. One page
  // fetch also yields the viewCount (Update 71) — no extra requests.
  const todo = ids.slice(0, FALLBACK_MAX_PER_POLL);
  for (const id of todo) {
    try {
      const res = await fetch(`https://www.youtube.com/watch?v=${id}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' },
        signal: AbortSignal.timeout(15000), // Update 111: timeout (audit item 7)
      });
      if (!res.ok) { markDurationFailed(id); continue; }
      const html = await res.text();
      const m = html.match(/"lengthSeconds":"?(\d+)"?/);
      const sec = m ? parseInt(m[1], 10) : null;
      if (sec && sec > 0) storeDuration(id, sec, 'page');
      else markDurationFailed(id);
      const vc = parseViewCountFromWatchPage(html);
      if (vc != null) storeViews(id, vc, 'page');
    } catch (e) {
      markDurationFailed(id);
    }
    await sleep(FALLBACK_STAGGER_MS);
  }
  if (ids.length > todo.length) console.log(`[duration] fallback capped at ${todo.length} videos this cycle (${ids.length - todo.length} still missing, retried next cycle)`);
}
function attachCachedDurations() {
  // Durations persist in durations.json across restarts, but video objects
  // are rebuilt on every poll — so re-attach cached durations each cycle.
  // Without this, a restart would lose every badge until a re-fetch.
  // Same for cached view counts (Update 71) and API languages (Update 106).
  for (const [id, d] of Object.entries(durations.durations)) {
    const v = videos.get(id);
    if (!v || !d) continue;
    if (d.seconds && d.seconds > 0) {
      const wasUnknown = v.durationSeconds == null;
      const flipsToShort = d.seconds <= SHORTS_MAX_SECONDS && !v.isShort;
      v.durationSeconds = d.seconds; v.durationSource = d.source;
      // Update 111: a cached duration <= SHORTS_MAX_SECONDS qualifies
      // the video as a Short — keep the stamped flag current (see
      // storeDuration). Update 112: 180s, not a hardcoded 120.
      // Update 114: same as storeDuration — a re-attached duration
      // can newly qualify a video for the main feed (or flip it to a
      // Short); bump so the version-keyed caches rebuild.
      if (flipsToShort) v.isShort = true;
      if (wasUnknown || flipsToShort) videosVersion++;
    }
    if (d.views != null && d.views >= 0) { v.viewCount = d.views; v.viewCountSource = d.viewsSource; }
    if (d.language === 'en' || d.language === 'non-en') { v.language = d.language; v.languageSource = d.languageSource || 'api'; }
  }
}
let durationsRunning = false;
async function fetchDurations(reason) {
  // Runs in the background AFTER a poll — never delays the feed. New
  // videos appear immediately without a badge; badges appear in place
  // once these fetches succeed (frontend re-checks /api/durations).
  // Guard (Update 69): never run two duration fetches at once — the
  // 2s-apart fallback can take ~60s, and overlapping runs would double
  // the watch-page requests and race the cache writes.
  if (durationsRunning) { console.log(`[duration] ${reason}: skipped — a duration fetch is already running`); return; }
  durationsRunning = true;
  try {
    attachCachedDurations();
    // Update 111 (audit item 4): sortedVideos() ONCE per run (it was
    // called twice) and a Set for viewsMissing membership (the old
    // Array.includes scan was O(n^2) — ~4.2s at live scale).
    const all = sortedVideos();
    const missing = all.filter((v) => durationDue(v.videoId)).map((v) => v.videoId);
    // View counts: videos with NO count at all always need one; videos
    // whose count is older than 24h need a refresh (API only — the
    // fallback never re-fetches stale counts, see the header comment).
    const viewsMissing = all.filter((v) => durations.durations[v.videoId] == null || durations.durations[v.videoId].views == null).map((v) => v.videoId);
    const viewsMissingSet = new Set(viewsMissing);
    const viewsStale = all.filter((v) => !viewsMissingSet.has(v.videoId) && viewsDue(v.videoId)).map((v) => v.videoId);
    if (!missing.length && !viewsMissing.length && !viewsStale.length) return;
    console.log(`[duration] ${reason}: ${missing.length} videos need durations, ${viewsMissing.length} need view counts, ${viewsStale.length} have stale view counts`);
    let stillMissing = missing;
    if (YOUTUBE_API_KEY) {
      // One API pass over the union: a single videos.list call returns
      // both duration and viewCount per video, so the stale-view refresh
      // costs no extra quota beyond the calls already needed.
      const union = [...new Set([...missing, ...viewsMissing, ...viewsStale])];
      stillMissing = await fetchDurationsApi(union);
      console.log(`[duration] API path done, ${missing.filter((id) => !stillMissing.includes(id)).length} durations found, ${stillMissing.length} still missing`);
    } else if (reason === 'startup') {
      console.log('[duration] no YOUTUBE_API_KEY set — API path skipped (duration badges will use the page-parse fallback only; view counts stay hidden until a key is set)');
    }
    // Fallback covers missing durations AND videos with no view count at
    // all (one page fetch gives both). Stale view counts are API-only.
    const fallbackIds = [...new Set([...stillMissing, ...viewsMissing.filter((id) => durations.durations[id] == null || durations.durations[id].views == null)])];
    if (fallbackIds.length && DURATION_FALLBACK_ENABLED) {
      await fetchDurationsFallback(fallbackIds);
    }
    await saveDurations();
    console.log(`[duration] done: ${Object.keys(durations.durations).filter((id) => durations.durations[id].seconds).length} durations cached, ${Object.keys(durations.durations).filter((id) => durations.durations[id].views != null).length} view counts cached`);
  } finally { durationsRunning = false; }
}
loadDurations();
loadAvatars();
applyAvatarsToChannels();

async function fetchChannel(ch, { attempt = 1 } = {}) {
  const url = ch.rss_url;
  // Did we already know this channel (a previous fetch, ok or failed)?
  // Only then does finding a new video start the 6-hour sweep cooldown —
  // a first-ever fetch is just populating the channel, not a new upload.
  const seenBefore = channelStatus.has(ch.channel_id);
  try {
    const feed = await parser.parseURL(url);
    let added = 0;
    let changed = false; // Update 111 (audit item 6): videosVersion bumps only on a real change, not per fetch
    const fetched = []; // this channel's videos, for Postgres persistence
    for (const item of feed.items || []) {
      const videoId = videoIdFromLink(item.link) || (item.id || '').replace('yt:video:', '');
      if (!videoId) continue;
      // Keep a previously fetched duration: the video object is rebuilt
      // on every poll, and the duration cache is re-attached afterwards —
      // preserving it here means a restart never loses badges mid-poll.
      const prev = videos.get(videoId);
      if (!prev) added++;
      // Update 111 (audit items 5 + 13): compute the raw + cleaned
      // descriptions ONCE per item and reuse them below (cleanDescription
      // used to run twice per item and rawDescFor three times).
      const rawDesc = rawDescFor(item);
      const cleanedDesc = cleanDescription(rawDesc);
      const title = item.title || 'Untitled';
      const link = item.link || `https://www.youtube.com/watch?v=${videoId}`;
      const description = cleanedDesc || ch.blurb || ch.description || '';
      const descriptionSource = cleanedDesc ? 'rss' : ((ch.blurb || ch.description) ? 'channel_blurb' : 'none');
      // Update 111 (audit item 5): skip re-classifying an unchanged
      // video — if title + description + link are identical to the
      // cached video, keep its existing videoGenres instead of
      // re-running classifyVideo (~1ms/video, ~36s per full poll).
      // Language is likewise kept when already stamped (the API value
      // is authoritative; the heuristic only runs for unstamped videos).
      const unchanged = !!prev && prev.title === title && prev.description === description && prev.link === link;
      // Shorts detection at ingest (Update 36): raw description (before
      // cleaning strips hashtags) + title + link + any known duration.
      // The /api/shorts endpoint re-checks dynamically too, so a video
      // whose duration is learned later still qualifies.
      const isShort = isShortVideo({ title, description: rawDesc, link, durationSeconds: (prev && prev.durationSeconds) || null });
      // Language at ingest (Update 106, Justin 2026-12-07 — C1
      // Cyberchase): non-English videos must not show up in the feed.
      // Heuristic on title + raw description; an API language (when the
      // duration sweeper has fetched snippet fields) overwrites it via
      // attachCachedDurations. A previously stored API value is kept
      // across polls (API is authoritative over the heuristic).
      const language = (prev && prev.language) || detectVideoLanguage(title, rawDesc);
      const languageSource = (prev && prev.languageSource) || 'heuristic';
      const videoGenres = (unchanged && prev.videoGenres) ? prev.videoGenres : classifyVideo({ title, description: rawDesc, channel: ch });
      const video = {
        videoId,
        title,
        link,
        channelId: ch.channel_id,
        channelName: ch.name,
        channelHandle: ch.handle,
        genres: ch.genres || [],
        // Video-level category (Update 107, Justin 2026-12-07):
        // classify this video from its own title + raw RSS description
        // — never the channel blurb, so a video is never stamped with
        // its channel's own words. Recomputed at every poll and at
        // Postgres restore; nothing is stored in the database.
        // Update 111: skipped for unchanged videos (see above).
        videoGenres,
        subscribers: ch.subscribers,
        thumbnail: thumbFor(item, videoId),
        description,
        // 'rss' = cleaned real YouTube description; 'channel_blurb' = RSS
        // was empty (or cleaned to nothing) so the channel blurb is shown
        // instead — noted here, never a made-up video summary.
        descriptionSource,
        publishedAt: item.pubDate ? new Date(item.pubDate).toISOString() : null,
        publishedTs: item.pubDate ? Date.parse(item.pubDate) || 0 : 0,
        updatedAt: item.isoDate || null,
        // firstSeenAt (Update 96): when THIS server first cached the
        // video — stamped once, preserved across polls like duration /
        // viewCount, never re-stamped. The client uses it for the
        // session-only NEW rule (Refresh Feed): a video is NEW when it
        // was first cached after the visitor's page loaded. Postgres
        // restores it from first_seen_at at boot (store.js loadVideos);
        // first_seen_at is never overwritten by persistVideos' upsert.
        firstSeenAt: (prev && prev.firstSeenAt) || new Date().toISOString(),
        durationSeconds: (prev && prev.durationSeconds) || null,
        durationSource: (prev && prev.durationSource) || null,
        viewCount: (prev && prev.viewCount) || null, // Update 71: preserved across polls like the duration; null = unknown, never shown
        viewCountSource: (prev && prev.viewCountSource) || null,
        language, // Update 106: 'en' | 'non-en' (heuristic at ingest, API overwrites)
        languageSource, // 'heuristic' | 'api'
        isShort,
      };
      // Update 111 (audit items 6 + 9 + 11 + 23): stamp the derived
      // filter/search flags once here (isAdult, graduatedFlag, search
      // haystacks) so request paths read numbers/booleans instead of
      // re-deriving them per video per request.
      stampVideoDerived(video, ch);
      // Update 111 (audit item 6): did this video actually change?
      // A reclassified video gets a new videoGenres array (reference
      // check), an unchanged one reuses the old array.
      if (prev && (prev.title !== video.title || prev.description !== video.description || prev.link !== video.link || prev.thumbnail !== video.thumbnail || prev.publishedAt !== video.publishedAt || prev.isShort !== video.isShort || prev.videoGenres !== video.videoGenres)) changed = true;
      videos.set(videoId, video);
      fetched.push(video);
    }
    // Postgres mode: persist this channel's videos now (Update 27/30 —
    // a new channel's last 15 are stored on first fetch, not only on the
    // next hourly poll). Local mode: in-memory only, rebuilt from RSS.
    // Update 111 (audit item 13): fire-and-forget — the in-memory cache
    // above is already updated, so a slow DB write must not block the
    // poll's 1/sec stagger. Failures are logged by the caller here.
    if (fetched.length) store.persistVideos(fetched).catch((e) => console.warn('[db] persistVideos failed (in-memory cache still works):', e.message));
    channelStatus.set(ch.channel_id, { lastFetched: new Date().toISOString(), lastOk: true, lastError: null, count: (feed.items || []).length });
    if (added > 0 && seenBefore) {
      cooldownUntil.set(ch.channel_id, Date.now() + COOLDOWN_MS);
      console.log(`[poll] ${ch.name}: ${added} new video(s) — 6h sweep cooldown until ${new Date(Date.now() + COOLDOWN_MS).toISOString()}`);
    }
    // Update 111 (audit item 6): bump videosVersion ONLY when the fetch
    // actually added a video or changed an existing one. The old
    // `if (fetched.length)` bumped on every channel fetch even when
    // nothing changed, so the sorted-feed cache stayed cold through
    // the whole ~57-min startup poll.
    if (added > 0 || changed) videosVersion++;
    return { ok: true, added, count: (feed.items || []).length };
  } catch (err) {
    const status = err && err.statusCode;
    // Update 111 (audit item 7): NO retry inside the poll loop. The old
    // code slept up to 5 min here (Retry-After / exponential backoff),
    // stalling the whole slice/poll for one rate-limited channel. Now
    // the failure is logged and the poll moves on to the next channel
    // (skip-and-continue); the next rolling slice / poll retries it.
    // The retry sleep, when YouTube is ever retried elsewhere, is
    // capped at 60s.
    if (status === 429 || status === 503) {
      console.warn(`[poll] ${ch.name} got ${status} — skipping this cycle (next slice/poll retries it)`);
    }
    channelStatus.set(ch.channel_id, { lastFetched: new Date().toISOString(), lastOk: false, lastError: String(err && err.message ? err.message : err), count: 0 });
    console.warn(`[poll] ${ch.name} failed: ${err && err.message ? err.message : err}`);
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

// ---------- Graduation re-check (Update 63) ----------
// Subscriber counts are re-checked periodically and a channel that has
// grown to 500K+ while listed is flipped to graduated AUTOMATICALLY:
//  - WITH a YouTube Data API key: channels.list part=statistics,
//    batched 50 IDs per call (1 quota unit per call — ~7 units for
//    348 channels), once a day + on manual Refresh. RSS gives NO sub
//    counts, so without a key there is nothing to re-check from.
//  - WITHOUT a key: no auto-flip; Justin can still mark a channel
//    graduated by hand (set graduated: true + graduated_at in
//    channels.json — the file watcher picks it up, no redeploy needed).
// Graduation is ONE-WAY with no un-flip: a later dip back under 500K
// (a count wobble, a rounded figure) does NOT un-graduate a channel.
// Only the flip is persisted to channels.json (sub counts for
// non-graduated channels are not rewritten on every check).
async function fetchSubscriberCounts(ids) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    try {
      const r = await fetch(`${YT_API_BASE}/channels?part=statistics&id=${batch.map(encodeURIComponent).join(',')}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) { console.warn(`[graduated] subscriber check HTTP ${r.status} — skipping this round`); return out; }
      const d = await r.json();
      for (const item of (d.items || [])) {
        const n = item && item.statistics && item.statistics.subscriberCount;
        const v = n != null ? Number(n) : NaN;
        if (Number.isFinite(v)) out.set(item.id, v);
      }
    } catch (e) {
      console.warn('[graduated] subscriber check failed:', e.message);
      return out;
    }
  }
  return out;
}
function applySubscriberCounts(counts) {
  // Pure decision step (testable): for every channel with a fresh
  // reading, refresh the stored subscriber count so the number shown
  // on cards stays current; flip every listed channel whose latest
  // count is >= 500K and that is not graduated yet. Returns the
  // channels that were newly graduated. Graduation is one-way: an
  // already-graduated channel keeps its badge even if its count
  // later dips below 500K — only its stored count is updated.
  const flipped = [];
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  let changed = false;
  for (const ch of channels) {
    const latest = counts.get(ch.channel_id);
    if (latest == null) continue;
    if (latest !== ch.subscribers) { ch.subscribers = latest; changed = true; }
    if (latest < GRAD_THRESHOLD || isGraduated(ch)) continue;
    ch.graduated = true;
    ch.graduated_at = stamp;
    flipped.push(ch);
    console.log(`[graduated] ${ch.name} crossed 500K (${latest.toLocaleString('en-US')} subs) — graduated ${stamp}`);
  }
  if (flipped.length || changed) {
    persistChannelsFile();
    // Subscriber counts feed the slim list and graduation flips move
    // videos to the end of the feed — both warm caches are stale now.
    invalidateSlimChannels();
    // Update 111: a graduation flip must also flip the stamped
    // graduatedFlag on that channel's cached videos, or sortedVideos()
    // (which sorts on the stamp only) would keep them at the front
    // until their next poll rebuild.
    if (flipped.length) {
      const flippedIds = new Set(flipped.map((c) => c.channel_id));
      for (const v of videos.values()) if (flippedIds.has(v.channelId)) v.graduatedFlag = 1;
    }
    if (flipped.length) videosVersion++;
  }
  return flipped;
}
async function checkGraduation(reason) {
  if (!YOUTUBE_API_KEY) {
    console.log('[graduated] no YOUTUBE_API_KEY — automatic graduation check skipped (mark graduated by hand in channels.json if needed)');
    return [];
  }
  const counts = await fetchSubscriberCounts(channels.map((c) => c.channel_id));
  if (!counts.size) return [];
  const flipped = applySubscriberCounts(counts);
  console.log(`[graduated] check (${reason}): ${counts.size} counts read, ${flipped.length} newly graduated`);
  return flipped;
}

async function pollAll(reason) {
  // Update 69: guard — a rolling slice (or another full poll) already
  // running means this call skips instead of doubling YouTube requests.
  if (pollRunning) { console.log(`[poll] full poll (${reason}) skipped — a poll is already running`); return { ok: lastPollOk, skipped: 0, skippedRunning: true }; }
  pollRunning = true;
  console.log(`[poll] starting full poll (${reason}), ${channels.length} channels, staggered ${STAGGER_MS}ms`);
  let ok = 0;
  let skipped = 0;
  let fetchedCount = 0; // Update 112: mid-poll duration sweeps (below)
  try {
    for (const ch of channels) {
      // 6-hour cooldown: a channel that just had a new video found skips
      // this sweep entirely — no request is made, so no stagger sleep either.
      const until = cooldownUntil.get(ch.channel_id) || 0;
      if (Date.now() < until) { skipped++; continue; }
      const r = await fetchChannel(ch);
      if (r.ok) ok++;
      // Update 112 (Shorts-leak fix): durations used to be learned
      // ONLY after the whole poll finished (~57 min), so a Short whose
      // duration was still unknown looked like an ordinary video and
      // slipped into the main feed for the first hour after a deploy.
      // Kick the sweeper mid-poll, every 500 channels — fire-and-
      // forget, never awaited, so the poll's 1/sec stagger is untouched
      // and the durationsRunning guard serialises overlapping runs.
      // Each run fetches ONLY videos still missing durations (newest
      // first, so feed-served videos are covered early), so the total
      // YouTube API quota is the same as one end-of-poll sweep spread
      // out (~720 videos.list units for the full live set, 1 unit per
      // 50-video call, against the 10,000/day free quota). The
      // end-of-poll fetchDurations('startup') still runs afterwards
      // and picks up whatever is left.
      fetchedCount++;
      if (fetchedCount % MID_POLL_SWEEP_EVERY === 0) fetchDurations('mid-poll').catch((e) => console.warn('[duration]', e.message));
      await sleep(STAGGER_MS);
    }
    lastPollAt = new Date().toISOString();
    lastPollOk = ok;
    console.log(`[poll] done: ${ok}/${channels.length} channels OK, ${skipped} skipped (6h cooldown), ${videos.size} videos cached`);
    return { ok, skipped };
  } finally { pollRunning = false; }
}

// Rolling poller (Update 69): one slice of the channel list per tick.
// Same ~1 req/sec and same 6h cooldown as a full sweep, but the work is
// spread out — a slice every 5 minutes cycles through all 2,469 channels
// in ~2.3 hours (Update 97: slice 45 → 90), and polling is visibly
// running the whole time instead of only once an hour. The cursor wraps;
// each wrap is one full cycle.
async function pollSlice(reason) {
  if (!channels.length) return { ok: 0, skipped: 0 };
  if (pollRunning) { console.log(`[poll] slice (${reason}) skipped — a poll is already running`); return { ok: lastSliceOk, skipped: 0, skippedRunning: true }; }
  pollRunning = true;
  const start = rollingCursor;
  const slice = [];
  for (let i = 0; i < ROLLING_SLICE_SIZE; i++) slice.push(channels[(rollingCursor + i) % channels.length]);
  const wrapped = start + slice.length >= channels.length;
  rollingCursor = (rollingCursor + slice.length) % channels.length;
  if (wrapped) rollingCycles++;
  let ok = 0, skipped = 0, added = 0;
  try {
    console.log(`[poll] slice starting (${reason}): channels ${start + 1}-${start + slice.length} of ${channels.length} (cycle ${rollingCycles + 1})`);
    for (const ch of slice) {
      const until = cooldownUntil.get(ch.channel_id) || 0;
      if (Date.now() < until) { skipped++; continue; }
      const r = await fetchChannel(ch);
      if (r.ok) ok++;
      if (r.added) added += r.added;
      await sleep(STAGGER_MS);
    }
    lastSliceAt = new Date().toISOString();
    lastPollAt = lastSliceAt;
    lastSliceChannels = slice.length;
    lastSliceOk = ok;
    console.log(`[poll] slice done (${reason}): ${ok}/${slice.length} OK, ${skipped} cooldown-skipped, ${added} new video(s), cursor ${rollingCursor}/${channels.length}, ${videos.size} videos cached`);
    return { ok, skipped, added };
  } finally { pollRunning = false; }
  // Durations for any new videos are fetched by the caller (see the
  // rolling interval in app.listen), not here — a slice must never be
  // delayed by the slow 2s-apart duration fallback.
}

// ---------- WebSub ----------
function callbackUrl(req) {
  // Render gives us the public URL via the request itself.
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0];
  const host = req.headers.host;
  return `${proto}://${host}/api/websub`;
}
async function subscribeChannel(ch, baseUrl) {
  const params = new URLSearchParams({
    'hub.callback': `${baseUrl}/api/websub`,
    'hub.topic': ch.rss_url,
    'hub.mode': 'subscribe',
    'hub.verify': 'async',
    'hub.lease_seconds': '259200', // 3 days
  });
  if (WEB_SUB_SECRET) params.set('hub.secret', WEB_SUB_SECRET);
  try {
    const res = await fetch(HUB_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params.toString(), signal: AbortSignal.timeout(30000) }); // Update 111: 30s timeout (audit item 7)
    console.log(`[websub] subscribe ${ch.name}: HTTP ${res.status}`);
  } catch (e) {
    console.warn(`[websub] subscribe ${ch.name} failed: ${e.message}`);
  }
}
async function subscribeAll(baseUrl) {
  if (!WEB_SUB_SECRET) {
    console.warn('[websub] WEB_SUB_SECRET is not set — subscriptions will be unsigned. Set it in Render > Environment (see README). Still subscribing without a secret.');
  }
  // Update 111 (audit item 7): concurrent batches of 5 with a 500ms
  // pause between batches, instead of strictly sequential with 500ms
  // per channel (which took >= 28.5 min for 3,425 channels). Still
  // runs at +15s after boot / every 3 days — never in the poll path.
  for (let i = 0; i < channels.length; i += 5) {
    const batch = channels.slice(i, i + 5);
    await Promise.allSettled(batch.map((ch) => subscribeChannel(ch, baseUrl)));
    if (i + 5 < channels.length) await sleep(500);
  }
}

// ---------- channels.json watcher (Update 27) ----------
// When Justin adds a creator to channels.json (edit the file, push to
// GitHub, Render redeploys — or edits it live), the server picks the new
// channel up WITHOUT a restart: it fetches that channel's RSS feed right
// away and populates their last 15 videos immediately (stored in Postgres
// when connected, in-memory otherwise — Update 30: never wait for the
// database). If the first fetch fails, the next hourly poll retries and
// the channel page shows a "videos loading" state meanwhile.
let channelsWatcherTimer = null;
function watchChannelsFile(baseUrl) {
  try {
    fs.watch(channelsPath, () => {
      clearTimeout(channelsWatcherTimer);
      channelsWatcherTimer = setTimeout(async () => {
        const fresh = loadChannelsFile();
        const freshIds = new Set(fresh.map((c) => c.channel_id));
        const oldIds = new Set(channels.map((c) => c.channel_id));
        const added = fresh.filter((c) => !oldIds.has(c.channel_id));
        const removed = channels.filter((c) => !freshIds.has(c.channel_id));
        channels = fresh;
        byId = new Map(channels.map((c) => [c.channel_id, c]));
        applyAvatarsToChannels();
        buildChannelHaystacks(); // Update 111: /api/search haystacks follow channels.json
        // Update 111: a graduation flag edited by hand in channels.json
        // must reach the stamped graduatedFlag on cached videos too.
        for (const v of videos.values()) v.graduatedFlag = isGraduated(byId.get(v.channelId)) ? 1 : 0;
        // Channel list changed — the slim cache is stale (applyAvatars
        // already invalidated it) and the feed sort may be too, if a
        // graduation flag changed with the file.
        videosVersion++;
        for (const c of removed) console.log(`[channels] removed from channels.json: ${c.name} (${c.channel_id})`);
        for (const c of added) {
          console.log(`[channels] new channel in channels.json: ${c.name} — fetching its last 15 videos right away`);
          const r = await fetchChannel(c);
          if (r.ok) console.log(`[channels] ${c.name}: ${r.count} videos populated`);
          else console.log(`[channels] ${c.name}: first fetch failed, will retry on next poll`);
          subscribeChannel(c, baseUrl).catch((e) => console.warn(e));
        }
      }, 2000); // debounce: editors often write the file twice in a row
    });
    console.log('[channels] watching channels.json for new channels');
  } catch (e) {
    console.warn('[channels] could not watch channels.json:', e.message);
  }
}

// ---------- Update 111 helpers: rate limit, API cache headers, stamps ----------
// Heavy-read rate limit (audit item 1): cheap in-memory per-IP limiter
// for the expensive read endpoints only. 60 requests / minute / IP /
// endpoint is generous — a normal burst (feed + prefetch + Shorts +
// search) never trips it — but it stops one client retrying a ~7s
// request in a tight loop from starving the single Node thread for
// everyone else. /api/health and /api/channels?slim=1 are NOT limited
// (health must stay answerable; slim is a cached small body).
const RATE_LIMIT_MAX = 60;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const rateLimitBuckets = new Map(); // key "ip:endpoint" -> [epochMs]
function heavyReadLimiter(endpoint) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip || 'unknown'}:${endpoint}`;
    let arr = rateLimitBuckets.get(key) || [];
    arr = arr.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (arr.length >= RATE_LIMIT_MAX) {
      const retryAfter = Math.max(1, Math.ceil((arr[0] + RATE_LIMIT_WINDOW_MS - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ error: 'too many requests — slow down and try again shortly' });
    }
    arr.push(now);
    rateLimitBuckets.set(key, arr);
    // Bound the map: a burst of distinct IPs could grow it without
    // limit. Pruning is lazy (only when it gets big) so the hot path
    // stays a filter over one small array.
    if (rateLimitBuckets.size > 10000) {
      for (const [k, v] of rateLimitBuckets) {
        if (!v.some((t) => now - t < RATE_LIMIT_WINDOW_MS)) rateLimitBuckets.delete(k);
      }
    }
    next();
  };
}
const limitVideos = heavyReadLimiter('videos');
const limitSearch = heavyReadLimiter('search');
const limitShorts = heavyReadLimiter('shorts');
const limitChannelsFull = heavyReadLimiter('channels');
// Short Cache-Control for API reads (audit item 15): 30s private —
// the browser may reuse a feed/search/Shorts payload within a visit,
// but nothing is shared or stale for long.
function apiCacheHeaders(res) { res.set('Cache-Control', 'private, max-age=30'); }
// Strip per-video internal fields before serialising (audit item 11):
// _haystack / _qHaystack are ingest-time search indexes and must never
// leave the server. JSON.stringify would drop `undefined` values, but
// an explicit strip is cheaper to reason about than relying on that.
function stripInternal(v) {
  if (!v || v._haystack === undefined && v._qHaystack === undefined) return v;
  const { _haystack, _qHaystack, ...rest } = v;
  return rest;
}
// Length ranges parsed ONCE per request (audit item 23): the old
// lengthMatchesServer re-split + re-parsed every range string for
// every video. Callers parse once, then match with the parsed list.
function parseLengthRanges(selected) {
  const out = [];
  for (const range of selected || []) {
    const [minStr, maxStr] = String(range).split('-');
    const min = parseInt(minStr || '0', 10);
    const max = maxStr ? parseInt(maxStr, 10) : null;
    if (Number.isFinite(min)) out.push({ min, max });
  }
  return out;
}
function lengthMatchesParsed(seconds, parsed) {
  if (!parsed || !parsed.length) return true;
  // Update 82: selecting ALL ranges is "Any length".
  if (parsed.length >= LENGTH_RANGES_SERVER.length) return true;
  if (!seconds || seconds <= 0) return false;
  return parsed.some(({ min, max }) => seconds >= min && (max === null || seconds < max));
}

// ---------- API ----------
// Anonymous voter cookie: no login. One browser = one voter identity
// (cookie value + IP + user-agent, hashed). Set once, lasts a year.
app.disable('x-powered-by');
// Secure HTTP headers (Update 78) — set manually on EVERY response
// (helmet is NOT a dependency). CSP still allows YouTube embeds,
// AdSense placeholders, and the site's own scripts/styles; nothing else
// external is loaded (all client fetches are same-origin /api/*, all
// thumbnails come from i.ytimg.com). Update 114: script-src also
// allows https://www.youtube.com — the Shorts IFrame API script
// (iframe_api, loaded by loadShortsYTAPI) is a script, not an embed,
// and without it the API players behind the wider preload window can
// never be created (verified in headless testing: window.YT stayed
// undefined until this was added). No upgrade-insecure-requests —
// it would break local/scratch http testing. X-Frame-Options +
// frame-ancestors 'self' so the site itself can't be framed by others.
// Permissions-Policy disables the sensors/APIs the site never uses;
// accelerometer/gyroscope/magnetometer are left alone so the YouTube
// player is unaffected.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), serial=()');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' https://www.youtube.com https://pagead2.googlesyndication.com https://*.googlesyndication.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://i.ytimg.com https://*.ytimg.com https://*.ggpht.com https://*.googleusercontent.com https://www.youtube.com",
    "media-src 'self' https://*.youtube.com https://*.googlevideo.com",
    "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://*.youtube.com https://googleads.g.doubleclick.net https://*.googlesyndication.com",
    "connect-src 'self' https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://*.googlesyndication.com",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; '));
  next();
});
app.use((req, res, next) => {
  const cookies = parseCookies(req.headers.cookie || '');
  if (!cookies.st_voter) {
    const id = crypto.randomUUID();
    res.setHeader('Set-Cookie', `st_voter=${id}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`);
    req.voterCookie = id;
  } else {
    req.voterCookie = cookies.st_voter;
  }
  next();
});
app.use(express.raw({ type: '*/*', limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d' })); // Update 111 (audit item 15): 1-day browser cache for static assets. NO `immutable` — app.js / style.css / index.html are NOT fingerprinted, so a deploy must be able to replace them; ETag revalidation still applies.

// Mobile-load fix (2026-12-04): /api/videos, /api/search, /api/shorts and
// the duration sweeper ALL called sortedVideos(), which copied and
// re-sorted the whole ~21k-video cache on EVERY request. Cache the sorted
// array and rebuild it only when the video set actually changes —
// videosVersion is bumped once per channel fetch that adds/updates
// videos, and once after the Postgres load at boot. Callers only ever
// .filter()/.slice() the result (never sort/mutate in place), so sharing
// the cached array is safe.
let videosVersion = 0;
let sortedVideosCache = null;
let sortedVideosCacheVersion = -1;
function sortedVideos() {
  // Newest first — EXCEPT graduated channels' videos, which go at the
  // very end (Update 63 final): all non-graduated videos newest-first,
  // then graduated videos newest-first, with their Graduated badge.
  if (sortedVideosCache && sortedVideosCacheVersion === videosVersion) return sortedVideosCache;
  // Warmup optimisation: the old comparator called new Date() on every
  // comparison, so one rebuild parsed the same timestamps O(n log n)
  // times. Memoise a numeric timestamp per video once per rebuild
  // (publishedTs is stamped at ingest / Postgres restore too, so the
  // loop below is normally a no-op) and sort on numbers instead.
  for (const v of videos.values()) {
    if (v.publishedTs == null) v.publishedTs = v.publishedAt ? Date.parse(v.publishedAt) || 0 : 0;
  }
  const sorted = [...videos.values()].sort((a, b) => {
    // Update 111 (audit items 6 + 23): sort on the stamped numeric
    // graduatedFlag only — no byId.get() / isGraduated() calls in the
    // comparator. Stamped at ingest/restore by stampVideoDerived().
    const ga = a.graduatedFlag || 0;
    const gb = b.graduatedFlag || 0;
    return (ga - gb) || ((b.publishedTs || 0) - (a.publishedTs || 0));
  });
  sortedVideosCache = sorted;
  sortedVideosCacheVersion = videosVersion;
  return sorted;
}

// Default main-feed list, cached (Update 110, 2026-12-08, feed-speed
// fix): the plain homepage load runs the SAME filters on every
// request — adult out, non-English out, Shorts out — each a full pass
// over ~36k videos. Cache that filtered list and rebuild it only when
// videosVersion changes (same invalidation as sortedVideos, which it
// is built from). Only the plain main feed uses it: no channel, no
// text search, no genre/subs/length/graduated/newAfter/sort filter,
// and Shorts not opted in. Every filtered view keeps its own
// per-request filtering below, unchanged, so no filter semantics move.
// Update 112: kids videos are out of the plain main feed too (same
// four-filter shape) — kids content lives behind the Kids button.
// Update 114 (Justin, 2026-12-08): videos whose duration is still
// UNKNOWN are out too — RSS carries no duration, so a fresh Short
// would otherwise pop up in the feed until the duration sweeper
// learns it is <=180s and flips it to a Short. Once a duration is
// learned and it is over 180s the video appears as normal.
let defaultFeedCache = null;
let defaultFeedCacheVersion = -1;
function defaultFeedList() {
  if (defaultFeedCache && defaultFeedCacheVersion === videosVersion) return defaultFeedCache;
  const list = sortedVideos().filter((v) => !isVideoAdult(v) && isVideoEnglish(v) && !isVideoShort(v) && !isVideoKids(v) && v.durationSeconds != null);
  defaultFeedCache = list;
  defaultFeedCacheVersion = videosVersion;
  return list;
}

// Slim channel list, cached (preload, 2026-12-08): the client's first
// paint fetches ?slim=1, and rebuilding that 3,425-channel list from
// scratch on every first-paint request is pure repeat work. Cache it
// and rebuild only when the channel list changes (invalidateSlimChannels
// is called from applyAvatarsToChannels, the channels.json watcher and
// the graduation re-check). Same fields as before — no shape change.
function buildSlimChannels() {
  if (slimChannelsCache && slimChannelsCacheVersion === slimChannelsVersion) return slimChannelsCache;
  slimChannelsCache = channels.map((c) => ({
    channel_id: c.channel_id, name: c.name, handle: c.handle,
    avatar: c.avatar || null,
    subscribers: c.subscribers, sub_genre: c.sub_genre,
    secondary_sub_genre: c.secondary_sub_genre || null,
    additional_sub_genres: c.additional_sub_genres || [],
    genres: c.genres || [], graduated: !!c.graduated,
    adult: !!c.adult,
  }));
  slimChannelsCacheVersion = slimChannelsVersion;
  return slimChannelsCache;
}

// Warmup (preload, 2026-12-08): precompute the sorted feed and the slim
// channel list once, right after the Postgres restore, so the first
// visitor after a deploy/restart does not pay for the first full sort.
// Synchronous on purpose — it is one sort of the already-loaded cache,
// far cheaper than the classify-on-restore loop that just ran — and it
// runs BEFORE the startup poll starts, so the poll's per-channel
// videosVersion bumps do not steal the warm cache before anyone uses it.
// Never throws: a warmup failure must never block boot.
function warmFeedCache(reason) {
  const started = Date.now();
  try {
    const list = sortedVideos();
    const slim = buildSlimChannels();
    // Update 110: pre-warm the default filtered feed too, so the first
    // homepage request after boot is a cache hit, not a fresh
    // 36k-video filter pass.
    const feed = defaultFeedList();
    feedWarm = true;
    feedWarmAt = new Date().toISOString();
    console.log(`[warmup] ${reason}: feed warm in ${Date.now() - started}ms — ${list.length} videos sorted, ${feed.length} in default feed, ${slim.length} slim channels`);
  } catch (e) {
    console.warn('[warmup] failed (first request will build the cache lazily, as before):', e.message);
  }
}
// Update 111 (audit item 6): feedWarm is only a boot flag — it stays
// true forever after warmup even as videosVersion moves on. "Ready"
// means the CURRENT caches match the CURRENT videosVersion, so a poll
// that added videos makes the feed not-ready again until the caches
// rebuild (lazily, on the next request that needs them).
function feedIsWarm() {
  return feedWarm && sortedVideosCacheVersion === videosVersion && defaultFeedCacheVersion === videosVersion;
}

// Length-range matcher (Update 51, server side — same [min, max)
// semantics as the client: OR within length, unknown duration never
// matches when any range is selected, no ranges = no filtering).
const LENGTH_RANGES_SERVER = ['0-180', '180-300', '300-600', '600-1200', '1200-', '1800-']; // Update 112: first bucket is the Shorts range (0–180s), so "Under 3 min" and the Shorts opt-in stay the same bucket
function lengthMatchesServer(seconds, selected) {
  if (!selected || !selected.length) return true;
  // Update 82: selecting ALL ranges is "Any length" — see the client
  // lengthMatches() note. All-6 selected must not hide unknown durations.
  if (LENGTH_RANGES_SERVER.every((r) => selected.includes(r))) return true;
  if (!seconds || seconds <= 0) return false;
  return selected.some((range) => {
    const [minStr, maxStr] = String(range).split('-');
    const min = parseInt(minStr || '0', 10);
    const max = maxStr ? parseInt(maxStr, 10) : null;
    return Number.isFinite(min) && seconds >= min && (max === null || seconds < max);
  });
}

// Multi-tag (Update 79, reworded Update 114, Justin 2026-12-08): a channel's
// tags = primary sub_genre + secondary_sub_genre (the existing
// convention, e.g. True Crime with the Sarge) + additional_sub_genres
// (array, for a possible third tag). A channel carries a second or
// third tag ONLY when that tag fits the majority of the channel's
// content — a passing mention does not qualify (Justin's rule). ONE
// helper everywhere, so a multi-listed channel matches a filter on ANY
// of its tags and never appears twice (every filter below is a
// predicate over videos/channels, and a video belongs to exactly one
// channel). A video tag applies to that specific video: a video shows
// under its own classified tag, never under its channel's tag unless
// that is also the video's tag (see videoMatchesGenreSet).
function channelSubGenres(c) {
  if (!c) return [];
  const out = [];
  for (const g of [c.sub_genre, c.secondary_sub_genre, ...(c.additional_sub_genres || [])]) {
    if (g && !out.includes(g)) out.push(g);
  }
  return out;
}
const channelMatchesGenreSet = (c, set) => channelSubGenres(c).some((g) => set.has(g)) || (c.genres || []).some((g) => set.has(g));
// Adult detection (Update 108, Justin 2026-12-07 — Adult section CUT,
// no Adult view anywhere): there is no Adult parent, no age gate, no
// ?adult=1 admission. The four lanes below are DETECTION ONLY — a
// channel is adult if it is flagged adult: true in channels.json OR
// any of its lanes is an Adult lane, and a video is adult if its
// channel is adult OR its own classified lane (v.videoGenres) is an
// Adult lane. Adult videos are HIDDEN from everywhere — main feed,
// Kids, search, Shorts, channel pages, and direct watch links —
// never routed to a view. The two fully-adult channels (Girls Gotta
// Eat, Revere Glass) were removed from channels.json entirely, so no
// adult-flagged channel remains; the channel half of the predicate
// stays as defence in depth.
const ADULT_SUB_GENRES = new Set(['cannabis', 'smoking-vaping', 'gambling-casino', 'psychoactive-drugs']);
const isAdultChannel = (c) => !!c && (c.adult === true || channelSubGenres(c).some((g) => ADULT_SUB_GENRES.has(g)));
// Video-level adult detection (Update 108, item 11, Justin 2026-12-07):
// a video is adult if its CHANNEL is adult OR its own classified lane
// (v.videoGenres) is an Adult lane — a cannabis video from a kids
// channel is adult even though the channel is not. videoGenres is set
// at ingest and recomputed on Postgres restore, so this survives a
// restore. Precision matters more than recall here: a false adult
// classification hides an innocent video from the whole site, so adult
// lanes only win on solid evidence (see video-classify.js Rule 10) and
// the battery in src/fragments/update108-adult-accuracy.js must pass
// (12/12 true positives, 26/26 near-misses, 0 false positives) before
// this ships.
const isAdultVideo = (v) => !!v && (isAdultChannel(byId.get(v.channelId) || {}) || (v.videoGenres || []).some((g) => ADULT_SUB_GENRES.has(g)));
// Kids (Update 112, Justin 2026-12-08 — kids out of the main feed):
// a video is kids when its classified lane is a kids lane OR its
// channel is a kids-lane channel — the channel half is load-bearing:
// MrsMorrisReads (storytelling-kids) had only 9 of 16 live videos in
// kids lanes; the other 7 classify into travel-vlog, stand-up-comedy,
// sports-general and the like, so a lane-only rule would have left
// them in the main feed. Same shape as the adult rule above (channel
// OR video lane). The canonical lane list is VIDEO_VOCAB.kidsLanes —
// the same source video-classify.js uses for its KIDS set, so the two
// can never drift apart.
const KIDS_LANES_SET = new Set(VIDEO_VOCAB.kidsLanes || []);
const isKidsChannel = (c) => !!c && channelSubGenres(c).some((g) => KIDS_LANES_SET.has(g));
const isKidsVideo = (v, ch) => !!v && ((v.videoGenres || []).some((g) => KIDS_LANES_SET.has(g)) || isKidsChannel(ch || byId.get(v.channelId) || {}));
// ---------- Update 111 stamped per-video flags (audit items 6 + 9 + 11 + 23) ----------
// stampVideoDerived runs ONCE per video at ingest (fetchChannel) and at
// Postgres restore. Request paths then read cheap booleans/numbers
// instead of re-deriving them per video per request:
//   isAdult (boolean) — adult-channel or adult-lane video
//   isKids (boolean) — kids-channel or kids-lane video (Update 112)
//   graduatedFlag (0/1) — numeric, so sortedVideos() sorts on numbers
//   _haystack — lowercased title + description + channel, for /api/search
//   _qHaystack — lowercased title + channel, for /api/videos ?q=
// _haystack / _qHaystack are stripped by stripInternal() before any
// API response is serialised, and persistVideos() only sends named
// fields, so they never reach the client or the database.
function stampVideoDerived(v, ch) {
  if (!v) return v;
  const channel = ch || byId.get(v.channelId) || {};
  v.isAdult = isAdultVideo(v);
  v.isKids = isKidsVideo(v, channel);
  v.graduatedFlag = isGraduated(channel) ? 1 : 0;
  v._haystack = `${v.title || ''} ${(v.description || '')} ${v.channelName || ''}`.toLowerCase();
  v._qHaystack = `${v.title || ''} ${v.channelName || ''}`.toLowerCase();
  return v;
}
// Stamped-first predicates: trust the ingest stamp; fall back to the
// live check only when the stamp is missing (e.g. a video restored by
// an older build, or one whose stamp predates a flag change).
// isVideoShort falls back only when isShort is undefined — a stamped
// false stays false (a duration learned later flips the stamp via
// storeDuration / attachCachedDurations instead).
function isVideoAdult(v) { return v && v.isAdult === undefined ? isAdultVideo(v) : !!(v && v.isAdult); }
function isVideoEnglish(v) { return isEnglishVideo(v); } // util memoises onto v.language on first use
function isVideoShort(v) { return !v ? false : v.isShort === true || (v.isShort === undefined && isShortVideo(v)); }
function isVideoKids(v) { return v && v.isKids === undefined ? isKidsVideo(v) : !!(v && v.isKids); }
// Channel haystacks (audit item 11): lowercased channel search text,
// precomputed ONCE per channels.json load — /api/search used to
// re-join + re-lowercase every channel on every search.
let channelHaystacks = new Map(); // channel_id -> lowercased haystack
function buildChannelHaystacks() {
  channelHaystacks = new Map(channels.map((c) => [c.channel_id, [c.name, c.handle, ...channelSubGenres(c), ...(c.genres || []), ...(c.similar_to || []), c.blurb, c.why_similar].filter(Boolean).join(' ').toLowerCase()]));
}
buildChannelHaystacks();
// Video-level categories (Update 107, Justin 2026-12-07): the main
// feed, video search and Shorts filter on the VIDEO's classified lane
// (v.videoGenres, set at ingest), not its channel's lane. Update 108:
// the old broad-genre fallback (v.genres, the channel's broad names)
// is gone — see videoMatchesGenreSet. There is no Adult-parent special
// case any more (Adult cut, 2026-12-07): adult videos never match a
// genre set. Channel search keeps the channel matcher above — unchanged.
// expandGenreSet: parent tokens become their lanes. The client expands
// parents before calling /api/videos and /api/shorts, but /api/search
// receives raw tokens — a parent token there previously matched
// nothing, so channel-search parent selections were silently broken
// too; expanding here fixes both. A bare token expands ONLY when it
// is a parent id and NOT also a lane slug: 'cars' is both, and as a
// bare token it means the lane, never the parent (same rule as the
// client's parentIdOfToken).
const VIDEO_VOCAB_PARENTS = VIDEO_VOCAB.parents || {};
const VIDEO_VOCAB_LANES = VIDEO_VOCAB.lanes || {};
function expandGenreSet(set) {
  const out = new Set();
  for (const t of set || []) {
    const pid = t.startsWith('parent:') ? t.slice('parent:'.length) : (Object.prototype.hasOwnProperty.call(VIDEO_VOCAB_LANES, t) ? null : t);
    const lanes = pid ? VIDEO_VOCAB_PARENTS[pid] : null;
    if (lanes) lanes.forEach((g) => out.add(g));
    else out.add(t);
  }
  return out;
}
// Update 112: does this request explicitly select kids lanes? The
// expanded genre set is checked (parents expanded to their lanes),
// so Kids mode (all 28 lanes), a single kids lane, or a kids parent
// token all count as an explicit kids selection — and a kids video
// stays in the feed for those requests.
function requestSelectsKids(genre, genres) {
  const sets = [];
  if (genre) sets.push(expandGenreSet(new Set([genre])));
  if (genres) sets.push(expandGenreSet(new Set(String(genres).split(',').map((s) => s.trim()).filter(Boolean))));
  return sets.some((s) => [...s].some((g) => KIDS_LANES_SET.has(g)));
}
const videoMatchesGenreSet = (v, set) => {
  if (!set || !set.size) return true;
  if ((v.videoGenres || []).some((g) => set.has(g))) return true;
  // Update 108: the old (v.genres || []) fallback is GONE. v.genres is
  // the channel's BROAD genre names ("education", "vlog", "kids",
  // "family", "science"), and several of those collide with lane slugs
  // — so a video matched its channel's broad genres IN ADDITION to its
  // own lane, and per-lane counts summed past the feed total (first
  // seen on a 142-channel test server: education 60 extra, vlog 15
  // extra). The Update 107 rule is that a video NEVER falls back to
  // its channel's lane, and the fallback broke exactly that. Videos
  // match on videoGenres only now; channel search still uses the
  // channel matcher (channelMatchesGenreSet, untouched).
  // Update 108 (Adult cut): an adult video never matches a genre set —
  // the filters below exclude adult videos before matching anyway, and
  // there is no Adult view left to admit them into.
  return false;
};
const videoMatchesGenre = (v, genre) => videoMatchesGenreSet(v, expandGenreSet(new Set([genre])));

// ---------- Update 111: single-pass feed filter (audit items 9 + 23) ----------
// The old /api/videos ran up to ~8 chained .filter() passes over ~36k
// videos per request (adult, English, Shorts, genre, channel, subs,
// length, graduated, newAfter, q), each allocating a new 36k array.
// filterVideosOnce applies every predicate in ONE pass. Per-request
// setup (genre-set expansion, subscriber cap, length-range parsing)
// happens once, before the loop. Semantics are unchanged — see the
// per-predicate notes, which mirror the old chained filters exactly,
// including the carve-outs (text search keeps adult + non-English
// videos; channel pages keep non-English videos).
let filteredFeedCache = { key: '', version: -1, list: null }; // last filtered list, keyed by filter set + videosVersion
function filterVideosOnce(opts) {
  const { genre, genres, q, maxSubs, subs, lengthRanges, graduated, channel, wantsShorts, newAfter } = opts;
  const kidsSelected = opts.kidsSelected !== undefined ? opts.kidsSelected : requestSelectsKids(genre, genres);
  const singleGenreSet = genre ? expandGenreSet(new Set([genre])) : null;
  const genreSet = genres ? expandGenreSet(new Set(String(genres).split(',').map((s) => s.trim()).filter(Boolean))) : null;
  const caps = [];
  if (maxSubs) caps.push(Number(maxSubs));
  if (subs) String(subs).split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0).forEach((n) => caps.push(n));
  const cap = caps.length ? Math.max(...caps) : null;
  const parsedLength = lengthRanges ? parseLengthRanges(lengthRanges.filter((r) => LENGTH_RANGES_SERVER.includes(r))) : [];
  const needle = q ? String(q).toLowerCase() : null;
  const graduatedOnly = String(graduated) === '1';
  const out = [];
  for (const v of sortedVideos()) {
    // Adult (Update 108): hidden everywhere EXCEPT a text search
    // (?q= without ?channel=) — the old code filtered adult when
    // (!channel && !q) and when (channel), but not for q alone.
    if (!(q && !channel) && isVideoAdult(v)) continue;
    // Non-English (Update 106): hidden except on channel pages and
    // text searches.
    if (!channel && !q && !isVideoEnglish(v)) continue;
    // Shorts: excluded from the plain main feed unless opted in
    // (?shorts=1 or the 0-180 length range). Update 114 (Justin,
    // 2026-12-08): videos whose duration is still UNKNOWN are
    // excluded too — RSS carries no duration, so a fresh Short would
    // otherwise pop up in the feed until the duration sweeper learns
    // it is <=180s. Once a duration is learned and it is over 180s
    // the video appears as normal. Same scope as the Shorts
    // exclusion: plain main feed only, not channel pages (?channel=)
    // or text searches (?q=).
    if (!channel && !q && !wantsShorts && (isVideoShort(v) || v.durationSeconds == null)) continue;
    // Kids (Update 112): excluded from the plain main feed unless the
    // visitor explicitly selected kids lanes (Kids mode / ?genres=...).
    // Same carve-outs as Shorts: channel pages and text searches keep
    // kids videos, and a kids-lane genre selection keeps them too.
    if (!channel && !q && !kidsSelected && isVideoKids(v)) continue;
    if (singleGenreSet && !videoMatchesGenreSet(v, singleGenreSet)) continue;
    if (genreSet && genreSet.size && !videoMatchesGenreSet(v, genreSet)) continue;
    if (channel && v.channelId !== channel) continue;
    if (cap !== null && !(typeof v.subscribers === 'number' && v.subscribers <= cap)) continue;
    if (parsedLength.length && !lengthMatchesParsed(v.durationSeconds, parsedLength)) continue;
    if (graduatedOnly && (v.graduatedFlag !== undefined ? v.graduatedFlag : (isGraduated(byId.get(v.channelId)) ? 1 : 0)) !== 1) continue;
    if (newAfter && !(v.firstSeenAt && v.firstSeenAt > newAfter)) continue;
    if (needle && !((v._qHaystack || `${v.title || ''} ${v.channelName || ''}`.toLowerCase()).includes(needle))) continue;
    out.push(v);
  }
  return out;
}

app.get('/api/videos', limitVideos, (req, res) => {
  // Paginated feed (Update 64): ?limit= (default 30, max 100) &
  // ?offset= (default 0). The full video list is NEVER sent in one
  // response — the client loads 30 cards at a time as the user scrolls.
  // Server-side filters (same rules as the old client-side ones):
  //  ?genre= single sub-genre or broad genre (matches sub_genre too)
  //  ?genres=a,b multi sub-genres (OR)
  //  ?maxSubs= single cap | ?subs=a,b multi caps (highest cap wins)
  //  ?length=0-180,180-300,... multi ranges (OR within length)
  //  ?graduated=1 graduated videos only (default: all, graduated last)
  //  ?channel= one channel's videos | ?q= title/channel text search
  //  ?sort=top Top Rated (Wilson-smoothed, >= MIN_VOTES_TO_SHOW votes)
  //  ?shorts=1 include Shorts (main feed only — see below)
  //  Shorts on the MAIN feed (Update 69b, clarified): EXCLUDED by
  //  default — the homepage shows ONLY videos longer than 3 minutes
  //  unless the visitor opts in, in either of two ways: ?shorts=1
  //  (the "Show Shorts" toggle in the Filters panel) OR selecting the
  //  "Under 3 min" length range (?length= includes 0-180 — picking
  //  that range obviously means the visitor wants short videos, so
  //  it opts Shorts back in too). Update 114 (Justin 2026-12-08):
  //  videos whose duration is still UNKNOWN are excluded too — RSS
  //  carries no duration, so a fresh Short would otherwise pop up in
  //  the feed until the sweeper learns it is <=180s. Once a duration
  //  is learned and it is over 180s the video appears as normal. The
  //  exclusion applies ONLY to the plain main-feed listing — NOT to a
  //  channel page (?channel=, which must still show that channel's
  //  Shorts) and NOT to a text search (?q=). Detection is the existing
  //  best-effort rule: the stored isShort flag (duration <=180s at
  //  ingest, #shorts, or /shorts/ link) OR isShortVideo() re-checked
  //  against the video as it stands now (so a duration learned later
  //  can newly qualify a video as a Short). /shorts and /api/shorts
  //  are untouched — they still list Shorts.
  //  Kids on the MAIN feed (Update 112, Justin 2026-12-08): EXCLUDED
  //  by default, same shape as Shorts above — the homepage shows NO
  //  kids videos unless the visitor explicitly selects kids lanes
  //  (Kids mode sends all 28 kids lanes as ?genres=, or a single kids
  //  lane / kids parent token). The exclusion applies ONLY to the
  //  plain main-feed listing — NOT to a channel page (?channel=) and
  //  NOT to a text search (?q=). A video counts as kids when its
  //  classified lane is a kids lane OR its channel is a kids-lane
  //  channel (see isKidsVideo). /api/shorts is untouched.
  apiCacheHeaders(res); // Update 111 (audit item 15): private, max-age=30
  const { genre, genres, q, maxSubs, subs, length, graduated, channel, sort } = req.query;
  const lengthRanges = String(req.query.length || '').split(',').map((s) => s.trim()).filter(Boolean);
  const wantsShorts = String(req.query.shorts) === '1' || lengthRanges.includes('0-180');
  // Update 112: explicit kids selection (Kids mode / kids lane / kids
  // parent token). Computed once here so the filtered-feed cache key
  // below can distinguish kids-in from kids-out states.
  const kidsSelected = requestSelectsKids(genre, genres);
  // Update 110: the plain homepage load (no channel/search/genre/
  // subs/length/graduated/newAfter/sort, Shorts not opted in) takes the
  // cached default feed list instead of re-running the adult +
  // English + Shorts filters over ~36k videos per request. Any filter
  // present falls through to the single-pass filter below (Update 111,
  // audit item 9: one pass, not ~8 chained .filter() calls), whose
  // result is cached per filter set + videosVersion so page 1 +
  // prefetch page 2 share one filtered list. ?newAfter= bypasses that
  // cache — its cutoff moves every request.
  const plainMainFeed = !channel && !q && !genre && !genres && !maxSubs && !subs && !length && !graduated && !req.query.newAfter && sort !== 'top';
  let list;
  if (plainMainFeed && !wantsShorts) {
    list = defaultFeedList();
  } else if (!req.query.newAfter) {
    // Update 112: the cache key carries kidsSelected explicitly, so a
    // kids-in request (Kids mode) and a kids-out request (plain feed)
    // can never share a cached list even if their other params match.
    const cacheKey = JSON.stringify({ genre: genre || null, genres: genres || null, q: q || null, maxSubs: maxSubs || null, subs: subs || null, length: length || null, graduated: graduated || null, channel: channel || null, sort: sort || null, shorts: req.query.shorts || null, kids: kidsSelected });
    if (filteredFeedCache.key === cacheKey && filteredFeedCache.version === videosVersion && filteredFeedCache.list) {
      list = filteredFeedCache.list;
    } else {
      list = filterVideosOnce({ genre, genres, q, maxSubs, subs, lengthRanges, graduated, channel, wantsShorts, kidsSelected });
      filteredFeedCache = { key: cacheKey, version: videosVersion, list };
    }
  } else {
    list = filterVideosOnce({ genre, genres, q, maxSubs, subs, lengthRanges, graduated, channel, wantsShorts, kidsSelected, newAfter: String(req.query.newAfter) });
  }
  if (sort === 'top') {
    const order = new Map(
      Object.entries(ratings.items)
        .filter(([key, it]) => key.startsWith('video:') && (it.up + it.down) >= MIN_VOTES_TO_SHOW)
        .map(([key, it]) => ({ id: key.slice(6), wilson: wilsonScore(it.up, it.down), total: it.up + it.down }))
        .sort((a, b) => b.wilson - a.wilson || b.total - a.total)
        .map((x, i) => [x.id, i]));
    list = list.filter((v) => order.has(v.videoId)).sort((a, b) => order.get(a.videoId) - order.get(b.videoId));
  }
  const limit = Math.min(Math.max(parseInt(req.query.limit || '30', 10) || 30, 1), 100);
  const offset = Math.max(parseInt(req.query.offset || '0', 10) || 0, 0);
  const page = list.slice(offset, offset + limit);
  // Update 106: belt-and-braces page dedupe — the cache is a Map keyed
  // by videoId, so a page cannot contain the same video twice, but
  // never let a duplicate slip through to the client if the list is
  // ever built another way (the live test saw one title four times in
  // the feed). Order preserved; hasMore still reflects the full list.
  const seenPage = new Set();
  const dedupedPage = page.filter((v) => { if (seenPage.has(v.videoId)) return false; seenPage.add(v.videoId); return true; });
  res.json({ videos: dedupedPage.map(stripInternal), total: list.length, offset, limit, hasMore: offset + page.length < list.length, lastPollAt, channels: channels.length });
});

// GET /api/video/:id — one video (watch page when the video is not in
// the client's paged cache yet, e.g. a direct link / refresh).
// Update 108 (Adult cut): an adult video 404s here too — there is no
// Adult view to watch it in, so a direct link must not play it; the
// client navigates home on !r.ok, same as for an uncached video.
app.get('/api/video/:videoId', (req, res) => {
  const v = videos.get(req.params.videoId);
  if (!v) return res.status(404).json({ error: 'video not found (it may not be cached yet — try again after the next poll)' });
  if (isAdultVideo(v)) return res.status(404).json({ error: 'video not found' });
  res.json({ video: stripInternal(v), channel: byId.get(v.channelId) || null, graduated: isGraduated(byId.get(v.channelId)) });
});

// Serialised channel bodies, cached (Update 111, audit item 3): the
// full list is ~9.56 MB raw / ~1.93 MB gzipped at 3,425 channels and
// the slim list ~919 KB raw / ~164 KB gzipped — re-stringifying (and
// re-gzipping, ~310 ms for full) on every request was pure repeat CPU.
// Cache the JSON string per version and let compression gzip it;
// honour If-None-Match with a version ETag BEFORE serialising so a
// revalidation costs nothing. Full is keyed by slimChannelsVersion +
// videosVersion (videoCounts change as videos arrive); slim by
// slimChannelsVersion only. Note: the cached full body carries each
// channel's status as of the last video change, not as of the last
// fetch — status timestamps lag until the next video change.
let channelsFullCache = { key: '', body: null, etag: '' };
let channelsSlimCache = { key: '', body: null, etag: '' };
app.get('/api/channels', (req, res, next) => (req.query.slim === '1' ? next() : limitChannelsFull(req, res, next)), (req, res) => {
  // Mobile-load fix (2026-12-04): videoCount used to be computed PER
  // CHANNEL as [...videos.values()].filter(...) — O(channels × videos),
  // ~43M iterations at live scale (~21k videos × 2,061 channels) on
  // EVERY page load, single-threaded, blocking all other requests while
  // it ran. One pass over the videos now.
  // ?slim=1 — first-paint list only: id, name, handle, subs, lanes, the
  // graduated flag and the adult flag. That is all the feed, the filter
  // panels and the featured pick need (Update 106: the featured pick
  // must see `adult` at first paint, or an adult channel could be
  // picked before the full records backfill). It drops the long text fields (description,
  // blurb, why_similar, watch_first, vetting) plus status/videoCount:
  // ~9.56 MB raw / ~1.93 MB gzipped full → ~919 KB raw / ~164 KB gzipped
  // slim (measured 2026-12-08 at 3,425 channels; the old comment's
  // 3.5 MB / 802 KB full and 0.5 MB / 96 KB slim were from ~2,061
  // channels). Full records still load in the background after first
  // paint (the client merges them in place for the Channels tab and
  // watch/channel pages), and ?slim is never used for those.
  res.set('Cache-Control', 'private, max-age=60');
  if (req.query.slim === '1') {
    const key = `slim-${slimChannelsVersion}`;
    if (channelsSlimCache.key === key && channelsSlimCache.body !== null) {
      if (req.headers['if-none-match'] === channelsSlimCache.etag) return res.status(304).end();
      res.set('ETag', channelsSlimCache.etag);
      return res.type('application/json').send(channelsSlimCache.body);
    }
    const body = JSON.stringify(buildSlimChannels());
    channelsSlimCache = { key, body, etag: `"${key}"` };
    res.set('ETag', channelsSlimCache.etag);
    return res.type('application/json').send(body);
  }
  const key = `full-${slimChannelsVersion}-${videosVersion}`;
  if (channelsFullCache.key === key && channelsFullCache.body !== null) {
    if (req.headers['if-none-match'] === channelsFullCache.etag) return res.status(304).end();
    res.set('ETag', channelsFullCache.etag);
    return res.type('application/json').send(channelsFullCache.body);
  }
  const counts = new Map();
  for (const v of videos.values()) counts.set(v.channelId, (counts.get(v.channelId) || 0) + 1);
  const body = JSON.stringify(channels.map((c) => ({
    ...c,
    status: channelStatus.get(c.channel_id) || null,
    videoCount: counts.get(c.channel_id) || 0,
  })));
  channelsFullCache = { key, body, etag: `"${key}"` };
  res.set('ETag', channelsFullCache.etag);
  return res.type('application/json').send(body);
});

app.get('/api/health', (req, res) => {
  apiCacheHeaders(res); // Update 111 (audit item 15): private, max-age=30
  // db drives the in-site setup banner: 'postgres' hides it, anything
  // else shows it. dbError is set only when DATABASE_URL was configured
  // but the connection failed, so the banner can say so.
  // Update 111 (counter, audit §C): videosLive is the filtered-feed
  // total estimate — the cached default-feed list length when it is
  // current, else null — so the client can render a placeholder
  // counter immediately from health instead of waiting for the first
  // /api/videos page. Cheap: no filtering happens here. ready now
  // reflects the current cache version (feedIsWarm), not just a boot flag.
  const videosLive = (defaultFeedCache && defaultFeedCacheVersion === videosVersion) ? defaultFeedCache.length : null;
  res.json({ ok: true, site: 'SmallTube', channels: channels.length, graduated: channels.filter(isGraduated).length, videosCached: videos.size, videosLive, ready: feedIsWarm(), feedWarmAt, lastPollAt, lastPollOk, pollRunning, pollMode: 'rolling', pollSliceSize: ROLLING_SLICE_SIZE, pollSliceIntervalMs: ROLLING_SLICE_INTERVAL_MS, lastSliceAt, lastSliceChannels, lastSliceOk, rollingCursor, rollingCycles, websubEvents, ratingsItems: Object.keys(ratings.items).length, minVotesToShow: MIN_VOTES_TO_SHOW, db: dbMode, dbOk, dbConfigured, dbError: dbMode === 'postgres' ? null : dbError, notificationsConfigured: NOTIFY_RESEND || NOTIFY_DISCORD, notifications: { resend: NOTIFY_RESEND, discord: NOTIFY_DISCORD }, adminEnabled: !!ADMIN_PASSWORD, websubSecretConfigured: !!WEB_SUB_SECRET, apiKeyConfigured: !!YOUTUBE_API_KEY, adsenseConfigured: !!ADSENSE_CLIENT_ID, uptimeSec: Math.round(process.uptime()) });
});

// ---------- Ratings API ----------
// GET /api/ratings?keys=video:ID1,channel:ID2 — batch summaries.
app.get('/api/ratings', (req, res) => {
  apiCacheHeaders(res); // Update 111 (audit item 15): private, max-age=30
  const keys = String(req.query.keys || '').split(',').map((k) => k.trim()).filter(Boolean).slice(0, 100);
  const out = {};
  const ident = voterIdentity(req);
  for (const key of keys) {
    // Update 78: strict key shapes (video: 11-char ID, channel: UC…).
    if (!/^(video:[A-Za-z0-9_-]{11}|channel:UC[A-Za-z0-9_-]{22})$/.test(key)) continue;
    out[key] = ratingSummary(key, userVoteFor(ratings.items[key], ident));
  }
  res.json({ ratings: out, minVotesToShow: MIN_VOTES_TO_SHOW });
});

// GET /api/ratings/top?kind=video|channel&limit=20 — Top Rated.
// Only items with >= MIN_VOTES_TO_SHOW votes qualify, ranked by Wilson
// score (smoothed), then by total votes. Rating is an optional view —
// it never changes the homepage default, which is newest first.
app.get('/api/ratings/top', (req, res) => {
  apiCacheHeaders(res); // Update 111 (audit item 15): private, max-age=30
  const kind = req.query.kind === 'channel' ? 'channel' : 'video';
  const limit = Math.min(parseInt(req.query.limit || '20', 10) || 20, 200);
  const list = Object.entries(ratings.items)
    .filter(([key, it]) => key.startsWith(kind + ':') && (it.up + it.down) >= MIN_VOTES_TO_SHOW)
    .map(([key, it]) => ({ key, id: key.slice(kind.length + 1), up: it.up, down: it.down, total: it.up + it.down, pct: Math.round((100 * it.up) / (it.up + it.down)), wilson: wilsonScore(it.up, it.down) }))
    .sort((a, b) => b.wilson - a.wilson || b.total - a.total)
    .slice(0, limit);
  res.json({ kind, minVotes: MIN_VOTES_TO_SHOW, items: list });
});

// POST /api/ratings/vote { kind: "video"|"channel", id, vote: "up"|"down" }
// (Update 71) Client-facing vote errors are neutral — they never mention
// IP addresses or vote limits per IP. Enforcement is unchanged (one counted
// vote per IP per item, server-side); only the wording changed.
// Rules (Updates 13 + 14, strongest practical v1 without accounts):
// - ONE counted vote per IP per item. A second vote from the same IP on
//   the same item is REJECTED, not counted — even from another browser,
//   another computer on the same Wi-Fi, or after clearing cookies.
// - The same browser (same cookie) CAN change its vote: switching
//   up<->down is allowed ONCE per item and REPLACES the old vote, never
//   adds to the total; tapping the same vote again removes it.
// - After a vote is changed or removed, that IP must wait
//   IP_CHANGE_COOLDOWN_MS (1 hour) before voting on the same item again.
// - Max MAX_VOTES_PER_IP_PER_DAY (20) total votes per IP per day.
// Trade-off (see README): two real people on the same home Wi-Fi /
// school / workplace NAT share one IP, so they share one vote on an item.
// That is the price of stopping one person voting many times from one IP.
app.post('/api/ratings/vote', async (req, res) => {
  let body = {};
  try { body = JSON.parse(req.body.toString('utf8') || '{}'); } catch (e) { return res.status(400).json({ error: 'invalid JSON body' }); }
  const kind = body.kind, id = String(body.id || ''), vote = body.vote;
  // Update 78: strict ID shapes — a video ID is exactly 11 YouTube
  // base64 chars; a channel ID is UC + 22 chars. Anything else is
  // rejected, so junk keys can't pollute the ratings store.
  const idOk = kind === 'video' ? /^[A-Za-z0-9_-]{11}$/.test(id) : kind === 'channel' ? /^UC[A-Za-z0-9_-]{22}$/.test(id) : false;
  if (!idOk || (vote !== 'up' && vote !== 'down')) {
    return res.status(400).json({ error: 'need { kind: "video" (11-char id) | "channel" (UC… id), vote: "up"|"down" }' });
  }
  const key = `${kind}:${id}`;
  if (ratings.meta.admin[key] && ratings.meta.admin[key].frozen) {
    return res.status(403).json({ error: 'voting is frozen for this item' });
  }
  const ident = voterIdentity(req);
  const ipHash = ident.ipHash;
  const today = new Date().toISOString().slice(0, 10);
  pruneIpDay();
  ratings.ipDay[today] = ratings.ipDay[today] || {};
  const item = ratings.items[key] || (ratings.items[key] = { up: 0, down: 0, voters: {} });
  item.voters = item.voters || {};
  item.ipLastChange = item.ipLastChange || {}; // ipHash -> epoch ms of last change/remove
  const existing = item.voters[ipHash];
  const lastChange = item.ipLastChange[ipHash] || 0;
  if (!existing) {
    if (Date.now() - lastChange < IP_CHANGE_COOLDOWN_MS) {
      return res.status(429).json({ error: 'you changed your vote on this item recently — wait an hour before voting on it again' });
    }
    if ((ratings.ipDay[today][ipHash] || 0) >= MAX_VOTES_PER_IP_PER_DAY) {
      return res.status(429).json({ error: 'daily vote limit reached — try again tomorrow' });
    }
    item[vote === 'up' ? 'up' : 'down']++;
    item.voters[ipHash] = { vote, changes: 0, cookieHash: ident.cookieHash, uaHash: ident.uaHash };
    ratings.ipDay[today][ipHash] = (ratings.ipDay[today][ipHash] || 0) + 1;
    recordSpike(key);
  } else if (existing.cookieHash !== ident.cookieHash) {
    // Same IP, different browser/device: the IP already has a counted vote
    // on this item. Rejected, not counted — this is the main anti-gaming
    // gate. (Shared Wi-Fi/NAT trade-off: see README.)
    return res.status(409).json({ error: "You've already voted on this video/channel" });
  } else if (existing.vote === vote) {
    // Clicking the same vote again removes it (and starts the 1h cooldown
    // for this IP on this item, so it can't be re-cast immediately).
    item[vote === 'up' ? 'up' : 'down']--;
    delete item.voters[ipHash];
    item.ipLastChange[ipHash] = Date.now();
  } else {
    if (Date.now() - lastChange < IP_CHANGE_COOLDOWN_MS) {
      return res.status(429).json({ error: 'you changed your vote on this item recently — wait an hour before voting on it again' });
    }
    if ((existing.changes || 0) >= 1) {
      return res.status(400).json({ error: 'vote change limit reached: 1 change per item (tap the same vote again to remove it instead)' });
    }
    item[existing.vote === 'up' ? 'up' : 'down']--;
    item[vote === 'up' ? 'up' : 'down']++;
    item.voters[ipHash] = { vote, changes: (existing.changes || 0) + 1, cookieHash: ident.cookieHash, uaHash: ident.uaHash };
    item.ipLastChange[ipHash] = Date.now();
    ratings.ipDay[today][ipHash] = (ratings.ipDay[today][ipHash] || 0) + 1;
    recordSpike(key);
  }
  await saveRatings(key); // file + Postgres write-through, awaited so the vote is durable before responding
  res.json({ ok: true, rating: ratingSummary(key, userVoteFor(item, ident)) });
});

// GET /api/search?q=... — server-side search over channels.json + cached
// videos. No YouTube API, no external service. Case-insensitive, partial
// matches. Channels match on name, handle, sub-genre, genres, similar-to
// big creators, blurb and why_similar; videos match on title, cleaned
// description and channel name.
// Search filters (Update 78 — same rules as /api/videos, applied to
// BOTH the channel list and the video list, combined with the query):
//  ?genre= / ?genres=a,b — category tokens (parent tokens expand to
//    their subcategories client-side; here a channel matches when the
//    token is any of its lanes (channelSubGenres) or one of its genres)
//  ?subs=a,b / ?maxSubs= — subscriber cap (highest wins)
//  ?length=0-180,180-300,... — video length ranges (videos with unknown
//    duration are hidden when a length is selected; channels have no
//    length, so this filters videos only)
//  ?type=both|channels|videos — which sections to return (default both)
//  ?sort=top — Top Rated (Wilson-smoothed, >= MIN_VOTES_TO_SHOW votes),
//    same as /api/videos: only rated items, ranked best first
app.get('/api/search', limitSearch, (req, res) => {
  apiCacheHeaders(res); // Update 111 (audit item 15): private, max-age=30
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 200);
  if (!q) return res.json({ q: '', channels: [], videos: [] });
  const type = ['channels', 'videos'].includes(req.query.type) ? req.query.type : 'both';
  const sortTop = req.query.sort === 'top';
  // Update 111 (audit item 11): channel haystacks are precomputed once
  // per channels.json load (channelHaystacks) and video haystacks once
  // at ingest/restore (v._haystack) — no more re-join + re-lowercase
  // of every channel/video on every search.
  const chanHay = (c) => channelHaystacks.get(c.channel_id) || [c.name, c.handle, ...channelSubGenres(c), ...(c.genres || []), ...(c.similar_to || []), c.blurb, c.why_similar].filter(Boolean).join(' ').toLowerCase();
  // Graduated channels stay searchable (Update 63 final) — they match
  // here like any other channel, and the client shows their badge.
  let matchedChannels = channels.filter((c) => chanHay(c).includes(q));
  const allMatchedVideos = sortedVideos().filter((v) => (v._haystack || `${v.title || ''} ${(v.description || '')} ${v.channelName || ''}`.toLowerCase()).includes(q));
  let videos = allMatchedVideos;
  // Category filter (Update 78; video-level since Update 107): videos
  // match on their classified lane, channels keep the channel matcher.
  // Parent tokens are expanded first (Update 107 fix — a parent token
  // previously matched nothing here, so channel-search parent
  // selections were silently broken too).
  const genreSet = new Set([...String(req.query.genre || '').split(','), ...String(req.query.genres || '').split(',')].map((s) => s.trim()).filter(Boolean));
  if (genreSet.size) {
    const expanded = expandGenreSet(genreSet);
    matchedChannels = matchedChannels.filter((c) => channelMatchesGenreSet(c, expanded));
    videos = videos.filter((v) => videoMatchesGenreSet(v, expanded));
  }
  // Subscriber cap (Update 78): highest cap wins, same as /api/videos.
  const caps = [];
  if (req.query.maxSubs) caps.push(Number(req.query.maxSubs));
  if (req.query.subs) String(req.query.subs).split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0).forEach((n) => caps.push(n));
  if (caps.length) {
    const cap = Math.max(...caps);
    matchedChannels = matchedChannels.filter((c) => typeof c.subscribers === 'number' && c.subscribers <= cap);
    videos = videos.filter((v) => typeof v.subscribers === 'number' && v.subscribers <= cap);
  }
  // Length filter (Update 78): videos only — channels have no duration.
  // Update 111 (audit item 23): parse the ranges once, not per video.
  if (req.query.length) {
    const parsed = parseLengthRanges(String(req.query.length).split(',').map((s) => s.trim()).filter((r) => LENGTH_RANGES_SERVER.includes(r)));
    if (parsed.length) videos = videos.filter((v) => lengthMatchesParsed(v.durationSeconds, parsed));
  }
  // Graduated videos (2026-12-04, Justin): EXCLUDED from search video
  // results by default — only included when ?graduated=1 is passed
  // ("Include graduated videos", off by default), same pattern as the
  // Shorts filter. When included they sit at the very end (sortedVideos
  // orders graduated last). Graduated CHANNELS stay searchable like any
  // other channel (Update 63) and show their badge either way.
  if (String(req.query.graduated) !== '1') videos = videos.filter((v) => !isGraduated(byId.get(v.channelId)));
  // Adult (Update 108, Justin 2026-12-07 — Adult section CUT): adult
  // videos are excluded from search video results ALWAYS — there is no
  // ?adult=1 admission any more. Update 108, item 11: video-level
  // (isAdultVideo) — an adult-lane video from a non-adult channel is
  // excluded too.
  videos = videos.filter((v) => !isAdultVideo(v));
  // Top Rated sort (Update 78): Wilson-smoothed, rated items only.
  if (sortTop) {
    const vOrder = new Map(Object.entries(ratings.items).filter(([key, it]) => key.startsWith('video:') && (it.up + it.down) >= MIN_VOTES_TO_SHOW).map(([key, it]) => ({ id: key.slice(6), wilson: wilsonScore(it.up, it.down), total: it.up + it.down })).sort((a, b) => b.wilson - a.wilson || b.total - a.total).map((x, i) => [x.id, i]));
    videos = videos.filter((v) => vOrder.has(v.videoId)).sort((a, b) => vOrder.get(a.videoId) - vOrder.get(b.videoId));
    const cOrder = new Map(Object.entries(ratings.items).filter(([key, it]) => key.startsWith('channel:') && (it.up + it.down) >= MIN_VOTES_TO_SHOW).map(([key, it]) => ({ id: key.slice(8), wilson: wilsonScore(it.up, it.down), total: it.up + it.down })).sort((a, b) => b.wilson - a.wilson || b.total - a.total).map((x, i) => [x.id, i]));
    matchedChannels = matchedChannels.filter((c) => cOrder.has(c.channel_id)).sort((a, b) => cOrder.get(a.channel_id) - cOrder.get(b.channel_id));
  } else {
    // Update 106 (2026-12-06): exact name/handle matches first — the
    // live test found "Cheesehead TV" listed LAST among 19 matches
    // because the list was purely smallest-first. Stable sort keeps
    // subscriber-ascending order within each group.
    // Update 111 (audit item 11): ONE sort — exact-first, then
    // subscriber-ascending — instead of sorting twice.
    const isExact = (c) => c.name.toLowerCase() === q || (c.handle || '').toLowerCase().replace(/^@/, '') === q;
    matchedChannels.sort((a, b) => ((isExact(b) ? 1 : 0) - (isExact(a) ? 1 : 0)) || (a.subscribers - b.subscribers));
  }
  matchedChannels = matchedChannels.slice(0, 20);
  // Paginated videos (Update 64): ?limit= (default 30, max 100) &
  // ?offset= — search results load in chunks, like the main feed.
  const limit = Math.min(Math.max(parseInt(req.query.limit || '30', 10) || 30, 1), 100);
  const offset = Math.max(parseInt(req.query.offset || '0', 10) || 0, 0);
  const matchedVideos = type === 'channels' ? [] : videos.slice(offset, offset + limit).map(stripInternal); // Update 111: strip _haystack before sending
  const outChannels = type === 'videos' ? [] : matchedChannels;
  res.json({ q, type, channels: outChannels, videos: matchedVideos, totalChannels: outChannels.length, totalVideos: type === 'channels' ? 0 : videos.length, offset, limit, hasMore: type !== 'channels' && offset + matchedVideos.length < videos.length });
});

// GET /api/durations?ids=ID1,ID2 — durations AND view counts the server
// already knows, for the frontend's live badge/count updates (no full
// video-list re-fetch). Update 71: `views` rides along in the same
// response — { views: { id: { views, source, fetchedAt } } } — so the
// 60s refresh updates counts in place exactly like durations.
app.get('/api/durations', (req, res) => {
  apiCacheHeaders(res); // Update 111 (audit item 15): private, max-age=30
  const ids = String(req.query.ids || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 200);
  const out = {};
  const viewsOut = {};
  for (const id of ids) {
    const d = durations.durations[id];
    if (d && d.seconds && d.seconds > 0) out[id] = { seconds: d.seconds, source: d.source };
    if (d && d.views != null && d.views >= 0) viewsOut[id] = { views: d.views, source: d.viewsSource, fetchedAt: d.viewsFetchedAt };
  }
  res.json({ durations: out, views: viewsOut });
});

// GET /api/shorts — newest Shorts first (Update 36 + 38 + 39 + 40).
// Detection is best-effort: duration <= 180s, #shorts tag, or /shorts/
// link (util.isShortVideo). RSS has no isShort field — some true Shorts
// are missed, some short horizontal clips appear.
// Seen Shorts are EXCLUDED by default — ONLY here, never from /api/videos,
// search, channel or watch pages (Update 39). ?includeSeen=1 returns
// everything (the "Replay seen Shorts" mode). ?genre= matches a broad
// genre OR a specific sub-genre (Update 40 — same taxonomy as the main
// feed, e.g. ?genre=true-crime-interrogation or ?genre=Documentary).
// ?genres=a,b matches MULTIPLE sub-genres at once (OR, same as
// /api/videos) — the client sends this when more than one genre is
// picked, so pagination counts only matching Shorts.
// ?maxLength=60|120|180 (Update 112 follow-up, Justin 2026-12-08):
// cap the Shorts by known duration — a Short counts only when its
// durationSeconds is known AND <= the cap. Unknown-duration Shorts
// are shown only with no cap (Any). Any other value is ignored (Any).
// ---------- Update 111: Shorts base list + seen cache (audit item 14) ----------
// shortsBaseList: the isShort-qualified list, built ONCE per
// videosVersion (was re-scanned from sortedVideos() on every request).
// Seen sets are cached briefly per viewer (60s) so a Shorts page does
// not pay a Postgres round-trip on every swipe; marking seen / reset
// invalidates the viewer's entry (see the POST handlers below).
let shortsBaseCache = { version: -1, list: null };
function shortsBaseList() {
  if (shortsBaseCache.list && shortsBaseCache.version === videosVersion) return shortsBaseCache.list;
  const list = sortedVideos().filter((v) => isVideoShort(v));
  shortsBaseCache = { version: videosVersion, list };
  return list;
}
const SEEN_CACHE_TTL_MS = 60 * 1000;
const seenCache = new Map(); // cookieHash -> { set, at }
async function getSeenCached(cookieHash) {
  const e = seenCache.get(cookieHash);
  if (e && Date.now() - e.at < SEEN_CACHE_TTL_MS) return e.set;
  const set = await store.getSeen(cookieHash);
  seenCache.set(cookieHash, { set, at: Date.now() });
  if (seenCache.size > 1000) {
    let oldest = null, oldestAt = Infinity;
    for (const [k, v] of seenCache) if (v.at < oldestAt) { oldestAt = v.at; oldest = k; }
    if (oldest) seenCache.delete(oldest);
  }
  return set;
}
app.get('/api/shorts', limitShorts, async (req, res) => {
  apiCacheHeaders(res); // Update 111 (audit item 15): private, max-age=30
  // Update 111 (audit item 14): ONE pass over the cached Shorts base
  // list for all filters (graduated / adult / English / genre /
  // channel / subs), then ONE pass for seenCount + exclusion. The old
  // code ran ~6 chained filters plus two more full passes for seen.
  // isShort is trusted from the ingest stamp (isVideoShort falls back
  // to isShortVideo() only when isShort is undefined).
  const { genre, genres, maxSubs, channel, graduated } = req.query;
  const singleGenreSet = genre ? expandGenreSet(new Set([genre])) : null;
  const genreSet = genres ? expandGenreSet(new Set(String(genres).split(',').map((s) => s.trim()).filter(Boolean))) : null;
  const cap = maxSubs ? Number(maxSubs) : null;
  const graduatedOnly = String(graduated) === '1';
  // Update 112 follow-up (Justin 2026-12-08): max-length cap. Only
  // 60/120/180 are valid; anything else (including a missing value)
  // means Any — no cap. A cap admits only Shorts whose duration is
  // KNOWN and <= the cap; unknown-duration Shorts are excluded under
  // a cap (they show under Any) so a cap never silently mixes in
  // videos of unknown length.
  const maxLengthCap = [60, 120, 180].includes(Number(req.query.maxLength)) ? Number(req.query.maxLength) : null;
  const filtered = [];
  for (const v of shortsBaseList()) {
    // Graduated Shorts (2026-12-04, Justin): EXCLUDED by default — only
    // included when ?graduated=1 is passed. When included they sit at the
    // very end (sortedVideos orders graduated last), same as the main feed.
    if (!graduatedOnly && (v.graduatedFlag !== undefined ? v.graduatedFlag : (isGraduated(byId.get(v.channelId)) ? 1 : 0)) !== 0) continue;
    // Adult (Update 108, Justin 2026-12-07 — Adult section CUT): adult
    // Shorts are excluded ALWAYS — there is no ?adult=1 admission any
    // more. Update 108, item 11: video-level — an adult-lane Short
    // from a non-adult channel is excluded too.
    if (isVideoAdult(v)) continue;
    // Non-English videos (Update 106, Justin 2026-12-07 — C1 Cyberchase):
    // never in the Shorts feed. Channel pages (?channel=) are unaffected.
    if (!channel && !isVideoEnglish(v)) continue;
    if (singleGenreSet && !videoMatchesGenreSet(v, singleGenreSet)) continue;
    if (genreSet && genreSet.size && !videoMatchesGenreSet(v, genreSet)) continue;
    if (channel && v.channelId !== channel) continue;
    if (cap !== null && !(typeof v.subscribers === 'number' && v.subscribers <= cap)) continue;
    if (maxLengthCap !== null && !(typeof v.durationSeconds === 'number' && v.durationSeconds > 0 && v.durationSeconds <= maxLengthCap)) continue;
    filtered.push(v);
  }
  const totalAll = filtered.length;
  const ident = voterIdentity(req);
  const seen = await getSeenCached(ident.cookieHash);
  const includeSeen = req.query.includeSeen === '1';
  let seenCount = 0;
  const visible = [];
  for (const v of filtered) {
    const isSeen = seen.has(v.videoId);
    if (isSeen) seenCount++;
    if (includeSeen || !isSeen) visible.push(v);
  }
  // Paginated (Update 64): ?limit= (default 50, max 100) & ?offset=.
  // The client loads the next chunk as the viewer swipes near the end.
  const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10) || 50, 1), 100);
  const offset = Math.max(parseInt(req.query.offset || '0', 10) || 0, 0);
  const page = visible.slice(offset, offset + limit);
  res.json({ videos: page.map(stripInternal), total: visible.length, totalAll, seenCount, offset, limit, hasMore: offset + page.length < visible.length, lastPollAt, channels: channels.length, detection: 'best-effort: duration <= 180s, #shorts tag, or /shorts/ link' });
});

// ---------- Seen Shorts (Update 38) ----------
// Same no-account identity as voting: the browser cookie (st_voter) is
// the key — stable per browser even if the IP changes. The IP hash is
// stored alongside as a second signal. Raw IPs / cookies never stored.
// The client ALSO keeps its own copy in localStorage and re-syncs it on
// each /shorts visit, so in local-file mode a redeploy does not lose the
// list for a returning browser (the server just re-learns it).
// GET /api/shorts/seen — this viewer's seen Short IDs (for client sync).
app.get('/api/shorts/seen', async (req, res) => {
  const ident = voterIdentity(req);
  const seen = await store.getSeen(ident.cookieHash);
  res.json({ seen: [...seen], count: seen.size });
});

// POST /api/shorts/seen { videoIds: [...] } — mark Shorts as seen.
app.post('/api/shorts/seen', async (req, res) => {
  let body = {};
  try { body = JSON.parse(req.body.toString('utf8') || '{}'); } catch (e) { return res.status(400).json({ error: 'invalid JSON body' }); }
  const ids = Array.isArray(body.videoIds) ? body.videoIds.map(String).filter((id) => /^[A-Za-z0-9_-]{11}$/.test(id)).slice(0, 500) : [];
  // Update 78: server-side cap (500, matching the client) + strict
  // 11-char video-ID shape, so junk IDs can't bloat the seen store.
  if (!ids.length) return res.status(400).json({ error: 'need { videoIds: [...] }' });
  const ident = voterIdentity(req);
  const n = await store.addSeen(ident.cookieHash, ident.ipHash, ids);
  seenCache.delete(ident.cookieHash); // Update 111: drop the briefly-cached seen set for this viewer
  res.json({ ok: true, recorded: n });
});

// POST /api/shorts/seen/reset — clear this viewer's seen list.
app.post('/api/shorts/seen/reset', async (req, res) => {
  const ident = voterIdentity(req);
  await store.resetSeen(ident.cookieHash);
  seenCache.delete(ident.cookieHash); // Update 111: drop the briefly-cached seen set for this viewer
  res.json({ ok: true });
});

// ---------- Suggestions (Update 47 + 48, reworked Update 70) ----------
// POST /api/suggest — from the header "Contact us" button (modal form).
// Three types: { type: 'channel', channel_url, genre?, message? }
//              { type: 'comment', message, name?, email? }
//              { type: 'bug', message, where_happened?, name?, email? }
// Rules:
//  - Suggested channels are NEVER auto-added. They land in the admin
//    list (/admin/suggestions) as status 'pending'; Justin checks each
//    one — including that it is under 500K subscribers — and adds it to
//    channels.json himself. Approving in the admin list only marks it.
//  - Validation (Update 70): channel suggestions need a YouTube URL
//    ONLY — the channel-name field was removed from the form. The URL
//    must be a YouTube channel URL (youtube.com/@handle,
//    youtube.com/channel/UC..., youtube.com/c/... or youtube.com/user/...)
//    or a bare @handle. A channel_name sent by an old cached client is
//    still stored if present, but is never required, never validated
//    against, and never used for dedupe or already-listed checks.
//    Genre, if given, must be in the site taxonomy (a sub-genre,
//    secondary sub-genre or broad genre from channels.json).
//    Comments need a message; bug reports need a description (message).
//    An email, if given, must look valid. Length caps on every field.
//  - Spam protection: honeypot field "website" (must stay empty — bots
//    fill it; a filled honeypot gets a fake success and is NOT stored),
//    max 5 accepted suggestions per IP per hour, no login needed.
//  - Duplicate block (Update 65, reworked Update 70): same person
//    (cookie + hashed IP) cannot suggest the same channel twice —
//    second attempt gets a friendly "already suggested" message and NO
//    second row. Different people CAN suggest the same channel.
//    Suggesting a channel already listed on SmallTube is blocked too
//    ("already on SmallTube"). Dedupe key: normalised channel identity
//    from the URL only (UC ID > handle), stored as channel_key;
//    enforced by a pre-check + a Postgres unique index (file fallback
//    checks the same way in memory). Comment and bug suggestions are
//    NOT deduped.
//  - Optional sub-count check: if YOUTUBE_API_KEY is set AND the
//    suggestion gave a UC channel ID, the server looks up the channel's
//    subscriber count (channels.list, 1 quota unit) and stores it as
//    subs_check. Without a key (or a handle-only suggestion) subs_check
//    stays NULL — meaning "not checked, Justin verifies by hand", never
//    a claim that it was checked. A failed lookup never blocks the
//    submission.
//  - No notification is sent in v1 (list-only, Update 48) — see
//    notifyNewSuggestion() below for the marked TODO.
function validChannelRef(ref) {
  const s = String(ref || '').trim();
  if (!s) return false;
  if (/^@[A-Za-z0-9._-]{1,30}$/.test(s)) return true; // bare handle
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    const host = u.hostname.replace(/^www\./, '');
    if (host !== 'youtube.com' && host !== 'm.youtube.com') return false;
    const p = u.pathname.replace(/\/+$/, '');
    return /^\/@[A-Za-z0-9._-]{1,30}$/.test(p)
      || /^\/channel\/UC[A-Za-z0-9_-]{22}$/.test(p)
      || /^\/[cu]\/[A-Za-z0-9._-]+$/.test(p);
  } catch (e) { return false; }
}
function channelIdFromRef(ref) {
  const m = String(ref || '').match(/\/channel\/(UC[A-Za-z0-9_-]{22})/);
  return m ? m[1] : null;
}
function handleFromRef(ref) {
  const s = String(ref || '').trim();
  const m = s.match(/@([A-Za-z0-9._-]{1,30})/);
  return m ? m[1].toLowerCase() : null;
}
// Dedupe key for a suggested channel (Update 65, reworked Update 70):
// the strongest identity available from the URL — UC channel ID first,
// then handle. The channel name is NOT part of the key (Update 70
// removed the name field from the form). Same channel suggested twice
// by the SAME person (same cookie + hashed IP, the no-account identity
// from voting) is blocked; different people may suggest the same
// channel. Returns null when nothing identifies it.
function normaliseChannelKey(url) {
  const id = channelIdFromRef(url);
  if (id) return 'uc:' + id;
  const h = handleFromRef(url);
  if (h) return 'handle:' + h;
  return null;
}
// Is this channel already listed on SmallTube? (Update 65, reworked
// Update 70 — suggesting an already-listed channel is blocked with a
// friendly message.) Matches by UC ID, then handle — never by name.
function findListedChannel(url) {
  const id = channelIdFromRef(url);
  if (id) { const c = byId.get(id); if (c) return c; }
  const h = handleFromRef(url);
  if (h) { const c = channels.find((x) => String(x.handle || '').replace(/^@/, '').toLowerCase() === h); if (c) return c; }
  return null;
}
async function checkSubsForChannel(channelId) {
  // Best-effort only: 1 YouTube API quota unit. Returns a number or null.
  if (!YOUTUBE_API_KEY || !channelId) return null;
  try {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${encodeURIComponent(channelId)}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const d = await r.json();
    const n = d && d.items && d.items[0] && d.items[0].statistics && d.items[0].statistics.subscriberCount;
    const v = n != null ? Number(n) : NaN;
    return Number.isFinite(v) ? v : null;
  } catch (e) { return null; }
}

// TODO (Update 48) — suggestion notifications. NOT wired in v1 on purpose:
//   Suggestions are list-only for now: Justin reads them at
//   /admin/suggestions and there is no email/Discord yet. When he picks
//   a notification method, call it HERE (after the suggestion is stored,
//   before responding) — no restructuring needed:
//     a) Email via Resend — if process.env.RESEND_API_KEY is set, POST to
//        https://api.resend.com/emails with { from, to:
//        'justinbossert@gmail.com', subject: 'New SmallTube suggestion',
//        text: <summary> }. Resend free tier: 3,000 emails/month, 100/day.
//     b) Discord — if process.env.DISCORD_WEBHOOK_URL is set, POST the
//        suggestion summary to that webhook URL.
//   Fire and forget: never block the "Thanks" response on the notification,
//   and log (don't throw on) failures. The banner reminder in index.html
//   hides its notifications item once RESEND_API_KEY or
//   DISCORD_WEBHOOK_URL is set (see /api/health notificationsConfigured).
async function notifyNewSuggestion(suggestion) {
  // No-op in v1 — see TODO above. Intentionally does nothing yet.
  return;
}

app.post('/api/suggest', async (req, res) => {
  let body = {};
  try { body = JSON.parse(req.body.toString('utf8') || '{}'); } catch (e) { return res.status(400).json({ error: 'invalid JSON body' }); }
  // Honeypot: the "website" field is hidden from humans. A bot that fills
  // it gets a fake success and the suggestion is silently dropped.
  if (String(body.website || '').trim()) return res.json({ ok: true, message: 'Thanks — message received.' });
  const type = body.type === 'comment' ? 'comment' : body.type === 'bug' ? 'bug' : 'channel';
  // Update 78: strip any HTML tags at ingest (defence in depth — the
  // admin page already escapes every user field at render with esc(),
  // so stored XSS was already mitigated there; this keeps markup out of
  // the stored values entirely). Control characters are stripped too.
  const stripTags = (s) => String(s).replace(/<[^>]*>/g, '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
  const clean = (v, max) => stripTags(v == null ? '' : v).trim().slice(0, max);
  // Update 70: channel_name is only ever sent by an old cached client —
  // stored if present, never required or used for validation/dedupe.
  const channelName = clean(body.channel_name, 120);
  const channelUrl = clean(body.channel_url, 200);
  const genre = clean(body.genre, 80);
  const message = clean(body.message, 2000);
  const whereHappened = clean(body.where_happened, 200);
  const name = clean(body.name, 100);
  const email = clean(body.email, 150);
  if (type === 'channel') {
    if (!channelUrl) return res.status(400).json({ error: 'give a YouTube URL for the channel' });
    if (!validChannelRef(channelUrl)) return res.status(400).json({ error: 'that handle / URL does not look like a YouTube channel — use youtube.com/@handle, youtube.com/channel/UC…, or a bare @handle' });
    if (genre) {
      const known = new Set();
      for (const c of channels) {
        for (const g of channelSubGenres(c)) known.add(g);
        for (const g of c.genres || []) known.add(g);
      }
      if (!known.has(genre)) return res.status(400).json({ error: 'unknown tag — pick one from the list' });
    }
  } else if (type === 'bug') {
    if (!message) return res.status(400).json({ error: 'describe the issue or bug first' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'that email address does not look valid' });
  } else {
    if (!message) return res.status(400).json({ error: 'write your comment / suggestion first' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'that email address does not look valid' });
  }
  // Duplicate + already-listed checks (Update 65) — BEFORE the rate
  // limit, so a blocked repeat does not burn the visitor's quota:
  //  - already on SmallTube -> "This channel is already on SmallTube"
  //  - same person already suggested this channel (same normalised
  //    channel key + same cookie/IP identity) -> friendly "already
  //    suggested" message, NO second row stored. Different people CAN
  //    suggest the same channel; a rejected suggestion may be suggested
  //    again (only pending/approved/reviewed block).
  const ident = voterIdentity(req);
  if (type === 'channel') {
    const listed = findListedChannel(channelUrl);
    if (listed) return res.status(409).json({ error: `This channel is already on SmallTube — "${listed.name}" is listed under ${listed.sub_genre}. Thanks for thinking of it!` });
    // Update 70: dedupe key comes from the URL only (UC ID > handle).
    const channelKey = normaliseChannelKey(channelUrl);
    if (channelKey) {
      const dup = await store.findDuplicateSuggestion({ channelKey, ipHash: ident.ipHash, cookieHash: ident.cookieHash });
      if (dup) return res.status(409).json({ error: "You've already suggested this channel — thanks! Justin will review it." });
    }
  }
  // Rate limit: max 5 accepted suggestions per IP per hour.
  const now = Date.now();
  const arr = (suggestRate.get(ident.ipHash) || []).filter((t) => now - t < 3600000);
  if (arr.length >= MAX_SUGGESTIONS_PER_IP_PER_HOUR) {
    return res.status(429).json({ error: `too many suggestions from this address — max ${MAX_SUGGESTIONS_PER_IP_PER_HOUR} per hour, try again later` });
  }
  arr.push(now);
  suggestRate.set(ident.ipHash, arr);
  const subsCheck = type === 'channel' ? await checkSubsForChannel(channelIdFromRef(channelUrl)) : null;
  const row = await store.saveSuggestion({
    type, channel_name: channelName || null, channel_url: channelUrl || null,
    genre: genre || null, message: message || null, where_happened: whereHappened || null,
    name: name || null,
    email: email || null, ip_hash: ident.ipHash, subs_check: subsCheck,
    channel_key: type === 'channel' ? normaliseChannelKey(channelUrl) : null,
    cookie_hash: ident.cookieHash,
  });
  if (row && row.duplicate) {
    // Lost a race with another identical submission (DB unique index):
    // same friendly message, no second row.
    return res.status(409).json({ error: "You've already suggested this channel — thanks! Justin will review it." });
  }
  // Notifications are list-only in v1 — this is a no-op until Update 48's
  // TODO above is wired up. Never blocks the response either way.
  notifyNewSuggestion(row).catch((e) => console.warn('[suggest] notification failed (suggestion was still saved):', e.message));
  res.json({ ok: true, message: 'Thanks — message received.' });
});

// ---------- Admin: private suggestions list (Update 47 + 49) ----------
// GET /admin/suggestions serves public/admin.html (login form + list).
// It is linked only from the small "Admin" link in the site footer —
// NOT from the main header, so visitors don't click it by accident.
// All data comes from /api/admin/*, which require a login session, and
// the page lists nothing until the password is entered. Suggestions are
// never shown to visitors. Sessions are random tokens (24h, httpOnly
// cookie); the password itself is never stored in a cookie.
// If ADMIN_PASSWORD is unset, login returns 503 and the page explains
// that admin is not set up yet — there is no default or guessable password.
function isAdmin(req) {
  if (!ADMIN_PASSWORD) return false;
  const cookies = parseCookies(req.headers.cookie || '');
  const exp = adminSessions.get(cookies.st_admin || '');
  if (!exp) return false;
  if (exp < Date.now()) { adminSessions.delete(cookies.st_admin); return false; }
  return true;
}
// Admin login rate limit (Update 78): max 10 FAILED attempts per IP
// per 15 minutes, then 429. A successful login clears the count, so a
// typo-heavy but legitimate login isn't locked out. In-memory only — a
// restart resets it (acceptable for a single-admin site).
const loginAttempts = new Map(); // ipHash -> { fails, firstFailMs }
function loginRateLimited(ipHash) {
  const now = Date.now();
  const rec = loginAttempts.get(ipHash);
  if (!rec) return false;
  if (now - rec.firstFailMs > 15 * 60 * 1000) { loginAttempts.delete(ipHash); return false; }
  return rec.fails >= 10;
}
function recordLoginFail(ipHash) {
  const now = Date.now();
  const rec = loginAttempts.get(ipHash);
  if (!rec || now - rec.firstFailMs > 15 * 60 * 1000) loginAttempts.set(ipHash, { fails: 1, firstFailMs: now });
  else rec.fails++;
}
app.post('/api/admin/login', async (req, res) => {
  if (!ADMIN_PASSWORD) return res.status(503).json({ error: 'admin is disabled — set ADMIN_PASSWORD in Render > Environment (see README "Suggestions")' });
  let body = {};
  try { body = JSON.parse(req.body.toString('utf8') || '{}'); } catch (e) { return res.status(400).json({ error: 'invalid JSON body' }); }
  const ident = voterIdentity(req);
  if (loginRateLimited(ident.ipHash)) return res.status(429).json({ error: 'too many failed logins — wait 15 minutes and try again' });
  if (String(body.password || '') !== ADMIN_PASSWORD) { recordLoginFail(ident.ipHash); return res.status(401).json({ error: 'wrong password' }); }
  loginAttempts.delete(ident.ipHash);
  const token = crypto.randomBytes(24).toString('hex');
  adminSessions.set(token, Date.now() + 24 * 60 * 60 * 1000);
  res.setHeader('Set-Cookie', `st_admin=${token}; Path=/; Max-Age=86400; SameSite=Lax; HttpOnly`);
  res.json({ ok: true });
});
app.post('/api/admin/logout', async (req, res) => {
  const cookies = parseCookies(req.headers.cookie || '');
  if (cookies.st_admin) adminSessions.delete(cookies.st_admin);
  res.setHeader('Set-Cookie', 'st_admin=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly');
  res.json({ ok: true });
});
app.get('/api/admin/suggestions', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'not authorized — log in at /admin/suggestions' });
  res.json({ suggestions: await store.listSuggestions() });
});
app.post('/api/admin/suggestions/:id/status', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'not authorized — log in at /admin/suggestions' });
  let body = {};
  try { body = JSON.parse(req.body.toString('utf8') || '{}'); } catch (e) { return res.status(400).json({ error: 'invalid JSON body' }); }
  const row = await store.setSuggestionStatus(req.params.id, body.status);
  if (!row) return res.status(404).json({ error: 'suggestion not found (or invalid status — use pending, approved, rejected or reviewed)' });
  res.json({ ok: true, suggestion: row });
});

// WebSub callback: GET = verification handshake, POST = notification.
app.get('/api/websub', (req, res) => {
  const challenge = req.query['hub.challenge'];
  if (req.query['hub.mode'] && challenge) {
    console.log(`[websub] verified ${req.query['hub.topic'] || ''} (lease ${req.query['hub.lease_seconds'] || '?'}s)`);
    return res.status(200).send(challenge);
  }
  return res.status(400).send('missing hub.challenge');
});

app.post('/api/websub', async (req, res) => {
  // Answer fast — the hub only waits a few seconds. Do the slow work after.
  res.status(200).send('ok');
  try {
    if (WEB_SUB_SECRET) {
      const sig = req.headers['x-hub-signature'] || '';
      const expected = 'sha1=' + crypto.createHmac('sha1', WEB_SUB_SECRET).update(req.body).digest('hex');
      if (sig !== expected) { console.warn('[websub] bad signature, dropping notification'); return; }
    }
    const xml = req.body.toString('utf8');
    const ids = [...xml.matchAll(/<yt:channelId>([^<]+)<\/yt:channelId>/g)].map((m) => m[1]);
    const channelId = ids[0];
    websubEvents++;
    console.log(`[websub] notification for channel ${channelId || '?'}`);
    const ch = channelId ? byId.get(channelId) : null;
    if (ch) await fetchChannel(ch);
  } catch (e) {
    console.warn('[websub] notification handling failed:', e.message);
  }
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Separate sub-pages (real URLs, not hashes/modals): the watch page, the
// channel page and the About page are each their own page inside SmallTube.
// They are all served by the same single-page frontend, which reads the
// URL path and renders the matching view. The homepage stays a grid of
// thumbnails that link to /watch/VIDEO_ID.
app.get('/watch/:videoId', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/channel/:channelId', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/shorts', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/about', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/privacy', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/search', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
// Private admin list (Update 47 + 49) — serves public/admin.html. The page
// itself only shows a login form until /api/admin/login succeeds; the
// suggestion data is never served without a session. Linked only from the
// small "Admin" link in the site footer, not the main header. Exact URL:
// https://<your-render-service>.onrender.com/admin/suggestions
app.get('/admin/suggestions', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

app.listen(PORT, async () => {
  console.log(`SmallTube listening on port ${PORT} — ${channels.length} channels`);
  const base = process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;
  // Postgres first (Update 26 + 30): if DATABASE_URL is set and reachable,
  // load the durable state — videos, ratings, durations — BEFORE the first
  // poll, so the site serves stored videos immediately. If the database is
  // missing or unreachable, the site boots in local-file mode and the
  // startup poll populates everything from RSS right away (Update 30:
  // never wait for the database; the banner just reminds Justin to set
  // it up). A failed connection never blocks startup.
  if (dbConfigured) {
    const ok = await store.initPostgres(process.env.DATABASE_URL);
    if (ok) {
      dbMode = 'postgres';
      dbOk = true;
      // Update 111 (store contract): ensure the videos table has the
      // language + video_genres columns (ADD COLUMN IF NOT EXISTS).
      // Defensive typeof check — if the parallel store worker has not
      // landed ensureVideoColumns yet, boot continues and the columns
      // simply are not persisted this run (flagged in the Update 111
      // report, not fatal).
      if (typeof store.ensureVideoColumns === 'function') {
        try { await store.ensureVideoColumns(); } catch (e) { console.warn('[db] ensureVideoColumns failed (language/genre persistence unavailable):', e.message); }
      }
      const [dbVideos, dbRatings, dbDurations] = await Promise.all([store.loadVideos(), store.loadRatings(), store.loadDurations()]);
      if (dbVideos.length) {
        // Update 110 (2026-12-08, feed-speed fix): CHUNKED restore.
        // This loop used to classify all ~36k restored videos in one
        // synchronous pass (~30s locally, likely 60-120s on Render
        // free), during which NO HTTP request could be answered — not
        // even /api/health. Now it works in batches of 500 and yields
        // to the event loop between batches (setImmediate), so the
        // server answers requests while the restore finishes. Same
        // work, same order, same results — just breathing room.
        // Also stamps each video's language here, once: Postgres has
        // no language column (store.js persistVideos/loadVideos), so
        // restored videos used to arrive with language undefined and
        // re-run the full-description language detection on EVERY
        // /api/videos request. The stamp uses the same inputs as the
        // classify call (channel blurb excluded), and the API language
        // from attachCachedDurations below still overwrites it.
        const RESTORE_BATCH = 500;
        for (let i = 0; i < dbVideos.length; i += RESTORE_BATCH) {
          const batch = dbVideos.slice(i, i + RESTORE_BATCH);
          for (const v of batch) {
            // Update 107: classify on restore (recomputed, never stored)
            // — skip the description when it is the channel blurb, so a
            // video is never stamped with its channel's own words. The
            // next poll rebuilds the video from RSS anyway.
            v.videoGenres = classifyVideo({ title: v.title, description: v.descriptionSource === 'channel_blurb' ? '' : (v.description || ''), channel: byId.get(v.channelId) });
            if (v.language == null) {
              v.language = detectVideoLanguage(v.title, v.descriptionSource === 'channel_blurb' ? '' : (v.description || ''));
              v.languageSource = 'heuristic';
            }
            // Warmup: numeric publish time, so sortedVideos() never
            // re-parses the same ISO strings on every rebuild.
            v.publishedTs = v.publishedAt ? Date.parse(v.publishedAt) || 0 : 0;
            // Update 111: stamp the derived flags once at restore
            // (isAdult, graduatedFlag, search haystacks). Per the store
            // contract, loadVideos() returns v.language, v.videoGenres,
            // v.publishedTs, v.durationSeconds and v.isShort; anything
            // missing is recomputed/stamped here so restored videos
            // behave exactly like freshly ingested ones.
            if (!v.videoGenres) v.videoGenres = classifyVideo({ title: v.title, description: v.descriptionSource === 'channel_blurb' ? '' : (v.description || ''), channel: byId.get(v.channelId) });
            stampVideoDerived(v);
            videos.set(v.videoId, v);
          }
          if (i + RESTORE_BATCH < dbVideos.length) await new Promise((r) => setImmediate(r));
        }
        console.log(`[db] classified ${dbVideos.length} restored videos (chunked)`);
        videosVersion++; // sortedVideos() cache: rebuild on next request
        console.log(`[db] loaded ${dbVideos.length} videos from Postgres`);
      }
      if (dbRatings) {
        ratings = dbRatings;
        if (applyAdminResets()) await saveRatings();
        pruneIpDay();
        console.log(`[db] loaded ${Object.keys(ratings.items).length} rated items from Postgres`);
      }
      if (Object.keys(dbDurations).length) {
        durations = { version: 1, durations: dbDurations };
        console.log(`[db] loaded ${Object.keys(dbDurations).length} cached durations from Postgres`);
      }
    } else {
      dbMode = 'local-files';
      dbOk = false;
      dbError = store.getDbError();
      console.warn('[db] running in local-file mode — votes, durations and videos will reset on redeploy until Neon is connected (see README "Database")');
    }
  } else {
    console.log('[db] DATABASE_URL is not set — running in local-file mode (everything works; see README "Database" to make votes and videos survive redeploys)');
  }
  // Re-attach cached durations AND view counts to any videos loaded from
  // Postgres / local files, so cards and watch pages show them from the
  // first request instead of waiting for the next fetch cycle (Update 71).
  attachCachedDurations();
  // Warmup (preload, 2026-12-08): precompute the sorted feed + slim
  // channel list from the just-restored cache, BEFORE the startup poll
  // starts — so the first visitor after a deploy gets a warm feed
  // instead of paying for the first full sort. In local-file mode the
  // cache is empty at this point, so this is a trivial no-op that still
  // sets ready=true.
  warmFeedCache('boot');
  watchChannelsFile(base);
  // Update 69 — ROOT CAUSE FIX: the timers used to be created only AFTER
  // `await pollAll('startup')` finished. That startup sweep takes ~9 min
  // for 513 channels at 1/sec, so the first scheduled poll did not even
  // exist until ~69 min after boot — and on Render's free tier
  // (render.yaml: plan free) the service spins down after ~15 min idle,
  // so while asleep no timer fired at all. A visit woke the service, the
  // startup poll ran once, and nothing happened again until the visitor
  // clicked Refresh — which is exactly what Justin saw. Fix: create ALL
  // timers FIRST, then run the startup poll in the background (not
  // awaited). The rolling poller below keeps polling every 5 minutes
  // while the service is awake; slices that fire while the startup poll
  // is still running are skipped by the pollRunning guard (logged) and
  // resume on the next tick. Manual Refresh stays as a backstop only.
  // Subscribe to WebSub a little after boot so the callback is up.
  setTimeout(() => subscribeAll(base).catch((e) => console.warn(e)), 15000);
  setInterval(() => {
    pollSlice('rolling slice').then((r) => {
      // Only fetch durations after a slice that actually ran — a slice
      // skipped by the pollRunning guard must not start one (found in
      // testing: skipped slices were still triggering duration fetches).
      if (r && !r.skippedRunning) fetchDurations('rolling slice').catch((e) => console.warn('[duration]', e.message));
    }).catch((e) => console.warn('[poll]', e.message));
  }, ROLLING_SLICE_INTERVAL_MS);
  console.log(`[poll] rolling poller started: ${ROLLING_SLICE_SIZE} channels every ${Math.round(ROLLING_SLICE_INTERVAL_MS / 1000)}s (~${Math.ceil(channels.length / ROLLING_SLICE_SIZE)} slices per full cycle, ~1 req/sec, 6h cooldown kept)`);
  // Graduation re-check (Update 63): once a day, via the YouTube API
  // when YOUTUBE_API_KEY is set; skipped (logged) without a key.
  setInterval(() => checkGraduation('daily').catch((e) => console.warn('[graduated]', e.message)), 24 * 60 * 60 * 1000);
  // Channel avatars (Update 96): same daily cadence as the graduation
  // re-check, same key, same skip-without-a-key behaviour.
  setInterval(() => refreshAvatars('daily').catch((e) => console.warn('[avatar]', e.message)), 24 * 60 * 60 * 1000);
  setInterval(() => subscribeAll(base).catch((e) => console.warn(e)), RENEW_INTERVAL_MS);
  // Startup sweep in the background — does NOT block the timers above.
  // Durations already wait for it (fetchDurations runs only after the
  // sweep finishes) — unchanged.
  pollAll('startup').then(() => {
    fetchDurations('startup').catch((e) => console.warn('[duration]', e.message));
  }).catch((e) => console.warn('[poll]', e.message));
  // Channel avatars (Update 96): fill gaps at boot — only channels
  // missing an avatar hit the API, so a restart with a warm
  // avatars.json costs no quota at all. DEFERRED (preload, 2026-12-08):
  // it used to fire at the same instant as the startup poll, competing
  // with the first feed load for the YouTube API and the event loop.
  // Now it waits until the feed is warm (it is — warmFeedCache ran
  // above) plus 60s, so the first paint wins the pipe; avatars are
  // cosmetic and channels without one show the initial fallback meanwhile.
  setTimeout(() => refreshAvatars('startup', true).catch((e) => console.warn('[avatar]', e.message)), 60000);
});
