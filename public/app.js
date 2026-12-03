let allVideos = [], allChannels = [], activeTab = 'videos';
// Clean toolbar state (Update 53): multi-select genre + subscriber sets.
// Empty = no filtering. Feed selections live in memory (only length is in
// the URL, per Update 51); /shorts selections live in the URL (Update 40).
const feedGenres = new Set(); // sub-genre values, e.g. 'true-crime-interrogation'
const feedSubs = new Set(); // subscriber "up to" caps, e.g. 10000, 250000
const shortsGenres = new Set();
const shortsSubs = new Set();
const SUBS_OPTIONS = [10000, 25000, 50000, 100000, 250000, 500000];
let sortMode = 'newest'; // homepage default is ALWAYS newest first (Update 10)
let topVideoOrder = [], topChannelOrder = [];
let ratingCache = {};
const MIN_VOTES = 10; // % liked only shows at/above this (server enforces the same)

const $ = (id) => document.getElementById(id);
const fmtSubs = (n) => n >= 1000 ? (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n);
const timeAgo = (d) => { if (!d) return ''; const s = (Date.now() - new Date(d)) / 1000; if (s < 3600) return Math.max(1, Math.round(s / 60)) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' hours ago'; const days = Math.round(s / 86400); return days === 1 ? '1 day ago' : days + ' days ago'; };
function navigate(path) { history.pushState({}, '', path); route(); }
const escapeHtml = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const subLabel = (s) => s.replace(/-/g, ' ');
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
function expandableDescHtml(v) {
  const full = descTextFor(v);
  if (!full) return '';
  const words = full.split(/\s+/).filter(Boolean);
  if (words.length <= 10) return `<p class="desc">${escapeHtml(full)}</p>`;
  return `<p class="desc"><span class="desc-preview">${escapeHtml(descPreview(full))}</span><span class="desc-full hidden">${escapeHtml(full)}</span> <button type="button" class="desc-toggle" aria-expanded="false" aria-label="Expand description">▸</button></p>`;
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
  if (!r.display) return `${counts} · ${r.total} vote${r.total === 1 ? '' : 's'} so far (% shows after ${MIN_VOTES} votes)`;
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
      <span class="rating-text">1 vote per IP address.</span>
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
// suggestions (matching creators, with sub count) as you type; Enter shows
// a results page: matching creators first, then matching videos.
let suggestTimer = null;
function hideSuggestions() { $('searchSuggest').classList.add('hidden'); $('searchSuggest').innerHTML = ''; }
async function updateSuggestions() {
  const q = $('searchInput').value.trim();
  const box = $('searchSuggest');
  if (q.length < 2) { hideSuggestions(); return; }
  try {
    const r = await fetch('/api/search?q=' + encodeURIComponent(q));
    const d = await r.json();
    if (!$('searchInput').value.trim().startsWith(q) || !d.channels.length) { hideSuggestions(); return; }
    box.innerHTML = d.channels.slice(0, 8).map((c) => `<button type="button" class="suggest-item" data-id="${c.channel_id}"><strong>${escapeHtml(c.name)}</strong> <span class="meta">${fmtSubs(c.subscribers)} subscribers · ${escapeHtml(subLabel(c.sub_genre || ''))}</span>${graduatedBadgeHtml(c)}</button>`).join('')
      + `<button type="button" class="suggest-item suggest-all">Search for "${escapeHtml(q)}" →</button>`;
    box.classList.remove('hidden');
    box.querySelectorAll('.suggest-item[data-id]').forEach((b) => b.onclick = (e) => { e.preventDefault(); hideSuggestions(); navigate('/channel/' + b.dataset.id); });
    box.querySelector('.suggest-all').onclick = () => doSearch(q);
  } catch (e) { hideSuggestions(); }
}
function doSearch(q) {
  q = (q || '').trim();
  hideSuggestions();
  if (!q) { navigate('/'); return; }
  navigate('/search?q=' + encodeURIComponent(q));
}
async function fetchSearchPage({ reset = false } = {}) {
  if (searchLoading || !currentSearchQ) return;
  if (reset) { searchVideos = []; searchOffset = 0; searchHasMore = true; }
  if (!searchHasMore) { renderSearchVideos(); return; }
  searchLoading = true;
  renderSearchVideos();
  try {
    const r = await fetch('/api/search?q=' + encodeURIComponent(currentSearchQ) + `&limit=${FEED_PAGE_SIZE}&offset=${searchOffset}`);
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
  $('searchVideoGrid').innerHTML = searchVideos.map(videoCard).join('');
  document.querySelectorAll('#searchVideoGrid .card').forEach((el) => el.onclick = (e) => { if (e.target.closest('.desc-toggle')) return; const cl = e.target.closest('.channel-link'); if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; } navigate('/watch/' + el.dataset.id); });
  attachCardRatings();
  const spin = $('searchLoading'); if (spin) spin.classList.toggle('hidden', !searchLoading);
  const end = $('searchEnd'); if (end) end.classList.toggle('hidden', searchLoading || searchHasMore || !searchVideos.length);
  const sen = $('searchSentinel'); if (sen) sen.classList.toggle('hidden', !searchHasMore);
}
async function showSearch(q) {
  currentSearchQ = q;
  $('searchInput').value = q;
  $('searchTitle').textContent = q ? `Results for "${q}"` : 'Search';
  showSection('searchView');
  // Channels (max 20) render at once; videos page in chunks of 30
  // (Update 64). This first call (limit=1) only counts the videos;
  // fetchSearchPage below loads page 1 for real. Graduated channels
  // stay searchable (Update 63) and show their badge on the card.
  const r = await fetch('/api/search?q=' + encodeURIComponent(q) + '&limit=1&offset=0');
  const d = await r.json();
  const noResults = !d.channels.length && !d.totalVideos;
  $('searchEmpty').classList.toggle('hidden', !noResults);
  $('searchEmpty').innerHTML = noResults
    ? `No creators found for "${escapeHtml(q)}" — try a genre filter instead. <button class="chip" id="searchEmptyBtn">Browse all videos →</button>`
    : '';
  const eb = $('searchEmptyBtn'); if (eb) eb.onclick = () => { $('searchInput').value = ''; navigate('/'); };
  $('searchChannelsTitle').classList.toggle('hidden', !d.channels.length);
  $('searchVideosTitle').classList.toggle('hidden', !d.totalVideos);
  $('searchChannelGrid').innerHTML = d.channels.map(channelCard).join('');
  document.querySelectorAll('#searchChannelGrid .card').forEach((el) => el.onclick = (e) => { if (e.target.tagName !== 'A') navigate('/channel/' + el.dataset.id); });
  attachCardRatings();
  fetchSearchPage({ reset: true });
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

// ---------- Setup banner (Updates 28 + 48) ----------
// Three items, each auto-hides once it is done; if all are done the whole
// banner disappears. 1. Database (h.db === 'postgres'). 2. Suggestion
// notifications (h.notificationsConfigured — RESEND_API_KEY or
// DISCORD_WEBHOOK_URL set in Render). 3. Secrets (h.adminEnabled and
// h.websubSecretConfigured — ADMIN_PASSWORD and WEB_SUB_SECRET set in
// Render, never in GitHub). Reminder only, never a gate:
// everything works without any of them. No dismiss button on purpose — a
// casual dismiss must not hide a reminder while setup is still missing.
function showDbBanner(h) {
  const banner = $('dbBanner');
  if (!banner) return;
  const dbDone = h.db === 'postgres' && h.dbOk;
  const notifyDone = !!h.notificationsConfigured;
  const secretsDone = !!h.adminEnabled && !!h.websubSecretConfigured;
  $('dbBannerDb').classList.toggle('hidden', dbDone);
  $('dbBannerNotify').classList.toggle('hidden', notifyDone);
  $('dbBannerSecrets').classList.toggle('hidden', secretsDone);
  if (dbDone && notifyDone && secretsDone) { banner.classList.add('hidden'); return; }
  banner.classList.remove('hidden');
  const left = [];
  if (!dbDone) left.push('database');
  if (!notifyDone) left.push('suggestion notifications');
  if (!secretsDone) left.push('secrets');
  $('setupRemaining').textContent = left.length === 1 ? left[0] + ' left:' : left.length + ' things left:';
  const err = $('dbBannerError');
  if (h.dbConfigured && h.dbError && !dbDone) {
    err.classList.remove('hidden');
    err.textContent = 'Database configured but unreachable — check DATABASE_URL in Render > Environment. Error: ' + h.dbError;
  } else {
    err.classList.add('hidden');
  }
}

// ---------- Suggest modal (Update 47) ----------
// Header Suggest button -> modal with two options (radio tabs): suggest
// a channel, or leave a comment. Submits to POST /api/suggest; on
// success shows the Thanks panel. Nothing here is published publicly.
function buildSuggestGenreOptions() {
  const sel = $('suggestGenre');
  if (!sel) return;
  // Same specific sub-genre taxonomy as the main feed / /shorts filters
  // (Update 42): options come from channels.json, so a genre picked here
  // means the same thing everywhere else on the site.
  const subs = [...new Set(allChannels.map((c) => c.sub_genre).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">— pick a sub-genre (optional) —</option>' + subs.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(subLabel(g))}</option>`).join('');
}
function suggestType() {
  return (document.querySelector('input[name="suggestType"]:checked') || {}).value || 'channel';
}
function openSuggestModal() {
  $('suggestForm').classList.remove('hidden');
  $('suggestThanks').classList.add('hidden');
  $('suggestError').classList.add('hidden');
  $('suggestModal').classList.remove('hidden');
  const t = suggestType();
  $('suggestChannelFields').classList.toggle('hidden', t !== 'channel');
  $('suggestCommentFields').classList.toggle('hidden', t !== 'comment');
  (t === 'channel' ? $('suggestChannelName') : $('suggestMessage')).focus();
}
function closeSuggestModal() { $('suggestModal').classList.add('hidden'); }
async function submitSuggestForm(e) {
  e.preventDefault();
  const err = $('suggestError');
  err.classList.add('hidden');
  const t = suggestType();
  const payload = {
    type: t,
    website: $('suggestWebsite').value, // honeypot — normally empty
    channel_name: $('suggestChannelName').value,
    channel_url: $('suggestChannelUrl').value,
    genre: $('suggestGenre').value,
    message: t === 'channel' ? $('suggestWhy').value : $('suggestMessage').value,
    name: $('suggestName').value,
    email: $('suggestEmail').value,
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

async function load() {
  fetch('/api/health').then((r) => r.json()).then(showDbBanner).catch(() => {});
  // Update 64: the video list is paged server-side (30 at a time) — the
  // client no longer fetches the whole multi-thousand-video list up
  // front. Channels (348, small) still load in one request; the first
  // feed page loads through render() -> fetchFeedPage().
  const cRes = await fetch('/api/channels');
  allChannels = await cRes.json() || [];
  buildFilterPanels(); buildSuggestGenreOptions(); syncToolbarLabels();
  // Length filter from the URL (?length=...), so a shared / refreshed
  // filtered view restores its ranges (Update 51).
  selectedLengths = parseLengthParam(new URLSearchParams(location.search).get('length'));
  syncLengthChips();
  route(); // render() loads the first feed page; buildFeatured runs once it lands
}
// ---------- Clean toolbar panels (Update 53 + 57 + 58) ----------
// Genres panel: grouped multi-select sub-genre checkboxes with counts,
// plus a search box at the top (Update 58) — live, case-insensitive,
// partial matches; selected genres stay visible even when they don't
// match the search text; "No genres match" state with a Clear search
// button. Filters panel: subscriber-count multi-select checkboxes +
// the length multi-select chips (Update 51). Selections apply
// immediately; counts show on the buttons only (syncToolbarLabels).
// Panels close on Done / outside click / Esc. The same specific
// sub-genre taxonomy is used on the main feed and /shorts (Update 41):
// one builder fills both panels from channels.json, so a genre picked
// in one place means the same thing in the other. No new broad buckets
// invented just for /shorts.
// TEST-MARKER2-START
// Group sub-genres under their broad genre for the Genres panel:
// grouped, alphabetical, with channel counts — so 30+ entries stay
// scannable. Each sub-genre has ONE home: its channel's first broad
// genre. Channels are sorted first so the home is deterministic even
// when a sub-genre's channels list different broad genres first.
function groupSubGenres(channels) {
  const sorted = [...(channels || [])].filter((c) => c && c.sub_genre).sort((a, b) => (a.sub_genre < b.sub_genre ? -1 : a.sub_genre > b.sub_genre ? 1 : (a.name || '') < (b.name || '') ? -1 : 1));
  const byBroad = new Map();
  const home = new Map(); // sub_genre -> its one entry; first-seen (in sorted order) decides the home broad, every channel still counts toward it
  for (const c of sorted) {
    let entry = home.get(c.sub_genre);
    if (!entry) {
      const broad = (c.genres && c.genres[0]) || 'Other';
      if (!byBroad.has(broad)) byBroad.set(broad, new Map());
      entry = { value: c.sub_genre, label: subLabel(c.sub_genre), count: 0 };
      byBroad.get(broad).set(c.sub_genre, entry);
      home.set(c.sub_genre, entry);
    }
    entry.count++;
  }
  return [...byBroad.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([broad, m]) => ({
    broad,
    subs: [...m.values()].sort((a, b) => a.value.localeCompare(b.value)),
  }));
}
// TEST-MARKER2-END
// A channel matches a selected sub-genre set via its primary sub-genre
// OR its secondary tag (Update 42: secondary is a genuine second lane).
function channelMatchesGenres(ch, genresSet) {
  if (!genresSet || !genresSet.size) return true;
  return genresSet.has(ch.sub_genre) || genresSet.has(ch.secondary_sub_genre);
}
let openPanelId = null;
function syncGroupStates(panelEl) {
  panelEl.querySelectorAll('.panel-group').forEach((g) => {
    const boxes = [...g.querySelectorAll('.panel-row input[type=checkbox]')];
    const head = g.querySelector('.panel-group-head input[type=checkbox]');
    if (!head || !boxes.length) return;
    const n = boxes.filter((b) => b.checked).length;
    head.checked = n === boxes.length;
    head.indeterminate = n > 0 && n < boxes.length;
  });
}
function filterGenrePanel(panelEl, query) {
  // Live search (Update 58): case-insensitive, partial match on the
  // sub-genre label or value. Selected genres stay visible even when
  // they don't match the search text.
  const q = String(query || '').trim().toLowerCase();
  let visible = 0;
  panelEl.querySelectorAll('.panel-row').forEach((row) => {
    const cb = row.querySelector('input[type=checkbox]');
    const keep = !q || (row.dataset.search || '').toLowerCase().includes(q) || cb.checked;
    row.classList.toggle('hidden', !keep);
    if (keep) visible++;
  });
  panelEl.querySelectorAll('.panel-group').forEach((g) => {
    const anyVisible = [...g.querySelectorAll('.panel-row')].some((r) => !r.classList.contains('hidden'));
    g.classList.toggle('hidden', !anyVisible);
  });
  const noMatch = panelEl.querySelector('.genre-no-match');
  if (noMatch) noMatch.classList.toggle('hidden', visible > 0);
}
function buildGenresPanel(panelEl, listEl, searchEl, genresSet, onChange) {
  const groups = groupSubGenres(allChannels);
  listEl.innerHTML = groups.map((g) => `
    <div class="panel-group">
      <label class="panel-group-head"><input type="checkbox" data-group="${escapeHtml(g.broad)}"> <span>${escapeHtml(g.broad)}</span> <span class="meta">(${g.subs.reduce((n, s) => n + s.count, 0)})</span></label>
      <div class="panel-rows">${g.subs.map((s) => `
        <label class="panel-row" data-search="${escapeHtml(s.label + ' ' + s.value)}"><input type="checkbox" data-sub="${escapeHtml(s.value)}" ${genresSet.has(s.value) ? 'checked' : ''}> <span>${escapeHtml(s.label)}</span> <span class="meta">${s.count}</span></label>`).join('')}
      </div>
    </div>`).join('');
  syncGroupStates(panelEl);
  listEl.querySelectorAll('.panel-row input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => {
    if (cb.checked) genresSet.add(cb.dataset.sub); else genresSet.delete(cb.dataset.sub);
    syncGroupStates(panelEl);
    onChange();
  }));
  // Group checkbox toggles the whole broad genre at once.
  listEl.querySelectorAll('.panel-group-head input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => {
    cb.closest('.panel-group').querySelectorAll('.panel-row input[type=checkbox]').forEach((r) => {
      r.checked = cb.checked;
      if (cb.checked) genresSet.add(r.dataset.sub); else genresSet.delete(r.dataset.sub);
    });
    syncGroupStates(panelEl);
    onChange();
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
  buildGenresPanel($('genresPanel'), $('genresList'), $('genreSearch'), feedGenres, () => { syncToolbarLabels(); resetFeed(); });
  buildGenresPanel($('shortsGenresPanel'), $('shortsGenresList'), $('shortsGenreSearch'), shortsGenres, () => { syncToolbarLabels(); shortsFiltersChanged(); });
  buildSubsPanel($('subsList'), feedSubs, () => { syncToolbarLabels(); resetFeed(); });
  // Graduated filter (Update 63): a checkbox in the Filters panel —
  // "Graduated channels only". Counts toward the Filters button total.
  const grad = $('graduatedOnly');
  if (grad) {
    grad.checked = feedGraduatedOnly;
    grad.onchange = () => { feedGraduatedOnly = grad.checked; syncToolbarLabels(); resetFeed(); };
  }
  buildSubsPanel($('shortsSubsList'), shortsSubs, () => { syncToolbarLabels(); shortsFiltersChanged(); });
}
function syncPanelChecks() {
  // Re-check panel checkboxes from the state sets (used after a
  // Clear-all, or when /shorts syncs its sets from the URL).
  document.querySelectorAll('#genresList .panel-row input[type=checkbox]').forEach((cb) => { cb.checked = feedGenres.has(cb.dataset.sub); });
  document.querySelectorAll('#shortsGenresList .panel-row input[type=checkbox]').forEach((cb) => { cb.checked = shortsGenres.has(cb.dataset.sub); });
  document.querySelectorAll('#subsList input[type=checkbox]').forEach((cb) => { cb.checked = feedSubs.has(Number(cb.dataset.subs)); });
  const grad = $('graduatedOnly'); if (grad) grad.checked = feedGraduatedOnly;
  document.querySelectorAll('#shortsSubsList input[type=checkbox]').forEach((cb) => { cb.checked = shortsSubs.has(Number(cb.dataset.subs)); });
  document.querySelectorAll('.filter-panel').forEach((p) => syncGroupStates(p));
}
function syncToolbarLabels() {
  // Active selections are summarised ONLY on the two buttons (Update 53),
  // not as a long row of chips across the page.
  $('genresBtn').textContent = feedGenres.size ? `Genres (${feedGenres.size})` : 'Genres';
  const fCount = feedSubs.size + selectedLengths.length + (feedGraduatedOnly ? 1 : 0);
  $('filtersBtn').textContent = fCount ? `Filters (${fCount})` : 'Filters';
  $('shortsGenresBtn').textContent = shortsGenres.size ? `Genres (${shortsGenres.size})` : 'Genres';
  $('shortsFiltersBtn').textContent = shortsSubs.size ? `Filters (${shortsSubs.size})` : 'Filters';
  const anyFeed = feedGenres.size || feedSubs.size || selectedLengths.length || feedGraduatedOnly || ($('searchInput') && $('searchInput').value.trim());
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
function buildFeatured() {
  // Featured pick: the smallest channel with a video in the feed, rotated by day.
  const withVideo = allChannels.filter((c) => allVideos.some((v) => v.channelId === c.channel_id));
  if (!withVideo.length) return;
  const sorted = [...withVideo].sort((a, b) => a.subscribers - b.subscribers);
  const pick = sorted[new Date().getDate() % sorted.length];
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
//    card, clearly labelled "Ad". One after every 10 videos (after video
//    10, 20, 30, …), on the homepage feed AND on channel feeds. Ad cards
//    never count toward the 10, and none appears before the first 10.
//  * "~2 slots per page" means at most two ad placements in the page
//    design: one quiet top/sidebar slot + the repeating in-feed card.
//    Placeholders only in v1 — no live AdSense code.
const INFEED_AD_EVERY = 10;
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
// One mixed feed: Shorts + long-form together, newest first, graduated
// videos at the very end (server orders them that way — Update 63).
// The server filters + sorts + pages; the client only accumulates the
// chunks and renders them. Filters / sort / search reset to page 1.
function feedQueryParams() {
  const q = new URLSearchParams();
  q.set('limit', String(FEED_PAGE_SIZE));
  if (feedGenres.size) q.set('genres', [...feedGenres].join(','));
  if (feedSubs.size) q.set('subs', [...feedSubs].sort((a, b) => a - b).join(','));
  if (selectedLengths.length) q.set('length', selectedLengths.join(','));
  if (feedGraduatedOnly) q.set('graduated', '1');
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
    $('statusLine').textContent = `${feedTotal} videos · ${allChannels.length} channels · updated ${d.lastPollAt ? timeAgo(d.lastPollAt) : 'just now'}`;
    if (reset) buildFeatured(); // featured pick comes from the loaded videos
  } catch (e) { /* feed keeps what it has; the sentinel retries on scroll */ }
  feedLoading = false;
  renderFeed();
}
function resetFeed() {
  // Any filter/sort change resets pagination to page 1 — for the video
  // feed AND the channels tab (Update 64).
  channelsShown = 0;
  if (activeTab === 'channels') { renderChannels(); return; }
  fetchFeedPage({ reset: true });
}
function renderFeedState() {
  const spin = $('feedLoading'), end = $('feedEnd');
  if (spin) spin.classList.toggle('hidden', !feedLoading);
  if (end) end.classList.toggle('hidden', feedLoading || feedHasMore || !feedVideos.length);
}
function renderFeed() {
  const list = feedVideos;
  $('emptyMsg').classList.toggle('hidden', list.length > 0 || feedLoading);
  $('emptyMsg').textContent = sortMode === 'top' && list.length === 0
    ? 'No videos have 10+ votes yet — be the first to rate one on its watch page.'
    : 'No videos match those filters yet — try widening the subscriber filter or a different genre.';
  $('videoGrid').innerHTML = insertInFeedAds(list.map(videoCard)).join('');
  document.querySelectorAll('#videoGrid .card').forEach((el) => { if (!el.dataset.id) return; el.onclick = (e) => { if (e.target.closest('.desc-toggle')) return; const cl = e.target.closest('.channel-link'); if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; } navigate('/watch/' + el.dataset.id); }; });
  attachCardRatings();
  renderFeedState();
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

function videoCard(v) {
  return `<article class="card" data-id="${v.videoId}">
    <div class="thumb-wrap"><img class="thumb" loading="lazy" src="${v.thumbnail}" alt="">${looksLikeShort(v) ? `<span class="short-badge">⚡ Short</span>` : ''}${v.durationSeconds ? `<span class="duration-badge">${fmtDuration(v.durationSeconds)}</span>` : ''}</div>
    <div class="card-body"><h3>${escapeHtml(v.title)}</h3>
    <p class="meta"><a href="/channel/${v.channelId}" class="channel-link" data-channel="${v.channelId}">${escapeHtml(v.channelName)}</a> · ${fmtSubs(v.subscribers)} subs ${graduatedBadgeHtml(channelById(v.channelId))}</p>
    <p class="meta">${dateLine(v.publishedAt)}</p>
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
    <p class="meta">${escapeHtml(c.handle || '')} · ${fmtSubs(c.subscribers)} subscribers ${graduatedBadgeHtml(c)} · ${escapeHtml(subLabel(c.sub_genre || ''))}${c.secondary_sub_genre ? ' · also: ' + escapeHtml(subLabel(c.secondary_sub_genre)) : ''}</p>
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
  $('watchDate').textContent = dateLine(v.publishedAt) + (v.durationSeconds ? ' · ' + fmtDuration(v.durationSeconds) : '');
  $('watchLink').href = v.link;
  // Prominent "Similar to" box under the player — a core feature, not a tooltip.
  // Manual curation from channels.json (sub_genre + similar_to + why_similar);
  // RSS does not provide genre or similar-to.
  $('watchAbout').innerHTML = ch ? `
    <h2>Similar to ${(ch.similar_to || []).map(escapeHtml).join(', ')}</h2>
    <p><strong>Sub-genre:</strong> ${escapeHtml(subLabel(ch.sub_genre || ''))}</p>
    <p>${escapeHtml(ch.why_similar || '')}</p>
    <p><strong>About ${escapeHtml(ch.name)}:</strong> ${escapeHtml(ch.blurb || ch.description || '')}</p>
    <p><em>Watch first:</em> ${escapeHtml(ch.watch_first || '')}</p>
    <p class="meta">${escapeHtml(ch.name)} · ${escapeHtml(ch.handle || '')} · ${fmtSubs(ch.subscribers)} subscribers ${graduatedBadgeHtml(ch)} (checked ${escapeHtml(ch.subscribers_checked || '2026-12-03')}) · ${(ch.genres || []).map(escapeHtml).join(', ')}</p>` : '';
  // Related videos: same channel first, then other channels in the same
  // specific sub-genre. Clicking one navigates to its own watch page.
  const sameChannel = allVideos.filter((x) => x.channelId === v.channelId && x.videoId !== videoId).slice(0, 6);
  const sameGenre = ch ? allVideos.filter((x) => x.channelId !== v.channelId && (allChannels.find((c) => c.channel_id === x.channelId) || {}).sub_genre === ch.sub_genre).slice(0, 6) : [];
  $('relatedSameChannel').innerHTML = sameChannel.length ? sameChannel.map(videoCard).join('') : '<p class="empty">No other videos from this channel cached yet.</p>';
  $('relatedSameGenre').innerHTML = sameGenre.length ? sameGenre.map(videoCard).join('') : '<p class="empty">No other videos in this sub-genre cached yet.</p>';
  document.querySelectorAll('#related .card').forEach((el) => el.onclick = (e) => { if (e.target.closest('.desc-toggle')) return; const cl = e.target.closest('.channel-link'); if (cl) { e.preventDefault(); navigate('/channel/' + cl.dataset.channel); return; } navigate('/watch/' + el.dataset.id); });
  attachCardRatings();
  $('watchDesc').innerHTML = expandableDescHtml(v) ? `<h2>About this video</h2>` + expandableDescHtml(v) : '';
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
    const r = await fetch(`/api/videos?channel=${encodeURIComponent(currentChannelId)}&limit=${FEED_PAGE_SIZE}&offset=${channelOffset}`);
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
    <p class="meta">${escapeHtml(ch.handle || '')} · ${fmtSubs(ch.subscribers)} subscribers ${graduatedBadgeHtml(ch)} (checked ${escapeHtml(ch.subscribers_checked || '2026-12-03')}) · ${escapeHtml(subLabel(ch.sub_genre || ''))}${ch.secondary_sub_genre ? ' · also: ' + escapeHtml(subLabel(ch.secondary_sub_genre)) : ''}</p>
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
  showShorts();
}
function shortItemHtml(v) {
  const ch = channelById(v.channelId) || {};
  return `<article class="short-item" data-id="${v.videoId}">
    <div class="short-player"><iframe data-src="https://www.youtube.com/embed/${v.videoId}?autoplay=1&amp;mute=1&amp;playsinline=1" src="" title="${escapeHtml(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>
    <div class="short-info">
      <h3>${escapeHtml(v.title)}</h3>
      <p class="meta"><a href="/channel/${v.channelId}" class="channel-link" data-channel="${v.channelId}">${escapeHtml(v.channelName)}</a> · ${fmtSubs(v.subscribers)} subs</p>
      <p class="meta">${dateLine(v.publishedAt)}${v.durationSeconds ? ' · ' + fmtDuration(v.durationSeconds) : ''}</p>
      <p class="meta">${escapeHtml(subLabel(ch.sub_genre || ''))}</p>
      <div id="short-rate-${v.videoId}" class="rating short-rating"></div>
      <p><a href="/watch/${v.videoId}" class="short-watch-link" data-id="${v.videoId}">Open watch page →</a></p>
    </div>
  </article>`;
}
async function showShorts() {
  showSection('shortsView');
  // Genre + subs filter state lives in the URL (Update 40) so a filtered
  // /shorts view can be shared/linked: /shorts?genre=a,b&subs=10000,50000.
  // Legacy ?maxSubs= (single cap) is still parsed.
  const params = new URLSearchParams(location.search);
  shortsGenres.clear();
  (params.get('genre') || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((g) => shortsGenres.add(g));
  shortsSubs.clear();
  (params.get('subs') || '').split(',').map((s) => Number(s)).filter((n) => SUBS_OPTIONS.includes(n)).forEach((n) => shortsSubs.add(n));
  const legacyMax = Number(params.get('maxSubs') || '');
  if (SUBS_OPTIONS.includes(legacyMax)) shortsSubs.add(legacyMax);
  syncPanelChecks(); syncToolbarLabels();
  await syncSeenFromServer();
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
  updateShortsEndState();
  setActiveShort(0, { scroll: false });
}
async function fetchShortsPage() {
  // Chunked loading (Update 64): 50 Shorts at a time, appended as the
  // viewer swipes near the end — the whole unseen-Shorts list is never
  // fetched or rendered at once. Appends DOM nodes (no innerHTML
  // rebuild) so scroll position is never lost.
  if (shortsLoading || !shortsHasMore) return;
  shortsLoading = true;
  const q = new URLSearchParams();
  if (shortsGenres.size === 1) q.set('genre', [...shortsGenres][0]);
  if (shortsGenres.size > 1) q.set('genres', [...shortsGenres].join(','));
  if (shortsSubs.size) q.set('maxSubs', String(Math.max(...shortsSubs)));
  if (shortsReplay) q.set('includeSeen', '1');
  q.set('limit', '50');
  q.set('offset', String(shortsOffset));
  try {
    const r = await fetch('/api/shorts?' + q.toString());
    const d = await r.json();
    let videos = d.videos || [];
    if (shortsGenres.size > 1) videos = videos.filter((v) => channelMatchesGenres(channelById(v.channelId) || {}, shortsGenres));
    const known = new Set(shortsList.map((v) => v.videoId));
    const fresh = videos.filter((v) => !known.has(v.videoId));
    shortsList.push(...fresh);
    shortsOffset += videos.length;
    shortsHasMore = !!d.hasMore;
    shortsTotalAll = d.totalAll || 0;
    shortsTotalUnseen = d.total || 0;
    shortsSeenCount = d.seenCount || 0;
    appendShortItems(fresh);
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
  const genreLabel = shortsGenres.size === 1 ? subLabel([...shortsGenres][0]) : '';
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
    : 'No unseen Shorts match those filters — try a different sub-genre.';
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
  document.querySelectorAll('#shortsFeed iframe').forEach((fr) => fr.removeAttribute('src'));
}
// Live duration updates (Update 21): every 60s, ask the server for the
// durations of the videos currently on screen and patch the badges in
// place — no page reload, no manual refresh. New videos appear with no
// badge; the badge appears once the background fetch knows the length.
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
    if (currentWatch && currentWatch.durationSeconds && location.pathname.startsWith('/watch/')) {
      $('watchDate').textContent = dateLine(currentWatch.publishedAt) + ' · ' + fmtDuration(currentWatch.durationSeconds);
    }
    // A length range may newly match now that durations are known.
    if (changed && selectedLengths.length) resetFeed();
  } catch (e) { /* durations are optional — feed still works without them */ }
}
setInterval(refreshDurations, 60000);
function showSection(id) {
  ['watchView', 'channelView', 'aboutView', 'feedView', 'searchView', 'shortsView'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
  hideSuggestions();
  // Top banner: hidden on the homepage feed view so no ad ever sits above
  // the first videos; shown on watch / channel / search / about / shorts.
  const topAd = $('topAdBanner'); if (topAd) topAd.classList.toggle('hidden', id === 'feedView');
  if (id !== 'watchView') { $('player').src = ''; currentWatch = null; }
  if (id !== 'shortsView') stopShorts();
  window.scrollTo(0, 0);
}
function route() {
  // Real separate pages: /watch/VIDEO_ID, /channel/CHANNEL_ID, /shorts,
  // /about. The server serves index.html for each of these paths, and this
  // function renders the matching view. The homepage is only a grid of
  // thumbnails linking to /watch/ pages — videos never play inline there.
  const p = location.pathname || '/';
  if (p.startsWith('/watch/')) return showWatch(decodeURIComponent(p.slice(7).split('/')[0]));
  if (p.startsWith('/channel/')) return showChannel(decodeURIComponent(p.slice(9).split('/')[0]));
  if (p === '/shorts') return showShorts();
  if (p === '/about') return showSection('aboutView');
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
  t.textContent = expanding ? '▾' : '▸';
  t.setAttribute('aria-expanded', String(expanding));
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
$('genresClearBtn').onclick = () => { feedGenres.clear(); syncPanelChecks(); syncGroupStates($('genresPanel')); syncToolbarLabels(); resetFeed(); };
$('shortsGenresClearBtn').onclick = () => { shortsGenres.clear(); syncPanelChecks(); syncGroupStates($('shortsGenresPanel')); shortsFiltersChanged(); };
$('filtersClearBtn').onclick = () => { feedSubs.clear(); feedGraduatedOnly = false; syncPanelChecks(); setLengths([], { renderNow: false }); syncToolbarLabels(); resetFeed(); };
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
$('sortSelect').addEventListener('change', async (e) => { sortMode = e.target.value; await applyTopSort(); resetFeed(); });
$('clearFiltersBtn').onclick = () => {
  $('searchInput').value = '';
  feedGenres.clear(); feedSubs.clear(); feedGraduatedOnly = false;
  syncPanelChecks();
  document.querySelectorAll('.filter-panel').forEach((p) => syncGroupStates(p));
  setLengths([], { renderNow: false });
  $('sortSelect').value = 'newest'; sortMode = 'newest'; topVideoOrder = []; topChannelOrder = [];
  syncToolbarLabels();
  resetFeed();
};
document.querySelectorAll('input[name="tab"]').forEach((r) => r.addEventListener('change', (e) => { activeTab = e.target.value; render(); }));
$('refreshBtn').onclick = async () => { $('statusLine').textContent = 'Refreshing…'; await fetch('/api/refresh', { method: 'POST' }); setTimeout(load, 5000); };
$('backBtn').onclick = () => { navigate('/'); };
$('channelBackBtn').onclick = () => { navigate('/'); };
$('aboutBackBtn').onclick = () => { navigate('/'); };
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
  if (e.key === 'ArrowDown') { e.preventDefault(); shortStep(1); }
  if (e.key === 'ArrowUp') { e.preventDefault(); shortStep(-1); }
});
$('shortsPrev').onclick = () => shortStep(-1);
$('shortsNext').onclick = () => shortStep(1);
$('shortsReplayBtn').onclick = () => { shortsReplay = true; showShorts(); };
$('shortsResetBtn').onclick = () => resetSeenList();
$('shortsResetSeenBtn').onclick = () => resetSeenList();
$('shortsEndAllBtn').onclick = () => { shortsReplay = false; shortsGenres.clear(); shortsSubs.clear(); syncPanelChecks(); navigate('/shorts'); };
$('shortsBackBtn').onclick = () => { shortsReplay = false; showShorts(); };
$('aboutBtn2').onclick = () => { navigate('/about'); };
// Suggest modal (Update 47) — header button, modal preferred over a
// separate page so the visitor stays where they were.
$('suggestBtn').onclick = openSuggestModal;
$('suggestClose').onclick = closeSuggestModal;
$('suggestBackdrop').onclick = closeSuggestModal;
$('suggestDone').onclick = closeSuggestModal;
$('suggestForm').addEventListener('submit', submitSuggestForm);
document.querySelectorAll('input[name="suggestType"]').forEach((r) => r.addEventListener('change', () => {
  const t = suggestType();
  $('suggestChannelFields').classList.toggle('hidden', t !== 'channel');
  $('suggestCommentFields').classList.toggle('hidden', t !== 'comment');
}));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('suggestModal').classList.contains('hidden')) closeSuggestModal();
});
$('themeBtn').onclick = () => { const h = document.documentElement; const next = h.dataset.theme === 'dark' ? 'light' : 'dark'; h.dataset.theme = next; localStorage.setItem('smalltube-theme', next); $('themeBtn').textContent = next === 'dark' ? '☀️' : '🌙'; };
const savedTheme = localStorage.getItem('smalltube-theme'); if (savedTheme) { document.documentElement.dataset.theme = savedTheme; $('themeBtn').textContent = savedTheme === 'dark' ? '☀️' : '🌙'; }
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
