let allVideos = [], allChannels = [];
// Mobile-load fix (2026-12-04): the feed used to wait for the FULL
// /api/channels response (3.5MB + its O(channels×videos) server cost)
// before showing any video. Now the first paint uses a slim list
// (?slim=1: id/name/handle/subs/lanes only, ~96KB gzipped) and the full
// records (blurbs, Similar to, status) are merged in afterwards.
let channelsFullLoaded = false; // full /api/channels records merged in yet?
let fullChannelsPromise = null; // in-flight full-list fetch, shared by every caller
let lastFeedPollAt = null; // lastPollAt from the latest feed page, for the status line
// Clean toolbar state (Update 53): multi-select genre + subscriber sets.
// Empty = no filtering. Feed selections live in memory (only length is in
// the URL, per Update 51); /shorts selections live in the URL (Update 40).
const feedGenres = new Set(); // Category tokens (Update 76): sub-genre slugs, e.g. 'true-crime-interrogation', and parent tokens, e.g. 'parent:rc' (a parent token means every subcategory under that parent; both count as 1 toward the Categories button total)
const feedSubs = new Set(); // subscriber "up to" caps, e.g. 10000, 250000
// Adult lanes (Update 108, Justin 2026-12-07 — Adult section CUT):
// cannabis, smoking-vaping, gambling-casino, psychoactive-drugs.
// DETECTION ONLY — there is no Adult view, no age gate, no Adult
// selection any more. These lanes are how the classifier and the
// isAdultVideo predicate recognise adult content so the server can
// hide it everywhere. Shared by the /api/videos query builder — one
// list, not two.
const ADULT_SUBS = ['cannabis', 'smoking-vaping', 'gambling-casino', 'psychoactive-drugs'];
// Kids lanes (2026-12-06, Justin): the Kids top-bar shortcut filters
// the feed to exactly the KIDS_LANES list below. The general 'storytelling' lane
// is NOT included — it holds adult storytelling (horror, true crime,
// RISK!, This American Life), not kids material.
// Kids rule (Justin, 2026-12-06, voice): a kids-lane channel must make
// videos DESIGNED FOR kids — not videos ABOUT kids. Kids may appear in
// them, but the content itself has to be kid content (for children to
// watch and learn from). Reorg 2026-12-06: the generic 'kids' lane is
// retired — its 14 channels were reassigned to their single best-fit
// specific lane (5 music, 3 education, 3 shows, 2 science, 1 storytelling-
// kids). Update 106 (2026-12-07): the Kids section expands to 28 lanes
// and kids-education is retired — Starfall → kids-reading, Paisley's
// Corner → kids-math (Okie School of Adventure was removed on the embed
// rule). kids-sign-language was removed by Justin 2026-12-07 and never
// built. Kids-seasonal and kids-crafts are still empty, pending vetting —
// the same rule applies when they fill.
const KIDS_LANES = ['storytelling-kids', 'kids-seasonal', 'kids-shows', 'kids-music', 'kids-science', 'kids-crafts', 'kids-animals', 'kids-vehicles', 'kids-movement', 'kids-math', 'kids-reading', 'kids-cooking', 'kids-dinosaurs', 'kids-history', 'kids-building', 'kids-bedtime', 'kids-space', 'kids-coding', 'kids-emotions', 'kids-health', 'kids-superheroes', 'kids-magic', 'kids-comedy', 'kids-colors-shapes', 'kids-action', 'kids-puzzles', 'kids-other', 'kids-gaming'];
const shortsGenres = new Set();
const shortsSubs = new Set();
let shortsIncludeGraduated = false; // Shorts Filters: "Include graduated Shorts" — off by default (2026-12-04, Justin)
let shortsMaxLength = null; // Shorts Filters: max-length cap in seconds (Update 112 follow-up, Justin 2026-12-08) — null = Any length, else 60 / 120 / 180. Single-select: a cap, not ranges.
const SUBS_OPTIONS = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000]; // Update 77: under-1K tier first — order is under 1K, 5K, 10K, 25K, 50K, 100K, 250K, 500K; both Filters panels and /shorts URL parsing read this one list (5K added 2026-12-04, Justin)
let sortMode = 'newest'; // homepage default is ALWAYS newest first (Update 10)
let topVideoOrder = [], topChannelOrder = [];
let ratingCache = {};
const MIN_VOTES = 10; // % liked only shows at/above this (server enforces the same)

