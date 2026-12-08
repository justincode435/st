// util.js — shared helpers for server.js and backfill.js.
// Pure functions only: no Express, no database, no network.
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function videoIdFromLink(link) {
  if (!link) return null;
  const m = String(link).match(/[?&]v=([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

function thumbFor(item, videoId) {
  // rss-parser may surface media:thumbnail as { $: { url } } or a string.
  const t = item.thumbnail;
  if (t && t.$ && t.$.url) return t.$.url;
  if (typeof t === 'string') return t;
  if (item.enclosure && item.enclosure.url) return item.enclosure.url;
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
}

function cleanDescription(raw) {
  // Clean the REAL YouTube description from RSS (media:description).
  // Only REMOVES junk lines — never invents or rewrites the creator's
  // words. What is removed: affiliate / promo / discount codes, sponsor
  // mentions, merch / Patreon blocks, social-media link dumps, "link in
  // bio", like/subscribe CTAs, timestamp lists and hashtag spam.
  // What is kept, verbatim: the part that says what the video is about.
  if (typeof raw !== 'string') return '';
  const junkLine = (line) => {
    const l = line.trim();
    if (!l) return true;
    if (/^https?:\/\/\S+$/.test(l)) return true; // bare URL line
    if (/^\d{1,2}:\d{2}(:\d{2})?\b/.test(l)) return true; // timestamp list
    if (/^(timestamps?|chapters?|contents?)\b/i.test(l)) return true;
    if (/(use|enter|apply)\s+(my\s+)?(code|promo|discount)/i.test(l)) return true;
    if (/(promo|discount|coupon)\s*code/i.test(l)) return true;
    if (/affiliate/i.test(l)) return true;
    if (/\bsponsor(ed)?\b/i.test(l)) return true;
    if (/patreon/i.test(l)) return true;
    if (/\bmerch\b/i.test(l)) return true;
    if (/link\s+in\s+(the\s+)?(bio|description|below)/i.test(l)) return true;
    if (/linktree/i.test(l)) return true;
    if (/^(follow|find)\s+me\b/i.test(l)) return true;
    if (/follow\s+(us|me)\s+on\b/i.test(l)) return true;
    if (/^listen to the (full )?podcast\b/i.test(l)) return true;
    if (/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}•\-*\s]*(spotify|apple podcasts?|apple music|tiktok|instagram|twitter|facebook|youtube|patreon|discord)\s*[-–—:]*\s*$/iu.test(l)) return true; // platform-name-only remnant of a link dump
    if (/^\s*(like|subscribe|hit the bell|smash (that|the)|comment (below|down below))\b/i.test(l)) return true;
    if (/^(my\s+)?(instagram|twitter|tiktok|facebook|discord|twitch|socials?)\s*:/i.test(l)) return true;
    if (/^(instagram|twitter|x\.com|tiktok|facebook|discord|twitch)\b/i.test(l) && /https?:|@/.test(l)) return true;
    if (/shop\s+(my|at|the)\b/i.test(l) && /https?:/i.test(l)) return true;
    const urls = (l.match(/https?:\/\/\S+/g) || []).length;
    if (urls >= 2) return true; // link dump
    if (/%\s*off/i.test(l) && urls >= 1) return true; // promo with link
    const tags = (l.match(/#[\w-]+/g) || []).length;
    const words = l.split(/\s+/).filter(Boolean).length;
    if (tags >= 3 || (tags >= 1 && l.startsWith('#') && tags / Math.max(words, 1) > 0.5)) return true; // hashtag spam
    return false;
  };
  const kept = [];
  for (const line of raw.split(/\r?\n/)) {
    if (junkLine(line)) continue;
    // Strip bare URLs from kept lines (keeps the creator's words).
    let t = line.replace(/https?:\/\/\S+/g, '').replace(/www\.\S+/g, '').trim();
    t = t.replace(/(#[\w-]+(\s+|$)){2,}\s*$/, '').trim(); // trailing hashtag run
    if (t) kept.push(t);
  }
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000);
}

function descFor(item) {
  const g = item.mediaGroup || {};
  const d = g['media:description'];
  const raw = Array.isArray(d) ? d[0] : d;
  return cleanDescription(raw);
}

function parseISO8601Duration(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(String(iso || ''));
  if (!m) return null;
  return (parseInt(m[1] || '0', 10) * 3600) + (parseInt(m[2] || '0', 10) * 60) + parseInt(m[3] || '0', 10);
}

function formatDuration(sec) {
  if (!sec || sec <= 0) return '';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Shorts detection (Update 36) — BEST-EFFORT. RSS has no isShort field, so
// this is a heuristic: duration <= 180s, or #shorts in title/description,
// or a /shorts/ link. Some true Shorts will be missed (duration unknown
// and untagged) and some short horizontal clips <= 3 min may appear.
// SHORTS_MAX_SECONDS is the single tuning knob for the duration cutoff.
const SHORTS_MAX_SECONDS = 180; // 3 minutes — YouTube has allowed Shorts up to 3 minutes since Oct 2024 (Update 112, Justin 2026-12-08; was 120s)
function rawDescFor(item) {
  const g = item.mediaGroup || {};
  const d = g['media:description'];
  return Array.isArray(d) ? (d[0] || '') : (d || '');
}
function isShortVideo(v) {
  if (!v) return false;
  if (v.durationSeconds && v.durationSeconds > 0 && v.durationSeconds <= SHORTS_MAX_SECONDS) return true;
  const text = `${v.title || ''} ${v.description || ''}`;
  if (/#shorts\b/i.test(text)) return true;
  if (typeof v.link === 'string' && /\/shorts\//i.test(v.link)) return true;
  return false;
}

// ---------- Video language (Update 106, Justin 2026-12-07, voice — C1
// Cyberchase) ----------
// Rule: a channel whose primary language is English stays a pass even if
// it occasionally posts a non-English video — but that video must NOT
// show up in the feed. Detection, in order of preference:
//   1. YouTube Data API snippet fields (defaultAudioLanguage /
//      defaultLanguage) when the duration sweeper has fetched them —
//      authoritative, stored as languageSource 'api'.
//   2. This heuristic on the video title + description, computed at
//      ingest (no API key needed, no quota, no extra requests).
// The heuristic only hides a video on POSITIVE evidence it is not
// English; anything unclassified defaults to English, so an English
// video with a foreign word in the title is never hidden.
// Returns 'en' or 'non-en'.
const NON_LATIN_SCRIPT = /[\u0400-\u04FF\u0370-\u03FF\u0590-\u05FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/;
const NON_ENGLISH_MARKERS = [
  // Spanish
  'español', 'en español', 'en espanol', 'para niños', 'para ninos', 'canciones infantiles',
  'dibujos animados', 'subtitulado', 'doblado al español',
  // French
  'en français', 'en francais', 'français', 'pour enfants', 'les enfants', 'comptines',
  // Portuguese
  'em português', 'em portugues', 'português', 'para crianças', 'desenhos animados',
  // German
  'für kinder', 'fur kinder', 'auf deutsch', 'kinderlieder',
  // Italian
  'per bambini', 'in italiano', 'cartoni animati',
  // Dutch
  'nederlands', 'voor kinderen',
];
function detectVideoLanguage(title, description) {
  const text = `${title || ''} ${description || ''}`;
  if (!text.trim()) return 'en';
  if (NON_LATIN_SCRIPT.test(text)) return 'non-en';
  const lower = ` ${text.toLowerCase()} `;
  for (const m of NON_ENGLISH_MARKERS) {
    if (lower.includes(` ${m} `) || lower.includes(` ${m},`) || lower.includes(` ${m}.`) || lower.includes(` ${m}:`) || lower.includes(` ${m} |`) || lower.includes(` ${m} -`) || lower.includes(` ${m}(`) || lower.endsWith(` ${m}`)) return 'non-en';
  }
  return 'en';
}
// Feed predicate: true when the video may appear in the feed. A video
// with no language recorded yet (ingested before Update 106, or loaded
// from Postgres before its next poll) is treated as English.
// Update 110 (2026-12-08, feed-speed fix): MEMOISE the heuristic.
// detectVideoLanguage scans the full description against ~40 markers,
// and isEnglishVideo used to run it on every video on EVERY /api/videos
// request — ~1.4s per request over 36k videos. Now the result is
// stamped onto the video object the first time it is computed, so
// later requests short-circuit on v.language === 'en' / 'non-en'
// exactly like videos stamped at ingest. The stamp is in-memory only
// (Postgres has no language column — see store.js persistVideos /
// loadVideos), so the boot restore loop in server.js stamps it too;
// this memoise covers any video that reaches the cache unstamped.
function isEnglishVideo(v) {
  if (!v) return true;
  if (v.language === 'non-en') return false;
  if (v.language === 'en') return true;
  const lang = detectVideoLanguage(v.title, v.description);
  v.language = lang;
  v.languageSource = v.languageSource || 'heuristic';
  return lang === 'en';
}

module.exports = { sleep, videoIdFromLink, thumbFor, cleanDescription, descFor, parseISO8601Duration, formatDuration, SHORTS_MAX_SECONDS, rawDescFor, isShortVideo, detectVideoLanguage, isEnglishVideo };
