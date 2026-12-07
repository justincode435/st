// video-classify.js — Update 107 (2026-12-07, Justin, voice).
//
// Video-level categories: a video is classified by ITS OWN title +
// description, not by its channel's lane. The feed, video search and
// Shorts filter on the classified lane; channel search still filters on
// the channel's lanes (unchanged).
//
// Vocabulary: src/video-vocab.json, generated from app.js
// (CATEGORIES_TREE + CATEGORY_ALIASES + KIDS_LANES) by
// generate-video-vocab.js — re-run that script after any lane/alias
// change in app.js. Each lane's keywords are its slug words plus its
// alias words; adjacent word pairs (from the slug and from the alias
// list) count as phrases.
//
// RULES (documented for the change log / VERIFICATION.md):
//  1. Text is the video title + the FIRST 500 characters of the raw RSS
//     description, lowercased, tokenised on non-alphanumerics. (At ingest
//     the raw RSS description is used, NOT the stored description — when
//     RSS is empty the stored description falls back to the channel blurb,
//     and classifying on the blurb would stamp every video of a channel
//     with the channel's own words.) The 500-char cap matters: the topical
//     summary sits up front, while footers, link dumps, sponsor blocks
//     and "for business inquiries" lines live at the end and were
//     poisoning matches (a "business inquiries" footer put a hippo
//     documentary in finance-business; an "Epic Games" footer mention
//     put a WW2 history video in fortnite).
//  2. Each keyword counts at most ONCE per field (presence, not
//     frequency) so a long description full of one word cannot swamp
//     the result. Title hits count double (weight x2), description hits
//     single (weight x1). A phrase (2+ adjacent words) weighs 3, a
//     single word weighs 1.
//  2a. Light stemming: tokens are stemmed the same way on BOTH sides
//     (strip one trailing 's' from words longer than 4 letters, except
//     -ss/-us/-is endings), so "songs" matches "song", "experiments"
//     matches "experiment" and "recipes" matches "recipe". Short words
//     (gas, jazz, news, plus) are untouched.
//  3. COMMON-WORD GUARD: these words never score, because they sit in
//     many lanes' vocabularies or in ordinary English and would tie
//     everything: 'kids' (in all 28 kids lanes), 'podcast' (in all
//     podcast lanes), 'home', 'general', 'show'/'shows', 'video'/
//     'videos', 'channel', 'official', 'new', 'best', 'top', 'live',
//     'episode', 'ep', 'part', 'watch', plus pure numbers and single
//     characters. Proven poison words from the first live test
//     (2026-12-07, 165 real videos): 'one' ("one of the..." put a
//     chicken dinner in formula-1), 'can' ("Can you name this animal?"
//     put a farm video in container-homes), 'play' ("likes to play
//     ball" put a donkey video in crypto-gaming), 'up' (a "sign up"
//     footer put a physics video in stand-up-comedy), 'off', 'wild',
//     'battle' + 'epic' (a WW2 history video went to fortnite),
//     'old', 'house' (the channel name "House of History" in a footer
//     put a convoy video in tiny-house-living), 'making', 'world',
//     'life', 'simple', 'classic', 'first', 'last', 'day', 'tour',
//     'guide', 'community' (a "Home Assistant community" mention put a
//     smart-home video in community-gardening). Round 2 (same test):
//     'sea' ("Battle of the Philippine Sea" went to container-homes),
//     'long' + 'form' ("Month Long Fight" went to a true-crime
//     long-form lane), 'road' ("Road Trip" went to rc-crawling),
//     'board' ("back to the Drawing Board" went to board-game-deep-dives),
//     'fly' ("How To Fly in a Zeppelin" went to fishing), 'tv' ("TV
//     Stand" went to film-tv-animation — a TV stand is furniture),
//     'film' ("I Filmed The Video" went to photography), 'shipping'
//     ("shipping disaster" went to container-homes), 'trailer' (a
//     video TRAILER went to rv-living), 'field' (a physics "field"
//     went to sports-track-field), 'living' ("Living in Japan" tied
//     every living lane), 'smoke' (a smoke DETECTOR physics video went
//     to smoking-vaping — 'smoke' stems to 'smok', the same as
//     'smoking', so the text-side raw-stopword check in indexField
//     matters as much as the vocab-side one), 'improve' (stems to
//     'improv' — "But Things Did Improve..." landed in improv-comedy;
//     the comedy lane keeps the exact word 'improv'). A phrase is dropped
//     only when EVERY word in it is a stopword (so "tiny home", "home
//     recipes", "stand up", "battle royale" and "formula one" still
//     count as phrases, but "kids show" does not). The one exception
//     is "sea can" (a shipping container): both words are stopwords,
//     so it is kept explicitly in PHRASE_KEEP. 'other'
//     never scores either: it is the catch-all, assigned only when
//     nothing matches (rule 5).
//  4. TIE-BREAK, in order: (a) lane family matches the channel family
//     — a kids channel's video prefers kids lanes, an adult channel's
//     prefers adult lanes, anything else prefers general lanes — so a
//     general wildlife documentary does not land in kids-animals just
//     because it says "wildlife"; (b) the channel's own lane(s); (c)
//     tree order (first in CATEGORIES_TREE wins). Deterministic: the
//     same title + description + channel always classifies the same way.
//  5. No keyword scores at all -> ['other']. The Other bucket is the
//     visible holding pen Justin reviews later to decide what new
//     categories are needed. Videos NEVER fall back to the channel's
//     lane.
//  8. MINIMUM-SCORE GUARD (round 2, first live test): a best score of 1
//     — one word, in the description only — does NOT classify a video.
//     A single description word is usually boilerplate ("for business
//     inquiries", "Early Birds" the band, a podcast cross-promo) and
//     was behind most of the remaining misses. A single TITLE word
//     scores 2 and still classifies; two description words score 2
//     and still classify. Score 0 or 1 -> ['other'].
//  6. Exactly one lane per video (the best-scoring one). A video shows
//     under its classified lane and under that lane's parent(s); it does
//     NOT show under its channel's lane unless that is also the
//     classified lane. The unfiltered "All" feed is unaffected —
//     classification only applies when a category filter is selected.
//  7. No YouTube API quota: classification runs on RSS title +
//     description only, at ingest (fetchChannel) and at Postgres restore
//     (loadVideos). It is recomputed, never stored in the database, so
//     no migration is needed on Render/Neon.
const vocab = require('./video-vocab.json');