const $ = (id) => document.getElementById(id);
const fmtSubs = (n) => n >= 1000 ? (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n);
// Update 71 — view counts: exact counts with commas ("12,345 views"),
// never abbreviated, never invented. Unknown (null) = not shown, never 0.
const fmtViews = (n) => Number(n).toLocaleString('en-US') + (Number(n) === 1 ? ' view' : ' views');
const timeAgo = (d) => { if (!d) return ''; const s = (Date.now() - new Date(d)) / 1000; if (s < 3600) return Math.max(1, Math.round(s / 60)) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' hours ago'; const days = Math.round(s / 86400); return days === 1 ? '1 day ago' : days + ' days ago'; };
function navigate(path) { history.pushState({}, '', path); route(); }
// Back-button fix (2026-12-04, Justin: first Back click on a watch page
// only blacked the video out, second click went to the feed): setting
// an iframe's src adds an entry to the iframe's own session history,
// and the browser's Back button steps back through that iframe history
// first — so the first Back just unloaded the YouTube embed (black
// player) and only the second Back left the watch page. Loading the
// embed with contentWindow.location.replace() instead navigates the
// iframe WITHOUT adding a history entry, so one Back click goes
// straight back to the feed. Falls back to src assignment if the
// iframe window is not reachable yet.
function setPlayerSrc(url) {
  const p = $('player');
  try {
    if (p && p.contentWindow) { p.contentWindow.location.replace(url || 'about:blank'); return; }
  } catch (e) { /* cross-origin / not ready — fall through to src */ }
  if (p) p.src = url || '';
}
// Shorts back-button fix (2026-12-04, Justin: /shorts took THREE Back
// clicks): the active Short AND its paused preload neighbour each had
// their src assigned, adding one iframe-history entry each — so Back
// stepped back through both iframes before leaving the page. Same
// location.replace() trick as the watch player, but Shorts code reads
// the iframe's src all over the place to know what is loaded, so the
// loaded URL is tracked in data-loaded-src and read via shortsIframeSrc()
// instead of getAttribute('src'). setShortsIframeSrc() records it there
// and never assigns .src, except as a fallback if the iframe window is
// not reachable yet.
function shortsIframeSrc(fr) { return (fr && fr.dataset && fr.dataset.loadedSrc) || (fr && fr.getAttribute('src')) || ''; }
function setShortsIframeSrc(fr, url) {
  // Fast-scroll autoplay fix (2026-12-04, Justin: Shorts scrolled past
  // quickly did not start playing). Root cause: rewriting an iframe's
  // src re-navigates it, which kills the YT.Player wrapping it — but
  // the stale player stayed in shortsPlayers, so activation called
  // playVideo() on a dead player and the video sat paused. Dropping
  // the map entry here means the next activation creates a fresh
  // player for the reloaded iframe (onReady then starts it).
  dropShortsPlayerForFrame(fr);
  try {
    if (fr && fr.contentWindow) { fr.contentWindow.location.replace(url); fr.dataset.loadedSrc = url; return; }
  } catch (e) { /* cross-origin / not ready — fall through to src */ }
  fr.setAttribute('src', url); fr.dataset.loadedSrc = url;
}
function clearShortsIframeSrc(fr) {
  dropShortsPlayerForFrame(fr);
  try {
    if (fr && fr.contentWindow) fr.contentWindow.location.replace('about:blank');
  } catch (e) { /* ignore */ }
  if (fr) { delete fr.dataset.loadedSrc; fr.removeAttribute('src'); }
}
// Drop (do NOT destroy — destroy() removes the iframe element) the API
// player for the video in this iframe, e.g. because its src was just
// rewritten and the old player object is now stale. The next activation
// rebuilds a fresh player via ensureShortsPlayer.
function dropShortsPlayerForFrame(fr) {
  try {
    const item = fr && fr.closest ? fr.closest('.short-item') : null;
    const vid = item && item.dataset ? item.dataset.id : null;
    if (!vid) return;
    shortsPlayers.delete(vid);
    shortsPlayersReady.delete(vid);
  } catch (e) { /* no player map yet / detached frame — nothing to drop */ }
}
const escapeHtml = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Subcategory display labels (Update 78): proper title case. The slugs
// are all lowercase, so the label capitalises each word — display ONLY:
// slugs, ?genre= params and URLs are untouched, and parent labels (which
// are already properly capitalised in CATEGORIES_TREE) never pass through
// here. Acronyms/initialisms stay all-caps (DIY, RC, AI, TV, MMA, BBQ,
// NFL, WW2); small words (and, of, the, …) stay lowercase mid-label.
const SUB_LABEL_ACRONYMS = new Set(['diy', 'rc', 'ai', 'tv', 'mma', 'bbq', 'nfl', 'ww2', 'pc']);
const SUB_LABEL_SMALL = new Set(['and', 'of', 'the', 'for', 'in', 'a', 'an', 'to', 'with', 'on', 'at', 'by', 'or']);
const subLabel = (s) => String(s || '').replace(/-/g, ' ').split(' ').filter(Boolean).map((w, i) => {
  const lw = w.toLowerCase();
  if (SUB_LABEL_ACRONYMS.has(lw)) return lw.toUpperCase();
  if (i > 0 && SUB_LABEL_SMALL.has(lw)) return lw;
  return w.charAt(0).toUpperCase() + w.slice(1);
}).join(' ');
const fmtDuration = (sec) => {
  if (!sec || sec <= 0) return '';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), ss = sec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(ss)}` : `${m}:${pad(ss)}`;
};
// Update 29: every video shows BOTH the full release date and the relative
// time, from the RSS <published> date. Never invented — "date not shown"
// when RSS gives no date.
const formatFullDate = (d) => { if (!d) return ''; const dt = new Date(d); return isNaN(dt) ? '' : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
const dateLine = (d) => { const full = formatFullDate(d); if (!full) return 'date not shown'; const rel = timeAgo(d); return rel ? `${full} · ${rel}` : full; };
let currentWatch = null; // video open on the watch page, if any
// Update 111 audit items 17/19/20(a)(b): persistent indexes, updated
// incrementally as videos/channels arrive — never rebuilt per chunk.
// channelByIdMap: channel_id -> channel record (rebuilt when
// allChannels changes). allVideoIds / feedVideoIds / searchVideoIds /
// channelVideoIds: dedupe sets for each accumulated list.
// videoByIdMap: videoId -> video (for refreshDurations / showWatch).
// featuredChannelIds: channelIds present in allVideos (item 17).
// channelLanesMap: channelId -> lanes (item 19, watch related).
let channelByIdMap = new Map();
let channelLanesMap = new Map();
let allVideoIds = new Set();
let feedVideoIds = new Set();
let searchVideoIds = new Set();
let channelVideoIds = new Set();
let videoByIdMap = new Map();
let featuredChannelIds = new Set();
function rebuildChannelIndex() {
  channelByIdMap = new Map(allChannels.map((c) => [c.channel_id, c]));
  channelLanesMap = new Map(allChannels.map((c) => [c.channel_id, allSubGenres(c)]));
}
function noteChannel(c) {
  if (!c || channelByIdMap.has(c.channel_id)) return false;
  allChannels.push(c);
  channelByIdMap.set(c.channel_id, c);
  channelLanesMap.set(c.channel_id, allSubGenres(c));
  return true;
}
function noteAllVideo(v) {
  if (!v || !v.videoId) return false;
  videoByIdMap.set(v.videoId, v);
  featuredChannelIds.add(v.channelId);
  if (allVideoIds.has(v.videoId)) return false;
  allVideoIds.add(v.videoId);
  allVideos.push(v);
  return true;
}
const channelById = (id) => channelByIdMap.get(id) || allChannels.find((c) => c.channel_id === id);
// ---------- Graduated badge (Update 63) ----------
// A channel added under 500K that later crossed 500K stays listed with a
// gold "Graduated" pill next to its sub count, e.g. "🎓 Graduated Dec
// 2026". One-way: a later dip under 500K never removes it.
const isGraduatedCh = (c) => !!(c && c.graduated === true);
function graduatedBadgeHtml(ch) {
  if (!isGraduatedCh(ch)) return '';
  const at = String(ch.graduated_at || '');
  const m = at.match(/^(\d{4})-(\d{2})$/);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = m ? ` ${months[Number(m[2]) - 1] || ''} ${m[1]}` : '';
  return `<span class="grad-badge" title="This channel joined SmallTube under 500K subscribers and has since grown past 500K. It stays listed.">🎓 Graduated${escapeHtml(when)}</span>`;
}
// ---------- Infinite scroll state (Update 64) ----------
// The feed is paged server-side (30 cards at a time) — the client never
// holds the whole multi-thousand-video list at once. feedVideos is the
// accumulated, server-filtered, server-ordered list for the current
// filter set; allVideos is the union of everything fetched so far (used
// for watch / channel / related lookups). Any filter/sort/search change
// resets pagination to page 1 (resetFeed).
const FEED_PAGE_SIZE = 30;
let feedVideos = [];
let feedOffset = 0;
let feedHasMore = true;
let feedLoading = false;
let feedTotal = 0;
let feedRenderedCount = 0; // Update 111 item 18: videos already appended to #videoGrid (append-only render)
let feedEmptyRetryTimer = null; // Update 111 item 21: backoff timer for the empty-feed retry (no tight loop)
// Update 106 (2026-12-06): live references to the scroll observers so
// they can never be garbage-collected while the page is open.
const scrollObservers = [];
// Update 94 (third fix): one page buffered ahead, never more — a
// fetched-but-not-yet-rendered page (30 videos) plus a flag for a
// prefetch in flight. One buffered page is the target; two is the
// absolute max, and this implementation uses exactly ONE.
let feedBuffered = null;
let feedBuffering = false;
let feedPrefetchGen = 0; // bumped on reset — a prefetch from before the reset must not touch the new buffer/flag
let feedGraduatedOnly = false; // Filters panel: "Graduated channels only"
let feedShowShorts = false; // Filters panel: "Show Shorts" — main feed default is OFF (Update 69b): long-form only unless opted in
// Session-NEW badges (Update 96, restored Update 114 — Justin,
// 2026-12-08): a video the server first cached after this page loaded
// gets a NEW badge on its main-feed card, wherever it sits in the
// chronological feed — NO pinning, NO reordering (the pinning was the
// part that kept breaking; it stays out). The baseline is an ISO
// timestamp, null until the first feed chunk lands, then the newest
// firstSeenAt in that chunk. The baseline never moves mid-session, so
// a video cached mid-session is NEW wherever it appears, and leaving
// the feed view never ends it.
// Update 114 change vs the old system: the baseline is persisted in
// sessionStorage, so it survives the plain page reload the "N new
// videos" notification does — without this the badges would vanish
// exactly when the visitor reloads to see the new videos, which
// defeats the whole purpose. A genuinely new tab starts fresh, as before.
const NEW_BASELINE_KEY = 'smalltube-new-baseline';
let sessionNewBaseline = null;
try { sessionNewBaseline = sessionStorage.getItem(NEW_BASELINE_KEY) || null; } catch (e) { /* storage blocked — in-memory baseline only */ }
function isSessionNew(v) {
  // ISO strings compare correctly as strings (same toISOString format).
  // A video with no firstSeenAt (e.g. cached before this build) is
  // never NEW — safe fallback, never a guessed badge.
  return !!(v && v.firstSeenAt && sessionNewBaseline && v.firstSeenAt > sessionNewBaseline);
}
function setSessionNewBaseline(value) {
  sessionNewBaseline = value;
  try { if (value) sessionStorage.setItem(NEW_BASELINE_KEY, value); } catch (e) { /* storage blocked — in-memory baseline only */ }
}
let channelVideos = []; // current channel page's accumulated videos
let channelRenderedCount = 0; // Update 111 item 18: videos already appended to #channelVideoGrid
let channelOffset = 0;
let channelHasMore = true;
let channelLoading = false;
let currentChannelId = null;
let searchVideos = [];
let searchRenderedCount = 0; // Update 111 item 18: videos already appended to #searchVideoGrid
let searchOffset = 0;
let searchHasMore = true;
let searchLoading = false;
let currentSearchQ = '';
let shortsOffset = 0;
let shortsHasMore = true;
let shortsLoading = false;
let shortsTotalAll = 0; // all Shorts matching the filter (seen + unseen)
let shortsTotalUnseen = 0; // unseen Shorts matching the filter
let shortsSeenCount = 0; // seen Shorts hidden from this feed

// ---------- Expandable video descriptions (Update 16) ----------
// Card shows only a handful of words (~10) + "…" and a ▸ chevron.
// Clicking the chevron expands inline to the FULL real description from
// the YouTube RSS feed (never invented). If RSS has no description, the
// channel's short original blurb is shown instead. Click again to collapse.
function descTextFor(v) {
  if (v.description && v.description.trim()) return v.description.trim();
  const ch = channelById(v.channelId) || {};
  return (ch.blurb || ch.description || '').trim();
}
function descPreview(text) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (words.length <= 10) return words.join(' ');
  return words.slice(0, 10).join(' ') + ' …';
}
function expandableDescHtmlForText(full) {
  if (!full) return '';
  const words = String(full).split(/\s+/).filter(Boolean);
  if (words.length <= 10) return `<p class="desc">${escapeHtml(full)}</p>`;
  // Update 71: a clearly clickable control — "Show more" text plus a
  // larger chevron, on a real button-sized tap target (see .desc-toggle
  // in style.css). Same behaviour: preview ~10 words, click expands to
  // the full description, click again collapses; the delegated click
  // handler below flips the label and chevron.
  return `<p class="desc"><span class="desc-preview">${escapeHtml(descPreview(full))}</span><span class="desc-full hidden">${escapeHtml(full)}</span> <button type="button" class="desc-toggle" aria-expanded="false" aria-label="Expand description"><span class="desc-toggle-label">Show more</span> <span class="desc-chevron" aria-hidden="true">▸</span></button></p>`;
}
function expandableDescHtml(v) {
  return expandableDescHtmlForText(descTextFor(v));
}
// ---------- Watch-page single description (Update 71) ----------
// The watch page shows EXACTLY ONE description block. Previously
// watchAbout printed "About {channel}:" + the channel blurb AND
// watchDesc fell back to the same blurb when the video had no RSS
// description, so the channel text appeared twice. Rule:
//  - video has its own RSS description -> show it once, heading
//    "Actual video description" (Update 71 follow-up: renamed from
//    "About this video").
//  - video description is identical / near-identical to the channel
//    blurb, or contains it verbatim -> it IS the channel text, so show
//    it once under "About {channel}" instead (never render both).
//  - video has no description -> show the channel blurb once, heading
//    "About {channel}".
//  - neither exists -> no description block. Nothing is invented.
function normDescText(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}
function descDuplicatesBlurb(videoDesc, blurb) {
  const a = normDescText(videoDesc), b = normDescText(blurb);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true; // blurb verbatim inside the video description (or vice versa)
  // Near-identical: word overlap (Jaccard) >= 0.8. Length alone is NOT
  // enough — two different texts of similar length must not count.
  const setA = new Set(a.split(' ')), setB = new Set(b.split(' '));
  let inter = 0;
  setA.forEach((w) => { if (setB.has(w)) inter++; });
  const union = setA.size + setB.size - inter;
  return union > 0 && inter / union >= 0.8;
}
function watchDescHtml(v, ch) {
  const videoDesc = (v.description || '').trim();
  const blurb = ((ch && (ch.blurb || ch.description)) || '').trim();
  // Update 71: a video description that duplicates the channel blurb is
  // shown once, under "About {channel}".
  if (videoDesc && descDuplicatesBlurb(videoDesc, blurb)) {
    return `<h2>About ${escapeHtml(ch.name)}</h2>` + expandableDescHtmlForText(videoDesc);
  }
  // Update 108, item 13: the channel description ALWAYS appears on the
  // watch page, below the video's own description when there is one —
  // before this, a video with any description hid the blurb entirely,
  // so visitors rarely saw what the channel is about while watching.
  // Both blocks use the existing "Show more" clamp, so the 80-150 word
  // expanded blurbs stay tidy. The blurb is read from the current
  // channel record (fillWatchAbout re-fills when the full records
  // land), so once the expanded blurbs merge into channels.json the
  // watch page shows the new text with no further change.
  let html = '';
  if (videoDesc) html += `<h2>Actual video description</h2>` + expandableDescHtmlForText(videoDesc);
  if (blurb) html += `<h2>About ${escapeHtml(ch.name)}</h2>` + expandableDescHtmlForText(blurb);
  return html;
}

// ---------- SmallTube ratings ----------
// Own thumbs up/down rating (both counts shown publicly, dislikes never
// hidden). % liked = up / (up + down) x 100, shown only at >= MIN_VOTES.
async function fetchRatings(keys) {
  const fresh = keys.filter((k) => !(k in ratingCache));
  if (fresh.length) {
    try {
      const r = await fetch('/api/ratings?keys=' + encodeURIComponent(fresh.join(',')));
      const d = await r.json();
      Object.assign(ratingCache, d.ratings || {});
    } catch (e) { /* ratings are optional — feed still works without them */ }
  }
  return ratingCache;
}
// Update 114 (Justin, 2026-12-08): the thumbs-up / thumbs-down emoji
// are gone from the rating UI everywhere — drawn inline SVG thumbs
// of YouTube's like/dislike icons (Material thumb_up / thumb_down
// paths: clean filled shapes, consistent weight, readable at small
// sizes). fill="currentColor" via the .rate-icon CSS rule, so the
// active-vote colour change and light/dark/Kids themes all still work.
// One pair of constants shared by the with-counts buttons, the
// thumbs-only Shorts buttons, and the counts text in ratingLine().
const THUMB_UP_SVG = '<svg class="rate-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>';
const THUMB_DOWN_SVG = '<svg class="rate-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"/></svg>';
function ratingLine(r) {
  // Always show BOTH counts publicly (Update 12): never only a like %.
  // Returns HTML (drawn thumb icons + counts), not plain text — callers
  // must insert it with innerHTML, never textContent/escapeHtml.
  if (!r || r.total === 0) return 'No votes yet. Be the first to rate';
  const counts = `${THUMB_UP_SVG} ${r.up} · ${THUMB_DOWN_SVG} ${r.down}`;
  if (!r.display) return `${counts} · ${r.total} vote${r.total === 1 ? '' : 's'} (% shows after ${MIN_VOTES} votes)`;
  return `${counts} · ${r.pct}% liked · ${r.total} votes`;
}
async function mountRating(container, kind, id, label) {
  if (!container) return;
  const key = kind + ':' + id;
  const paint = async () => {
    const cache = await fetchRatings([key]);
    const r = cache[key] || { up: 0, down: 0, total: 0, pct: null, display: false, userVote: null, frozen: false };
    container.innerHTML = `
      <span class="rating-label">${escapeHtml(label)}</span>
      <button class="rate-btn${r.userVote === 'up' ? ' active' : ''}" data-vote="up" aria-label="Thumbs up">${THUMB_UP_SVG} ${r.up}</button>
      <button class="rate-btn${r.userVote === 'down' ? ' active' : ''}" data-vote="down" aria-label="Thumbs down">${THUMB_DOWN_SVG} ${r.down}</button>
      <span class="rating-text">${r.display ? escapeHtml(`${r.pct}% liked · ${r.total} votes`) : ratingLine(r)}</span>
      ${r.frozen ? '<span class="rating-text">Voting frozen on this item.</span>' : ''}`;
    container.querySelectorAll('.rate-btn').forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const res = await fetch('/api/ratings/vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, id, vote: b.dataset.vote }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { container.querySelector('.rating-text').textContent = d.error || 'Vote failed. Try again.'; return; }
      ratingCache[key] = d.rating;
      paint();
    });
  };
  paint();
}
// Update 114 (Justin, 2026-12-08): the Shorts info panel rates with
// two BARE thumb buttons only — no "Rate:" label, no vote counts, no
// "% liked", no "No votes yet" text. Same vote endpoint, same
// one-vote-per-user rule, same active-thumb highlight as the full
// rating above. Watch/channel pages keep mountRating() untouched.
// Shorts-only variant: mountRating/ratingLine stay intact for them.
async function mountShortRating(container, videoId) {
  if (!container) return;
  const key = 'video:' + videoId;
  const paint = async () => {
    const cache = await fetchRatings([key]);
    const r = cache[key] || { up: 0, down: 0, total: 0, pct: null, display: false, userVote: null, frozen: false };
    container.innerHTML = `
      <button class="rate-btn${r.userVote === 'up' ? ' active' : ''}" data-vote="up" aria-label="Thumbs up" ${r.frozen ? 'disabled' : ''}>${THUMB_UP_SVG}</button>
      <button class="rate-btn${r.userVote === 'down' ? ' active' : ''}" data-vote="down" aria-label="Thumbs down" ${r.frozen ? 'disabled' : ''}>${THUMB_DOWN_SVG}</button>`;
    container.querySelectorAll('.rate-btn').forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const res = await fetch('/api/ratings/vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'video', id: videoId, vote: b.dataset.vote }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return; // no text element to report into — the vote just does not change
      ratingCache[key] = d.rating;
      paint();
    });
  };
  paint();
}
async function attachCardRatings(scope) {
  // Update 111 item 20(e): scope the '.rating-line' scan to the newly
  // rendered chunk only. Callers pass the new card nodes (array) or a
  // container element; with no scope the whole document is scanned
  // (legacy callers only). The fetchRatings() call stays a single
  // batched request per call.
  let els = [];
  if (Array.isArray(scope)) {
    for (const n of scope) if (n && n.nodeType === 1) els.push(...n.querySelectorAll('.rating-line'));
  } else {
    const root = scope && scope.querySelectorAll ? scope : document;
    els = [...root.querySelectorAll('.rating-line')];
  }
  if (!els.length) return;
  const keys = els.map((el) => el.dataset.ratingFor);
  const cache = await fetchRatings(keys);
  els.forEach((el) => { const r = cache[el.dataset.ratingFor]; el.innerHTML = r && r.total > 0 ? ratingLine(r) : ''; }); // innerHTML, not textContent: ratingLine returns HTML (drawn thumb icons) — Update 114
}
// ---------- Creator search (Update 25) ----------
// Server-side search over channels.json + cached videos. Live dropdown
// suggestions (matching channels + videos, with sub count) as you type;
// Enter shows a results page: matching channels first, then matching
// videos. Update 82: the old header type selector is gone — results
// always show both sections (channels first, then videos). The results
// page also has the same Categories/Filters toolbar as the homepage,
// applying to BOTH sections.
let suggestTimer = null;
// Search-page filter state — separate from the homepage's selectedGenres /
// selectedSubs / selectedLengths, because the two pages keep their own
// selections. searchType is 'both' unless a shared link carries ?type=.
let searchGenres = new Set();
let searchSubs = new Set();
let searchLengths = [];
let searchIncludeGraduated = false; // Search Filters: "Include graduated videos" — off by default (2026-12-04, Justin)
let searchType = 'both'; // 'both' | 'channels' | 'videos'
// Search ad cadence (Update 80): one in-feed ad card after every 20
// videos on the search results video feed — after video 20, 40, 60, …,
// never in the first 20. Same cadence as the main/channel feeds
// (INFEED_AD_EVERY = 20). Same placeholder slot, same "Ad" label,
// same card size.
const SEARCH_AD_EVERY = 20;
function insertSearchAds(cards, startIndex) {
  // Update 114: ads hidden — same switch as insertInFeedAds above.
  if (!ADS_ENABLED) return cards;
  // Update 111 item 18: startIndex is how many videos were already
  // rendered before this chunk, so the every-20 cadence stays global
  // (after video 20, 40, 60, …) across append-only chunks.
  const out = [...cards];
  const positions = [];
  const start = startIndex || 0;
  for (let p = SEARCH_AD_EVERY; p < cards.length + start; p += SEARCH_AD_EVERY) {
    const local = p - start;
    if ((local > 0 && local < cards.length) || (local === 0 && start > 0)) positions.push(local);
  }
  for (let i = positions.length - 1; i >= 0; i--) out.splice(positions[i], 0, adCardHtml());
  return out;
}
// Ad slots (Update 108, Justin 2026-12-07 — Adult section CUT, item 10
// MOOT): there are no Adult views any more, so there is nothing to
// suppress ads in — adult content is hidden from the whole site by the
// server, and ads simply never encounter it. The top banner stays
// hidden on the feed view as before; the sidebar slot shows normally.
function syncAdSlots() {
  // Update 114: with ADS_ENABLED false every slot stays hidden — top
  // banner, sidebar slot, and (via insertInFeedAds/insertSearchAds)
  // the in-feed card. The banner's old feed-view rule still applies
  // when ads are on: hidden on the feed view, shown elsewhere.
  const topAd = $('topAdBanner');
  if (topAd) topAd.classList.toggle('hidden', !ADS_ENABLED || currentSectionId === 'feedView');
  const sideAd = document.querySelector('[data-ad-slot="global-sidebar"]');
  if (sideAd) sideAd.classList.toggle('hidden', !ADS_ENABLED);
}
function hideSuggestions() { $('searchSuggest').classList.add('hidden'); $('searchSuggest').innerHTML = ''; }
function searchQueryParams(q) {
  const p = new URLSearchParams({ q });
  if (searchGenres.size) p.set('genres', [...searchGenres].join(','));
  if (searchSubs.size) p.set('subs', [...searchSubs].join(','));
  if (searchLengths.length) p.set('length', searchLengths.join(','));
  if (searchIncludeGraduated) p.set('graduated', '1');
  if (searchType !== 'both') p.set('type', searchType);
  if (sortMode === 'top') p.set('sort', 'top');
  return p;
}
// Update 82: the header type selector ("Both ▾" / Channels and videos /
// Channels only / Videos only) was removed — results always show both
// sections, Channels then Videos. Update 108 (item 9, Justin): the
// selector is back, now as All / Channels / Videos chips in the search
// toolbar (see syncSearchTypeButtons) — searchType stays 'both' unless
// a shared link carries ?type=channels|videos (see showSearch) or the
// visitor picks a mode in the toolbar.
let suggestAbortController = null; // Update 111 item 21: abort the previous in-flight suggestion fetch
async function updateSuggestions() {
  const q = $('searchInput').value.trim();
  const box = $('searchSuggest');
  if (q.length < 2) { hideSuggestions(); return; }
  const navBefore = location.href;
  if (suggestAbortController) suggestAbortController.abort();
  const ac = new AbortController();
  suggestAbortController = ac;
  try {
    const r = await fetch('/api/search?' + searchQueryParams(q) + '&limit=3', { signal: ac.signal });
    const d = await r.json();
    // Update 85: the fetch above is async — if the visitor already
    // navigated (e.g. pressed Enter), the stale response must not
    // resurrect the dropdown over the results page.
    if (location.href !== navBefore) { hideSuggestions(); return; }
    if (!$('searchInput').value.trim().startsWith(q)) { hideSuggestions(); return; }
    const chanList = searchType === 'videos' ? [] : (d.channels || []).slice(0, 5);
    const vidList = searchType === 'channels' ? [] : (d.videos || []).slice(0, 3);
    if (!chanList.length && !vidList.length) { hideSuggestions(); return; }
    box.innerHTML = chanList.map((c) => `<button type="button" class="suggest-item" data-id="${c.channel_id}"><strong>${escapeHtml(c.name)}</strong> <span class="meta">${fmtSubs(c.subscribers)} subscribers · ${escapeHtml(subLabel(c.sub_genre || ''))}</span>${graduatedBadgeHtml(c)}</button>`).join('')
      + vidList.map((v) => `<button type="button" class="suggest-item" data-vid="${v.videoId}"><strong>${escapeHtml(v.title)}</strong> <span class="meta">${escapeHtml(v.channelName)} · ${fmtDuration(v.durationSeconds)}</span></button>`).join('')
      + `<button type="button" class="suggest-item suggest-all">Search for "${escapeHtml(q)}" →</button>`;
    box.classList.remove('hidden');
    box.querySelectorAll('.suggest-item[data-id]').forEach((b) => b.onclick = (e) => { e.preventDefault(); hideSuggestions(); navigate('/channel/' + b.dataset.id); });
    box.querySelectorAll('.suggest-item[data-vid]').forEach((b) => b.onclick = (e) => { e.preventDefault(); hideSuggestions(); navigate('/watch/' + b.dataset.vid); });
    box.querySelector('.suggest-all').onclick = () => doSearch(q);
  } catch (e) { if (e && e.name === 'AbortError') return; hideSuggestions(); } // Update 111 item 21: an aborted (superseded) suggestion fetch is not an error
}
function doSearch(q) {
  q = (q || '').trim();
  hideSuggestions();
  if (!q) { navigate('/'); return; }
  const p = new URLSearchParams({ q });
  if (searchType !== 'both') p.set('type', searchType);
  navigate('/search?' + p.toString());
}
async function fetchSearchPage({ reset = false } = {}) {
  if (searchLoading || !currentSearchQ) return;
  if (reset) { searchVideos = []; searchVideoIds = new Set(); searchOffset = 0; searchHasMore = true; }
  if (!searchHasMore) { renderSearchVideos(); return; }
  searchLoading = true;
  renderSearchVideos({ reset });
  try {
    const r = await fetch('/api/search?' + searchQueryParams(currentSearchQ) + `&limit=${FEED_PAGE_SIZE}&offset=${searchOffset}`);
    const d = await r.json();
    for (const v of (d.videos || [])) if (!searchVideoIds.has(v.videoId)) { searchVideoIds.add(v.videoId); searchVideos.push(v); }
    for (const v of (d.videos || [])) noteAllVideo(v); // Update 111 item 20(a): persistent allVideoIds set, not a fresh Set per chunk
    searchOffset += (d.videos || []).length;
    searchHasMore = !!d.hasMore;
  } catch (e) { /* keeps what it has; the sentinel retries on scroll */ }
  searchLoading = false;
  renderSearchVideos();
}
function renderSearchVideos(opts) {
  // Update 111 item 18: append-only. A full rebuild happens only on
  // reset (new search / filter change); paginated appends add just the
  // new chunk. Clicks are handled by the single delegated handler on
  // #searchVideoGrid (setupCardClickDelegation), not per-card onclick.
  const reset = !!(opts && opts.reset);
  if (reset) { $('searchVideoGrid').innerHTML = ''; searchRenderedCount = 0; }
  // Update 80: in-feed ad cards (one after every 20 videos, same
  // placeholder as the main feed). Ad cards have no data-id, so the
  // click guard below skips them — clicking an ad must not navigate.
  const chunk = searchVideos.slice(searchRenderedCount);
  if (chunk.length) {
    const tmp = document.createElement('div');
    tmp.innerHTML = insertSearchAds(chunk.map(videoCard), searchRenderedCount).join('');
    const newNodes = [...tmp.children];
    $('searchVideoGrid').append(...newNodes);
    searchRenderedCount = searchVideos.length;
    attachCardRatings(newNodes);
  }
  const spin = $('searchLoading'); if (spin) spin.classList.toggle('hidden', !searchLoading);
  // Update 106: same rule as the main feed — a stale "no results"
  // message from a previous search must not sit beside the spinner
  // while the next search is still loading.
  const se = $('searchEmpty'); if (se && searchLoading) se.classList.add('hidden');
  const end = $('searchEnd'); if (end) end.classList.toggle('hidden', searchLoading || searchHasMore || !searchVideos.length);
  const sen = $('searchSentinel'); if (sen) sen.classList.toggle('hidden', !searchHasMore);
  syncAdSlots(); // top banner rule (hidden on feedView)
}
// Search toolbar labels (Update 78): same shape as the homepage's
// syncToolbarLabels, but for the search page's own filter state.
function syncSearchToolbarLabels() {
  const gb = $('searchGenresBtn'); if (gb) gb.textContent = searchGenres.size ? `Tags (${searchGenres.size})` : 'Tags';
  const fb = $('searchFiltersBtn'); if (fb) { const n = searchSubs.size + searchLengths.length + (searchIncludeGraduated ? 1 : 0); fb.textContent = n ? `Filters (${n})` : 'Filters'; }
  const lc = $('searchLengthCount'); if (lc) lc.textContent = searchLengths.length ? `Length: ${searchLengths.length} selected` : '';
  const clb = $('searchClearLengthBtn'); if (clb) clb.classList.toggle('hidden', searchLengths.length === 0);
  document.querySelectorAll('.search-length-chip').forEach((b) => b.classList.toggle('active', searchLengths.includes(b.dataset.range)));
}
function syncSearchLengthChips() { syncSearchToolbarLabels(); }
// Update 108 (item 9, Justin): result-type selector state — marks the
// active All / Channels / Videos chip. Called from refreshSearch, so a
// shared link's ?type= and a toolbar switch both land on the buttons.
function syncSearchTypeButtons() {
  document.querySelectorAll('.search-type-btn').forEach((b) => b.classList.toggle('active', b.dataset.type === searchType));
}
function setSearchLengths(ranges) {
  searchLengths = parseLengthParam(ranges.join(','));
  syncSearchLengthChips();
  refreshSearch();
}
// Re-fetch counts + channels + page 1 of videos with the CURRENT search
// filters (Update 78). Called whenever a search filter or the sort
// changes while on /search — no full page reload.
async function refreshSearch() {
  if (!currentSearchQ) return;
  syncSearchTypeButtons();
  $('searchTitle').textContent = `Results for "${currentSearchQ}"`;
  const ss = $('searchSortSelect'); if (ss) ss.value = sortMode;
  const r = await fetch('/api/search?' + searchQueryParams(currentSearchQ) + '&limit=1&offset=0');
  const d = await r.json();
  const noResults = !d.channels.length && !d.totalVideos;
  $('searchEmpty').classList.toggle('hidden', !noResults);
  if (noResults) {
    const both = searchType === 'both', chans = searchType === 'channels', vids = searchType === 'videos';
    const what = both ? 'channels or videos' : chans ? 'channels' : 'videos';
    $('searchEmpty').innerHTML = `No ${what} found for "${escapeHtml(currentSearchQ)}". Try widening the filters or a different search. <button class="chip" id="searchEmptyBtn">Browse all videos →</button>`;
    const eb = $('searchEmptyBtn'); if (eb) eb.onclick = () => { $('searchInput').value = ''; navigate('/'); };
  } else $('searchEmpty').innerHTML = '';
  $('searchChannelsTitle').classList.toggle('hidden', !d.channels.length);
  $('searchVideosTitle').classList.toggle('hidden', !d.totalVideos);
  $('searchChannelGrid').innerHTML = d.channels.map(channelCard).join('');
  document.querySelectorAll('#searchChannelGrid .card').forEach((el) => el.onclick = (e) => { if (e.target.tagName !== 'A') navigate('/channel/' + el.dataset.id); });
  attachCardRatings($('searchChannelGrid')); // Update 111 item 20(e): scope the rating scan to this grid only
  fetchSearchPage({ reset: true });
}
// Update 111 item 21: panel-driven refreshSearch is debounced 200ms —
// a burst of checkbox changes fires one re-fetch, not one per click.
// Direct callers (showSearch, sort/type changes, clear buttons that
// need an immediate result) keep calling refreshSearch() itself.
let refreshSearchTimer = null;
function debouncedRefreshSearch() {
  clearTimeout(refreshSearchTimer);
  refreshSearchTimer = setTimeout(() => { refreshSearch(); }, 200);
}
async function showSearch(q) {
  currentSearchQ = q;
  $('searchInput').value = q;
  // Type from the URL (?type=channels|videos) when navigating directly
  // via a shared link; otherwise searchType stays 'both' (the toolbar
  // selector syncs from it in refreshSearch).
  const tp = new URLSearchParams(location.search).get('type');
  if (['both', 'channels', 'videos'].includes(tp)) searchType = tp;
  showSection('searchView');
  // Channels (max 20) render at once; videos page in chunks of 30
  // (Update 64). refreshSearch does the counts + channels call
  // (limit=1) and then loads page 1 of videos for real. Graduated
  // channels stay searchable (Update 63) and show their badge.
  refreshSearch();
}
async function applyTopSort() {
  // Top Rated is an OPTIONAL secondary sort only — never the default.
  // Only items with >= MIN_VOTES votes qualify, ranked by the server's
  // Wilson-smoothed score, so 2 votes at 100% can't beat 200 at 92%.
  if (sortMode !== 'top') { topVideoOrder = []; topChannelOrder = []; return; }
  try {
    const [v, c] = await Promise.all([
      fetch('/api/ratings/top?kind=video&limit=200').then((r) => r.json()),
      fetch('/api/ratings/top?kind=channel&limit=200').then((r) => r.json()),
    ]);
    topVideoOrder = (v.items || []).map((i) => i.id);
    topChannelOrder = (c.items || []).map((i) => i.id);
  } catch (e) { topVideoOrder = []; topChannelOrder = []; }
}

// ---------- Setup banner (Updates 28 + 48, consolidated Update 78) ----------
// ONE yellow bar at the top (not one bar per item). The bar reads
// "Finish setting up SmallTube, N things left" (N = remaining setup
// items) with a dropdown arrow; clicking it expands a dropdown listing
// every reminder. Setup items, each auto-hiding once done: 1. Database
// (h.db === 'postgres'). 2. Suggestion notifications
// (h.notificationsConfigured — RESEND_API_KEY or DISCORD_WEBHOOK_URL set
// in Render). 3. Secrets (h.adminEnabled and h.websubSecretConfigured —
// ADMIN_PASSWORD and WEB_SUB_SECRET set in Render, never in GitHub).
// 4. YouTube API key. 5. AdSense. 6. About-page review — the ONE item
// with a manual dismiss: it stays until Justin clicks "Reviewed" on it
// (stored per browser in localStorage); visiting /about never clears it.
// 7. GitHub repo privacy (Update 107) — the SECOND manual-dismiss item:
// the server cannot tell whether a GitHub repo is private (no GitHub
// access), so it stays until Justin clicks "Done" on it (stored per
// browser in localStorage as st_github_private_done). Reminder only,
// never a gate: everything works without any of them. No
// dismiss button on the server-tracked items on purpose — a casual
// dismiss must not hide a reminder while setup is still missing.
// 8. Backfill reminder (Update 108, item 14) — the THIRD manual-dismiss
// item: filling in older videos (beyond each channel's latest 15) is
// deferred, so this stays until Justin clicks "Done" on it (stored per
// browser in localStorage as st_backfill_done). It notes both routes:
// free through GitHub Actions, or upgrade Render to the Starter plan
// and run it in the shell.
// 9. Shorts never repeat (Update 109, item 15) — the FOURTH manual-dismiss
// item: the Shorts feed should skip Shorts a visitor has already watched,
// remembered per browser with no accounts. Deferred, so this stays until
// Justin clicks "Done" on it (stored per browser in localStorage as
// st_shorts_norepeat_done). The feature itself is not built yet.
// 10. AdSense cross-reference (next update, item 16) — the FIFTH manual-dismiss
// item: a section where clicking a big creator in a category breaks down the
// similar small creators on the site, to help AdSense approval. Heading and
// placement are undecided, so this stays until Justin clicks "Done" on it
// (stored per browser in localStorage as st_crossref_done). The feature
// itself is not built yet.
// 10. Promotion (dbBannerPromote) and 11. Reddit (dbBannerReddit) are
// standing reminders, not setup tasks: they are not counted, they never
// auto-hide from the dropdown, and they live inside it. When zero setup
// items remain, the whole bar hides (taking the two standing reminders
// with it — see the note in showDbBanner if that should change).
let lastHealth = null; // last /api/health payload, so the About dismiss button can re-render the banner
function showDbBanner(h) {
  const banner = $('dbBanner');
  if (!banner) return;
  lastHealth = h;
  const dbDone = h.db === 'postgres' && h.dbOk;
  const notifyDone = !!h.notificationsConfigured;
  const secretsDone = !!h.adminEnabled && !!h.websubSecretConfigured;
  const apiKeyDone = !!h.apiKeyConfigured; // Update 71: 4th banner item
  const adsenseDone = !!h.adsenseConfigured; // AdSense banner item: publisher ID set in Render
  // About-page review (Update 78): manual dismiss ONLY. The item stays
  // until Justin clicks "Reviewed" on it — visiting /about never clears
  // it, because he goes back and forth. The dismissal is stored per
  // browser (localStorage), like a "done" tick on his own machine.
  const aboutDone = (() => { try { return localStorage.getItem('st_about_reviewed') === '1'; } catch (e) { return false; } })();
  // GitHub repo privacy (Update 107): manual dismiss ONLY, same pattern
  // as About — the server has no GitHub access and cannot detect a
  // private repo, so this stays until Justin clicks "Done" on it.
  const githubDone = (() => { try { return localStorage.getItem('st_github_private_done') === '1'; } catch (e) { return false; } })();
  // Backfill reminder (Update 108, item 14): manual dismiss ONLY, same
  // pattern — the backfill is deferred and the server cannot tell
  // whether it has run, so this stays until Justin clicks "Done" on it.
  const backfillDone = (() => { try { return localStorage.getItem('st_backfill_done') === '1'; } catch (e) { return false; } })();
  // Shorts never repeat (Update 109, item 15): manual dismiss ONLY, same
  // pattern — the feature is not built yet and the server cannot tell
  // whether it is set up, so this stays until Justin clicks "Done" on it.
  const shortsNoRepeatDone = (() => { try { return localStorage.getItem('st_shorts_norepeat_done') === '1'; } catch (e) { return false; } })();
  // AdSense cross-reference (next update, item 16): manual dismiss ONLY, same
  // pattern — heading and placement are undecided, so this stays until
  // Justin clicks "Done" on it.
  const crossRefDone = (() => { try { return localStorage.getItem('st_crossref_done') === '1'; } catch (e) { return false; } })();
  $('dbBannerDb').classList.toggle('hidden', dbDone);
  $('dbBannerNotify').classList.toggle('hidden', notifyDone);
  $('dbBannerSecrets').classList.toggle('hidden', secretsDone);
  $('dbBannerApiKey').classList.toggle('hidden', apiKeyDone);
  $('dbBannerAdsense').classList.toggle('hidden', adsenseDone);
  $('dbBannerAbout').classList.toggle('hidden', aboutDone);
  $('dbBannerGithub').classList.toggle('hidden', githubDone);
  $('dbBannerBackfill').classList.toggle('hidden', backfillDone);
  $('dbBannerShortsNoRepeat').classList.toggle('hidden', shortsNoRepeatDone);
  $('dbBannerCrossRef').classList.toggle('hidden', crossRefDone);
  $('dbBannerPromote').classList.remove('hidden'); // Promotion reminder: never auto-hides — Justin's standing reminder, on his own terms
  $('dbBannerReddit').classList.remove('hidden'); // Reddit reminder: never auto-hides either
  // Consolidated bar (Update 78, count fixed Update 106, GitHub added
  // Update 107, Backfill added Update 108): the count is the number of
  // items actually listed in the dropdown — the remaining setup items
  // (database, notifications, secrets, API key, AdSense, About review,
  // GitHub repo privacy, Backfill reminder, Shorts never repeat) PLUS the two standing
  // reminders (Promotion, Reddit), which are always listed. The live
  // test caught the bar saying "6 things left" while the dropdown
  // listed 8. When zero setup items remain the whole bar hides — the
  // Promotion/Reddit reminders live inside the dropdown, so they go
  // with it. Cross-reference added as the 10th setup item (item 16).
  const remaining = [!dbDone, !notifyDone, !secretsDone, !apiKeyDone, !adsenseDone, !aboutDone, !githubDone, !backfillDone, !shortsNoRepeatDone, !crossRefDone].filter(Boolean).length;
  if (remaining === 0) { banner.classList.add('hidden'); return; }
  banner.classList.remove('hidden');
  const listed = remaining + 2; // + Promotion + Reddit, both always shown in the dropdown
  $('dbBannerToggleLabel').textContent = `⚠ Finish setting up SmallTube, ${listed} thing${listed === 1 ? '' : 's'} left`;
  const err = $('dbBannerError');
  if (h.dbConfigured && h.dbError && !dbDone) {
    err.classList.remove('hidden');
    err.textContent = 'Database configured but unreachable. Check DATABASE_URL in Render > Environment. Error: ' + h.dbError;
  } else {
    err.classList.add('hidden');
  }
}

// ---------- Contact us modal (Update 47, reworked + renamed Update 70) ----------
// Header Contact us button -> modal with three options (radio tabs): suggest
// a channel (YouTube URL only — no channel-name field), leave a comment,
// or report an issue / bug / channel. Submits to POST /api/suggest; on success
// shows the Thanks panel. Nothing here is published publicly.
function buildSuggestGenreOptions() {
  const sel = $('suggestGenre');
  if (!sel) return;
  // Same specific sub-genre taxonomy as the main feed / /shorts filters
  // (Update 42, multi-category Update 79): options come from
  // channels.json, so a genre picked here means the same thing
  // everywhere else on the site. Includes secondary/additional lanes.
  const subs = [...new Set(allChannels.flatMap((c) => allSubGenres(c)).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">Pick a tag (optional)</option>' + subs.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(subLabel(g))}</option>`).join('');
}
function suggestType() {
  return (document.querySelector('input[name="suggestType"]:checked') || {}).value || 'channel';
}
function openSuggestModal(type) {
  // Update 79: optional type pre-selects the tab — the About-box
  // "Suggest a channel" link opens straight on the suggest option.
  // Called with no argument (header button) it keeps whatever tab was
  // last selected, as before.
  if (type === 'channel' || type === 'comment' || type === 'bug') {
    const radio = document.querySelector('input[name="suggestType"][value="' + type + '"]');
    if (radio) radio.checked = true;
  }
  $('suggestForm').classList.remove('hidden');
  $('suggestThanks').classList.add('hidden');
  $('suggestError').classList.add('hidden');
  $('suggestModal').classList.remove('hidden');
  const t = suggestType();
  $('suggestChannelFields').classList.toggle('hidden', t !== 'channel');
  $('suggestCommentFields').classList.toggle('hidden', t !== 'comment');
  $('suggestBugFields').classList.toggle('hidden', t !== 'bug');
  (t === 'channel' ? $('suggestChannelUrl') : t === 'bug' ? $('suggestBugMessage') : $('suggestMessage')).focus();
}
function closeSuggestModal() { $('suggestModal').classList.add('hidden'); }
async function submitSuggestForm(e) {
  e.preventDefault();
  const err = $('suggestError');
  err.classList.add('hidden');
  const t = suggestType();
  // Update 70: channel suggestions send a YouTube URL only — the
  // channel-name field was removed. Bug reports have their own
  // description / where / contact inputs (separate IDs from the
  // comment tab, so the two tabs never share a field).
  const payload = {
    type: t,
    website: $('suggestWebsite').value, // honeypot — normally empty
    channel_url: t === 'channel' ? $('suggestChannelUrl').value : '',
    genre: t === 'channel' ? $('suggestGenre').value : '',
    message: t === 'channel' ? $('suggestWhy').value : t === 'bug' ? $('suggestBugMessage').value : $('suggestMessage').value,
    where_happened: t === 'bug' ? $('suggestBugWhere').value : '',
    name: t === 'bug' ? $('suggestBugName').value : t === 'comment' ? $('suggestName').value : '',
    email: t === 'bug' ? $('suggestBugEmail').value : t === 'comment' ? $('suggestEmail').value : '',
  };
  try {
    const r = await fetch('/api/suggest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'could not send the suggestion');
    $('suggestForm').classList.add('hidden');
    $('suggestThanks').classList.remove('hidden');
    $('suggestForm').reset();
  } catch (e2) {
    err.textContent = e2.message || 'could not send the suggestion. Try again';
    err.classList.remove('hidden');
  }
}

// Update 114 (Justin, 2026-12-08): the About box's live channel count
// (Update 79 renderAboutChannelCount, span filled from /api/health) is
// gone with the old "list keeps growing" line — the new line has no
// natural place for a count, and the feed counter still shows it
// elsewhere. Function removed, not left dead.

// Update 79: mobile search is a compact icon in the one-line header;
// tapping it expands the SAME header search field as a dropdown below
// the topbar (same input, suggestions and handlers — no second input).
// Closes on Esc, on tapping outside the topbar, and on navigation.
function toggleMobileSearch(force) {
  const bar = document.querySelector('.topbar');
  if (!bar) return;
  const open = force != null ? force : !bar.classList.contains('search-open');
  bar.classList.toggle('search-open', open);
  const btn = $('searchIconBtn');
  if (btn) btn.setAttribute('aria-expanded', String(open));
  if (open) $('searchInput').focus();
  else hideSuggestions();
}

async function load() {
  // Update 79: the same /api/health payload that feeds the setup banner.
  // (Update 114: it used to also fill the About box's live channel count;
  // that span is gone with the old "list keeps growing" line.)
  fetch('/api/health').then((r) => r.json()).then((h) => { showDbBanner(h); showHealthCounter(); }).catch(() => {}); // Update 111 counter fix: placeholder counter from health, immediately on load
  // Setup banner toggle (Update 78): one bar — clicking it expands /
  // collapses the dropdown listing every reminder. Wired once here, in
  // load(), not in showDbBanner (which re-runs on every About dismiss).
  const bannerToggle = $('dbBannerToggle');
  if (bannerToggle) bannerToggle.onclick = () => {
    const list = $('dbBannerList');
    const willOpen = list.classList.contains('hidden');
    list.classList.toggle('hidden');
    bannerToggle.setAttribute('aria-expanded', String(willOpen));
    const arrow = bannerToggle.querySelector('.db-banner-arrow');
    if (arrow) arrow.textContent = willOpen ? '▴' : '▾';
  };
  // About-page review dismiss (Update 78): manual only — visiting
  // /about never clears it, only this button does.
  const aboutDoneBtn = $('dbBannerAboutDone');
  if (aboutDoneBtn) aboutDoneBtn.onclick = () => {
    try { localStorage.setItem('st_about_reviewed', '1'); } catch (e) { /* private mode — hide for this visit only */ }
    if (lastHealth) showDbBanner(lastHealth);
    else $('dbBannerAbout').classList.add('hidden');
  };
  // GitHub repo privacy dismiss (Update 107): manual only, same pattern
  // as About — the server cannot detect a private repo, only this
  // button clears it.
  const githubDoneBtn = $('dbBannerGithubDone');
  if (githubDoneBtn) githubDoneBtn.onclick = () => {
    try { localStorage.setItem('st_github_private_done', '1'); } catch (e) { /* private mode — hide for this visit only */ }
    if (lastHealth) showDbBanner(lastHealth);
    else $('dbBannerGithub').classList.add('hidden');
  };
  // Backfill reminder dismiss (Update 108, item 14): manual only, same
  // pattern as About/GitHub — the server cannot tell whether the
  // backfill has run, only this button clears it.
  const backfillDoneBtn = $('dbBannerBackfillDone');
  if (backfillDoneBtn) backfillDoneBtn.onclick = () => {
    try { localStorage.setItem('st_backfill_done', '1'); } catch (e) { /* private mode — hide for this visit only */ }
    if (lastHealth) showDbBanner(lastHealth);
    else $('dbBannerBackfill').classList.add('hidden');
  };
  // Shorts never repeat dismiss (Update 109, item 15): manual only, same
  // pattern as About/GitHub/Backfill — the server cannot tell whether
  // the feature is set up, only this button clears it.
  const shortsNoRepeatDoneBtn = $('dbBannerShortsNoRepeatDone');
  if (shortsNoRepeatDoneBtn) shortsNoRepeatDoneBtn.onclick = () => {
    try { localStorage.setItem('st_shorts_norepeat_done', '1'); } catch (e) { /* private mode — hide for this visit only */ }
    if (lastHealth) showDbBanner(lastHealth);
    else $('dbBannerShortsNoRepeat').classList.add('hidden');
  };
  // AdSense cross-reference dismiss (next update, item 16): manual only, same
  // pattern — heading and placement are undecided, only this button clears it.
  const crossRefDoneBtn = $('dbBannerCrossRefDone');
  if (crossRefDoneBtn) crossRefDoneBtn.onclick = () => {
    try { localStorage.setItem('st_crossref_done', '1'); } catch (e) { /* private mode — hide for this visit only */ }
    if (lastHealth) showDbBanner(lastHealth);
    else $('dbBannerCrossRef').classList.add('hidden');
  };
  // Categories from the URL (Update 76): ?genre= / ?genres= on the
  // homepage, so a shared / refreshed filtered view restores its
  // selections — a subcategory slug pre-selects that subcategory (and
  // auto-expands its parent), a parent token ('parent:rc', or the bare
  // id 'rc') pre-selects the whole parent. Parsed BEFORE route() so the
  // first feed page honours them, and before buildFilterPanels so the
  // checkboxes render checked.
  {
    const gp = new URLSearchParams(location.search);
    [...(gp.get('genres') || '').split(','), ...(gp.get('genre') || '').split(',')].map((s) => s.trim()).filter(Boolean).forEach((t) => feedGenres.add(normaliseGenreToken(t)));
    // Update 108 (Adult cut): Adult tokens in a shared / refreshed URL
    // (parent:adult, or an Adult lane) simply match nothing — the lanes
    // are detection-only now and the server hides adult videos always.
    // Unknown tokens are ignored by the feed fetch, so nothing here
    // needs to strip them.
  }
  // Length filter from the URL (?length=...), so a shared / refreshed
  // filtered view restores its ranges (Update 51).
  selectedLengths = parseLengthParam(new URLSearchParams(location.search).get('length'));
  syncLengthChips();
  // Mobile-load fix (2026-12-04): the feed used to AWAIT the full
  // /api/channels response before route() — 3.5MB of JSON plus the
  // server's O(channels×videos) videoCount work — so on mobile a
  // refresh showed no videos at all for ~30s. Now the first feed page
  // loads at once, in parallel with a slim channel list (?slim=1:
  // id/name/handle/subs/lanes only, ~96KB gzipped). The full channel
  // records load in the background afterwards and merge in place
  // (ensureFullChannels), so the Channels tab, watch-page blurbs and
  // featured pick fill in without a reload or a scroll jump.
  const slimPromise = fetch('/api/channels?slim=1').then((r) => r.json()).catch(() => []);
  const p = location.pathname || '';
  if (p.startsWith('/channel/')) {
    // A channel page cannot render without its channel record — the
    // only route that still waits for the FULL list before routing.
    // (Watch pages do not wait: showWatch falls back to /api/video/:id,
    // which returns the full channel record for that one video.)
    try { allChannels = await (await fetch('/api/channels')).json() || []; channelsFullLoaded = true; rebuildChannelIndex(); }
    catch (e) { allChannels = await slimPromise; rebuildChannelIndex(); }
    buildFilterPanels(); buildSuggestGenreOptions(); syncToolbarLabels();
    route();
    return;
  }
  route(); // first feed page loads in parallel with the slim channels fetch
  const slim = await slimPromise;
  if (Array.isArray(slim) && slim.length) { allChannels = slim; rebuildChannelIndex(); } // Update 111 item 20(b): rebuild the channel map on assignment
  buildFilterPanels(); buildSuggestGenreOptions(); syncToolbarLabels();
  refreshStatusLine();
  buildFeatured();
  // Mobile-load fix, Shorts follow-up (2026-12-04): the full-records
  // backfill is ~800KB gzipped. Started at once, it fought the first
  // video / first Short for bandwidth on slow mobile and took ~36s to
  // finish in a throttled test, starving the YouTube embed. Defer it
  // until the browser is idle (or 5s, whichever first) — first paint
  // and first video win the pipe. Anything that actually NEEDS full
  // records (Channels tab, watch/channel pages) still calls
  // ensureFullChannels() directly and does not wait for idle.
  if ('requestIdleCallback' in window) requestIdleCallback(() => ensureFullChannels(), { timeout: 5000 });
  else setTimeout(() => ensureFullChannels(), 5000);
}
// Mobile-load fix (2026-12-04): fetch the full /api/channels records
// once, shared by every caller (load, Channels tab, watch/channel
// pages). Merges full records over the slim ones by channel_id so
// nothing already rendered loses its place.
function ensureFullChannels() {
  if (channelsFullLoaded) return Promise.resolve();
  if (!fullChannelsPromise) {
    fullChannelsPromise = fetch('/api/channels').then((r) => r.json()).then((full) => {
      if (!Array.isArray(full) || !full.length) return;
      const byId = new Map(full.map((c) => [c.channel_id, c]));
      const seenIds = new Set(allChannels.map((c) => c.channel_id)); // Update 111 item 20(c): Set, not .some() per incoming channel
      allChannels = allChannels.map((c) => byId.get(c.channel_id) || c);
      for (const c of full) if (!seenIds.has(c.channel_id)) allChannels.push(c);
      rebuildChannelIndex();
      channelsFullLoaded = true;
      // Update 111 items 20(c)(d): panels are built ONCE from the slim
      // list; on full-merge only update the counts in place.
      if (!filterPanelsBuilt) buildFilterPanels(); else updateFilterPanelCounts();
      buildSuggestGenreOptions(); syncToolbarLabels();
      refreshStatusLine();
      buildFeatured();
    }).catch(() => {});
  }
  return fullChannelsPromise;
}
function refreshStatusLine() {
  const el = $('statusLine');
  if (!el) return;
  // Update 111 counter fix: never no-op silently when feedTotal is 0 —
  // show the health-based placeholder instead (videosLive if the
  // server returns it, else videosCached), so the counter is present
  // from first paint instead of blank until the first feed page lands.
  if (!feedTotal) { showHealthCounter(); return; }
  el.textContent = `${feedTotal} videos · ${allChannels.length} channels · updated ${lastFeedPollAt ? timeAgo(lastFeedPollAt) : 'just now'} · updating in the background`;
}
// Update 111 counter fix: placeholder counter from /api/health,
// rendered IMMEDIATELY on load. Same wording as the real status line
// ("N videos · M channels · updated …"); the real feed total replaces
// it as soon as a feed chunk lands (appendFeedChunk writes the line).
function showHealthCounter() {
  const el = $('statusLine');
  if (!el || !lastHealth) return;
  const n = typeof lastHealth.videosLive === 'number' ? lastHealth.videosLive : lastHealth.videosCached;
  if (typeof n !== 'number') return;
  const chans = typeof lastHealth.channels === 'number' ? lastHealth.channels : allChannels.length;
  el.textContent = `${n} videos${chans ? ' · ' + chans + ' channels' : ''} · updated ${lastHealth.lastPollAt ? timeAgo(lastHealth.lastPollAt) : 'just now'} · updating in the background`;
}
// ---------- Kids shortcut (2026-12-06, Justin) ----------
// Top-bar "Kids" button beside Shorts: one tap filters the main feed
// to kids-only material (exactly the KIDS_LANES list);
// tap again to go back to the full feed. Other filters (subscriber
// caps, length) are left alone — only the category selection changes.
// The choice lives in the URL (?genres=storytelling-kids,kids-music,...) via
// syncFeedGenresUrl, so it is shareable and refresh-safe, and the
// Categories panel checkboxes stay in sync through syncPanelChecks.
function kidsFilterOn() {
  return KIDS_LANES.every((g) => feedGenres.has(g)) && ![...feedGenres].some((g) => !KIDS_LANES.includes(g));
}
function syncKidsNav() {
  const link = $('kidsNavLink');
  if (link) link.classList.toggle('active', kidsFilterOn());
}
function applyKidsFilter() {
  if (kidsFilterOn()) feedGenres.clear();
  else { feedGenres.clear(); KIDS_LANES.forEach((g) => feedGenres.add(g)); }
  syncPanelChecks();
  collapseUnselectedGroups($('genresPanel'));
  syncToolbarLabels();
  syncFeedGenresUrl();
  if (location.pathname !== '/') navigate('/');
  else showSection('feedView');
  resetFeed();
}
// ---------- Graduated shortcut (Update 114, Justin 2026-12-08) ----------
// Top-bar cap button beside Kids: one tap filters the main feed to
// graduated channels only (channels that joined under 500K and have
// since grown past it); tap again for the full feed. Drives the SAME
// feedGraduatedOnly state as the Filters panel checkbox, and the two
// stay in sync in both directions — the checkboxes follow the state
// through syncPanelChecks, the cap follows it through
// syncGraduatedNav (called from syncToolbarLabels, like syncKidsNav).
// Filters compose: Kids on plus cap on means graduated kids channels
// only (kids lanes are just tags in feedGenres; graduated-only is a
// separate flag — both must match). Main feed only: Shorts and search
// keep their own "include graduated" toggles, untouched.
function syncGraduatedNav() {
  const btn = $('graduatedNavBtn');
  if (!btn) return;
  btn.classList.toggle('active', feedGraduatedOnly);
  btn.setAttribute('aria-pressed', String(feedGraduatedOnly));
}
function applyGraduatedFilter() {
  feedGraduatedOnly = !feedGraduatedOnly;
  syncPanelChecks();
  syncToolbarLabels();
  if (location.pathname !== '/') navigate('/');
  else showSection('feedView');
  resetFeed();
}
// ---------- Clean toolbar panels (Update 53 + 57 + 58, regrouped Update 76) ----------
// Categories panel: parent categories with collapsible subcategories.
// See CATEGORIES_TREE below: ONE mapping, on top of the existing data —
// NO channel record is rewritten and NO sub_genre value is changed.
// Parents and subcategories are BOTH directly selectable, each with its
// own checkbox, each counting once toward the Categories button total
// (a parent token counts as 1, a subcategory as 1). A parent token means
// "every subcategory under this parent"; a subcategory token means just
// that lane. Selections are stored as tokens in feedGenres /
// shortsGenres: sub-genre slugs ('rc-drag-cars') and parent tokens
// ('parent:rc'). Cross-listed subcategories (one slug under two
// parents, e.g. 'formula-1' under both Cars and Racing) are the SAME
// token in both places, so picking it in one place checks it in the
// other and it counts once. Subcategories start COLLAPSED — they appear
// only when their parent is expanded, selected, or matched by the panel
// search. Search is word-based (every query word must be a prefix of
// some word in the parent name, subcategory label/slug or
// CATEGORY_ALIASES). A
// matching subcategory shows once under EACH parent it lives under,
// with that parent visible and expanded, so the visitor always sees
// where it lives. Selected rows stay visible during a search; clearing
// the search restores the full collapsed list. The same builder fills
// the homepage panel and the /shorts panel, so both behave identically.
// The server only understands sub-genre slugs: the client expands
// parent tokens to their subcategory slugs (expandGenreTokens) before
// calling /api/videos or /api/shorts, so no server change was needed.
// TEST-MARKER2-START
// Update 76 — parent-category tree. Each parent lists its subcategory
// slugs; a slug may appear under more than one parent (cross-listed —
// see the list below). Slugs with no channels yet (the new full-size car
// lanes from cluster H, plus rc-reviews) are listed anyway with a count
// of 0, so the panel is ready when those channels land — no code change
// needed then. Any sub_genre in channels.json that is in NO parent below
// is NOT dropped: buildCategoryGroups puts it under "Other tags"
// as a standalone top-level entry. New lanes added later therefore
// always show up, even before anyone edits this tree.
//   'cars' (the existing generic lane, 22 channels) lives under Vehicles —
//   it is plainly car content, not a parent of its own.
//   'rc-racing' is NOT a lane: there is no such sub_genre in
//   channels.json. The RC racing lanes are rc-drag-cars and
//   rc-drift-cars; both are cross-listed under RC and Racing.
//   'podcast-true-crime' lives under True Crime ONLY (Update 106 —
//   single best-fit lane; the live test flagged it under both Podcasts
//   and True Crime). The other podcast-* lanes live under Podcasts and,
//   where they genuinely fit, under their topic parent too (Comedy /
//   Gaming / Music / Sports).
//   'local-history-walks' lives under Travel AND History.
//   'retro-gaming-repair' lives under Gaming AND Tech;
//   'vintage-tech-restoration' lives under Tech AND DIY & Home.
//   Update 79 — three new parents: Crafts, Performing Arts, Learning.
//   'bushcraft' is cross-listed under DIY & Home AND Travel; 'drones-fpv'
//   under Tech AND RC. 'paranormal-ghost-hunting' was intentionally
//   unlisted here until Update 114 (Justin, 2026-12-08), when it got
//   its own Paranormal parent.
//   Parent cap (10 subs) is now breached by DIY & Home (15), Travel (15),
//   Vehicles (12) and Tech (11) — see VERIFICATION.md "Update 79".
//   Update 81 — new parent Collecting (pokemon-collecting, coin-collecting,
//   military-collecting, plus vintage-camera-collecting moved in from
//   "Other categories"). 'aquariums' has no fitting parent and is
//   intentionally unlisted, like pets-animals. DIY & Home now 16 (interior-design
//   added); Sports now 10 (sports-general added, at cap); Crafts 8; Food 9.
//   Parent cap flags: DIY & Home (16), Travel (15), Vehicles (12), Tech (11).
//   Update 92 — 16 new lanes merged; Sports now 16 subs (surfing, golf,
//   skiing-snowboarding, horse-riding-equestrian added — Justin-approved
//   despite the cap), DIY & Home 19, Crafts 11, Collecting 6, Food 11,
//   Gaming 10, Science 6, Music 6, Performing Arts 5, Learning 2.
//   'parenting-family-life' was intentionally unlisted here until
//   Update 114 (Justin, 2026-12-08), when it joined the new
//   Lifestyle parent. Golf Sidekick moved
//   from sports-general to golf; Surf Simply, Barefoot Surf and Surfing
//   With Noz moved from sports-general to surfing.
//   Update 94 — three new lanes: 'chess' under Learning, 'metal-detecting'
//   under History, 'engineering' under Science (NOT Tech — Tech is already
//   over the 10-subcategory cap). Resin-printing was NOT created (0 passed);
//   disc-golf was NOT created as a lane — its 6 channels stay in
//   sports-general with empty similar_to (no verified >500K disc-golf
//   anchor exists; JomezPro at ~527K is over the cap).
//   Update 95 merge — two new lanes, both under Sports (Justin-approved
//   despite the cap): 'kayaking-canoeing' (16) and
//   'scuba-diving-freediving' (9). Sports now 18 subs — over the 10-sub
//   cap, nothing trimmed.
//   Update 102 merge (Gemini vetting, Justin-approved 2026-12-05) — six
//   new lanes in the tree: 'mountaineering' under Sports (24 subs now),
//   'linux-computing' + 'pc-home-lab' under Tech (16), 'guitar' under
//   Music (7), 'fabrication' + 'cnc' under Crafts (13). 'video-essay'
//   was intentionally unlisted here until Update 114 (Justin,
//   2026-12-08), when it joined the new Film & TV parent (like
//   documentary). 'content-reviewing'
//   was removed 2026-12-07 by Justin (reaction-video section — slop /
//   lazy content): its 3 channels (Zoology With Will, Spectrum Pulse,
//   Nightmare Movies) were removed from channels.json and its
//   big_creators map entry deleted, so the lane no longer shows.
//   'cnc' starts EMPTY (anchors only, no small channel yet). RTA
//   Fabrication moved blacksmithing-metalwork → fabrication; Jim's Garage,
//   Lawrence Systems, TechHut moved pc-repair → pc-home-lab; Bryony Claire moved
//   documentary → video-essay; Trogly's Guitar Show moved
//   music-production → guitar; diinki moved coding-programming →
//   linux-computing.
const CATEGORIES_TREE = [
  { id: 'art-comics', label: 'Art & Comics', subs: ['art-design', 'independent-comics', 'photography'] },
  // Motorcycles moved here 2026-12-04 (Justin — was a live lane with no
  // parent, not in the tree at all). Vehicles now has 14 subs, over the
  // 10-sub guideline — flagged, not trimmed.
  { id: 'cars', label: 'Vehicles', subs: ['cars', 'car-reviews', 'formula-1', 'drag-racing', 'classic-cars', 'car-restoration', 'car-modifications', 'car-detailing', 'circle-track-stock-car', 'rally-racing', 'car-drifting', 'aviation-planes', 'car-repair', 'motorcycles', 'ev-conversions'] },
  { id: 'comedy', label: 'Comedy', subs: ['comedy-sketch', 'stand-up-comedy', 'podcast-stand-up', 'podcast-comedy-conversational', 'podcast-comedy-interview', 'improv-comedy'] },
  { id: 'collecting', label: 'Collecting', subs: ['pokemon-collecting', 'coin-collecting', 'military-collecting', 'vintage-camera-collecting', 'sneaker-collecting', 'vinyl-collecting', 'sports-cards-collecting', 'antiques-collecting'] },
  { id: 'crafts', label: 'Crafts', subs: ['knitting-crochet', 'woodworking', 'blacksmithing-metalwork', 'pottery-ceramics', 'sewing-quilting', 'lego-brick-building', 'glassblowing', 'leatherworking', 'candle-soap-making', 'arts-crafts', 'jewelry-making', 'fabrication', 'cnc'] },
  { id: 'diy-home', label: 'DIY & Home', subs: ['diy-cabin-builds', 'diy-home', 'gardening', 'community-gardening', 'farm-life', 'beekeeping', 'aquaponics', 'off-grid-living', 'tiny-house-living', 'container-homes', 'diesel-heaters', 'traditional-boat-building', 'model-railroad', 'vintage-tech-restoration', 'bushcraft', 'interior-design', 'home-cleaning-tidying', 'bonsai', 'home-repair', 'lock-picking'] },
  { id: 'food', label: 'Food', subs: ['cooking-bbq-griddle', 'cooking-home-recipes', 'cooking-outdoor-fire', 'cooking-weeknight-budget', 'food-review', 'foraging', 'specialty-coffee', 'cocktails-bartending', 'baking', 'homebrewing', 'tea-culture'] },
  { id: 'fitness', label: 'Fitness', subs: ['yoga', 'calisthenics', 'fitness-health', 'pilates', 'powerlifting-strength'] },
  // Chess moved here from Learning 2026-12-04 (Justin — chess is a game, not a
  // study lane). Gaming now has 11 subs, over the 10-sub guideline — flagged, not trimmed.
  { id: 'gaming', label: 'Gaming', subs: ['gaming-indie-reviews', 'gaming-variety-retro', 'retro-gaming-repair', 'board-game-deep-dives', 'chess', 'podcast-gaming-pokemon', 'pc-gaming', 'sim-racing', 'fortnite', 'speedcubing', 'speedrunning', 'minecraft', 'tabletop-rpg'] },
  { id: 'history', label: 'History', subs: ['history-ancient-civilisations', 'history-general', 'history-medieval-castles', 'history-ww2-relic-hunting', 'local-history-walks', 'mythology-folklore', 'metal-detecting', 'genealogy-family-history', 'maritime-history', 'archaeology-fieldwork'] },
  // Kids parent reorg 2026-12-06 (Justin): generic 'kids' lane retired,
  // general 'storytelling' moved out to its own parent below — it is adult
  // material (horror, true crime) and must never sit under Kids.
  // Update 106 (2026-12-07): 28 kids lanes; kids-education retired
  // (Starfall → kids-reading, Paisley's Corner → kids-math).
  { id: 'kids', label: 'Kids', subs: ['storytelling-kids', 'kids-seasonal', 'kids-shows', 'kids-music', 'kids-science', 'kids-crafts', 'kids-animals', 'kids-vehicles', 'kids-movement', 'kids-math', 'kids-reading', 'kids-cooking', 'kids-dinosaurs', 'kids-history', 'kids-building', 'kids-bedtime', 'kids-space', 'kids-coding', 'kids-emotions', 'kids-health', 'kids-superheroes', 'kids-magic', 'kids-comedy', 'kids-colors-shapes', 'kids-action', 'kids-puzzles', 'kids-other', 'kids-gaming'] },
  { id: 'storytelling', label: 'Storytelling', subs: ['storytelling'] },
  { id: 'learning', label: 'Learning', subs: ['language-learning', 'study-productivity', 'education'] },
  { id: 'music', label: 'Music', subs: ['music-celtic-relaxation', 'music-chill-curation', 'music-indie-artist', 'music-production', 'podcast-music-interview-collector', 'djing-mixing', 'guitar', 'bass', 'piano'] },
  { id: 'podcasts', label: 'Podcasts', subs: ['podcast-comedy-conversational', 'podcast-comedy-interview', 'podcast-gaming-pokemon', 'podcast-interview', 'podcast-music-interview-collector', 'podcast-sports-nfl-team-fan', 'podcast-stand-up', 'podcast-history', 'podcast-science', 'podcast-books-literature'] },
  { id: 'performing-arts', label: 'Performing Arts', subs: ['magic-card-tricks', 'dance', 'cosplay', 'asmr', 'theatre-stage'] },
  { id: 'pranks', label: 'Pranks', subs: ['prank-bushman', 'prank-challenge', 'prank-public'] },
  { id: 'racing', label: 'Racing', subs: ['formula-1', 'drag-racing', 'rally-racing', 'circle-track-stock-car', 'car-drifting', 'rc-drag-cars', 'rc-drift-cars', 'sports-track-field'] },
  { id: 'rc', label: 'RC', subs: ['rc-bashing', 'rc-crawling', 'rc-drag-cars', 'rc-drift-cars', 'rc-modifications', 'rc-reviews', 'rc-unboxing', 'drones-fpv', 'rc-planes'] },
  { id: 'science', label: 'Science', subs: ['science-marine-biology', 'science-space-physics', 'rockhounding-geology', 'astrophotography', 'storm-chasing-weather', 'birdwatching', 'engineering', 'paleontology-dinosaurs', 'psychology-neuroscience'] },
  // Nature parent created Update 109 (2026-12-07, Justin 2026-12-07
  // ~17:05 CST): wild nature only — pet-keeping/husbandry stays put,
  // reef-tank hobby channels stay in Pets & Animals. 49 live channels
  // moved here at the merge (birdwatching 6, ocean-marine 17,
  // paleontology 20, wildlife 2, wildlife-photography 4) + 12 new
  // nature-lane passes. nature-paleontology under Nature is Justin's
  // call at the flags review (held, not decided).
  { id: 'nature', label: 'Nature', subs: ['nature-wildlife', 'nature-birdwatching', 'nature-ocean-marine', 'nature-paleontology', 'nature-wildlife-photography'] },
  { id: 'sports', label: 'Sports', subs: ['sports-basketball-1v1', 'sports-track-field', 'podcast-sports-nfl-team-fan', 'fishing', 'cycling', 'skateboarding', 'climbing-bouldering', 'martial-arts', 'hunting', 'sports-general', 'trail-running', 'archery', 'surfing', 'golf', 'skiing-snowboarding', 'horse-riding-equestrian', 'kayaking-canoeing', 'scuba-diving-freediving', 'soccer-football', 'road-running-marathon', 'ice-hockey', 'baseball', 'parkour-freerunning', 'mountaineering'] },
  { id: 'tech', label: 'Tech', subs: ['tech-ai-education', 'tech-electronics-maker', 'tech-gadgets', 'unboxing-tech', 'vintage-tech-restoration', 'retro-gaming-repair', '3d-printing', 'coding-programming', 'drones-fpv', 'watches', 'horology', 'tech-repair', 'pc-repair', 'pc-reviews', '3d-modelling-blender', 'linux-computing', 'pc-home-lab'] },
  { id: 'travel', label: 'Travel', subs: ['travel-europe-city-guides', 'travel-vlog', 'travel-walking-tours', 'solo-travel', 'living-abroad', 'van-life', 'overlanding', 'neurodivergent-travel', 'local-history-walks', 'urban-exploration', 'bushcraft', 'prepping', 'sailing', 'camping', 'rv-living'] },
  { id: 'pets', label: 'Pets', subs: ['aquariums', 'pets-animals', 'dog-training', 'cat-care', 'bird-keeping', 'reptile-keeping', 'veterinary-life'] },
  { id: 'crypto', label: 'Crypto', subs: ['crypto-news', 'crypto-gaming'] },
  // Business & Money created Update 100 (2026-12-05): finance-business was
  // a live lane with no parent; entrepreneurship-side-hustles is its sibling.
  // Bullion added 2026-12-05 (Justin): sub-lane under Business & Money, NOT
  // a standalone parent — precious-metals investing, tied to finance.
  // First member: Spegtacular (bullion primary, coin-collecting secondary — Justin, 2026-12-05: majority of his content is bullion/stacking).
  { id: 'business-money', label: 'Business & Money', subs: ['finance-business', 'entrepreneurship-side-hustles', 'bullion'] },
  { id: 'true-crime', label: 'True Crime', subs: ['true-crime-behavioural-analysis', 'true-crime-contemporary-reporting', 'true-crime-documentary', 'true-crime-interrogation', 'true-crime-long-form-investigation', 'true-crime-long-form-legal', 'true-crime-missing-persons', 'police-bodycam', 'podcast-true-crime'] },
  // Update 108 (Adult section CUT, Justin 2026-12-07): the Adult parent
  // is gone — no Adult category, no age gate. The four adult lanes
  // (cannabis, smoking-vaping, gambling-casino, psychoactive-drugs)
  // remain in the CLASSIFIER only (video-classify.js / video-vocab.json
  // + CATEGORY_ALIASES below), as the detection list the server uses
  // to HIDE adult videos from everywhere. They are not selectable
  // here, so no visitor can pick them and no Adult view exists.
  // Update 114 (Justin, 2026-12-08 — no more "Other"): the 12 lanes
  // that used to sit under "Other categories" finally have real homes.
  // education joins Learning; film-tv-animation, documentary, drama
  // and video-essay form a new Film & TV parent; beauty-fashion,
  // minimalist-living, parenting-family-life and vlog form a new
  // Lifestyle parent; challenges-entertainment gets a new
  // Entertainment parent; news gets a new News parent; and
  // paranormal-ghost-hunting gets a new Paranormal parent. No lane
  // in channels.json is left without a parent now.
  // The video-level 'other' bucket still exists in the classifier
  // (video-classify.js returns ['other'] when nothing matches), but
  // it is NOT in this tree any more, so no visitor can pick it in a
  // panel — Justin can still review unclassified videos directly at
  // /?genre=other, which the server still matches (expandGenreSet
  // passes the token through; videos match on videoGenres).
  { id: 'film-tv', label: 'Film & TV', subs: ['film-tv-animation', 'documentary', 'drama', 'video-essay'] },
  { id: 'lifestyle', label: 'Lifestyle', subs: ['beauty-fashion', 'minimalist-living', 'parenting-family-life', 'vlog'] },
  { id: 'entertainment', label: 'Entertainment', subs: ['challenges-entertainment'] },
  { id: 'news', label: 'News', subs: ['news'] },
  { id: 'paranormal', label: 'Paranormal', subs: ['paranormal-ghost-hunting'] },
];
// Search synonyms AND classifier vocabulary (Update 107): extra words
// a visitor might type that do not appear in the label or slug — they
// make the panel search find the lane — AND the words video-classify.js
// matches a video's title + description against to place the video in
// its proper category (see src/video-vocab.json, generated from this
// map by generate-video-vocab.js). Adding an alias therefore changes
// BOTH panel search and video classification: keep entries topical.
// The big one is "racing": every racing lane carries it as an alias, so
// searching "racing" surfaces Racing itself plus car racing, drag
// racing, RC drag/drift racing, rally, stock-car, drifting and track.
const CATEGORY_ALIASES = {
  // Update 108 (item 11, Justin — video-level adult detection): the
  // adult lanes finally get alias words. Precision matters more than
  // recall here — a false adult classification hides an innocent video
  // from the whole site — so the words are chosen so that a SINGLE bare
  // word only flags via the Rule 10 strong-word list in
  // video-classify.js, while ambiguous words (weed, smoking, drugs,
  // casino, poker, cocaine...) need a phrase hit or a score of 5+.
  // Adjacent pairs below are deliberate phrases: 'smoking weed',
  // 'smoking cigarette', 'magic mushrooms', 'getting high',
  // 'smoking meth'. Do NOT add 'pot' (cookware), 'hemp'/'cbd'
  // (cooking), 'high' alone is bar-protected, or 'weed' next to a
  // gardening word. See video-classify.js Rule 10 + the accuracy
  // battery in src/fragments/update108-adult-accuracy.js.
  'cannabis': 'cannabis marijuana thc smoking weed edibles',
  'smoking-vaping': 'vaping tobacco nicotine cigar hookah smoking cigarette',
  'gambling-casino': 'gambling casino poker blackjack roulette slots jackpot sports betting baccarat craps',
  'psychoactive-drugs': 'cocaine heroin meth psilocybin mdma lsd shrooms magic mushrooms microdosing getting high smoking meth',
  'rc-drag-cars': 'racing rc racing', 'rc-drift-cars': 'racing rc racing drifting',
  'rc-crawling': 'rock crawling off road', 'rc-unboxing': 'unboxing', 'rc-modifications': 'mods upgrades',
  'rc-planes': 'rc planes remote control aircraft',
  'formula-1': 'racing motorsport f1 formula one', 'drag-racing': 'racing car', 'rally-racing': 'racing car',
  'circle-track-stock-car': 'racing car nascar stock car', 'car-drifting': 'racing drifting',
  'car-reviews': 'car review', 'car-modifications': 'mods tuning', 'car-detailing': 'cleaning',
  'classic-cars': 'vintage old cars', 'car-restoration': 'restoring classic', 'cars': 'automobile vehicle',
  'sports-track-field': 'racing running athletics sprints', 'sports-basketball-1v1': 'basketball',
  'podcast-true-crime': 'true crime', 'true-crime-behavioural-analysis': 'psychology criminal',
  'true-crime-missing-persons': 'missing', 'police-bodycam': 'police law enforcement',
  'retro-gaming-repair': 'repair fix', 'vintage-tech-restoration': 'repair restoration retro',
  'unboxing-tech': 'unboxing', 'model-railroad': 'trains model trains',
  'traditional-boat-building': 'boats wooden boat', 'film-tv-animation': 'movies tv shows television',
  'documentary': 'documentaries', 'storytelling-kids': 'children stories bedtime',
  'kids-seasonal': 'halloween christmas easter holiday seasonal',
  'kids-shows': 'kids show cartoon series', 'kids-music': 'nursery rhymes sing-along songs',
  'kids-science': 'science experiments kids', 'kids-crafts': 'drawing art crafts kids',
  // Update 106 kids lanes (2026-12-07): search keywords for the 22 new lanes.
  'kids-animals': 'animals wildlife pets nature ocean bugs donkey cow pig sheep goat duck chick chicken', 'kids-vehicles': 'trains trucks vehicles cars planes construction tractor tractors',
  'kids-movement': 'dance yoga movement sports exercise', 'kids-math': 'counting numbers maths math',
  'kids-reading': 'reading phonics letters spelling', 'kids-cooking': 'cooking baking recipes kitchen',
  // Update 107 (2026-12-07): aliases added where the classifier's first
  // live test showed a lane scoring 0 for its own channels' videos —
  // music-production and tech-gadgets had no alias words at all, so
  // their videos fell through to unrelated lanes on one stray word.
  'music-production': 'song songs audio mixing mastering vocals studio recording producer beat beats plugin plugins daw pop bass interface hip hop',
  'travel-vlog': 'trip journey holiday vacation adventure explore flight hotel',
  'tech-gadgets': 'smart assistant automation gadgets device devices',
  'history-general': 'historical ancient medieval war',
  'cooking-home-recipes': 'chicken rice curry noodles fish beef pork bread cake pie pasta soup salad egg eggs breakfast',
  'kids-dinosaurs': 'dinosaurs dino fossils', 'kids-history': 'history geography cultures',
  'kids-building': 'building lego blocks making engineering', 'kids-bedtime': 'bedtime lullabies sleep calm',
  'kids-space': 'space planets astronauts astronomy rockets', 'kids-coding': 'coding programming code computer scratch',
  'kids-emotions': 'feelings emotions social emotional kindness', 'kids-health': 'health bodies doctors hygiene habits',
  'kids-superheroes': 'superheroes superhero heroes', 'kids-magic': 'magic tricks magician',
  'kids-comedy': 'comedy funny jokes laughing', 'kids-colors-shapes': 'colors colours shapes',
  'kids-action': 'action adventure heroes cartoons', 'kids-puzzles': 'puzzles riddles brain games quiz',
  // Update 109 (2026-12-07): Nature parent + bass, horology, piano lanes.
  'nature-wildlife': 'wildlife animals nature safari', 'nature-birdwatching': 'birdwatching birds bird', 'nature-ocean-marine': 'ocean marine sea wildlife', 'nature-paleontology': 'paleontology fossils dinosaurs prehistoric', 'nature-wildlife-photography': 'wildlife photography nature photos',
  'bass': 'bass guitar', 'horology': 'watches clocks watchmaking restoration', 'piano': 'piano keys keyboard',
  'kids-other': 'kids other', 'kids-gaming': 'gaming minecraft roblox games',
  'storytelling': 'stories', 'minimalist-living': 'minimalism simple living',
  'tiny-house-living': 'tiny home small house', 'container-homes': 'shipping container home sea can', 'off-grid-living': 'homestead self sufficient',
  // Update 79 new lanes (search-only synonyms):
  'knitting-crochet': 'knit knitting yarn crochet', 'woodworking': 'wood carpentry furniture making build workshop drawer drawers cabinet pallet pallets scrap',
  'blacksmithing-metalwork': 'forge forging smithing metalwork', 'pottery-ceramics': 'clay ceramics wheel throwing',
  'sewing-quilting': 'sew sewing quilt fabric', 'lego-brick-building': 'lego bricks afol building blocks',
  'fishing': 'fish angling fly fishing bass saltwater ice fishing sight trout salmon', 'bushcraft': 'wilderness shelter firecraft campcraft',
  'prepping': 'prepping preparedness emergency survivalist', 'sailing': 'sailboat sailing boats yachts',
  'aviation-planes': 'airplane aircraft flying pilot aviation airline airlines airport airports', 'cycling': 'bike bicycle bicycling',
  'skateboarding': 'skateboard skating', 'climbing-bouldering': 'rock climbing bouldering',
  'martial-arts': 'karate judo taekwondo bjj self defence', 'hunting': 'deer waterfowl bow rifle big game',
  'camping': 'tent campground car camping', 'cocktails-bartending': 'drinks mixology bartender cocktail',
  'mythology-folklore': 'myths gods legends folklore', 'language-learning': 'spanish french languages duolingo',
  'magic-card-tricks': 'magic magician card tricks', 'dance': 'dancing choreography ballet hip hop',
  'cosplay': 'costume anime comic con dress up', 'asmr': 'whisper relaxing sleep tingles',
  'paranormal-ghost-hunting': 'ghosts haunted paranormal spirits', '3d-printing': '3d printer filament maker',
  'coding-programming': 'programming code software developer', 'drones-fpv': 'drone quadcopter fpv uav',
  'watches': 'watch luxury timepiece horology', 'tech-repair': 'repair fix phone laptop appliance',
  'photography': 'photo camera portrait landscape',
  'farm-life': 'homestead farming', 'community-gardening': 'garden allotment',
  'gardening': 'garden plants', 'urban-exploration': 'urbex abandoned places',
  'local-history-walks': 'walking tours history', 'travel-walking-tours': 'walking tours',
  'neurodivergent-travel': 'accessible travel', 'tech-ai-education': 'artificial intelligence ai',
  'tech-electronics-maker': 'electronics maker diy circuits', 'music-celtic-relaxation': 'relaxing celtic',
  'music-chill-curation': 'lofi chill relaxing', 'comedy-sketch': 'sketch funny',
  'stand-up-comedy': 'standup comedian', 'podcast-stand-up': 'standup comedian',
  'specialty-coffee': 'coffee', 'diesel-heaters': 'heater heating',
  'aquaponics': 'fish farming hydroponics', 'beekeeping': 'bees honey',
  'foraging': 'mushrooms wild food', 'news': 'current affairs',
  'finance-business': 'money investing business', 'fitness-health': 'workout exercise health gym',
  'beauty-fashion': 'makeup skincare style', 'pets-animals': 'dogs cats animals wildlife',
  'education': 'learning school', 'vlog': 'daily life', 'challenges-entertainment': 'challenge',
  'board-game-deep-dives': 'board games tabletop', 'art-design': 'art illustration painting',
  'independent-comics': 'comics graphic novels', 'history-ww2-relic-hunting': 'world war 2 metal detecting submarine submarines convoy raider raiders',
  'history-medieval-castles': 'medieval castles knights', 'history-ancient-civilisations': 'ancient history archaeology',
  'science-space-physics': 'space astronomy physics universe experiment experiments telescope mirror lens optics wave waves light electron photon photonic quantum optical simulation', 'science-marine-biology': 'ocean sea marine shark whale dolphin coral reef turtle',
  'vintage-camera-collecting': 'cameras photography film cameras', 'cooking-bbq-griddle': 'barbecue grilling',
  // Update 81 new lanes (search-only synonyms):
  'interior-design': 'interior decorating home decor room makeover styling',
  'aquariums': 'aquarium fish tank planted tank reef aquascaping fishkeeping',
  'glassblowing': 'glass blowing lampworking flameworking glass art',
  'leatherworking': 'leather craft leathercraft wallets bags tooling',
  'baking': 'bake bread sourdough cakes pastries desserts cookie cookies brownie brownies shortbread',
  'sports-general': 'surfing soccer football golf tennis volleyball baseball snowboard ski parkour sports disc',
  'pokemon-collecting': 'pokemon cards tcg pack openings grading',
  'coin-collecting': 'coins numismatics coin roll hunting rare coins',
  'bullion': 'silver gold precious metals stacking investing',
  'military-collecting': 'militaria uniforms medals helmets military antiques',
  'cooking-outdoor-fire': 'campfire cooking', 'cooking-weeknight-budget': 'budget meals cheap',
  'food-review': 'food restaurant eating', 'solo-travel': 'travelling alone',
  'living-abroad': 'slow travelling expat living abroad', 'travel-europe-city-guides': 'europe cities',
  'drama': 'drama series',
  // Update 88 new lanes (search-only synonyms):
  'yoga': 'yoga yoga instruction yoga classes yoga practice vinyasa yin yoga beginner yoga yoga flow power yoga restorative yoga',
  'trail-running': 'trail running ultrarunning ultra running mountain running skyrace skyrunning FKT ultra-trail',
  'calisthenics': 'bodyweight training street workout pull-ups handstands planche front lever muscle-ups',
  'rv-living': 'rv living motorhome fifth wheel travel trailer full-time rving camper',
  'archery': 'bow arrow archery target traditional recurve compound',
  'bonsai': 'bonsai tree miniature tree pruning',
  'candle-soap-making': 'candle candles soap soapmaking handmade candles',
  'home-cleaning-tidying': 'cleaning tidy declutter organise organising housework',
  'home-repair': 'home repair fix diy repairs maintenance',
  'homebrewing': 'homebrew beer brewing mead cider home brew',
  'rockhounding-geology': 'rockhounding rocks crystals gems geology minerals',
  'astrophotography': 'astrophotography astronomy telescope deep sky nebula galaxy',
  'storm-chasing-weather': 'storm chasing tornado hurricane weather chaser severe',
  'pc-gaming': 'pc computer gaming games steam',
  'pc-repair': 'pc computer repair fix hardware',
  'pc-reviews': 'pc computer reviews hardware gpu cpu benchmark',
  'sim-racing': 'sim racing simulator race driving wheel',
  'car-repair': 'car repair mechanic fix auto',
  'arts-crafts': 'arts crafts handmade craft diy art',
  'crypto-news': 'cryptocurrency bitcoin ethereum altcoin market news',
  'crypto-gaming': 'web3 play to earn p2e nft games blockchain games gamefi',
  'fortnite': 'fortnite battle royale epic games',
  'dog-training': 'dog training puppy obedience',
  'cat-care': 'cat cats kitten care',
  'bird-keeping': 'pet birds parrots parakeet budgie cockatiel conure',
  // Update 92 new lanes (search-only synonyms):
  'birdwatching': 'birdwatching birding bird watchers field birds ornithology bird identification bird calls warblers raptors shorebirds listing twitching',
  'djing-mixing': 'dj disc jockey mixing turntable djing',
  'golf': 'golf golfer pga',
  'horse-riding-equestrian': 'horse riding equestrian horses show jumping dressage eventing hunter jumper trail riding horsemanship horse training pony riding',
  'jewelry-making': 'jewellery jewelry beads beading wire wrapping',
  'lock-picking': 'lockpicking locks picking',
  'parenting-family-life': 'parenting family mum mom dad kids babies',
  'skiing-snowboarding': 'ski snowboard winter skiing snowboarding',
  'sneaker-collecting': 'sneakers trainers shoes collecting',
  'speedcubing': 'rubiks cube cubing speedcube',
  'speedrunning': 'speedrun speedrunning world record glitch',
  'study-productivity': 'study productivity focus revision studying',
  'surfing': 'surf surfboard waves surfer',
  'tea-culture': 'tea matcha teapot gongfu',
  'theatre-stage': 'theatre theater stage acting musical broadway',
  'vinyl-collecting': 'vinyl records lp record collecting',
  'reptile-keeping': 'reptiles snakes lizards geckos terrarium',
  // Update 100 new lanes (search-only synonyms):
  'minecraft': 'minecraft mojang blocks crafting redstone',
  'pilates': 'pilates reformer mat pilates',
  'soccer-football': 'soccer football futbol premier league',
  'tabletop-rpg': 'dnd dungeons dragons rpg tabletop',
  'paleontology-dinosaurs': 'dinosaurs fossils paleontology prehistoric',
  'psychology-neuroscience': 'psychology neuroscience brain mental health',
  'sports-cards-collecting': 'sports cards trading cards baseball cards',
  'antiques-collecting': 'antiques vintage picking thrift appraisal',
  'powerlifting-strength': 'powerlifting strength training squat bench deadlift',
  'road-running-marathon': 'running marathon road running jogging',
  'genealogy-family-history': 'genealogy family history ancestry dna',
  'maritime-history': 'maritime ships naval sailing history',
  'archaeology-fieldwork': 'archaeology dig excavation fieldwork cave caves',
  'ev-conversions': 'electric vehicle conversion ev swap',
  'podcast-history': 'history podcast',
  'podcast-science': 'science podcast',
  'podcast-books-literature': 'books podcast literature reading',
  'ice-hockey': 'hockey ice hockey nhl',
  'improv-comedy': 'improv improvisation comedy',
  'baseball': 'baseball mlb',
  '3d-modelling-blender': 'blender 3d modelling',
  'entrepreneurship-side-hustles': 'entrepreneur side hustle business startup',
  'veterinary-life': 'veterinary vet animals',
  'parkour-freerunning': 'parkour freerunning',
  // Update 102 new lanes (search-only synonyms):
  'mountaineering': 'mountaineering mountain climbing alpinism',
  'linux-computing': 'linux ubuntu debian',
  'pc-home-lab': 'homelab home lab server nas self hosting',
  'guitar': 'guitar lessons gear',
  'fabrication': 'fabrication metal fabrication machining',
  'cnc': 'cnc machining mill lathe',
  'video-essay': 'video essay essays',
};
// Parent-name synonyms, also search-only: e.g. "motorsport" finds the
// Racing parent and everything under it; "remote control" finds RC.
const PARENT_ALIASES = {
  rc: 'remote control', cars: 'automobile auto', racing: 'race races motorsport',
  'diy-home': 'do it yourself home improvement', travel: 'trips holidays vacation',
  food: 'recipes eating', tech: 'technology gadgets', science: 'space',
  history: 'past', gaming: 'games video games', music: 'songs',
  comedy: 'funny humour humor', sports: 'athletics', pranks: 'prank funny',
  'kids': 'children stories', 'storytelling': 'stories', 'art-comics': 'art comics',
  podcasts: 'audio shows', 'true-crime': 'crime',
  collecting: 'collectors collections hobby',
  pets: 'pets animals dogs cats birds reptiles',
  crypto: 'cryptocurrency bitcoin web3',
  crafts: 'craft handmade making', 'performing-arts': 'performance stage theatre',
  fitness: 'fitness workout exercise health gym',
  learning: 'education study school languages',
  'business-money': 'business money finance investing',
  // Update 114: search words for the new parents.
  'film-tv': 'movies television tv films', lifestyle: 'living life home family',
  entertainment: 'entertainment fun', news: 'current events headlines',
  paranormal: 'ghosts haunted supernatural mystery',
};
const parentToken = (id) => 'parent:' + id;
// Parent-select-all (2026-12-04, Justin): checking a parent selects ALL
// its subcategories, and any subcategory can then be deselected
// individually. The set still stores the parent token (counted as 1)
// while the whole parent is selected; deselecting one subcategory
// expands the parent token into explicit tokens for all its OTHER
// subcategories, so the deselected one stays out. Checking a parent
// again collapses its explicit subcategories back into the token.
function parentSubs(pid) {
  const parent = CATEGORIES_TREE.find((x) => x.id === pid);
  return parent ? [...parent.subs] : [];
}
function coveringParentIds(genresSet, sub) {
  return subGenreParents(sub).filter((pid) => genresSet.has(parentToken(pid)));
}
function expandParentToken(genresSet, pid, exceptSub) {
  genresSet.delete(parentToken(pid));
  for (const sub of parentSubs(pid)) if (sub !== exceptSub) genresSet.add(sub);
}
// All sub-genre slugs the tree knows (including the 0-channel ones).
const ALL_TREE_SUBS = new Set(CATEGORIES_TREE.flatMap((p) => p.subs));
// parentIdOfToken: the parent id for a token, or null. 'parent:rc' and the
// bare id 'rc' both mean the RC parent — EXCEPT 'cars', which is both a
// parent id and the generic 'cars' sub-genre slug: as a bare token it
// means the lane, never the parent (the parent needs 'parent:cars').
function parentIdOfToken(t) {
  if (typeof t !== 'string' || !t) return null;
  if (t.startsWith('parent:')) {
    const id = t.slice('parent:'.length);
    return CATEGORIES_TREE.some((p) => p.id === id) ? id : null;
  }
  if (ALL_TREE_SUBS.has(t)) return null;
  return CATEGORIES_TREE.some((p) => p.id === t) ? t : null;
}
// normaliseGenreToken: turn a raw URL / stored token into the canonical
// form — bare parent ids become 'parent:<id>', sub-genre slugs and
// unknown values (e.g. a broad genre like 'Documentary', which the
// server matches) pass through unchanged.
function normaliseGenreToken(t) {
  const pid = parentIdOfToken(t);
  return pid && t === pid ? parentToken(pid) : t;
}
// subGenreParents: every parent id a subcategory lives under
// (cross-listed lanes return two or more). [] for standalone lanes.
function subGenreParents(slug) {
  return CATEGORIES_TREE.filter((p) => p.subs.includes(slug)).map((p) => p.id);
}
// Multi-tag (Update 79, reworded Update 114, Justin 2026-12-08): every
// tag a channel belongs to — primary sub_genre + secondary_sub_genre +
// additional_sub_genres (array, third tag). A channel carries a second
// or third tag ONLY when that tag fits the majority of the channel's
// content. Client mirror of the server's channelSubGenres(); keep the
// two in sync.
// Group the live channels under the tree: parents alphabetical, each
// subcategory with its channel count (a multi-listed channel counts
// toward EACH of its tags, so the count matches what the filter
// returns; a 0 count means the tag is in the tree but has no channels
// yet). Lanes in channels.json that fit NO parent become standalone
// top-level entries under "Other tags", so nothing is ever hidden.
function allSubGenres(ch) {
  if (!ch) return [];
  const out = [];
  for (const g of [ch.sub_genre, ch.secondary_sub_genre, ...(ch.additional_sub_genres || [])]) {
    if (g && !out.includes(g)) out.push(g);
  }
  return out;
}
// " · also: Second Lane, Third Lane" for channel/watch/shorts meta lines.
function alsoLanesHtml(ch) {
  const extra = allSubGenres(ch).slice(1);
  return extra.length ? ' · also: ' + extra.map((g) => escapeHtml(subLabel(g))).join(', ') : '';
}
function buildCategoryGroups(channels) {
  const counts = new Map();
  for (const c of channels || []) for (const g of allSubGenres(c)) counts.set(g, (counts.get(g) || 0) + 1);
  const groups = CATEGORIES_TREE.map((p) => ({
    id: p.id, label: p.label,
    subs: [...p.subs].sort((a, b) => a.localeCompare(b)).map((v) => ({ value: v, label: subLabel(v), count: counts.get(v) || 0 })),
  })).sort((a, b) => a.label.localeCompare(b.label));
  const standalone = [...counts.keys()].filter((v) => !ALL_TREE_SUBS.has(v)).sort().map((v) => ({ value: v, label: subLabel(v), count: counts.get(v) }));
  if (standalone.length) groups.push({ id: null, label: 'Other tags', standalone: true, subs: standalone });
  return groups;
}
// Expand a token set to plain sub-genre slugs for the server, which
// only understands slugs: a parent token becomes all its subcategory
// slugs, a subcategory slug passes through, and anything unknown (a
// broad genre) passes through for the server to match. Deduplicated, so
// selecting both Racing and RC never double-counts a cross-listed lane.
function expandGenreTokens(genresSet) {
  const out = new Set();
  for (const t of genresSet || []) {
    const pid = parentIdOfToken(t);
    if (pid) {
      const parent = CATEGORIES_TREE.find((p) => p.id === pid);
      if (parent) parent.subs.forEach((s) => out.add(s));
      continue;
    }
    out.add(t);
  }
  return [...out];
}
// Human label for one token: parent label for a parent token, the
// sub-genre label otherwise (used e.g. for the /shorts end state).
function genreTokenLabel(token) {
  const pid = parentIdOfToken(token);
  if (pid) return (CATEGORIES_TREE.find((p) => p.id === pid) || {}).label || token;
  return subLabel(token);
}
// A channel matches a selected token set via ANY of its lanes
// (primary, secondary or additional — Update 79), either directly or
// through a selected parent of that lane.
function channelMatchesGenres(ch, genresSet) {
  if (!genresSet || !genresSet.size) return true;
  const subs = allSubGenres(ch);
  for (const s of subs) {
    if (genresSet.has(s)) return true;
    for (const pid of subGenreParents(s)) if (genresSet.has(parentToken(pid))) return true;
  }
  return false;
}
// A VIDEO matches a selected token set via its classified lane
// (Update 107, Justin 2026-12-07): the video's own videoGenres, either
// directly or through a selected parent of that lane. Update 108
// (Adult cut): there is no Adult-parent special case any more — an
// adult video never matches a genre set.
// Channel search and the channel filter list keep channelMatchesGenres
// above — unchanged.
// NOTE: the video's lane is exactly one (its best-scoring lane, or
// 'other'); a video shows under its classified lane and that lane's
// parent(s), never under its channel's lane unless that is also the
// classified lane.
// Update 108: the old (v.genres || []) fallback is GONE here too (same
// reason as server.js videoMatchesGenreSet — the channel's broad genre
// names collide with lane slugs, so a video matched its channel's
// broad genres in addition to its own lane and per-lane counts summed
// past the feed total). Videos match on videoGenres only.
function videoMatchesGenres(v, genresSet) {
  if (!genresSet || !genresSet.size) return true;
  const vg = v.videoGenres || [];
  for (const g of vg) {
    if (genresSet.has(g)) return true;
    for (const pid of subGenreParents(g)) if (genresSet.has(parentToken(pid))) return true;
  }
  // Update 108 (Adult cut): no Adult-parent special case any more — an
  // adult video never matches a genre set, and the server excludes
  // adult videos before this matcher ever sees them.
  return false;
}
// TEST-MARKER2-END
// The panel's token set: the homepage panel uses feedGenres, the
// /shorts panel uses shortsGenres, the search results panel uses
// searchGenres (Update 78).
let openPanelId = null;
function panelGenresSet(panelEl) {
  if (!panelEl) return feedGenres;
  if (panelEl.id === 'shortsGenresPanel') return shortsGenres;
  if (panelEl.id === 'searchGenresPanel') return searchGenres;
  return feedGenres;
}
// One subcategory row. data-search is the searchable text: label, slug,
// aliases, and the parent name (+ parent aliases) — so a search for the
// parent name also finds its children, and a cross-listed lane is
// findable under each of its parents.
function genreRowHtml(s, parent, genresSet) {
  const searchText = [s.label, s.value, CATEGORY_ALIASES[s.value] || '', parent ? parent.label : '', parent ? (PARENT_ALIASES[parent.id] || '') : ''].join(' ');
  const checked = genresSet.has(s.value) || (parent && genresSet.has(parentToken(parent.id)));
  return `<label class="panel-row" data-search="${escapeHtml(searchText)}"><input type="checkbox" data-sub="${escapeHtml(s.value)}" ${checked ? 'checked' : ''}> <span>${escapeHtml(s.label)}</span> <span class="meta">${s.count}</span></label>`;
}
// Sync every checkbox in a panel from its token set. This is what keeps
// a cross-listed subcategory in sync: both of its checkboxes read the
// same token, so checking one checks the other. Also auto-expands any
// parent holding a selection, so a selection (e.g. from a shared link)
// is always visible; it never collapses anything.
function syncGroupStates(panelEl) {
  const set = panelGenresSet(panelEl);
  const expanded = panelEl._expanded || (panelEl._expanded = new Set());
  panelEl.querySelectorAll('.panel-group[data-parent]').forEach((g) => {
    const pid = g.dataset.parent;
    const head = g.querySelector('.panel-group-head input[type=checkbox]');
    const subs = parentSubs(pid);
    const allSubsSelected = subs.length > 0 && subs.every((sub) => set.has(sub) || coveringParentIds(set, sub).length > 0);
    const anySubSelected = subs.some((sub) => set.has(sub) || coveringParentIds(set, sub).length > 0);
    if (head) {
      head.checked = set.has(parentToken(pid)) || allSubsSelected;
      head.indeterminate = !head.checked && anySubSelected;
    }
    g.classList.toggle('parent-active', set.has(parentToken(pid)) || anySubSelected);
    const boxes = [...g.querySelectorAll('.panel-row input[type=checkbox]')];
    boxes.forEach((cb) => { cb.checked = set.has(cb.dataset.sub) || coveringParentIds(set, cb.dataset.sub).length > 0; });
    if (set.has(parentToken(pid)) || boxes.some((cb) => cb.checked)) {
      expanded.add(pid);
      g.classList.remove('collapsed');
      const t = g.querySelector('.group-toggle');
      if (t) { t.textContent = '▾'; t.setAttribute('aria-expanded', 'true'); }
    }
  });
  panelEl.querySelectorAll('.standalone-group .panel-row input[type=checkbox]').forEach((cb) => { cb.checked = set.has(cb.dataset.sub); });
}
// Apply the stored expanded/collapsed state (used after a search is
// cleared and after Clear, so the list goes back to collapsed except
// for parents holding a selection).
function applyGroupExpansion(panelEl) {
  const expanded = panelEl._expanded || new Set();
  panelEl.querySelectorAll('.panel-group[data-parent]').forEach((g) => {
    const open = expanded.has(g.dataset.parent);
    g.classList.toggle('collapsed', !open);
    const t = g.querySelector('.group-toggle');
    if (t) { t.textContent = open ? '▾' : '▸'; t.setAttribute('aria-expanded', String(open)); }
  });
}
// Collapse every parent except ones holding a selection (Clear behaviour).
function collapseUnselectedGroups(panelEl) {
  const set = panelGenresSet(panelEl);
  const expanded = panelEl._expanded || (panelEl._expanded = new Set());
  expanded.clear();
  panelEl.querySelectorAll('.panel-group[data-parent]').forEach((g) => {
    const pid = g.dataset.parent;
    const anySel = set.has(parentToken(pid)) || [...g.querySelectorAll('.panel-row input[type=checkbox]')].some((cb) => cb.checked);
    if (anySel) expanded.add(pid);
  });
  applyGroupExpansion(panelEl);
}
function filterGenrePanel(panelEl, query) {
  // Live search (Update 58, word-based Update 76): case-insensitive;
  // EVERY query word must be a PREFIX of some word in the row's
  // searchable text (label / slug / aliases / parent name). Prefix, not
  // raw substring — so "car" finds cars/formula-1/RC cars but not
  // "skincare", and "rc" finds RC lanes but not "circle" or "circuits".
  // So "racing" finds every racing lane, "rc racing" finds only the RC
  // racing lanes, and "true crime" finds the True Crime parent and all
  // its lanes. Selected rows stay visible even when they don't match
  // the search text. A matching subcategory shows once under EACH
  // parent it lives under, with that parent visible and expanded.
  const words = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const noMatch = panelEl.querySelector('.genre-no-match');
  if (!words.length) {
    // Clearing the search restores the full collapsed list.
    panelEl.querySelectorAll('.panel-row').forEach((row) => row.classList.remove('hidden'));
    panelEl.querySelectorAll('.panel-group').forEach((g) => g.classList.remove('hidden'));
    if (noMatch) noMatch.classList.add('hidden');
    applyGroupExpansion(panelEl);
    return;
  }
  const matches = (text) => {
    const tokens = String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    return words.every((w) => tokens.some((tok) => tok.startsWith(w)));
  };
  let visible = 0;
  panelEl.querySelectorAll('.panel-row').forEach((row) => {
    const cb = row.querySelector('input[type=checkbox]');
    const keep = matches(row.dataset.search) || cb.checked;
    row.classList.toggle('hidden', !keep);
    if (keep) visible++;
  });
  panelEl.querySelectorAll('.panel-group').forEach((g) => {
    const head = g.querySelector('.panel-group-head input[type=checkbox]');
    const parentSelected = !!(head && head.checked);
    const anyVisible = [...g.querySelectorAll('.panel-row')].some((r) => !r.classList.contains('hidden'));
    const show = anyVisible || parentSelected;
    g.classList.toggle('hidden', !show);
    if (show && g.dataset.parent) {
      g.classList.remove('collapsed');
      const t = g.querySelector('.group-toggle');
      if (t) { t.textContent = '▾'; t.setAttribute('aria-expanded', 'true'); }
    }
  });
  if (noMatch) noMatch.classList.toggle('hidden', visible > 0);
}
function buildGenresPanel(panelEl, listEl, searchEl, genresSet, onChange) {
  const groups = buildCategoryGroups(allChannels);
  panelEl._expanded = new Set();
  listEl.innerHTML = groups.map((g) => {
    if (g.standalone) {
      return `<div class="panel-group standalone-group">
      <div class="panel-group-head static"><span>${escapeHtml(g.label)}</span></div>
      <div class="panel-rows">${g.subs.map((s) => genreRowHtml(s, null, genresSet)).join('')}</div>
    </div>`;
    }
    const anySel = genresSet.has(parentToken(g.id)) || g.subs.some((s) => genresSet.has(s.value));
    if (anySel) panelEl._expanded.add(g.id);
    const total = g.subs.reduce((n, s) => n + s.count, 0);
    const headChecked = genresSet.has(parentToken(g.id)) || g.subs.every((s) => genresSet.has(s.value));
    return `<div class="panel-group${anySel ? '' : ' collapsed'}" data-parent="${escapeHtml(g.id)}">
      <div class="panel-group-head">
        <button type="button" class="group-toggle" aria-expanded="${anySel ? 'true' : 'false'}" aria-label="Show ${escapeHtml(g.label)} subtags">${anySel ? '▾' : '▸'}</button>
        <label class="group-check"><input type="checkbox" data-parent="${escapeHtml(g.id)}" ${headChecked ? 'checked' : ''}> <span>${escapeHtml(g.label)}</span> <span class="meta">(${total})</span></label>
      </div>
      <div class="panel-rows">${g.subs.map((s) => genreRowHtml(s, g, genresSet)).join('')}</div>
    </div>`;
  }).join('');
  syncGroupStates(panelEl);
  // Subcategory checkbox: checking adds that subcategory token (and
  // collapses a parent to its token when all its subcategories end up
  // selected). Unchecking a subcategory that is only selected via a
  // parent token expands that parent into explicit tokens for all its
  // OTHER subcategories, so the unchecked one stays out — that is how
  // "select all, then deselect the ones you don't want" works.
  listEl.querySelectorAll('.panel-row input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => {
    const sub = cb.dataset.sub;
    if (cb.checked) {
      genresSet.add(sub);
      for (const pid of subGenreParents(sub)) {
        const subs = parentSubs(pid);
        if (subs.length && subs.every((x) => genresSet.has(x))) { subs.forEach((x) => genresSet.delete(x)); genresSet.add(parentToken(pid)); }
      }
    } else {
      for (const pid of coveringParentIds(genresSet, sub)) expandParentToken(genresSet, pid, sub);
      genresSet.delete(sub);
    }
    syncGroupStates(panelEl);
    onChange();
  }));
  // Parent checkbox: checking selects ALL its subcategories — stored
  // as the single parent token (counted as 1), with every subcategory
  // shown checked. Unchecking clears the parent and its subcategories,
  // except subcategories still covered by another selected parent
  // (cross-listed lanes). The parent auto-expands so the visitor sees
  // what it covers and can deselect individual subcategories.
  listEl.querySelectorAll('.panel-group-head input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => {
    const pid = cb.dataset.parent;
    if (cb.checked) {
      parentSubs(pid).forEach((sub) => genresSet.delete(sub));
      genresSet.add(parentToken(pid));
    } else {
      genresSet.delete(parentToken(pid));
      for (const sub of parentSubs(pid)) {
        if (!coveringParentIds(genresSet, sub).length) genresSet.delete(sub);
      }
    }
    syncGroupStates(panelEl);
    onChange();
  }));
  // Chevron: expand / collapse one parent, without changing any selection.
  listEl.querySelectorAll('.group-toggle').forEach((btn) => btn.addEventListener('click', () => {
    const g = btn.closest('.panel-group');
    const pid = g.dataset.parent;
    const expanded = panelEl._expanded || (panelEl._expanded = new Set());
    if (expanded.has(pid)) { expanded.delete(pid); g.classList.add('collapsed'); btn.textContent = '▸'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', `Show ${g.querySelector('.group-check span') ? g.querySelector('.group-check span').textContent : pid} subtags`); }
    else { expanded.add(pid); g.classList.remove('collapsed'); btn.textContent = '▾'; btn.setAttribute('aria-expanded', 'true'); }
  }));
  if (searchEl) searchEl.addEventListener('input', () => filterGenrePanel(panelEl, searchEl.value));
  const clearSearch = panelEl.querySelector('.genre-no-match button');
  if (clearSearch && searchEl) clearSearch.addEventListener('click', () => { searchEl.value = ''; filterGenrePanel(panelEl, ''); searchEl.focus(); });
}
// Subscriber caps are SINGLE-select (2026-12-04, Justin): "up to" caps
// stack — the highest checked cap is the one that filters anyway — so
// picking one clears the others. The set still holds at most one entry;
// unchecking the active cap clears the filter entirely. Applies to all
// three panels (feed, Shorts, search) — they share this builder.
function buildSubsPanel(listEl, subsSet, onChange) {
  listEl.innerHTML = SUBS_OPTIONS.map((n) => `
    <label class="panel-row"><input type="checkbox" data-subs="${n}" ${subsSet.has(n) ? 'checked' : ''}> <span>Up to ${n.toLocaleString('en-US')}</span></label>`).join('');
  listEl.querySelectorAll('input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => {
    const n = Number(cb.dataset.subs);
    if (cb.checked) {
      subsSet.clear();
      listEl.querySelectorAll('input[type=checkbox]').forEach((other) => { if (other !== cb) other.checked = false; });
      subsSet.add(n);
    } else subsSet.delete(n);
    onChange();
  }));
}
let filterPanelsBuilt = false; // Update 111 item 20(d): filter panels are built ONCE (from the slim list)
function updateFilterPanelCounts() {
  // Update 111 items 20(c)(d): after the full-channel merge, update
  // only the counts in place — the per-subcategory <span class="meta">
  // and each parent head's "(total)" — instead of rebuilding ~330
  // rows x 3 panels. Structure (groups, standalone lanes) is unchanged
  // by the merge: slim and full carry the same lanes.
  const groups = buildCategoryGroups(allChannels);
  const countBySub = new Map();
  for (const g of groups) for (const s of g.subs) countBySub.set(s.value, s.count);
  for (const listId of ['genresList', 'shortsGenresList', 'searchGenresList']) {
    const listEl = $(listId);
    if (!listEl) continue;
    listEl.querySelectorAll('.panel-row input[type=checkbox][data-sub]').forEach((cb) => {
      const meta = cb.closest('.panel-row').querySelector('.meta');
      if (meta) meta.textContent = String(countBySub.get(cb.dataset.sub) || 0);
    });
    listEl.querySelectorAll('.panel-group[data-parent]').forEach((g) => {
      const group = groups.find((x) => x.id === g.dataset.parent);
      if (!group) return;
      const meta = g.querySelector('.panel-group-head .meta');
      if (meta) meta.textContent = `(${group.subs.reduce((n, s) => n + s.count, 0)})`;
    });
  }
}
function buildFilterPanels() {
  // Update 111 item 20(d): build once. Later channel merges update
  // counts in place via updateFilterPanelCounts() (see
  // ensureFullChannels). A build with no channels yet does not count
  // as built, so a later call with real data still builds.
  if (filterPanelsBuilt) return;
  if (!allChannels.length) return;
  buildGenresPanel($('genresPanel'), $('genresList'), $('genreSearch'), feedGenres, () => { syncToolbarLabels(); syncFeedGenresUrl(); resetFeed(); });
  buildGenresPanel($('shortsGenresPanel'), $('shortsGenresList'), $('shortsGenreSearch'), shortsGenres, () => { syncToolbarLabels(); shortsFiltersChanged(); });
  buildSubsPanel($('subsList'), feedSubs, () => { syncToolbarLabels(); resetFeed(); });
  // Graduated filter (Update 63): a checkbox in the Filters panel —
  // "Graduated channels only". Counts toward the Filters button total.
  const grad = $('graduatedOnly');
  if (grad) {
    grad.checked = feedGraduatedOnly;
    grad.onchange = () => { feedGraduatedOnly = grad.checked; syncToolbarLabels(); syncPanelChecks(); resetFeed(); };
  }
  // Update 114: the /channels browse panels — same sets as the main
  // feed (feedGenres, feedSubs, feedGraduatedOnly), so the feed and
  // the channels list always agree. Changing them here re-renders the
  // channels grid instead of the feed. Length / Show Shorts do not
  // apply to channels, so this Filters panel has subscribers +
  // Graduated only.
  buildGenresPanel($('channelsGenresPanel'), $('channelsGenresList'), $('channelsGenreSearch'), feedGenres, () => { syncToolbarLabels(); syncFeedGenresUrl(); refreshChannelsGrid(); });
  buildSubsPanel($('channelsSubsList'), feedSubs, () => { syncToolbarLabels(); refreshChannelsGrid(); });
  const cgrad = $('channelsGraduatedChk');
  if (cgrad) {
    cgrad.checked = feedGraduatedOnly;
    cgrad.onchange = () => { feedGraduatedOnly = cgrad.checked; syncToolbarLabels(); syncPanelChecks(); refreshChannelsGrid(); };
  }
  // "Show Shorts" toggle (Update 69b): opt-in only, default OFF.
  // Counts toward the Filters button total so an opted-in feed is visible.
  const sh = $('showShortsChk');
  if (sh) {
    sh.checked = feedShowShorts;
    sh.onchange = () => { feedShowShorts = sh.checked; syncToolbarLabels(); resetFeed(); };
  }
  buildSubsPanel($('shortsSubsList'), shortsSubs, () => { syncToolbarLabels(); shortsFiltersChanged(); });
  // Shorts Graduated filter (2026-12-04, Justin): "Include graduated
  // Shorts", off by default. Counts toward the Filters button total.
  const sgrad = $('shortsGraduatedChk');
  if (sgrad) {
    sgrad.checked = shortsIncludeGraduated;
    sgrad.onchange = () => { shortsIncludeGraduated = sgrad.checked; syncToolbarLabels(); shortsFiltersChanged(); };
  }
  // Shorts max-length filter (Update 112 follow-up, Justin 2026-12-08):
  // single-select chips — Any / up to 1 min / up to 2 min / up to 3 min.
  // A cap counts toward the Filters button total, like the other
  // Shorts filters. Wired here (not via buildSubsPanel) because it is
  // one cap, not a multi-select set.
  document.querySelectorAll('.shorts-maxlength-chip').forEach((b) => {
    b.addEventListener('click', () => {
      shortsMaxLength = b.dataset.maxlength === '' ? null : Number(b.dataset.maxlength);
      syncPanelChecks(); syncToolbarLabels(); shortsFiltersChanged();
    });
  });
  // Search results toolbar (Update 78): same Categories tree and the
  // same subscriber tiers (incl. under-1K), but the search page keeps
  // its own selections — changing them re-fetches the results in place.
  buildGenresPanel($('searchGenresPanel'), $('searchGenresList'), $('searchGenreSearch'), searchGenres, () => { syncSearchToolbarLabels(); debouncedRefreshSearch(); });
  buildSubsPanel($('searchSubsList'), searchSubs, () => { syncSearchToolbarLabels(); debouncedRefreshSearch(); });
  // Search Graduated filter (2026-12-04, Justin): "Include graduated
  // videos", off by default. Counts toward the Filters button total.
  const searchGrad = $('searchGraduatedChk');
  if (searchGrad) {
    searchGrad.checked = searchIncludeGraduated;
    searchGrad.onchange = () => { searchIncludeGraduated = searchGrad.checked; syncSearchToolbarLabels(); debouncedRefreshSearch(); };
  }
  filterPanelsBuilt = true; // Update 111 item 20(d)
}
function syncPanelChecks() {
  // Re-check panel checkboxes from the state sets (used after a
  // Clear-all, or when /shorts syncs its sets from the URL).
  document.querySelectorAll('#genresList .panel-row input[type=checkbox]').forEach((cb) => { cb.checked = feedGenres.has(cb.dataset.sub); });
  document.querySelectorAll('#shortsGenresList .panel-row input[type=checkbox]').forEach((cb) => { cb.checked = shortsGenres.has(cb.dataset.sub); });
  document.querySelectorAll('#subsList input[type=checkbox]').forEach((cb) => { cb.checked = feedSubs.has(Number(cb.dataset.subs)); });
  const grad = $('graduatedOnly'); if (grad) grad.checked = feedGraduatedOnly;
  const sh = $('showShortsChk'); if (sh) sh.checked = feedShowShorts;
  document.querySelectorAll('#shortsSubsList input[type=checkbox]').forEach((cb) => { cb.checked = shortsSubs.has(Number(cb.dataset.subs)); });
  const sgrad = $('shortsGraduatedChk'); if (sgrad) sgrad.checked = shortsIncludeGraduated;
  // Update 112 follow-up: max-length chips — single-select, '' is Any.
  document.querySelectorAll('.shorts-maxlength-chip').forEach((b) => { b.classList.toggle('active', shortsMaxLength === (b.dataset.maxlength === '' ? null : Number(b.dataset.maxlength))); });
  document.querySelectorAll('#searchGenresList .panel-row input[type=checkbox]').forEach((cb) => { cb.checked = searchGenres.has(cb.dataset.sub); });
  document.querySelectorAll('#searchSubsList input[type=checkbox]').forEach((cb) => { cb.checked = searchSubs.has(Number(cb.dataset.subs)); });
  const searchGrad = $('searchGraduatedChk'); if (searchGrad) searchGrad.checked = searchIncludeGraduated;
  // Update 114: the /channels panels follow the same feed sets.
  document.querySelectorAll('#channelsGenresList .panel-row input[type=checkbox]').forEach((cb) => { cb.checked = feedGenres.has(cb.dataset.sub); });
  document.querySelectorAll('#channelsSubsList input[type=checkbox]').forEach((cb) => { cb.checked = feedSubs.has(Number(cb.dataset.subs)); });
  const cgrad = $('channelsGraduatedChk'); if (cgrad) cgrad.checked = feedGraduatedOnly;
  document.querySelectorAll('.filter-panel').forEach((p) => syncGroupStates(p));
}
function syncToolbarLabels() {
  // Active selections are summarised ONLY on the two buttons (Update 53),
  // not as a long row of chips across the page.
  $('genresBtn').textContent = feedGenres.size ? `Tags (${feedGenres.size})` : 'Tags';
  const fCount = feedSubs.size + selectedLengths.length + (feedGraduatedOnly ? 1 : 0) + (feedShowShorts ? 1 : 0);
  $('filtersBtn').textContent = fCount ? `Filters (${fCount})` : 'Filters';
  $('shortsGenresBtn').textContent = shortsGenres.size ? `Tags (${shortsGenres.size})` : 'Tags'; // Update 74: user-facing "Genres" is now "Tags" on /shorts (renamed Update 114)
  const sCount = shortsSubs.size + (shortsIncludeGraduated ? 1 : 0) + (shortsMaxLength ? 1 : 0); // Update 112 follow-up: an active max-length cap counts too
  $('shortsFiltersBtn').textContent = sCount ? `Filters (${sCount})` : 'Filters';
  // Update 108 (2026-12-07, Justin): the feed-level "Clear all ✕" button
  // beside the status line is gone — it duplicated the Clear button
  // inside the Categories panel, and Justin wants one way to clear.
  // Clearing still lives in the panels (genresClearBtn /
  // filtersClearBtn) and nowhere else.
  syncKidsNav(); // Kids shortcut reads as "on" while the feed is kids-only.
  syncGraduatedNav(); // Cap shortcut reads as "on" while graduated-only is on.
}
function openPanel(id) {
  closePanels();
  const p = $(id); if (!p) return;
  p.classList.remove('hidden');
  openPanelId = id;
  document.querySelectorAll(`[aria-controls="${id}"]`).forEach((b) => b.setAttribute('aria-expanded', 'true'));
  // Genres search box gets focus on open (desktop only — Update 58 — so
  // mobile doesn't pop the keyboard uninvited).
  const inp = p.querySelector('input[type=search]');
  if (inp && window.matchMedia('(pointer: fine)').matches) inp.focus();
}
function closePanels() {
  document.querySelectorAll('.filter-panel').forEach((p) => p.classList.add('hidden'));
  document.querySelectorAll('[aria-controls]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  openPanelId = null;
  // Clear the genre search text on close, so the next open starts fresh.
  document.querySelectorAll('.filter-panel input[type=search]').forEach((inp) => { inp.value = ''; });
  document.querySelectorAll('.filter-panel').forEach((p) => filterGenrePanel(p, ''));
}
function togglePanel(id) { if (openPanelId === id) closePanels(); else openPanel(id); }
// Update 80: the featured pick is chosen once per calendar day and
// then frozen for the rest of that day (in-memory only — a page reload
// re-picks from the same rule, so the same day still shows the same
// pick). Without this, the pick would flip while scrolling: the
// candidate pool (channels with a video among the loaded pages) grows
// as infinite scroll loads more pages, and `index % pool.length`
// changes with the pool size. The frozen pick is only reused while
// its channel still has a video in the loaded feed; if it drops out
// (e.g. a filter change), a fresh pick is made from the same rule.
// NEXT UPDATE (Justin, 2026-12-08): a channel can only be featured
// ONCE A YEAR. The pick now uses the day of the year (1-365) as the
// index into the subscriber-sorted pool, not the day of the month, so
// a stable pool gives a different channel every day of the year. A
// per-browser history (localStorage `st_featured_history`, {year, ids})
// guards the rest: if the day's pick was already featured earlier
// this year, it advances to the next unfeatured channel in the pool.
// History resets each calendar year. Note this is per browser, like
// the banner dismissals — there is no server-side featured history
// yet, so different visitors can still see a different featured
// channel on the same day.
// Update 106 (2026-12-07, Justin): the featured pick follows the view
// the visitor is actually in. Before this, the pool was every channel
// with a video anywhere in the session-accumulated allVideos list, so
// a sex-talk podcast (Girls Gotta Eat — since removed from the site)
// picked on the main feed stayed featured after switching to Kids —
// allVideos is never cleared on a filter change, and the frozen daily
// pick kept it. Now:
//   Kids mode -> only channels in a kids lane.
//   Main feed -> adult channels excluded (adult: true or an Adult lane).
// Update 108 (Adult cut): the Adult-mode pool is gone — there is no
// Adult view any more, so the Featured pick is never adult.
function isAdultChannel(c) { return c.adult === true || ADULT_SUBS.includes(c.sub_genre); }
// Video-level adult detection (Update 108, item 11, Justin): a video
// is adult if its CHANNEL is adult OR its own classified lane
// (v.videoGenres) is an Adult lane — a cannabis video from a kids
// channel is adult even though the channel is not. Client mirror of
// server.js isAdultVideo; the server enforces it on every endpoint,
// this covers the client-side lists (watch related cards, Featured).
function isAdultVideo(v) { if (!v) return false; const c = channelById(v.channelId); return (c && isAdultChannel(c)) || (v.videoGenres || []).some((g) => ADULT_SUBS.includes(g)); }
function featuredPool() {
  // Update 111 item 17: ONE persistent Set of channelIds present in
  // allVideos (featuredChannelIds, maintained in noteAllVideo), not
  // allChannels.filter(c => allVideos.some(...)) per call. Same pool
  // contents and order as before, so the once-a-year pick is unchanged;
  // view-aware behaviour (Kids pool vs main pool, adult exclusion) is
  // exactly as before.
  const withVideo = allChannels.filter((c) => featuredChannelIds.has(c.channel_id));
  if (kidsFilterOn()) return withVideo.filter((c) => KIDS_LANES.includes(c.sub_genre));
  // Update 112: kids channels are out of the main feed entirely, so
  // the main-feed Featured pick never features one either (same
  // primary-lane check as the Kids branch above, mirrored).
  return withVideo.filter((c) => !isAdultChannel(c) && !KIDS_LANES.includes(c.sub_genre));
}
let featuredPick = null; // { day: 'YYYY-M-D', channelId }
let featuredBlurbExpanded = false; // Update 114: Read more state for the Featured blurb — survives re-renders within the session (the pick is the same all day and buildFeatured re-runs on every feed fetch).
// Once-a-year featured history (next update, Justin 2026-12-08):
// channels already featured this calendar year, per browser.
function featuredHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem('st_featured_history') || 'null');
    if (raw && raw.year === new Date().getFullYear() && Array.isArray(raw.ids)) return raw;
  } catch (e) { /* fall through to a fresh history */ }
  return { year: new Date().getFullYear(), ids: [] };
}
function recordFeatured(channelId) {
  const h = featuredHistory();
  if (!h.ids.includes(channelId)) h.ids.push(channelId);
  try { localStorage.setItem('st_featured_history', JSON.stringify(h)); } catch (e) { /* private mode — history just won't persist */ }
}
function buildFeatured() {
  // Featured pick (Update 80): the smallest channel with a video in the
  // feed, rotated DAILY — same pick all day, a new one tomorrow.
  // Once-a-year rule (next update, Justin 2026-12-08): the index is the
  // DAY OF THE YEAR (1-365) into the subscriber-sorted pool, not the
  // day of the month (Justin explicitly rejected a weekly rotation —
  // a week is too long, and a month repeats the same pick monthly).
  // If that pick was already featured this year, advance to the next
  // unfeatured channel in the pool. The card now
  // lives in the right sidebar under the About SmallTube box, not at
  // the top of the feed. Guard: if the elements are missing (e.g. an
  // old cached page) or no feed videos have loaded yet, leave the card
  // hidden and let the next successful feed fetch build it.
  // Update 106: the pool comes from featuredPool() (view-aware), so a
  // pick frozen in one view is re-picked when the visitor switches
  // views and the frozen channel is not in the new pool.
  const el = $('featured');
  if (!el || !$('featuredBody')) return;
  const withVideo = featuredPool();
  if (!withVideo.length) return;
  const sorted = [...withVideo].sort((a, b) => a.subscribers - b.subscribers);
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  let pick = featuredPick && featuredPick.day === dayKey
    ? sorted.find((c) => c.channel_id === featuredPick.channelId) || null : null;
  if (!pick) {
    // Day of the year (1-365) as the index, so a stable pool gives a
    // different channel every day of the year. Then skip any channel
    // already featured this year (per-browser history) to the next
    // unfeatured one in subscriber order.
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - startOfYear) / 86400000);
    const featuredThisYear = featuredHistory().ids;
    let idx = dayOfYear % sorted.length;
    for (let tried = 0; tried < sorted.length; tried++) {
      const candidate = sorted[(idx + tried) % sorted.length];
      if (!featuredThisYear.includes(candidate.channel_id)) { pick = candidate; break; }
    }
    if (!pick) pick = sorted[idx];
    featuredPick = { day: dayKey, channelId: pick.channel_id };
    recordFeatured(pick.channel_id);
  }
  // Update 108, item 11: the Watch button must never play an adult-lane
  // video from a non-adult channel — if the pick's latest video is one
  // (a kids channel's cannabis video, say), take its latest non-adult
  // video instead. The server hides adult videos everywhere, so this
  // only ever bites on a stale session cache.
  const vid = allVideos.find((v) => v.channelId === pick.channel_id && !isAdultVideo(v));
  $('featured').classList.remove('hidden');
  // Update 82: kept short on purpose — title + subs, the short blurb,
  // then "Similar to X, Y (genre)" and nothing else. The why_similar
  // paragraph and the "Watch first" line are gone: they repeated the
  // blurb and made the card read like two descriptions stacked.
  const similarLine = (pick.similar_to || []).length
    ? `<p><strong>Similar to ${[...new Set(pick.similar_to || [])].map(escapeHtml).join(', ')}</strong> (${escapeHtml(subLabel(pick.sub_genre || ''))})</p>`
    : `<p>(${escapeHtml(subLabel(pick.sub_genre || ''))})</p>`;
  $('featuredBody').innerHTML = `
    <h3>${escapeHtml(pick.name)} · ${fmtSubs(pick.subscribers)} subscribers ${graduatedBadgeHtml(pick)}</h3>
    <p class="featured-blurb" id="featuredBlurb">${escapeHtml(pick.blurb || pick.description || '')}</p>
    <button class="featured-more" id="featuredMore" type="button" aria-expanded="false">Read more</button>
    ${similarLine}
    <div class="featured-actions">
      <button class="chip" id="featuredWatch">▶ Watch video</button>
      <button class="chip" id="featuredChannel">See channel →</button>
    </div>`;
  $('featuredWatch').onclick = () => { if (vid) navigate('/watch/' + vid.videoId); };
  $('featuredChannel').onclick = () => { navigate('/channel/' + pick.channel_id); };
  // Update 114 (Justin, 2026-12-08): the blurb is clamped to 4 lines
  // (see .featured-blurb in style.css) so the collapsed box is about
  // one video card tall. Read more / Show less expands ONLY the blurb
  // in place — the full text stays on the page, nothing is cut. The
  // name/subs line, the Similar line and both buttons stay visible in
  // the collapsed view. The toggle hides itself when the blurb is
  // short enough to fit the clamp. The two buttons sit side by side
  // now (see .featured-actions); their labels are shortened as little
  // as the sidebar allows — "Watch the latest video" → "Watch video"
  // and "See the channel" → "See channel" — because the full labels
  // (~340px together) do not fit the ~268px sidebar width side by side.
  const moreBtn = $('featuredMore');
  const blurbEl = $('featuredBlurb');
  const applyFeaturedExpanded = () => {
    $('featured').classList.toggle('expanded', featuredBlurbExpanded);
    if (moreBtn) { moreBtn.textContent = featuredBlurbExpanded ? 'Show less' : 'Read more'; moreBtn.setAttribute('aria-expanded', String(featuredBlurbExpanded)); }
  };
  if (moreBtn) {
    moreBtn.onclick = () => { featuredBlurbExpanded = !featuredBlurbExpanded; applyFeaturedExpanded(); };
    if (blurbEl && blurbEl.scrollHeight <= blurbEl.clientHeight + 1) moreBtn.classList.add('hidden');
    applyFeaturedExpanded();
  }
}
// --- length-range matcher (Update 51, pure functions) ---
// TEST-MARKER-START
const LENGTH_RANGES = ['0-180', '180-300', '300-600', '600-1200', '1200-', '1800-']; // Update 112: first bucket is the Shorts range (0–180s)
function lengthRangeBounds(range) {
  if (!String(range || '').trim()) return null;
  const [minStr, maxStr] = String(range || '').split('-');
  const min = parseInt(minStr || '0', 10);
  const max = maxStr ? parseInt(maxStr, 10) : null;
  if (!Number.isFinite(min) || min < 0 || (max !== null && (!Number.isFinite(max) || max <= min))) return null;
  return [min, max];
}
// OR within length: a video matches if its KNOWN duration falls in ANY
// selected range. Ranges are [min, max) — e.g. exactly 180s is "3 to 5",
// not "Under 3 min". Unknown duration never matches when any range is
// selected (never guessed). No ranges selected = no length filtering.
function lengthMatches(seconds, selected) {
  if (!selected || !selected.length) return true;
  // Update 82: selecting ALL ranges is "Any length" — it covers every
  // possible duration, so unknown-duration videos must not be hidden.
  // (Before this, all-6 selected hid every unknown-duration video, and
  // only 1 of 90 cached durations was known, so the feed showed 1 video.)
  if (LENGTH_RANGES.every((r) => selected.includes(r))) return true;
  if (!seconds || seconds <= 0) return false;
  return selected.some((range) => {
    const b = lengthRangeBounds(range);
    return b && seconds >= b[0] && (b[1] === null || seconds < b[1]);
  });
}
// Parse the ?length= URL param (comma-separated ranges) into a validated
// list; unknown values are dropped, duplicates removed.
function parseLengthParam(param) {
  if (!param) return [];
  return [...new Set(String(param).split(',').map((s) => s.trim()))].filter((r) => LENGTH_RANGES.includes(r));
}
// TEST-MARKER-END
let selectedLengths = []; // e.g. ['180-300', '1200-']; empty = Any length
// NOTE (Update 64): the old client-side filteredVideos() is gone —
// filtering, sorting (newest / Top Rated, graduated last) and paging
// now happen server-side in /api/videos; the client accumulates the
// 30-card chunks (fetchFeedPage) and renders them. Length matching still
// lives client-side in lengthMatches() for the length chips' state only.
// ---------- In-feed ads (Updates 33 + 34 + 35) ----------
// Tasteful placement rules (see README "AdSense"):
//  * NO pop-ups, sticky/floating ads, auto-play video ads, or ads over
//    the player. The top banner is hidden on the homepage feed view, so
//    no ad ever sits above the first videos.
//  * In-feed ad = a regular grid card, the EXACT same size as a video
//    card, clearly labelled "Ad". One after every 20 videos (after video
//    20, 40, 60, …), on the homepage feed AND on channel feeds. Ad cards
//    never count toward the 20, and none appears before the first 20.
//  * "~2 slots per page" means at most two ad placements in the page
//    design: one quiet top/sidebar slot + the repeating in-feed card.
//    Placeholders only in v1 — no live AdSense code.
// Update 114 (Justin, 2026-12-08): THE SWITCH. The three placeholder
// slots (top banner, sidebar, in-feed card) are HIDDEN from visitors
// while we apply for AdSense, so the site looks natural with no empty
// ad boxes for the review. They still exist in the background — the
// markup, the data-ad-slot attributes, the every-20 cadence and the
// placement rules above are all untouched. To switch real ads on
// after AdSense approval, set this ONE flag to true (and drop real
// AdSense code into the slots — no live AdSense code, publisher ID or
// ads.txt exists yet). Nothing else needs changing.
const ADS_ENABLED = false;
const INFEED_AD_EVERY = 20;
function adCardHtml() {
  return `<article class="card ad-card" data-ad-slot="in-feed" role="complementary" aria-label="Advertisement placeholder"><div class="ad-thumb"><span class="ad-label">Ad</span></div><div class="card-body"><p class="meta">Advertisement: AdSense placeholder (no live ads yet)</p></div></article>`;
}
function insertInFeedAds(cards, startIndex) {
  // Update 114: ads hidden (ADS_ENABLED false) — return the cards
  // untouched, so no ad card renders and no empty space is left. The
  // every-20 cadence is NOT computed while hidden, so flipping the
  // switch back on restores exactly the old positions (after video
  // 20, 40, 60, …) — startIndex still counts the same way.
  if (!ADS_ENABLED) return cards;
  // Update 111 item 18: startIndex keeps the every-20 cadence global
  // across append-only chunks (see insertSearchAds).
  const out = [...cards];
  const positions = [];
  const start = startIndex || 0;
  for (let p = INFEED_AD_EVERY; p < cards.length + start; p += INFEED_AD_EVERY) {
    const local = p - start;
    if ((local > 0 && local < cards.length) || (local === 0 && start > 0)) positions.push(local);
  }
  for (let i = positions.length - 1; i >= 0; i--) out.splice(positions[i], 0, adCardHtml());
  return out;
}

