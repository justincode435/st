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
//  9. KIDS GATE (Update 108, 2026-12-07, live bug; signal list revised
//     after the first live test run the same day): a video lands in a
//     kids lane ONLY if its channel is a kids channel OR its title /
//     first-500-chars description carries an explicit kids signal —
//     bare words (kids, toddler(s), infant(s), nursery, preschool,
//     kindergarten, lullaby/lullabies, phonics, alphabet, childcare,
//     daycare, playschool, montessori) or audience phrases ("for
//     kids/children/toddlers/babies/infants/preschoolers/
//     kindergarteners", "kids'/children's/toddlers'/babies'/infants'",
//     "kid-friendly"). 'child', 'children', 'baby', 'babies' and
//     'kid' (singular) are NOT bare signal words — they admit videos
//     ABOUT children, videos FOR PARENTS, and "as a kid" nostalgia.
//     Otherwise kids lanes are skipped outright and the video falls
//     through to its best non-kids lane or to Other. See the Rule 9
//     note above classifyVideo for the full reasoning.
//  6. Exactly one lane per video (the best-scoring one). A video shows
//     under its classified lane and under that lane's parent(s); it does
//     NOT show under its channel's lane unless that is also the
//     classified lane. The unfiltered "All" feed is unaffected —
//     classification only applies when a category filter is selected.
//  7. No YouTube API quota: classification runs on RSS title +
//     description only, at ingest (fetchChannel) and at Postgres restore
//     (loadVideos). It is recomputed, never stored in the database, so
//     no migration is needed on Render/Neon.
//  10. ADULT PRECISION BAR (Update 108, item 11): an adult lane only
//     wins on solid evidence — a phrase hit ("smoking weed", "magic
//     mushrooms", "getting high", "smoking meth"), a strong-word hit
//     (ADULT_STRONG: cannabis, marijuana, thc, vaping/vape, cigarette,
//     tobacco, nicotine, cigar, hookah, blackjack, roulette, baccarat,
//     poker, psilocybin, mdma, shrooms, microdosing), or score
//     >= 5 (five points of weak evidence — four is what a film title
//     plus one idiom earns). A lone ambiguous word scores 2
//     at most and fails the bar: "Casino" the film, "smoking" a
//     brisket, "drugs" in a diabetes story, "weed" in a garden,
//     "high" for altitude, "pot" as cookware. Phrase-only words
//     (mushroom, high, magic, getting) never count standalone for
//     adult lanes. Precision beats recall
//     here — a false adult hides an innocent video from nearly the
//     whole site. The bar applies to the LANE assignment only;
//     adult-flagged CHANNELS are still adult regardless of the lane
//     (see isAdultVideo in server.js).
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
// Rule 10 — ADULT PRECISION BAR (Update 108, item 11, Justin).
// Precision matters more than recall for adult lanes: a false adult
// classification hides an innocent video from nearly the whole site
// (main feed, Kids, search, Shorts, its own channel page). So an
// adult lane only wins when the evidence is solid — one of:
//   (a) a PHRASE hit (e.g. "smoking weed", "magic mushrooms",
//       "getting high", "smoking meth", "sports betting") — phrases
//       weigh 3;
//   (b) a STRONG-word hit — a word that is unambiguous on its own
//       (cannabis, marijuana, thc, vaping, cigarette, tobacco,
//       nicotine, cigar, hookah, blackjack, roulette, baccarat,
//       poker, psilocybin, mdma, shrooms, microdosing) — 'lsd' is
//       deliberately NOT strong: the band LSD would false-positive —
//       and 'betting' is deliberately NOT strong either: "betting
//       big on this being a great episode" is an idiom, not gambling,
//       and it is what let a film podcast about the movie Casino
//       pass the bar on the live test feed;
//   (c) score >= 5 — five points of weak evidence, not four: four
//       is what a film title plus one idiom earns ("Casino" in the
//       title and description + "betting" in the description), and
//       four is what a mushroom-soup recipe earns ("mushroom" +
//       "high" in the mountains — see ADULT_PHRASE_ONLY below).
// A single ambiguous bare word ("casino" in a film podcast title,
// "smoking" in a BBQ video, "drugs" in a diabetes-drug story,
// "weed" in a gardening video, "high" for altitude, "pot" for
// cookware) scores 2 at most and does NOT classify as adult — the
// video falls through to its best non-adult lane or to Other.
// Strong words are stemmed at load with the same stemmer, so
// 'vaping'/'vape' share the 'vap' stem and 'cigarette' matches
// 'cigarettes'.
// Tightened 2026-12-07 after the live test feed surfaced two false
// positives the synthetic battery had missed (its short descriptions
// did not carry the real RSS text): a mushroom-soup recipe from a
// cooking channel (psychoactive-drugs:4) and the Blank Check film
// podcast about Scorsese's Casino (gambling-casino:4S). Both now
// classify Other, and both real descriptions are near-miss cases in
// the battery (update108-adult-accuracy.js) so the gate covers them.
const ADULT_STRONG = new Set([
  'cannabis', 'marijuana', 'thc', 'vaping', 'vape',
  'psilocybin', 'mdma', 'shrooms', 'microdosing',
  'cigarette', 'tobacco', 'nicotine', 'cigar', 'hookah',
  'blackjack', 'roulette', 'baccarat', 'poker',
].map(stem));
// Words that only carry adult meaning INSIDE their phrase, so they
// never count as standalone evidence for an adult lane (Rule 10b):
// 'mushroom' only means the drug in "magic mushrooms" — on its own
// it is food ("mushroom soup"); 'high' only in "getting high" — on
// its own it is altitude ("high in the mountains"); 'magic' only in
// "magic mushrooms"; 'getting' only in "getting high". Stemmed forms:
// 'getting' stems to 'gett'. The phrase itself still counts when it
// hits. Non-adult lanes are unaffected — foraging still scores
// 'mushroom', magic-card-tricks still scores 'magic'.
const ADULT_PHRASE_ONLY = new Set(['mushroom', 'high', 'magic', 'gett']);
// Rule 9 — explicit kids-signal words (Update 108, revised after the
// first live test run on 2026-12-07). 'child', 'children', 'baby' and
// 'babies' are NOT bare signal words: the first run showed they admit
// videos ABOUT children and videos FOR PARENTS — true crime about
// missing children, news about Ukrainian children, parenting advice
// for "your child", a budget video with "a baby on the way". Those
// words only count inside an audience construction ("for children",
// "children's stories"). 'kid' (singular) is not a bare signal
// either: "as a kid" / "when I was a kid" is an adult reminiscing, and
// it leaked a true-crime Christmas video into kids-seasonal on the
// second run. "Kid-friendly" covers the genuine singular use and lives
// in the phrases below. Bare words are the ones that only ever mean
// the kid audience or kid settings: kids, toddler(s), infant(s),
// nursery, preschool, kindergarten, lullaby/lullabies, phonics,
// alphabet, childcare, daycare, playschool, montessori.
const KIDS_SIGNAL = new Set([
  'kids', 'toddler', 'toddlers', 'infant', 'infants',
  'nursery', 'preschool', 'kindergarten', 'kindergartner', 'kindergartners',
  'lullaby', 'lullabies', 'phonics', 'alphabet',
  'childcare', 'daycare', 'playschool', 'montessori',
].map(stem));
// Phrases that signal the video is MADE FOR kids (Update 108,
// revised): the audience construction "for X" and the plural
// possessive "X's" — "stories for children", "children's songs",
// "songs for toddlers" — plus "kid-friendly", the genuine singular
// use of "kid". Checked on the raw lowercased text (not stemmed):
// the trailing boundary is dropped after an apostrophe, because "'"
// is a non-word character and \b would never match there.
const KIDS_SIGNAL_PHRASES = [
  'for kids', 'for children', 'for toddlers', 'for babies', 'for infants',
  'for preschoolers', 'for kindergarteners',
  "kids'", "children's", "toddlers'", "babies'", "infants'",
  'kid-friendly', 'kid friendly',
];
const KIDS_SIGNAL_PHRASE_RES = KIDS_SIGNAL_PHRASES.map((p) => new RegExp('\\b' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (p.endsWith("'") ? '' : '\\b')));
function hasKidsSignal(title, description) {
  const toks = tokenize(title).concat(tokenize(String(description || '').slice(0, 500)));
  if (toks.some((t) => KIDS_SIGNAL.has(t))) return true;
  const text = (String(title || '') + ' ' + String(description || '').slice(0, 500)).toLowerCase();
  return KIDS_SIGNAL_PHRASE_RES.some((re) => re.test(text));
}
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
  // Returns { score, phraseHit, strongHit } — Rule 10 needs to know
  // HOW the score was earned, not just how big it is: a phrase hit
  // or a strong-word hit is solid adult evidence, a lone ambiguous
  // word is not. strongHit only matters for adult lanes, but it is
  // computed for every lane (one Set lookup per matched word).
  let score = 0, phraseHit = false, strongHit = false;
  for (const [w, weight] of laneKw.words) {
    // Rule 10b: phrase-only words never count standalone for adult lanes.
    if (ADULT.has(laneKw.lane) && ADULT_PHRASE_ONLY.has(w)) continue;
    if (field.words.has(w)) { score += weight; if (ADULT_STRONG.has(w)) strongHit = true; }
  }
  for (const [p, weight] of laneKw.phrases) {
    if (p.split(' ').length === 2 ? field.pairs.has(p) : field.flat.includes(' ' + p + ' ')) { score += weight; phraseHit = true; }
  }
  return { score, phraseHit, strongHit };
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
  // Rule 9 (Update 108): the kids gate. A video may take a kids lane
  // only if its channel is a kids channel or its title/description
  // carries an explicit kids signal. Otherwise kids lanes are skipped
  // outright — the video falls through to its best non-kids lane or
  // to Other. (The family tie-break in rule 4a stays, but it only
  // breaks ties among lanes that passed the gate.)
  const kidsAllowed = fam === 'kids' || hasKidsSignal(title, description);
  // Rule 10 (Update 108, item 11): an adult lane only competes when
  // it passes the precision bar — a phrase hit, a strong-word hit, or
  // score >= 5. A failing adult candidate is dropped outright (never
  // wins on a tie-break), so a lone "casino" / "smoking" / "drugs"
  // word can never take an adult lane. Among the survivors, a passing
  // adult lane beats a non-adult lane on a score tie — solid adult
  // evidence outranks the channel-family prior (rule 4a), which is
  // what keeps a kids channel's cannabis video out of the kids lanes
  // instead of tying into kids-cooking. Selection key, in order:
  // score, adult-pass, family match, own lane, tree order.
  const adultPass = (cand) => ADULT.has(cand.lane) && (cand.phraseHit || cand.strongHit || cand.score >= 5);
  const key = (c) => [c.score, adultPass(c) ? 1 : 0, c.familyMatch, c.ownLane, -c.order];
  const betterThan = (cand, cur) => {
    if (!cur) return true;
    const a = key(cand), b = key(cur);
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
    return false;
  };
  let best = null; // { lane, score, phraseHit, strongHit, familyMatch, ownLane, order }
  for (const laneKw of LANE_KEYWORDS) {
    if (!kidsAllowed && KIDS.has(laneKw.lane)) continue;
    const t = fieldScore(laneKw, titleField);
    const d = fieldScore(laneKw, descField);
    const score = t.score * 2 + d.score;
    if (score <= 0) continue;
    const cand = {
      lane: laneKw.lane,
      score,
      phraseHit: t.phraseHit || d.phraseHit,
      strongHit: t.strongHit || d.strongHit,
      familyMatch: laneFamily(laneKw.lane) === fam ? 1 : 0,
      ownLane: own.has(laneKw.lane) ? 1 : 0,
      order: TREE_INDEX.has(laneKw.lane) ? TREE_INDEX.get(laneKw.lane) : 9999,
    };
    if (ADULT.has(laneKw.lane) && !adultPass(cand)) continue; // Rule 10: fails the bar, never wins
    if (betterThan(cand, best)) best = cand;
  }
  // Rule 8: a best score under 2 is a lone description word — not
  // enough signal to classify. -> Other.
  return best && best.score >= 2 ? [best.lane] : [VIDEO_OTHER];
}
// Rule 9 — KIDS GATE (Update 108, 2026-12-07, live bug): a video lands
// in a kids lane ONLY when the gate passes — its channel is a kids
// channel (channelFamily 'kids'), OR its title/description carries an
// explicit kids signal (KIDS_SIGNAL below). Before this, a general
// video matching ONLY a kids lane got that lane outright: generic
// words that exist only in kids vocab ('christmas' in kids-seasonal,
// 'calm' in kids-bedtime, 'habits' in kids-health, 'draws' in
// kids-crafts) leaked true crime, news, finance, fitness, sports and
// cooking videos into the Kids tab at full-feed scale, because the
// family tie-break (rule 4a) only helps on ties. With the gate, a
// non-kids video that would have taken a kids lane falls through to
// its best NON-kids lane (score >= 2) or to Other — e.g. a general
// Christmas cooking video goes to cooking-home-recipes or Other,
// never kids-seasonal. The gate runs on the same text as the
// classifier (title + first 500 chars of description) and on the
// stemmed tokens, so 'toddlers' matches 'toddler' and 'lullabies'
// matches 'lullaby'. The audience phrases are checked on the raw
// lowercased text instead, so "for children" and "children's stories"
// count but "children went missing" does not. Signal words are
// deliberately narrow — words parents use ABOUT kids ('family',
// 'school', 'daughter', 'toys') are NOT signal, because the kids rule
// is videos DESIGNED FOR kids, not videos about kids. A kids channel's
// own video needs no signal words: the channel family passes the gate
// on its own.