const VIDEO_OTHER = 'other';

// Words that never score on their own (see rule 3 above).
const STOPWORDS = new Set([
  'kids', 'kid', 'video', 'videos', 'general', 'podcast', 'home',
  'show', 'shows', 'channel', 'official', 'new', 'best', 'top', 'live',
  'episode', 'ep', 'part', 'watch', 'how', 'to', 'the', 'and', 'of',
  'for', 'with', 'my', 'your', 'our', 'in', 'on', 'a', 'an', 'is', 'it',
  'this', 'that', 'from', 'by', 'at', 'as', 'be', 'are', 'was', 'were',
  'or', 'other',
  // Proven poison words — first live test, 2026-12-07 (see rule 3).
  'one', 'two', 'three', 'four', 'five', 'can', 'could', 'will', 'would',
  'play', 'up', 'off', 'wild', 'battle', 'epic', 'old', 'house', 'making',
  'world', 'life', 'simple', 'classic', 'first', 'last', 'day', 'days',
  'tour', 'guide', 'community', 'get', 'got', 'make', 'made', 'take',
  'see', 'look', 'know', 'think', 'want', 'need', 'try', 'use', 'used',
  'put', 'set', 'let', 'keep', 'come', 'came', 'go', 'going', 'went',
  'say', 'said', 'tell', 'ask', 'find', 'found', 'give', 'help', 'back',
  'today', 'now', 'here', 'there', 'what', 'when', 'where', 'why', 'who',
  'all', 'any', 'some', 'no', 'not', 'yes', 'yeah', 'ok', 'okay', 'oh',
  'wow', 'free', 'full', 'easy', 'quick', 'time', 'year', 'years',
  'thing', 'things', 'way', 'ways', 'work', 'update',
  // Round 2 poison words — first live test, 2026-12-07 (see rule 3).
  'sea', 'long', 'form', 'road', 'board', 'fly', 'tv', 'film',
  'shipping', 'trailer', 'field', 'living', 'smoke',
  // 'improve' stems to 'improv' — "But Things Did Improve..." landed
  // in improv-comedy. The comedy lane keeps the exact word 'improv'.
  'improve', 'improves', 'improved', 'improving', 'improvement',
]);