// ---------- Length filter — multi-select chips (Update 51) ----------
// Pick one or more ranges (OR within length, AND with genre / sub-count /
// search). The selection lives in the URL (?length=180-300,1200-) via
// replaceState — no reload — so a filtered view is shareable and
// refresh-safe. "Any length" is the default (none selected).
function syncLengthChips() {
  document.querySelectorAll('.length-chip').forEach((b) => b.classList.toggle('active', selectedLengths.includes(b.dataset.range)));
  $('lengthCount').textContent = selectedLengths.length ? `Length: ${selectedLengths.length} selected` : '';
  $('clearLengthBtn').classList.toggle('hidden', selectedLengths.length === 0);
}
function syncLengthUrl() {
  const url = new URL(location.href);
  if (selectedLengths.length) url.searchParams.set('length', selectedLengths.join(','));
  else url.searchParams.delete('length');
  history.replaceState(null, '', url);
}
function setLengths(ranges, { renderNow = true } = {}) {
  selectedLengths = parseLengthParam(ranges.join(','));
  syncLengthChips();
  syncLengthUrl();
  syncToolbarLabels();
  if (renderNow) resetFeed();
}

// ---------- Infinite scroll feed (Update 64) ----------
// Main feed (Update 69b): long-form only by default, newest first,
  // graduated videos at the very end (server orders them that way —
  // Update 63). Shorts are excluded server-side unless feedShowShorts
  // is on (?shorts=1). Channel pages / search are unaffected — they
  // still show a channel's Shorts.
