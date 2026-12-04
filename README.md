# SmallTube

A YouTube-like discovery site for **lesser-known creators** — the ones the
average person hasn't heard of yet. The homepage is a grid of the newest
videos first, across all listed channels, with a clean toolbar (Search,
Genres button, Filters button, Sort), search, and a channel view. Click a
video and it opens a **separate watch sub-page inside SmallTube**
(`/watch/VIDEO_ID`) with the embedded player on top and an original
description underneath — which big creators the channel is similar to, why,
and what to watch first.

**513 channels in this build**, all verified on 2026-12-03, all under
500,000 subscribers, across 64 specific sub-genres — prank, vlog, podcast
(all kinds), true crime (all kinds), police/bodycam, documentary, drama,
cooking, food-review, travel, kids, science, history, DIY, gaming, music,
sports, education, tech-gadgets, cars, beauty/fashion (reference only so
far), fitness/health (reference only so far), finance/business (reference
only so far), pets/animals, film-tv/animation, news, art/design,
challenges/entertainment. See `VERIFICATION.md` for the full list,
subscriber counts, sources, RSS results, per-sub-genre counts +
shortfalls, and test results. The 10-per-sub-genre target (see
"Curation") is still a work in progress — 20 sub-genres have reached 10+,
44 are still short. The Update 67 discovery scrub (2026-12-03)
added 274 new fully-vetted channels to the 239 from Update 66, taking the
list to 513 — past the 500-channel launch target. No lane was padded with unverified channels to hit 10.

> **Money note:** embedded-video ads pay **YouTube and the video owner**,
> not the SmallTube site owner. Embedding does not earn the site owner
> money from the videos themselves. (A site can still earn separately, e.g.
> from its own ads/sponsorships around the videos — that is a different
> thing, and is not set up here.)

## AdSense — read this before adding ads

SmallTube is **not** a pure embedded-video aggregator. Every page carries
original content that is not from YouTube: channel blurbs, "why similar"
notes and "watch first" recommendations written for this site, a Featured
pick section, and an About page explaining the curation. That original
material is what makes AdSense on the site defensible — YouTube's rule is
that ads on a page with embedded videos need other material not from
YouTube of sufficient value on the same page.

- The site ships with **AdSense placeholder slots only** (top banner and
  sidebar, clearly marked "AdSense placeholder"). **No live AdSense code**
  is included. Do not paste AdSense code in until the original content
  above is in place.
- Placeholders never overlay the player and never sit inside it. The
  player is click-to-play (no autoplay) and well over 200×200 pixels.
- **YouTube/Google make the final call** on AdSense approval. Nothing here
  guarantees approval.
- **Setup reminder:** the top setup banner has an AdSense item (see
  "Setup reminders banner") that walks through adding your publisher ID
  (`ca-pub-…`) as `ADSENSE_CLIENT_ID` in Render. Setting it clears the
  reminder; wiring the live AdSense script into the placeholder slots is
  a follow-up once Google approves the site — no live AdSense code is
  included yet.
