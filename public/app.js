let allVideos = [], allChannels = [], activeTab = 'videos';
// Clean toolbar state (Update 53): multi-select genre + subscriber sets.
// Empty = no filtering. Feed selections live in memory (only length is in
// the URL, per Update 51); /shorts selections live in the URL (Update 40).
const feedGenres = new Set(); // Category tokens (Update 76): sub-genre slugs, e.g. 'true-crime-interrogation', and parent tokens, e.g. 'parent:rc' (a parent token means every subcategory under that parent; both count as 1 toward the Categories button total)
const feedSubs = new Set(); // subscriber "up to" caps, e.g. 10000, 250000
const shortsGenres = new Set();
const shortsSubs = new Set();
const SUBS_OPTIONS = [1000, 10000, 25000, 50000, 100000, 250000, 500000]; // Update 77: under-1K tier first — order is under 1K, 10K, 25K, 50K, 100K, 250K, 500K; both Filters panels and /shorts URL parsing read this one list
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
const escapeHtml = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Subcategory display labels (Update 78): proper title case. The slugs
// are all lowercase, so the label capitalises each word — display ONLY:
// slugs, ?genre= params and URLs are untouched, and parent labels (which
// are already properly capitalised in CATEGORIES_TREE) never pass through
// here. Acronyms/initialisms stay all-caps (DIY, RC, AI, TV, MMA, BBQ,
// NFL, WW2); small words (and, of, the, …) stay lowercase mid-label.
const SUB_LABEL_ACRONYMS = new Set(['diy', 'rc', 'ai', 'tv', 'mma', 'bbq', 'nfl', 'ww2']);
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
const channelById = (id) => allChannels.find((c) => c.channel_id === id);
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
  return `<span class="grad-badge" title="This channel joined SmallTube under 500K subscribers and has since grown past 500K — it stays listed.">🎓 Graduated${escapeHtml(when)}</span>`;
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
let feedGraduatedOnly = false; // Filters panel: "Graduated channels only"
let feedShowShorts = false; // Filters panel: "Show Shorts" — main feed default is OFF (Update 69b): long-form only unless opted in
let channelVideos = []; // current channel page's accumulated videos
let channelOffset = 0;
let channelHasMore = true;
let channelLoading = false;
let currentChannelId = null;
let channelsShown = 0; // Channels tab: how many channel cards rendered
let searchVideos = [];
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
  if (videoDesc && descDuplicatesBlurb(videoDesc, blurb)) {
    return `<h2>About ${escapeHtml(ch.name)}</h2>` + expandableDescHtmlForText(videoDesc);
  }
  if (videoDesc) {
    return `<h2>Actual video description</h2>` + expandableDescHtmlForText(videoDesc);
  }
  if (blurb) {
    return `<h2>About ${escapeHtml(ch.name)}</h2>` + expandableDescHtmlForText(blurb);
  }
  return '';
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
function ratingLine(r) {
  // Always show BOTH counts publicly (Update 12): never only a like %.
  if (!r || r.total === 0) return 'No votes yet — be the first to rate';
  const counts = `👍 ${r.up} · 👎 ${r.down}`;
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
      <button class="rate-btn${r.userVote === 'up' ? ' active' : ''}" data-vote="up" aria-label="Thumbs up">👍 ${r.up}</button>
      <button class="rate-btn${r.userVote === 'down' ? ' active' : ''}" data-vote="down" aria-label="Thumbs down">👎 ${r.down}</button>
      <span class="rating-text">${escapeHtml(r.display ? `${r.pct}% liked · ${r.total} votes` : ratingLine(r))}</span>
      ${r.frozen ? '<span class="rating-text">Voting frozen on this item.</span>' : ''}`;
    container.querySelectorAll('.rate-btn').forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const res = await fetch('/api/ratings/vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, id, vote: b.dataset.vote }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { container.querySelector('.rating-text').textContent = d.error || 'Vote failed — try again.'; return; }
      ratingCache[key] = d.rating;
      paint();
    });
  };
  paint();
}
async function attachCardRatings() {
  // Fill the rating line on every visible card (both counts, public).
  const els = [...document.querySelectorAll('.rating-line')];
  if (!els.length) return;
  const keys = els.map((el) => el.dataset.ratingFor);
  const cache = await fetchRatings(keys);
  els.forEach((el) => { const r = cache[el.dataset.ratingFor]; el.textContent = r && r.total > 0 ? ratingLine(r) : ''; });
}
// ---------- Creator search (Update 25) ----------
// Server-side search over channels.json + cached videos. Live dropdown
// suggestions (matching channels + videos, with sub count) as you type;
// Enter shows a results page: matching channels first, then matching
// videos. Update 78: a type selector in the search bar ("Channels and
// videos" default, "Channels only", "Videos only") applies to both the
// results page and the suggestions; the results page also has the same
// Categories/Filters toolbar as the homepage, applying to BOTH sections.
let suggestTimer = null;
// Search-page filter state — separate from the homepage's selectedGenres /
// selectedSubs / selectedLengths, because the two pages keep their own
// selections. searchType is shared: it lives in the header search bar and
// applies to the results page AND to live suggestions.
let searchGenres = new Set();
let searchSubs = new Set();
let searchLengths = [];
let searchType = 'both'; // 'both' | 'channels' | 'videos'
// Search ad cadence (Update 80): one in-feed ad card after every 20
// videos on the search results video feed — after video 20, 40, 60, …,
// never in the first 20. Same cadence as the main/channel feeds
// (INFEED_AD_EVERY = 20). Same placeholder slot, same "Ad" label,
// same card size.
const SEARCH_AD_EVERY = 20;
function insertSearchAds(cards) {
  const out = [...cards];
  const positions = [];
  for (let p = SEARCH_AD_EVERY; p < cards.length; p += SEARCH_AD_EVERY) positions.push(p);
  for (let i = positions.length - 1; i >= 0; i--) out.splice(positions[i], 0, adCardHtml());
  return out;
}
function hideSuggestions() { $('searchSuggest').classList.add('hidden'); $('searchSuggest').innerHTML = ''; }
function searchQueryParams(q) {
  const p = new URLSearchParams({ q });
  if (searchGenres.size) p.set('genres', [...searchGenres].join(','));
  if (searchSubs.size) p.set('subs', [...searchSubs].join(','));
  if (searchLengths.length) p.set('length', searchLengths.join(','));
  if (searchType !== 'both') p.set('type', searchType);
  if (sortMode === 'top') p.set('sort', 'top');
  return p;
}
function searchTypeLabel(t) { return t === 'channels' ? 'Channels' : t === 'videos' ? 'Videos' : 'Both'; }
function syncSearchTypeUI() {
  const btn = $('searchTypeBtn'); if (btn) { btn.textContent = searchTypeLabel(searchType) + ' ▾'; btn.setAttribute('aria-expanded', 'false'); }
  document.querySelectorAll('#searchTypeMenu button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.type === searchType)));
}
function setSearchType(t) {
  if (!['both', 'channels', 'videos'].includes(t)) return;
  searchType = t;
  syncSearchTypeUI();
  closeTypeMenu();
  const url = new URL(location.href);
  if (searchType === 'both') url.searchParams.delete('type'); else url.searchParams.set('type', searchType);
  history.replaceState(null, '', url);
  if (!$('searchView').classList.contains('hidden') && currentSearchQ) refreshSearch();
  else updateSuggestions();
}
function closeTypeMenu() { const m = $('searchTypeMenu'); if (m) m.classList.add('hidden'); }
async function updateSuggestions() {
  const q = $('searchInput').value.trim();
  const box = $('searchSuggest');
  if (q.length < 2) { hideSuggestions(); return; }
  try {
    const r = await fetch('/api/search?' + searchQueryParams(q) + '&limit=3');
    const d = await r.json();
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
  } catch (e) { hideSuggestions(); }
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
  if (reset) { searchVideos = []; searchOffset = 0; searchHasMore = true; }
  if (!searchHasMore) { renderSearchVideos(); return; }
  searchLoading = true;
  renderSearchVideos();
  try {
    const r = await fetch('/api/search?' + searchQueryParams(currentSearchQ) + `&limit=${FEED_PAGE_SIZE}&offset=${searchOffset}`);
    const d = await r.json();
    const known = new Set(searchVideos.map((v) => v.videoId));
    for (const v of (d.videos || [])) if (!known.has(v.videoId)) searchVideos.push(v);
    const seen = new Set(allVideos.map((v) => v.videoId));
    for (const v of (d.videos || [])) if (!seen.has(v.videoId)) { seen.add(v.videoId); allVideos.push(v); }
    searchOffset += (d.videos || []).length;
    searchHasMore = !!d.hasMore;
  } catch (e) { /* keeps what it has; the sentinel retries on scroll */ }
  searchLoading = false;
  renderSearchVideos();
}
function renderSearchVideos() {
  // Update 80: in-feed ad cards (one after every 20 videos, same
  // placeholder as the main feed). Ad cards have no data-id, so the
  // click guard below skips them — clicking an ad must not navigate.
  $('searchVideoGrid').innerHTML = insertSearchAds(searchVideos.map(videoCard)).join('');
  document.querySelectorAll('#searchVideoGrid .card').forEach((el) => { if (!el.dataset.id) return; el.onclick = (e) => { if (e.target.closest('.desc-toggle')) return; const cl = e.target.closest('.channel-link'); if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; } navigate('/watch/' + el.dataset.id); }; });
  attachCardRatings();
  const spin = $('searchLoading'); if (spin) spin.classList.toggle('hidden', !searchLoading);
  const end = $('searchEnd'); if (end) end.classList.toggle('hidden', searchLoading || searchHasMore || !searchVideos.length);
  const sen = $('searchSentinel'); if (sen) sen.classList.toggle('hidden', !searchHasMore);
}
// Search toolbar labels (Update 78): same shape as the homepage's
// syncToolbarLabels, but for the search page's own filter state.
function syncSearchToolbarLabels() {
  const gb = $('searchGenresBtn'); if (gb) gb.textContent = searchGenres.size ? `Categories (${searchGenres.size})` : 'Categories';
  const fb = $('searchFiltersBtn'); if (fb) { const n = searchSubs.size + searchLengths.length; fb.textContent = n ? `Filters (${n})` : 'Filters'; }
  const lc = $('searchLengthCount'); if (lc) lc.textContent = searchLengths.length ? `Length: ${searchLengths.length} selected` : '';
  const clb = $('searchClearLengthBtn'); if (clb) clb.classList.toggle('hidden', searchLengths.length === 0);
  document.querySelectorAll('.search-length-chip').forEach((b) => b.classList.toggle('active', searchLengths.includes(b.dataset.range)));
}
function syncSearchLengthChips() { syncSearchToolbarLabels(); }
function setSearchLengths(ranges) {
  searchLengths = parseLengthParam(ranges.join(','));
  syncSearchLengthChips();
  refreshSearch();
}
// Re-fetch counts + channels + page 1 of videos with the CURRENT search
// filters (Update 78). Called whenever a search filter, the type selector
// or the sort changes while on /search — no full page reload.
async function refreshSearch() {
  if (!currentSearchQ) return;
  $('searchTitle').textContent = `Results for "${currentSearchQ}"`;
  const ss = $('searchSortSelect'); if (ss) ss.value = sortMode;
  const r = await fetch('/api/search?' + searchQueryParams(currentSearchQ) + '&limit=1&offset=0');
  const d = await r.json();
  const noResults = !d.channels.length && !d.totalVideos;
  $('searchEmpty').classList.toggle('hidden', !noResults);
  if (noResults) {
    const both = searchType === 'both', chans = searchType === 'channels', vids = searchType === 'videos';
    const what = both ? 'channels or videos' : chans ? 'channels' : 'videos';
    $('searchEmpty').innerHTML = `No ${what} found for "${escapeHtml(currentSearchQ)}" — try widening the filters or a different search. <button class="chip" id="searchEmptyBtn">Browse all videos →</button>`;
    const eb = $('searchEmptyBtn'); if (eb) eb.onclick = () => { $('searchInput').value = ''; navigate('/'); };
  } else $('searchEmpty').innerHTML = '';
  $('searchChannelsTitle').classList.toggle('hidden', !d.channels.length);
  $('searchVideosTitle').classList.toggle('hidden', !d.totalVideos);
  $('searchChannelGrid').innerHTML = d.channels.map(channelCard).join('');
  document.querySelectorAll('#searchChannelGrid .card').forEach((el) => el.onclick = (e) => { if (e.target.tagName !== 'A') navigate('/channel/' + el.dataset.id); });
  attachCardRatings();
  fetchSearchPage({ reset: true });
}
async function showSearch(q) {
  currentSearchQ = q;
  $('searchInput').value = q;
  // Type from the URL (?type=channels|videos) when navigating directly;
  // otherwise keep the selector's current choice.
  const tp = new URLSearchParams(location.search).get('type');
  if (['both', 'channels', 'videos'].includes(tp)) searchType = tp;
  syncSearchTypeUI();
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
// Reminder only, never a gate: everything works without any of them. No
// dismiss button on the server-tracked items on purpose — a casual
// dismiss must not hide a reminder while setup is still missing.
// 7. Promotion (dbBannerPromote) and 8. Reddit (dbBannerReddit) are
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
  $('dbBannerDb').classList.toggle('hidden', dbDone);
  $('dbBannerNotify').classList.toggle('hidden', notifyDone);
  $('dbBannerSecrets').classList.toggle('hidden', secretsDone);
  $('dbBannerApiKey').classList.toggle('hidden', apiKeyDone);
  $('dbBannerAdsense').classList.toggle('hidden', adsenseDone);
  $('dbBannerAbout').classList.toggle('hidden', aboutDone);
  $('dbBannerPromote').classList.remove('hidden'); // Promotion reminder: never auto-hides — Justin's standing reminder, on his own terms
  $('dbBannerReddit').classList.remove('hidden'); // Reddit reminder: never auto-hides either
  // Consolidated bar (Update 78): the count is the REMAINING setup
  // items only (database, notifications, secrets, API key, AdSense,
  // About review). Promotion/Reddit are standing reminders, not setup
  // tasks, so they are not counted. When zero setup items remain the
  // whole bar hides — the Promotion/Reddit reminders live inside the
  // dropdown, so they go with it; if Justin wants the bar to stay up
  // for those two after setup is done, that is a one-line change here.
  const remaining = [!dbDone, !notifyDone, !secretsDone, !apiKeyDone, !adsenseDone, !aboutDone].filter(Boolean).length;
  if (remaining === 0) { banner.classList.add('hidden'); return; }
  banner.classList.remove('hidden');
  $('dbBannerToggleLabel').textContent = `⚠ Finish setting up SmallTube, ${remaining} thing${remaining === 1 ? '' : 's'} left`;
  const err = $('dbBannerError');
  if (h.dbConfigured && h.dbError && !dbDone) {
    err.classList.remove('hidden');
    err.textContent = 'Database configured but unreachable — check DATABASE_URL in Render > Environment. Error: ' + h.dbError;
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
  sel.innerHTML = '<option value="">— pick a category (optional) —</option>' + subs.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(subLabel(g))}</option>`).join('');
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
    err.textContent = e2.message || 'could not send the suggestion — try again';
    err.classList.remove('hidden');
  }
}