// The server filters + sorts + pages; the client only accumulates the
// chunks and renders them. Filters / sort / search reset to page 1.
// Homepage category selections live in the URL too (Update 76, same
// idea as ?length=): ?genres=rc-drag-cars,parent:cars — replaceState,
// no reload — so a filtered homepage view is shareable and
// refresh-safe. Parent tokens are written as-is ('parent:rc').
function syncFeedGenresUrl() {
  const url = new URL(location.href);
  if (feedGenres.size) url.searchParams.set('genres', [...feedGenres].join(','));
  else url.searchParams.delete('genres');
  history.replaceState(null, '', url);
}
function feedQueryParams() {
  const q = new URLSearchParams();
  q.set('limit', String(FEED_PAGE_SIZE));
  // Update 76: expand parent tokens to their subcategory slugs — the
  // server only understands slugs (see expandGenreTokens).
  if (feedGenres.size) q.set('genres', expandGenreTokens(feedGenres).join(','));
  if (feedSubs.size) q.set('subs', [...feedSubs].sort((a, b) => a - b).join(','));
  if (selectedLengths.length) q.set('length', selectedLengths.join(','));
  if (feedGraduatedOnly) q.set('graduated', '1');
  // Update 108 (Adult cut): no ?adult=1 any more — the server hides
  // adult videos from the main feed always, and Adult tokens in
  // feedGenres simply match nothing.
  // Update 69b (clarified): either opt-in includes Shorts — the toggle,
  // or picking the Under-3-min length range (which means short videos).
  // The server applies the same rule, so this param is belt-and-braces.
  if (feedShowShorts || selectedLengths.includes('0-180')) q.set('shorts', '1');
  if (sortMode === 'top') q.set('sort', 'top');
  return q;
}
async function fetchFeedChunk() {
  // One page fetch, no state changes — shared by the visible fetch
  // (fetchFeedPage) and the background prefetch (prefetchFeedPage),
  // so both ask the server for exactly the same page.
  // Update 111 item 21: a real 20s timeout — a hung request aborts
  // instead of blocking the feed (and the retry backoff in renderFeed)
  // indefinitely.
  const q = feedQueryParams();
  q.set('offset', String(feedOffset));
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), 20000);
  try {
    const r = await fetch('/api/videos?' + q.toString(), { signal: ac.signal });
    return r.json();
  } finally { clearTimeout(to); }
}
function appendFeedChunk(d) {
  // Merge one fetched page into the accumulated feed lists and
  // advance the offset — shared by the visible fetch and by
  // consuming the buffer, so a buffered page lands identically to a
  // freshly fetched one (same dedupe, status line, featured pick).
  lastFeedPollAt = d.lastPollAt || lastFeedPollAt; // status line refreshes once channels land
  // Update 96 (restored Update 114): set the NEW baseline ONCE, from
  // the first chunk that lands (page 1 at load): the newest firstSeenAt
  // in it. Every video the server caches after that instant is NEW for
  // this session. Later chunks never move it, or videos cached
  // mid-session would stop being new. A reload keeps the stored
  // baseline (sessionStorage), so only a fresh tab re-baselines.
  if (sessionNewBaseline === null) {
    let newest = null;
    for (const v of (d.videos || [])) if (v.firstSeenAt && (!newest || v.firstSeenAt > newest)) newest = v.firstSeenAt;
    if (newest) setSessionNewBaseline(newest);
  }
  // Update 111 item 20(a): persistent dedupe sets, not a fresh
  // Set(allVideos.map(...)) per chunk. noteAllVideo also maintains
  // videoByIdMap and the featured channel set (items 17/19).
  for (const v of (d.videos || [])) noteAllVideo(v);
  for (const v of (d.videos || [])) if (!feedVideoIds.has(v.videoId)) { feedVideoIds.add(v.videoId); feedVideos.push(v); }
  feedOffset += (d.videos || []).length;
  feedHasMore = !!d.hasMore;
  // Update 111 counter fix: only a positive total replaces the count —
  // a 0/empty page must not zero the counter (the health placeholder
  // or the previous count stays until a real total lands).
  if (typeof d.total === 'number' && d.total > 0) feedTotal = d.total;
  // Mobile-load fix: until the slim channel list lands, allChannels is
  // empty — never flash a wrong "0 channels" count; refreshStatusLine
  // fills the real count in once the slim list arrives (~1s later).
  // Update 111 counter fix: a 0 total keeps the health placeholder
  // instead of writing "0 videos".
  if (feedTotal > 0) $('statusLine').textContent = `${feedTotal} videos${allChannels.length ? ' · ' + allChannels.length + ' channels' : ''} · updated ${d.lastPollAt ? timeAgo(d.lastPollAt) : 'just now'} · updating in the background`;
  else showHealthCounter();
  // Update 80: build the featured pick on EVERY successful feed
  // fetch, not only on reset — the old `if (reset)` is why Justin
  // saw it once on a reload and then never again (a plain load
  // fetches page 1 with reset=false, and infinite-scroll pages
  // never reset). Rebuilding here also covers filter changes, so the
  // pick never goes stale or disappears. It is cheap (in-memory sort)
  // and idempotent — same day + same loaded videos = same pick.
  buildFeatured();
}
async function prefetchFeedPage() {
  // Background prefetch — keeps exactly ONE page buffered ahead.
  // No-ops when a page is being rendered, a prefetch is already in
  // flight, a buffer is already full, there is nothing more to load,
  // or the feed is not the visible tab (no fetching for a hidden
  // list). On failure the buffer simply stays empty and the sentinel
  // fetch retries on scroll, exactly as before — a failed prefetch
  // never hides itself as a fake end of feed.
  if (feedLoading || feedBuffering || feedBuffered || !feedHasMore) return;
  if ($('feedView').classList.contains('hidden')) return;
  feedBuffering = true;
  const gen = feedPrefetchGen;
  const offsetAtFetch = feedOffset; // a reset/filter change mid-flight makes this chunk stale
  try {
    const d = await fetchFeedChunk();
    if (gen !== feedPrefetchGen || offsetAtFetch !== feedOffset) return; // dropped: stale page, never appended
    feedBuffered = d;
    // Update 111 item 22(ii): the thumbnail prefetch that defeated
    // lazy loading is REMOVED — prefetching all 30 buffered thumbs
    // with new Image() fetched every image whether or not the visitor
    // ever scrolled to it. Card thumbs keep loading="lazy" and load
    // only when they near the viewport. The in-feed ads need no fetch
    // of their own — they are plain placeholder HTML rendered by
    // insertInFeedAds() as part of the same card list, so buffering
    // the video chunk covers them.
  } catch (e) { /* no buffer — the sentinel fetch retries on scroll */ }
  // Only the current generation clears the flag: a reset while this
  // prefetch was in flight may already have started a replacement
  // prefetch, and clearing its flag would allow a duplicate fetch.
  if (gen === feedPrefetchGen) feedBuffering = false;
}
async function fetchFeedPage({ reset = false } = {}) {
  if (feedLoading) return;
  if (reset) { feedVideos = []; feedVideoIds = new Set(); feedRenderedCount = 0; feedOffset = 0; feedHasMore = true; feedBuffered = null; feedBuffering = false; feedPrefetchGen++;
    // Update 111 counter fix: a reset does NOT zero feedTotal — the
    // previous count stays on screen until the new chunk lands and sets it.
    // Update 96 (restored Update 114): a reset does NOT wipe the NEW
    // baseline. It is time-based (sessionNewBaseline), not a list, so a
    // filter / sort change or a fresh load cannot end it — it ends only
    // when the tab session ends.
  }
  if (!feedHasMore) { renderFeed(); return; }
  // Buffered page ready: render it immediately — no fetch wait, no
  // ~1s gap at the end of the list — then refill the buffer in the
  // background so we stay one page ahead.
  if (feedBuffered) {
    const d = feedBuffered; feedBuffered = null;
    appendFeedChunk(d);
    renderFeed({ reset });
    prefetchFeedPage();
    return;
  }
  feedLoading = true;
  renderFeedState();
  try {
    appendFeedChunk(await fetchFeedChunk());
  } catch (e) { /* feed keeps what it has; the sentinel retries on scroll */ }
  feedLoading = false;
  renderFeed({ reset });
  // Refill the buffer right away: the next 30 start loading while the
  // viewer is still near the top of the page just rendered, so the
  // buffer is (almost) always full before the sentinel is reached.
  prefetchFeedPage();
}
function resetFeed() {
  // Any filter/sort change resets pagination to page 1 — for the video
  // feed (Update 108: the Channels tab is gone, feed is videos-only).
  // Returns the fetch promise so callers can await the fresh page.
  return fetchFeedPage({ reset: true });
}
function renderFeedState() {
  const spin = $('feedLoading'), end = $('feedEnd');
  if (spin) spin.classList.toggle('hidden', !feedLoading);
  if (end) end.classList.toggle('hidden', feedLoading || feedHasMore || !feedVideos.length);
  // Update 106: the empty state must never show while a fetch is still
  // loading — it goes stale when a filter change starts a new fetch
  // (the live test saw "No videos match" beside the "Loading more
  // videos…" spinner). renderFeed re-applies it once loading finishes.
  const em = $('emptyMsg');
  if (em && feedLoading) em.classList.add('hidden');
  // Update 106: manual Load more button — visible whenever there are
  // more videos to load and no fetch is in flight.
  const more = $('loadMoreBtn');
  if (more) more.classList.toggle('hidden', !feedHasMore || feedLoading || !feedVideos.length);
}
function renderFeed(opts) {
  // Update 111 item 18: append-only. A full rebuild happens only on
  // reset (filter/sort change — opts.reset) or when the grid
  // is empty; paginated appends add just the new chunk via a temp
  // container (insertAdjacentHTML equivalent — nodes are moved in, so
  // the new card nodes are in hand for the scoped ratings call).
  // Clicks are handled by the single delegated handler on #videoGrid
  // (setupCardClickDelegation), not per-card onclick.
  const reset = !!(opts && opts.reset);
  // Update 106: final dedupe pass — appendFeedChunk already dedupes by
  // videoId, but never render the same video twice even if any path
  // ever double-appends (the live test saw one title four times in the
  // feed). First occurrence wins, order unchanged.
  const seenFeed = new Set();
  for (let i = feedVideos.length - 1; i >= 0; i--) { if (seenFeed.has(feedVideos[i].videoId)) feedVideos.splice(i, 1); else seenFeed.add(feedVideos[i].videoId); }
  const list = feedVideos;
  $('emptyMsg').classList.toggle('hidden', list.length > 0 || feedLoading);
  // Update 69b (clarified): picking Under-2-min opts Shorts back in,
  // so that range is NOT near-empty — no special empty message needed.
  $('emptyMsg').textContent = sortMode === 'top' && list.length === 0
    ? 'No videos have 10+ votes yet. Be the first to rate one on its watch page.'
    : 'No videos match those filters yet. Try widening the subscriber filter or a different tag.';
  if (reset || !$('videoGrid').children.length) { $('videoGrid').innerHTML = ''; feedRenderedCount = 0; }
  const chunk = list.slice(feedRenderedCount);
  if (chunk.length) {
    const tmp = document.createElement('div');
    tmp.innerHTML = insertInFeedAds(chunk.map((v) => videoCard(v, { showNew: true })), feedRenderedCount).join('');
    const newNodes = [...tmp.children];
    $('videoGrid').append(...newNodes);
    feedRenderedCount = list.length;
    attachCardRatings(newNodes);
  }
  renderFeedState();
  syncAdSlots();
  // Update 94 (third fix): keep the one-page buffer topped up after
  // every render — this also covers switching back to the videos tab,
  // where the sentinel may not re-fire. The prefetch itself no-ops
  // while a fetch is in flight, while a buffer is full, or while the
  // feed is hidden.
  prefetchFeedPage();
  // Update 111 item 21: the empty-feed retry is backed off (3s, one
  // timer at a time), not an immediate re-call that could spin while
  // the server is still cold.
  if (!list.length && feedHasMore && !feedLoading && !feedEmptyRetryTimer) {
    feedEmptyRetryTimer = setTimeout(() => { feedEmptyRetryTimer = null; if (!feedVideos.length && feedHasMore && !feedLoading) fetchFeedPage(); }, 3000);
  }
}
// server's isShort flag (duration ≤180s at fetch time, #shorts tag, or
// /shorts/ link, computed from the RAW description before cleaning) OR
// a duration that became known later (live duration updates) of ≤180s,
// or a /shorts/ link, or #shorts in the title. It is a HINT, not a
// guarantee — some true Shorts lack the badge when their duration is
// unknown and untagged. Shown on feed / channel / search / related
// cards (all use videoCard); NEVER on the /shorts page itself, where it
// would be redundant. Clicking the card still goes to the normal watch
// page, not to /shorts.
const SHORTS_MAX_SECONDS = 180; // mirrors util.js (Update 112: 3 min, was 2)
function looksLikeShort(v) {
  if (!v) return false;
  if (v.isShort) return true;
  if (v.durationSeconds && v.durationSeconds <= SHORTS_MAX_SECONDS) return true;
  if ((v.link || '').includes('/shorts/')) return true;
  if (/#shorts/i.test(v.title || '')) return true;
  return false;
}

// Update 71 — meta lines with view counts. Update 108 (item 6, Justin):
// card line 1 is "channel · X views · Y subs" (views before subs,
// graduated badge after subs); card line 2 is the date only. Unknown
// view count (null) is omitted, never 0, leaving "channel · Y subs".
// cardChannelLineHtml is also used by refreshDurations, which patches
// line 1 in place when view counts arrive late (see below).
function cardChannelLineHtml(v) {
  return `<a href="/channel/${v.channelId}" class="channel-link" data-channel="${v.channelId}">${escapeHtml(v.channelName)}</a> · ${v.viewCount != null && v.viewCount > 0 ? fmtViews(v.viewCount) + ' · ' : ''}${fmtSubs(v.subscribers)} subs ${graduatedBadgeHtml(channelById(v.channelId))}`;
}
function cardMetaLine(v) {
  return dateLine(v.publishedAt);
}
function watchMetaLine(v) {
  return dateLine(v.publishedAt)
    + (v.durationSeconds ? ' · ' + fmtDuration(v.durationSeconds) : '')
    + (v.viewCount != null && v.viewCount > 0 ? ' · ' + fmtViews(v.viewCount) : '');
}

// Update 83: feed cards carry NO description preview — title, channel,
// date/views, rating and genre badges only. The full description still
// lives on the watch page ("Actual video description" / "About {channel}"),
// so nothing is lost, and dropping the preview + Show more button frees
// ~60-80px per card, making the thumbnail a much bigger share of it.
function videoCard(v, opts) {
  // Update 96 (restored Update 114): opts.showNew is true ONLY for the
  // main-feed render (renderFeed). Channel pages, search results,
  // watch-page related cards and /shorts all call videoCard() without
  // it, so the NEW badge can never appear there — main feed only, by
  // construction. The badge is time-based (isSessionNew): any video the
  // server first cached after this page loaded, wherever it sits in the
  // chronological feed. No pinning — the feed order never changes.
  const isNew = !!(opts && opts.showNew && isSessionNew(v));
  return `<article class="card" data-id="${v.videoId}">
    <div class="thumb-wrap"><img class="thumb" loading="lazy" decoding="async" src="${v.thumbnail}" alt="">${looksLikeShort(v) ? `<span class="short-badge">⚡ Short</span>` : ''}${v.durationSeconds ? `<span class="duration-badge">${fmtDuration(v.durationSeconds)}</span>` : ''}</div>
    <div class="card-body"><h3>${escapeHtml(v.title)}${isNew ? ` <span class="new-badge">NEW</span>` : ''}</h3>
    <p class="meta channel-meta">${cardChannelLineHtml(v)}</p>
    <p class="meta video-meta">${cardMetaLine(v)}</p>
    <p class="meta rating-line" data-rating-for="video:${v.videoId}"></p>
    ${(v.genres || []).map((g) => `<span class="badge">${escapeHtml(g)}</span>`).join('')}</div>
  </article>`;
}
function render() {
  // Update 108: the main feed is videos-only (the Videos/Channels
  // selector is gone) — render() always renders the video feed.
  $('videoGrid').classList.remove('hidden');
  const fs = $('feedSentinel'); if (fs) fs.classList.remove('hidden');
  renderFeed();
}
// Update 106: letter avatar — avatars come only from the YouTube Data
// API, and with no key set there is no avatar URL anywhere (no
// avatars.json, no RSS avatar pattern in the codebase), so the live
// test flagged avatar-less channel pages as looking broken. A plain
// initial in a red circle is local (no new service, no network fetch);
// a real avatar URL still wins whenever one exists.
function avatarHtml(c, large) {
  const cls = 'channel-avatar' + (large ? ' channel-avatar-lg' : '');
  if (c.avatar) return `<img class="${cls}" src="${escapeHtml(c.avatar)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`;
  const initial = escapeHtml((((c.name || '?').trim().charAt(0)) || '?').toUpperCase());
  return `<span class="${cls} channel-avatar-fallback" aria-hidden="true">${initial}</span>`;
}
function channelCard(c) {
  // Update 96: channel picture from the YouTube Data API (the server
  // fetches the URL, the browser loads it straight from YouTube's CDN —
  // no image file is stored anywhere). No avatar URL (no API key yet,
  // or the fetch failed) = the letter fallback from avatarHtml() above,
  // never a broken-image icon — onerror removes a dead URL too.
  const avatar = avatarHtml(c, false);
  // Update 114: skip the lines the record does not have — the slim
  // channel list (used by the /channels browse) carries no blurb,
  // similar_to, why_similar or watch_first, so those lines stay out
  // instead of rendering empty. Search passes full records, so its
  // cards render exactly as before.
  const blurb = c.blurb || c.description || '';
  const similars = [...new Set(c.similar_to || [])];
  return `<article class="card channel-card" data-id="${c.channel_id}">
    <div class="card-body">${avatar}<h3>${escapeHtml(c.name)}</h3>
    <p class="meta">${escapeHtml(c.handle || '')} · ${fmtSubs(c.subscribers)} subscribers ${graduatedBadgeHtml(c)} · ${escapeHtml(subLabel(c.sub_genre || ''))}${alsoLanesHtml(c)}</p>
    ${blurb ? `<p>${escapeHtml(blurb)}</p>` : ''}
    ${similars.length ? `<p><strong>Similar to ${similars.map(escapeHtml).join(', ')}</strong></p>` : ''}
    ${c.why_similar ? `<p class="meta">${escapeHtml(c.why_similar)}</p>` : ''}
    ${c.watch_first ? `<p><em>Watch first:</em> ${escapeHtml(c.watch_first)}</p>` : ''}
    <p class="meta rating-line" data-rating-for="channel:${c.channel_id}"></p>
    ${(c.genres || []).map((g) => `<span class="badge">${escapeHtml(g)}</span>`).join('')}
    <p class="meta"><a href="/channel/${c.channel_id}">View on SmallTube</a> · <a href="https://www.youtube.com/channel/${c.channel_id}" target="_blank" rel="noopener">Channel on YouTube ↗</a></p></div>
  </article>`;
}
// ---------- /channels browse (Update 114, Justin 2026-12-08) ----------
// Every channel on SmallTube, A to Z, at the shareable /channels route.
// Reuses the search page's channelCard() renderer. Client-side from
// allChannels (already loaded for the feed) — no new endpoint. Sorted
// alphabetically by name, rendered in chunks of 60 as the visitor
// scrolls (same append pattern as the feed) — never all 3,449 at once.
// The Tags/Filters panels on this page write to the SAME selections as
// the main feed (feedGenres, feedSubs, feedGraduatedOnly), so the feed
// and this list always agree; Kids mode narrows it the same way it
// narrows the feed (kids lanes are just tags in feedGenres).
const CHANNELS_PAGE_SIZE = 60;
let channelsList = []; // filtered + A–Z sorted channels for the current filter set
let channelsRenderedCount = 0;
function channelsFilteredList() {
  const list = (allChannels || []).filter((c) => {
    if (!channelMatchesGenres(c, feedGenres)) return false;
    if (feedSubs.size && ![...feedSubs].some((cap) => (c.subscribers || 0) <= cap)) return false;
    if (feedGraduatedOnly && !isGraduatedCh(c)) return false;
    return true;
  });
  return list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }));
}
function syncChannelsEnd() {
  const done = channelsRenderedCount >= channelsList.length;
  $('channelsEnd').classList.toggle('hidden', !done || !channelsList.length);
  const more = $('channelsLoadMoreBtn');
  if (more) more.classList.toggle('hidden', done);
}
function renderChannelsChunk() {
  if (currentSectionId !== 'channelsView') return;
  const chunk = channelsList.slice(channelsRenderedCount, channelsRenderedCount + CHANNELS_PAGE_SIZE);
  if (!chunk.length) { syncChannelsEnd(); return; }
  const tmp = document.createElement('div');
  tmp.innerHTML = chunk.map(channelCard).join('');
  const nodes = [...tmp.children];
  nodes.forEach((el) => el.onclick = (e) => { if (e.target.tagName !== 'A') navigate('/channel/' + el.dataset.id); });
  $('channelsGrid').append(...nodes);
  channelsRenderedCount += chunk.length;
  attachCardRatings(nodes);
  syncChannelsEnd();
}
function refreshChannelsGrid() {
  channelsList = channelsFilteredList();
  channelsRenderedCount = 0;
  $('channelsGrid').innerHTML = '';
  $('channelsCount').textContent = channelsList.length
    ? `${channelsList.length.toLocaleString()} channel${channelsList.length === 1 ? '' : 's'} — A to Z`
    : '';
  $('channelsEmpty').classList.toggle('hidden', channelsList.length > 0);
  if (!channelsList.length) $('channelsEmpty').textContent = 'No channels match those filters yet. Try widening the subscriber filter or a different tag.';
  renderChannelsChunk();
}
function rerenderChannelsGrid() {
  // Full channel records merge in after the first render (the slim list
  // has no blurb / similar lines) — rebuild the same number of cards
  // from the fuller records, keeping the visitor's place.
  const shown = channelsRenderedCount;
  channelsList = channelsFilteredList();
  channelsRenderedCount = 0;
  $('channelsGrid').innerHTML = '';
  while (channelsRenderedCount < shown && channelsRenderedCount < channelsList.length) renderChannelsChunk();
  syncChannelsEnd();
}
function showChannels() {
  showSection('channelsView');
  refreshChannelsGrid();
  // Full records (blurb, similar, why_similar) merge in the background
  // — re-render the same cards once they land so no card stays blank.
  ensureFullChannels().then(() => { if (currentSectionId === 'channelsView') rerenderChannelsGrid(); });
}
async function showWatch(videoId) {
  // The video may not be in the paged cache (direct link / refresh) —
  // fetch it individually from /api/video/:id in that case (Update 64).
  let v = videoByIdMap.get(videoId) || allVideos.find((x) => x.videoId === videoId);
  let ch = v ? channelById(v.channelId) : null;
  if (!v) {
    try {
      const r = await fetch('/api/video/' + encodeURIComponent(videoId));
      if (!r.ok) { navigate('/'); return; }
      const d = await r.json();
      v = d.video; ch = d.channel || null;
      noteAllVideo(v);
      if (ch) noteChannel(ch);
    } catch (e) { navigate('/'); return; }
  }
  if (!v) { navigate('/'); return; }
  if (!ch) ch = channelById(v.channelId);
  setPlayerSrc(`https://www.youtube.com/embed/${videoId}`);
  $('watchTitle').textContent = v.title;
  currentWatch = v;
  $('watchChannel').innerHTML = `${escapeHtml(v.channelName)} · ${fmtSubs(v.subscribers)} subscribers ${graduatedBadgeHtml(ch)}`;
  $('watchDate').textContent = watchMetaLine(v);
  $('watchLink').href = v.link;
  fillWatchAbout(v);
  // Related videos: same channel first, then other channels in the same
  // specific sub-genre. Clicking one navigates to its own watch page.
  // Update 108, item 11 (Adult cut): adult videos never reach these
  // lists — the server hides them from every endpoint (feed, channel
  // pages, search, /api/video/:id), so allVideos cannot contain one.
  // Update 111 item 19: one early-exit pass over allVideos (stop once
  // both lists have 6), using the prebuilt channelLanesMap — not two
  // full filters over ~36k videos with a per-video allChannels.find().
  const sameChannel = [], sameGenre = [];
  const chLanes = ch ? (channelLanesMap.get(ch.channel_id) || allSubGenres(ch)) : [];
  for (const x of allVideos) {
    if (sameChannel.length >= 6 && sameGenre.length >= 6) break;
    if (x.videoId === videoId) continue;
    if (x.channelId === v.channelId) { if (sameChannel.length < 6) sameChannel.push(x); }
    else if (ch && sameGenre.length < 6) {
      const lanes = channelLanesMap.get(x.channelId) || [];
      if (lanes.some((g) => chLanes.includes(g))) sameGenre.push(x);
    }
  }
  $('relatedSameChannel').innerHTML = sameChannel.length ? sameChannel.map(videoCard).join('') : '<p class="empty">No other videos from this channel cached yet.</p>';
  $('relatedSameGenre').innerHTML = sameGenre.length ? sameGenre.map(videoCard).join('') : '<p class="empty">No other videos in this tag cached yet.</p>';
  document.querySelectorAll('#related .card').forEach((el) => el.onclick = (e) => { if (e.target.closest('.desc-toggle')) return; const cl = e.target.closest('.channel-link'); if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; } navigate('/watch/' + el.dataset.id); });
  syncAdSlots();
  attachCardRatings($('related')); // Update 111 item 20(e): scope to the related lists only
  mountRating($('watchRating'), 'video', videoId, 'Rate this video:');
  if (ch) mountRating($('watchChannelRating'), 'channel', ch.channel_id, `Rate ${ch.name}:`);
  // Mobile-load fix (2026-12-04): if only the slim channel list has
  // landed, the about box above was filled from it (no Similar to /
  // why_similar yet). Re-fill it when the full records land, if the
  // visitor is still on this video.
  ensureFullChannels().then(() => { if (currentWatch && currentWatch.videoId === videoId) fillWatchAbout(currentWatch); });
  showSection('watchView');
}
// Mobile-load fix (2026-12-04): fills the watch page's "Similar to" box
// and its description blocks (Update 71 — the video's own description
// under "Actual video description", plus the channel blurb under
// "About {channel}" per Update 108 item 13) from the CURRENT
// channel record, so a re-fill after the full records land picks up the
// blurb / Similar to / why_similar that the slim record lacks.
function fillWatchAbout(v) {
  const ch = channelById(v.channelId) || null;
  // Prominent "Similar to" box under the player — a core feature, not a tooltip.
  // Manual curation from channels.json (sub_genre + similar_to + why_similar);
  // RSS does not provide genre or similar-to.
  // Update 71: the "About {channel}:" blurb paragraph is GONE from this
  // box — the channel description lives in the description blocks
  // below (watchDescHtml), not here. Similar-to / sub-genre /
  // why_similar / Watch first stay exactly as they were.
  $('watchAbout').innerHTML = ch ? `
    <h2>Similar to ${[...new Set(ch.similar_to || [])].map(escapeHtml).join(', ')}</h2>
    <p><strong>Tag:</strong> ${escapeHtml(subLabel(ch.sub_genre || ''))}${alsoLanesHtml(ch)}</p>
    <p>${escapeHtml(ch.why_similar || '')}</p>
    <p><em>Watch first:</em> ${escapeHtml(ch.watch_first || '')}</p>
    <p class="meta">${escapeHtml(ch.name)} · ${escapeHtml(ch.handle || '')} · ${fmtSubs(ch.subscribers)} subscribers ${graduatedBadgeHtml(ch)} (checked ${escapeHtml(ch.subscribers_checked || '2026-12-03')}) · ${(ch.genres || []).map(escapeHtml).join(', ')}</p>` : '';
  $('watchDesc').innerHTML = watchDescHtml(v, ch);
}
async function fetchChannelPage({ reset = false } = {}) {
  if (channelLoading || !currentChannelId) return;
  if (reset) { channelVideos = []; channelVideoIds = new Set(); channelRenderedCount = 0; channelOffset = 0; channelHasMore = true; }
  if (!channelHasMore) { renderChannelVideos(); return; }
  channelLoading = true;
  renderChannelVideos({ reset });
  try {
    // Channel pages always include that channel's Shorts (Update 69b) —
    // the main-feed default exclusion must never apply here.
    const r = await fetch(`/api/videos?channel=${encodeURIComponent(currentChannelId)}&shorts=1&limit=${FEED_PAGE_SIZE}&offset=${channelOffset}`);
    const d = await r.json();
    for (const v of (d.videos || [])) if (!channelVideoIds.has(v.videoId)) { channelVideoIds.add(v.videoId); channelVideos.push(v); }
    for (const v of (d.videos || [])) noteAllVideo(v); // Update 111 item 20(a)
    channelOffset += (d.videos || []).length;
    channelHasMore = !!d.hasMore;
  } catch (e) { /* keeps what it has; the sentinel retries on scroll */ }
  channelLoading = false;
  renderChannelVideos();
}
function renderChannelVideos(opts) {
  // Update 111 item 18: append-only (full rebuild only on reset).
  // Clicks are handled by the single delegated handler on
  // #channelVideoGrid (setupCardClickDelegation), not per-card onclick.
  const reset = !!(opts && opts.reset);
  const ch = channelById(currentChannelId) || {};
  const list = channelVideos;
  // "Videos loading" state (Update 27): status is null until the first
  // fetch for this channel, lastOk false when the last fetch failed.
  const emptyMsg = !ch.status
    ? 'Videos loading… the server is fetching this channel’s latest videos. Check back in a minute.'
    : (ch.status.lastOk === false
      ? 'Couldn’t fetch this channel’s videos right now. The server will retry on the next poll.'
      : 'No videos cached for this channel yet. Check back after the next poll.');
  if (reset || !$('channelVideoGrid').children.length) { $('channelVideoGrid').innerHTML = ''; channelRenderedCount = 0; }
  const chunk = list.slice(channelRenderedCount);
  if (chunk.length) {
    const tmp = document.createElement('div');
    tmp.innerHTML = insertInFeedAds(chunk.map(videoCard), channelRenderedCount).join('');
    const newNodes = [...tmp.children];
    $('channelVideoGrid').append(...newNodes);
    channelRenderedCount = list.length;
    attachCardRatings(newNodes);
  } else if (!list.length) {
    $('channelVideoGrid').innerHTML = channelLoading ? '<p class="empty">Loading videos…</p>' : `<p class="empty">${emptyMsg}</p>`;
  }
  const spin = $('channelLoading'); if (spin) spin.classList.toggle('hidden', !channelLoading);
  const end = $('channelEnd'); if (end) end.classList.toggle('hidden', channelLoading || channelHasMore || !list.length);
  syncAdSlots();
  const sen = $('channelSentinel'); if (sen) sen.classList.toggle('hidden', !channelHasMore);
}
// Mobile-load fix (2026-12-04): the channel header (blurb, Similar to,
// Watch first) is filled from the CURRENT channel record, so it can be
// re-rendered when the full records land after a slim first paint.
function renderChannelHeader(ch) {
  $('channelHeader').innerHTML = `
    ${avatarHtml(ch, true)}<h1>${escapeHtml(ch.name)}</h1>
    <p class="meta">${escapeHtml(ch.handle || '')} · ${fmtSubs(ch.subscribers)} subscribers ${graduatedBadgeHtml(ch)} (checked ${escapeHtml(ch.subscribers_checked || '2026-12-03')}) · ${escapeHtml(subLabel(ch.sub_genre || ''))}${alsoLanesHtml(ch)}</p>
    ${isGraduatedCh(ch) ? `<p class="meta">🎓 This channel joined SmallTube under 500K subscribers and has since grown past 500K. It stays listed. Its videos now appear at the very end of the main feed.</p>` : ''}
    <p>${escapeHtml(ch.blurb || ch.description || '')}</p>
    <div class="watch-about"><h2>Similar to ${[...new Set(ch.similar_to || [])].map(escapeHtml).join(', ')}</h2><p>${escapeHtml(ch.why_similar || '')}</p><p><em>Watch first:</em> ${escapeHtml(ch.watch_first || '')}</p></div>
    <div id="channelRating" class="rating"></div>
    <p><a href="https://www.youtube.com/channel/${ch.channel_id}" target="_blank" rel="noopener">Channel on YouTube ↗</a></p>
    <p class="meta">Videos come from this channel’s public RSS feed, which only returns the latest 15. Older videos appear here only after an optional backfill (see README).</p>`;
  mountRating($('channelRating'), 'channel', ch.channel_id, `Rate ${ch.name}:`);
}
async function showChannel(channelId) {
  const ch = channelById(channelId); if (!ch) { navigate('/'); return; }
  currentChannelId = channelId;
  renderChannelHeader(ch);
  // Mobile-load fix: if only the slim list has landed, the header above
  // is missing its blurb / Similar to. Re-render it when the full
  // records land, if the visitor is still on this channel.
  ensureFullChannels().then(() => { if (currentChannelId === channelId) { const full = channelById(channelId); if (full) renderChannelHeader(full); } });
  // Paged (Update 64): 15 videos max per channel from RSS, so this is
  // normally a single page — the pager still applies for backfilled
  // channels with more videos.
  showSection('channelView');
  fetchChannelPage({ reset: true });
}
// ---------- /shorts (Updates 36–40) ----------
// Separate vertical Shorts player at /shorts. The main feed stays mixed
// (Shorts + long-form together, newest first) — this page is an extra
// view, not a split of the main feed.
// Detection is best-effort (duration <= 180s, #shorts, or /shorts/ link);
// RSS has no isShort field. Navigation: touch swipe (native scroll +
// snap), mouse wheel (exactly one Short per wheel step, debounced),
// arrow keys, and on-screen up/down buttons.
// Seen-tracking (Update 38): a Short is marked seen after ~3s watched or
// played to the end, and seen Shorts are excluded from THIS feed only
// (Update 39) — they stay visible on the main feed, channel pages,
// search and watch pages.
const SHORTS_SEEN_KEY = 'smalltube-seen-shorts';
const SHORTS_SEEN_MAX = 2000;
const SHORTS_SEEN_AFTER_MS = 3000; // ~3 seconds actually watched counts as seen
let shortsList = [], currentShortIndex = 0, shortsReplay = false;
let shortsTimer = null, shortsSeenTimer = null, shortsScrollTimer = null, shortsWheelLock = 0, shortsFlushTimer = null;
let shortsPendingSeen = new Set(); // seen IDs waiting to be POSTed to the server