- **Every page type has at least one slot** (see `VERIFICATION.md` "Ad-slot
  coverage"): homepage (top banner + sidebar + in-feed card), channel
  pages (top + sidebar + in-feed card), watch pages (top + sidebar, never
  over the player), search results, About, /shorts (top + sidebar, never
  over the player). Slots carry `data-ad-slot` attributes
  (`global-top-banner`, `global-sidebar`, `in-feed`) so real AdSense code
  can be dropped in later.
- **Tasteful placement:** no pop-ups, no sticky/floating ads, no auto-play
  video ads, no ads in the first row / above the first videos. The in-feed
  ad is a regular grid card, the exact same size as a video card, clearly
  labelled "Ad", inserted only **after every 10 videos** (after video 10,
  20, 30…), never before the first 10, never counting the ad card itself
  toward the 10. Max ~2 slots per page total.
- **Kids pages need extra care:** kids content has stricter rules
  (YouTube "made for kids", COPPA, no personalised ads / no comments on
  such videos). SmallTube collects no personal data from kids pages beyond
  the site-wide no-account voting system, and no kids-specific data
  collection is built. Do not enable ads on kids pages without checking
  those rules first.

## Curation — similar-to is manual, specific, and researched

"Similar to" is **not auto-detected** — RSS feeds do not provide genre or
similar-to information. Each channel in `channels.json` was matched by a
person reading the channel, to **one specific sub-genre** (e.g.
`podcast-comedy-interview`, not "podcast") with a `similar_to` list and a
2–3 sentence `why_similar` note explaining *what* is similar (format,
tone, topics, guests).

The reference map is in `big_creators.json` and `REFERENCE.md`: for each
specific sub-genre, 2–4 of the largest verified big creators in that exact
lane, with approximate subscriber counts checked 2026-12-03. **New channels
must be matched against that map only.** Joe Rogan (long-form interview
podcast) and Kill Tony (comedy / stand-up podcast) are different sub-genres
and are never tied together.

**Taxonomy + targets.** The site uses a broad, specific sub-genre taxonomy
(30+ sub-genres at full scope: prank, vlog, travel, food-cooking,
food-review, kids, true-crime-podcast, true-crime-show/documentary,
documentary, podcast-interview, podcast-comedy, podcast-true-crime,
comedy-sketch, stand-up-comedy, police/bodycam, drama, gaming, music,
sports, education, science, history, DIY/home, tech-gadgets,
beauty/fashion, fitness/health, finance/business, cars, pets/animals,
film-tv/animation, news, art/design, challenges/entertainment — each kept
separate, never lumped). Each channel gets **one specific primary
sub-genre**; a genuinely two-genre channel may note a second as
`secondary_sub_genre` only. **Target: at least 10 verified channels per
sub-genre — and 10 is a MINIMUM, not a cap.** If more than 10 good, vetted
channels are found in a sub-genre, include them. Extra sub-genres may be
added for a clear cluster of vetted channels that fits no existing one
(add it to the taxonomy, the Genres panel, the reference map with 2–4 big
creators, and `VERIFICATION.md`). Do not pad to hit 10: a short sub-genre
is reported as a shortfall in `VERIFICATION.md` with its tier breakdown.
Within each sub-genre, spread sub counts across tiers (under 10K / 10–50K
/ 50–100K / 100–250K / 250–500K) — at least 2 under 10K, 3–4 in the middle,
at least 2 in the upper tiers, where such channels exist.

**Vetting (Update 60).** Every channel must be actually reviewed before
inclusion: watch/skim 2–3 recent videos, read the description and recent
comments, check sub count + upload activity + engagement, and find real
positive word-of-mouth (Reddit, forums, X/Threads, YouTube comments)
recommending it by name. Reject AI slop, clickbait-only, re-uploads,
inactive channels (no upload in 6+ months unless noted), and channels with
no evidence anyone likes them. Record vetting evidence per channel in
`VERIFICATION.md`. **Discovery (Update 61):** when a genre is hard to
fill, source candidates from Reddit and other communities ("best small
YouTube channels", "underrated channels", genre recommendation threads,
r/YouTube, r/NewTubers, r/smallcreators, genre subreddits) — then still
apply the full vetting above. Do not copy a Reddit list blindly.

## How it updates — no separate RSS service

Everything is internal in this one Node server (`server.js`):

1. **WebSub push (fast):** the server subscribes each channel to Google's
   hub (`pubsubhubbub.appspot.com`). When a channel uploads, YouTube pings
   `POST /api/websub` within seconds–minutes. The server checks the
   `X-Hub-Signature` against your `WEB_SUB_SECRET`, then refreshes just
   that channel's RSS feed. Subscriptions are renewed every 3 days.
2. **RSS polling (backstop) — rolling, automatic (Update 69):** the
   server polls in the background on its own, in small slices — 45
   channels every 5 minutes, cycling through all 513 in ~57 minutes —
   staggered 1 second apart, so polling is always running while the
   service is awake instead of idle for 51 minutes then busy for 9.
   A full sweep also runs at startup (in the background) and on manual
   Refresh, but Refresh is a backstop only — it is NOT needed for new
   videos to appear. If a push was missed, the rolling poll catches it.
   On a 429 it honours `Retry-After` and backs off exponentially.
   **6-hour cooldown:** once a channel's fetch finds a new video, that
   channel is skipped by the sweep for the next 6 hours — most creators
   upload at most daily/weekly, so re-checking it a minute later is
   wasted requests. The next sweep after the cooldown still fetches it,
   so back-to-back uploads are still caught, just up to 6 hours later.
   WebSub pushes are not cooled down (a push only fires when YouTube
   says something is new, and its fetch is what starts the cooldown),
   and a channel's very first fetch just populates its last 15 videos
   and does not start a cooldown. Polling stays at 1 second apart —
   no parallel fetching, to stay polite to YouTube. The polling timers
   are created at boot BEFORE the startup sweep runs (they used to be
   created only after it finished — see VERIFICATION Update 69 for why
   that made manual Refresh look necessary). `/api/health` shows the
   rolling state (`pollMode`, `lastSliceAt`, `rollingCursor`,
   `rollingCycles`) so you can verify polling is running without
   clicking anything. An already-open feed shows a "↑ N new videos —
   refresh feed" pill when the cached total grows; the page is never
   auto-reloaded. Slice size / interval are env-overridable for tests
   only (`POLL_SLICE_SIZE`, `POLL_SLICE_INTERVAL_MS`).
   **Honest caveat:** background polling only runs while the service
   is awake. On Render's free tier the service spins down after ~15
   minutes with no visitors, so polling pauses until the next visit
   wakes it (the startup sweep then re-populates). Starter ($7/mo)
   stays awake and polls continuously.
3. **Cache:** results are cached in memory on the server. The site never
   fetches RSS when a visitor loads a page.

No YouTube Data API key is needed.

## Cost — Render

- **Free tier: $0.** The service spins down after 15 minutes with no
  traffic and takes about a minute to wake. WebSub pushes can be missed
  while it is asleep, and background RSS polling pauses too — it resumes
  (startup sweep first) when the next visit wakes the service. So on
  free, new videos appear promptly only while somebody is visiting;
  the rolling poll still catches missed uploads later.
- **Starter (recommended): $7 USD / month, about $10 CAD.** Render's
  prices are in US dollars (1 USD ≈ 1.43 CAD on 2026-12-03, so $7 USD ≈
  $10 CAD, before any card foreign-transaction fee). A paid service never
  spins down, so WebSub pushes arrive reliably.
- WebSub itself is free — no API key, no quota, no per-channel charge.

## Deploy — step by step (no git command line needed)

### 1. Put the code on GitHub (website upload)
1. Go to github.com and sign in.
2. Click **+** (top right) → **New repository**. Name it `smalltube`.
   Leave it **Public** (Render needs to read it; a private repo also works
   if you connect Render to your GitHub account — see step 2).
3. Click **Create repository**.
4. On the new repo page, click **uploading an existing file**.
5. Drag in **all the files from this zip** (`server.js`, `package.json`,
   `render.yaml`, `.gitignore`, `README.md`, `VERIFICATION.md`,
   `channels.json`, and the `public/` folder with its 3 files).
   Do **not** upload the zip file itself, and do **not** upload
   `node_modules` (there is none in this zip).
6. Click **Commit changes**. Done — your code is on GitHub.

To update the site later, edit a file on GitHub (pencil icon) or upload a
replacement file the same way, then commit. Render redeploys automatically.

### 2. Create ONE Render web service
1. Go to render.com and sign in.
2. Click **New +** → **Web Service**.
3. Choose **Build and deploy from a Git repository** and pick the
   `smalltube` repo. (If Render asks to connect GitHub, allow it.)
4. Render should pick up `render.yaml` automatically. If it asks:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** pick **Free** to try it, or **Starter ($7/mo)** to keep it
     always-on (recommended for reliable WebSub).
   - **Important: create only ONE web service from this repo.** Do not
     create a new service each time you update — just push to GitHub and
     the existing service redeploys. (Creating extra services is how
     duplicate/suspended services pile up.)
5. Before the first deploy, add environment variables:
   - Go to the service → **Environment** → **Add Environment Variable**
   - Key: `WEB_SUB_SECRET`
   - Value: any long random password you make up (e.g. 30+ random
     letters/numbers). Keep it private — it is the secret YouTube's hub
     uses to sign push notifications. The server will still run without
     it, but pushes will be unsigned.
   - Key: `ADMIN_PASSWORD`
   - Value: the password you chose for the private admin list at
     `/admin/suggestions` (see "Suggestions" below). Never put this
     password in GitHub, in the code, or in chat — only in Render
     Environment. ⚠ If the password you chose is short or obvious (for
     example only a few digits), it is very weak and easily guessed —
     change it to a longer, unique password as soon as you can (just
     change the value in Render and redeploy, no code change needed).
   - Key: `DATABASE_URL`
   - Value: the Neon Postgres connection string (see "Data persistence"
     below). Without it the site still works fully — votes, durations and
     saved videos just won't survive a redeploy — and the yellow setup
     banner stays up until it is set.
6. Click **Create Web Service**. The first deploy takes a few minutes.
   The server fetches every channel's RSS feed on startup (staggered,
   about 1 second apart).
