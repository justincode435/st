// generate-video-vocab.js — Update 107 (2026-12-07).
//
// Regenerates src/video-vocab.json from src/public/app.js (CATEGORIES_TREE,
// CATEGORY_ALIASES, KIDS_LANES) + src/channels.json (lanes that have channels
// but no tree parent — they show under "Other categories" in the panel).
//
// The vocabulary is the classification vocabulary for video-level categories:
// each lane's keywords are its slug words + its alias words. The classifier
// (video-classify.js) applies the stopwords and the scoring rules; this file
// only mirrors what app.js says, so the two can never silently drift apart.
// Re-run after any lane/alias change in app.js:
//   node src/generate-video-vocab.js
// and commit the regenerated video-vocab.json with the app.js change.
const fs = require('fs');
const path = require('path');

const SRC = __dirname;
const appJs = fs.readFileSync(path.join(SRC, 'public', 'app.js'), 'utf8');
const channels = JSON.parse(fs.readFileSync(path.join(SRC, 'channels.json'), 'utf8')).channels;

function parseTree(src) {
  const m = src.match(/const CATEGORIES_TREE = \[([\s\S]*?)\n\];/);
  if (!m) throw new Error('CATEGORIES_TREE not found in app.js');
  const parents = {};
  const order = [];
  const re = /\{\s*id:\s*'([^']+)',\s*label:\s*'([^']+)',\s*subs:\s*\[([^\]]*)\]\s*\}/g;
  let hit;
  while ((hit = re.exec(m[1]))) {
    const subs = [...hit[3].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    parents[hit[1]] = subs;
    for (const s of subs) if (!order.includes(s)) order.push(s);
  }
  return { parents, order };
}

function parseAliases(src) {
  const m = src.match(/const CATEGORY_ALIASES = \{([\s\S]*?)\n\};/);
  if (!m) throw new Error('CATEGORY_ALIASES not found in app.js');
  const out = {};
  const re = /'([^']+)':\s*'([^']*)',?/g;
  let hit;
  while ((hit = re.exec(m[1]))) {
    if (Object.prototype.hasOwnProperty.call(out, hit[1])) {
      throw new Error(`CATEGORY_ALIASES has a DUPLICATE key '${hit[1]}' in app.js — merge the entries (a duplicate silently overwrote one: this hid the science-space-physics classifier words in Update 107 testing)`);
    }
    out[hit[1]] = hit[2].split(/\s+/).filter(Boolean);
  }
  return out;
}

function parseKids(src) {
  const m = src.match(/const KIDS_LANES = \[([^\]]*)\]/);
  if (!m) throw new Error('KIDS_LANES not found in app.js');
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

const { parents, order: treeOrder } = parseTree(appJs);
const aliases = parseAliases(appJs);
const kidsLanes = parseKids(appJs);

// Lanes channels actually use that the tree does not list (they show under
// "Other categories" in the panel). They classify like any other lane; they
// sort after the tree lanes, alphabetically, so tree order stays stable.
const usedLanes = new Set();
for (const c of channels) {
  for (const g of [c.sub_genre, c.secondary_sub_genre, ...(c.additional_sub_genres || [])]) {
    if (g) usedLanes.add(g);
  }
}
const unlisted = [...usedLanes].filter((g) => !treeOrder.includes(g)).sort();
// Update 108 (Adult cut): the four adult lanes are NOT in the tree and
// no channel uses them — but they MUST stay in the vocabulary, or the
// classifier could never assign an adult lane and the hiding mechanism
// would go blind. They are detection-only lanes: their keywords come
// from CATEGORY_ALIASES (which still carries them) exactly like any
// other lane. They never appear in the panel (no tree parent lists
// them) and no channel sits in them.
const ADULT_LANES = ['cannabis', 'smoking-vaping', 'gambling-casino', 'psychoactive-drugs'];
const allLanes = [...treeOrder, ...unlisted, ...ADULT_LANES.filter((g) => !treeOrder.includes(g) && !unlisted.includes(g))];

const lanes = {};
for (const slug of allLanes) {
  lanes[slug] = {
    // Slug words, e.g. cooking-bbq-griddle -> [cooking, bbq, griddle].
    slugWords: slug.split('-').filter(Boolean),
    // Alias words from CATEGORY_ALIASES, e.g. fishing -> [fish, angling,
    // fly, fishing, bass, saltwater, ice, fishing]. The classifier treats
    // adjacent pairs as phrases, so "fly fishing" / "ice fishing" survive
    // as phrases even though the alias is stored as one flat word list.
    aliasWords: aliases[slug] || [],
  };
}

const out = {
  generatedFrom: 'src/public/app.js (CATEGORIES_TREE, CATEGORY_ALIASES, KIDS_LANES) + src/channels.json (unlisted lanes)',
  generatedAt: new Date().toISOString(),
  parents,
  treeOrder: allLanes,
  kidsLanes,
  adultLanes: ADULT_LANES,
  lanes,
};

fs.writeFileSync(path.join(SRC, 'video-vocab.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`video-vocab.json written: ${allLanes.length} lanes (${treeOrder.length} in tree, ${unlisted.length} unlisted), ${Object.keys(aliases).length} alias entries, ${kidsLanes.length} kids lanes`);
console.log('unlisted lanes:', unlisted.join(', '));