// ---------- Shorts sound persistence (Update 94, 2026-12-04) ----------
// Justin's report: every new Short started muted, even after he had
// unmuted the previous one. Root cause: shortItemHtml hardcoded
// mute=1 in every embed URL, there was no SmallTube sound state, and
// unmuting only lived inside that one iframe's own player — the next
// Short is a brand-new embed, so it started muted again.
// Fix: a persisted preference (localStorage, survives visits) +
// the YouTube IFrame API so the active player can be unmuted on
// activation. Default stays MUTED on first visit: browsers block
// autoplay-with-sound before any user interaction, so a sound-on
// first Short would be blocked / not autoplay at all. Once the user
// turns sound on (SmallTube toggle, or YouTube's own in-player mute
// button — detected by polling, see below), every Short after that
// loads unmuted and stays unmuted.
const SHORTS_SOUND_KEY = 'smalltube-shorts-sound';
let shortsSoundOn = false;
try { shortsSoundOn = localStorage.getItem(SHORTS_SOUND_KEY) === 'on'; } catch (e) { /* storage blocked — session-only, defaults muted */ }
function shortsEmbedUrl(videoId, autoplay, forceMute) {
  // Update 94 (second fix): autoplay is a parameter, not always 1.
  // Only the ACTIVE Short gets autoplay=1; neighbours are preloaded
  // PAUSED (autoplay=0) so the next Short does not play ~4-5s of
  // itself before the viewer scrolls to it. Activation (below) starts
  // the video from 0 via the IFrame API, or by rewriting the src to
  // the autoplay=1 URL when no API player exists yet.
  // Update 95: forceMute (third arg) forces mute=1 regardless of the
  // stored sound preference — used when STOPPING a Short, so no
  // deactivated Short is ever left unmuted.
  const mute = (forceMute || !shortsSoundOn) ? 1 : 0;
  return `https://www.youtube.com/embed/${videoId}?autoplay=${autoplay === false ? 0 : 1}&mute=${mute}&playsinline=1&enablejsapi=1`;
}
function syncShortsSoundBtn() {
  const btn = $('shortsSoundBtn');
  if (!btn) return;
  // Update 108 (Justin, 2026-12-07): the label stays "Sound" in both
  // states — only the speaker icon changes (muted 🔇 / unmuted 🔊).
  // The old label flipped between "🔇 Muted" and "🔊 Sound on".
  btn.textContent = shortsSoundOn ? '🔊 Sound' : '🔇 Sound';
  btn.setAttribute('aria-label', shortsSoundOn ? 'Mute Shorts sound' : 'Unmute Shorts sound');
  btn.title = shortsSoundOn ? 'Sound on. Tap to mute all Shorts' : 'Muted. Tap for sound on all Shorts';
}
function setShortsSoundPref(on, opts) {
  shortsSoundOn = !!on;
  try { localStorage.setItem(SHORTS_SOUND_KEY, shortsSoundOn ? 'on' : 'off'); } catch (e) { /* storage blocked — session-only */ }
  syncShortsSoundBtn();
  if (!opts || opts.apply !== false) applyShortsSoundToActive();
}
function activeShortsIframe() {
  const items = document.querySelectorAll('#shortsFeed .short-item');
  const el = items[currentShortIndex];
  return el ? el.querySelector('iframe') : null;
}
function applyShortsSoundToActive() {
  // Apply the stored preference to the CURRENT Short immediately.
  // Preferred path: the IFrame API player (no restart). Fallback: if
  // no API player exists for this iframe yet (API still loading /
  // blocked), rewrite the iframe src with the right mute flag — that
  // restarts the current Short, but guarantees the sound state.
  const fr = activeShortsIframe();
  if (!fr || !shortsIframeSrc(fr)) return;
  const v = shortsList[currentShortIndex];
  const p = v ? shortsPlayers.get(v.videoId) : null;
  if (p) {
    try { if (shortsSoundOn) { p.unMute(); p.playVideo(); } else p.mute(); } catch (e) { /* player not ready yet — onReady retries */ }
    return;
  }
  const want = `mute=${shortsSoundOn ? 0 : 1}`;
  if (!shortsIframeSrc(fr).includes(want)) setShortsIframeSrc(fr, shortsEmbedUrl(v.videoId));
}
function toggleShortsSound() { setShortsSoundPref(!shortsSoundOn); }
// ---------- Shorts no-early-play (Update 94, second fix) ----------
// Neighbours are preloaded PAUSED (autoplay=0) — the video data loads
// so scrolling feels instant, but nothing plays before the viewer
// arrives. These two helpers are the only places a Short starts or
// stops: activation seeks to 0 and plays (with the remembered sound
// state), deactivation pauses and rewinds to 0 so a scroll back also
// starts from the beginning.
// Update 95 (overlapping audio): deactivation was not guaranteed. The
// Update 94 pauseShortsNeighbour only called p.pauseVideo() when an
// API player existed, swallowed any failure with no fallback, and
// never muted — a player that is not ready yet (or a stale player left
// in the map after the feed was rebuilt) made the pause a silent
// no-op, so the old Short kept playing its audio under the new one.
// Now the stop is pause AND mute, each call guarded separately, with
// a guaranteed src-rewrite fallback, and setActiveShort stops the
// previous Short BEFORE activating the new one.
function activateCurrentShort() {
  const v = shortsList[currentShortIndex];
  if (!v) return;
  const fr = activeShortsIframe();
  if (!fr || !shortsIframeSrc(fr)) return;
  const p = shortsPlayers.get(v.videoId);
  if (p) {
    try { p.seekTo(0, true); if (shortsSoundOn) p.unMute(); p.playVideo(); } catch (e) { /* player not ready — onReady handles it */ }
    return;
  }
  // No API player yet (API still loading / blocked): if this iframe
  // was preloaded paused, rewrite its src to the autoplay=1 URL so
  // it starts from 0 now. If it already has autoplay=1, nothing to do.
  const src = shortsIframeSrc(fr);
  if (src && src.includes('autoplay=0')) setShortsIframeSrc(fr, shortsEmbedUrl(v.videoId, true));
}
function pauseShortsNeighbour(fr, videoId) {
  // A Short that stops being active must STOP — pause AND mute — and
  // rewind to 0, so returning to it starts from the beginning. Only
  // ever ONE Short may be playing audio at a time.
  // Update 95: the stop must be guaranteed even when the API cannot
  // do it. A READY player is paused, muted and rewound, each call
  // guarded separately so one failing call does not skip the others;
  // if pause or mute fails, fall through to the guaranteed stop. A
  // player that is not ready yet, or a stale one, is never trusted:
  // drop the map entry and reload the frame PAUSED and MUTED, which
  // cannot keep playing. The neighbour preload is untouched — the
  // iframe stays loaded and paused, and scrolling back re-activates
  // it from 0. Deliberately NOT destroyShortsPlayer() on this path:
  // destroy() removes the iframe element itself, and this neighbour's
  // iframe must survive for the preload and for scrolling back.
  const p = shortsPlayers.get(videoId);
  if (p && shortsPlayersReady.has(videoId)) {
    let stopped = true;
    try { p.pauseVideo(); } catch (e) { stopped = false; }
    try { p.mute(); } catch (e) { stopped = false; }
    try { p.seekTo(0, true); } catch (e) { /* rewind is cosmetic — a paused, muted Short makes no sound */ }
    if (stopped) return;
    // A ready player that would not pause/mute: fall through to the
    // guaranteed stop below.
  }
  // No player, not-ready player, or stale player: drop the map entry
  // (a stale player must never again be handed out for this iframe —
  // ensureShortsPlayer rebuilds it from the live iframe on next use)
  // and reload the frame paused and muted.
  if (p) shortsPlayers.delete(videoId);
  shortsPlayersReady.delete(videoId);
  const src = shortsIframeSrc(fr);
  if (src && (src.includes('autoplay=1') || !src.includes('mute=1'))) setShortsIframeSrc(fr, shortsEmbedUrl(videoId, false, true));
}
// YouTube IFrame API (Shorts only — the watch page keeps its plain
// embed, untouched). Loaded lazily on first /shorts visit so the main
// feed pays nothing for it. If it fails to load (offline/blocked),
// the mute=0/1 URL parameter still carries the preference for every
// newly loaded Short; only the in-player-unmute detection is lost.
let shortsYTReady = false, shortsYTLoading = false;
const shortsPlayers = new Map(); // videoId -> YT.Player for loaded Shorts iframes
// Update 95: videoIds whose API player has fired onReady. A player
// that has not fired onReady yet (or a stale one wrapping a detached
// iframe) must never be trusted to pause/mute — API calls on it are
// silent no-ops, which is how the old Short's audio kept playing.
const shortsPlayersReady = new Set();
function loadShortsYTAPI() {
  if (window.YT && window.YT.Player) { shortsYTReady = true; return; }
  if (shortsYTLoading) return;
  shortsYTLoading = true;
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.async = true;
  s.onerror = () => { shortsYTLoading = false; };
  document.head.appendChild(s);
}
window.onYouTubeIframeAPIReady = function () {
  shortsYTReady = true;
  // Players for iframes already loaded (e.g. the active Short) get
  // created now; later activations create theirs in setActiveShort.
  document.querySelectorAll('#shortsFeed .short-item iframe').forEach((fr) => {
    const item = fr.closest('.short-item');
    if (item) ensureShortsPlayer(fr, item.dataset.id);
  });
};
function ensureShortsPlayer(fr, videoId) {
  if (!videoId || !shortsYTReady || !window.YT || !window.YT.Player) return null;
  const existing = shortsPlayers.get(videoId);
  if (existing) {
    // Update 95: a map entry is only valid while it still wraps THIS
    // iframe. A cold re-visit / filter change rebuilds #shortsFeed
    // (innerHTML = ''), which detaches the old iframes — handing the
    // stale player back here made both activation (playVideo on a
    // detached player) and deactivation (pauseVideo on a detached
    // player) silent no-ops, so the old Short's audio kept playing
    // under the new one. getIframe() is the check; a stale entry is
    // dropped and a fresh player is built from the live iframe.
    let live = false;
    try { live = existing.getIframe() === fr; } catch (e) { live = false; }
    if (live) return existing;
    shortsPlayers.delete(videoId);
    shortsPlayersReady.delete(videoId);
  }
  if (!shortsIframeSrc(fr)) return null;
  try {
    const p = new window.YT.Player(fr, { videoId, events: {
      // Update 94 (second fix): onReady only starts the video if this
      // Short is STILL the active one — a neighbour's player becoming
      // ready after the viewer scrolled past must not start it
      // playing off-screen. Activation seeks to 0 first, so a
      // preloaded Short always starts from the beginning.
      // Update 95: onReady also marks the player ready, so pause /
      // mute calls on it can be trusted (see pauseShortsNeighbour).
      onReady: () => { shortsPlayersReady.add(videoId); if (shortsList[currentShortIndex] && shortsList[currentShortIndex].videoId === videoId) { try { p.seekTo(0, true); if (shortsSoundOn) p.unMute(); p.playVideo(); } catch (e) { /* retry via activation below */ } } },
      onStateChange: (ev) => { if (shortsSoundOn && shortsList[currentShortIndex] && shortsList[currentShortIndex].videoId === videoId && ev.data === window.YT.PlayerState.PLAYING) { try { if (p.isMuted()) p.unMute(); } catch (e) { /* ignore */ } } },
    } });
    shortsPlayers.set(videoId, p);
    return p;
  } catch (e) { return null; }
}
function destroyShortsPlayer(videoId) {
  const p = shortsPlayers.get(videoId);
  if (!p) return;
  shortsPlayers.delete(videoId);
  shortsPlayersReady.delete(videoId); // Update 95: readiness dies with the player
  try { p.destroy(); } catch (e) { /* iframe already gone */ }
}
// In-player unmute detection: the YouTube IFrame API has no volume
// event, so poll the active player ~1s while on /shorts. One-way
// only — an unmuted player flips the stored preference ON (the user
// unmuted inside YouTube's own controls, so the next Short should
// have sound too). A muted player never flips it OFF here: a muted
// autoplay is also what a browser-blocked sound-on load looks like,
// and flipping off on that would silently undo the user's choice.
// Turning sound off is done with the SmallTube toggle, which mutes
// the active player immediately.
let shortsSoundPollTimer = null;
function startShortsSoundPoll() {
  if (shortsSoundPollTimer) return;
  shortsSoundPollTimer = setInterval(() => {
    // Update 111 item 20(g): stop the poll outright when the Shorts
    // view is hidden (leaving /shorts also stops it via stopShorts),
    // instead of ticking forever while hidden.
    if ($('shortsView').classList.contains('hidden')) { stopShortsSoundPoll(); return; }
    const v = shortsList[currentShortIndex];
    const p = v ? shortsPlayers.get(v.videoId) : null;
    if (!p) return;
    try { if (!shortsSoundOn && !p.isMuted()) setShortsSoundPref(true, { apply: false }); } catch (e) { /* player not ready */ }
  }, 1000);
}
function stopShortsSoundPoll() { if (shortsSoundPollTimer) { clearInterval(shortsSoundPollTimer); shortsSoundPollTimer = null; } }