// Update 79: About box shows the live channel count — but ONLY when
// the page already has it, from the /api/health payload fetched for the
// setup banner. Nothing is shown until the real number arrives, and if
// the fetch fails the span stays empty, so a number is never made up.
function renderAboutChannelCount(h) {
  const el = $('aboutChannelCount');
  if (!el) return;
  const n = h && typeof h.channels === 'number' ? h.channels : null;
  if (n == null) return;
  el.textContent = ' (' + n.toLocaleString('en-US') + ' channels so far)';
}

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
  // Update 79: the same /api/health payload that feeds the setup banner
  // also fills the About box's live channel count (renderAboutChannelCount).
  fetch('/api/health').then((r) => r.json()).then((h) => { showDbBanner(h); renderAboutChannelCount(h); }).catch(() => {});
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
  // Update 64: the video list is paged server-side (30 at a time) — the
  // client no longer fetches the whole multi-thousand-video list up
  // front. Channels (348, small) still load in one request; the first
  // feed page loads through render() -> fetchFeedPage().
  const cRes = await fetch('/api/channels');
  allChannels = await cRes.json() || [];
  // Categories from the URL (Update 76): ?genre= / ?genres= on the
  // homepage, so a shared / refreshed filtered view restores its
  // selections — a subcategory slug pre-selects that subcategory (and
  // auto-expands its parent), a parent token ('parent:rc', or the bare
  // id 'rc') pre-selects the whole parent. Parsed BEFORE
  // buildFilterPanels so the checkboxes render checked.
  {
    const gp = new URLSearchParams(location.search);
    [...(gp.get('genres') || '').split(','), ...(gp.get('genre') || '').split(',')].map((s) => s.trim()).filter(Boolean).forEach((t) => feedGenres.add(normaliseGenreToken(t)));
  }
  buildFilterPanels(); buildSuggestGenreOptions(); syncToolbarLabels();
  // Length filter from the URL (?length=...), so a shared / refreshed
  // filtered view restores its ranges (Update 51).
  selectedLengths = parseLengthParam(new URLSearchParams(location.search).get('length'));
  syncLengthChips();
  route(); // render() loads the first feed page; buildFeatured runs once it lands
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
// parents, e.g. 'car-racing' under both Cars and Racing) are the SAME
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
// is NOT dropped: buildCategoryGroups puts it under "Other categories"
// as a standalone top-level entry. New lanes added later therefore
// always show up, even before anyone edits this tree.
//   'cars' (the existing generic lane, 22 channels) lives under Vehicles —
//   it is plainly car content, not a parent of its own.
//   'rc-racing' is NOT a lane: there is no such sub_genre in
//   channels.json. The RC racing lanes are rc-drag-cars and
//   rc-drift-cars; both are cross-listed under RC and Racing.
//   'podcast-true-crime' lives under Podcasts AND True Crime; the other
//   podcast-* lanes live under Podcasts and, where they genuinely fit,
//   under their topic parent too (Comedy / Gaming / Music / Sports).
//   'local-history-walks' lives under Travel AND History.
//   'retro-gaming-repair' lives under Gaming AND Tech;
//   'vintage-tech-restoration' lives under Tech AND DIY & Home.
//   Update 79 — three new parents: Crafts, Performing Arts, Learning.
//   'bushcraft' is cross-listed under DIY & Home AND Travel; 'drones-fpv'
//   under Tech AND RC. 'paranormal-ghost-hunting' has no fitting parent
//   and is intentionally unlisted, so it shows under "Other categories".
//   Parent cap (10 subs) is now breached by DIY & Home (15), Travel (15),
//   Vehicles (12) and Tech (11) — see VERIFICATION.md "Update 79".
//   Update 81 — new parent Collecting (pokemon-collecting, coin-collecting,
//   military-collecting, plus vintage-camera-collecting moved in from
//   "Other categories"). 'aquariums' has no fitting parent and is
//   intentionally unlisted, like pets-animals. DIY & Home now 16 (interior-design
//   added); Sports now 10 (sports-general added, at cap); Crafts 8; Food 9.
//   Parent cap flags: DIY & Home (16), Travel (15), Vehicles (12), Tech (11).
const CATEGORIES_TREE = [
  { id: 'art-comics', label: 'Art & Comics', subs: ['art-design', 'independent-comics', 'photography'] },
  { id: 'cars', label: 'Vehicles', subs: ['cars', 'car-reviews', 'car-racing', 'drag-racing', 'classic-cars', 'car-restoration', 'car-modifications', 'car-detailing', 'circle-track-stock-car', 'rally-racing', 'car-drifting', 'aviation-planes'] },
  { id: 'comedy', label: 'Comedy', subs: ['comedy-sketch', 'stand-up-comedy', 'podcast-stand-up', 'podcast-comedy-conversational', 'podcast-comedy-interview'] },
  { id: 'collecting', label: 'Collecting', subs: ['pokemon-collecting', 'coin-collecting', 'military-collecting', 'vintage-camera-collecting'] },
  { id: 'crafts', label: 'Crafts', subs: ['knitting-crochet', 'woodworking', 'blacksmithing-metalwork', 'pottery-ceramics', 'sewing-quilting', 'lego-brick-building', 'glassblowing', 'leatherworking'] },
  { id: 'diy-home', label: 'DIY & Home', subs: ['diy-cabin-builds', 'diy-home', 'gardening', 'community-gardening', 'farm-life', 'beekeeping', 'aquaponics', 'off-grid-living', 'tiny-house-living', 'diesel-heaters', 'traditional-boat-building', 'model-railroad', 'vintage-tech-restoration', 'tiny-living', 'bushcraft', 'interior-design'] },
  { id: 'food', label: 'Food', subs: ['cooking-bbq-griddle', 'cooking-home-recipes', 'cooking-outdoor-fire', 'cooking-weeknight-budget', 'food-review', 'foraging', 'small-time-coffee-roasting', 'cocktails-bartending', 'baking'] },
  { id: 'gaming', label: 'Gaming', subs: ['gaming-fortnite', 'gaming-indie-reviews', 'gaming-variety-retro', 'retro-gaming-repair', 'board-game-deep-dives', 'podcast-gaming-pokemon'] },
  { id: 'history', label: 'History', subs: ['history-ancient-civilisations', 'history-general', 'history-medieval-castles', 'history-ww2-relic-hunting', 'local-history-walks', 'mythology-folklore'] },
  { id: 'kids-storytelling', label: 'Kids & Storytelling', subs: ['kids', 'storytelling-kids', 'storytelling'] },
  { id: 'learning', label: 'Learning', subs: ['language-learning'] },
  { id: 'music', label: 'Music', subs: ['music-celtic-relaxation', 'music-chill-curation', 'music-indie-artist', 'music-production', 'podcast-music-interview-collector'] },
  { id: 'podcasts', label: 'Podcasts', subs: ['podcast-comedy-conversational', 'podcast-comedy-interview', 'podcast-gaming-pokemon', 'podcast-interview', 'podcast-music-interview-collector', 'podcast-sports-nfl-team-fan', 'podcast-stand-up', 'podcast-true-crime'] },
  { id: 'performing-arts', label: 'Performing Arts', subs: ['magic-card-tricks', 'dance', 'cosplay', 'asmr'] },
  { id: 'pranks', label: 'Pranks', subs: ['prank-bushman', 'prank-challenge', 'prank-public'] },
  { id: 'racing', label: 'Racing', subs: ['car-racing', 'drag-racing', 'rally-racing', 'circle-track-stock-car', 'car-drifting', 'rc-drag-cars', 'rc-drift-cars', 'sports-track-field'] },
  { id: 'rc', label: 'RC', subs: ['rc-bashing', 'rc-crawling', 'rc-drag-cars', 'rc-drift-cars', 'rc-modifications', 'rc-reviews', 'rc-unboxing', 'drones-fpv'] },
  { id: 'science', label: 'Science', subs: ['science-marine-biology', 'science-space-physics'] },
  { id: 'sports', label: 'Sports', subs: ['sports-basketball-1v1', 'sports-track-field', 'podcast-sports-nfl-team-fan', 'fishing', 'cycling', 'skateboarding', 'climbing-bouldering', 'martial-arts', 'hunting', 'sports-general'] },
  { id: 'tech', label: 'Tech', subs: ['tech-ai-education', 'tech-electronics-maker', 'tech-gadgets', 'unboxing-tech', 'vintage-tech-restoration', 'retro-gaming-repair', '3d-printing', 'coding-programming', 'drones-fpv', 'watches', 'tech-repair'] },
  { id: 'travel', label: 'Travel', subs: ['travel-europe-city-guides', 'travel-malta-guides', 'travel-vlog', 'travel-walking-tours', 'solo-travel', 'slow-travel', 'van-life', 'overlanding', 'neurodivergent-travel', 'local-history-walks', 'urban-exploration', 'bushcraft', 'survival', 'sailing', 'camping'] },
  { id: 'true-crime', label: 'True Crime', subs: ['true-crime-behavioural-analysis', 'true-crime-contemporary-reporting', 'true-crime-documentary', 'true-crime-interrogation', 'true-crime-long-form-investigation', 'true-crime-long-form-legal', 'true-crime-missing-persons', 'police-bodycam', 'podcast-true-crime'] },
];
// Search-only synonyms (Update 76): extra words a visitor might type
// that do not appear in the label or slug. Never shown as labels, never
// changes what a lane is — they only make the panel search find it.
// The big one is "racing": every racing lane carries it as an alias, so
// searching "racing" surfaces Racing itself plus car racing, drag
// racing, RC drag/drift racing, rally, stock-car, drifting and track.
const CATEGORY_ALIASES = {
  'rc-drag-cars': 'racing rc racing', 'rc-drift-cars': 'racing rc racing drifting',
  'rc-crawling': 'rock crawling off road', 'rc-unboxing': 'unboxing', 'rc-modifications': 'mods upgrades',
  'car-racing': 'racing motorsport', 'drag-racing': 'racing car', 'rally-racing': 'racing car',
  'circle-track-stock-car': 'racing car nascar stock car', 'car-drifting': 'racing drifting',
  'car-reviews': 'car review', 'car-modifications': 'mods tuning', 'car-detailing': 'cleaning',
  'classic-cars': 'vintage old cars', 'car-restoration': 'restoring classic', 'cars': 'automobile vehicle',
  'sports-track-field': 'racing running athletics sprints', 'sports-basketball-1v1': 'basketball',
  'podcast-true-crime': 'true crime', 'true-crime-behavioural-analysis': 'psychology criminal',
  'true-crime-missing-persons': 'missing', 'police-bodycam': 'police law enforcement',
  'retro-gaming-repair': 'repair fix', 'vintage-tech-restoration': 'repair restoration retro',
  'unboxing-tech': 'unboxing', 'model-railroad': 'trains model trains',
  'traditional-boat-building': 'boats wooden boat', 'film-tv-animation': 'movies tv shows',
  'documentary': 'documentaries', 'kids': 'children', 'storytelling-kids': 'children stories bedtime',
  'storytelling': 'stories', 'minimalist-living': 'minimalism simple living',
  'tiny-house-living': 'tiny home small house', 'off-grid-living': 'homestead self sufficient',
  // Update 79 new lanes (search-only synonyms):
  'knitting-crochet': 'knit knitting yarn crochet', 'woodworking': 'wood carpentry furniture making',
  'blacksmithing-metalwork': 'forge forging smithing metalwork', 'pottery-ceramics': 'clay ceramics wheel throwing',
  'sewing-quilting': 'sew sewing quilt fabric', 'lego-brick-building': 'lego bricks afol building blocks',
  'fishing': 'fish angling fly fishing bass saltwater ice fishing', 'bushcraft': 'wilderness shelter firecraft campcraft',
  'survival': 'prepping preparedness emergency survivalist', 'sailing': 'sailboat sailing boats yachts',
  'aviation-planes': 'airplane aircraft flying pilot aviation', 'cycling': 'bike bicycle bicycling',
  'skateboarding': 'skateboard skating', 'climbing-bouldering': 'rock climbing bouldering',
  'martial-arts': 'karate judo taekwondo bjj self defence', 'hunting': 'deer waterfowl bow rifle big game',
  'camping': 'tent campground car camping', 'cocktails-bartending': 'drinks mixology bartender cocktail',
  'mythology-folklore': 'myths gods legends folklore', 'language-learning': 'spanish french languages duolingo',
  'magic-card-tricks': 'magic magician card tricks', 'dance': 'dancing choreography ballet hip hop',
  'cosplay': 'costume anime comic con dress up', 'asmr': 'whisper relaxing sleep tingles',
  'paranormal-ghost-hunting': 'ghosts haunted paranormal spirits', '3d-printing': '3d printer filament maker',
  'coding-programming': 'programming code software developer', 'drones-fpv': 'drone quadcopter fpv uav',
  'watches': 'watch luxury timepiece horology', 'tech-repair': 'repair fix phone laptop appliance',
  'photography': 'photo camera portrait landscape', 'tiny-living': 'tiny house small space van life minimalist',
  'farm-life': 'homestead farming', 'community-gardening': 'garden allotment',
  'gardening': 'garden plants', 'urban-exploration': 'urbex abandoned places',
  'local-history-walks': 'walking tours history', 'travel-walking-tours': 'walking tours',
  'neurodivergent-travel': 'accessible travel', 'tech-ai-education': 'artificial intelligence ai',
  'tech-electronics-maker': 'electronics maker diy circuits', 'music-celtic-relaxation': 'relaxing celtic',
  'music-chill-curation': 'lofi chill relaxing', 'comedy-sketch': 'sketch funny',
  'stand-up-comedy': 'standup comedian', 'podcast-stand-up': 'standup comedian',
  'small-time-coffee-roasting': 'coffee', 'diesel-heaters': 'heater heating',
  'aquaponics': 'fish farming hydroponics', 'beekeeping': 'bees honey',
  'foraging': 'mushrooms wild food', 'news': 'current affairs',
  'finance-business': 'money investing business', 'fitness-health': 'workout exercise health gym',
  'beauty-fashion': 'makeup skincare style', 'pets-animals': 'dogs cats animals wildlife',
  'education': 'learning school', 'vlog': 'daily life', 'challenges-entertainment': 'challenge',
  'board-game-deep-dives': 'board games tabletop', 'art-design': 'art illustration painting',
  'independent-comics': 'comics graphic novels', 'history-ww2-relic-hunting': 'world war 2 metal detecting',
  'history-medieval-castles': 'medieval castles knights', 'history-ancient-civilisations': 'ancient history archaeology',
  'science-space-physics': 'space astronomy physics universe', 'science-marine-biology': 'ocean sea marine',
  'vintage-camera-collecting': 'cameras photography film cameras', 'cooking-bbq-griddle': 'barbecue grilling',
  // Update 81 new lanes (search-only synonyms):
  'interior-design': 'interior decorating home decor room makeover styling',
  'aquariums': 'aquarium fish tank planted tank reef aquascaping fishkeeping',
  'glassblowing': 'glass blowing lampworking flameworking glass art',
  'leatherworking': 'leather craft leathercraft wallets bags tooling',
  'baking': 'bake bread sourdough cakes pastries desserts',
  'sports-general': 'surfing soccer football golf tennis volleyball baseball snowboard ski parkour sports',
  'pokemon-collecting': 'pokemon cards tcg pack openings grading',
  'coin-collecting': 'coins numismatics coin roll hunting rare coins',
  'military-collecting': 'militaria uniforms medals helmets military antiques',
  'cooking-outdoor-fire': 'campfire cooking', 'cooking-weeknight-budget': 'budget meals cheap',
  'food-review': 'food restaurant eating', 'solo-travel': 'travelling alone',
  'slow-travel': 'slow travelling', 'travel-europe-city-guides': 'europe cities',
  'travel-malta-guides': 'malta', 'drama': 'drama series',
};
// Parent-name synonyms, also search-only: e.g. "motorsport" finds the
// Racing parent and everything under it; "remote control" finds RC.
const PARENT_ALIASES = {
  rc: 'remote control', cars: 'automobile auto', racing: 'race races motorsport',
  'diy-home': 'do it yourself home improvement', travel: 'trips holidays vacation',
  food: 'recipes eating', tech: 'technology gadgets', science: 'space',
  history: 'past', gaming: 'games video games', music: 'songs',
  comedy: 'funny humour humor', sports: 'athletics', pranks: 'prank funny',
  'kids-storytelling': 'children stories', 'art-comics': 'art comics',
  podcasts: 'audio shows', 'true-crime': 'crime',
  collecting: 'collectors collections hobby',
  crafts: 'craft handmade making', 'performing-arts': 'performance stage theatre',
  learning: 'education study school languages',
};
const parentToken = (id) => 'parent:' + id;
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
// Multi-category (Update 79): every lane a channel belongs to —
// primary sub_genre + secondary_sub_genre + additional_sub_genres
// (array, third lane). A channel is listed under a second/third lane
// ONLY when it is geared mostly toward that lane too. Client mirror
// of the server's channelSubGenres(); keep the two in sync.
// Group the live channels under the tree: parents alphabetical, each
// subcategory with its channel count (a multi-listed channel counts
// toward EACH of its lanes, so the count matches what the filter
// returns; a 0 count means the lane is in the tree but has no channels
// yet). Lanes in channels.json that fit NO parent become standalone
// top-level entries under "Other categories", so nothing is ever hidden.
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
  if (standalone.length) groups.push({ id: null, label: 'Other categories', standalone: true, subs: standalone });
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
  return `<label class="panel-row" data-search="${escapeHtml(searchText)}"><input type="checkbox" data-sub="${escapeHtml(s.value)}" ${genresSet.has(s.value) ? 'checked' : ''}> <span>${escapeHtml(s.label)}</span> <span class="meta">${s.count}</span></label>`;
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
    if (head) head.checked = set.has(parentToken(pid));
    g.classList.toggle('parent-active', set.has(parentToken(pid)));
    const boxes = [...g.querySelectorAll('.panel-row input[type=checkbox]')];
    boxes.forEach((cb) => { cb.checked = set.has(cb.dataset.sub); });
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
  // raw substring — so "car" finds cars/car-racing/RC cars but not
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
    return `<div class="panel-group${anySel ? '' : ' collapsed'}" data-parent="${escapeHtml(g.id)}">
      <div class="panel-group-head">
        <button type="button" class="group-toggle" aria-expanded="${anySel ? 'true' : 'false'}" aria-label="Show ${escapeHtml(g.label)} subcategories">${anySel ? '▾' : '▸'}</button>
        <label class="group-check"><input type="checkbox" data-parent="${escapeHtml(g.id)}" ${genresSet.has(parentToken(g.id)) ? 'checked' : ''}> <span>${escapeHtml(g.label)}</span> <span class="meta">(${total})</span></label>
      </div>
      <div class="panel-rows">${g.subs.map((s) => genreRowHtml(s, g, genresSet)).join('')}</div>
    </div>`;
  }).join('');
  syncGroupStates(panelEl);
  // Subcategory checkbox: toggles ONLY that subcategory token. The
  // sync above re-checks the same slug under its other parent(s).
  listEl.querySelectorAll('.panel-row input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => {
    if (cb.checked) genresSet.add(cb.dataset.sub); else genresSet.delete(cb.dataset.sub);
    syncGroupStates(panelEl);
    onChange();
  }));
  // Parent checkbox: toggles ONLY the parent token — never the
  // children's slugs. Picking the parent still filters to everything
  // under it (channelMatchesGenres / expandGenreTokens), and the
  // parent auto-expands so the visitor sees what it covers.
  listEl.querySelectorAll('.panel-group-head input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => {
    if (cb.checked) genresSet.add(parentToken(cb.dataset.parent)); else genresSet.delete(parentToken(cb.dataset.parent));
    syncGroupStates(panelEl);
    onChange();
  }));
  // Chevron: expand / collapse one parent, without changing any selection.
  listEl.querySelectorAll('.group-toggle').forEach((btn) => btn.addEventListener('click', () => {
    const g = btn.closest('.panel-group');
    const pid = g.dataset.parent;
    const expanded = panelEl._expanded || (panelEl._expanded = new Set());
    if (expanded.has(pid)) { expanded.delete(pid); g.classList.add('collapsed'); btn.textContent = '▸'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', `Show ${g.querySelector('.group-check span') ? g.querySelector('.group-check span').textContent : pid} subcategories`); }
    else { expanded.add(pid); g.classList.remove('collapsed'); btn.textContent = '▾'; btn.setAttribute('aria-expanded', 'true'); }
  }));
  if (searchEl) searchEl.addEventListener('input', () => filterGenrePanel(panelEl, searchEl.value));
  const clearSearch = panelEl.querySelector('.genre-no-match button');
  if (clearSearch && searchEl) clearSearch.addEventListener('click', () => { searchEl.value = ''; filterGenrePanel(panelEl, ''); searchEl.focus(); });
}
function buildSubsPanel(listEl, subsSet, onChange) {
  listEl.innerHTML = SUBS_OPTIONS.map((n) => `
    <label class="panel-row"><input type="checkbox" data-subs="${n}" ${subsSet.has(n) ? 'checked' : ''}> <span>Up to ${n.toLocaleString('en-US')}</span></label>`).join('');
  listEl.querySelectorAll('input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => {
    const n = Number(cb.dataset.subs);
    if (cb.checked) subsSet.add(n); else subsSet.delete(n);
    onChange();
  }));
}
function buildFilterPanels() {
  buildGenresPanel($('genresPanel'), $('genresList'), $('genreSearch'), feedGenres, () => { syncToolbarLabels(); syncFeedGenresUrl(); resetFeed(); });
  buildGenresPanel($('shortsGenresPanel'), $('shortsGenresList'), $('shortsGenreSearch'), shortsGenres, () => { syncToolbarLabels(); shortsFiltersChanged(); });
  buildSubsPanel($('subsList'), feedSubs, () => { syncToolbarLabels(); resetFeed(); });
  // Graduated filter (Update 63): a checkbox in the Filters panel —
  // "Graduated channels only". Counts toward the Filters button total.
  const grad = $('graduatedOnly');
  if (grad) {
    grad.checked = feedGraduatedOnly;
    grad.onchange = () => { feedGraduatedOnly = grad.checked; syncToolbarLabels(); resetFeed(); };
  }
  // "Show Shorts" toggle (Update 69b): opt-in only, default OFF.
  // Counts toward the Filters button total so an opted-in feed is visible.
  const sh = $('showShortsChk');
  if (sh) {
    sh.checked = feedShowShorts;
    sh.onchange = () => { feedShowShorts = sh.checked; syncToolbarLabels(); resetFeed(); };
  }
  buildSubsPanel($('shortsSubsList'), shortsSubs, () => { syncToolbarLabels(); shortsFiltersChanged(); });
  // Search results toolbar (Update 78): same Categories tree and the
  // same subscriber tiers (incl. under-1K), but the search page keeps
  // its own selections — changing them re-fetches the results in place.
  buildGenresPanel($('searchGenresPanel'), $('searchGenresList'), $('searchGenreSearch'), searchGenres, () => { syncSearchToolbarLabels(); refreshSearch(); });
  buildSubsPanel($('searchSubsList'), searchSubs, () => { syncSearchToolbarLabels(); refreshSearch(); });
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
  document.querySelectorAll('#searchGenresList .panel-row input[type=checkbox]').forEach((cb) => { cb.checked = searchGenres.has(cb.dataset.sub); });
  document.querySelectorAll('#searchSubsList input[type=checkbox]').forEach((cb) => { cb.checked = searchSubs.has(Number(cb.dataset.subs)); });
  document.querySelectorAll('.filter-panel').forEach((p) => syncGroupStates(p));
}
function syncToolbarLabels() {
  // Active selections are summarised ONLY on the two buttons (Update 53),
  // not as a long row of chips across the page.
  $('genresBtn').textContent = feedGenres.size ? `Categories (${feedGenres.size})` : 'Categories';
  const fCount = feedSubs.size + selectedLengths.length + (feedGraduatedOnly ? 1 : 0) + (feedShowShorts ? 1 : 0);
  $('filtersBtn').textContent = fCount ? `Filters (${fCount})` : 'Filters';
  $('shortsGenresBtn').textContent = shortsGenres.size ? `Categories (${shortsGenres.size})` : 'Categories'; // Update 74: user-facing "Genres" is now "Categories" on /shorts
  $('shortsFiltersBtn').textContent = shortsSubs.size ? `Filters (${shortsSubs.size})` : 'Filters';
  const anyFeed = feedGenres.size || feedSubs.size || selectedLengths.length || feedGraduatedOnly || feedShowShorts || ($('searchInput') && $('searchInput').value.trim());
  $('clearFiltersBtn').classList.toggle('hidden', !anyFeed);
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
let featuredPick = null; // { day: 'YYYY-M-D', channelId }
function buildFeatured() {
  // Featured pick (Update 80): the smallest channel with a video in the
  // feed, rotated DAILY — same pick all day, a new one tomorrow
  // (day-of-month index, as originally built; Justin explicitly
  // rejected a weekly rotation — a week is too long). The card now
  // lives in the right sidebar under the About SmallTube box, not at
  // the top of the feed. Guard: if the elements are missing (e.g. an
  // old cached page) or no feed videos have loaded yet, leave the card
  // hidden and let the next successful feed fetch build it.
  const el = $('featured');
  if (!el || !$('featuredBody')) return;
  const withVideo = allChannels.filter((c) => allVideos.some((v) => v.channelId === c.channel_id));
  if (!withVideo.length) return;
  const sorted = [...withVideo].sort((a, b) => a.subscribers - b.subscribers);
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  let pick = featuredPick && featuredPick.day === dayKey
    ? sorted.find((c) => c.channel_id === featuredPick.channelId) || null : null;
  if (!pick) {
    pick = sorted[now.getDate() % sorted.length];
    featuredPick = { day: dayKey, channelId: pick.channel_id };
  }
  const vid = allVideos.find((v) => v.channelId === pick.channel_id);
  $('featured').classList.remove('hidden');
  $('featuredBody').innerHTML = `
    <h3>${escapeHtml(pick.name)} — ${fmtSubs(pick.subscribers)} subscribers ${graduatedBadgeHtml(pick)}</h3>
    <p>${escapeHtml(pick.blurb || pick.description || '')}</p>
    <p><strong>Similar to ${(pick.similar_to || []).map(escapeHtml).join(', ')}</strong> (${escapeHtml(subLabel(pick.sub_genre || ''))}). ${escapeHtml(pick.why_similar || '')}</p>
    <p><em>Watch first:</em> ${escapeHtml(pick.watch_first || '')}</p>
    <button class="chip" id="featuredWatch">▶ Watch the latest video</button>
    <button class="chip" id="featuredChannel">See the channel →</button>`;
  $('featuredWatch').onclick = () => { if (vid) navigate('/watch/' + vid.videoId); };
  $('featuredChannel').onclick = () => { navigate('/channel/' + pick.channel_id); };
}
// --- length-range matcher (Update 51, pure functions) ---
// TEST-MARKER-START
const LENGTH_RANGES = ['0-120', '120-300', '300-600', '600-1200', '1200-', '1800-'];
function lengthRangeBounds(range) {
  if (!String(range || '').trim()) return null;
  const [minStr, maxStr] = String(range || '').split('-');
  const min = parseInt(minStr || '0', 10);
  const max = maxStr ? parseInt(maxStr, 10) : null;
  if (!Number.isFinite(min) || min < 0 || (max !== null && (!Number.isFinite(max) || max <= min))) return null;
  return [min, max];
}
// OR within length: a video matches if its KNOWN duration falls in ANY
// selected range. Ranges are [min, max) — e.g. exactly 120s is "2 to 5",
// not "Under 2 min". Unknown duration never matches when any range is
// selected (never guessed). No ranges selected = no length filtering.
function lengthMatches(seconds, selected) {
  if (!selected || !selected.length) return true;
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
let selectedLengths = []; // e.g. ['120-300', '1200-']; empty = Any length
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
const INFEED_AD_EVERY = 20;
function adCardHtml() {
  return `<article class="card ad-card" data-ad-slot="in-feed" role="complementary" aria-label="Advertisement placeholder"><div class="ad-thumb"><span class="ad-label">Ad</span></div><div class="card-body"><p class="meta">Advertisement — AdSense placeholder (no live ads yet)</p></div></article>`;
}
function insertInFeedAds(cards) {
  const out = [...cards];
  const positions = [];
  for (let p = INFEED_AD_EVERY; p < cards.length; p += INFEED_AD_EVERY) positions.push(p);
  for (let i = positions.length - 1; i >= 0; i--) out.splice(positions[i], 0, adCardHtml());
  return out;
}

// ---------- Length filter — multi-select chips (Update 51) ----------
// Pick one or more ranges (OR within length, AND with genre / sub-count /
// search). The selection lives in the URL (?length=120-300,1200-) via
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
  // Update 69b (clarified): either opt-in includes Shorts — the toggle,
  // or picking the Under-2-min length range (which means short videos).
  // The server applies the same rule, so this param is belt-and-braces.
  if (feedShowShorts || selectedLengths.includes('0-120')) q.set('shorts', '1');
  if (sortMode === 'top') q.set('sort', 'top');
  return q;
}
async function fetchFeedPage({ reset = false } = {}) {
  if (feedLoading) return;
  if (reset) { feedVideos = []; feedOffset = 0; feedHasMore = true; feedTotal = 0; }
  if (!feedHasMore) { renderFeed(); return; }
  feedLoading = true;
  renderFeedState();
  try {
    const q = feedQueryParams();
    q.set('offset', String(feedOffset));
    const r = await fetch('/api/videos?' + q.toString());
    const d = await r.json();
    const seen = new Set(allVideos.map((v) => v.videoId));
    for (const v of (d.videos || [])) if (!seen.has(v.videoId)) { seen.add(v.videoId); allVideos.push(v); }
    const known = new Set(feedVideos.map((v) => v.videoId));
    for (const v of (d.videos || [])) if (!known.has(v.videoId)) feedVideos.push(v);
    feedOffset += (d.videos || []).length;
    feedHasMore = !!d.hasMore;
    feedTotal = d.total || 0;
    $('statusLine').textContent = `${feedTotal} videos · ${allChannels.length} channels · updated ${d.lastPollAt ? timeAgo(d.lastPollAt) : 'just now'} · auto-updating in background`;
    // Update 80: build the featured pick on EVERY successful feed
    // fetch, not only on reset — the old `if (reset)` is why Justin
    // saw it once on a reload and then never again (a plain load
    // fetches page 1 with reset=false, and infinite-scroll pages
    // never reset). Rebuilding here also covers Refresh Feed
    // (resetFeed -> fetchFeedPage) and filter changes, so the pick
    // never goes stale or disappears. It is cheap (in-memory sort)
    // and idempotent — same day + same loaded videos = same pick.
    buildFeatured();
  } catch (e) { /* feed keeps what it has; the sentinel retries on scroll */ }
  feedLoading = false;
  renderFeed();
}
function resetFeed() {
  // Any filter/sort change resets pagination to page 1 — for the video
  // feed AND the channels tab (Update 64). Returns the fetch promise so
  // callers (e.g. refreshFeedInPlace, Update 77) can await the fresh page.
  channelsShown = 0;
  if (activeTab === 'channels') { renderChannels(); return Promise.resolve(); }
  return fetchFeedPage({ reset: true });
}
function renderFeedState() {
  const spin = $('feedLoading'), end = $('feedEnd');
  if (spin) spin.classList.toggle('hidden', !feedLoading);
  if (end) end.classList.toggle('hidden', feedLoading || feedHasMore || !feedVideos.length);
}
function renderFeed() {
  const list = feedVideos;
  $('emptyMsg').classList.toggle('hidden', list.length > 0 || feedLoading);
  // Update 69b (clarified): picking Under-2-min opts Shorts back in,
  // so that range is NOT near-empty — no special empty message needed.
  $('emptyMsg').textContent = sortMode === 'top' && list.length === 0
    ? 'No videos have 10+ votes yet — be the first to rate one on its watch page.'
    : 'No videos match those filters yet — try widening the subscriber filter or a different category.';
  $('videoGrid').innerHTML = insertInFeedAds(list.map(videoCard)).join('');
  document.querySelectorAll('#videoGrid .card').forEach((el) => { if (!el.dataset.id) return; el.onclick = (e) => { if (e.target.closest('.desc-toggle')) return; const cl = e.target.closest('.channel-link'); if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; } navigate('/watch/' + el.dataset.id); }; });
  attachCardRatings();
  renderFeedState();
  syncFeedWide();
  if (!list.length && feedHasMore && !feedLoading) fetchFeedPage();
}
// server's isShort flag (duration ≤120s at fetch time, #shorts tag, or
// /shorts/ link, computed from the RAW description before cleaning) OR
// a duration that became known later (live duration updates) of ≤120s,
// or a /shorts/ link, or #shorts in the title. It is a HINT, not a
// guarantee — some true Shorts lack the badge when their duration is
// unknown and untagged. Shown on feed / channel / search / related
// cards (all use videoCard); NEVER on the /shorts page itself, where it
// would be redundant. Clicking the card still goes to the normal watch
// page, not to /shorts.
const SHORTS_MAX_SECONDS = 120;
function looksLikeShort(v) {
  if (!v) return false;
  if (v.isShort) return true;
  if (v.durationSeconds && v.durationSeconds <= SHORTS_MAX_SECONDS) return true;
  if ((v.link || '').includes('/shorts/')) return true;
  if (/#shorts/i.test(v.title || '')) return true;
  return false;
}

// Update 71 — meta lines with view counts. Cards show views first
// ("12,345 views · Dec 3, 2026"); the watch page appends them after
// date + duration. Unknown view count (null) is omitted, never 0.
function cardMetaLine(v) {
  return (v.viewCount != null ? fmtViews(v.viewCount) + ' · ' : '') + dateLine(v.publishedAt);
}
function watchMetaLine(v) {
  return dateLine(v.publishedAt)
    + (v.durationSeconds ? ' · ' + fmtDuration(v.durationSeconds) : '')
    + (v.viewCount != null ? ' · ' + fmtViews(v.viewCount) : '');
}

function videoCard(v) {
  return `<article class="card" data-id="${v.videoId}">
    <div class="thumb-wrap"><img class="thumb" loading="lazy" src="${v.thumbnail}" alt="">${looksLikeShort(v) ? `<span class="short-badge">⚡ Short</span>` : ''}${v.durationSeconds ? `<span class="duration-badge">${fmtDuration(v.durationSeconds)}</span>` : ''}</div>
    <div class="card-body"><h3>${escapeHtml(v.title)}</h3>
    <p class="meta"><a href="/channel/${v.channelId}" class="channel-link" data-channel="${v.channelId}">${escapeHtml(v.channelName)}</a> · ${fmtSubs(v.subscribers)} subs ${graduatedBadgeHtml(channelById(v.channelId))}</p>
    <p class="meta video-meta">${cardMetaLine(v)}</p>
    ${expandableDescHtml(v)}
    <p class="meta rating-line" data-rating-for="video:${v.videoId}"></p>
    ${(v.genres || []).map((g) => `<span class="badge">${escapeHtml(g)}</span>`).join('')}</div>
  </article>`;
}
function render() {
  const showChannels = activeTab === 'channels';
  $('videoGrid').classList.toggle('hidden', showChannels);
  $('channelGrid').classList.toggle('hidden', !showChannels);
  // Sentinels belong to their own list — hide the inactive one so the
  // observer cannot fire for a hidden grid.
  const fs = $('feedSentinel'); if (fs) fs.classList.toggle('hidden', showChannels);
  const cs = $('channelsSentinel'); if (cs) cs.classList.toggle('hidden', !showChannels);
  if (showChannels) return renderChannels();
  renderFeed();
}
function channelCard(c) {
  return `<article class="card channel-card" data-id="${c.channel_id}">
    <div class="card-body"><h3>${escapeHtml(c.name)}</h3>
    <p class="meta">${escapeHtml(c.handle || '')} · ${fmtSubs(c.subscribers)} subscribers ${graduatedBadgeHtml(c)} · ${escapeHtml(subLabel(c.sub_genre || ''))}${alsoLanesHtml(c)}</p>
    <p>${escapeHtml(c.blurb || c.description || '')}</p>
    <p><strong>Similar to ${(c.similar_to || []).map(escapeHtml).join(', ')}</strong></p>
    <p class="meta">${escapeHtml(c.why_similar || '')}</p>
    <p><em>Watch first:</em> ${escapeHtml(c.watch_first || '')}</p>
    <p class="meta rating-line" data-rating-for="channel:${c.channel_id}"></p>
    ${(c.genres || []).map((g) => `<span class="badge">${escapeHtml(g)}</span>`).join('')}
    <p class="meta"><a href="https://www.youtube.com/channel/${c.channel_id}" target="_blank" rel="noopener">Channel on YouTube ↗</a></p></div>
  </article>`;
}
function filteredChannelList() {
  // Channels tab list (client-side: 348 channels is one small response).
  // Same filters as the video feed, including Graduated-only.
  let list = allChannels;
  if (feedGenres.size) list = list.filter((c) => channelMatchesGenres(c, feedGenres));
  if (feedSubs.size) { const max = Math.max(...feedSubs); list = list.filter((c) => c.subscribers <= max); }
  if (feedGraduatedOnly) list = list.filter((c) => isGraduatedCh(c));
  if (sortMode === 'top') {
    const order = new Map(topChannelOrder.map((id, i) => [id, i]));
    list = list.filter((c) => order.has(c.channel_id)).sort((a, b) => order.get(a.channel_id) - order.get(b.channel_id));
  } else {
    list = [...list].sort((a, b) => a.subscribers - b.subscribers);
  }
  return list;
}
function renderChannels() {
  // Chunked rendering (Update 64): 30 channel cards at a time, more as
  // the user scrolls — the full 348-card list is never rendered at once.
  const list = filteredChannelList();
  const shown = list.slice(0, Math.max(channelsShown, FEED_PAGE_SIZE));
  channelsShown = shown.length;
  $('channelGrid').innerHTML = shown.map(channelCard).join('');
  document.querySelectorAll('#channelGrid .card').forEach((el) => el.onclick = (e) => { if (e.target.tagName !== 'A') navigate('/channel/' + el.dataset.id); });
  attachCardRatings();
  const end = $('channelsEnd');
  if (end) end.classList.toggle('hidden', channelsShown >= list.length);
  const cs = $('channelsSentinel');
  if (cs) cs.classList.toggle('hidden', channelsShown >= list.length);
}
function showMoreChannels() {
  const list = filteredChannelList();
  if (channelsShown >= list.length) return;
  channelsShown = Math.min(list.length, channelsShown + FEED_PAGE_SIZE);
  renderChannels();
}
async function showWatch(videoId) {
  // The video may not be in the paged cache (direct link / refresh) —
  // fetch it individually from /api/video/:id in that case (Update 64).
  let v = allVideos.find((x) => x.videoId === videoId);
  let ch = v ? allChannels.find((c) => c.channel_id === v.channelId) : null;
  if (!v) {
    try {
      const r = await fetch('/api/video/' + encodeURIComponent(videoId));
      if (!r.ok) { navigate('/'); return; }
      const d = await r.json();
      v = d.video; ch = d.channel || null;
      if (!allVideos.some((x) => x.videoId === v.videoId)) allVideos.push(v);
      if (ch && !allChannels.some((c) => c.channel_id === ch.channel_id)) allChannels.push(ch);
    } catch (e) { navigate('/'); return; }
  }
  if (!v) { navigate('/'); return; }
  if (!ch) ch = allChannels.find((c) => c.channel_id === v.channelId);
  $('player').src = `https://www.youtube.com/embed/${videoId}`;
  $('watchTitle').textContent = v.title;
  currentWatch = v;
  $('watchChannel').innerHTML = `${escapeHtml(v.channelName)} · ${fmtSubs(v.subscribers)} subscribers ${graduatedBadgeHtml(ch)}`;
  $('watchDate').textContent = watchMetaLine(v);
  $('watchLink').href = v.link;
  // Prominent "Similar to" box under the player — a core feature, not a tooltip.
  // Manual curation from channels.json (sub_genre + similar_to + why_similar);
  // RSS does not provide genre or similar-to.
  // Update 71: the "About {channel}:" blurb paragraph is GONE from this
  // box — the channel description now appears at most once, in the single
  // description block below (watchDescHtml). Similar-to / sub-genre /
  // why_similar / Watch first stay exactly as they were.
  $('watchAbout').innerHTML = ch ? `
    <h2>Similar to ${(ch.similar_to || []).map(escapeHtml).join(', ')}</h2>
    <p><strong>Category:</strong> ${escapeHtml(subLabel(ch.sub_genre || ''))}${alsoLanesHtml(ch)}</p>
    <p>${escapeHtml(ch.why_similar || '')}</p>
    <p><em>Watch first:</em> ${escapeHtml(ch.watch_first || '')}</p>
    <p class="meta">${escapeHtml(ch.name)} · ${escapeHtml(ch.handle || '')} · ${fmtSubs(ch.subscribers)} subscribers ${graduatedBadgeHtml(ch)} (checked ${escapeHtml(ch.subscribers_checked || '2026-12-03')}) · ${(ch.genres || []).map(escapeHtml).join(', ')}</p>` : '';
  // Related videos: same channel first, then other channels in the same
  // specific sub-genre. Clicking one navigates to its own watch page.
  const sameChannel = allVideos.filter((x) => x.channelId === v.channelId && x.videoId !== videoId).slice(0, 6);
  const sameGenre = ch ? allVideos.filter((x) => x.channelId !== v.channelId && allSubGenres(allChannels.find((c) => c.channel_id === x.channelId) || {}).some((g) => allSubGenres(ch).includes(g))).slice(0, 6) : [];
  $('relatedSameChannel').innerHTML = sameChannel.length ? sameChannel.map(videoCard).join('') : '<p class="empty">No other videos from this channel cached yet.</p>';
  $('relatedSameGenre').innerHTML = sameGenre.length ? sameGenre.map(videoCard).join('') : '<p class="empty">No other videos in this category cached yet.</p>';
  document.querySelectorAll('#related .card').forEach((el) => el.onclick = (e) => { if (e.target.closest('.desc-toggle')) return; const cl = e.target.closest('.channel-link'); if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; } navigate('/watch/' + el.dataset.id); });
  attachCardRatings();
  // Update 71: exactly ONE description block (see watchDescHtml) — the
  // video's own description under "Actual video description", or the
  // channel blurb once under "About {channel}" when there is none.
  $('watchDesc').innerHTML = watchDescHtml(v, ch);
  mountRating($('watchRating'), 'video', videoId, 'Rate this video:');
  if (ch) mountRating($('watchChannelRating'), 'channel', ch.channel_id, `Rate ${ch.name}:`);
  showSection('watchView');
}
async function fetchChannelPage({ reset = false } = {}) {
  if (channelLoading || !currentChannelId) return;
  if (reset) { channelVideos = []; channelOffset = 0; channelHasMore = true; }
  if (!channelHasMore) { renderChannelVideos(); return; }
  channelLoading = true;
  renderChannelVideos();
  try {
    // Channel pages always include that channel's Shorts (Update 69b) —
    // the main-feed default exclusion must never apply here.
    const r = await fetch(`/api/videos?channel=${encodeURIComponent(currentChannelId)}&shorts=1&limit=${FEED_PAGE_SIZE}&offset=${channelOffset}`);
    const d = await r.json();
    const known = new Set(channelVideos.map((v) => v.videoId));
    for (const v of (d.videos || [])) if (!known.has(v.videoId)) channelVideos.push(v);
    const seen = new Set(allVideos.map((v) => v.videoId));
    for (const v of (d.videos || [])) if (!seen.has(v.videoId)) { seen.add(v.videoId); allVideos.push(v); }
    channelOffset += (d.videos || []).length;
    channelHasMore = !!d.hasMore;
  } catch (e) { /* keeps what it has; the sentinel retries on scroll */ }
  channelLoading = false;
  renderChannelVideos();
}
function renderChannelVideos() {
  const ch = channelById(currentChannelId) || {};
  const list = channelVideos;
  // "Videos loading" state (Update 27): status is null until the first
  // fetch for this channel, lastOk false when the last fetch failed.
  const emptyMsg = !ch.status
    ? 'Videos loading… the server is fetching this channel’s latest videos — check back in a minute.'
    : (ch.status.lastOk === false
      ? 'Couldn’t fetch this channel’s videos right now — the server will retry on the next poll.'
      : 'No videos cached for this channel yet — check back after the next poll.');
  $('channelVideoGrid').innerHTML = list.length ? insertInFeedAds(list.map(videoCard)).join('') : (channelLoading ? '<p class="empty">Loading videos…</p>' : `<p class="empty">${emptyMsg}</p>`);
  document.querySelectorAll('#channelVideoGrid .card').forEach((el) => { if (!el.dataset.id) return; el.onclick = (e) => { if (e.target.closest('.desc-toggle')) return; const cl = e.target.closest('.channel-link'); if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; } navigate('/watch/' + el.dataset.id); }; });
  attachCardRatings();
  const spin = $('channelLoading'); if (spin) spin.classList.toggle('hidden', !channelLoading);
  const end = $('channelEnd'); if (end) end.classList.toggle('hidden', channelLoading || channelHasMore || !list.length);
  const sen = $('channelSentinel'); if (sen) sen.classList.toggle('hidden', !channelHasMore);
}
async function showChannel(channelId) {
  const ch = allChannels.find((c) => c.channel_id === channelId); if (!ch) { navigate('/'); return; }
  currentChannelId = channelId;
  $('channelHeader').innerHTML = `
    <h1>${escapeHtml(ch.name)}</h1>
    <p class="meta">${escapeHtml(ch.handle || '')} · ${fmtSubs(ch.subscribers)} subscribers ${graduatedBadgeHtml(ch)} (checked ${escapeHtml(ch.subscribers_checked || '2026-12-03')}) · ${escapeHtml(subLabel(ch.sub_genre || ''))}${alsoLanesHtml(ch)}</p>
    ${isGraduatedCh(ch) ? `<p class="meta">🎓 This channel joined SmallTube under 500K subscribers and has since grown past 500K. It stays listed — its videos now appear at the very end of the main feed.</p>` : ''}
    <p>${escapeHtml(ch.blurb || ch.description || '')}</p>
    <div class="watch-about"><h2>Similar to ${(ch.similar_to || []).map(escapeHtml).join(', ')}</h2><p>${escapeHtml(ch.why_similar || '')}</p><p><em>Watch first:</em> ${escapeHtml(ch.watch_first || '')}</p></div>
    <div id="channelRating" class="rating"></div>
    <p><a href="https://www.youtube.com/channel/${ch.channel_id}" target="_blank" rel="noopener">Channel on YouTube ↗</a></p>
    <p class="meta">Videos come from this channel’s public RSS feed, which only returns the latest 15 — older videos appear here only after an optional backfill (see README).</p>`;
  mountRating($('channelRating'), 'channel', ch.channel_id, `Rate ${ch.name}:`);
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
// Detection is best-effort (duration <= 120s, #shorts, or /shorts/ link);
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
    <div class="short-player"><iframe data-src="https://www.youtube.com/embed/${v.videoId}?autoplay=1&amp;mute=1&amp;playsinline=1" src="" title="${escapeHtml(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"></iframe></div>
    <!-- Update 77: NO allowfullscreen on Shorts iframes — YouTube's own
         fullscreen button traps the video and breaks scrolling to the
         next Short. Fullscreen is SmallTube's own .shorts-full class
         (see toggleShortsFullscreen below). The watch page keeps
         allowfullscreen; only Shorts drops it. -->
    <div class="short-info">
      <h3>${escapeHtml(v.title)}</h3>
      <p class="meta"><a href="/channel/${v.channelId}" class="channel-link" data-channel="${v.channelId}">${escapeHtml(v.channelName)}</a> · ${fmtSubs(v.subscribers)} subs</p>
      <p class="meta">${dateLine(v.publishedAt)}${v.durationSeconds ? ' · ' + fmtDuration(v.durationSeconds) : ''} · ${escapeHtml(subLabel(ch.sub_genre || ''))}${alsoLanesHtml(ch)}</p>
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
  return [...shortsGenres].sort().join(',') + '|' + [...shortsSubs].sort((a, b) => a - b).join(',') + '|' + (shortsReplay ? 'replay' : 'unseen');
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
    el.remove();
  });
  if (!removedAny) return true;
  shortsList = shortsList.filter((v) => !seen.has(v.videoId));
  currentShortIndex = Math.max(0, Math.min(currentShortIndex - removedBefore, shortsList.length - 1));
  return shortsList.length > 0;
}
async function showShorts() {
  showSection('shortsView');
  // Genre + subs filter state lives in the URL (Update 40) so a filtered
  // /shorts view can be shared/linked: /shorts?genre=a,b&subs=10000,50000.
  // Legacy ?maxSubs= (single cap) is still parsed.
  const params = new URLSearchParams(location.search);
  shortsGenres.clear();
  // Update 76: ?genre= and ?genres= both parsed; bare parent ids
  // ('rc') become parent tokens ('parent:rc').
  [...(params.get('genre') || '').split(','), ...(params.get('genres') || '').split(',')].map((s) => s.trim()).filter(Boolean).forEach((g) => shortsGenres.add(normaliseGenreToken(g)));
  shortsSubs.clear();
  (params.get('subs') || '').split(',').map((s) => Number(s)).filter((n) => SUBS_OPTIONS.includes(n)).forEach((n) => shortsSubs.add(n));
  const legacyMax = Number(params.get('maxSubs') || '');
  if (SUBS_OPTIONS.includes(legacyMax)) shortsSubs.add(legacyMax);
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
  // below still uses the raw token set via channelMatchesGenres.
  const expandedShorts = expandGenreTokens(shortsGenres);
  if (expandedShorts.length === 1) q.set('genre', expandedShorts[0]);
  if (expandedShorts.length > 1) q.set('genres', expandedShorts.join(','));
  if (shortsSubs.size) q.set('maxSubs', String(Math.max(...shortsSubs)));
  if (shortsReplay) q.set('includeSeen', '1');
  q.set('limit', '50');
  q.set('offset', String(shortsOffset));
  try {
    const r = await fetch('/api/shorts?' + q.toString());
    const d = await r.json();
    let videos = d.videos || [];
    if (shortsGenres.size > 1) videos = videos.filter((v) => channelMatchesGenres(channelById(v.channelId) || {}, shortsGenres));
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
    if (fresh.length && currentShortIndex === 0) {
      const fr = document.querySelector('#shortsFeed .short-item iframe');
      if (fr && !fr.getAttribute('src') && fr.dataset.src) fr.setAttribute('src', fr.dataset.src);
    }
    if (fresh.length) await fetchRatings(fresh.map((v) => 'video:' + v.videoId));
    fresh.forEach((v) => mountRating(document.getElementById('short-rate-' + v.videoId), 'video', v.videoId, 'Rate:'));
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
      ? `You've seen all the ${genreLabel} Shorts for now — new ones will show up as creators upload.`
      : `You've seen all the Shorts for now — new ones will show up as creators upload.`;
    $('shortsEndAllBtn').classList.toggle('hidden', !(shortsGenres.size || shortsSubs.size));
  }
  $('shortsEmpty').classList.toggle('hidden', shortsList.length > 0 || allSeen);
  $('shortsEmpty').textContent = shortsTotalAll === 0
    ? 'No Shorts found yet — durations are still being fetched for some videos; check back after the next poll.'
    : 'No unseen Shorts match those filters — try a different category.';
  $('shortsSeenLine').textContent = shortsSeenCount ? `Seen: ${shortsSeenCount} Short${shortsSeenCount === 1 ? '' : 's'} hidden from this feed.` : '';
  $('shortsReplayNote').classList.toggle('hidden', !shortsReplay);
}
function shortsFiltersChanged() {
  // Changing genre/sub-count resets the player to the first unseen Short
  // in that filter (Update 40) and writes the filter into the URL.
  const q = new URLSearchParams();
  if (shortsGenres.size) q.set('genre', [...shortsGenres].join(','));
  if (shortsSubs.size) q.set('subs', [...shortsSubs].sort((a, b) => a - b).join(','));
  shortsReplay = false; // changing genre leaves replay mode
  navigate('/shorts' + (q.toString() ? '?' + q.toString() : ''));
}
function setActiveShort(idx, opts) {
  if (!shortsList.length) return;
  idx = Math.max(0, Math.min(shortsList.length - 1, idx));
  currentShortIndex = idx;
  // Chunked loading (Update 64): swiping near the end of the loaded
  // chunk fetches the next 50 Shorts before the viewer runs out.
  if (idx >= shortsList.length - 5) fetchShortsPage();
  const feed = $('shortsFeed');
  if (opts && opts.scroll !== false) feed.scrollTo({ top: idx * feed.clientHeight, behavior: 'smooth' });
  // Lazy-load iframes: only the active Short and its neighbours have a src,
  // so only one video plays at a time.
  document.querySelectorAll('#shortsFeed .short-item').forEach((el, i) => {
    const fr = el.querySelector('iframe');
    if (!fr) return;
    if (Math.abs(i - idx) <= 1) { if (!fr.getAttribute('src')) fr.setAttribute('src', fr.dataset.src); }
    else fr.removeAttribute('src');
  });
  armShortsTimer();
  armSeenTimer();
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
  // Update 77: leaving /shorts exits our near-fullscreen too, so the
  // fixed-position wrapper cannot linger over the next view.
  if (typeof setShortsFullscreen === 'function' && shortsFullscreen) setShortsFullscreen(false);
  document.querySelectorAll('#shortsFeed iframe').forEach((fr) => fr.removeAttribute('src'));
}
// Live duration updates (Update 21) + view counts (Update 71): every
// 60s, ask the server for the durations and view counts of the videos
// currently on screen and patch the badges / meta lines in place — no
// page reload, no manual refresh. New videos appear with no badge and no
// view count; both appear once the background fetch knows them.
async function refreshDurations() {
  if (document.hidden) return;
  const ids = [...new Set([...document.querySelectorAll('.card[data-id]')].map((el) => el.dataset.id))];
  if (location.pathname.startsWith('/watch/') && currentWatch) ids.push(currentWatch.videoId);
  if (!ids.length) return;
  try {
    const r = await fetch('/api/durations?ids=' + encodeURIComponent(ids.join(',')));
    const d = await r.json();
    let changed = false;
    for (const [id, info] of Object.entries(d.durations || {})) {
      const v = allVideos.find((x) => x.videoId === id);
      if (v && !v.durationSeconds) { v.durationSeconds = info.seconds; v.durationSource = info.source; changed = true; }
      const wrap = document.querySelector(`.card[data-id="${id}"] .thumb-wrap`);
      if (wrap && !wrap.querySelector('.duration-badge')) {
        const b = document.createElement('span');
        b.className = 'duration-badge'; b.textContent = fmtDuration(info.seconds);
        wrap.appendChild(b);
      }
      // A newly-known duration ≤120s can also newly qualify a video as a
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
      const v = allVideos.find((x) => x.videoId === id);
      if (v && v.viewCount == null) { v.viewCount = info.views; v.viewCountSource = info.source; }
      if (currentWatch && currentWatch.videoId === id) { currentWatch.viewCount = info.views; currentWatch.viewCountSource = info.source; }
      const meta = document.querySelector(`.card[data-id="${id}"] .video-meta`);
      if (meta && v) meta.textContent = cardMetaLine(v);
    }
    if (currentWatch && location.pathname.startsWith('/watch/')) {
      $('watchDate').textContent = watchMetaLine(currentWatch);
    }
    // A length range may newly match now that durations are known.
    if (changed && selectedLengths.length) resetFeed();
  } catch (e) { /* durations are optional — feed still works without them */ }
}
setInterval(refreshDurations, 60000);
// "New videos" affordance (Update 69): the server polls in the
// background on its own now, so an already-open feed can go stale.
// Every 60s (same cadence as the duration check, no extra load worth
// naming) ask /api/health how many videos are cached; if that grew
// since this page loaded, show a pill — the page is NEVER auto-reloaded
// under the visitor. Clicking the pill reloads the feed and re-baselines.
let baselineVideosCached = null;
async function checkForNewVideos() {
  if (document.hidden) return;
  try {
    const r = await fetch('/api/health');
    const d = await r.json();
    if (typeof d.videosCached !== 'number') return;
    if (baselineVideosCached === null) { baselineVideosCached = d.videosCached; return; }
    const btn = $('newVideosBtn');
    if (!btn) return;
    if (d.videosCached > baselineVideosCached && !$('feedView').classList.contains('hidden') && activeTab === 'videos') {
      const n = d.videosCached - baselineVideosCached;
      btn.classList.remove('hidden');
      btn.textContent = `↑ ${n} new video${n === 1 ? '' : 's'} — refresh feed`;
    }
  } catch (e) { /* health check is optional — feed still works without it */ }
}
setInterval(checkForNewVideos, 60000);
checkForNewVideos();
function showSection(id) {
  ['watchView', 'channelView', 'aboutView', 'privacyView', 'feedView', 'searchView', 'shortsView'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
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
  // Top banner: hidden on the homepage feed view so no ad ever sits above
  // the first videos; shown on watch / channel / search / about / shorts.
  const topAd = $('topAdBanner'); if (topAd) topAd.classList.toggle('hidden', id === 'feedView');
  if (id !== 'watchView') { $('player').src = ''; currentWatch = null; }
  if (id !== 'shortsView') stopShorts();
  window.scrollTo(0, 0);
  // Update 79: navigation closes the expanded mobile search.
  const bar = document.querySelector('.topbar');
  if (bar) { bar.classList.remove('search-open'); const sb = $('searchIconBtn'); if (sb) sb.setAttribute('aria-expanded', 'false'); }
  syncFeedWide();
}
function route() {
  // Real separate pages: /watch/VIDEO_ID, /channel/CHANNEL_ID, /shorts,
  // /about, /privacy. The server serves index.html for each of these paths, and this
  // function renders the matching view. The homepage is only a grid of
  // thumbnails linking to /watch/ pages — videos never play inline there.
  const p = location.pathname || '/';
  if (p.startsWith('/watch/')) return showWatch(decodeURIComponent(p.slice(7).split('/')[0]));
  if (p.startsWith('/channel/')) return showChannel(decodeURIComponent(p.slice(9).split('/')[0]));
  if (p === '/shorts') return showShorts();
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
document.addEventListener('click', (e) => { if (!e.target.closest('#searchWrap')) hideSuggestions(); });
// Clean toolbar (Update 53): two buttons + panels, counts on the buttons.
$('genresBtn').onclick = () => togglePanel('genresPanel');
$('filtersBtn').onclick = () => togglePanel('filtersPanel');
$('shortsGenresBtn').onclick = () => togglePanel('shortsGenresPanel');
$('shortsFiltersBtn').onclick = () => togglePanel('shortsFiltersPanel');
document.querySelectorAll('.panel-done').forEach((b) => b.onclick = closePanels);
$('genresClearBtn').onclick = () => { feedGenres.clear(); syncPanelChecks(); collapseUnselectedGroups($('genresPanel')); syncToolbarLabels(); syncFeedGenresUrl(); resetFeed(); };
$('shortsGenresClearBtn').onclick = () => { shortsGenres.clear(); syncPanelChecks(); collapseUnselectedGroups($('shortsGenresPanel')); shortsFiltersChanged(); };
$('filtersClearBtn').onclick = () => { feedSubs.clear(); feedGraduatedOnly = false; feedShowShorts = false; syncPanelChecks(); setLengths([], { renderNow: false }); syncToolbarLabels(); resetFeed(); };
$('shortsFiltersClearBtn').onclick = () => { shortsSubs.clear(); syncPanelChecks(); shortsFiltersChanged(); };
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
$('clearFiltersBtn').onclick = () => {
  $('searchInput').value = '';
  feedGenres.clear(); feedSubs.clear(); feedGraduatedOnly = false; feedShowShorts = false;
  syncPanelChecks();
  collapseUnselectedGroups($('genresPanel'));
  setLengths([], { renderNow: false });
  $('sortSelect').value = 'newest'; sortMode = 'newest'; topVideoOrder = []; topChannelOrder = [];
  syncToolbarLabels();
  syncFeedGenresUrl();
  resetFeed();
};
// Search results toolbar (Update 78): same buttons/panels as the
// homepage, but wired to the search page's own state + refreshSearch.
$('searchGenresBtn').onclick = () => togglePanel('searchGenresPanel');
$('searchFiltersBtn').onclick = () => togglePanel('searchFiltersPanel');
$('searchGenresClearBtn').onclick = () => { searchGenres.clear(); syncPanelChecks(); collapseUnselectedGroups($('searchGenresPanel')); syncSearchToolbarLabels(); refreshSearch(); };
$('searchFiltersClearBtn').onclick = () => { searchSubs.clear(); searchLengths = []; syncPanelChecks(); syncSearchToolbarLabels(); refreshSearch(); };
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
// Search-type selector (Update 78): button in the search bar + dropdown.
// Outside click / Esc closes the menu (the suggestions closer below
// hides suggestions too when the click is outside #searchWrap).
$('searchTypeBtn').onclick = (e) => { e.stopPropagation(); const m = $('searchTypeMenu'); m.classList.toggle('hidden'); $('searchTypeBtn').setAttribute('aria-expanded', String(!m.classList.contains('hidden'))); };
document.querySelectorAll('#searchTypeMenu button').forEach((b) => b.onclick = () => setSearchType(b.dataset.type));
document.addEventListener('click', (e) => { if (!e.target.closest('.search-type-wrap')) closeTypeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTypeMenu(); });
syncSearchTypeUI(); syncSearchToolbarLabels();
document.querySelectorAll('input[name="tab"]').forEach((r) => r.addEventListener('change', (e) => { activeTab = e.target.value; render(); }));
// Shared in-place feed refresh (Update 77) — used by BOTH the ↻
// "Refresh feed" button and the "N new videos" pill.
// Root cause of the reported bug: the old refreshBtn handler only
// called load(), which re-fetches /api/channels and re-renders the
// ALREADY-LOADED feedVideos array — it never reset pagination and
// never re-fetched page 1 from /api/videos, so videos the background
// poller had already cached never appeared, and "Refreshing…" stayed
// stuck forever (only fetchFeedPage writes the normal status text, and
// it was never called). A full page reload worked only because a fresh
// page starts with an empty feed and fetches page 1.
// This helper re-fetches page 1 with the current filters applied,
// resets pagination, re-renders the grid in place, scrolls to the top
// so the newest videos are visible, and re-baselines the new-videos
// pill so it clears. No page reload.
async function refreshFeedInPlace() {
  const pill = $('newVideosBtn');
  if (pill) pill.classList.add('hidden');
  const before = feedVideos.slice();
  $('statusLine').textContent = 'Refreshing…';
  // fetchFeedPage() no-ops while a scroll fetch is in flight — wait for
  // it to finish first so the reset actually runs.
  for (let i = 0; i < 10 && feedLoading; i++) await new Promise((r) => setTimeout(r, 200));
  await resetFeed();
  if (activeTab === 'videos') {
    if (!feedVideos.length && before.length) {
      // The re-fetch failed and the reset had already cleared the grid
      // — restore what was showing rather than blanking the feed.
      feedVideos = before;
      feedOffset = before.length;
      feedHasMore = true;
      renderFeed();
      $('statusLine').textContent = 'Refresh failed — showing previous videos. Try again.';
      return;
    }
    window.scrollTo(0, 0);
  }
  // Re-baseline against the fresh cache so the pill does not reappear
  // for the videos just loaded.
  try { const d = await (await fetch('/api/health')).json(); if (typeof d.videosCached === 'number') baselineVideosCached = d.videosCached; } catch (e) { baselineVideosCached = null; }
}
$('refreshBtn').onclick = async () => {
  // Kick off the manual server poll as a backstop, but do NOT wait on
  // it: the server answers immediately and polls in the background (and
  // the rolling poller usually skips it via the pollRunning guard). The
  // videos the pill counts are already in the cache — what the visitor
  // needs is the in-place re-fetch below.
  fetch('/api/refresh', { method: 'POST' }).catch(() => {});
  await refreshFeedInPlace();
};
$('newVideosBtn').onclick = () => { refreshFeedInPlace(); };
$('backBtn').onclick = () => { navigate('/'); };
$('channelBackBtn').onclick = () => { navigate('/'); };
$('aboutBackBtn').onclick = () => { navigate('/'); };
$('privacyBackBtn').onclick = () => { navigate('/'); };
$('homeBtn').onclick = () => { navigate('/'); };
$('shortsNavLink').onclick = (e) => { e.preventDefault(); navigate('/shorts'); };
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
document.addEventListener('keydown', (e) => {
  if ($('shortsView').classList.contains('hidden')) return;
  // Update 77: Esc exits our own near-fullscreen (no native fullscreen
  // is used, so the browser does not do this for us).
  if (e.key === 'Escape' && shortsFullscreen) { e.preventDefault(); setShortsFullscreen(false); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); shortStep(1); }
  if (e.key === 'ArrowUp') { e.preventDefault(); shortStep(-1); }
});
$('shortsPrev').onclick = () => shortStep(-1);
$('shortsNext').onclick = () => shortStep(1);
// Shorts near-fullscreen (Update 77) — OUR OWN fullscreen, NOT the
// browser's native Fullscreen API and NOT YouTube's embedded fullscreen.
// Root cause of the live bug: the old code called requestFullscreen on
// #shortsWrap, and the Shorts iframes carried allowfullscreen, so the
// video could end up in YouTube's native fullscreen — the iframe traps
// the video there and wheel / arrow keys / on-screen buttons / swipe
// all stop reaching SmallTube, so the viewer cannot move to the next
// Short at all. Fix: no requestFullscreen anywhere for Shorts; the
// button toggles the .shorts-full class on #shortsWrap instead, which
// expands our own player container to near-viewport (fixed, 6px inset
// + border frame). The feed, wheel handler, document key handler and
// nav buttons are the SAME elements and code path as the normal panel,
// so all four navigation modes keep working in this mode. Esc or the
// button exits; exiting returns to the same Short (re-scroll after the
// layout change), and leaving /shorts exits it too (via stopShorts).
let shortsFullscreen = false;
function isShortsFullscreen() { return shortsFullscreen; }
function setShortsFullscreen(on) {
  const el = $('shortsWrap');
  if (!el) return;
  shortsFullscreen = !!on;
  el.classList.toggle('shorts-full', shortsFullscreen);
  document.body.classList.toggle('shorts-full-active', shortsFullscreen);
  syncShortsFullscreenBtn();
  // The feed height changes when entering/exiting, so re-scroll to the
  // current Short instead of leaving the viewer stranded between two.
  setTimeout(() => { const feed = $('shortsFeed'); if (feed) feed.scrollTop = currentShortIndex * feed.clientHeight; }, 60);
}
function toggleShortsFullscreen() { setShortsFullscreen(!shortsFullscreen); }
function syncShortsFullscreenBtn() {
  const btn = $('shortsFullscreenBtn');
  if (!btn) return;
  // Our fullscreen works everywhere — no API support check, the button
  // is never hidden for lack of it.
  btn.classList.remove('hidden');
  btn.textContent = shortsFullscreen ? '✕' : '⛶';
  btn.setAttribute('aria-label', shortsFullscreen ? 'Exit fullscreen' : 'Fullscreen Shorts player');
  btn.title = shortsFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen';
}
$('shortsFullscreenBtn').onclick = toggleShortsFullscreen;
syncShortsFullscreenBtn();
$('shortsReplayBtn').onclick = () => { shortsReplay = true; showShorts(); };
$('shortsResetBtn').onclick = () => resetSeenList();
$('shortsResetSeenBtn').onclick = () => resetSeenList();
$('shortsEndAllBtn').onclick = () => { shortsReplay = false; shortsGenres.clear(); shortsSubs.clear(); syncPanelChecks(); collapseUnselectedGroups($('shortsGenresPanel')); navigate('/shorts'); };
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
$('themeBtn').onclick = () => { const h = document.documentElement; const next = h.dataset.theme === 'dark' ? 'light' : 'dark'; h.dataset.theme = next; localStorage.setItem('smalltube-theme', next); $('themeBtn').textContent = next === 'dark' ? '☀️' : '🌙'; };
const savedTheme = localStorage.getItem('smalltube-theme'); if (savedTheme) { document.documentElement.dataset.theme = savedTheme; $('themeBtn').textContent = savedTheme === 'dark' ? '☀️' : '🌙'; }
// ---------- Desktop feed full-width on scroll (Update 79) ----------
// Once the visitor scrolls past the sidebar (About box + ad + New here
// box), the main feed expands to the full width of the screen — 4 videos
// wide instead of 3 — so the freed-up sidebar space is used for videos.
// Trigger is the sidebar's BOTTOM edge leaving the viewport, so nothing
// still visible pops out of existence mid-scroll; scrolling back up
// restores the sidebar and the 3-wide grid. Desktop only (min-width
// 901px, matching the CSS breakpoint); mobile stacks the sidebar below
// the feed and is untouched. Only applies while the main feed view is
// shown — channel / watch / search pages keep the sidebar. Runs on
// scroll (passive), resize, every feed render, and every view switch
// (showSection scrolls to top, which clears it).
// Subtlety 1: while expanded the sidebar is display:none, so its
// getBoundingClientRect() is all zeros and can never report "back in
// view" — so the sidebar's document Y of its bottom edge is cached
// while it is visible, and the restore decision uses scrollY against
// that cached value, with a 24px dead band so it can't flicker at the
// boundary. The sidebar sits at the top of the page with static
// content, so the cached value stays valid; it is re-cached on every
// call while the sidebar is visible.
// Subtlety 2 (the real trap): toggling reflows the grid (3 <-> 4
// columns), which changes the document height, and the browser's scroll
// anchoring / clamping then moves scrollY on its own — on a short page
// that swing can cross the restore threshold and toggle straight back,
// oscillating forever. So toggles are gated on the visitor's scroll
// DIRECTION, tracked from wheel / touch / keyboard input and from
// scroll deltas: expand only while moving down (or before any input,
// e.g. back-button scroll restore), restore only while moving up.
// Anchoring swings carry no input direction, so they can never
// re-trigger a toggle. Scroll-delta direction updates pause for 500ms
// after a toggle, so the anchoring swing itself can't overwrite the
// recorded direction either.
let sidebarBottomDocY = null;
let feedWideDir = null; // 'up' | 'down' | null (no scroll input seen yet)
let feedWideDirLockUntil = 0;
let feedWideLastY = null;
function feedWideNoteInput(dir) { feedWideDir = dir; }
window.addEventListener('wheel', (e) => { if (e.deltaY) feedWideNoteInput(e.deltaY < 0 ? 'up' : 'down'); }, { passive: true });
let feedWideTouchY = null;
window.addEventListener('touchstart', (e) => { feedWideTouchY = e.touches[0] ? e.touches[0].clientY : null; }, { passive: true });
window.addEventListener('touchmove', (e) => {
  if (feedWideTouchY == null || !e.touches[0]) return;
  const d = feedWideTouchY - e.touches[0].clientY;
  if (Math.abs(d) > 4) feedWideNoteInput(d < 0 ? 'up' : 'down');
  feedWideTouchY = e.touches[0].clientY;
}, { passive: true });
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Home') feedWideNoteInput('up');
  else if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'End') feedWideNoteInput('down');
  else if (e.key === ' ') feedWideNoteInput(e.shiftKey ? 'up' : 'down');
});
function onFeedWideScroll() {
  const y = window.scrollY;
  if (Date.now() >= feedWideDirLockUntil && feedWideLastY != null && y !== feedWideLastY) {
    feedWideDir = y < feedWideLastY ? 'up' : 'down';
  }
  feedWideLastY = y;
  syncFeedWide();
}
function syncFeedWide() {
  const layout = document.querySelector('.layout');
  const sidebar = document.querySelector('.sidebar');
  if (!layout || !sidebar) return;
  if (!window.matchMedia('(min-width: 901px)').matches
    || $('feedView').classList.contains('hidden')) {
    layout.classList.remove('feed-wide');
    return;
  }
  if (!layout.classList.contains('feed-wide')) {
    // Sidebar visible: measure live and cache its document bottom.
    const rectBottom = sidebar.getBoundingClientRect().bottom;
    sidebarBottomDocY = rectBottom + window.scrollY;
    if (rectBottom <= 0 && feedWideDir !== 'up') {
      layout.classList.add('feed-wide');
      feedWideDirLockUntil = Date.now() + 500;
    }
  } else if (sidebarBottomDocY != null && window.scrollY < sidebarBottomDocY - 24 && feedWideDir === 'up') {
    // Sidebar hidden: restore only on a genuine upward scroll, once the
    // user has come back up far enough that its bottom edge would be
    // inside the viewport again.
    layout.classList.remove('feed-wide');
    feedWideDirLockUntil = Date.now() + 500;
  }
}
window.addEventListener('scroll', onFeedWideScroll, { passive: true });
window.addEventListener('resize', syncFeedWide);
// ---------- Infinite scroll observers (Update 64) ----------
// One sentinel per paged list; when it scrolls within 600px of the
// viewport, the next chunk loads. Loading spinner + "You're caught up"
// end state are rendered by each list's render function. No
// auto-loading happens while a list is hidden (its sentinel is hidden
// too). Very old browsers without IntersectionObserver simply don't
// auto-load — the Refresh button still works.
function setupScrollObservers() {
  if (!('IntersectionObserver' in window)) return;
  const watch = (id, fn, visible) => {
    const el = $(id);
    if (!el) return;
    new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && visible()) fn();
    }, { rootMargin: '600px' }).observe(el);
  };
  watch('feedSentinel', () => fetchFeedPage(), () => activeTab === 'videos' && !$('feedView').classList.contains('hidden'));
  watch('channelsSentinel', () => showMoreChannels(), () => activeTab === 'channels' && !$('feedView').classList.contains('hidden'));
  watch('channelSentinel', () => fetchChannelPage(), () => !$('channelView').classList.contains('hidden'));
  watch('searchSentinel', () => fetchSearchPage(), () => !$('searchView').classList.contains('hidden'));
}
setupScrollObservers();
load();