// Debug helper for tests: top N lanes with scores for a video.
function classifyDebug({ title, description, channel }, topN = 5) {
  const titleField = indexField(title);
  const descField = indexField(String(description || '').slice(0, 500));
  const fam = channelFamily(channel);
  const own = new Set(channelLanes(channel));
  // Rule 9 (Update 108): same kids gate as classifyVideo, so the
  // debug top-N list never shows a kids lane the real classifier
  // would have refused.
  const kidsAllowed = fam === 'kids' || hasKidsSignal(title, description);
  const scored = [];
  for (const laneKw of LANE_KEYWORDS) {
    if (!kidsAllowed && KIDS.has(laneKw.lane)) continue;
    const t = fieldScore(laneKw, titleField);
    const d = fieldScore(laneKw, descField);
    const score = t.score * 2 + d.score;
    if (score > 0) {
      scored.push({
        lane: laneKw.lane, score,
        phraseHit: t.phraseHit || d.phraseHit,
        strongHit: t.strongHit || d.strongHit,
        familyMatch: laneFamily(laneKw.lane) === fam ? 1 : 0,
        ownLane: own.has(laneKw.lane) ? 1 : 0,
        order: TREE_INDEX.has(laneKw.lane) ? TREE_INDEX.get(laneKw.lane) : 9999,
      });
    }
  }
  scored.sort((a, b) => {
    // Same selection order as classifyVideo (rule 4 + Rule 10): score,
    // adult-pass, family match, own lane, tree order.
    const ap = (c) => (ADULT.has(c.lane) && (c.phraseHit || c.strongHit || c.score >= 5)) ? 1 : 0;
    return b.score - a.score || ap(b) - ap(a) || b.familyMatch - a.familyMatch || b.ownLane - a.ownLane || a.order - b.order;
  });
  return { result: classifyVideo({ title, description, channel }), top: scored.slice(0, topN) };
}

module.exports = { classifyVideo, classifyDebug, hasKidsSignal, VIDEO_OTHER, laneCount: LANE_KEYWORDS.length };