function loadSeenLocal() {
  try { return new Set(JSON.parse(localStorage.getItem(SHORTS_SEEN_KEY) || '[]')); }
  catch (e) { return new Set(); }
}
function saveSeenLocal(set) {
  try { localStorage.setItem(SHORTS_SEEN_KEY, JSON.stringify([...set].slice(0, SHORTS_SEEN_MAX))); } catch (e) { /* storage full/blocked — server copy still works */ }
}
function markSeenLocal(videoId) {
  if (!videoId) return;
  const set = loadSeenLocal();
  if (set.has(videoId)) return;
  set.add(videoId);
  saveSeenLocal(set);
  shortsPendingSeen.add(videoId);
  flushPendingSeen();
}
function flushPendingSeen() {
  // Batch the POST so rapid scrolling does not spam the server.
  if (shortsFlushTimer) return;
  shortsFlushTimer = setTimeout(async () => {
    shortsFlushTimer = null;
    const ids = [...shortsPendingSeen];
    shortsPendingSeen = new Set();
    if (!ids.length) return;
    try { await fetch('/api/shorts/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ videoIds: ids }) }); } catch (e) { /* seen list lives in localStorage too — will re-sync next visit */ }
  }, 2000);
}
async function syncSeenFromServer() {
  // Merge the server's seen list (Postgres, or in-memory) with the
  // browser's localStorage copy, then push anything the server lacks.
  // In local-file mode the server forgets on redeploy — the browser copy
  // re-teaches it here, so the list survives for a returning browser.
  try {
    const r = await fetch('/api/shorts/seen');
    const d = await r.json();
    const merged = loadSeenLocal();
    (d.seen || []).forEach((id) => merged.add(id));
    saveSeenLocal(merged);
    const serverSet = new Set(d.seen || []);
    const missing = [...merged].filter((id) => !serverSet.has(id));
    if (missing.length) await fetch('/api/shorts/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ videoIds: missing.slice(0, 500) }) });
    return merged;
  } catch (e) { return loadSeenLocal(); }
}
async function resetSeenList() {
  try { await fetch('/api/shorts/seen/reset', { method: 'POST' }); } catch (e) { /* server copy may lag — local copy is cleared below */ }
  try { localStorage.removeItem(SHORTS_SEEN_KEY); } catch (e) { /* ignore */ }
  shortsReplay = false;
  // Update 79: reset-seen must refetch — the cached list was built with
  // seen Shorts excluded, so reusing it would keep them hidden.
  shortsCacheKey = '';
  showShorts();
}
function shortItemHtml(v) {
  const ch = channelById(v.channelId) || {};
  return `<article class="short-item" data-id="${v.videoId}">
    <div class="short-player"><iframe data-src="${shortsEmbedUrl(v.videoId, false).replace(/&/g, '&amp;')}" src="" title="${escapeHtml(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"></iframe></div>
    <!-- Update 94: enablejsapi=1 is now on the embed URL (see
         shortsEmbedUrl) so the IFrame API can unmute the active
         player when the stored sound preference is on. The mute flag
         in the URL follows that preference at render time; players
         already rendered get the current flag when setActiveShort
         assigns their src (it rebuilds the URL, it does not trust the
         stale data-src). The data-src here is the PAUSED preload
         (autoplay=0) — setActiveShort gives the active Short the
         autoplay=1 URL instead; see the second Update 94 fix. -->
    <!-- Update 77: NO allowfullscreen on Shorts iframes — YouTube's own
         fullscreen button traps the video and breaks scrolling to the
         next Short. Update 95: native fullscreen is now on #shortsWrap
         (the container), NOT on the iframe — see
         toggleShortsFullscreen below — so the iframes still carry no
         allowfullscreen and YouTube can never take over. The watch page
         keeps allowfullscreen; only Shorts drops it. -->
    <div class="short-info">
      <button class="short-info-close" type="button" aria-label="Close description and rating">✕</button>
      <h3>${escapeHtml(v.title)}</h3>
      <p class="meta"><a href="/channel/${v.channelId}" class="channel-link" data-channel="${v.channelId}">${escapeHtml(v.channelName)}</a> · ${fmtSubs(v.subscribers)} subs</p>
      <p class="meta">${dateLine(v.publishedAt)}${v.durationSeconds ? ' · ' + fmtDuration(v.durationSeconds) : ''} · ${escapeHtml(subLabel((v.videoGenres && v.videoGenres[0]) || ch.sub_genre || ''))}</p>
      <div id="short-rate-${v.videoId}" class="rating short-rating"></div>
      <p><a href="/watch/${v.videoId}" class="short-watch-link" data-id="${v.videoId}">Open watch page →</a></p>
    </div>
  </article>`;
}
// ---------- Shorts session cache (Update 79) ----------
// The loaded Shorts list AND its rendered items stay in memory across
// tab switches within the session, so returning to /shorts is instant
// instead of redoing the whole chain (seen-sync, list fetch, render,
// iframe) on every visit — the main feed already behaved this way, and
// the delay happened even with the site awake, so it was never the
// Render sleep. Only refetch when the filters changed, the list is
// empty, the user hits Refresh (a browser refresh is a cold load by
// nature — JS memory is wiped), or the cached list is older than
// SHORTS_CACHE_TTL_MS (~10 min). Reset-seen invalidates the cache
// explicitly (see resetSeenList); Replay/Back-to-unseen change the
// replay flag, which is part of the key, so they refetch too.
let shortsCacheKey = '';
let shortsCacheAt = 0;
const SHORTS_CACHE_TTL_MS = 10 * 60 * 1000;
function shortsCacheKeyFor() {
  return [...shortsGenres].sort().join(',') + '|' + [...shortsSubs].sort((a, b) => a - b).join(',') + '|' + (shortsReplay ? 'replay' : 'unseen') + '|' + (shortsIncludeGraduated ? 'grad' : 'nograd') + '|' + (shortsMaxLength || 'any');
}
function pruneSeenFromShortsCache() {
  // Drop Shorts marked seen since the list was loaded, using the LOCAL
  // seen list (synchronous — no network). Keeps "seen Shorts never show
  // again" true inside a cached session. Skipped in replay mode, where
  // seen Shorts are intentionally shown. Returns true if anything
  // remains; the caller refetches when it returns false. DOM order
  // matches shortsList order (append-only, in order), so indices line
  // up; the current index is adjusted by how many items before it were
  // removed, and if the current Short itself was pruned the item now at
  // that index (the next unseen one) becomes current.
  if (shortsReplay || !shortsList.length) return shortsList.length > 0;
  const seen = loadSeenLocal();
  const items = [...document.querySelectorAll('#shortsFeed .short-item')];
  let removedBefore = 0, removedAny = false;
  items.forEach((el, i) => {
    if (!seen.has(el.dataset.id)) return;
    removedAny = true;
    if (i < currentShortIndex) removedBefore++;
    destroyShortsPlayer(el.dataset.id); // Update 95: no stale player for a removed item
    el.remove();
  });
  if (!removedAny) return true;
  shortsList = shortsList.filter((v) => !seen.has(v.videoId));
  currentShortIndex = Math.max(0, Math.min(currentShortIndex - removedBefore, shortsList.length - 1));
  return shortsList.length > 0;
}
async function showShorts() {
  showSection('shortsView');
  // Update 94: Shorts sound — load the IFrame API (once), show the
  // stored sound state on the toggle, and start the in-player
  // unmute poll for this visit.
  loadShortsYTAPI();
  syncShortsSoundBtn();
  startShortsSoundPoll();
  // Genre + subs filter state lives in the URL (Update 40) so a filtered
  // /shorts view can be shared/linked: /shorts?genre=a,b&subs=10000,50000.
  // Legacy ?maxSubs= (single cap) is still parsed.
  const params = new URLSearchParams(location.search);
  shortsGenres.clear();
  // Update 76: ?genre= and ?genres= both parsed; bare parent ids
  // ('rc') become parent tokens ('parent:rc').
  [...(params.get('genre') || '').split(','), ...(params.get('genres') || '').split(',')].map((s) => s.trim()).filter(Boolean).forEach((g) => shortsGenres.add(normaliseGenreToken(g)));
  // Single-select (2026-12-04, Justin): a shared /shorts link may still
  // carry several caps (?subs=1000,50000) — the server filters by the
  // highest anyway, so keep only that one as the active cap.
  shortsSubs.clear();
  const urlCaps = (params.get('subs') || '').split(',').map((s) => Number(s)).filter((n) => SUBS_OPTIONS.includes(n));
  shortsIncludeGraduated = params.get('graduated') === '1';
  const legacyMax = Number(params.get('maxSubs') || '');
  if (SUBS_OPTIONS.includes(legacyMax)) urlCaps.push(legacyMax);
  if (urlCaps.length) shortsSubs.add(Math.max(...urlCaps));
  // Update 112 follow-up: ?maxLength=60|120|180 from the URL (shared /
  // linked Shorts views). Any other value means Any (no cap).
  const urlMaxLength = Number(params.get('maxLength') || '');
  shortsMaxLength = [60, 120, 180].includes(urlMaxLength) ? urlMaxLength : null;
  syncPanelChecks(); syncToolbarLabels();
  const key = shortsCacheKeyFor();
  const cacheUsable = shortsList.length > 0
    && key === shortsCacheKey
    && Date.now() - shortsCacheAt < SHORTS_CACHE_TTL_MS
    && $('shortsFeed').children.length > 0;
  if (cacheUsable) {
    // Cache hit: resume in place — no clear, no refetch. The seen-sync
    // still runs in the background so the local/server lists stay in
    // step. The iframe srcs were stripped on leaving (stopShorts), so
    // setActiveShort restores the current Short and its neighbours;
    // scrollTop is restored explicitly because the feed was hidden.
    syncSeenFromServer();
    if (pruneSeenFromShortsCache()) {
      const feed = $('shortsFeed');
      feed.scrollTop = currentShortIndex * feed.clientHeight;
      setActiveShort(currentShortIndex, { scroll: false });
      updateShortsEndState();
      return;
    }
    // Pruning emptied the list (everything seen since) — fall through
    // to a refetch below.
  }
  // Cold visit (or stale list / changed filters / empty list): full load.
  // Update 79: the seen-sync and the list fetch run in PARALLEL — the
  // server already filters seen itself, so the client sync must not
  // block the list. The sync still completes (awaited at the end) so its
  // merged list is in place for later visits. (The local-seen bridge
  // filter in fetchShortsPage covers the window before the server learns
  // this browser's locally-seen ids.)
  const seenSync = syncSeenFromServer();
  // Chunked load (Update 64): first 50 Shorts now, more appended as the
  // viewer swipes near the end (fetchShortsPage, triggered in
  // setActiveShort). The feed element is cleared for a fresh visit.
  // Update 95: destroy every API player BEFORE wiping the feed DOM —
  // otherwise the map keeps stale players wrapping detached iframes,
  // and ensureShortsPlayer would hand them back for the rebuilt items
  // (see the getIframe() guard there).
  [...shortsPlayers.keys()].forEach(destroyShortsPlayer);
  shortsList = [];
  shortsOffset = 0;
  shortsHasMore = true;
  shortsTotalAll = 0;
  shortsTotalUnseen = 0;
  shortsSeenCount = 0;
  currentShortIndex = 0;
  $('shortsFeed').innerHTML = '';
  await fetchShortsPage();
  setActiveShort(0, { scroll: false });
  shortsCacheKey = key;
  shortsCacheAt = Date.now();
  await seenSync;
}
async function fetchShortsPage() {
  // Chunked loading (Update 64): 50 Shorts at a time, appended as the
  // viewer swipes near the end — the whole unseen-Shorts list is never
  // fetched or rendered at once. Appends DOM nodes (no innerHTML
  // rebuild) so scroll position is never lost.
  if (shortsLoading || !shortsHasMore) return;
  shortsLoading = true;
  const q = new URLSearchParams();
  // Update 76: expand parent tokens to subcategory slugs for the
  // server (which only understands slugs); the client-side re-filter
  // below still uses the raw token set via videoMatchesGenres
  // (Update 107 — was channelMatchesGenres; Shorts is a video feed).
  const expandedShorts = expandGenreTokens(shortsGenres);
  if (expandedShorts.length === 1) q.set('genre', expandedShorts[0]);
  if (expandedShorts.length > 1) q.set('genres', expandedShorts.join(','));
  if (shortsSubs.size) q.set('maxSubs', String(Math.max(...shortsSubs)));
  if (shortsIncludeGraduated) q.set('graduated', '1');
  if (shortsMaxLength) q.set('maxLength', String(shortsMaxLength)); // Update 112 follow-up: max-length cap
  if (shortsReplay) q.set('includeSeen', '1');
  q.set('limit', '50');
  q.set('offset', String(shortsOffset));
  try {
    const r = await fetch('/api/shorts?' + q.toString());
    const d = await r.json();
    let videos = d.videos || [];
    if (shortsGenres.size > 1) videos = videos.filter((v) => videoMatchesGenres(v, shortsGenres));
    if (!shortsReplay) {
      // Update 79: bridge for the parallel seen-sync (showShorts no
      // longer awaits it before fetching the list). The server filters
      // seen itself, but it may not yet know ids this browser marked
      // seen — e.g. after a redeploy wiped its store, which the sync is
      // still re-teaching it. The local list is synchronous, so exclude
      // them here too; the old sequential code got the same result by
      // syncing first. Skipped in replay mode, where seen Shorts are
      // intentionally shown.
      const seenLocal = loadSeenLocal();
      if (seenLocal.size) videos = videos.filter((v) => !seenLocal.has(v.videoId));
    }
    const known = new Set(shortsList.map((v) => v.videoId));
    const fresh = videos.filter((v) => !known.has(v.videoId));
    shortsList.push(...fresh);
    // Update 79: the offset is a SERVER-side cursor, so it advances by
    // the server's page size, not by the client-filtered count. The old
    // code advanced by the filtered count, which could stall pagination
    // (a page filtered down to zero fresh items never advanced the
    // offset, so the same page was fetched again on every swipe) — the
    // new local-seen filter above would have made that stall reachable.
    shortsOffset += (d.videos || []).length;
    shortsHasMore = !!d.hasMore;
    shortsTotalAll = d.totalAll || 0;
    shortsTotalUnseen = d.total || 0;
    shortsSeenCount = d.seenCount || 0;
    appendShortItems(fresh);
    // Update 79: the first Short's iframe src is set as soon as the
    // first items exist — BEFORE the ratings round trip below — so the
    // embed starts loading while ratings are still in flight. Only when
    // the viewer is on the first Short: later pages must not re-arm the
    // (long since scrolled-past) first item's iframe. setActiveShort
    // below would set it too, but only after the ratings fetch.
    // Update 94 (second fix): this first item IS the active Short, so
    // it gets the autoplay=1 URL — not the paused data-src.
    if (fresh.length && currentShortIndex === 0) {
      const fr = document.querySelector('#shortsFeed .short-item iframe');
      if (fr && !shortsIframeSrc(fr)) setShortsIframeSrc(fr, shortsEmbedUrl(shortsList[0].videoId, true));
    }
    if (fresh.length) await fetchRatings(fresh.map((v) => 'video:' + v.videoId));
    fresh.forEach((v) => mountShortRating(document.getElementById('short-rate-' + v.videoId), v.videoId)); // Update 114: Shorts panel gets the bare-thumbs variant only
  } catch (e) { /* keeps what it has; swiping near the end retries */ }
  shortsLoading = false;
  updateShortsEndState();
}
function appendShortItems(videos) {
  if (!videos.length) return;
  $('shortsFeed').insertAdjacentHTML('beforeend', videos.map(shortItemHtml).join(''));
  document.querySelectorAll('#shortsFeed .channel-link').forEach((a) => { if (!a.dataset.wired) { a.dataset.wired = '1'; a.onclick = (e) => { e.preventDefault(); navigate('/channel/' + a.dataset.channel); }; } });
  document.querySelectorAll('#shortsFeed .short-watch-link').forEach((a) => { if (!a.dataset.wired) { a.dataset.wired = '1'; a.onclick = (e) => { e.preventDefault(); navigate('/watch/' + a.dataset.id); }; } });
  $('shortsEmpty').classList.add('hidden');
}
function updateShortsEndState() {
  // End state (Update 38): every Short in this filter has been seen.
  const genreLabel = shortsGenres.size === 1 ? genreTokenLabel([...shortsGenres][0]) : ''; // Update 76: a parent token shows its parent label, e.g. "RC", not "parent:rc"
  const allSeen = shortsTotalAll > 0 && shortsTotalUnseen === 0 && !shortsReplay;
  $('shortsEnd').classList.toggle('hidden', !allSeen);
  if (allSeen) {
    $('shortsEndText').textContent = genreLabel
      ? `You've seen all the ${genreLabel} Shorts for now. New ones will show up as creators upload.`
      : `You've seen all the Shorts for now. New ones will show up as creators upload.`;
    $('shortsEndAllBtn').classList.toggle('hidden', !(shortsGenres.size || shortsSubs.size || shortsIncludeGraduated || shortsMaxLength));
  }
  $('shortsEmpty').classList.toggle('hidden', shortsList.length > 0 || allSeen);
  $('shortsEmpty').textContent = shortsTotalAll === 0
    ? 'No Shorts found yet. Durations are still being fetched for some videos, so check back after the next poll.'
    : 'No unseen Shorts match those filters. Try a different tag.';
  // Shorts counter (Update 111): show totalAll — the whole pool —
  // as the pool size, so the number does not fall as the viewer
  // watches (total, the unseen count, shrinks; totalAll does not).
  // The "You've seen all the Shorts" empty state (total 0 but
  // totalAll > 0) is unchanged — see updateShortsEndState's allSeen.
  $('shortsSeenLine').textContent = shortsSeenCount ? `Seen: ${shortsSeenCount} of ${shortsTotalAll} Short${shortsTotalAll === 1 ? '' : 's'} hidden from this feed.` : (shortsTotalAll ? `${shortsTotalAll} Short${shortsTotalAll === 1 ? '' : 's'} in this feed.` : '');
  $('shortsReplayNote').classList.toggle('hidden', !shortsReplay);
  syncAdSlots();
}
function shortsFiltersChanged() {
  // Changing genre/sub-count resets the player to the first unseen Short
  // in that filter (Update 40) and writes the filter into the URL.
  const q = new URLSearchParams();
  if (shortsGenres.size) q.set('genre', [...shortsGenres].join(','));
  if (shortsSubs.size) q.set('subs', [...shortsSubs].sort((a, b) => a - b).join(','));
  if (shortsIncludeGraduated) q.set('graduated', '1');
  if (shortsMaxLength) q.set('maxLength', String(shortsMaxLength)); // Update 112 follow-up: max-length cap, shareable in the URL like genre/subs
  shortsReplay = false; // changing genre leaves replay mode
  navigate('/shorts' + (q.toString() ? '?' + q.toString() : ''));
}
function setActiveShort(idx, opts) {
  if (!shortsList.length) return;
  idx = Math.max(0, Math.min(shortsList.length - 1, idx));
  // Update 95: stop the PREVIOUS Short BEFORE the new one starts —
  // pause + mute, with the src-rewrite fallback (see
  // pauseShortsNeighbour). Previously the old Short was only paused
  // as a side effect of the loop below, in DOM order — scrolling up,
  // the new Short started playing before the old one was paused, and
  // a failed pause had no fallback at all, so both audios played at
  // once. Skipped when the index does not change (initial load /
  // re-scroll after a layout change), so activation never restarts
  // the Short already playing.
  const prevIdx = currentShortIndex;
  if (prevIdx !== idx && shortsList[prevIdx]) {
    const prevEl = $('shortsFeed').children[prevIdx]; // Update 111 item 20(g): index the feed children directly, no full query
    const prevFr = prevEl ? prevEl.querySelector('iframe') : null;
    if (prevFr && shortsIframeSrc(prevFr)) pauseShortsNeighbour(prevFr, shortsList[prevIdx].videoId);
  }
  currentShortIndex = idx;
  // Update 108: the fullscreen info panel belongs to one Short — moving
  // to another Short shuts it, so the new Short starts clean.
  if (prevIdx !== idx) toggleShortsInfoPanel(false);
  // Chunked loading (Update 64): swiping near the end of the loaded
  // chunk fetches the next 50 Shorts before the viewer runs out.
  if (idx >= shortsList.length - 5) fetchShortsPage();
  const feed = $('shortsFeed');
  if (opts && opts.scroll !== false) feed.scrollTo({ top: idx * feed.clientHeight, behavior: 'smooth' });
  // Lazy-load iframes: only the active Short and its window have a src,
  // so only one video plays at a time. Update 94: the src is rebuilt
  // from shortsEmbedUrl() at assignment time (not copied from the
  // possibly stale data-src rendered earlier), so a sound preference
  // changed since render still lands on the next Short. The active
  // iframe gets an IFrame API player so it can be unmuted on
  // activation; stripped iframes have their players destroyed.
  // Update 94 (second fix): neighbours get the PAUSED preload
  // (autoplay=0) — they load data but do not play. Only the active
  // Short gets autoplay=1, and activation seeks it to 0 first (via
  // the API, or a src rewrite when no player exists yet), so the
  // viewer never arrives 4-5s into a Short. A Short that stops being
  // active is paused and rewound to 0.
  // Update 114 (Justin, 2026-12-08): the window is wider — 3 ahead,
  // 2 behind — so fast scrolling AND scrolling back start instantly.
  // Preloaded Shorts also get an IFrame API player at preload time
  // (ensureShortsPlayer below), so activation starts one through its
  // ALREADY-LOADED player (seek to 0, then play in
  // activateCurrentShort) instead of rewriting its src from
  // autoplay=0 to autoplay=1 — that rewrite was the reload that made
  // the next Short feel slow. A preloaded player can never start on
  // its own: ensureShortsPlayer's onReady only plays the Short that
  // is STILL active, and the embed URL is autoplay=0, so preloaded
  // Shorts stay paused at 0, silent, until the viewer scrolls to
  // them. Anything outside the window is still stripped (src cleared,
  // player destroyed), so memory stays bounded: at most 6 iframes
  // loaded at once (active + 3 ahead + 2 behind).
  // Update 111 item 20(g): touch ONLY the window and the previous
  // Short's window (which may now be out of range and need its src
  // stripped) — indexed via feed.children, never a query/touch of
  // every .short-item on every activation. Behaviour is unchanged:
  // active gets autoplay=1, neighbours get the paused preload,
  // anything further out is stripped.
  const feedItems = feed.children;
  const touchIdx = new Set();
  for (let i = idx - 2; i <= idx + 3; i++) touchIdx.add(i);
  for (let i = prevIdx - 2; i <= prevIdx + 3; i++) touchIdx.add(i);
  for (const i of touchIdx) {
    if (i < 0 || i >= shortsList.length) continue;
    const el = feedItems[i];
    if (!el) continue;
    const fr = el.querySelector('iframe');
    if (!fr) continue;
    const vid = shortsList[i].videoId;
    if (i === idx) {
      if (!shortsIframeSrc(fr)) setShortsIframeSrc(fr, shortsEmbedUrl(vid, true));
      ensureShortsPlayer(fr, vid);
      activateCurrentShort();
      // API unMute is the reliable path, but if the player is not
      // ready yet (API still loading) retry shortly after — the
      // URL mute flag already matches the preference, so a blocked
      // autoplay-with-sound is the only case this cannot fix until
      // the user interacts.
      if (shortsSoundOn) setTimeout(() => applyShortsSoundToActive(), 800);
    } else if (i >= idx - 2 && i <= idx + 3) {
      // Inside the window (3 ahead, 2 behind): paused preload, with
      // an API player created now so activation needs no src rewrite.
      // (Update 114 fix: the first version used strict i > idx - 2,
      // which silently stripped the 2nd-behind Short — the window was
      // really 1 behind + 3 ahead, not 2 + 3 as the comment said.)
      if (!shortsIframeSrc(fr)) setShortsIframeSrc(fr, shortsEmbedUrl(vid, false));
      else pauseShortsNeighbour(fr, vid);
      ensureShortsPlayer(fr, vid);
    } else {
      if (shortsIframeSrc(fr)) { destroyShortsPlayer(el.dataset.id); clearShortsIframeSrc(fr); }
    }
  }
  syncShortsSoundBtn();
  armShortsTimer();
  armSeenTimer();
  syncAdSlots();
}
function shortStep(dir) { setActiveShort(currentShortIndex + dir, { scroll: true }); }
function armShortsTimer() {
  // Auto-advance when the Short ends (Update 36). No YouTube IFrame API is
  // used — the known duration (+1s buffer) is the end signal. A Short with
  // unknown duration simply doesn't auto-advance.
  clearTimeout(shortsTimer);
  const v = shortsList[currentShortIndex];
  if (v && v.durationSeconds && v.durationSeconds > 0) {
    shortsTimer = setTimeout(() => { markSeenLocal(v.videoId); shortStep(1); }, (v.durationSeconds + 1) * 1000);
  }
}
function armSeenTimer() {
  // Mark seen after ~3s actually watched (Update 38) — NOT for flashing
  // past while scrolling fast. Whichever comes first: 3s, or played to
  // the end (armShortsTimer above also marks seen).
  clearTimeout(shortsSeenTimer);
  const v = shortsList[currentShortIndex];
  if (!v) return;
  shortsSeenTimer = setTimeout(() => markSeenLocal(v.videoId), SHORTS_SEEN_AFTER_MS);
}
function stopShorts() {
  clearTimeout(shortsTimer);
  clearTimeout(shortsSeenTimer);
  clearTimeout(shortsScrollTimer);
  stopShortsSoundPoll();
  // Leaving /shorts drops the API players with their iframes, so a
  // return visit builds fresh ones for the restored srcs.
  [...shortsPlayers.keys()].forEach(destroyShortsPlayer);
  // Update 95: leaving /shorts must also exit NATIVE fullscreen even if
  // the flag has not caught up yet (native entry is async — the
  // fullscreenchange event may not have fired before navigation).
  const wrapEl = $('shortsWrap');
  if (wrapEl && (document.fullscreenElement === wrapEl || document.webkitFullscreenElement === wrapEl)) {
    const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
    if (exitFs) { try { exitFs.call(document); } catch (e) { /* ignore */ } }
  }
  // Update 77: leaving /shorts exits fullscreen too, so the
  // fixed-position wrapper cannot linger over the next view.
  if (typeof setShortsFullscreen === 'function' && shortsFullscreen) setShortsFullscreen(false);
  document.querySelectorAll('#shortsFeed iframe').forEach((fr) => clearShortsIframeSrc(fr));
}
// Live duration updates (Update 21) + view counts (Update 71): every
// 60s, ask the server for the durations and view counts of the videos
// currently on screen and patch the badges / meta lines in place — no
// page reload, no manual refresh. New videos appear with no badge and no
// view count; both appear once the background fetch knows them.
async function refreshDurations() {
  if (document.hidden) return;
  // Update 111 item 20(f): ONE pass building a Map<videoId, card>
  // from the cards already on screen — no per-id
  // document.querySelector('.card[data-id=...]') scans and no per-id
  // allVideos.find(); video lookups go through videoByIdMap. Patches
  // are in place (badge elements / textContent / innerHTML of the one
  // meta line only) — no innerHTML rewrites of whole cards.
  const cardById = new Map();
  for (const el of document.querySelectorAll('.card[data-id]')) if (!cardById.has(el.dataset.id)) cardById.set(el.dataset.id, el);
  const ids = [...cardById.keys()];
  if (location.pathname.startsWith('/watch/') && currentWatch) ids.push(currentWatch.videoId);
  if (!ids.length) return;
  try {
    const r = await fetch('/api/durations?ids=' + encodeURIComponent(ids.join(',')));
    const d = await r.json();
    let changed = false;
    for (const [id, info] of Object.entries(d.durations || {})) {
      const v = videoByIdMap.get(id);
      if (v && !v.durationSeconds) { v.durationSeconds = info.seconds; v.durationSource = info.source; changed = true; }
      const card = cardById.get(id);
      const wrap = card ? card.querySelector('.thumb-wrap') : null;
      if (wrap && !wrap.querySelector('.duration-badge')) {
        const b = document.createElement('span');
        b.className = 'duration-badge'; b.textContent = fmtDuration(info.seconds);
        wrap.appendChild(b);
      }
      // A newly-known duration ≤180s can also newly qualify a video as a
      // Short — add the badge in place too (Update 52).
      if (wrap && looksLikeShort(v) && !wrap.querySelector('.short-badge')) {
        const s = document.createElement('span');
        s.className = 'short-badge'; s.textContent = '⚡ Short';
        wrap.appendChild(s);
      }
    }
    // Update 71: view counts arrive the same way — patch the cached
    // video, the card's meta line, and the watch meta line in place.
    // (Counts are as of the last server fetch, not live — the server
    // re-fetches them daily via the API; no "as of" text is shown.)
    for (const [id, info] of Object.entries(d.views || {})) {
      const v = videoByIdMap.get(id);
      if (v && v.viewCount == null) { v.viewCount = info.views; v.viewCountSource = info.source; }
      if (currentWatch && currentWatch.videoId === id) { currentWatch.viewCount = info.views; currentWatch.viewCountSource = info.source; }
      const card = cardById.get(id);
      if (card && v) {
        const meta = card.querySelector('.video-meta');
        if (meta) meta.textContent = cardMetaLine(v);
        // Update 108 (item 6): views live on line 1 now, so a late-arriving
        // view count patches the channel line too, not just the date line.
        const chan = card.querySelector('.channel-meta');
        if (chan) chan.innerHTML = cardChannelLineHtml(v);
      }
    }
    if (currentWatch && location.pathname.startsWith('/watch/')) {
      $('watchDate').textContent = watchMetaLine(currentWatch);
    }
    // A length range may newly match now that durations are known.
    if (changed && selectedLengths.length) resetFeed();
  } catch (e) { /* durations are optional — feed still works without them */ }
}
setInterval(refreshDurations, 60000);
// "N new videos" notification (Update 69, restored Update 114 — Justin,
// 2026-12-08): the server polls in the background on its own, so an
// already-open feed can go stale. Every 60s (same cadence as the
// duration check, no extra load worth naming) fetch the newest page of
// the plain main feed and count videos cached after the session
// baseline — the page is NEVER auto-reloaded under the visitor.
// Tapping the notification does a PLAIN page reload
// (location.reload()); the baseline survives it via sessionStorage,
// so the NEW badges are still on the same videos after the reload.
// No pinning, no in-place refresh, no /api/refresh — all of that stays
// removed. The count is the plain feed (long-form, newest first), so
// it only ever promises videos the feed can actually show.
async function checkForNewVideos() {
  if (document.hidden) return;
  if (!sessionNewBaseline) return;
  try {
    const r = await fetch('/api/videos?limit=100');
    const d = await r.json();
    const n = (d.videos || []).filter((v) => v.firstSeenAt && v.firstSeenAt > sessionNewBaseline).length;
    const btn = $('newVideosBtn');
    if (!btn) return;
    if (n > 0 && !$('feedView').classList.contains('hidden')) {
      btn.classList.remove('hidden');
      btn.textContent = `${n} new video${n === 1 ? '' : 's'} — refresh the page to see them`;
    } else {
      btn.classList.add('hidden');
    }
  } catch (e) { /* notification check is optional — feed still works without it */ }
}
setInterval(checkForNewVideos, 60000);
checkForNewVideos();
$('newVideosBtn').onclick = () => { location.reload(); };
let currentSectionId = 'feedView'; // the visible section, so syncAdSlots() knows the banner rule
function showSection(id) {
  currentSectionId = id;
  // Update 96 (restored Update 114): leaving the feed view does NOT
  // end the NEW batch — jumping to Shorts / a channel / search and back
  // keeps the badges, because the batch is the time-based baseline, not
  // a set that navigation can clear. It ends only when the tab session
  // ends (the sessionStorage baseline goes with the tab).
  ['watchView', 'channelView', 'aboutView', 'privacyView', 'feedView', 'searchView', 'shortsView', 'channelsView'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
  // /shorts immersive layout (Update 74): three-quarter player with the
  // Categories toolbar still on top — better than YouTube, which forces a
  // full-screen video with no category access. Removed on every other view.
  document.body.classList.toggle('shorts-immersive', id === 'shortsView');
  hideSuggestions();
  // Update 80: returning to the main feed re-renders the featured pick
  // from whatever feed videos are already loaded, so it is there even
  // when no fresh fetch happens (e.g. back from a watch page). If no
  // videos have loaded yet, buildFeatured() no-ops and the next
  // successful fetchFeedPage builds it.
  if (id === 'feedView') buildFeatured();
  // Top banner slot: hidden on the feed view — syncAdSlots() owns
  // the toggle, so it lives in one place.
  syncAdSlots();
  if (id !== 'watchView') { setPlayerSrc(''); currentWatch = null; }
  if (id !== 'shortsView') stopShorts();
  window.scrollTo(0, 0);
  // Update 79: navigation closes the expanded mobile search.
  const bar = document.querySelector('.topbar');
  if (bar) { bar.classList.remove('search-open'); const sb = $('searchIconBtn'); if (sb) sb.setAttribute('aria-expanded', 'false'); }
}
function route() {
  // Real separate pages: /watch/VIDEO_ID, /channel/CHANNEL_ID, /shorts,
  // /channels, /about, /privacy. The server serves index.html for each of these paths, and this
  // function renders the matching view. The homepage is only a grid of
  // thumbnails linking to /watch/ pages — videos never play inline there.
  const p = location.pathname || '/';
  if (p.startsWith('/watch/')) return showWatch(decodeURIComponent(p.slice(7).split('/')[0]));
  if (p.startsWith('/channel/')) return showChannel(decodeURIComponent(p.slice(9).split('/')[0]));
  if (p === '/shorts') return showShorts();
  if (p === '/channels') return showChannels();
  if (p === '/about') return showSection('aboutView');
  if (p === '/privacy') return showSection('privacyView');
  if (p === '/search') return showSearch(new URLSearchParams(location.search).get('q') || '');
  showSection('feedView'); render();
}
window.addEventListener('popstate', route);
document.addEventListener('click', (e) => {
  const t = e.target.closest('.desc-toggle');
  if (!t) return;
  const p = t.closest('.desc');
  const full = p.querySelector('.desc-full'), prev = p.querySelector('.desc-preview');
  if (!full || !prev) return;
  const expanding = full.classList.contains('hidden');
  full.classList.toggle('hidden', !expanding);
  prev.classList.toggle('hidden', expanding);
  // Update 71: flip the "Show more" / "Show less" label and the chevron.
  // (Falls back to the old plain-chevron text if the label spans are
  // missing, e.g. HTML cached from before this update.)
  const label = t.querySelector('.desc-toggle-label');
  const chev = t.querySelector('.desc-chevron');
  if (label) label.textContent = expanding ? 'Show less' : 'Show more';
  if (chev) chev.textContent = expanding ? '▾' : '▸';
  if (!label && !chev) t.textContent = expanding ? '▾' : '▸';
  t.setAttribute('aria-expanded', String(expanding));
  t.setAttribute('aria-label', expanding ? 'Collapse description' : 'Expand description');
});
$('searchInput').addEventListener('input', () => { clearTimeout(suggestTimer); suggestTimer = setTimeout(updateSuggestions, 200); });
$('searchInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); doSearch($('searchInput').value); }
  if (e.key === 'Escape') hideSuggestions();
});
// Update 85: the search box is type="search", so it has a native ×
// button — but nothing listened for the 'search' event it fires, so
// clicking × emptied the text while the results page stayed put (only
// the logo got you home). Now clearing the field navigates home.
$('searchInput').addEventListener('search', () => { if (!$('searchInput').value.trim()) { hideSuggestions(); if (location.pathname === '/search') navigate('/'); } });
document.addEventListener('click', (e) => { if (!e.target.closest('#searchWrap')) hideSuggestions(); });
// Clean toolbar (Update 53): two buttons + panels, counts on the buttons.
$('genresBtn').onclick = () => togglePanel('genresPanel');
$('filtersBtn').onclick = () => togglePanel('filtersPanel');
// Update 114: Channels button in the main feed toolbar — opens the
// /channels browse view (main feed only; Shorts and search keep their
// own toolbars). Back button and browser back both return to the feed.
$('channelsBtn').onclick = () => navigate('/channels');
$('channelsGenresBtn').onclick = () => togglePanel('channelsGenresPanel');
$('channelsFiltersBtn').onclick = () => togglePanel('channelsFiltersPanel');
$('channelsGenresClearBtn').onclick = () => { feedGenres.clear(); syncPanelChecks(); collapseUnselectedGroups($('channelsGenresPanel')); syncToolbarLabels(); syncFeedGenresUrl(); refreshChannelsGrid(); };
$('channelsFiltersClearBtn').onclick = () => { feedSubs.clear(); feedGraduatedOnly = false; syncPanelChecks(); syncToolbarLabels(); refreshChannelsGrid(); };
$('channelsBackBtn').onclick = () => navigate('/');
$('channelsLoadMoreBtn').onclick = () => renderChannelsChunk();
$('shortsGenresBtn').onclick = () => togglePanel('shortsGenresPanel');
$('shortsFiltersBtn').onclick = () => togglePanel('shortsFiltersPanel');
document.querySelectorAll('.panel-done').forEach((b) => b.onclick = closePanels);
$('genresClearBtn').onclick = () => { feedGenres.clear(); syncPanelChecks(); collapseUnselectedGroups($('genresPanel')); syncToolbarLabels(); syncFeedGenresUrl(); resetFeed(); };
$('shortsGenresClearBtn').onclick = () => { shortsGenres.clear(); syncPanelChecks(); collapseUnselectedGroups($('shortsGenresPanel')); shortsFiltersChanged(); };
$('filtersClearBtn').onclick = () => { feedSubs.clear(); feedGraduatedOnly = false; feedShowShorts = false; syncPanelChecks(); setLengths([], { renderNow: false }); syncToolbarLabels(); resetFeed(); };
$('shortsFiltersClearBtn').onclick = () => { shortsSubs.clear(); shortsIncludeGraduated = false; shortsMaxLength = null; syncPanelChecks(); shortsFiltersChanged(); };
// Panels close on outside click / Esc (Done buttons close their own).
document.addEventListener('click', (e) => { if (openPanelId && !e.target.closest('.toolbar-wrap')) closePanels(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openPanelId) closePanels(); });
// Length chips (Update 51): toggle one range on/off, OR within length.
document.querySelectorAll('.length-chip').forEach((b) => b.addEventListener('click', () => {
  const r = b.dataset.range;
  const next = selectedLengths.includes(r) ? selectedLengths.filter((x) => x !== r) : [...selectedLengths, r];
  setLengths(next);
}));
$('clearLengthBtn').onclick = () => setLengths([]);
$('sortSelect').addEventListener('change', async (e) => { sortMode = e.target.value; const sss = $('searchSortSelect'); if (sss) sss.value = sortMode; await applyTopSort(); resetFeed(); });
// Update 108 (2026-12-07, Justin): the feed-level clearFiltersBtn
// handler is gone with the button — see syncToolbarLabels. Clearing
// lives in the Categories / Filters panels only.
// Search results toolbar (Update 78): same buttons/panels as the
// homepage, but wired to the search page's own state + refreshSearch.
$('searchGenresBtn').onclick = () => togglePanel('searchGenresPanel');
$('searchFiltersBtn').onclick = () => togglePanel('searchFiltersPanel');
$('searchGenresClearBtn').onclick = () => { searchGenres.clear(); syncPanelChecks(); collapseUnselectedGroups($('searchGenresPanel')); syncSearchToolbarLabels(); refreshSearch(); };
$('searchFiltersClearBtn').onclick = () => { searchSubs.clear(); searchLengths = []; searchIncludeGraduated = false; syncPanelChecks(); syncSearchToolbarLabels(); refreshSearch(); };
document.querySelectorAll('.search-length-chip').forEach((b) => b.addEventListener('click', () => {
  const r = b.dataset.range;
  const next = searchLengths.includes(r) ? searchLengths.filter((x) => x !== r) : [...searchLengths, r];
  setSearchLengths(next);
}));
$('searchClearLengthBtn').onclick = () => setSearchLengths([]);
$('searchSortSelect').addEventListener('change', async (e) => {
  sortMode = e.target.value;
  const ss = $('sortSelect'); if (ss) ss.value = sortMode;
  await applyTopSort();
  refreshSearch();
});
// Update 82: the header search-type selector was removed (see the
// searchType note above), so there is no type button/menu to wire up.
// Update 108: the main-feed Videos/Channels radio toggle is gone too
// (feed is videos-only) — its change handler went with it. Channel
// search still works via the search page (see renderSearchVideos).
syncSearchToolbarLabels();
// Update 108 (item 9, Justin): search result-type selector — All /
// Channels / Videos chips in the search toolbar. Switching re-runs the
// current search with the new type immediately and persists the choice
// in the URL (?type=) via replaceState (no reload, no double search —
// refreshSearch does the work); the suggestion dropdown already
// respects searchType through searchQueryParams.
document.querySelectorAll('.search-type-btn').forEach((b) => b.onclick = () => {
  const t = b.dataset.type;
  if (t === searchType) return;
  searchType = t;
  syncSearchTypeButtons();
  if (!currentSearchQ) return;
  const p = new URLSearchParams({ q: currentSearchQ });
  if (searchType !== 'both') p.set('type', searchType);
  history.replaceState(null, '', '/search?' + p.toString());
  refreshSearch();
});
// Update 114 (Justin, 2026-12-08): the ↻ Refresh feed button and the
// in-place refresh system behind it (refreshFeedInPlace + /api/refresh)
// are REMOVED. YouTube has no refresh button and no auto-refresh —
// visitors just reload the page when they want fresh videos, and
// SmallTube now works the same way. The "N new videos" notification
// (checkForNewVideos, above) is the only refresh affordance left, and
// it does a plain page reload. No auto-refresh timer was added —
// Justin considered a 10-minute auto-refresh and rejected both
// versions (scroll compensation and top-only) as not efficient.
// Update 106: manual Load more button — same next-page fetch the
// sentinel observers trigger, so the feed can always advance.
const loadMoreBtn = $('loadMoreBtn');
if (loadMoreBtn) loadMoreBtn.onclick = () => { fetchFeedPage(); };
$('backBtn').onclick = () => { navigate('/'); };
$('channelBackBtn').onclick = () => { navigate('/'); };
$('aboutBackBtn').onclick = () => { navigate('/'); };
$('privacyBackBtn').onclick = () => { navigate('/'); };
$('homeBtn').onclick = () => { navigate('/'); };
$('shortsNavLink').onclick = (e) => { e.preventDefault(); navigate('/shorts'); };
$('kidsNavLink').onclick = (e) => { e.preventDefault(); applyKidsFilter(); };
$('graduatedNavBtn').onclick = () => { applyGraduatedFilter(); };
syncGraduatedNav();
// /shorts navigation (Update 37): wheel = exactly one Short per step.
$('shortsFeed').addEventListener('wheel', (e) => {
  e.preventDefault(); // no free-scroll: one wheel step = one Short, snap locks it
  const now = Date.now();
  if (now - shortsWheelLock < 600) return; // debounce: one fast flick must not skip several
  shortsWheelLock = now;
  shortStep(e.deltaY > 0 ? 1 : -1);
}, { passive: false });
// Touch swipe scrolls natively (scroll-snap locks each Short full-screen);
// sync the active Short + timers once the swipe settles.
$('shortsFeed').addEventListener('scroll', () => {
  clearTimeout(shortsScrollTimer);
  shortsScrollTimer = setTimeout(() => {
    const feed = $('shortsFeed');
    const idx = Math.round(feed.scrollTop / feed.clientHeight);
    if (idx !== currentShortIndex) setActiveShort(idx, { scroll: false });
  }, 120);
});
// Update 108 (Justin, 2026-12-07): swipe right opens the fullscreen
// info/rating panel, swipe left closes it. Horizontal-dominant only
// (|dx| > 50px and |dx| > 1.5x |dy|), so vertical swipes — the
// next/previous Short — are never hijacked, and taps (tiny dx/dy)
// do nothing. No preventDefault anywhere: scrolling stays native.
// Touches starting ON the YouTube iframe never reach the page (the
// iframe swallows them), so in portrait fullscreen the gesture is
// caught on the left-edge strip (#shortsEdgeSwipe, a page-owned
// target over the video's left edge) and on the wrapper itself
// (landscape letterbox areas + the open panel). The ★ Rate button
// is the always-working path. Only active in fullscreen — outside
// it the panel is always visible and there is nothing to open.
let shortsSwipeStart = null;
function shortsSwipeBegin(e) {
  const t = e.changedTouches && e.changedTouches[0];
  if (t) shortsSwipeStart = { x: t.clientX, y: t.clientY };
}
function shortsSwipeEnd(e) {
  if (!shortsSwipeStart || !shortsFullscreen) { shortsSwipeStart = null; return; }
  const t = e.changedTouches && e.changedTouches[0];
  if (!t) { shortsSwipeStart = null; return; }
  const dx = t.clientX - shortsSwipeStart.x, dy = t.clientY - shortsSwipeStart.y;
  shortsSwipeStart = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    if (dx > 0) toggleShortsInfoPanel(true);
    else toggleShortsInfoPanel(false);
  }
}
const shortsWrapTouchEl = $('shortsWrap');
if (shortsWrapTouchEl) {
  shortsWrapTouchEl.addEventListener('touchstart', shortsSwipeBegin, { passive: true });
  shortsWrapTouchEl.addEventListener('touchend', shortsSwipeEnd, { passive: true });
}
// Update 108: the panel's ✕ close button (one per Short, rendered in
// shortItemHtml). Delegated — the items are re-rendered per page.
$('shortsFeed').addEventListener('click', (e) => {
  if (e.target.closest('.short-info-close')) toggleShortsInfoPanel(false);
});
document.addEventListener('keydown', (e) => {
  if ($('shortsView').classList.contains('hidden')) return;
  // Update 95: Esc exits the FALLBACK near-fullscreen (the .shorts-full
  // class). In native fullscreen the browser exits itself on Esc and
  // fires fullscreenchange, which syncs the state — this handler is a
  // no-op safety net there, not the exit path.
  if (e.key === 'Escape' && shortsFullscreen) { e.preventDefault(); setShortsFullscreen(false); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); shortStep(1); }
  if (e.key === 'ArrowUp') { e.preventDefault(); shortStep(-1); }
});
// Shorts TRUE fullscreen (Update 95, 2026-12-04) — the browser's native
// Fullscreen API, on #shortsWrap (the container holding the feed, nav
// buttons and pills), NOT on the iframe. That distinction is the whole
// fix and the lesson of Update 77: the old code ALSO called
// requestFullscreen on #shortsWrap, but the Shorts iframes carried
// allowfullscreen, so the video could end up in YouTube's native
// fullscreen — the iframe traps the video there and wheel / arrow keys /
// on-screen buttons / swipe all stop reaching SmallTube, so the viewer
// cannot move to the next Short at all. The iframes STILL carry no
// allowfullscreen (see shortItemHtml), so YouTube can never take over:
// fullscreening the wrapper just hides the browser chrome (tabs,
// address bar, bookmarks bar) and makes our own player — feed, wheel
// handler, document key handler, nav buttons, sound toggle, fullscreen
// pill — fill the whole screen edge-to-edge. All four navigation modes
// are the SAME elements and code path as the normal panel, so they keep
// working inside native fullscreen, and the Update 94 sound /
// no-early-play behaviour rides along unchanged (players live inside
// the wrapper). Esc is handled by the browser itself in native mode
// (it exits and fires fullscreenchange); the keydown handler below is
// only the fallback-mode exit. Leaving /shorts exits it too (via
// stopShorts). Where the Fullscreen API is unavailable for a generic
// element — notably iPhone Safari, which only fullscreenes <video> —
// the button falls back to the old .shorts-full near-fullscreen class
// (6px inset + border frame), so it still does something useful.
let shortsFullscreen = false;
let shortsNativeFullscreen = false; // true only while the native API holds #shortsWrap
function isShortsFullscreen() { return shortsFullscreen; }
function shortsWrapEl() { return $('shortsWrap'); }
function shortsNativeFsEl() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}
function setShortsFullscreenState(on) {
  // The DOM half, shared by both paths and by the fullscreenchange
  // handler: body scroll lock, button labels, and a re-scroll to the
  // current Short (the feed height changes on enter/exit). The
  // .shorts-full class is the FALLBACK path only — it is never added in
  // native mode, where the :fullscreen CSS in style.css lays the
  // wrapper out edge-to-edge instead.
  shortsFullscreen = !!on;
  document.body.classList.toggle('shorts-full-active', shortsFullscreen);
  syncShortsFullscreenBtn();
  // Update 114: entering fullscreen no longer touches the info panel.
  // On wide screens it is always visible beside the video (normal and
  // fullscreen), so there is nothing to open; on narrow screens it is
  // a slide-over the viewer opens by swiping, and entering fullscreen
  // leaves it shut. Exiting fullscreen always shuts it, so a later
  // narrow-screen visit starts clean.
  const wrapEl = shortsWrapEl();
  if (wrapEl && !on) wrapEl.classList.remove('shorts-info-open');
  // The feed height changes when entering/exiting, so re-scroll to the
  // current Short instead of leaving the viewer stranded between two.
  setTimeout(() => { const feed = $('shortsFeed'); if (feed) feed.scrollTop = currentShortIndex * feed.clientHeight; }, 60);
}
function setShortsFullscreenFallback(on) {
  const el = shortsWrapEl();
  if (!el) return;
  el.classList.toggle('shorts-full', !!on);
  setShortsFullscreenState(on);
}
function setShortsFullscreen(on) {
  const el = shortsWrapEl();
  if (!el) return;
  if (on) {
    if (shortsFullscreen) return; // already fullscreen in either mode
    if (shortsNativeFsEl() === el) { shortsNativeFullscreen = true; setShortsFullscreenState(true); return; }
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req && document.fullscreenEnabled !== false) {
      // Native path: the fullscreenchange handler below sets the state
      // once the browser actually enters fullscreen. A rejected promise
      // (no user gesture, API blocked) falls back to the .shorts-full
      // class. Safari's webkitRequestFullscreen returns undefined, so
      // there is no promise to catch — entry is confirmed by the
      // fullscreenchange event, and if it never fires the button state
      // stays off and the next toggle retries.
      let p = null;
      try { p = req.call(el); } catch (e) { p = null; }
      if (p && typeof p.catch === 'function') p.catch(() => setShortsFullscreenFallback(true));
      return;
    }
    setShortsFullscreenFallback(true);
    return;
  }
  // Exiting.
  if (shortsNativeFsEl() === el) {
    // Native exit: the fullscreenchange handler clears the state (Esc
    // is the browser's own exit and fires the same event).
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) { try { const p = exit.call(document); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) { /* ignore */ } }
    return;
  }
  if (shortsNativeFullscreen) shortsNativeFullscreen = false; // native already gone (e.g. Esc) but flag lagging — just sync off
  setShortsFullscreenFallback(false);
}
function toggleShortsFullscreen() { setShortsFullscreen(!shortsFullscreen); }
// Update 108 (Justin, 2026-12-07), narrowed Update 114: the info panel
// (description + rating) on NARROW screens only. In narrow fullscreen
// the panel is hidden by default — clean video only — and this toggles
// it: swipe right, or the panel's ✕. On wide screens the panel is
// always visible beside the video (normal and fullscreen), so this
// function has nothing to do there. force sets it outright (swipe
// handlers). Moving to another Short shuts it (see setActiveShort).
function toggleShortsInfoPanel(force) {
  const el = shortsWrapEl();
  if (!el) return;
  const open = force != null ? force : !el.classList.contains('shorts-info-open');
  el.classList.toggle('shorts-info-open', open);
}
// Sync state both ways: Esc / browser exit fires fullscreenchange, and
// the button label must follow even though no SmallTube code ran.
function onShortsFullscreenChange() {
  const el = shortsWrapEl();
  const native = !!(el && shortsNativeFsEl() === el);
  if (native) {
    shortsNativeFullscreen = true;
    el.classList.remove('shorts-full'); // never mix the 6px-inset fallback class with native edge-to-edge
    setShortsFullscreenState(true);
  } else if (shortsNativeFullscreen) {
    // We were in native fullscreen and it just ended (Esc, browser UI,
    // or our own exit call) — clear the native flag and the state.
    shortsNativeFullscreen = false;
    if (el) el.classList.remove('shorts-full');
    setShortsFullscreenState(false);
  }
  // Otherwise: not native and never was — fallback mode manages its own
  // state, nothing to do here.
}
document.addEventListener('fullscreenchange', onShortsFullscreenChange);
document.addEventListener('webkitfullscreenchange', onShortsFullscreenChange);
function syncShortsFullscreenBtn() {
  // 2026-12-04 (Justin, desktop testing): the round side-column buttons
  // (up / down / fullscreen) were removed entirely — scroll wheel +
  // arrow keys navigate, and the labelled top pill is the fullscreen
  // control. This only syncs that pill now.
  const topBtn = $('shortsFullscreenTopBtn');
  if (topBtn) {
    topBtn.textContent = shortsFullscreen ? '✕ Exit fullscreen' : '⛶ Fullscreen';
    topBtn.setAttribute('aria-label', shortsFullscreen ? 'Exit fullscreen' : 'Fullscreen Shorts player');
    topBtn.title = shortsFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen';
  }
}
const shortsTopFsBtn = $('shortsFullscreenTopBtn');
if (shortsTopFsBtn) shortsTopFsBtn.onclick = toggleShortsFullscreen;
syncShortsFullscreenBtn();
// Update 94: SmallTube sound toggle for Shorts (top-left pill, next
// to the fullscreen pill). Flips the persisted preference and applies
// it to the current Short immediately.
const shortsSoundBtnEl = $('shortsSoundBtn');
if (shortsSoundBtnEl) shortsSoundBtnEl.onclick = toggleShortsSound;
syncShortsSoundBtn();
$('shortsReplayBtn').onclick = () => { shortsReplay = true; showShorts(); };
$('shortsResetBtn').onclick = () => resetSeenList();
$('shortsResetSeenBtn').onclick = () => resetSeenList();
$('shortsEndAllBtn').onclick = () => { shortsReplay = false; shortsGenres.clear(); shortsSubs.clear(); shortsIncludeGraduated = false; shortsMaxLength = null; syncPanelChecks(); collapseUnselectedGroups($('shortsGenresPanel')); navigate('/shorts'); };
$('shortsBackBtn').onclick = () => { shortsReplay = false; showShorts(); };
$('aboutBtn2').onclick = () => { navigate('/about'); };
// Suggest modal (Update 47) — header button, modal preferred over a
// separate page so the visitor stays where they were.
$('suggestBtn').onclick = () => openSuggestModal();
// Update 79: About-box "Suggest a channel" link opens the modal
// straight on the suggest-a-channel option.
const aboutSuggestLink = $('aboutSuggestLink');
if (aboutSuggestLink) aboutSuggestLink.onclick = (e) => { e.preventDefault(); openSuggestModal('channel'); };
// Update 79: mobile search icon toggles the expandable search field.
const searchIconBtn = $('searchIconBtn');
if (searchIconBtn) searchIconBtn.onclick = () => toggleMobileSearch();
document.addEventListener('click', (e) => {
  const bar = document.querySelector('.topbar');
  if (bar && bar.classList.contains('search-open') && !e.target.closest('.topbar')) toggleMobileSearch(false);
});
$('suggestClose').onclick = closeSuggestModal;
$('suggestBackdrop').onclick = closeSuggestModal;
$('suggestDone').onclick = closeSuggestModal;
$('suggestForm').addEventListener('submit', submitSuggestForm);
document.querySelectorAll('input[name="suggestType"]').forEach((r) => r.addEventListener('change', () => {
  const t = suggestType();
  $('suggestChannelFields').classList.toggle('hidden', t !== 'channel');
  $('suggestCommentFields').classList.toggle('hidden', t !== 'comment');
  $('suggestBugFields').classList.toggle('hidden', t !== 'bug');
}));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('suggestModal').classList.contains('hidden')) closeSuggestModal();
  // Update 79: Esc also closes the expanded mobile search.
  if (e.key === 'Escape') { const bar = document.querySelector('.topbar'); if (bar && bar.classList.contains('search-open')) toggleMobileSearch(false); }
});
// Update 114 (Justin, 2026-12-08): the toggle icon is a drawn inline
// SVG, not an emoji — moon on light (tap for dark), sun on dark (tap
// for light). CSS shows/hides the right SVG from data-theme (Update 85
// principle: the icon always derives from the CURRENT theme, so it can
// never disagree with the page). Missing data-theme attribute means
// light (the :root default). This only keeps the accessible label in
// sync with the theme you would switch TO.
function syncThemeBtn() { $('themeBtn').setAttribute('aria-label', document.documentElement.dataset.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); }
$('themeBtn').onclick = () => { const h = document.documentElement; const next = h.dataset.theme === 'dark' ? 'light' : 'dark'; h.dataset.theme = next; localStorage.setItem('smalltube-theme', next); syncThemeBtn(); };
const savedTheme = localStorage.getItem('smalltube-theme'); if (savedTheme) { document.documentElement.dataset.theme = savedTheme; } syncThemeBtn();
// ---------- Static feed layout (Update 106, 2026-12-06, Justin) ----------
// The Update 79/83 feed-wide mechanism lived here: once the visitor
// scrolled past the sidebar it hid the sidebar and jumped the grid
// 3-wide -> 4-wide. That scroll-triggered reflow flashed and jumped,
// so it was REMOVED outright — there is no layout switching on scroll
// any more. The sidebar is now a grid item inside .feed-layout in
// index.html (column 4, rows 1-3); rows 1-3 show 3 video cards +
// sidebar, row 4 onward is 4 videos across. Nothing in this file
// toggles the layout now.
// ---------- Infinite scroll observers (Update 64) ----------
// One sentinel per paged list; when it scrolls within 600px of the
// viewport, the next chunk loads. Loading spinner + "You're caught up"
// end state are rendered by each list's render function. No
// auto-loading happens while a list is hidden (its sentinel is hidden
// too). Very old browsers without IntersectionObserver simply don't
// auto-load — the Refresh button still works.
function setupScrollObservers() {
  if (!('IntersectionObserver' in window)) return;
  // Update 106 (2026-12-06): keep the observers referenced — an
  // unreferenced IntersectionObserver is eligible for garbage
  // collection in some browsers, which silently stops observation.
  // The live Update 105 test found the main feed stuck at 30 videos
  // with the sentinel never firing and no error anywhere; the server
  // pagination was verified correct, so the client now has redundant
  // loading paths: the observers below, the scroll fallback in
  // maybeLoadMoreOnScroll, and the manual Load more button.
  const watch = (id, fn, visible) => {
    const el = $(id);
    if (!el) return;
    const ob = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && visible()) fn();
    }, { rootMargin: '600px' });
    ob.observe(el);
    scrollObservers.push(ob);
  };
  watch('feedSentinel', () => fetchFeedPage(), () => !$('feedView').classList.contains('hidden'));
  // Update 94 (third fix): a SECOND observer on the same feed
  // sentinel, with a 2000px rootMargin, fires the background prefetch
  // well before the 600px consume trigger above — the backstop for
  // any case where the buffer was not already refilled right after
  // the last render (e.g. an earlier prefetch failed). The prefetch
  // only fetches one page and only when no buffer is full.
  const feedEl = $('feedSentinel');
  if (feedEl) {
    const preOb = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !$('feedView').classList.contains('hidden')) prefetchFeedPage();
    }, { rootMargin: '2000px' });
    preOb.observe(feedEl);
    scrollObservers.push(preOb);
  }
  watch('channelSentinel', () => fetchChannelPage(), () => !$('channelView').classList.contains('hidden'));
  watch('searchSentinel', () => fetchSearchPage(), () => !$('searchView').classList.contains('hidden'));
  watch('channelsSentinel', () => renderChannelsChunk(), () => !$('channelsView').classList.contains('hidden'));
  // Update 106: scroll-position fallback for the main feed — if the
  // sentinel observers ever fail to fire (as the live test showed),
  // a plain scroll/resize check loads the next page when the sentinel
  // is near the viewport. rAF-throttled; no-ops while a fetch is in
  // flight, while there is nothing more, or while the feed is hidden.
  let scrollFallbackQueued = false;
  const maybeLoadMoreOnScroll = () => {
    if (scrollFallbackQueued) return;
    scrollFallbackQueued = true;
    requestAnimationFrame(() => {
      scrollFallbackQueued = false;
      if ($('feedView').classList.contains('hidden')) return;
      if (!feedHasMore || feedLoading || !feedVideos.length) return;
      const sen = $('feedSentinel');
      if (!sen) return;
      if (sen.getBoundingClientRect().top <= window.innerHeight + 1200) fetchFeedPage();
    });
  };
  window.addEventListener('scroll', maybeLoadMoreOnScroll, { passive: true });
  window.addEventListener('resize', maybeLoadMoreOnScroll, { passive: true });
}
// Update 85: show the right page immediately, before the channel list
// finishes loading. load() awaits /api/channels before it calls route(),
// and on the free Render plan that fetch can take 20-30s on a cold
// start — until then every deep link (/privacy, /about, /shorts, /search)
// sat on the homepage feed ("Loading more videos…"), which is why the
// Privacy page looked broken in the live test even though its route and
// content were fine. Static pages need no data, so show them at once;
// load() still runs the full route() after the data lands, which fills
// in watch / channel / Shorts / search. Watch and channel links are
// deliberately NOT handled here — they need the channel lookup, and
// running them early would redirect home on empty data.
function routeEarly() {
  const p = location.pathname || '/';
  if (p === '/privacy') return showSection('privacyView');
  if (p === '/about') return showSection('aboutView');
  if (p === '/shorts') return showSection('shortsView');
  if (p === '/channels') return showSection('channelsView');
  if (p === '/search') return showSection('searchView');
}
// Update 111 item 18: ONE delegated click handler per card grid
// (#videoGrid, #searchVideoGrid, #channelVideoGrid) instead of a
// per-card onclick assigned on every render. Desc-toggle clicks and
// channel links are handled first, exactly as the old per-card
// handlers did; ad cards have no data-id and never navigate.
function cardGridClickHandler(e) {
  if (e.target.closest('.desc-toggle')) return;
  const cl = e.target.closest('.channel-link');
  if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; }
  const card = e.target.closest('.card[data-id]');
  if (card) navigate('/watch/' + card.dataset.id);
}
function setupCardClickDelegation() {
  for (const id of ['videoGrid', 'searchVideoGrid', 'channelVideoGrid']) {
    const g = $(id);
    if (g && !g.dataset.clickDelegated) { g.dataset.clickDelegated = '1'; g.addEventListener('click', cardGridClickHandler); }
  }
}
setupCardClickDelegation();
setupScrollObservers();
routeEarly();
load();