const KIDS = new Set(vocab.kidsLanes);
const ADULT = new Set(vocab.adultLanes);
// Tree order index for the final tie-break (rule 4c).
const TREE_INDEX = new Map(vocab.treeOrder.map((slug, i) => [slug, i]));

function isScorableWord(w) {
  if (!w || w.length < 2) return false;
  if (/^\d+$/.test(w)) return false; // pure numbers ("1" in formula-1)
  return !STOPWORDS.has(w);
}

// Build the per-lane keyword list once at load:
//   { lane, words: Map(word -> 1), phrases: Map(phrase -> 3) }
// Phrases are adjacent word pairs from the slug words and from the alias
// words, plus the full slug phrase (3+ words, e.g. "cooking bbq griddle").
// A phrase is kept unless every word in it is a stopword.
function buildLaneKeywords() {
  const out = [];
  for (const [lane, def] of Object.entries(vocab.lanes)) {
    if (lane === VIDEO_OTHER) continue; // rule 3: 'other' never scores
    // Stem first, then the stopword check runs on the stemmed form, so
    // "guides" is caught by the 'guide' stopword and "videos" by 'video'.
    // Stopwords are ALSO checked on the RAW word first: stemming can
    // hide one ("guide" stems to "guid", which is not in the set), so a
    // raw stopword never contributes its stemmed form either.
    const words = new Map();
    for (const w of [...(def.slugWords || []), ...(def.aliasWords || [])]) {
      if (STOPWORDS.has(w)) continue;
      const s = stem(w);
      if (isScorableWord(s)) words.set(s, 1);
    }
    const phrases = new Map();
    // Compound nouns whose words are individually generic: 'sea can'
    // is a shipping container, but 'sea' and 'can' are both stopwords,
    // so the every-stopword rule below would kill it. Keep a tiny
    // explicit list rather than weakening the rule for everything.
    const PHRASE_KEEP = new Set(['sea can']);
    const addPhrase = (ws) => {
      if (ws.length < 2) return;
      const joined = ws.join(' ');
      if (ws.every((w) => STOPWORDS.has(w)) && !PHRASE_KEEP.has(joined)) return; // raw words: rule 3
      const stemmed = ws.map(stem);
      if (stemmed.every((w) => STOPWORDS.has(w)) && !PHRASE_KEEP.has(joined)) return;
      phrases.set(stemmed.join(' '), 3);
    };
    const slugWords = def.slugWords || [];
    for (let i = 0; i + 1 < slugWords.length; i++) addPhrase(slugWords.slice(i, i + 2));
    if (slugWords.length > 2) addPhrase(slugWords);
    const aliasWords = def.aliasWords || [];
    for (let i = 0; i + 1 < aliasWords.length; i++) addPhrase(aliasWords.slice(i, i + 2));
    if (words.size || phrases.size) out.push({ lane, words, phrases });
  }
  return out;
}
const LANE_KEYWORDS = buildLaneKeywords();

// Tokenise: lowercase, non-alphanumerics become separators, then the
// light stem (rule 2a) — applied to text tokens AND to vocabulary words
// alike, so both sides always agree. Strips -ings/-ing/-ed (fishing,
// fished -> fish; buildings -> build) and a trailing -s (songs -> song)
// and a trailing -e (dance/dances/dancing -> danc, so the e-drop in
// "dancing" cannot split it from "dance"). Short words are untouched.
function stem(w) {
  if (w.length > 6 && w.endsWith('ings')) w = w.slice(0, -4);
  else if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed') && !w.endsWith('eed')) w = w.slice(0, -2);
  if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) w = w.slice(0, -1);
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}
function tokenize(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).map(stem);
}
// Field index: word set + adjacent-pair set, for O(1) keyword lookup.
// Single words: a RAW stopword never scores, even via a stem collision
// ('smoke' stems to 'smok', same as 'smoking' — without this check a
// smoke-detector physics video would land in smoking-vaping). Phrases
// still use the full stemmed stream, so "sea can" and "tiny home"
// survive as phrases.
function indexField(text) {
  const raw = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  const toks = raw.map(stem);
  const words = new Set();
  toks.forEach((t, i) => { if (!STOPWORDS.has(raw[i])) words.add(t); });
  const pairs = new Set();
  for (let i = 0; i + 1 < toks.length; i++) pairs.add(toks[i] + ' ' + toks[i + 1]);
  return { words, pairs, flat: ' ' + toks.join(' ') + ' ' };
}
function fieldScore(laneKw, field) {
  let score = 0;
  for (const [w, weight] of laneKw.words) if (field.words.has(w)) score += weight;
  for (const [p, weight] of laneKw.phrases) {
    if (p.split(' ').length === 2 ? field.pairs.has(p) : field.flat.includes(' ' + p + ' ')) score += weight;
  }
  return score;
}