7. Open your Render URL (like `https://smalltube-xxxx.onrender.com`).
   You should see the video grid. Check `/api/health` on the same URL —
   it shows channels, videos cached, and last poll time.

### Custom domain (optional, later)
Render hosting is enough — no other hosting is needed. If you want a
proper address instead of `*.onrender.com`, buy a `.com` domain (about
$11–12 USD/year, ~$16 CAD, at Porkbun or Cloudflare; Namecheap renews
around $19.98). Render custom domains are **free with automatic SSL**:
in Render go to your service → Settings → Custom Domains, add the domain,
then point its DNS CNAME at your `.onrender.com` address.

## Add a channel
1. Find the channel's handle and subscriber count (must be under 500,000).
2. Find its UC channel ID: open the channel, click **…more** / About, or
   use a channel-ID lookup site — the ID starts with `UC`.
3. Check its RSS feed works: open
   `https://www.youtube.com/feeds/videos.xml?channel_id=UC…` — it should
   show the channel's latest videos.
4. In GitHub, edit `channels.json` and add one entry with: `name`,
   `handle`, `channel_id`, `genres`, `sub_genre`, `similar_to` (list),
   `why_similar`, `watch_first`, `blurb`, `subscribers`,
   `subscribers_checked` (today's date), `source_url`, `rss_url`,
   `description`. Copy the format of an existing entry exactly, and match
   `similar_to` only against `big_creators.json` / `REFERENCE.md` for the
   channel's exact sub-genre (see Curation in the README).
5. Commit. Render auto-deploys and the server restarts. On startup it
   immediately fetches every channel's RSS feed — so a new creator's
   **last 15 videos** (the RSS limit) are fetched and stored right away
   and their channel page is populated immediately. No waiting for the
   next 60-minute poll.

## Remove / fix a channel
Delete its entry from `channels.json` (e.g. if it grows past 500K, or its
feed stops working) and commit. Same for correcting a subscriber count —
update `subscribers` and `subscribers_checked`.

## Suggestions — the header Contact us button + private admin list

The header on every page has a small **Contact us** button (lightbulb
icon; renamed from "Suggest" in Update 70). Clicking it opens a modal
(no separate page, so the visitor stays where they were) with three
options:
1. **Suggest a YouTube channel** — YouTube URL only (a handle like
   `@name`, or a channel URL such as `youtube.com/@handle` or
   `youtube.com/channel/UC…`). No channel-name field — the name is
   looked up from the URL. Sub-genre (dropdown from the same taxonomy
   as the rest of the site) and why it fits are both optional.
2. **Make a comment / suggestion** — general feedback about the site:
   a text box, optional name, optional contact email.
3. **Report an issue / bug** — a description of what happened
   (required), where it happened (optional: page, video or link),
   optional name and optional contact email.

On submit the visitor sees "Thanks — message received". Messages are
**never published publicly** and are **never auto-added** to the site.

### Validation + spam protection
- A channel suggestion needs a YouTube URL only. The URL must be a
  YouTube channel URL (`youtube.com/@handle`,
  `youtube.com/channel/UC…`, `youtube.com/c/…`) or a bare `@handle`.
  A `channel_name` sent by an old cached client is stored if present
  but is never required and never used for validation, dedupe, or the
  already-listed check.
- The sub-genre, if given, must be one of the site's sub-genres.
- A comment needs a message; a bug report needs a description. An
  email, if given, must look valid.
- If a YouTube API key is set (`YOUTUBE_API_KEY`) and the suggestion gave
  a UC channel ID, the server looks up the subscriber count and stores it
  with the suggestion. Without a key (or a handle-only suggestion) the
  count is stored as "not checked" — verify it by hand. A failed lookup
  never blocks the submission.
- Spam protection: a hidden honeypot field (bots fill it; those
  submissions are silently dropped with a fake success), max 5 messages
  per IP per hour, no login needed.
- **No duplicate channel suggestions (Update 65, reworked Update 70):**
  the same person (browser cookie + hashed IP, no account) cannot
  suggest the same channel twice. The dedupe key is the normalised
  channel identity from the URL only — the UC channel ID if it can be
  read from the URL, otherwise the normalised handle — plus the
  submitter. A repeat gets a friendly "You've already suggested this
  channel — thanks! Justin will review it." and no second row is
  created. Different people CAN suggest the same channel. Suggesting a
  channel that is already listed on SmallTube is also blocked ("This
  channel is already on SmallTube"). A rejected suggestion may be
  suggested again. In Postgres the rule is enforced by a partial unique
  index (`suggestions_channel_person_idx`) plus a pre-check; without a
  database the same check runs against the local file, so it works while
  the server is up. Comment- and bug-type suggestions are not deduped.

### Where suggestions are stored
Postgres when `DATABASE_URL` is connected (table `suggestions`, see
`schema.sql`), otherwise a local `suggestions.json` file (git-ignored,
resets on redeploy — same fallback as votes/durations).
One manual step if your Postgres database was created **before**
Update 70: the server auto-adds the new `where_happened` column, but
it cannot change the old `type` CHECK, so bug reports would be rejected
by the database (they fall back to the local file instead of being
lost). Run this once in the Neon SQL Editor:
`ALTER TABLE suggestions DROP CONSTRAINT suggestions_type_check;`
`ALTER TABLE suggestions ADD CONSTRAINT suggestions_type_check CHECK (type IN ('channel', 'comment', 'bug'));`
Databases created after Update 70 already have the new CHECK and need
nothing.

### The admin list — /admin/suggestions
There IS a simple private admin page, part of the same SmallTube site
(same Render URL, no separate service). Open it at:
`https://<your-render-service>.onrender.com/admin/suggestions`
It is linked only from the small "Admin" link in the site footer — not
from the main header, so visitors don't click it by accident.
It lists all suggestions newest first, with type (channel, comment or
bug report), channel URL, genre, message, bug "where it happened",
date, and status (pending / approved / reviewed / rejected), plus
buttons to mark Reviewed or Reject. For channel suggestions there is an "Approve — add to
channels.json review queue" button: it only marks the suggestion approved
— it does NOT edit `channels.json`. You still add approved channels to
`channels.json` yourself (see "Add a channel") after checking each one,
including that it is under 500,000 subscribers.

### Setting the admin password (ADMIN_PASSWORD)
1. In Render, go to your SmallTube service → **Environment** → **Add
   Environment Variable**.
2. Key: `ADMIN_PASSWORD`. Value: the password you chose for the admin
   list. Never put this password in GitHub, in the code, or in chat — only
   in Render Environment.
3. Save — Render redeploys and the admin page starts working.
If `ADMIN_PASSWORD` is not set, `/admin/suggestions` shows "Admin is not
set up yet" and is disabled. There is no default or hard-coded password
in the code — the server reads it ONLY from that env var.
⚠ **Warning:** if the password you chose is short or obvious (for
example only a few digits), it is very weak and easily guessed, and
anyone who guesses it can read every suggestion. Change it to a longer,
unique password as soon as you can: just change the `ADMIN_PASSWORD`
value in Render → Environment and redeploy — no code change needed.

### Notifications — not wired in v1 (list-only for now)
Suggestions are list-only for now: nothing emails or messages you when
a new one arrives. The code has a clearly-marked TODO in `server.js`
(`notifyNewSuggestion()`) where the notification call will go, so it can
be added later without restructuring. The two options to choose later are:
- **Email (Resend):** free Resend account, API key in Render as
  `RESEND_API_KEY`. New suggestions would email justinbossert@gmail.com.
  Free tier: 3,000 emails/month, 100/day.
- **Discord:** create a webhook for a Discord channel (Server Settings →
  Integrations → Webhooks), paste its URL in Render as
  `DISCORD_WEBHOOK_URL`. New suggestions would post to that channel.
The top setup banner on the site reminds you about this until either key
is set — see "Setup reminders" below. Do NOT send email/Discord in v1.

### Setup reminders banner
The yellow bar at the top of the site (driven by `/api/health`) has seven
items, each with a ▸ triangle to expand its steps:
1. **Database** — Neon / `DATABASE_URL`. Auto-hides once the database is
   connected.
2. **Suggestion notifications** — the Resend / Discord options above.
   Auto-hides once `RESEND_API_KEY` or `DISCORD_WEBHOOK_URL` is set.
3. **Secrets** — `ADMIN_PASSWORD` and `WEB_SUB_SECRET`, set only as
   Render env vars, never in GitHub or in chat. Auto-hides once both
   are set.
4. **YouTube API key** (Update 71) — `YOUTUBE_API_KEY`. Auto-hides once
   the key is set. It unlocks view counts, accurate durations,
   automatic graduation checks and subscriber-count checks on
   suggestions. Steps: Google Cloud Console → create a project → enable
   the YouTube Data API v3 → Credentials → Create API key → in Render,
   your SmallTube service > Environment, add `YOUTUBE_API_KEY`, paste
   the key, Save. Free quota 10,000 units/day. The key goes in Render
   only, never in GitHub or in chat.
5. **AdSense** — `ADSENSE_CLIENT_ID` (your publisher ID, `ca-pub-…`).
   Auto-hides once the ID is set in Render. Steps: AdSense account →
   add the site → copy the publisher ID → in Render, your SmallTube
   service > Environment, add `ADSENSE_CLIENT_ID`, paste the ID, Save.
   Setting the ID clears the reminder; it does not by itself put live
   ads on the page — the live AdSense script is a follow-up once Google
   approves the site (see "AdSense" above). The ID goes in Render only,
   never in GitHub or in chat.
6. **Promotion** — a standing reminder to share new categories in the
   niche communities where those people already gather (a subreddit,
   a forum, a Facebook group), tailored to each category and leading
   with the vetting, and to reach out to creators featured on the site
   and ask for a free shout-out (a community post, a comment, a message
   — it doesn't have to be in a YouTube video). It never auto-hides —
   it stays up on your own terms, and it keeps the banner visible even
   once all five setup items are done.
7. **Reddit** — a standing reminder to post each category in the
   subreddit for that niche (knitting to r/knitting, podcasts to the
   podcast subreddits, and so on), so the people who care about that
   topic can come and look. Check the subreddit's rules first, one post
   per category per subreddit, link the category on SmallTube. It never
   auto-hides either.
If all five setup items are done, the banner shrinks to just the
promotion and Reddit reminders — it never disappears entirely while
those reminders are there. It is a reminder only, never a gate:
everything on the site works without any of them.

## Files
| File | What it is |
|---|---|
| `server.js` | Express server: RSS polling, WebSub, cache, API (`/api/videos`, `/api/channels`, `/api/health`, `/api/refresh`, `/api/websub`, `/api/ratings`, `/api/ratings/vote`, `/api/ratings/top`, `/api/durations`, `/api/shorts`, `/api/shorts/seen`, `/api/suggest`, `/api/admin/*`) |
| `store.js` | Postgres persistence + local-file fallback (videos, votes, durations, seen Shorts, suggestions) |
| `util.js` | Shared helpers: description cleaning, duration parsing/formatting, Shorts detection (`SHORTS_MAX_SECONDS = 120`) |
| `schema.sql` | Live Postgres DDL (mirrors `store.js`), incl. future-account tables marked NOT implemented |
| `backfill.js` | Optional one-time backfill via YouTube Data API uploads playlist (`--channel`, `--max`) |
| `ratings.json` | Vote storage, created by the server on first vote (git-ignored; see Ratings section — ephemeral on Render free tier) |
| `suggestions.json` | Suggestion storage in local-file mode (git-ignored; Postgres table `suggestions` when connected) |
| `public/index.html` | The page |
| `public/admin.html` | Private admin list at `/admin/suggestions` (login form + suggestions, newest first) |
| `public/style.css` | YouTube-like light/dark styling |
| `public/app.js` | Toolbar (Genres/Filters panels + search, Sort), search, channel view, embedded watch sub-page (`/watch/VIDEO_ID`) with a prominent Similar-to box, Featured pick, About page, /shorts vertical player, Contact us modal, setup banner |
| `channels.json` | The 513 verified channels in this build, each with `sub_genre`, `similar_to` (list), `why_similar`, `watch_first`, `blurb` (see `VERIFICATION.md` for per-sub-genre counts) |
| `big_creators.json` | Researched big-creator reference map per sub-genre |
| `REFERENCE.md` | Same reference map, human-readable, with the matching rule for new channels |
| `package.json` | `express` + `rss-parser` + `pg` |
| `render.yaml` | Render service definition (env vars: `WEB_SUB_SECRET`, `YOUTUBE_API_KEY`, `DATABASE_URL`, `ADMIN_PASSWORD`, `RESEND_API_KEY`, `DISCORD_WEBHOOK_URL` — all `sync: false`, set in Render Environment) |
| `VERIFICATION.md` | How every channel was verified, RSS test results, rejected channels |

## Ratings — SmallTube's own % liked (not YouTube's)

There is **no official public YouTube % liked**: YouTube removed public
dislike counts in Dec 2021, the API no longer returns them, and RSS gives
no likes/views at all. So SmallTube keeps its **own** thumbs up / thumbs
down rating for every video and every channel. % liked =
up / (up + down) × 100, e.g. "87% liked · 64 votes".

- **Dislikes are shown publicly, never hidden** — a deliberate contrast to
  YouTube. Every rating shows both counts, e.g. "👍 128 · 👎 19 · 87%
  liked · 147 votes", on video cards, channel cards, channel pages and
  watch pages. Never only a like %.
- **No accounts in v1 — IP is the main gate.** Anonymous voting, keyed by
  (item + IP hash + browser cookie): **one counted vote per IP per
  channel/video**. A second vote from the same IP on the same item is
  rejected, not counted — even from another browser, another computer on
  the same Wi-Fi, or after clearing cookies. A browser fingerprint-ish
  second check (cookie + user-agent hash) lets the same browser change or
  remove its own vote. Tap the same vote again to remove it; switching
  up ↔ down is allowed once per item and replaces the old vote, never adds
  to the total. After a change/removal, that IP waits 1 hour before voting
  on the same item again. Max 20 total votes per IP per day. Raw IPs,
  cookies and user-agents are never stored — only SHA-256 hashes.
  (Update 71: visitors are no longer told about the IP limit anywhere on
  the site — the rating widget, the watch-page rating note and the About
  page no longer mention it, and the vote error messages are neutral, e.g.
  "You've already voted on this video/channel". Enforcement is unchanged;
  this paragraph is operator documentation only.)
- **Trade-off, stated plainly:** strict per-IP means two real people on
  the same home Wi-Fi / school / workplace NAT share one IP, so they share
  one vote on an item. That is the price of stopping one person voting many
  times from one IP. The cookie check helps a bit, but IP is the main gate,
  per the site owner's decision.
- **Minimum votes + smoothing:** the % is only shown once an item has at
  least 10 votes (`MIN_VOTES_TO_SHOW`, env override). Top Rated only
  includes items with 10+ votes, ranked by a Wilson-score lower bound, so
  2 votes at 100% cannot beat 200 votes at 92%.
- **Rating never runs the homepage.** Default sort is always **newest
  first**; Top Rated is an optional secondary sort only. Filters (Genres /
  Filters panels, subscriber count) narrow the newest-first list.
- **Vote spikes are logged** server-side (console + `meta` table in
  Postgres / `ratings.json` in file mode): 20+ votes on one item within
  an hour is flagged for review.
- **Admin control:** in the `meta` table (Postgres) or `ratings.json`
  under `meta.admin` (local-file mode), Justin can set `"frozen": true`
  on a `video:ID` or `channel:ID` to block new votes, or `"reset": true`
  to wipe that item's votes — the reset is applied once on the next
  server start and the flag is then cleared. Edit the row/file (or use a
  Render Shell / psql for Postgres) and restart the service.
- **Honest limits:** the rating is a **community signal, not verified**,
  and it **can be gamed**. Clearing cookies, switching device or using a
  VPN can bypass a cookie+IP cap — it stops casual repeat voting, it does
  not stop a determined person with many devices/IPs. No system is
  cheat-proof without heavy identity verification, which this project
  deliberately does not build. Treat the rating as one signal alongside
  the human curation, not as proof.

### Where votes are stored

Votes live in **Postgres** when `DATABASE_URL` is connected (table
`votes`, see `schema.sql`) — that is the production path, and votes
survive redeploys there. Without a database the server falls back to a
local `ratings.json` file next to `server.js` (set `RATINGS_FILE` to a
different path if you like). **On Render's free tier the filesystem is
ephemeral: a redeploy or restart can wipe the file and all votes with it.**
That is acceptable for local dev and is documented here — for production,
connect Neon (see "Data persistence"). `ratings.json` is git-ignored on
purpose, so votes are never committed to the repo.

### Future: user accounts (not built in v1)

The Postgres schema is designed so accounts can be added later without a
rebuild: the `votes` table already has a nullable `user_id` column (NULL
in v1, filled later), and `schema.sql` documents future tables (`users`,
`follows`, `favorites`, `watch_history`) as NOT implemented. Adding
accounts later will need password hashing (never plain text), sessions,
and email verification — that is a separate future step, not v1. Do not
build login/signup on top of this zip without that work.

### Future: YouTube engagement

If a YouTube API key is ever added, public YouTube engagement (views /
likes) could be shown **alongside** the SmallTube rating as a separate
note. Do **not** claim likes/views from RSS (it has none) and do **not**
use Return YouTube Dislike estimates — for v1, the SmallTube % liked is
the rating.

## Video descriptions — cleaned, never invented

Each video's description comes from the real YouTube RSS description
(`media:description`). The server cleans it before showing it: it strips
affiliate / promo / discount codes, sponsor mentions, merch / Patreon
blocks, social-media link dumps, "link in bio", like/subscribe CTAs,
timestamp lists and hashtag spam — line by line, keeping the creator's own
words for the part that says what the video is about. Nothing is rewritten
and no summary is invented. If the RSS description is empty or cleans to
nothing, the channel's short blurb is shown instead, and the video's
`descriptionSource` field in the API records which it is (`rss`,
`channel_blurb` or `none`).

**Watch page — exactly one description (Update 71).** On a watch page the
channel blurb is never printed twice: the Similar-to box no longer carries
its own "About {channel}" paragraph, and the single description block below
the player is the video's own cleaned RSS description under the heading
**"Actual video description"** — or, when the video has no description (or
its description is identical / near-identical to the channel blurb, or
contains it verbatim), the channel blurb shown **once** under the heading
**"About {channel}"**. Nothing is invented. Cards on the homepage /
channel / search pages are unchanged: each card still shows one
description (the video's, falling back to the channel blurb).

## Video length — duration badges + length filter

Card thumbnails carry a duration badge in the bottom-right corner, like
YouTube (e.g. `12:34`, `0:47`). RSS does **not** include durations, so
they come from two optional, best-effort sources:

- **Primary — YouTube Data API key (recommended).** Set `YOUTUBE_API_KEY`
  in Render → Environment. How to get a free key: Google Cloud Console →
  create a project → enable the **YouTube Data API v3** → Credentials →
  Create API key. The free quota is 10,000 units/day; `videos.list` costs
  1 unit per call and SmallTube batches 50 video IDs per call, so a full
  poll of ~4,290 videos costs ~86 units (~2,000/day at hourly polls) —
  still far inside the free quota. No key set = this path is skipped and
  the site works fine without it.
- **Fallback — watch-page parse.** The server fetches the watch page and
  reads `lengthSeconds`, for at most the 30 newest videos missing a
  duration per poll, 2 seconds apart, with failures tolerated. It can be
  blocked by YouTube; that just means no badge for those videos. (The
  YouTube API base URL can be overridden with the `YOUTUBE_API_BASE` env
  var — default is the real Google API. It exists so the API paths can be
  tested against a mock server; you do not need to set it on Render.)
- **Live updates:** a new video appears immediately with **no badge** —
  the feed never waits for durations. The server fetches them in the
  background, caches them per video ID in Postgres (table `durations`,
  falling back to local `durations.json` without a database — same
  ephemeral-disk caveat as ratings, so connect Neon for production), and
  the frontend re-checks `/api/durations` every 60 seconds and patches
  badges in place. Failed fetches retry on the next polling cycle with
  backoff. A duration is never invented and `0:00` is never shown as
  real — unknown means no badge.

## View counts (Update 71)

Video cards show the view count in the meta line under the title
("12,345 views · Dec 3, 2026"), and the watch page shows it in its meta
line after the date and duration. Counts are exact, comma-formatted,
never abbreviated. **Unknown = not shown, never 0** — a video with no
known count simply shows no count. Counts are as of the last server
fetch, not live/real-time; no "as of" text is shown.

Same two sources as durations, same cache, no extra quota:

- **Primary — YouTube Data API key.** The duration fetch already calls
  `videos.list` batched 50 IDs per call; it now requests
  `part=contentDetails,statistics`, so one call returns both the
  duration and the `viewCount` for all 50 videos — **1 quota unit per
  call, no extra quota for views**. Quota math: a full refresh of
  ~6,000 videos is ~120 calls ≈ 120 units, well inside the free
  10,000/day. Views change over time (durations don't), so cached
  counts are re-fetched every 24 hours via the API.
- **Fallback — watch-page parse.** The same bounded page fetch that
  reads `lengthSeconds` also reads the video's `viewCount` (from
  `videoDetails`), 30 newest missing videos per poll, 2 seconds apart,
  failures tolerated. It only fills counts that are missing entirely —
  stale counts are refreshed by the API only, so the fallback never
  grinds through thousands of pages a day.
- **Persistence:** counts live in the same per-video cache entry as the
  duration — `durations.json` locally, the Postgres `durations` table
  when connected (`views`, `views_source`, `views_fetched_at` columns;
  the table now allows a row to hold a view count before its duration
  is known). They are re-attached to rebuilt video objects after every
  poll/restart, and the frontend picks them up in place from
  `/api/durations` (same 60-second refresh as durations) — the response
  now also returns a `views` map alongside `durations`.
- **No key set:** the API path is skipped, the fallback fills what it
  can, and videos without a known count show nothing. The setup banner
  reminds you to add the key (see "Setup reminders banner").

The **Length** filter is multi-select toggle chips (not a dropdown):
Under 2 minutes, 2–5, 5–10, 10–20, 20+ or 30+ minutes. Click one or
more ranges — a video matches if its known duration falls in **any**
selected range (**OR** within length), combined with genre / sub-genre
and subscriber filters (**AND** logic). Only videos with a known
duration can be filtered — unknown-duration videos are hidden when any
length range is selected, never guessed. Selected chips are highlighted,
with a "Length: N selected" count and a "Clear length ✕" button that
resets length only (**Clear filters** resets everything back to
newest-first, unfiltered). The selection lives in the URL
(`?length=120-300,1200-`), so a filtered view is shareable and survives
a refresh. Ranges are [min, max) — exactly 120 seconds counts as
"2 to 5", not "Under 2 min".

## Shorts — /shorts page, seen tracking, and the "Short" badge

**/shorts** is a separate page (linked from the header), a TikTok /
YouTube Shorts-style vertical player: near-full-viewport 9:16
(`calc(100dvh - 150px)`, min 620px desktop; 80% of the feed height on
mobile), scroll-snap, swipe / mouse wheel (one Short per wheel step) /
arrow keys / on-screen up-down buttons, auto-advance on end, channel +
title + date + thumbs up/down + % liked in a slim side strip (no long
description). There is a **⛶ fullscreen button** in the Shorts nav: it
puts the whole player (video + nav buttons) on screen via the
Fullscreen API — swipe, wheel, arrow keys and the on-screen buttons
all keep working in fullscreen, and Esc / the button exits without
losing your place. Browsers without the Fullscreen API get the button
hidden. **Main feed default (Update 69b): long-form only.** The
homepage shows only videos longer than 2 minutes by default; Shorts
are excluded there unless the visitor opts in — either the "Show
Shorts" toggle in the Filters panel, or picking the "Under 2 min"
length range (which means short videos, so it opts Shorts back in
automatically). /shorts itself is unchanged, and channel pages and
search results still show a channel's Shorts as before.

**Detection is best-effort** (RSS has no isShort field): a video counts
as a Short if its known duration is ≤ 2 minutes (`SHORTS_MAX_SECONDS =
120` in the code), OR its title/description contains `#shorts`, OR its
link is a `/shorts/` URL. Unknown-duration videos are excluded unless
tagged/linked. Some true Shorts will be missed and some short horizontal
clips may appear — never claimed as exact.

**Seen tracking:** Shorts you have already watched (≥ ~3 seconds, or
played to the end) are hidden from /shorts across sessions, using the
same no-account cookie + hashed-IP identity as voting (Postgres when
connected, localStorage re-sync fallback otherwise). When all Shorts
have been seen, a friendly end state offers "Replay seen Shorts" and
"Reset seen list". Seen Shorts stay fully visible on channel pages,
search and watch pages — they are hidden ONLY inside the /shorts
player. (They are also hidden from the main feed by default under the
Update 69b rule above, unless the visitor opts Shorts back in.)

**"Short" badge (Update 52):** videos detected as Shorts by that same
rule get a small red "⚡ Short" pill badge in the **top-left** corner of
the thumbnail on homepage main-feed cards, channel-page cards and
search-result cards (and related-video cards on watch pages), so a Short
is recognisable at a glance next to long-form videos. The duration badge
stays bottom-right. The badge is a **hint, not a guarantee**: some true
Shorts may lack it when their duration is unknown and untagged. It is
NOT shown on the /shorts page itself (redundant there). Clicking a
badged card still goes to the normal watch page, not to /shorts. /shorts
has no length filter of its own (Shorts there are ≤2 min by detection,
so the other ranges would rarely match); if one is ever added it must
use the same multi-select chips + URL state as the main feed.

## Search — creators first

The header search box is always visible (homepage, channel pages, watch
pages). It searches **server-side** over `channels.json` + the cached
videos — no YouTube API, no external search service. Case-insensitive,
partial matches work. Matching is on channel name, handle, sub-genre,
genres, similar-to big creators, blurb and why-similar; videos match on
title, cleaned description and channel name.

- As you type (2+ characters), a live dropdown suggests matching creators
  with their subscriber count. Click one to open its channel page.
- Press Enter (or "Search for …") to open `/search?q=…`: matching
  **creators first** (cards linking to their channel page), then matching
  **videos** (title / cleaned description).
- A channel page shows that creator's channel info, sub count, genre,
  similar-to, rating, and **all** their most recent videos, newest first,
  in the same card layout as the homepage.
- No matches shows: *No creators found for "…" — try a genre filter
  instead.*

## The filter toolbar — Genres + Filters buttons (Updates 53, 57, 58)

The homepage stays clean: one toolbar row under the header/search with a
Search box, a **Genres** button, a **Filters** button, and a Sort dropdown
(Newest / Top Rated). Nothing else is permanently visible.

- **Genres** opens a panel listing every sub-genre as multi-select
  checkboxes with counts, grouped under their broad genre (alphabetical),
  plus All / Clear. Selected genres show as a count on the button
  ("Genres (2)"). A search box at the top of the panel ("Search genres…",
  auto-focused on desktop) filters the list live, case-insensitive,
  partial matches — type "crime" for true-crime sub-genres, "pod" for
  podcast ones. Selected genres stay visible even if they don't match the
  search text; "No genres match" appears with a Clear search button when
  nothing matches. The panel handles 30+ entries grouped + searchable.
- **Filters** opens a panel with subscriber-count ranges (multi-select),
  length ranges (multi-select, see below), and a **Graduated channels
  only** checkbox (see "Graduated channels"). Selected filters show as a
  count on the button ("Filters (3)").
- Both panels close on Done / outside click / Esc and have a Clear
  button. Active selections are summarised only on the two buttons, not
  as a wall of chips. Mobile: the buttons stack, panels become full-width
  sheets, no horizontal overflow. Same clean pattern on /shorts (genre
  button there too). Channel pages have no filter buttons — a channel
  page shows one channel only, so genre/subs filters have nothing to
  filter.

## Graduated channels (Update 63)

A channel that joined SmallTube under 500,000 subscribers and later grows
past 500K is **not removed**. It gets a small gold **🎓 Graduated** badge
(with the month it graduated, e.g. "Graduated Dec 2026") next to its sub
count on its channel card, channel page, watch pages and search results,
and it stays searchable and visitable. Its videos stay on the main
homepage feed — but **only at the very, very end**, after ALL
non-graduated videos have been exhausted (non-graduated newest-first,
then graduated newest-first). The **Filters** panel has a "Graduated
channels only" checkbox to find graduated channels specifically. There is
no separate alumni page. Graduation is **one-way**: a later dip back
under 500K does not un-graduate a channel (its stored sub count is still
updated on each check, so the number shown stays current).

How a channel is marked graduated:
- **Automatic, when a YouTube Data API key is set** (`YOUTUBE_API_KEY`):
  the server re-checks every listed channel's subscriber count with
  `channels.list` (batched, 50 IDs per call) on every manual Refresh and
  once a day, and flips any channel at 500K+ to graduated, recording
  `graduated_at` (YYYY-MM) in `channels.json` and persisting the file.
- **By hand, without a key:** edit `channels.json` for that channel and
  set `"graduated": true, "graduated_at": "2026-12"` (year-month), push to
  GitHub, Render redeploys. Without a key the server logs that the
  automatic check is skipped — nothing breaks.
- Channels over 500K at add time are still rejected outright; graduation
  only applies to channels that grew past it while listed.

## Infinite scroll — chunked loading (Update 64)

The homepage feed, channel pages, search results and /shorts never load
all videos at once. The server API is paginated (`?limit=` default 30,
max 100; `?offset=`; responses include `total`, `offset`, `limit`,
`hasMore`) and the frontend loads an initial chunk of 30 cards, then
loads the next chunk automatically as you scroll near the bottom
(IntersectionObserver, 600px ahead), with a loading spinner and a clear
end state ("You're caught up"). Thumbnails are lazy-loaded
(`loading="lazy"`), embedded players are never preloaded — a video only
plays on its watch page. Filters, search and sort reset pagination to
page 1, and infinite scroll respects the current filters — including
Graduated videos staying at the very end of the feed. (API note: the old
`/api/videos` default was limit 100 / max 500; it is now 30 / 100.
`/api/shorts` default is now 50 / max 100, was 200 / 500.)

## Data persistence — Neon Postgres (implemented, not a TODO)

Render's filesystem is **ephemeral**: runtime data kept in local files is
lost on redeploy/restart. `channels.json` in GitHub is safe (it is code),
but **votes, durations, the cached video list, seen Shorts and
suggestions must live in external Postgres for production** — and in this
build they do, via `store.js` (see `schema.sql` for the live DDL).

**Set up Neon (free tier) — you do this once, in your own account:**
1. Sign up at neon.tech with GitHub (free, no card).
2. Create a project — Neon makes a Postgres database.
3. On Dashboard → Connect, copy the connection string (starts
   `postgresql://…?sslmode=require`).
4. In Render, go to your SmallTube service → Environment, add
   `DATABASE_URL`, paste that string, Save. Render redeploys — votes and
   saved videos will then survive future redeploys.
5. **Never put that connection string in GitHub or in chat** — it is a
   secret, only in Render Environment.

Do **not** use Render's free Postgres for this: it expires after 30 days.
Pushing code to GitHub auto-redeploys the **same** Render service and does
**not** wipe the Postgres data — do not create a new service.

**The database is NOT a gate.** Nothing is blocked, disabled, or hidden
when `DATABASE_URL` is missing: videos, search, filters, ratings/voting,
durations, channel pages, watch pages — all fully functional, using an
in-memory + live-RSS + local-file fallback. Votes/durations/videos in
that fallback mode simply won't survive a redeploy/restart. The yellow
setup banner at the top of the site reminds you until the database is
connected, then auto-hides. Once `DATABASE_URL` is set, the server
switches to Postgres automatically — no code change needed.

**When a creator is added**, their last 15 videos are fetched and shown
**right away, even if the database is not connected yet** (in-memory /
live RSS read). Once the DB is connected, those videos are persisted into
Postgres on the next fetch.

## RSS limit — 15 videos per channel

A channel's YouTube RSS feed returns only the **latest 15 videos**, so at
launch each channel shows only its latest 15 — older videos are **not**
backfilled by RSS alone.

**Optional backfill (not required to run the site):** `backfill.js` fills
in older videos via the YouTube Data API uploads playlist. It needs
`YOUTUBE_API_KEY` (free — see "Video length" for how to get one) and
`DATABASE_URL` (backfilled videos go straight into Postgres; file mode is
deliberately unsupported, because they would vanish on the next redeploy).
Usage:
```
DATABASE_URL=postgresql://… YOUTUBE_API_KEY=… node backfill.js [--channel <channel_id>] [--max <videos per channel, default 200, cap 1000>]
```
Quota: ~1 unit per playlist page (50 videos). 513 channels × ~200 older
videos each is roughly 1,150 quota units — a small fraction of the free
10,000 units/day. It is safe to re-run: videos are upserted by video ID.
Durations are NOT fetched here — the normal server flow picks them up
afterwards. A bad key fails cleanly per channel ("API key not valid"),
and a stalled API call aborts after 15 seconds instead of hanging.

## The watch page

Clicking a video on the homepage grid navigates to a **separate watch
sub-page** at `/watch/VIDEO_ID` (a real URL, not a modal or inline player
on the homepage). The server serves the site for that path, and the page
shows: the embedded player large at the top, the "Similar to" description
+ `why_similar` + `watch_first` notes underneath, channel info, **exactly
one description block** (the video's own description under "Actual video
description", or the channel blurb once under "About {channel}" when the
video has none — Update 71), **related
videos from the same channel and from the same sub-genre**, and the
AdSense placeholder slots (top banner and sidebar, never over the player).
Channel pages live at `/channel/CHANNEL_ID` and About at `/about`.

## If a video won't embed
Some creators disable embedding. The watch view still shows the video's
title, channel and description, with a **Watch on YouTube ↗** link that
opens the video on youtube.com. That is the intended fallback.