function laneFamily(lane) {
  if (KIDS.has(lane)) return 'kids';
  if (ADULT.has(lane)) return 'adult';
  return 'general';
}
function channelFamily(channel) {
  if (!channel) return 'general';
  const lanes = [channel.sub_genre, channel.secondary_sub_genre, ...(channel.additional_sub_genres || [])];
  if (channel.adult === true || lanes.some((g) => ADULT.has(g))) return 'adult';
  if (lanes.some((g) => KIDS.has(g))) return 'kids';
  return 'general';
}
function channelLanes(channel) {
  if (!channel) return [];
  return [channel.sub_genre, channel.secondary_sub_genre, ...(channel.additional_sub_genres || [])].filter(Boolean);
}

// Classify one video. Returns [lane] — exactly one lane, or ['other'].
// channel is the channel record (may be null at restore time if the
// channel is unknown — family/own-lane tie-breaks then simply skip).
function classifyVideo({ title, description, channel }) {
  // Rule 1: only the first 500 characters of the description count —
  // footers and link dumps at the end must not classify the video.
  const titleField = indexField(title);
  const descField = indexField(String(description || '').slice(0, 500));
  const fam = channelFamily(channel);
  const own = new Set(channelLanes(channel));
  let best = null; // { lane, score, familyMatch, ownLane, order }
  for (const laneKw of LANE_KEYWORDS) {
    const score = fieldScore(laneKw, titleField) * 2 + fieldScore(laneKw, descField);
    if (score <= 0) continue;
    const cand = {
      lane: laneKw.lane,
      score,
      familyMatch: laneFamily(laneKw.lane) === fam ? 1 : 0,
      ownLane: own.has(laneKw.lane) ? 1 : 0,
      order: TREE_INDEX.has(laneKw.lane) ? TREE_INDEX.get(laneKw.lane) : 9999,
    };
    if (!best
      || cand.score > best.score
      || (cand.score === best.score && cand.familyMatch > best.familyMatch)
      || (cand.score === best.score && cand.familyMatch === best.familyMatch && cand.ownLane > best.ownLane)
      || (cand.score === best.score && cand.familyMatch === best.familyMatch && cand.ownLane === best.ownLane && cand.order < best.order)) {
      best = cand;
    }
  }
  // Rule 8: a best score under 2 is a lone description word — not
  // enough signal to classify. -> Other.
  return best && best.score >= 2 ? [best.lane] : [VIDEO_OTHER];
}

// Debug helper for tests: top N lanes with scores for a video.
function classifyDebug({ title, description, channel }, topN = 5) {
  const titleField = indexField(title);
  const descField = indexField(String(description || '').slice(0, 500));
  const fam = channelFamily(channel);
  const own = new Set(channelLanes(channel));
  const scored = [];
  for (const laneKw of LANE_KEYWORDS) {
    const score = fieldScore(laneKw, titleField) * 2 + fieldScore(laneKw, descField);
    if (score > 0) {
      scored.push({
        lane: laneKw.lane, score,
        familyMatch: laneFamily(laneKw.lane) === fam ? 1 : 0,
        ownLane: own.has(laneKw.lane) ? 1 : 0,
        order: TREE_INDEX.has(laneKw.lane) ? TREE_INDEX.get(laneKw.lane) : 9999,
      });
    }
  }
  scored.sort((a, b) => b.score - a.score || b.familyMatch - a.familyMatch || b.ownLane - a.ownLane || a.order - b.order);
  return { result: classifyVideo({ title, description, channel }), top: scored.slice(0, topN) };
}

module.exports = { classifyVideo, classifyDebug, VIDEO_OTHER, laneCount: LANE_KEYWORDS.length };
