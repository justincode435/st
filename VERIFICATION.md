# SmallTube — Verification log

Checked **2026-12-03**. Rule: every listed channel must be **under 500,000
subscribers** (raised from 100K, then 250K, on 2026-12-03). Subscriber counts
below are the exact figures found on the cited source pages on that date —
not rounded by us, except where the source itself only gave a rounded figure
(noted). Channel IDs (`UC…`) were confirmed via a page whose URL embeds the
ID and whose title matches the channel — none were guessed.

## RSS live test — merged build (2026-12-03, curl, 1 sec apart)

**271 new channels' feeds fetched by curl, 1 second apart: 271/271 HTTP 200,
0 failures, 0 feeds with 0 entries.** Entry counts: 266 feeds with 15 entries,
3 with 14 (Bodycam Rico, Absanei4K, Just Interrogations), 1 with 13 (Design
Diary), 1 with 12 (Last Known Location). The 26 kept channels from the
original 33 were already RSS-verified in the Update 59 pass (33/33 HTTP 200);
their feeds were not re-fetched in this pass.

**11 of the 271 were dropped as inactive** — latest video in the feed before
2026-06-03 (6+ months before the check, Update 60 rule), even though their
feeds returned 200:

| Channel | Sub-genre | Subs | Latest video |
|---|---|---|---|
| Tiny Cabin Life | diy-cabin-builds | 371,000 | 2025-11-12 |
| Design Diary | gaming-indie-reviews | 8,910 | 2026-01-26 |
| MjrCarnyx - WW2 Metal Detecting | history-ww2-relic-hunting | 4,160 | 2026-01-05 |
| Cream Crew | podcast-comedy-conversational | 183,000 | 2024-09-16 |
| Dark Poutine | podcast-true-crime | 2,040 | 2024-10-22 |
| Murder With My Husband | podcast-true-crime | 472,000 | 2026-05-16 |
| Bushman Prank | prank-bushman | 9,459 | 2026-05-02 |
| PrankFiles | prank-public | 293,000 | 2026-02-04 |
| GiGadgets | tech-gadgets | 98,400 | 2026-05-13 |
| True Crime Mysteries | true-crime-documentary | 168,000 | 2024-06-18 |
| Just Interrogations | true-crime-interrogation | 150,000 | 2025-09-01 |

Three borderline channels with latest videos in June 2026 were **kept** — all
after June 3, inside the 6-month window: 4TECH - Gadgets & Inventions
(2026-06-10), Don't Talk TV (2026-06-07), Behind Criminal Minds
(2026-06-26). Latest-video distribution across the 271: Dec 2026: 147,
Nov 2026: 85, Oct 2026: 12, Sep 2026: 7, Aug 2026: 5, Jul 2026: 1,
Jun 2026: 3, May 2026: 3, Feb 2026: 1, Jan 2026: 2, Nov 2025: 1,
Sep 2025: 1, Oct 2024: 1, Sep 2024: 1, Jun 2024: 1.

Subscriber-filter tiers on the site, and how many listed channels fall in
each (all 239 channels, count = channels with that sub count or fewer):
- Up to 10,000: 21 channels
- Up to 25,000: 46 channels
- Up to 50,000: 72 channels
- Up to 100,000: 133 channels
- Up to 250,000: 185 channels
- Up to 500,000: 239 channels


## Second merge — beauty / fitness / finance / kids / food-review / vlog (2026-12-03)

Two research agents reported in after the first merge was frozen; their
channels were folded in here (62 new, 0 dropped):

- **Source reports:** `f59d9d06` (beauty 11, fitness 10, finance 10) and
  `fa309e1f` (kids 8 new, food-review 9 new, vlog 15 new). 66 candidates
  arrived; **4 were duplicates of channels already listed** and were not
  re-added: Ka FoodTrip, Greeno Eats, Food & Travel with "Danny The Medic"
  (all food-review) and Asher's Day Virtual Learning for Kids (kids).
- **RSS re-verified by this merge (curl-equivalent fetch, 1 second apart,
  2026-12-03): 62/62 HTTP 200, all 15 entries each, 0 failures.** Latest
  video in every feed is within the last 6 months (oldest: MEL Science,
  2026-08-13; Robyn Smith, 2026-08-21; Yoga Flow with Maria, 2026-09-04) —
  no candidate was dropped as inactive, and none was over 500K.
- **Similar-to validation:** 6 `similar_to` names used by the agents were
  real big creators in the exact sub-genre but missing from the reference
  map, so they were verified and ADDED to `big_creators.json` /
  `REFERENCE.md` rather than silently remapped: Michelle Phan (beauty,
  ~8.5M, vidIQ 2026-11-12), Pamela Reif (fitness, ~10.8M, vidIQ
  2026-11-30), Jeff Nippard (fitness, ~8.8M, TrendReport 2026-12-01),
  Yoga With Adriene (fitness, ~13.7M, vidIQ 2026-11-18), Andrei Jikh
  (finance, ~3.43M, vidIQ 2026-12-01), Humphrey Yang (finance, ~2.1M,
  TrendReport 2026-11-30). Kids agents wrote "Cocomelon"; the map's exact
  name is "Cocomelon - Nursery Rhymes", so those 7 entries were normalised
  to the map name. After those fixes, **0 unmapped `similar_to` names**
  across all 348 channels then listed (239 after the Update 66 drops; dropping channels cannot unmap a `similar_to` name).
- **Vetting:** every one of the 62 carries the agent's vetting record
  (videos watched, activity, praise source) in its source report; the
  vetting evidence is summarised per channel in the table below. Note one
  thin spot, recorded honestly: Glow Ashley (beauty, 5,400 subs, joined
  June 2026) has no Reddit/press mention found — its praise evidence is
  fast growth (2,200 subs in 79 days) and view counts, not a community
  recommendation. Rejected by the agents and NOT included: Stephanie Villa
  (inactive 12 months), Stevie Richards Fitness (unvetted, low engagement),
  Finance Explainer and Owen Wealth (unvetted / AI-slop risk), Art for Kids
  Hub, Cosmic Kids Yoga, Brain Candy TV (all over 500K).
- **Shortfalls after this merge:** beauty-fashion is at 10+ channels but
  its 100–500K tier has only 1 vetted channel (MrsMelissaM, 170K);
  finance-business is at 10 but its under-10K tier has only 1 vetted
  channel (Robyn Smith, 9,820) and none in 250–500K; kids is at 11 but
  has only 2 under 10K, 1 in 10–50K and 0 in 50–100K (then 4 in 100–250K
  and 4 in 250–500K) — small made-for-kids channels under 500K are
  scarce, most well-known kids channels are 1M+; food-review has 0 under
  10K, only 1 in 100–250K and none in 250–500K (9 of its 13 are in
  50–100K); vlog has only 2 under 10K. See the per-sub-genre table for
  the full tier breakdowns.

### New channels in this merge (62) — vetting summary

| Channel | Sub-genre | Subs | Latest video (RSS) | Vetting / praise source |
|---|---|---|---|---|
| Glow Ashley | beauty-fashion | 5,400 | 2026-12-02 | TubeAI: Gained 2,200 subscribers in 79 days; median 2,016 views per video; top video did 269K views, 144x the channel  |
| DIY Cosmetica | beauty-fashion | 8,540 | 2026-11-10 | DIY Cosmetica website: Long-running DIY cosmetics site with detailed formulas, a community forum and reader donations supporting the  |
| curlytea | beauty-fashion | 9,720 | 2026-11-30 | ReaderFunded: Reader-funded DIY natural haircare site with a community forum, Patreon and paid memberships; channel active s |
| Lauren Lehnen | beauty-fashion | 75,700 | 2026-12-03 | Streamforge: Ranked #1 beauty micro-influencer by views, with 8.5M views in the 12 months to October 20, 2026; OrlandoVoyager: Community-recommendation interview profiling her as a creator known for makeup dupes and affordable alternativ |
| Olivia Sangster | beauty-fashion | 87,200 | 2026-12-03 | Streamforge: Ranked #3 beauty micro-influencer by views, with 5.6M views in the 12 months to October 20, 2026; ICON Management: Management profile says she is known for unconventional tutorials and for normalising makeup on real, acne-pro |
| Dr Madiha Bhayani | beauty-fashion | 79,500 | 2026-12-02 | Streamforge: Ranked #2 beauty micro-influencer by views, with 7.2M views in the 12 months to October 20, 2026; also #25 on ; Streamforge: Listed among the top 25 beauty YouTubers overall in 2026 with 6.9M long-form views |
| Amanda Benko | beauty-fashion | 83,100 | 2026-11-27 | Streamforge: Ranked #25 beauty micro-influencer by views, with 877K views in the 12 months to October 20, 2026; Collabry: Lists her at 74K followers with 33K average views and 5.37% engagement |
| Julia Guesmia | beauty-fashion | 68,600 | 2026-12-03 | Streamforge: Ranked #10 beauty micro-influencer by views, with 1.7M views in the 12 months to October 20, 2026; TikTok / PressWay: Her worst-reviewed-makeup-artist clips went viral (one TikTok with 23.9M plays and 925K likes) and were covere |
| TIFFANY LUMPKIN | beauty-fashion | 85,300 | 2026-11-20 | Streamforge: Ranked #20 beauty micro-influencer by views, with 1.1M views in the 12 months to October 20, 2026; Instagram: Her sweat-proof makeup tutorial drew 13K likes and 2.7K comments, mostly enthusiastic viewers asking for the p |
| Mallory Osses | beauty-fashion | 44,800 | 2026-12-03 | PureWow: Credits Mallory Osses as the TikToker and makeup artist who coined the viral Boyfriend Blush look; Streamforge: Ranked #12 beauty micro-influencer by views, with 1.5M views in the 12 months to October 20, 2026 |
| MrsMelissaM | beauty-fashion | 170,000 | 2026-11-30 | CreatorRiver: Lists her at 170,000 subs with 7.45% engagement and 8,546 average views, focused on over-40 and over-50 makeup; Feedspot: Includes her in '80 Over 40 Beauty YouTubers You Must Follow in 2026' |
| BODY FOR DAYS UNIVERSITY | fitness-health | 8,440 | 2026-12-02 | TubeAI: Gained 1,260 subscribers in 21 days; median 5,100 views per video; top workout did 16,590 views; Facebook: A viewer listed 'Body For Days by Jerrika' among the free YouTube channels she used for a 30-day movement chal |
| Advanced Athletics | fitness-health | 5,340 | 2026-12-03 | Advanced Athletics testimonials: Testimonials page carries praise from pro athletes (MLB, NFL) for coach Adam Friedman, including a rugby playe; TubeAI: 1,200 videos and 1.4M total views; top video 'ELDOA Stretch L5-S1' did 3,153x the channel's usual views |
| Vance Peiffer / GOATA Coach | fitness-health | 7,150 | 2026-11-10 | GOATA Movement coach directory: Officially listed as a certified GOATA Level 2 coach in Iowa City, IA, offering injury-preventative training f; TubeAI: Gained 2,090 subscribers in 83 days; 3.2M total views; median 877 views per video |
| Kyle Landi | fitness-health | 69,600 | 2026-12-01 | Guinness World Records: Profiled as Canada's first competitive bodybuilder with Down syndrome and a five-time Guinness World Records t; Streamforge: Ranked #1 fitness micro-influencer by views |
| Teagan Kirin | fitness-health | 75,100 | 2026-12-02 | Streamforge: Ranked #8 fitness micro-influencer by views, with 3.6M views in the 12 months to October 20, 2026; iqfluence: Lists her among the top female fitness YouTubers with 2.93% engagement and 1.6K average likes |
| Yoga Flow with Maria | fitness-health | 77,900 | 2026-09-04 | Streamforge: Ranked #9 fitness micro-influencer by views |
| Ali Spagnola's Fitness Outrageous | fitness-health | 68,400 | 2026-12-03 | gigainfluence: Ranked #1 small fitness creator by brand deals, working with 16 brands including Tonal and FED Fitness, at 3.3; SponsorRadar: Records 29 distinct brand sponsors across 41 sponsored videos, including BetterHelp, Hume Health and Pulsetto |
| The Unfit Engineer | fitness-health | 78,500 | 2026-11-30 | iqfluence: Listed #12 among top fitness YouTubers with 5.34% engagement and 621 average likes; gigainfluence: Ranked #3 small fitness creator by brand deals at 4.52% engagement, working with EZINK, Kensone and Ultrahuman |
| ivyworksout | fitness-health | 173,000 | 2026-12-03 | TubeAI: 173K subscribers and 27M total views across 1,300 videos; top video 'FIT BALL for LEG FLEXIBILITY' pulled 1.7M |
| COACH ALI | fitness-health | 124,000 | 2026-12-03 | StreetInsider / FinancialContent: Profiled as running the largest free workout library on YouTube, with over 1,500 free workouts and popular GAI; findachannel.net: Ranked #18 among the best workout-program channels, described as an Australian strength and conditioning coach |
| Robyn Smith | finance-business | 9,820 | 2026-08-21 | iqfluence: Listed #18 among investing YouTubers with 8.41% engagement and 207 average likes, with a 35% Canadian audience |
| Paycheck To Portfolio | finance-business | 55,800 | 2026-12-02 | YouTube channel / community signals: No independent press or Reddit praise found in search. The evidence is the channel's own community: a real $20 |
| JP Finance | finance-business | 95,300 | 2026-11-29 | iqfluence: Listed #4 among investing YouTubers with 3.02% engagement, 860 average likes and a 93K subscriber count; OutlierKit: Lists two of his videos as breakout outliers: 'Why the Roth IRA Is a Cheat Code for Building Wealth' (396.5K v |
| Joe Invests | finance-business | 20,900 | 2026-11-30 | Instagram: An independent 'Exposing Finance Influencers' series tracked his May stock picks: 4 of 5 positive, +25.8% aver |
| Marissa Lyda | finance-business | 72,200 | 2026-11-30 | Business Insider: Business Insider profiled her in its YouTube money logs: full-time creator since 2016 after paying off $87,000 |
| Nick True - MappedOutMoney | finance-business | 71,300 | 2026-12-01 | ThoughtLeaders: Describes him as a well-established channel focused on practical and values-based personal finance advice, wit; SponsorRadar: Lists Nick True - MappedOutMoney at 71,300 subscribers |
| Ashley M. Fox | finance-business | 155,000 | 2026-12-01 | getmrbl.ai: Lists her among personal finance YouTubers as an Atlanta-based former Wall Street analyst and founder of Empif; InfluencerUnion: Records 154K subscribers, 5.62M total views and 647 videos; describes her as a financial educator leveraging h |
| Joyee Yang | finance-business | 110,000 | 2026-12-02 | money.ca: Names Joyee Yang among the Top 25 Canadian Financial Influencers to Follow Right Now, citing practical investi; ytubeinfluencers: Describes her as empowering beginner investors with practical, actionable education and bi-weekly uploads |
| Budget Girl | finance-business | 101,000 | 2026-11-25 | Feedspot: Lists her in '60 Frugal YouTubers You Must Follow in 2026' with 100K subscribers, and in '25 Personal Finance ; Modern Frugality: Interviewed her debt-free story: paid off over $32K of debt in three years on a $26K journalist salary, buildi |
| TruFinancials | finance-business | 123,000 | 2026-11-18 | Finmasters: Ranked TruFinancials #1 on its 20 Best Personal Finance YouTube Channels list; Feedspot: Lists TruFinancials in '30 Personal Finance YouTubers You Must Follow in 2026' with 120K subscribers |
| Alin Food Walk | food-review | 83,200 | 2026-11-14 | Streamforge:  |
| Alex Mark Travel | food-review | 81,900 | 2026-11-27 | Streamforge:  |
| Food Tour | food-review | 94,200 | 2026-12-03 | Streamforge:  |
| Food Hunting | food-review | 57,000 | 2026-11-29 | Streamforge:  |
| Yaad Life's Good | food-review | 99,900 | 2026-11-21 | Streamforge:  |
| theendorsement | food-review | 94,600 | 2026-12-03 | Streamforge: ; ResetEra community food YouTube thread:  |
| JustFoodReviews | food-review | 25,400 | 2026-12-03 | Streamforge:  |
| JRM Mendoza | food-review | 13,900 | 2026-12-03 | Streamforge:  |
| Hammy Eats | food-review | 29,100 | 2026-12-03 | Streamforge:  |
| Okie School of Adventure | kids | 3,850 | 2026-10-30 | Facebook parent community:  |
| MEL Science | kids | 130,000 | 2026-08-13 | CollabGlam / iD Tech:  |
| Emily Calandrelli | kids | 292,000 | 2026-12-02 | MomBrains parent list: ; Facebook parent community:  |
| Brightly Storytime | kids | 244,000 | 2026-12-02 | Common Sense Media:  |
| Paisley's Corner - Educational Videos for Kids | kids | 439,000 | 2026-11-30 | Facebook parent community:  |
| Little Science Experiments | kids | 475,000 | 2026-11-16 | vidIQ stats page:  |
| Zebra Nursery Rhymes - Kids Song and Cartoons | kids | 490,000 | 2026-11-11 | Feedspot:  |
| A Van Called Dignity | vlog | 2,720 | 2026-12-02 | Appreciate.bio:  |
| Grateful Daughter | vlog | 6,600 | 2026-11-30 | ChannelDB:  |
| Abie | vlog | 14,700 | 2026-11-30 | ChannelDB:  |
| trin | vlog | 17,300 | 2026-11-23 | ChannelDB:  |
| Stilly Boys | vlog | 18,900 | 2026-12-02 | ChannelDB:  |
| WTFISACAMM | vlog | 20,800 | 2026-10-18 | ChannelDB:  |
| lifewithshennyii | vlog | 21,100 | 2026-12-03 | ChannelDB:  |
| Loud & Yass / life in my 20s | vlog | 22,200 | 2026-11-18 | ChannelDB:  |
| Latavia | vlog | 27,000 | 2026-12-02 | ChannelDB:  |
| kiara miaw | vlog | 34,300 | 2026-12-03 | ChannelDB:  |
| Eves Life | vlog | 93,800 | 2026-12-03 | ChannelDB:  |
| pluto | vlog | 116,000 | 2026-12-02 | ChannelDB:  |
| steyeuh | vlog | 245,000 | 2026-11-27 | ChannelDB:  |
| Rykky | vlog | 362,000 | 2026-11-23 | ChannelDB:  |
| Tanita Giu | vlog | 427,000 | 2026-11-27 | SocialDiscovery:  |

## Sources per channel
Full source URLs are in `channels.json` (`source_url` per channel).

Full source URLs are in `channels.json` (`source_url` per channel).

## Rejected — over the 500,000 limit
- **Shred 80** — 617,000 (user-checked). Excluded.
- **Loaf** — 2,000,000 (user-checked). Excluded. (No single prank/vlog Loaf channel could be verified with confidence anyway — several different "Loaf" channels exist.)
- Stiff Socks Podcast — 1,400,000; The Decoder — 520,000; Coffeehouse Crime — 2,200,000; Eleanor Neale — 2,900,000
- Liquid Mind — 603,000; History H — 1,040,000; MIND — 1,650,000
- Dizzy Dyl — 519,000; Chicos Toxicos — ~711,000; DGR LEVI — 693,000; Woody & Kleiny — 15,800,000; Fake Pranks TV — 2,730,000
- Khan Asadi (main) — 1,580,000; LEE — ~1,700,000; "lee" / @creatorlee — 1,070,000

**Update (research merge, 2026-12-03):** three channels under 500K that were
rejected in earlier batches only because they were over the old 250K limit
were re-verified and **are now in this build** — Are You Garbage? (297,000,
podcast-comedy-interview), Cold Case Detective (395,000,
true-crime-long-form-investigation), We Might Be Drunk (~254,000,
podcast-comedy-interview). Florida Bushman (277,000, prank-bushman) was
previously unverifiable (no UC ID) — its UC ID is now resolved
(UCw-eoDieadFTAUWHosw8Tgg) and it is also in this build.

## Rejected — unverifiable (not size)
- TRAVEL SIDE (@travelside25, ~39K) — no UC channel ID could be found.
- The Mess Around Podcast (5.49K), Creators Inc. Podcast (10.2K), The FatFish Podcast (91.9K), Oras Podcast (22.4K), The Podcast Archives (24.4K) — subscriber counts verified, UC ID not found.
- TheTallGuyGamer (5,590), Minded Music (19,700) — UC ID not found.
- True Crime Decoder (23.7K) — figure dated 2025-12-20, handle unverified, RSS returned 0 entries.
- LEE (@dfg-lee, ~213K), Khan Asadi Live (~188K), BigNateTV (82.4K), Dilpreet (@itsdilpreett, 17.8K), Jimtavis (104K) — subscriber counts verified, UC ID not found. Dilpreet would have filled the prank 10K–25K tier; needs a UC hunt before adding.
- Kyerra & Quint Tv (~16.8K) — likely inactive (memorial post for Quint, Jan 2026).
- What's Inside The Castle? — handle + sub count verified, channel_id null (not resolvable from the sources checked); cannot be added until the ID is resolved.

## Rejected in the research merge (2026-12-03) — vetting fails + inactive

**Vetting fails (Update 60) — dropped from the original 33.** Three vetting
agents reviewed the 33 (true crime 9; podcasts 6 + prank 6; cooking /
science / history / DIY / gaming / travel / music 12). Seven failed and
were removed; the other 26 were kept:
- **Zero Prank Tv** — inactive, last video ~821 days ago.
- **Takeoff Lee** — no evidence anyone likes it (median ~755 views vs 48,500 subs, mixed/negative comments).
- **Build Maker** — re-upload / compilation channel (top videos credit other creators).
- **GuyWithAHat** — inactive 6+ months, last upload 2026-05-08.
- **CT Gaming** — no verifiable videos (channel page returned no thumbnails; 0 videos / 0 views on SocialCounts).
- **Crime Cure** — fictionalised: its own description says stories are "enhanced by imagination and created solely for entertainment purposes".
- **Crime Circus Cult** — stalled since 2026-08-31, lost subs/views, sensationalist leetspeak clickbait titles, re-upload-style second channel of Crime Circus.
- **Kept (26):** Punchin', Handsome Podcast, Cox n Crendor Podcast, Hidden Power Podcast, The Vinyl Guide Podcast, DolphinsTalk Podcast Network, How to Make Dinner, The ScienceVerse, Castellum, I Dream of Indie Games, Our Travel Place, The Hungry Hussey, WW2HistoryHunter, Alex in Malta, Mind & Spirit Relaxation with Music, True Crimes Teller, True Crime with the Sarge, Daphne's Case Files, Crimeatorium, Crime Analyst, TRUE CRIME Loser, It's A Crime (pass with caveat: back-catalogue quality, but no verified recent Oct–Nov 2026 YouTube upload and podcast feed latest Apr 13, 2026 — re-check activity before featuring prominently), EPIC BUSHMAN, Kimoo Pranks, Blake Bachert, Mook Spud. Some passes have no praise evidence found in search (e.g. True Crimes Teller, Crimeatorium) — recorded honestly here, not claimed as praised.

**Inactive (RSS latest-video check, 2026-12-03)** — 11 more dropped from the
merged candidates, all with feeds returning 200 but no video in 6+ months
(see the RSS section table above for dates): Tiny Cabin Life, Design Diary,
MjrCarnyx - WW2 Metal Detecting, Cream Crew, Dark Poutine, Murder With My
Husband, Bushman Prank, PrankFiles, GiGadgets, True Crime Mysteries, Just
Interrogations.

## Caveats
- Subscriber counts change daily. Re-check a channel before relying on its tier long-term — especially the channels closest to the 500K line: **Jeff Arcuri (488,000)**, **Red Thread Interrogations (450,000** — other sources 421K–449K, may cross 500K soon), **WW2HistoryHunter (404,000)**, **BANG PRANK (465,000)**, **Murder With My Husband was dropped as inactive at 472,000**. **It's A Crime (229,000)** was closest to the old 250K line.
- **Crime Cure (25,200)** and **Daphne's Case Files (39,900)** are rounded figures as published by their sources. Crime Cure was dropped in the merge (fictionalised content) — the rounded figure is kept here for the record.
- **Vetting status (Update 66, 2026-12-03): every channel now listed has been fully vetted** — 181 deep-vetted in the Update 66 pass plus 58 carrying second-merge vetting summaries. See "Deep-vetting pass (Update 66)" below. Do not claim the pre-Update 66 348-channel list was fully vetted; it was not.

## Length filter — multi-select (Update 51, added 2026-12-03)

- The single-select Length dropdown is gone. The homepage feed now has
  multi-select toggle chips: Under 2 min / 2 to 5 / 5 to 10 / 10 to 20 /
  20 min or more / 30 min or more. "Any length" is the default (none
  selected = no length filtering).
- Logic: **OR within length** — a video matches if its known duration
  falls in ANY selected range; **AND** with genre / sub-genre /
  subscriber / search filters. Unknown-duration videos are hidden when
  any range is selected, never guessed. Ranges are [min, max) — exactly
  120 seconds counts as "2 to 5", not "Under 2 min".
- Selected chips are highlighted, with a "Length: N selected" count and a
  "Clear length ✕" button (length only); "Clear filters" resets
  everything. The selection lives in the URL (`?length=120-300,1200-`,
  via replaceState, no reload) so a filtered view is shareable and
  survives a refresh; invalid values in the URL are dropped.
- The matcher is pure functions in `public/app.js` (`lengthMatches`,
  `lengthRangeBounds`, `parseLengthParam`, marked for extraction) and is
  unit-tested in Node (boundaries 0/119/120/300/1800, OR across ranges,
  unknown duration, empty selection, bad URL values) — see test notes
  below. /shorts has no length filter (Shorts there are ≤2 min by
  detection); if one is ever added it must use the same multi-select
  chips + URL state.
- Live-browser chip clicking (visual toggle + re-render) is code-verified
  + unit-tested, not yet clicked in a live desktop browser — Justin to
  confirm by clicking chips on the live site.

## "Short" badge on main-feed cards (Update 52, added 2026-12-03)

- Videos detected as Shorts get a small red "⚡ Short" pill badge in the
  **top-left** corner of the thumbnail on homepage main-feed cards,
  channel-page cards, search-result cards and related-video cards on
  watch pages (all use the shared `videoCard` renderer). Duration badge
  stays bottom-right. NOT shown on the /shorts page itself (redundant).
- Detection reuses the same best-effort rule as /shorts (no duplicated
  logic): the server's `isShort` flag (duration ≤120s at fetch time,
  `#shorts` tag, or `/shorts/` link, computed from the RAW description)
  OR a duration that became known later via live duration updates of
  ≤120s, OR a `/shorts/` link, OR `#shorts` in the title
  (`looksLikeShort()` in `public/app.js`, `SHORTS_MAX_SECONDS = 120`).
  When a duration arrives later and newly qualifies a video, the badge
  is added in place by the 60-second duration refresh, like the duration
  badge. Clicking a badged card still goes to the normal watch page.
- It is a **hint, not a guarantee**: some true Shorts may lack the badge
  when their duration is unknown and untagged (documented in README
  "Shorts"). Live-browser visual check (badge position vs duration
  badge) is for Justin on the live site — code-verified here.

## Suggestions + admin (Updates 47–50, added 2026-12-03, tested locally — see below)

- **Suggest button:** in the top header on every page (lightbulb SVG icon + "Suggest"), opens a modal (not a separate page). Two options: (1) suggest a YouTube channel (name, handle/URL, sub-genre dropdown from the same taxonomy, why it fits); (2) make a comment / general suggestion (text, optional name/email). Submit shows "Thanks — suggestion received". Suggestions are never published publicly and never auto-added.
- **Validation (server-side, `POST /api/suggest`):** channel suggestion needs a name OR a handle/URL; handle/URL must be a YouTube channel URL (`youtube.com/@handle`, `youtube.com/channel/UC…`, `youtube.com/c/…`, `youtube.com/user/…`) or a bare `@handle`; genre, if given, must be in the site taxonomy; comments need a message; email, if given, must look like an email. Length caps on every field. Optional sub-count check: only when `YOUTUBE_API_KEY` is set AND a UC channel ID was given (channels.list, 1 quota unit); otherwise `subs_check` is NULL ("not checked — verify by hand"). A failed lookup never blocks the submission.
- **Spam protection:** honeypot field `website` (filled = fake success, not stored), max 5 accepted suggestions per IP per hour (429 after that), no login.
- **Storage:** Postgres table `suggestions` when `DATABASE_URL` is connected (see `schema.sql`); local `suggestions.json` fallback otherwise (git-ignored, resets on redeploy like votes/durations).
- **Admin page (Update 49):** YES, there is one — part of the same site, same Render URL, no separate service. Route `/admin/suggestions` (file `public/admin.html`). Lists all suggestions newest first with type, channel name/URL, genre, message, date, status (pending / approved / reviewed / rejected), and buttons Mark reviewed / Reject / Back to pending, plus — for channel suggestions only — "Approve — add to channels.json review queue". Approve only marks the suggestion approved; it does NOT edit `channels.json` — approved channels are still added by hand (see README "Add a channel") after checking, including the under-500K rule.
- **Access (Update 50):** password-protected by the `ADMIN_PASSWORD` env var in Render only. The password is NEVER hard-coded in the code, `channels.json`, or README, and must never be committed to GitHub. Login (`POST /api/admin/login`) issues a random 24-hour httpOnly session token; the password itself is never stored in a cookie. The data endpoints (`GET /api/admin/suggestions`, `POST /api/admin/suggestions/:id/status`) return 401 without a session — the page lists nothing until the password is entered. If `ADMIN_PASSWORD` is not set, the page shows "Admin is not set up yet" and is disabled (login returns 503); there is no default password. Set it in Render → service → Environment → add `ADMIN_PASSWORD` → the password you chose → Save → redeploy. The README documents this step without printing the password value, and warns that a short/obvious password is very weak and easily guessed — change it to a longer, unique password later by changing the env var and redeploying (no code change needed).
- **Finding it:** a small "Admin" link in the site **footer** (not the main header, so visitors don't click it by accident) links to `/admin/suggestions`. Exact URL: `https://<your-render-service>.onrender.com/admin/suggestions`.
- **Notifications (Update 48):** list-only in v1 — NO email/Discord is wired in. The code has a clearly-marked TODO in `server.js` (`notifyNewSuggestion()`) where the call will go later, without restructuring. The two future options: (a) Email via free Resend (`RESEND_API_KEY` in Render; would email justinbossert@gmail.com; free tier 3,000/month, 100/day); (b) Discord webhook (`DISCORD_WEBHOOK_URL` in Render; would post to that channel).
- **Setup banner (Updates 28 + 48):** the yellow bar at the top of the site now has TWO expandable items, each auto-hiding once done (driven by `/api/health`: `db`/`dbOk` for the database item, `notificationsConfigured` for the notifications item). 1. Database — Neon / `DATABASE_URL`, hides once Postgres is connected. 2. Suggestion notifications — the Resend/Discord options above, hides once `RESEND_API_KEY` or `DISCORD_WEBHOOK_URL` is set. If both are done, the whole banner disappears. Reminder only, never a gate.

## Per-sub-genre counts + tier breakdown (Update 43 + 44, after the 2026-12-03 research merge)

Target: **≥10 verified channels per sub-genre** (Update 43), spread across
tiers: under 10K / 10–50K / 50–100K / 100–250K / 250–500K (Update 44 — at
least 2 under 10K, 3–4 in the middle, at least 2 in the upper tiers, where
verified channels exist). **Update 62: 10 is a MINIMUM, not a cap** — more
than 10 good, vetted channels in a sub-genre are welcome, and extra
sub-genres may be added if a clear cluster of vetted channels does not fit
an existing one (same vetting, spread, and similar-to rules; add the new
sub-genre to the taxonomy, the Genres panel, the big-creator reference map
with 2–4 verified big creators, and this file).

**This build ships 513 channels across 64 primary sub-genres with at least one channel** — 20 sub-genres
have reached 10+, 44 are still short. That is the honest state after the
Update 67 discovery scrub (2026-12-03): 994 candidates were screened across
11 batches, 274 new fully-vetted channels were added to the 239 from Update 66
(282 gross passes, 8 cross-batch duplicates removed), and no lane was padded
with unverified or over-limit channels to hit 10. Two new sub-genres were
added where a clear vetted cluster existed: tech-ai-education (21 channels,
human-made AI education only — AI slop still rejected) and
tech-electronics-maker (3 channels). The two empty lanes from Update 66 are
filled: music-chill-curation now has 14, travel-walking-tours 12.
Subscriber tiers across the whole list: under 10K: 46, 10K–100K: 201,
100K–500K: 266.


| Sub-genre | Count / 10 | Short | Tier breakdown (<10K / 10–50K / 50–100K / 100–250K / 250–500K) | Channels |
|---|---|---|---|---|
| art-design | 5 | 5 | 0 / 0 / 0 / 3 / 2 | Ahmed Aldoori (313,000), Jake Parker (191,000), Trent Kaniuga (382,000), Chelsea Lang (169,000), Pete Beard (132,000) |
| beauty-fashion | 10 | 0 | 2 / 1 / 6 / 1 / 0 | DIY Cosmetica (8,540), curlytea (9,720), Lauren Lehnen (75,700), Olivia Sangster (87,200), Dr Madiha Bhayani (79,500), Amanda Benko (83,100), Julia Guesmia (68,600), TIFFANY LUMPKIN (85,300), Mallory Osses (44,800), MrsMelissaM (170,000) |
| cars | 12 | 0 | 0 / 1 / 3 / 5 / 3 | Cars with Miles (425,000), The Middle Lane (65,000), Home Built By Jeff (260,000), Soup Classic Motoring (162,000), Puddins Fab Shop (335,000), Alanis King (47,038), Bruce In AUS (107,668), Driven Car Reviews With Tom Voelk (215,016), Fitzee's Fabrications (173,927), Day Off DIY (89,191), HunterDirection (99,499), WheelemVerb (113,918) |
| challenges-entertainment | 2 | 8 | 0 / 0 / 0 / 0 / 2 | Tooleko (485,000), Tucker Doss (344,000) |
| comedy-sketch | 8 | 2 | 0 / 0 / 0 / 4 / 4 | Brian Xu (381,000), FUNNYBROS (428,000), Akilah Obviously (142,000), BlameSociety (244,000), Grouse House (127,000), Kai Lentit (409,000), Michael Spicer (229,000), TXLchris (417,000) |
| cooking-bbq-griddle | 10 | 0 | 0 / 0 / 2 / 3 / 5 | The Hungry Hussey (330,000), Everyday BBQ & Cooking (76,729), The Flat Top King (299,000), The Gallery Backyard BBQ & Griddle (85,600), Smoking Dad BBQ (188,000), Smoke Trails BBQ (169,000), The Dawgfatha's BBQ (203,000), Ballistic BBQ (369,000), T-ROY COOKS (353,000), Smokin' Joe's Pit BBQ (342,000) |
| cooking-home-recipes | 11 | 0 | 0 / 2 / 7 / 1 / 1 | Biryani Queen Fem (64,400), Food with art 3M (42,400), My Formosa Food (29,600), Stir The Pot (85,600), Village Carpathian cuisine (84,800), foodinshi (97,100), Michael's Home Cooking (82,600), Country Boy Cooking with Marshall (94,800), Ellen's Homemade Delights (57,006), Hilah Cooking (453,000), Recipes are Simple (190,976) |
| cooking-outdoor-fire | 3 | 7 | 0 / 1 / 1 / 1 / 0 | Tavakkul Wild Kitchen (92,000), Chef Corso (40,300), Fire to Fork (132,000) |
| cooking-weeknight-budget | 6 | 4 | 0 / 1 / 4 / 0 / 1 | Grocery Dad (44,700), It Doesn't Taste Like Chicken (90,100), Middle Eats (472,000), Well Plated (99,400), Adam Garratt (66,900), The Dinner Lady (50,000) |
| diy-cabin-builds | 3 | 7 | 0 / 0 / 0 / 1 / 2 | Flat Tire Farm - Homesteading Alaska (103,000), KYLES CABIN (338,000), Lumnah Acres (378,000) |
| diy-home | 3 | 7 | 0 / 0 / 0 / 0 / 3 | Builders Blueprint (470,000), DIY Huntress (344,000), Awesome Framers (302,000) |
| documentary | 5 | 5 | 1 / 1 / 0 / 0 / 3 | Disaster Breakdown (263,000), Forgotten Disasters (7,270), GEDEON DOC (15,900), PBS Documentaries (453,000), vpro documentary (373,000) |
| drama | 7 | 3 | 0 / 3 / 0 / 2 / 2 | Julius Grace TV (246,000), MinnieMyra (32,500), Ms. Sade (484,000), Nadia Adelay (107,000), Sarah Wizeman (21,000), KIPARA BRAND (418,000), Onyx Theory Arts (10,900) |
| education | 7 | 3 | 0 / 2 / 1 / 1 / 3 | Helpful Professor Explains! (49,000), Science with Hazel (108,000), The Study Coach - Tom Vorselen (98,800), sapphael (19,893), Art of the Problem (396,000), Michael Penn (357,000), The Bright Side of Mathematics (287,000) |
| film-tv-animation | 6 | 4 | 0 / 0 / 0 / 3 / 3 | Ashleigh Burton (224,000), Bryan Seeker (128,000), Maggie Mae Fish (321,000), In Praise of Shadows (388,000), In Depth Cine (478,000), Ladyknightthebrave (175,000) |
| finance-business | 13 | 0 | 1 / 2 / 4 / 6 / 0 | Robyn Smith (9,820), JP Finance (95,300), Joe Invests (20,900), Marissa Lyda (72,200), Nick True - MappedOutMoney (71,300), Ashley M. Fox (155,000), Joyee Yang (110,000), Budget Girl (101,000), TruFinancials (123,000), TaylorBudgets (78,509), The Humble Penny (113,246), Steph & Den (150,902), Debt Free in 30 (20,980) |
| fitness-health | 10 | 0 | 3 / 0 / 5 / 2 / 0 | BODY FOR DAYS UNIVERSITY (8,440), Advanced Athletics (5,340), Vance Peiffer | GOATA Coach (7,150), Kyle Landi (69,600), Teagan Kirin (75,100), Yoga Flow with Maria (77,900), Ali Spagnola's Fitness Outrageous (68,400), The Unfit Engineer (78,500), ivyworksout (173,000), COACH ALI (124,000) |
| food-review | 13 | 0 | 0 / 3 / 9 / 1 / 0 | Food & Travel with "Danny The Medic" (51,200), Food Review Club (200,000), Greeno Eats (74,200), Ka FoodTrip (98,100), Alin Food Walk (83,200), Alex Mark Travel (81,900), Food Tour (94,200), Food Hunting (57,000), Yaad Life's Good (99,900), theendorsement (94,600), JustFoodReviews (25,400), JRM Mendoza (13,900), Hammy Eats (29,100) |
| gaming-fortnite | 6 | 4 | 0 / 1 / 2 / 3 / 0 | Crafty | LEGO Fortnite (77,900), JCM (144,000), Metaa (103,000), SUJA² (24,100), Evolve Jake (162,000), TobyWanShinobi (85,700) |
| gaming-indie-reviews | 7 | 3 | 0 / 0 / 2 / 1 / 4 | I Dream of Indie Games (64,500), Foekoe (397,000), Indie Game Clinic (56,300), Nitro Rad (378,000), yakkocmn (485,000), Dungeon Chill (278,000), Nookrium (192,000) |
| gaming-variety-retro | 15 | 0 | 0 / 2 / 4 / 4 / 5 | Macho Nacho Productions (451,000), Retro Bird (98,700), TechDweeb (328,000), Hungry Goriya (41,200), ThorHighHeels (162,000), KBash (234,000), SNES Drunk (342,000), Video Game Esoterica (91,000), Retro Pals (18,700), Adam Koralik (129,000), Game Sack (328,000), Just Background Noise (192,000), Sean Seanson (54,100), Austin Eruption (314,000), Basement Brothers (67,400) |
| history-ancient-civilisations | 9 | 1 | 1 / 1 / 0 / 1 / 6 | Maiorianus (147,000), Michael Button (280,000), Dan Davis History (394,000), Ancient Americas (311,000), Byzansimp (5,160), Eastern Roman History (31,600), World of Antiquity (362,000), History for GRANITE (342,000), History with Cy (305,000) |
| history-general | 4 | 6 | 0 / 0 / 0 / 1 / 3 | Brofessor Stein (395,000), History Calling (358,000), The History Chap (276,000), The Welsh Viking (107,000) |
| history-medieval-castles | 3 | 7 | 1 / 0 / 0 / 2 / 0 | Crazy About Castles (5,990), So Chateaux International (152,000), The Beau Chateau (242,000) |
| history-ww2-relic-hunting | 3 | 7 | 0 / 0 / 1 / 1 / 1 | WW2HistoryHunter (404,000), Iron Mike Metaldetecting (122,000), AC-Adventures (82,200) |
| kids | 9 | 1 | 2 / 0 / 0 / 3 / 4 | Asher's Day Virtual Learning for Kids (9,640), Candy Heroes (242,000), Okie School of Adventure (3,850), MEL Science (130,000), Emily Calandrelli (292,000), Brightly Storytime (244,000), Paisley's Corner - Educational Videos for Kids (439,000), Little Science Experiments (475,000), Zebra Nursery Rhymes - Kids Song and Cartoons (490,000) |
| music-celtic-relaxation | 5 | 5 | 1 / 1 / 1 / 2 / 0 | Forest Of Light (58,300), Dan Gibson's Solitudes (137,000), Leyna Robinson-Stone (208,000), Siobhan Owen (3,880), The Gothard Sisters (42,500) |
| music-chill-curation | 14 | 0 | 0 / 2 / 1 / 8 / 3 | Blue Turtle (293,000), Chill Astronaut (34,700), Chilled Sundays (108,000), Dreamhop Music (211,000), Homework Radio (498,000), Little Soul (367,000), Lofi Coffee (93,400), lofi geek (231,000), Mimi Lofi Chill (177,000), Odysseus (233,000), Purrple Cat (193,000), Relax Lofi Life (34,300), Settle (138,000), Yellow Cherry Jam (175,000) |
| music-indie-artist | 17 | 0 | 6 / 3 / 3 / 2 / 3 | Gooseberry (55,500), Shallou (183,000), 97Kickstvr (50,600), Amber Run (416,000), Bug Hunter (82,300), Christopher Bill (285,000), EMiDORA (190), Liang Lawrence (4,750), Max McNown (303,000), Olah Bliss (1,850), rebounder nyc (4,059), SAGE (37,300), Schur (13,900), This Is Lorelei (6,220), Underscores (160,000), Unflirt (18,800), Will Dailey (6,180) |
| music-production | 14 | 0 | 1 / 6 / 4 / 3 / 0 | Orpheus Audio Academy (12,000), Alice Efe (218,000), Analog Princess (61,500), Aye Shark (19,700), CyberAttack (54,200), jabeau (15,600), KXVI (157,000), Loner (77,500), Musformation (114,000), Paradigm (14,600), SMARTBOMB (2,440), Something Physical (33,400), VVundertone (43,000), Trev Barnes (68,264) |
| news | 3 | 7 | 0 / 0 / 0 / 3 / 0 | The News Movement (209,000), Under The Desk News (245,000), Lisa Remillard (147,000) |
| pets-animals | 6 | 4 | 0 / 1 / 0 / 1 / 4 | Life of Sterling Newton (283,000), Girl Talks Fish (277,000), Tazawa Tanks (134,000), Prime Time Aquatics (304,000), KeepingFishSimple (493,000), Glass Box Diaries (45,294) |
| podcast-comedy-conversational | 14 | 0 | 3 / 2 / 2 / 1 / 6 | Punchin' (61,431), Cox n Crendor Podcast (77,700), Fear& (392,000), Friends Keep Secrets (263,000), GOONS Podcast (391,000), Giggly Squad (260,000), Girls Gotta Eat (41,300), Upstairs Neighbors Podcast (111,000), Emergency Intercom (451,000), Out of Character (457,000), What A Time To Be Alive (655), Your Kickstarter Sucks (3,580), Quorators (10,100), E1 (3,410) |
| podcast-comedy-interview | 6 | 4 | 1 / 0 / 1 / 1 / 3 | Handsome Podcast (89,900), AreYouGarbage? Comedy Podcast (297,000), The Romesh Ranganathan Show (280,000), We Might Be Drunk Podcast (255,000), Hollywood Handbook (7,330), Perfect Person (121,000) |
| podcast-gaming-pokemon | 9 | 1 | 5 / 3 / 0 / 0 / 1 | Hidden Power Podcast (18,500), GOCast Podcast (1,280), PKMNcast (264,000), PUCL Podcast (2,580), Shadowless (13,300), Meta Pod (1,500), Incensed! Podcast (1,050), Tag Team Podcast (2,130), Uncommon Energy Podcast (16,600) |
| podcast-interview | 9 | 1 | 2 / 3 / 2 / 2 / 0 | AlchemistCEO Podcast With Dylan Vanas (58,200), Liftoff with Keith Newman (28,200), MMA History Podcast (TM) (10,800), Spinnin Backfist MMA Show (6,200), Cheeky Pint (39,000), Open Residency (114,000), The Peel with Turner Novak (4,850), No Priors (102,000), Sourcery with Molly O'Shea (81,988) |
| podcast-music-interview-collector | 7 | 3 | 4 / 2 / 0 / 0 / 1 | The Vinyl Guide Podcast (13,212), Concert Buddie (9,770), Discogs (49,600), Safe & Sound Texas Audio Excursion (6,500), Vinyl Rewind (269,000), Dead Air Records (1,790), Vinyl Ventures (1,270) |
| podcast-sports-nfl-team-fan | 8 | 2 | 1 / 6 / 0 / 1 / 0 | DolphinsTalk Podcast Network (9,787), Cheesehead TV (140,000), Crown Global Media (38,300), Locked On Cowboys (23,800), Locked On Packers (37,700), Cowboys CanFan (25,000), Blogging the Boys (25,200), The Cowboys Collective (11,400) |
| podcast-stand-up | 6 | 4 | 0 / 2 / 1 / 2 / 1 | Stand-Up On The Spot (186,000), Hot Breath (45,800), Jackie Kashian (10,600), Mike Birbiglia (78,400), Ryan Sickler (267,000), Tuesdays with Stories (105,000) |
| podcast-true-crime | 17 | 0 | 4 / 5 / 3 / 4 / 1 | Black True Crime Podcast (7,400), Clues with Kaelyn Moore (139,000), Crawlspace Podcast (10,900), Crime Weekly (398,000), Generation Why (5,360), Swindled (20,700), True Crime Garage TV (56,100), Crack House Chronicles (3,220), DARKLIVITY (104,908), Body Bags with Joseph Scott Morgan (75,900), Casefile (172,932), Crime and Coffee Couple (12,700), Trace Evidence (120,975), Morbidology (34,111), DEADBUG says (60,890), True Crime Brewery (49,618), Going West (4,249) |
| police-bodycam | 3 | 7 | 0 / 0 / 0 / 0 / 3 | Police Release (272,000), Real Body Cams (406,981), The Crime Atlas (463,205) |
| prank-bushman | 5 | 5 | 0 / 0 / 2 / 2 / 1 | Florida Bushman (277,000), Zamonination1 (197,000), Kusataro (65,100), Alvin Hub (106,000), Dinho Cyprus (58,300) |
| prank-challenge | 1 | 9 | 0 / 0 / 0 / 1 / 0 | KFoltyns Universe (108,000) |
| prank-public | 5 | 5 | 0 / 0 / 1 / 1 / 3 | Blake Bachert (380,000), Mook Spud (387,000), Mr Fester (199,000), Denny-c TV (305,466), Dennis Gang (64,000) |
| science-marine-biology | 4 | 6 | 1 / 1 / 0 / 2 / 0 | SHARK BYTES (185,000), Beyond Jaws Podcast (810), Critter Hunter (25,900), Sharks Happen (112,936) |
| science-space-physics | 8 | 2 | 0 / 4 / 2 / 0 / 2 | The ScienceVerse (19,957), Animated Physics (41,000), ParallaxNick (41,100), Mars Guy (54,000), Space Mog (55,500), Angela Collier (383,000), Astro Kirsten (44,500), Looking Glass Universe (474,000) |
| sports-basketball-1v1 | 3 | 7 | 0 / 1 / 0 / 1 / 1 | 1v1 Thoughts (48,400), B Ellis (114,000), Jlewww (254,000) |
| sports-track-field | 5 | 5 | 0 / 3 / 0 / 2 / 0 | FinnOnTrack (21,700), The Final Leg Track & Field (39,400), Charles Hicks (46,500), The Athlete Special (147,000), Phily Bowden (230,000) |
| stand-up-comedy | 19 | 0 | 1 / 3 / 2 / 8 / 5 | Carl Barron (236,000), Jeff Arcuri (488,000), Amy Annette (75), Anirban Dasgupta (224,000), Ari Shaffir (252,000), Azeem Banatwalla (232,000), Dan Soder (350,000), David Lucas (491,000), Dedrick Flynn (11,100), Hans Kim (70,200), Jeremiah Watkins (230,000), Joe List (116,000), Li Jin Hao (31,500), Prashasti Singh (232,000), Radhika Vaz Comedy (12,200), Sam Morril (421,000), Shamik Chakrabarti (119,000), Yannis Pappas (92,800), Zoltan Kaszas (243,000) |
| tech-ai-education | 21 | 0 | 1 / 2 / 4 / 8 / 6 | Wes Roth (337,000), Sabrina Ramonov (466,000), David Ondrej (428,000), Ryan Doser (43,600), Riley Brown (318,000), Sam Witteveen (145,000), AI Jason (236,000), Cole Medin (234,000), Mervin Praison (82,500), bycloud (240,000), Nate B Jones (329,000), Luis Serrano Academy (198,000), ritvikmath (215,000), Julia Turc (86,900), Sebastian Raschka (103,000), Umar Jamil (93,800), MattVidPro (305,000), IndyDevDan (155,000), Armin Ronacher (11,000), Token Chaser (7,890), Matt Maher (67,400) |
| tech-electronics-maker | 3 | 7 | 0 / 0 / 1 / 1 / 1 | Phil's Lab (250,209), w2aew (234,403), FesZ Electronics (92,490) |
| tech-gadgets | 8 | 2 | 0 / 1 / 1 / 3 / 3 | Gadget Gig (438,000), SmartWatch Ticks (167,000), Our Own Devices (135,000), Reject Convenience (283,000), Blackbird Tech (38,500), Cathode Ray Dude (234,000), NorthridgeFix (493,000), Iceberg Tech (96,599) |
| travel-europe-city-guides | 14 | 0 | 0 / 2 / 3 / 4 / 5 | Destination Well Known (91,990), In the Mood for Life (24,800), Lifestyle Hal (202,000), Love and London (372,000), Memory Seekers (226,000), the tour guy (171,000), Jay Swanson (118,000), Les Frenchies (485,000), Real Prague Guides (70,037), Spain Revealed (323,000), Samuel and Audrey - Travel and Food Videos (438,015), Clan Broonford (25,213), Patrick Guide Barcelona (59,000), Suitcase Monkey (396,000) |
| travel-malta-guides | 3 | 7 | 1 / 1 / 0 / 1 / 0 | Alex in Malta (150,000), Englishman in Malta (16,456), Travel Malta (4,430) |
| travel-vlog | 13 | 0 | 0 / 3 / 8 / 2 / 0 | A Tiny Nomad (62,100), Callum Abroad (119,000), Deanna Leigh (69,500), Fly Man Yann (38,200), HongisBored (81,100), KSquared (58,100), One Pack Wanderers (110,000), Sanur Diaries (28,400), Sarah Berkowitz (81,100), Tanner (75,800), The Narrowboat Pirate (77,700), Wanderer Writam (81,900), Yorkshire Lee (45,800) |
| travel-walking-tours | 12 | 0 | 0 / 2 / 1 / 2 / 7 | Watched Walker (372,922), Wanna Walk (339,157), A French Frye in Paris (15,000), 4K Urban Life (359,000), Wind Walk Travel Videos (239,889), City Walks (63,441), ActionKid (452,066), LONDON CITY WALK (248,203), World Wanderings: 4K Walking Tours (261,326), Joolz Guides - London History Walks - Travel Films (332,340), Sanpo Stroll (41,800), BookingHunterTV (275,846) |
| true-crime-behavioural-analysis | 10 | 0 | 1 / 0 / 2 / 3 / 4 | Crime Analyst (60,000), Behind Criminal Minds (191,000), Hidden True Crime (388,000), Police Science Dr (2,030), Profiling Evil (262,000), Scott Rouse (245,000), True Crime Rocket Science (313,128), Profiling with Pat Brown (93,443), Emma Kenny (408,489), Deception Detective (215,966) |
| true-crime-contemporary-reporting | 2 | 8 | 0 / 0 / 1 / 1 / 0 | TRUE CRIME Loser (122,000), Justice With Matt Johnson (61,300) |
| true-crime-documentary | 5 | 5 | 0 / 0 / 3 / 2 / 0 | Ample Originals (51,600), Unmasked True Crime (137,000), Evil Among Us (96,566), BRATTERSTEIN (72,129), Georgia Marie (224,716) |
| true-crime-interrogation | 5 | 5 | 0 / 1 / 1 / 2 / 1 | Bloodline Interrogations (40,100), Red Thread Interrogations (450,000), Solved Files - Interrogations (52,200), The Crime Seen (160,000), They CAUGHT me (108,000) |
| true-crime-long-form-investigation | 8 | 2 | 0 / 1 / 1 / 4 / 2 | True Crime with the Sarge (27,399), Cold Case Detective (395,000), The Interview Room (304,000), KyotoRobato (220,957), Derrick Levasseur (151,361), They Got Away With Murder (78,700), Mysterious WV (103,367), Gavin Fish (148,907) |
| true-crime-long-form-legal | 5 | 5 | 0 / 3 / 0 / 1 / 1 | MK True Crime (102,000), Matt Orchard - Crime and Society (300,000), Potentially Criminal (27,100), The Prosecutors (35,466), Yellow Cottage Tales (10,133) |
| true-crime-missing-persons | 9 | 1 | 0 / 2 / 1 / 3 / 3 | Daphne's Case Files (39,900), Black Girl Gone: A True Crime Podcast (186,000), Locations Unknown (13,900), Missing Persons Mysteries With Steve Stockton (325,000), Dark Curiosities (264,992), Rusty West (89,141), LordanARTS (185,985), Gabulosis (197,979), The Missing Enigma (387,153) |
| vlog | 17 | 0 | 2 / 8 / 3 / 2 / 2 | Delidiary (56,300), What The Vlog (70,700), A Van Called Dignity (2,720), Grateful Daughter (6,600), Abie (14,700), trin (17,300), Stilly Boys (18,900), WTFISACAMM (20,800), lifewithshennyii (21,100), Loud & Yass | life in my 20s (22,200), Latavia (27,000), kiara miaw (34,300), Eves Life (93,800), pluto (116,000), steyeuh (245,000), Rykky (362,000), Tanita Giu (427,000) |

## Ad-slot coverage (Updates 33–35)

At least one AdSense **placeholder** slot per page type (no live AdSense
code in v1). Placement is tasteful: no pop-ups, no sticky/floating ads,
no auto-play video ads, no ads over the player or its controls, no ad
before the first 10 videos, max ~2 slots per page.

| Page type | Slots (data-ad-slot) | Notes |
|---|---|---|
| Homepage (main feed) | `global-top-banner` (top banner) + `global-sidebar` (sidebar) + in-feed ad card `in-feed` after every 10 videos | In-feed card is the exact same size/block as a video card, labelled "Ad", inserted after video 10, 20, 30…; ad cards never count toward the 10; no trailing ad after the last video |
| Channel / creator page | `global-top-banner` + `global-sidebar` + in-feed `in-feed` after every 10 videos | Same in-feed rule as the homepage feed |
| Watch page | `global-top-banner` + `global-sidebar` | Never over the player or its controls |
| Search results page | `global-top-banner` + `global-sidebar` | Same shared header/sidebar slots (single-page app — one page shell, views swap inside it) |
| About page | `global-top-banner` + `global-sidebar` | Same shared shell |
| /shorts page | `global-top-banner` + `global-sidebar` | One tasteful slot; never over the player. No in-feed ad inside the vertical player feed |
| Admin page (`/admin/suggestions`) | none (private page, not a visitor page) | No ads on the admin page by design |

In-feed insertion is unit-tested (see "Test results"): 9 videos → no ad;
10 → no ad; 11 → 1 ad after video 10; 25 → ads after 10 and 20 only;
30 → ads after 10 and 20 only (no trailing ad).

## /shorts (Updates 36–41)

- Route `/shorts`, linked from the header ("Shorts"). Main feed stays
  mixed (Shorts + long-form together, newest first); /shorts is an extra
  view, not a split of the main feed.
- Player: full-screen vertical 9:16, scroll-snap (`scroll-snap-type: y
  mandatory`), swipe / mouse wheel (one Short per wheel step, 600 ms
  debounce) / arrow keys / on-screen up-down buttons, auto-advance on end
  (by known duration + 1s; unknown duration = no auto-advance), channel +
  title + date + thumbs up/down + % liked on the side, click channel to
  go to the channel page.
- **Detection (best-effort, documented on the page and in README):** a
  video counts as a Short if duration is known and ≤ 120 seconds
  (`SHORTS_MAX_SECONDS = 120`, single constant), OR title/description
  contains `#shorts`, OR its RSS link is a `/shorts/` URL. Unknown-duration
  videos are excluded unless tagged/linked. RSS has no isShort field, so
  some true Shorts are missed and some short horizontal clips may appear.
- **Genre filter (Update 40):** same specific sub-genre taxonomy as the
  main feed, in the Genres panel; default All genres; changing genre
  resets the player to the first unseen Short in that genre; state in the
  URL (`/shorts?genre=…`, comma list for multi-select); no unseen Shorts
  in a genre → friendly end state ("You've seen all the [genre] Shorts
  for now") with Replay seen / Reset seen / All genres.
- **Seen tracking (Updates 38–39):** Shorts watched ≥ ~3 seconds or
  played to the end are marked seen (cookie + hashed IP identity, same
  no-account system as voting; Postgres when connected, localStorage +
  server in-memory fallback otherwise, re-synced on each /shorts visit).
  /shorts **excludes seen Shorts by default, across sessions**. When all
  Shorts are seen: end state "You've seen all the Shorts for now — new
  ones will show up as creators upload" with "Replay seen Shorts" and
  "Reset seen list" buttons, plus a manual Reset seen list control.
  **Seen-exclusion applies ONLY to /shorts** — seen Shorts stay fully
  visible on the main feed, channel pages, search and watch pages.
  Shared-Wi-Fi trade-off (same household/IP may share a seen list) is
  noted in README, same as votes.

## Logo (Updates 45–46)

- Header on every page: "SmallTube" wordmark (links home) + a small inline
  SVG red retro TV icon (rounded red TV, antennae, screen with white play
  triangle, two yellow knobs, shine bar, feet). Same icon is the site
  favicon (data-URI SVG). Original design — not YouTube's logo/trademark.
- The TV icon is deliberately **undersized — same height as the wordmark
  text (22px in the header)**, playing on "small tube". Slightly larger
  flat copies only in the footer (36px) and About page (44px).

## Clean filter UI — toolbar + panels (Updates 53, 57, 58)

- Homepage toolbar (under header/search) is a single clean row: Search
  box, **Genres** button, **Filters** button, Sort dropdown
  (Newest / Top Rated). Nothing else permanently visible.
- **Genres** button opens a panel listing all sub-genres as multi-select
  checkboxes with counts, grouped under their broad genre (alphabetical),
  plus All / Clear. Selected genres show as a count on the button
  ("Genres (2)"). Panel search box at the top (placeholder "Search
  genres…", auto-focused on desktop only): live, case-insensitive,
  partial matches; selected genres stay visible even if they don't match
  the search text; "No genres match" state with a Clear search button;
  search text clears on panel close. Same pattern on the /shorts Genres
  panel.
- **Filters** button opens a panel with subscriber-count ranges
  (multi-select) and length ranges (multi-select, Update 51). Selected
  filters show as a count on the button ("Filters (3)").
- Both panels close on Done / outside click / Esc, and have a Clear
  button. Active selections are summarised only on the two buttons, not
  as a wall of chips. Mobile: buttons stack, panels become full-width
  sheets, no horizontal overflow. The panel handles 30+ entries grouped
  + searchable (Update 57).
- Channel pages get NO filter buttons: a channel page shows one channel
  only, so genre/subs filters have nothing to filter — confirm with
  Justin whether that reading is right.
- Feed genre/subs selections stay in-memory (only length is in the URL,
  per Update 51); /shorts genre/subs stay in the URL as comma lists.

## Quality vetting (Update 60) + Reddit discovery (Update 61) — status after the merge

> **Superseded by the Update 66 deep-vetting pass below (2026-12-03).** The "not fully vetted" status described in this section no longer applies to the channels still listed: 109 of them were dropped and the rest are now fully vetted. This section is kept as the historical record of the pre-pass state.

- **Fully vetted (Update 60 standard — 2–3 recent videos watched, activity /
  engagement checked, real positive word-of-mouth found):** the 40 channels
  from the Reddit-discovery agent (prank + travel + food-cooking,
  253c4be6), each with `discovered_via` recorded in the merge working
  files; and the 12 channels vetted in the 046ec41d pass (podcasts 6 +
  prank 6 — full detail in the agent report; 7 fails from that pass and
  the other two vetting passes are listed under "Rejected in the research
  merge" above).
- **Verified for subs / UC ID / RSS + content fit / activity, but NOT fully
  vetted to the Update 60 standard:** all other merged wave-agent channels
  (the ~220 channels from the genre research waves). Their sub counts were
  verified live, their UC IDs confirmed, their RSS feeds curl-verified
  271/271, and their content fit + upload activity checked — but the
  watch-2–3-videos + Reddit-praise step was not done for each one. **Do
  not claim these as fully vetted.** A dedicated vetting pass is still
  needed before any of them is featured prominently, and any channel that
  fails it gets dropped. The 11 inactive drops above came from the RSS
  activity check, which is one vetting input.
- **Discovery source (Update 61):** the Reddit-discovery agent's 40
  channels record where each was found (Reddit thread / community /
  similar-channels page / list) in the merge working files. The wave-agent
  channels were found by keyword / directory search, not community
  threads — their discovery source is the research agent ID, not a
  Reddit thread.
- **Activity screen (2026-12-03, RSS latest-video dates):** 11 merged
  candidates had no video in 6+ months and were dropped (see RSS section).
  Of the 286 kept, 3 have their latest video in June 2026 (inside the
  window, kept): 4TECH - Gadgets & Inventions (2026-06-10), Don't Talk TV
  (2026-06-07), Behind Criminal Minds (2026-06-26). All other kept
  channels uploaded July 2026 or later; 232 of 271 new feeds had their
  latest video in Nov–Dec 2026.

## Kids (Update 56) — COPPA / made-for-kids note

- Kids is its own distinct sub-genre with its own filter, big-creator
  references, and the same 10-creator target. Only clearly family-friendly
  / made-for-kids channels — no mature, scary, or inappropriate content,
  even if popular with kids. Verify content suitability before adding.
- Kids content has stricter rules (YouTube "made for kids", COPPA, no
  personalised ads / no comments on such videos). SmallTube must not
  collect personal data from kids pages beyond the site-wide no-account
  voting system, and the AdSense placeholder note must flag that kids
  pages need extra care before any ads are enabled there. Do not build
  any kids-specific data collection.
- **4 kids channels in this build** (shortfall 6): Asher's Day Virtual
  Learning for Kids, Candy Heroes, Gigglestories - Nursery Rhymes and
  Kids Songs, Nursery Rhymes and Kids Songs For Little Learners. Note:
  Asher's Day has not uploaded in about three years — its evergreen back
  catalogue is included, but it is flagged here as inactive-by-uploads
  (kept, not dropped, because the back catalogue is the content; re-check
  before featuring). A second Reddit-discovery agent (kids + food-review
  + vlog) was still outstanding when this zip was frozen — its results
  will add to this lane in the next merge.

## Test results (Update 59 — thorough test pass, 2026-12-03)

Local tests (npm install, `node server.js`, curl + jsdom + unit tests).
**Live desktop-browser checks are still open** (see "Not tested" below) —
this subagent has no live browser.

### Unit tests — all passed
- `/tmp/test_length51.js` — length matcher + looksLikeShort: **36 passed, 0 failed**.
- `/tmp/test_toolbar53.js` — length matcher + looksLikeShort + groupSubGenres: **17 passed, 0 failed** (after fixing the groupSubGenres one-home bug the test found: a sub-genre originally appeared under two broad genres).
- `/tmp/test_server_pure.js` — wilsonScore + insertInFeedAds extracted from the shipped files: **11 passed, 0 failed**. Wilson: 200 votes at 92% beats 2 votes at 100%; 0 votes = 0; all-down = 0; more votes at the same ratio ranks higher. In-feed ads: 9 videos → no ad; 10 → no ad; 11 → 1 ad after video 10; 25 → ads after 10 and 20 only; 30 → ads after 10 and 20 only (no trailing ad); ad card labelled "Ad", `data-ad-slot="in-feed"`.

### jsdom DOM test — passed
- `/tmp/test_dom53.js` — real `index.html` + `app.js` in jsdom: **58 passed, 0 failed**. Covers panel open/close, genre search live filtering ("crime" → 2 rows, "zzz" → no-match state, clear search), multi-select genres + button counts, group checkbox, Clear, Esc close, outside-click close, subs multi-select, length multi-select OR logic (2–5 + 20+ together) + URL state, Top Rated sort, Clear-all, live search suggestions + results page, channel page (name, similar-to, videos), watch page (embed, similar-to, related), suggest modal open/close, /shorts URL state (multi-genre `?genre=a,b&subs=`, client-side filtering, fetch omits genre when multi, passes maxSubs=max of set).

### RSS live test — passed
- `/tmp/test_rss59.sh` — all 33 channels' RSS feeds fetched by curl 1 sec apart: **33/33 HTTP 200 with entries, 0 bad** (log `/tmp/rss59.log`). Re-checked during this test pass; same result as the first check.

### File-mode boot (PORT 3110, ADMIN_PASSWORD=<redacted>, no DATABASE_URL) — passed
- Health: 33 channels, 469 videos cached, lastPollOk 33, db=local-files, notificationsConfigured=false, adminEnabled=true. WebSub subscribes returned HTTP 202.
- Pages: `/` 200, `/shorts` 200, `/about` 200, `/search?q=crime` 200, `/admin/suggestions` 200, `/watch/<id>` 200, `/channel/<id>` 200, `/nonexistent` 404. Static: `/style.css` 200 (15,059 bytes), `/app.js` 200 (61,506 bytes).
- Homepage HTML contains genresBtn, filtersBtn, sortSelect, genresPanel, genreSearch, filtersPanel, lengthChips, suggestBtn, dbBanner, dbBannerDb, dbBannerNotify, `data-ad-slot="global-top-banner"`, `data-ad-slot="global-sidebar"`.
- `/api/videos`: 469 videos, newest-first order verified, isShort 111, with duration 0 (no API key — expected), descriptionSource rss 450 / channel_blurb 19.
- `/api/shorts`: total 111, totalAll 111, seenCount 0; genre prank-public total 12.
- Search "crime": 9 channels, 50 videos; nonsense query: 0/0.
- `/api/durations` (no key): `{}`. `/api/ratings/top?kind=video`: `[]` (correct — no item has 10+ votes yet).

### Vote flow (file mode, PORT 3110) — passed, behaviour matches spec
- Vote up on a video → up 1, down 0, total 1, pct null, display false, wilson 0.2065, userVote up.
- Tapping up again (same IP+cookie) → up 0, down 0, total 0 — designed "tap again removes your vote" (Update 11), NOT a double-count bug.
- **Direct change up → down on a fresh video → up 0, down 1, total stays 1** — change replaces, no double count, no 1-hour block on the first change.
- Changing again within the hour after a change → error "this IP changed its vote on this item recently — wait an hour before voting on it again" — the 1-hour cooldown after a change (Update 13), as designed.
- Channel vote up → up 1. `/api/ratings` read-back confirms stored state.

### Suggest flow (file mode, PORT 3110) — passed
- Valid channel suggestion 200; bad URL 400 with the handle/URL error; honeypot 200 but NOT stored (admin list count confirms); comment suggestions filled the 5/hour cap (5 stored) and the next got 429 "too many suggestions from this address — max 5 per hour". Note: a comment with genre "vlog" returned 200 — genre validation applies to channel suggestions only; comments accept any genre (by design — comments don't use the genre field).

### Admin flow (file mode, PORT 3110) — passed
- Unauthenticated list 401; wrong-password login 401; correct login (test password, redacted) 200 + cookie; list showed 5; Approve on one suggestion 200 → status approved; invalid id/status 404; logout 200 → list 401 again.

### WebSub (PORT 3114, WEB_SUB_SECRET=test-secret-123) — passed
- GET verify with hub.mode=subscribe + hub.challenge=test123 returned the challenge with 200.
- Unsigned POST → 200 (answered fast by design) but the notification was **dropped**: log shows "[websub] bad signature, dropping notification", no refresh triggered.
- Correctly signed POST (HMAC-SHA1) → processed: "[websub] notification for channel UCtMhlwHvrslycw925zoA_7w", websubEvents: 1.
- Startup subscribe to Google's hub returned HTTP 202 for channels (e.g. Mook Spud, CT Gaming). Lease renewal every 3 days is in the code path (same subscribe call).
- Note: with **no** WEB_SUB_SECRET set, the signature check is skipped by design (the server still runs, per README). Set WEB_SUB_SECRET in Render so pushes are verified.

### Seen flow (file mode, PORT 3110) — passed
- Mark a Short seen → `/api/shorts` total 111 → 110, seenCount 1, marked video gone.
- `includeSeen=1` → total 111, marked video back (Replay mode).
- Same video still present in `/api/videos` (main feed unaffected).
- Reset → total 111, seenCount 0.
- Shorts genre filter server-side: `?genre=true-crime-missing-persons` → 1; `?genre=Documentary` (broad) → 3.

### Postgres-mode boot (PORT 3111, local Postgres, DATABASE_URL set) — passed
- Health: db=postgres, dbOk=true, 33 channels, 469 videos; log "[db] Postgres connected…"; 469 rows in the `videos` table.
- Vote + suggestion written in Postgres mode (1 vote row, 1 suggestion row).
- **Restart persistence:** killed and relaunched the server; health still db=postgres, 469 videos; log "[db] loaded 469 videos from Postgres" and "[db] loaded 1 rated items from Postgres"; the vote survived restart (up 1) and the suggestion survived restart ("PG persistence test" in the admin list).
- Banner hides in Postgres mode (db=postgres → DB item gone).

### Bad DATABASE_URL boot (PORT 3112, unreachable host) — passed
- Health: db=local-files, dbOk=false, dbError present; log "[db] Postgres unavailable, falling back to local files (site still fully works)"; server still serves (214 videos mid-poll). Fallback works, banner shows with the error line.

### Admin-disabled boot (PORT 3113, no ADMIN_PASSWORD) — passed
- Health adminEnabled=false; login 503; list 401; page shows "Admin is not set up yet".
- Grep of the shipped source confirms no admin password value appears in code/README/channels.json (0 hits).

### Channel-watcher test (file mode, PORT 3110) — passed
- Removed CT Gaming from `channels.json` → server logged "[channels] removed from channels.json: CT Gaming", health channels 32.
- Re-added it → log "[channels] new channel in channels.json: CT Gaming — fetching its last 15 videos right away" and "[channels] CT Gaming: 1 videos populated"; its video present in `/api/videos` again. `channels.json` restored exactly (diff clean).

### Backfill script — passed (after one fix)
- No DATABASE_URL → clean error, exit 2.
- Fake YOUTUBE_API_KEY + DATABASE_URL → first run **hung until the 30s timeout** (bare `fetch` with no timeout in `backfill.js`). **Fixed:** added a 15s AbortController timeout to `api()` so a stalled call fails fast with a clear message. Re-tested: fake key → HTTP 400 "API key not valid. Please pass a valid API key.", caught per-channel, "0 videos backfilled", exit 0, no crash, no data written. A full backfill with a real key was NOT tested (no real key available) — see "Not tested".

### Ad-slot coverage — passed (code + served HTML)
- Served homepage contains `data-ad-slot="global-top-banner"` and `data-ad-slot="global-sidebar"`; in-feed ad insertion unit-tested (see above); `/shorts` uses the same shared slots, never over the player. See the coverage table above.

### Mobile layout — code-checked only (not live-tested)
- CSS has `@media(max-width:640px)` and `@media(max-width:900px)` rules; toolbar uses flex-wrap; filter panel max-height 75vh with internal scroll; genre-search input is full-width (`flex-basis:100%`) inside the panel head. No fixed widths that would overflow on small screens were found by inspection. **Live small-screen check is still open** (see below).

## Graduated channels (Update 63 — FINAL rule, built + tested 2026-12-03)

- A channel added under 500K that later crosses 500K is NOT removed, no
  alumni page. It gets a gold `🎓 Graduated` pill (`.grad-badge` in
  `style.css`) next to the sub count on channel cards, video cards,
  channel pages, watch pages and search results, with the month it
  graduated ("Graduated Dec 2026", from `graduated_at` "YYYY-MM" in
  `channels.json`).
- Feed ordering (final rule, supersedes the earlier "excluded from main
  feed" wording): main feed = all non-graduated videos newest-first,
  then graduated videos newest-first at the very bottom, with badge.
  Implemented server-side in `sortedVideos()`; the Graduated filter
  (`?graduated=1`) returns only graduated videos.
- Searchable: graduated channels are found by normal search
  (name/handle/genre/similar-to) with the badge; channel/watch pages stay
  visitable. Graduation is one-way (no un-flip on a dip below 500K; the
  stored sub count is still refreshed on each check).
- Detection: `checkGraduation()` re-checks subscriber counts via the
  YouTube Data API (`channels.list`, batched 50, 1 quota unit/call) on
  every manual Refresh (`POST /api/refresh`) and once a day; it flips at
  500K+, records `graduated_at`, and persists `channels.json`. Without
  `YOUTUBE_API_KEY` the check logs "skipped" and graduation is marked by
  hand in `channels.json`. Channels over 500K at add time are still
  rejected outright. `GET /api/health` reports a `graduated` count.
- `YT_API_BASE` env var (default `https://www.googleapis.com/youtube/v3`)
  overrides the API base for both the graduation check and the duration
  `videos.list` path, so both can be tested against a mock server.

## Infinite scroll — chunked loading (Update 64, built + tested 2026-12-03)

- Server API paginated: `/api/videos`, `/api/search` (videos),
  `/api/shorts` all accept `?limit=` (default 30 for videos/search, 50
  for shorts; max 100) and `?offset=` and return `total`, `offset`,
  `limit`, `hasMore`. **Breaking change vs the earlier build:**
  `/api/videos` default was limit 100 / max 500, now 30 / 100;
  `/api/shorts` was 200 / 500, now 50 / 100.
- Frontend loads an initial chunk of 30 cards, then the next chunk
  automatically via IntersectionObserver (600px rootMargin) on sentinel
  elements (`#feedSentinel`, `#channelsSentinel`, `#channelSentinel`,
  `#searchSentinel`), with a spinner (`#feedLoading` etc.) and an end
  state ("You're caught up…"). Thumbnails use `loading="lazy"`; embedded
  players are never preloaded. Filters/search/sort reset pagination to
  page 1; infinite scroll respects the current filters, including
  Graduated videos at the very end. Shorts load 50 at a time and append
  in place (`insertAdjacentHTML`) so scroll position is never lost.
- **Bug fixed during this test pass:** `/api/refresh` chained the
  graduation check *after* the duration fallback, so a graduation check
  could wait minutes behind the 2s-per-video page-parse fallback. The
  check now runs in parallel with the duration fetch after the poll.
  **Second fix:** `fetchDurationsApi` hard-coded the Google API URL while
  the graduation check used `YT_API_BASE`; both now use the env base.
  **Third fix:** `applySubscriberCounts` only updated the stored sub
  count for newly-flipped channels; it now refreshes the stored count for
  every channel with a fresh reading (graduation flag stays one-way).

## Duplicate channel suggestions (Update 65, built + tested 2026-12-03)

- Dedupe key: normalised channel identity — UC channel ID from the URL
  (`uc:<id>`), else normalised handle (`handle:<lower>`), else normalised
  name (`name:<normalised>`) — PLUS the submitter (cookie hash + IP
  hash, same no-account system as voting; raw IPs never stored).
- Pre-check in `POST /api/suggest` (before rate-limit): already-listed
  channel → 409 "This channel is already on SmallTube — …"; duplicate
  from the same person → 409 "You've already suggested this channel —
  thanks! Justin will review it." No second row is created. Different
  people CAN suggest the same channel. Comment-type suggestions are not
  deduped.
- **Name-fallback fix found in testing:** a handle suggestion followed by
  a name-only suggestion of the same channel produced two different keys
  and slipped through. The pre-check (and the file-fallback dedupe in
  `saveSuggestion`) now also compares the normalised channel NAME for the
  same submitter, so a handle→name repeat is blocked too.
- Postgres: partial unique index `suggestions_channel_person_idx` on
  `(channel_key, ip_hash) WHERE channel_key IS NOT NULL AND status <>
  'rejected'` (rejected suggestions may be re-suggested); a 23505
  violation returns `{ duplicate: true }` → same 409. `suggestions`
  table gained `channel_key` and `cookie_hash` columns (+ migration
  `ALTER TABLE … ADD COLUMN IF NOT EXISTS`). File fallback: same check
  against `suggestions.json` while the server is up.

## Test results — Updates 63/64/65 (2026-12-03, scratch servers)

Scratch copies of `src/` in `/tmp/grad-test` (3 real channels, one —
Glow Ashley — pre-marked `graduated: true, graduated_at: "2026-12",
subscribers: 512000`) and `/tmp/grad-flip` (2 real channels, one at
499,000 subs), plus a mock YouTube API server on `localhost:3139`
(`YOUTUBE_API_BASE=http://localhost:3139/youtube/v3`,
`YOUTUBE_API_KEY=test-key`, mock returns subscriber counts and
`contentDetails` durations). All boots used `ADMIN_PASSWORD=<redacted>`
(local test value, never in the zip).

### Graduated + pagination API (grad-test, PORT 3130) — all passed
- `/api/videos?limit=100`: 45 videos total; graduated videos occupy
  positions 30–44 (the very end), non-graduated newest-first, graduated
  newest-first within their section.
- `/api/videos?graduated=1`: 15 videos, all Glow Ashley.
- Pagination: pages limit 10 / offset 0, 10, 40 → 10 + 10 + 5 videos, no
  ID overlap between pages, `hasMore` true → false, `total` 45.
- Server genre filter: `?genres=beauty-fashion` → 15 videos.
- `/api/search?q=glow` finds the graduated channel with
  `graduated: true`. `/api/video/:id` returns video + channel.
  `/api/channels` carries `graduated`, `graduated_at: "2026-12"`,
  `subscribers: 512000`. `/api/health` reports `graduated: 1`.
- `/api/shorts?limit=5&offset=0/5`: 28 total, 5 + 5 videos, `hasMore`
  true (field is `videos`, not `shorts`).

### Graduation flip — mock API (grad-flip, PORT 3131) — all passed
- Mock returns 510,000 for "A Van Called Dignity" (was 499,000):
  after `POST /api/refresh`, `channels.json` shows `graduated: true`,
  `graduated_at: "2026-12"`, `subscribers: 510000`. (First attempt
  exposed the chaining bug above — the check waited behind the duration
  fallback; after the fix the flip lands promptly.)
- No-un-flip: mock then returns 490,000, refresh again → still
  `graduated: true`, `graduated_at` unchanged, stored count updated to
  490,000 (one-way flag, current count).
- No-key path: on the grad-test server (no `YOUTUBE_API_KEY`), refresh
  logs "[graduated] no YOUTUBE_API_KEY — automatic graduation check
  skipped (mark graduated by hand in channels.json if needed)" and
  nothing flips.

### Durations via mock API (grad-flip) — passed
- With `durations.json` deleted and the mock returning `PT3M21S` for
  every video: startup fetch logs "API path done, 30 durations found, 0
  still missing"; all 30 cached with `source: 'api'`, 201s. (Before the
  `YT_API_BASE` fix, the duration path hit the real Google API and got
  HTTP 400 with the test key, then fell back to page parse — real
  durations 29s, 99s, 24s, 13s, 6s were still recovered by the fallback.)

### Suggestion dedupe (grad-test, file mode, PORT 3130) — all passed
- Same channel twice, same cookie jar + IP → 2nd is 409 "You've already
  suggested this channel — thanks! Justin will review it.", one row.
- Same channel, different IP (X-Forwarded-For) + fresh cookie → 200,
  second row (different person allowed). Total: 2 rows for 2 people.
- Same channel by name only after a handle suggestion, same person →
  409 after the name-fallback fix (was 200 before the fix).
- Already-listed channel (Glow Ashley, by handle and by UC URL) → 409
  "This channel is already on SmallTube — …".
- Comment-type suggestions submitted twice by the same person → both
  200 (not deduped, as designed).
- Admin login with the test password works (`{"ok":true}`).

### Homepage / assets (grad-test) — passed
- `/` 200, `/app.js` 200, `/style.css` 200; served HTML contains
  `graduatedOnly`, `feedSentinel`, `feedLoading`, `feedEnd`.

### Full-zip smoke test (rebuilt zip, /tmp/smoke4, PORT 3132) — passed
- Fresh extract of `smalltube-render.zip`, `npm install`, boot with
  `ADMIN_PASSWORD=<redacted>` (local test value): homepage 200,
  `/shorts` 200, `/admin/suggestions` 200 (login form; the API list
  still requires the password — 401 unauthenticated, verified earlier).
- Startup poll: **348/348 channels OK, 5,206 videos cached** (max would
  be 348 × 15 = 5,220; 14 fewer — a few channels return fewer than 15
  entries or a transient fetch miss, normal RSS variance). The staggered
  startup poll takes ~6 minutes for 348 channels (1s apart); the site
  serves pages while it runs.
- Pagination on the full dataset: first page 30 videos / total 5,206 /
  `hasMore` true; last page (offset 5190) 16 videos / `hasMore` false.
- Search: `q=true crime` → 20 channels, 5 videos on the page,
  `totalVideos` 344.

### NOT live-tested (same as before)
- Browser scroll behaviour: IntersectionObserver firing, no duplicate
  loads, scroll position kept on filter change, spinner/end-state visuals,
  Graduated checkbox clicking, `.grad-badge` visuals — a generic subagent
  has no live browser. API + code checks above cover the logic; Justin
  (or the parent agent's browser task) should scroll the live site.
- Durations with a **real** YouTube API key: the API path was verified
  against the mock only; a real key is still untested.
- Neon specifically: still local Postgres 16 only (see below).

## Known limitations / items NOT tested and why

- **Live desktop-browser checks (needs a real browser — this subagent has none):** /shorts mouse-wheel behaviour (one Short per wheel step, snap), Suggest modal clicking, length-chip clicking, Short badge visuals, Update 53 panel interactions by mouse, mobile layout on a real small screen, and now also infinite-scroll behaviour (IntersectionObserver firing, spinner/end-state visuals, Graduated checkbox clicking, `.grad-badge` visuals). Code + jsdom tests cover the logic; Justin (or the parent agent's browser task) should click through these on the live site.
- **Durations with a real YouTube API key:** no key was available, so the API-key path (`videos.list` batches) was verified against a mock YouTube API server (see "Durations via mock API" above), not against Google. The watch-page fallback parse was exercised live (real durations recovered). Badges update in place via the 60-second refresh (code + jsdom).
- **Backfill with a real key:** not tested (no real key). Fake-key failure path tested and fixed (see above).
- **Neon specifically:** Postgres was tested against a local Postgres 16 cluster, not against Neon itself. The connection path is identical (standard `pg` connection string, SSL when `sslmode=require` or `neon.tech` is in the string), but Justin's own Neon setup is untested until he does it.
- **Vetting (Update 60) is now complete (Update 66, 2026-12-03):** the dedicated vetting pass ran over all 290 channels that lacked an auditable per-channel vetting record, plus re-checks of Glow Ashley and Paycheck To Portfolio. 181 passed, 109 were dropped (see "Deep-vetting pass (Update 66)"). The pre-pass claim of "52 fully vetted" could not be audited — VERIFICATION.md never named those 52 individually — so it is not repeated as fact.
- **Research merge — 2 agents still outstanding:** beauty/fitness/finance channels (f59d9d06) and Reddit discovery for kids + food-review + vlog (fa309e1f) finished running but their full results had not arrived when this zip was frozen. Fold them in with the next merge — they matter most for the beauty, fitness, finance, kids, food-review and vlog lanes, which are the shortest in this build.
- **Channel-page filter buttons:** no filter buttons on channel pages (one channel only — nothing to filter). Confirm with Justin whether that reading is right.
- **Ratings in file mode share one directory with the Postgres test server** (both write to the same `src/` folder when run locally); in production (Render) there is only one server, so this is a test-setup note, not a product bug.

## Discovery scrub (Update 67) — 2026-12-03

**Final count: 513 channels listed, all fully vetted — the 500-channel launch target is met (513).**
239 channels from Update 66 plus 274 new channels found and vetted in this scrub.

### Scope and method
- **994 candidates screened, 282 gross passes, 712 fails, 8 cross-batch duplicates removed → 274 unique new channels added.** Screened via Reddit recommendation threads, underrated-channel lists, genre communities and similar-channels pages — discovery started from praise, not random keyword search.
- **Same Update 60 bar as Update 66, plus Justin's size-scaled word-of-mouth clarification:** small channels (e.g. ~5,000 subs) pass on a few positive mentions online as long as the channel is good (2–3 recent videos skimmed, active, no AI slop / clickbait-only / re-uploads); bigger channels near 500K need real, findable praise. Zero praise anywhere still fails at any size. How much praise was found is recorded per channel in its `vetting.evidence` so the tier difference is auditable.
- **Verification per new channel:** subscriber count under 500,000 verified live on 2026-12-03, UC channel ID confirmed from a page whose URL embeds the ID, RSS feed verified live (HTTP 200 with entries). Spot-check by the coordinator after the merge: 24/24 sampled new RSS feeds returned HTTP 200 with 15 entries each.
- **Never re-added:** no new channel duplicates any of the 239 existing channel IDs/names, and none is among the 109 dropped in Update 66 (checked programmatically).
- **Per-batch results:**
- Batch A: screened 202, passed 73, failed 129
- Batch B: screened 118, passed 29, failed 89
- Batch C: screened 59, passed 23, failed 36
- Batch D: screened 38, passed 15, failed 23
- Batch E: screened 32, passed 21, failed 11
- Batch F: screened 48, passed 7, failed 41
- Batch G: screened 115, passed 22, failed 93
- Batch H: screened 132, passed 29, failed 103
- Batch I: screened 109, passed 15, failed 94
- Batch J: screened 115, passed 27, failed 88
- Batch K: screened 26, passed 21, failed 5
- **Duplicates removed at reconciliation (8, first batch kept):** Home Built By Jeff, Soup Classic Motoring, Puddin's Fab Shop (I kept over J), Crack House Chronicles (B's podcast-true-crime kept over J's true-crime-documentary — it is a podcast), Dark Curiosities (B's true-crime-missing-persons kept over J's true-crime-documentary — it covers disappearances), Musformation (A kept over J), History with Cy (G kept over J), Chef Corso (D kept over J). One further correction: Batch C's second "Upstairs Neighbors Podcast" candidate was actually Emergency Intercom (different channel ID, mislabelled name) — merged under its correct name.
- **Fail pattern:** no/insufficient word-of-mouth praise dominates the 712 fails, followed by over-500K channels, inactive channels, and channels that could not be found/verified (404 handles, no channelRenderer). AI slop: 6 explicitly recorded as AI slop, including 2 in the AI-education lane (Julia McCoy — self-described "100% AI clone" channel; TheAIGRID — faceless AI-news farm) and 1 music channel whose About page discloses AI-generated visuals and audio. AI-topic channels were held to the same human-presenter rule as every other lane.
- **Thin passes flagged with a `caveat` in channels.json (5 of the new channels):** Michael's Home Cooking (uploads slowing, latest 2025-06-28), Hilah Cooking (2025 profile said the channel ended in 2017, but RSS shows 2026 uploads), Recipes are Simple (weakest praise in its batch), Umar Jamil (only 1 upload in 2026), Token Chaser (no upload since 2026-07-01, ~5 months — borderline activity).
- **Cross-batch disagreement, resolved:** Alanis King (cars, 47,038) failed in Batch I on finding only one praise source, but passed in Batch J on 3+ mentions (Jalopnik readers' roundup plus more) — J's fuller evidence stands, so she is kept. Her RSS was re-verified live by the coordinator.

### New sub-genres (Update 67)
- **tech-ai-education (21 channels):** human-made educational channels about AI — real people explaining how AI works, AI tools, AI news and tutorials. Big-creator reference added to `big_creators.json` / `REFERENCE.md`: Two Minute Papers (~1.85M, vidIQ 2026-12-03), Matt Wolfe (~1.04M), AI Explained (~461K). Matthew Berman was considered but excluded — his vidIQ pages 404'd. AI slop rejected: 2 (see above). Weakest passes carry caveats (Umar Jamil, Token Chaser).
- **tech-electronics-maker (3 channels):** Phil's Lab, w2aew, FesZ Electronics — PCB design / test gear / microcontrollers, distinct from gadget-review tech-gadgets. Big-creator reference: ElectroBOOM (~8.7M), GreatScott! (~2.1M). Follow-ups not screened: Marco Reps, Robert Feranec, CuriousMarc, Hackaday, KM6LYW Radio.

### Lanes still short of 10 (44 of 64)
- prank-challenge: 1/10 (short 9)
- challenges-entertainment: 2/10 (short 8)
- true-crime-contemporary-reporting: 2/10 (short 8)
- cooking-outdoor-fire: 3/10 (short 7)
- diy-cabin-builds: 3/10 (short 7)
- diy-home: 3/10 (short 7)
- history-medieval-castles: 3/10 (short 7)
- history-ww2-relic-hunting: 3/10 (short 7)
- news: 3/10 (short 7)
- police-bodycam: 3/10 (short 7)
- sports-basketball-1v1: 3/10 (short 7)
- tech-electronics-maker: 3/10 (short 7)
- travel-malta-guides: 3/10 (short 7)
- history-general: 4/10 (short 6)
- science-marine-biology: 4/10 (short 6)
- art-design: 5/10 (short 5)
- documentary: 5/10 (short 5)
- music-celtic-relaxation: 5/10 (short 5)
- prank-bushman: 5/10 (short 5)
- prank-public: 5/10 (short 5)
- sports-track-field: 5/10 (short 5)
- true-crime-documentary: 5/10 (short 5)
- true-crime-interrogation: 5/10 (short 5)
- true-crime-long-form-legal: 5/10 (short 5)
- cooking-weeknight-budget: 6/10 (short 4)
- film-tv-animation: 6/10 (short 4)
- gaming-fortnite: 6/10 (short 4)
- pets-animals: 6/10 (short 4)
- podcast-comedy-interview: 6/10 (short 4)
- podcast-stand-up: 6/10 (short 4)
- drama: 7/10 (short 3)
- education: 7/10 (short 3)
- gaming-indie-reviews: 7/10 (short 3)
- podcast-music-interview-collector: 7/10 (short 3)
- comedy-sketch: 8/10 (short 2)
- podcast-sports-nfl-team-fan: 8/10 (short 2)
- science-space-physics: 8/10 (short 2)
- tech-gadgets: 8/10 (short 2)
- true-crime-long-form-investigation: 8/10 (short 2)
- history-ancient-civilisations: 9/10 (short 1)
- kids: 9/10 (short 1)
- podcast-gaming-pokemon: 9/10 (short 1)
- podcast-interview: 9/10 (short 1)
- true-crime-missing-persons: 9/10 (short 1)
- Thinnest lanes: prank-challenge 1/10, challenges-entertainment 2/10, true-crime-contemporary-reporting 2/10, cooking-outdoor-fire 3/10, diy-cabin-builds 3/10, diy-home 3/10, history-medieval-castles 3/10, history-ww2-relic-hunting 3/10, news 3/10, police-bodycam 3/10, sports-basketball-1v1 3/10, tech-electronics-maker 3/10, travel-malta-guides 3/10. Malta is structurally thin (Europe Unlocked's Malta page counts only 12 Malta YouTube channels total, 4 of them official tourism channels). Interrogation and contemporary-reporting got zero new passes — dominated by raw-footage dumps and over-cap giants.
- Under-10K tier: 25 of the 274 new channels are under 10K (46 under-10K in the whole list, up from 21). The per-lane "at least 2 under 10K" aim is still not met in most lanes — small candidates were mostly inactive, wrong channels, or praise-less. Not padded.

### Files
- `channels.json` — 513 channels; every new channel carries a `vetting` field (`vetted`, `verdict: pass`, `evidence` with praise sources/counts, `discovery_source`).
- `big_creators.json` / `REFERENCE.md` — tech-ai-education and tech-electronics-maker reference entries added.
- Results files: `~/workspace/smalltube/vetting/discovery67/batchA-music-comedy.json` … `batchK-tech-ai-education.json` (11 files, 994 candidates, every screened candidate listed once with a verdict).
- Smoke test after the merge: server boots with 513 channels, homepage 200, `/api/health` channel count matches. Zip rebuilt from current `src/` with the 6-hour sweep cooldown, Secrets banner item, and /shorts multi-genre fix all verified present.

## Deep-vetting pass (Update 66) — 2026-12-03

**Final count: 239 channels listed, all fully vetted. 181 passed the fresh deep-vetting pass; 58 carry second-merge vetting summaries (not re-vetted this pass). 109 channels were dropped.**

### Audit scope — what was actually vetted

- VERIFICATION.md claimed 52 channels were fully vetted (40 Reddit-discovery + 12 from the 046ec41d pass) but **named none of them individually**, so that claim could not be audited and no channel could be excluded from this pass on its basis. It is not repeated as fact.
- The second merge's 62 channels **do** have per-channel vetting summaries in the "Second merge" table above. Two of those names only matched `channels.json` under a separator variant (`Vance Peiffer | GOATA Coach`, `Loud & Yass | life in my 20s`), so the auditable remaining set was 288 channels, plus fresh re-checks of the two thin second-merge entries (Glow Ashley — no Reddit/press mention on record; Paycheck To Portfolio — no independent praise on record).
- **Scope vetted in this pass: 290 items** (288 + 2 re-checks), split into 9 batches of ~32 by sub-genre, each vetted by a separate agent. Results files: `~/workspace/smalltube/vetting/results/batch01.json` … `batch09.json` (batch lists in `~/workspace/smalltube/vetting/batches/`). Validation: 290 unique channel IDs, every batch channel covered exactly once, no duplicates, every FAIL with a reason, 2–3 videos checked per channel.
- **Standard applied (Update 60, plus Justin's addition):** skim 2–3 recent videos, check engagement and activity, and search for positive word-of-mouth from real people across **Reddit AND other online communities** — niche subreddits, genre-specific forums, Discord servers/communities, YouTube comments (own videos and big-creator videos), Facebook groups, X/Twitter, TikTok, and underrated-channel / "best small channels" threads and lists. **No positive word-of-mouth anywhere is a fail. The bar was not lowered.** Rejects: AI slop, clickbait-only, re-uploads, inactive channels, and channels with no positive word-of-mouth evidence.
- Every kept channel now carries a `vetting` field in `channels.json` (`vetted`, `verdict`, `evidence`; thin passes also carry a `caveat`). Second-merge survivors carry `pass_type: "second-merge"`.

### Results

- **PASS: 181** (fresh pass) — **FAIL / dropped: 109**
- Fail reasons: no-word-of-mouth **91**, AI slop **11**, inactive **4**, re-upload **3**.
- Both re-checks failed and were dropped: Glow Ashley (beauty-fashion — active and competent, no third-party praise anywhere) and Paycheck To Portfolio (finance-business — no praise; also flagged for margin-borrowing advice).
- Sub-genres that lost all their channels: music-chill-curation, travel-walking-tours.
- Sub-genres still short of 10 after the pass (55 of 60):
- art-design: 3/10 (short 7)
- cars: 2/10 (short 8)
- challenges-entertainment: 2/10 (short 8)
- comedy-sketch: 2/10 (short 8)
- cooking-bbq-griddle: 4/10 (short 6)
- cooking-home-recipes: 6/10 (short 4)
- cooking-outdoor-fire: 1/10 (short 9)
- cooking-weeknight-budget: 4/10 (short 6)
- diy-cabin-builds: 2/10 (short 8)
- diy-home: 2/10 (short 8)
- documentary: 5/10 (short 5)
- drama: 5/10 (short 5)
- education: 4/10 (short 6)
- film-tv-animation: 2/10 (short 8)
- finance-business: 9/10 (short 1)
- gaming-fortnite: 4/10 (short 6)
- gaming-indie-reviews: 3/10 (short 7)
- gaming-variety-retro: 3/10 (short 7)
- history-ancient-civilisations: 2/10 (short 8)
- history-general: 1/10 (short 9)
- history-medieval-castles: 2/10 (short 8)
- history-ww2-relic-hunting: 2/10 (short 8)
- kids: 9/10 (short 1)
- music-celtic-relaxation: 1/10 (short 9)
- music-chill-curation: 0/10 (short 10)
- music-indie-artist: 2/10 (short 8)
- music-production: 1/10 (short 9)
- news: 2/10 (short 8)
- pets-animals: 1/10 (short 9)
- podcast-comedy-conversational: 7/10 (short 3)
- podcast-comedy-interview: 4/10 (short 6)
- podcast-gaming-pokemon: 5/10 (short 5)
- podcast-interview: 4/10 (short 6)
- podcast-music-interview-collector: 5/10 (short 5)
- podcast-sports-nfl-team-fan: 5/10 (short 5)
- podcast-stand-up: 1/10 (short 9)
- podcast-true-crime: 7/10 (short 3)
- police-bodycam: 1/10 (short 9)
- prank-bushman: 2/10 (short 8)
- prank-challenge: 1/10 (short 9)
- prank-public: 3/10 (short 7)
- science-marine-biology: 1/10 (short 9)
- science-space-physics: 3/10 (short 7)
- sports-basketball-1v1: 2/10 (short 8)
- sports-track-field: 2/10 (short 8)
- stand-up-comedy: 2/10 (short 8)
- tech-gadgets: 2/10 (short 8)
- travel-europe-city-guides: 6/10 (short 4)
- travel-malta-guides: 2/10 (short 8)
- travel-walking-tours: 0/10 (short 10)
- true-crime-behavioural-analysis: 6/10 (short 4)
- true-crime-contemporary-reporting: 2/10 (short 8)
- true-crime-documentary: 2/10 (short 8)
- true-crime-interrogation: 5/10 (short 5)
- true-crime-long-form-investigation: 3/10 (short 7)
- true-crime-long-form-legal: 3/10 (short 7)
- true-crime-missing-persons: 4/10 (short 6)

### Dropped channels (109)

| Channel | Sub-genre | Subs | Reason | Detail |
|---|---|---|---|---|
| Glow Ashley | beauty-fashion | 5,400 | no-word-of-mouth | no-word-of-mouth |
| Carguy Drives | cars | 27,400 | no-word-of-mouth | no-word-of-mouth — active channel, but after multiple search angles only stats pages and similar-channel listings turned up; no real person found recommending or praising the channel, and engagement i |
| X Rides Cars | cars | 8,730 | no-word-of-mouth | no-word-of-mouth — active but stagnant (median 1,000 views/video, +20 subs in 85 days), and after multiple search angles no real person was found recommending or praising the channel. |
| Brennan Moore | challenges-entertainment | 142,000 | no-word-of-mouth | no-word-of-mouth: high views and big-creator associations, but no quotable praise or recommendation from real people found after 4 angles — only similar-channel listings (channelslike, socialdiscovery |
| The Seasoned Griddler | cooking-bbq-griddle | 4,196 | no-word-of-mouth | no-word-of-mouth — active channel with competent griddle content, but after multiple search angles only its own video descriptions turned up; no real person found recommending or praising the channel. |
| Chef Nasim | cooking-home-recipes | 57,500 | no-word-of-mouth | no-word-of-mouth — competent, active Hyderabadi cooking channel with a 1.7M-view biryani video, but no real people recommending or praising it found after 2 search angles; the only third-party hits ar |
| How to Make Dinner | cooking-weeknight-budget | 34,200 | no-word-of-mouth | no-word-of-mouth: no independent third-party praise or recommendation found after 3 angles; only the creator's own blog and listings. |
| Senior Kitchen Club | cooking-weeknight-budget | 32,826 | ai-slop | ai-slop: avatarchannels.com lists it as an AI avatar channel ('Realistic avatar', persona 'Nancy'); creatorcontacts says "Nancy's kitchen is brought to life with the help of modern AI tools... beautif |
| CABIN LIFE. BUILD AND SURVIVE | diy-cabin-builds | 108,000 | no-word-of-mouth | no-word-of-mouth — very strong view counts and active, but after 3 search angles (channel name, 'best cabin channels' recommendation threads, similar-channel lists) only stats/directory pages turned u |
| Handsome Or Handy | diy-home | 210,000 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (Reddit/plumbing, TikTok/fans, stats) no recommendation of the channel was found; the Facebook discussion found was dominated by tradespeople criticising the pl |
| Airliner Archive | documentary | 4,990 | ai-slop | ai-slop: video descriptions disclose AI-generated narration, music and AI-generated illustrations; channel is only ~6 weeks old (joined 2026-10-17). Also no-word-of-mouth: 3 search angles found only s |
| DisastersUncovered | documentary | 34,700 | no-word-of-mouth | no-word-of-mouth: 3 search angles found only an AI-generated niche blog (neodrop.ai) and the channel's own videos. No Reddit, forum or social recommendation from any real person despite strong view co |
| GoDocs | documentary | 80,500 | no-word-of-mouth | no-word-of-mouth: 3 search angles found only AI-generated directory/clone pages (starbelo 'Faceless AI YouTube: What to Copy', dfydave '10 Claude AI YouTube Channels', channelslike, outlierkit) and Fa |
| Nations Uncovered | documentary | 109,000 | no-word-of-mouth | no-word-of-mouth: 3 search angles (including a site:reddit.com search, which returned nothing) found only directory listings (TraVidMap, iqfluence, ytubeinfluencers, socialdiscovery) and the channel's |
| Terra Obscura | documentary | 26,300 | no-word-of-mouth | no-word-of-mouth: 3 search angles (including a site:reddit.com search, which returned nothing) found only the channel's own videos and a channelslike directory listing. No real person recommending it. |
| Akes Don | drama | 161,000 | no-word-of-mouth | no-word-of-mouth: active and original, but no real people found recommending the channel after 3 search angles; engagement is very low for 161K subscribers. |
| Amor TV | drama | 339,000 | no-word-of-mouth | no-word-of-mouth: no positive word-of-mouth from real people found after 3 search angles including a Spanish-language praise search. |
| Goals | drama | 97,200 | no-word-of-mouth | no-word-of-mouth: no praise or recommendations found after 3 angles including a Spanish-language praise search; the generic channel name returns mostly unrelated channels. |
| Jon W | drama | 250,000 | no-word-of-mouth | no-word-of-mouth: audience sentiment found is actively negative ('staged, poorly acted, and repetitive'); no one found recommending the channel. |
| Toñito | drama | 244,000 | no-word-of-mouth | no-word-of-mouth: no positive word-of-mouth from real people found after 3 search angles. |
| Lesbian Mojo | film-tv-animation | 197,000 | no-word-of-mouth | no-word-of-mouth - No quotable recommendation found after 3 search angles. Only stats pages (TubeAI, ThoughtLeaders, Famous Birthdays) and an Instagram photo of a fan watching the channel on TV (https |
| Paycheck To Portfolio | finance-business | 55,800 | no-word-of-mouth | no-word-of-mouth: rechecked fresh — after 3 search angles (Reddit/recommend, Reddit dividends/margin, general web) no forum post, Reddit thread, blog or viewer recommending the channel was found. Only |
| Buck | gaming-fortnite | 45,700 | no-word-of-mouth | no-word-of-mouth - No independent recommendations after 3 search angles. Only the channel's own pages, own social posts, and stats listings surfaced. |
| Carlosw1x | gaming-fortnite | 9,310 | no-word-of-mouth | no-word-of-mouth - No independent recommendations after 3 search angles. Only the channel's own pages, TubeAI stats (https://tubeai.app/youtube/channels/carlosw1x) and tracker pages surfaced. |
| Default | gaming-fortnite | 25,300 | no-word-of-mouth | no-word-of-mouth - No independent recommendations after 3 search angles. Only the channel's own Shorts and the TubeAI stats page (https://tubeai.app/youtube/channels/defaultnoob0) surfaced. |
| WillyFN | gaming-fortnite | 7,860 | no-word-of-mouth | no-word-of-mouth - No independent recommendations after 3 search angles. Only the channel's own videos, own Instagram, Fortnite.gg creative-map listings and the TubeAI stats page (https://tubeai.app/y |
| BH Indie Gaming | gaming-indie-reviews | 24,400 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (Reddit, Coal LLC, general web) no forum, Reddit, blog or viewer recommendation of the channel was found — only stats pages and its own videos. Weekly views hav |
| Krypto Mac | gaming-indie-reviews | 58,300 | no-word-of-mouth | no-word-of-mouth: after 4 search angles (Reddit/recommend, fans/comments, site:reddit, combined Reddit query) no forum post, Reddit thread, or person recommending the channel was found. Only algorithm |
| gamewise | gaming-indie-reviews | 115,000 | no-word-of-mouth | no-word-of-mouth: after 3 search angles no forum, Reddit, or viewer recommendation was found. Closest evidence is a FraggedLife blog post summarising one of its videos ('Positive feedback on the list' |
| Mudklap | gaming-variety-retro | 3,360 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (Reddit/recommend, underrated retro channels, similar-channel pages) only stats/similarity listings appeared; no person recommending Mudklap was found. |
| Retr0rob | gaming-variety-retro | 90,800 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (Reddit, underrated retro channels, stats listings) only LetsPlayIndex rankings and stats pages appeared; no Reddit thread, forum post or person recommending Re |
| Retrovania | gaming-variety-retro | 33,200 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (Reddit/recommend, underrated retro channels, site:reddit.com search which returned zero results) only similarity/stats listings appeared; no person recommendin |
| Castellum | history-medieval-castles | 19,499 | no-word-of-mouth | no-word-of-mouth: after 2 search angles (Reddit/recommend, best castle channels) no forum post, Reddit thread, blog or person recommending the channel was found — only stats pages (Socialcounts, TubeA |
| Forgotten Castles | history-medieval-castles | 3,603 | ai-slop | ai-slop: video descriptions disclose 'This film uses AI-generated visuals to recreate historical events.' Combined with 91 videos in ~11 months from a Jan 2026 launch and no word-of-mouth found anywhe |
| StoneKeep Atlas | history-medieval-castles | 162 | ai-slop | ai-slop: films are narrated by synthetic voices (disclosed on the channel's own site) with mass output (197 videos in ~5 months, 162 subs). No word-of-mouth found after 2 search angles — only its own  |
| Gigglestories - Nursery Rhymes and Kids Songs | kids | 38,199 | no-word-of-mouth | no-word-of-mouth — active daily, but no recommendations or praise found after 3 search angles, and engagement is near-zero (9-28 views per recent video despite 38K subscribers). |
| Nursery Rhymes and Kids Songs For Little Learners | kids | 179,000 | ai-slop | ai-slop — video credits disclose 'Music and vocals: all 10 songs by Andy Dsane, made with Suno' (Suno is an AI music generator); songs are AI-generated. Also no independent word-of-mouth found. |
| Aurawood | music-celtic-relaxation | 15 | ai-slop | ai-slop: the channel's own description states 'The music and images on this channel start with AI tools'; brand-new channel with no word-of-mouth. |
| Echoes of Alba | music-celtic-relaxation | 47,100 | ai-slop | ai-slop: channel About says 'composed and arranged by me, using modern production tools and AI-assisted orchestration'; uses ACE Studio (AI vocals) and Grok Imagine Video AI visuals; FameX classifies  |
| Mind & Spirit Relaxation with Music | music-celtic-relaxation | 190,000 | no-word-of-mouth | no-word-of-mouth: genuine human-made music and large view counts, but no quotable praise or recommendation from real people found after 4 search angles; a radio playlist placement is not praise. Stric |
| Nature Sound Retreat | music-celtic-relaxation | 117,000 | no-word-of-mouth | no-word-of-mouth: no quotable praise or recommendation from real people found after 4 search angles; the only third-party signal is a bare rating count (1,818 podcast.app ratings) with no written prai |
| Sanctuary Celtic Music | music-celtic-relaxation | 4,510 | ai-slop | ai-slop: the channel's own About states 'The music is created with AI tools (Suno). For every song, we generate many versions and keep only the ones that fit the story.' No third-party praise found. |
| Indie Melody | music-chill-curation | 61,000 | reupload | reupload — music-compilation channel that reposts other artists' tracks; the identical tracklist is recycled verbatim across many uploads under new month titles, with no original content. No word-of-m |
| Conversations w Calvin Schwartz: We the Species | podcast-interview | 9,200 | no-word-of-mouth | no-word-of-mouth - No independent recommendations after 3 search angles. Podbay reviews page (https://podbay.fm/p/conversations-with-calvin-we-the-species/reviews) shows 'No reviews yet'. Only the hos |
| Culture Calls | podcast-interview | 52,200 | no-word-of-mouth | no-word-of-mouth - No independent recommendations after 3 search angles. ChannelDB (https://channeldb.com/c/@culturecalls_official) shows 'No reviews yet'. Only the channel's own videos and social pos |
| Bodycam C4 | police-bodycam | 34,400 | no-word-of-mouth | no-word-of-mouth — huge view counts and growth-analytics coverage, but no fan or viewer praise/recommendation found after 3 search angles; the coverage found is about channel growth, not about watchin |
| Bodycam Files | police-bodycam | 397,000 | no-word-of-mouth | no-word-of-mouth — very large and active, but after multiple search angles only stats/directory pages turned up; no real person found recommending or praising the channel. |
| Bodycam Ninja | police-bodycam | 178,000 | no-word-of-mouth | no-word-of-mouth — active and well-ranked, but after multiple search angles only stats pages and keyword rankings turned up; no real person found recommending or praising the channel. |
| Bodycam Rico | police-bodycam | 9,910 | no-word-of-mouth | no-word-of-mouth — fast-growing and active, but no viewer praise or recommendation found after multiple search angles; only growth-analytics pages. |
| CodeC911 | police-bodycam | 14,000 | no-word-of-mouth | no-word-of-mouth — active channel with real footage, but after multiple search angles no real person was found recommending or praising the channel; only stats and similar-channel pages. |
| Squad Car Cam | police-bodycam | 4,820 | no-word-of-mouth | no-word-of-mouth — active channel with real footage, but after multiple search angles no real person was found recommending or praising the channel. |
| VAR Exposed TV | police-bodycam | 5,910 | no-word-of-mouth | no-word-of-mouth — active channel, but after multiple search angles no real person was found recommending or praising the channel; only a stats page. |
| BANG PRANK | prank-bushman | 465,000 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (Reddit/funny, best-bushman lists, TikTok/fans) only its own video pages, stats listings and similar-channel pages turned up - no person recommending the channe |
| CrunchFun | prank-bushman | 210,000 | no-word-of-mouth | no-word-of-mouth: big view counts and stats listings only; after 3 search angles (Reddit, best-bushman lists, TikTok/fans) no Reddit thread, forum post or person recommending CrunchFun was found. |
| EPIC BUSHMAN | prank-bushman | 94,200 | no-word-of-mouth | no-word-of-mouth: active and original, but after 3 search angles (Reddit/recommend, best-bushman lists, TikTok/fans) no real person was found recommending or praising this specific channel - only its  |
| For3va Reborn | prank-bushman | 185,000 | no-word-of-mouth | no-word-of-mouth: after 3 search angles only stats pages (vidIQ/VidMaestro) and its own videos appeared; no person recommending the channel, and recent engagement is extremely weak for 185K subscriber |
| Ionut Magadan | prank-bushman | 216,000 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (direct search, best-bushman lists, TikTok/fans) only stats pages, similar-channel pages and its own video descriptions appeared; no Reddit/forum/person recomme |
| Kimoo Pranks | prank-bushman | 115,000 | no-word-of-mouth | no-word-of-mouth: directory-listing inclusion and a trending-chart placement are not word-of-mouth; after 3 search angles no Reddit post, forum thread, or person recommending the channel was found. |
| Oseiloopy Pranks | prank-bushman | 142,000 | no-word-of-mouth | no-word-of-mouth: after 3 search angles only youtuber.wiki stats, similar-channel pages and its own video descriptions appeared; no Reddit thread, forum post or person recommending Oseiloopy Pranks. |
| MarTheCreator | prank-challenge | 219,000 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (Reddit/recommend, fans/TikTok, similar channels) only stats/similarity pages appeared; the one fan praise found was for a collaborator couple ('best couple on  |
| Crazy TV Pranks | prank-public | 367,005 | reupload | reupload |
| Ultimate Public Prank | prank-public | 373,000 | no-word-of-mouth | no-word-of-mouth |
| Fun with Physics | science-space-physics | 344,000 | no-word-of-mouth | no-word-of-mouth - No independent recommendations found after 3 search angles (general search, JEE/NEET recommendation angle, Reddit/Quora-style angle). Only self-descriptions, vidIQ stats, and an unr |
| Parallax Science | science-space-physics | 167,000 | no-word-of-mouth | no-word-of-mouth - No independent recommendations after 3 search angles. ChannelDB: 'No reviews yet'. Favoree: 0 ratings. Only stats/directory listings (ChannelDB, youtuber.wiki, ytubeinfluencers list |
| Quiet Science | science-space-physics | 5,880 | no-word-of-mouth | no-word-of-mouth - No independent recommendations after 3 search angles. Only the channel's own network site (watchquietseries.com) and its own video pages surfaced; no Reddit, forum, or community pra |
| Space Matters | science-space-physics | 343,000 | ai-slop | ai-slop - A beehiiv 'YouTube automation' article explicitly calls Space Matters an automation channel using 'AI voiceovers, stock footage, and minimalist thumbnails'. Feedspot list inclusion and a tod |
| The Sleepy Scientist | science-space-physics | 216,960 | ai-slop | ai-slop - A Facebook post (2025-06-25) documents the channel as built with a Genspark/ElevenLabs/Syllaby AI workflow and $10K first-month earnings. An Instagram reel calling it 'My fave new YouTube fi |
| 4TECH - Gadgets & Inventions | tech-gadgets | 147,000 | no-word-of-mouth | no-word-of-mouth |
| Attractions Atlas | travel-europe-city-guides | 32,400 | no-word-of-mouth | no-word-of-mouth: after 3 search angles no forum post, Reddit thread, or person was found recommending the channel. Evidence found is a views-based data ranking (Streamforge #7) and stats directories, |
| Our Travel Place | travel-europe-city-guides | 28,100 | no-word-of-mouth | no-word-of-mouth: active, original, good-quality guides, but after 3 search angles (Reddit/recommend, Porto guide praise, directory listings) no real person, forum, or editorial list was found recomme |
| Rohas Travels | travel-europe-city-guides | 21,710 | no-word-of-mouth | no-word-of-mouth: after 3 search angles the only third-party mention is an algorithmic TripChannels ranking (#1 Denmark creators by score). No forum, Reddit, blog or person recommending the channel wa |
| Wondering Warszawiak | travel-europe-city-guides | 472 | no-word-of-mouth | no-word-of-mouth: after 3 search angles only stats directories (RouteTube, Clipzag) and its own video pages surfaced. No forum, Reddit, blog or person recommending the channel was found. |
| World Travel Guide | travel-europe-city-guides | 116,000 | no-word-of-mouth | no-word-of-mouth: after 3 search angles (Reddit/recommend, best-travel-guides fans, directory checks) no forum post, Reddit thread, blog or person recommending the channel was found — only stats direc |
| Absanei4K | travel-malta-guides | 584 | inactive | inactive: dormant for almost 4 years (Jan 2022 to Dec 2026) with a single return upload; no word-of-mouth found. |
| The Travel Info Guide | travel-malta-guides | 2,000 | no-word-of-mouth | no-word-of-mouth: no third-party praise or recommendation found after 3 angles; only the channel's own videos/websites and directory listings (TripChannels). |
| Nomad Solo Travel | travel-vlog | 69,700 | no-word-of-mouth | no-word-of-mouth |
| Travel Lord On Location | travel-vlog | 50,000 | no-word-of-mouth | no-word-of-mouth |
| Wander Nonoy | travel-vlog | 42,600 | no-word-of-mouth | no-word-of-mouth |
| 4K HDR WALK | travel-walking-tours | 89,800 | no-word-of-mouth | no-word-of-mouth: after 3 search angles no forum post, Reddit thread, blog or person recommending the channel was found. Only a views-based data ranking (Streamforge #1) and stats directories. |
| Green Walk | travel-walking-tours | 56,000 | no-word-of-mouth | no-word-of-mouth: after 2 search angles no forum post, Reddit thread, blog or person recommending the channel was found — only its own video pages and a views-based Streamforge ranking. |
| Jerusalem Walker | travel-walking-tours | 56,900 | no-word-of-mouth | no-word-of-mouth: after 2 search angles no forum post, Reddit thread, blog or person recommending the channel was found — only a views-based Streamforge ranking and stats directories. |
| Walk This Way 4K | travel-walking-tours | 55,500 | no-word-of-mouth | no-word-of-mouth: after 2 search angles no forum post, Reddit thread, blog or person recommending the channel was found — only a views-based Streamforge ranking and analytics pages. Analytics also fla |
| Walkzilla Journey | travel-walking-tours | 38,000 | no-word-of-mouth | no-word-of-mouth: after 2 search angles no forum post, Reddit thread, blog or person recommending the channel was found — only a views-based Streamforge ranking and a RouteTube directory listing. |
| Criminal Psychology | true-crime-behavioural-analysis | 115,000 | no-word-of-mouth | no-word-of-mouth: two rounds of searching found no recommendations or praise for THIS channel (@criminalpsychology) anywhere; every 'Criminal Psychology' recommendation found was for the different, mu |
| Mind Behind The Crime | true-crime-behavioural-analysis | 382,000 | no-word-of-mouth | no-word-of-mouth: three search rounds found no person recommending or praising THIS channel; only a mediocre 3.6/5 Apple Podcasts rating (11 ratings) for the companion podcast and generic network list |
| Mind Behind True Crime | true-crime-behavioural-analysis | 39,200 | no-word-of-mouth | no-word-of-mouth: three search angles (Reddit, TikTok, bodycam recommendation threads, Facebook groups) found no one recommending this channel; bodycam recommendation threads name EWU, Dr. Insanity, M |
| Real Crime Psychology | true-crime-behavioural-analysis | 429,000 | no-word-of-mouth | no-word-of-mouth: two search rounds (Reddit + best-channel lists) found no person recommending or praising this channel - only analytics/similarity listings (channelslike, ytubeinfluencers, Trend-Anal |
| VEROSCOPE | true-crime-behavioural-analysis | 19,100 | no-word-of-mouth | no-word-of-mouth: two search rounds found no third party recommending or praising VEROSCOPE - only the channel's own video descriptions. Niche single-case (Karen Read) channel with modest views. |
| Crime Files with Laura Ingle | true-crime-contemporary-reporting | 7,880 | no-word-of-mouth | no-word-of-mouth: 3 search angles found only her own site/bio, a Muck Rack profile, stats pages (youstatz) and her own social posts. The closest thing found was enthusiastic comments on her own Instag |
| Hidden Killers With Tony Brueski: True Crime Today | true-crime-contemporary-reporting | 414,000 | no-word-of-mouth | no-word-of-mouth: 3 search angles found only podcast directory listings (Audible, iHeart, Listen Notes, Pod Engine, Parasocial, Podscan) and the show's own pages. A site:reddit.com search returned zer |
| The Dead Ordinary | true-crime-documentary | 15,600 | no-word-of-mouth | no-word-of-mouth: high-quality original research, but after 3 search angles (Reddit/history, genealogy, general web) no forum post, Reddit thread, blog or person recommending the channel was found — o |
| 60 Minute Interrogation | true-crime-interrogation | 2,610 | no-word-of-mouth | no-word-of-mouth — active and fast-growing, but no recommendation or praise from real people found after multiple search angles; also appears to be a spin-off/second channel of They CAUGHT me (shared  |
| Captain Anarchy | true-crime-interrogation | 11,500 | no-word-of-mouth | no-word-of-mouth — active channel with competent original content, but after multiple search angles no real person was found recommending or praising the channel; only stats pages and a single Faceboo |
| The Interrogation Lab | true-crime-interrogation | 6,620 | no-word-of-mouth | no-word-of-mouth — active channel with original content, but after multiple search angles no real person was found recommending or praising the channel; only stats/directory pages. |
| True Crimes Teller | true-crime-interrogation | 23,474 | no-word-of-mouth | no-word-of-mouth — active channel with strong engagement and original content, but after several search angles (Reddit, 'best channel' lists, TikTok/X) no real person was found recommending or praisin |
| Time Of Crime | true-crime-long-form-investigation | 129,000 | no-word-of-mouth | no-word-of-mouth: two search rounds (Reddit/recommend + underrated-channel lists) found no person recommending or praising Time Of Crime - only automated similarity listings (channelslike, socialdisco |
| True Crime Mix | true-crime-long-form-investigation | 4,340 | no-word-of-mouth | no-word-of-mouth: two search rounds found no recommendations or praise anywhere; only stats pages (youstatz) and its own videos. ~346 views/video average and a 3-view latest upload show almost no audi |
| Wild Stories With Joshua | true-crime-long-form-investigation | 25,600 | ai-slop | ai-slop: a blog post (nicolejscott.com) reports a video claiming three women died hiking in Death Valley could not be verified, and 'Reddit users even questioned whether Joshua himself was AI.' No pos |
| Crimeatorium | true-crime-long-form-legal | 21,600 | inactive | inactive |
| Don't Talk TV | true-crime-long-form-legal | 9,380 | inactive | inactive |
| Next Witness | true-crime-long-form-legal | 17,900 | reupload | reupload |
| Crime Solvers Central | true-crime-missing-persons | 8,850 | no-word-of-mouth | no-word-of-mouth — active and competently produced, but no independent praise found anywhere after 3 search angles (only its own website/socials and self-published testimonials); engagement is extreme |
| Crime Trail Chronicles | true-crime-missing-persons | 3,500 | no-word-of-mouth | no-word-of-mouth — active since July 2026 with competent documentaries, but no independent mentions, recommendations or praise found anywhere after 3 search angles; only stats pages (ChannelDB, Social |
| It's A Crime | true-crime-missing-persons | 229,000 | inactive | inactive — last upload 2026-04-13, ~7.5 months before vetting; no uploads in the ~6 month activity window despite a strong reputation (229K subs, Feedspot list). |
| Last Known Location | true-crime-missing-persons | 18 | no-word-of-mouth | no-word-of-mouth — quality is genuinely high (sourced, careful, honest about AI illustrations) but the channel has 18 subscribers and zero independent mentions, recommendations or discussion found any |
| Last Seen | true-crime-missing-persons | 75,200 | no-word-of-mouth | no-word-of-mouth — active with decent views, but no independent praise or recommendations found for @lastseendocumentaries after 3 search angles (only stats pages ChannelDB/TubeGrade); titles are heav |
| Mystery Crime Case | true-crime-missing-persons | 3,660 | no-word-of-mouth | no-word-of-mouth — active since June 2026, one viral video (584K views) but no independent mentions, recommendations or praise found after 3 search angles; only stats pages (youtuber.wiki, ShowMeYourC |
| Alishba Amir Daily Vlogs | vlog | 71,000 | no-word-of-mouth | no-word-of-mouth: two search rounds (general + Instagram/TikTok/fan angles) found no person recommending or praising the channel - only stats/directory listings (youtuber.wiki, Choice Network) and its |
| Tri Daily Life | vlog | 22,700 | no-word-of-mouth | no-word-of-mouth: three search angles (recommend, TikTok/Reddit, specific viral video) found no person recommending or praising the channel - only stats directories (youtuber.wiki, clipzag) and unrela |

### Passed channels — vetting evidence (181)

† = thin pass — see caveats below. Full per-channel evidence (videos, engagement notes, every search tried, praise links) is in `~/workspace/smalltube/vetting/results/batchNN.json`.

| Channel | Sub-genre | Videos checked (titles) | Praise evidence (source: quote/summary) |
|---|---|---|---|
| Ahmed Aldoori | art-design | I have questions; Another quickie, more jester clown stuff #circus; Painting clowny things | Illustrators' Lounge '20 Illustrators You Really Should Be Watching On YouTube': Personal recommendation of his anatomy videos among 20 illustrators worth watching on YouTube.; Creator Handbook art tutorials roundup: Lists Ahmed Aldoori among 5 favorite art-tutorial creators on YouTube. |
| Jake Parker † | art-design | LIVE - Shop Open Drawing Giveaway!; LIVE - Drawing Calvin and Hobbes; LIVE - Drawing Absolute Wonder Woman | Illustrators' Lounge '20 Illustrators You Really Should Be Watching On YouTube': Personal recommendation of Jake Parker among 20 illustrators worth watching on YouTube.; Patricia Pedroso blog 'YouTubers and podcasts for art advice': Personal recommendation: 'his lessons usually stick with me'. |
| Trent Kaniuga | art-design | My art at age 17 vs now: Did 'Going Pro' Hurt My Art?; Penciled in 2000 Inked in 2026; Inking a 26-Year-Old Sketch Taught Me a Harsh Lesson | Flight Rising forum 'Underrated YouTubers' thread: Forum user: 'He's a professional concept artist... super good and real advice... His art is also just super go; Scribd digital-art resources list: Lists Trent Kaniuga as an 'ultimate channel, ultra useful' digital-art resource. |
| Cars with Miles | cars | #CapitalOnePartner Crazy Cars I wish I could Buy; #CapitalOnePartner The Best Car at the LA Auto Show, Hands D; #CapitalOnePartner The Hottest New Cars at the LA Auto Show! | Parle Mag — Follow These Black Tech Influencers For The Latest Tech Updates: Parle Mag's 'Follow These Black Tech Influencers' list: 'Miles Somerville, or Cars with Miles, is what happens; EVSHIFT: EVSHIFT feature on Miles travelling to China to test Chinese performance cars including the 1,500-hp Xiaomi SU |
| The Middle Lane | cars | Cheap S Class air suspension… #mercedesbenz #cheapcars #scla; Mercedes has decided to stop investing in German Manufacturi; GTA VI is all the proof I needed to declare the car as the b | Instagram — @themiddlelanes reel comments: Instagram reel of Luke driving a $2,000, 45-year-old BMW: 'The comment section is largely enthusiastic and kno; Carscoops / Supercar Blondie — coverage of the channel: Carscoops on their viral Jeep Recon TikTok: 'The viral TikTok drew over 1.1 million views and 2,300 comments.' |
| Tooleko | challenges-entertainment | STUNG By A Cow Killer!; I Tried Every Level of Climbing; Cheese Rolling Champion vs @tooleko | BBC News / Dexerto coverage: Covered as the winner of the Cooper's Hill cheese-rolling race three years running (2024, 2025, 2026), beating; German Embassy London: 'what an incredible sporting achievement'. |
| Tucker Doss | challenges-entertainment | We Attempted To Drive Europe's Most Epic Pass (Großglockner); I Shipped My Porsche 911 To The Faroe Islands; I Took a Cruise to Europe's Secret Islands | Mercedes-Benz 140th-anniversary S-Class world tour: Mercedes-Benz chose Tucker Doss as host for the India leg of its 140th-anniversary S-Class world tour.; ronic.ai US travel creator ranking: Ranks Tucker Doss #11 US travel creator. |
| Brian Xu | comedy-sketch | women are NOT bad drivers; women are not "too emotional"; nobody told me about new parent sleep deprivation | Upworthy (Scoop) article: Upworthy/Scoop: 'Brian Xu - who goes by @bri_xu on TikTok - made a stitch... "This adult is completely incorre; Famous Birthdays bio: Famous Birthdays: 'TikTok star famous for posting comedy and misleading statistic videos. His bri_xu account h |
| FUNNYBROS | comedy-sketch | FUNNYBROS JOINS KUNFU (MASTER DUKA DUKA ft PEANUT COMEDY); HUSBAND FOR HIRE | FUNNYBROS; FUNNYBROS THE DRUG DEALER | Nzukomba Igbo Comedians list: Nzukomba 'Igbo Comedians on TikTok': 'Funnybros (Onwuka Ugochukwu Richard), an Anambra-born comedian, seamless; MeltingPot.africa biography: MeltingPot Africa bio: 'Funnybros is renowned for the comedic skits he creates and shares across social media  |
| Everyday BBQ & Cooking † | cooking-bbq-griddle | Best Buy Labor Day Appliance Deals | Kitchen Upgrade Ideas #; Vesta Precision V553 Review | Better Than a FoodSaver?; WEVAC CV12 PRO Review | Is This Food Chamber Vacuum Sealer W | Feedspot — 100 BBQ YouTubers You Must Follow in 2026: Included in Feedspot's curated '100 BBQ YouTubers You Must Follow in 2026' list.; BBQ newsletter (2018) and SnS Grills creator profile: A BBQ newsletter called it 'the excellent new YouTube Channel Everyday BBQ & Cuisine'; SnS Grills also publish |
| The Flat Top King | cooking-bbq-griddle | Leftover Mashed Potatoes just got a series upgrade - Cheesy ; This Meat is $0.34 a Pound! Let's Make it Country Fried!; You Have to Try this Smoked Dip!  @PitBossGrills | GrillCheesy — Griddle Temperature Guide: GrillCheesy's griddle temperature guide cites Neal Williams / The Flat Top King as an expert voice alongside A |
| The Gallery Backyard BBQ & Griddle | cooking-bbq-griddle | Don't cook ribs until you watch this! | Texas Pitmaster REVE; turn any cheap beef into a ribeye steak | Butcher's Secret B; Can This One Secret Ingredient Make ANY Steak Butter Soft? | | Feedspot — 100 BBQ YouTubers You Must Follow in 2026: Included in Feedspot's curated '100 BBQ YouTubers You Must Follow in 2026' list.; in-depthoutdoors.com forum — Favorite Cooking YouTubers?: In the in-depthoutdoors forum thread 'Favorite Cooking YouTubers?', a member lists 'How to bbq right with Malc |
| The Hungry Hussey | cooking-bbq-griddle | Stop Buying Ribeyes Try This Steak Instead!; 93% of People Cook Pancakes Wrong, Here's How to Fix It!; Perfect Fried Rice: The Day-Old Rice Trick #shorts | Facebook griddle cooking group — post by Frank Baluch: In a griddle-cooking Facebook group thread, commenters welcoming a new Blackstone owner recommend YouTube crea; Facebook — Blackstone Products official page: Blackstone Products official Facebook post of Hussey's '5 common griddle mistakes' video: 'Commenters respond  |
| Biryani Queen Fem | cooking-home-recipes | First Time On YouTube - SECRET ARISTO BEEF MASALA - Best Mug; 5 Star Hotel Ke Recipes Bhi FAIL - CREAMY PEPPER MUTTON MASA; Duniya ka Sab Se Tasty CHATPATA BHUNA KALEJI MASALA FRY | Facebook post comments (Biryani Queen Fem page): Viewers celebrating her Gold/Silver YouTube Play Buttons: 'Several commenters explicitly thank the creator for; CurlyTales editorial: CurlyTales lists Cook With Fem (same creator) #1 in 'How To Make Authentic Hyderabadi-Style Biryani At Home'.  |
| Food with art 3M | cooking-home-recipes | 3 ingredient Carrot Burfi recipe, Gajar Ki Barfi, Halwai Sty; Bakery style chocolate pastry, No-oven chocolate pastry reci; Flaky & Crispy Chicken Patties Roll, 10-Minute Patties Rolls | Streamforge 'Top 25 food micro-influencers on YouTube in 2026': Ranked #6 of the top 25 English-language food channels (10K-100K subs) by views in the 12 months to Oct 20 202 |
| My Formosa Food | cooking-home-recipes | Blue Marble Sourdough with Cranberry and White Chocolate; Sun-Dried Tomato & Basil Sourdough; Bake a Gorgeous Blueberry Yogurt Sourdough | Home Baking Tut | CreatoHunt 'Top 10 Food & Cooking Micro-Influencers on YouTube': Ranked #3: 'My Formosa Food in the UK demonstrates sourdough hydration mechanics, Taiwanese bread kneading, ye; YTRecipe: Recipe site features her viral TikTok sourdough croissant loaf with a full breakdown: 'This recipe blends Taiw |
| Stir The Pot | cooking-home-recipes | This is the ULTIMATE steakhouse BURGER!; Award Winning Chef COOKS the ULTIMATE Burger (All WAGYU); The Community Coffee x Mossy Oak CAMP BLEND is HERE! | Famous Birthdays bio: 'Chef, YouTube star, and outdoor food storyteller... known for blending Louisiana/Cajun cooking with hunting, ; Instagram comments (@chefjean_paul, 130K followers): When the channel was hacked and removed, commenters 'overwhelmingly express empathy and encouragement... Fans  |
| Village Carpathian cuisine | cooking-home-recipes | A Winter Day with Grandma Kalyna | Baking Bread in a Carpath; She Makes Stuffed Potato Pancakes for the Workers | Carpathi; She Makes Homemade Noodles for the Roofers | Carpathian Vill | Streamforge 'Top 25 food micro-influencers on YouTube in 2026': Ranked #17: 'Carpathian village life and home cooking videos, with lunches for roofers and builders on a mount |
| foodinshi | cooking-home-recipes | Banana Halwa Recipe; Coconut and lentil stuffed Ragi Balls; Beef Kabab | Streamforge 'Top 25 food micro-influencers on YouTube in 2026': Ranked #19: 'Home cooking recipes, some titled in Malayalam, from beef curry, chicken mandi and egg pulao to s |
| Tavakkul Wild Kitchen † | cooking-outdoor-fire | I Coated $500 Japanese A5 Wagyu in NUTELLA! Genius or Ruined; Whole Fish Cooked 3 Ways: Soup, Deep Fried & Charcoal Grille; Cooking a GIANT Thanksgiving Turkey in the Wilderness | Streamforge 'Top 25 food micro-influencers on YouTube in 2026': Ranked #7: 'Outdoor village cooking ASMR over open fires in the mountains, from wagyu steaks, doner kebabs and; Facebook comments (April Reuben post sharing a Wilderness Cooking video): 'Comments are uniformly positive and appreciative across multiple languages. Arabic-speaking viewers complimen |
| Grocery Dad | cooking-weeknight-budget | Try This Next Time You're In The Grocery Store; 5 Things I've Stopped Buying And Started Making At Home; The Many Glorious Things You Get When You Quit Breakfast Cer | CreatoHunt top-10 food micro-influencers list: Lists Grocery Dad among top food micro-influencers, saying he 'earns genuine viewer trust'. |
| It Doesn't Taste Like Chicken | cooking-weeknight-budget | The Vegan Pumpkin Pie That Goes Viral Every Thanksgiving; 3 ingredients, 5 minutes.; Easy Vegan Pumpkin Pie | Blog reader comments on itdntastelikechicken.com: Kate: 'Absolutely fantastic!! Made it and LOVED IT. Better than an authentic take out and so much healthier. P |
| Middle Eats | cooking-weeknight-budget | This One-Pot Libyan Pasta Was Made For Cold Weeknights; Why Restaurant Chicken Kebabs Taste Better; What I Cook When I Really Don't Want to Cook | Reddit r.nf: 'Really damn good middle-eastern cooking channel'.; ediblethings (food blog): 'cannot recommend highly enough'; the author cooks a Middle Eats recipe at least monthly since 2020. |
| Well Plated | cooking-weeknight-budget | Charcuterie Baked Brie 🧀🍯 #shorts; No-Bake Pumpkin Pie Bars 🎃🍂 #shorts; Cheesy Sweet Potato Gratin 🍠🧀 #shorts | Reddit cookbook recommendations (via gummysearch, 145 Reddit reviews): 'I love Well Plated by Erin Clarke' — 5.0 rating.; Penguin Random House: Calls Well Plated a 'go-to resource for easy, healthy recipes'. |
| Flat Tire Farm - Homesteading Alaska | diy-cabin-builds | Winter Holidays at Our Off-Grid Alaska Cabin; An Alaska Supply Run with a Purpose; The Real Powerhouses Behind Our Alaska Homesteads | Marble (getmrbl.ai) — Top Gardening & Homesteading YouTubers: Included in Marble's vetted 'Top Gardening & Homesteading YouTubers' list (56 creators): 'Flat Tire Farm docum; alaska.garage.co.nz — Alaska Off-Grid curated film reel: Curated 'Alaska Off-Grid' film reel of 14 films from households filming their own winters includes Flat Tire F |
| KYLES CABIN | diy-cabin-builds | Building A Log Cabin To Raise My Family In | Baby Is Here | ; Young Man Builds Log Cabin To Raise His Family In | Full Bui; Building A Log Cabin To Raise My Family In | Building The Dr | ShopSolarKits — Kyle's Cabin (A Channel Breakdown and Review): ShopSolarKits channel breakdown/review: 'Kyle's Cabin is a young man whose knowledge of solar panels and off-g; off-grid.info — Why I Live Off Grid: off-grid.info: 'His authentic perspective and practical wisdom make this a must-watch for anyone curious about |
| Builders Blueprint | diy-home | How I Built A DIY Camper Van From Start To Finish; How I Built A Luxury Tiny Home For Under $40,000 Full Build; New video coming soon. Comment ready if you can't wait to se | AutoEvolution: AutoEvolution: 'What I enjoyed about BB's work is the thoroughness with which they expose all the steps necess; Camping World blog - Beer Run Bus / Builders Blueprint: Camping World blog: 'people were drawn to their van build tutorials on TikTok. People started reaching out to  |
| DIY Huntress | diy-home | Fixing my flooded basement...; I Made The Ultimate GTA 6 Game Room; 5 Easy DIY Projects to Make Your House Look AMAZING | Noble Lumber - Home Improvement Bloggers to Follow: Noble Lumber 'Home Improvement Bloggers to Follow': 'For most DIYers who can't afford to spend all their time ; KidWatch - Is diyhuntress Safe for Kids?: KidWatch: 'Sam runs a clean, enthusiastic DIY channel focused on woodworking, home improvement, and space-savi |
| Disaster Breakdown | documentary | 10 Years of Disasters - The Hindenburg Disaster (Re-master); TEASER - The Swissair Fire - Three Part Deep Dive Analysis C; With a Song in Their Hearts - Pan Am 526A Clipper Endeavor | flightsgonewrong.com guide 'Where to Watch Air Crash Documentaries: Channels We Trust': Lists Disaster Breakdown among the air-crash documentary channels the site trusts and recommends.; Lemmy thread recommending disaster channels: Community member recommends Disaster Breakdown alongside Plainly Difficult, Fascinating Horror and Mentour Pil |
| Forgotten Disasters | documentary | The Tragic Story of the Victoria Hall Disaster of 1883; How Did 20 People Die in the 2018 Schoharie Limousine Crash?; (1972) The Erie Canal Soda Pop Festival: America's Most Chao | TexAgs forum: Forum user posted the channel's videos twice, noting 'Another video from Forgotten Disasters, just uploaded to; neodrop.ai niche coverage: Niche blog coverage of the channel alongside other disaster documentary channels. |
| GEDEON DOC † | documentary | SOS Wildlife in Peril : Saving Madagascar's Biodiversity | G; Off-Road Patrols : Smuggling and Security in South America |; Nomads Land : The Men of the Amazon Rivers | GEDEON DOC | WorthWatch 'Best Documentary YouTube Channels': GEDEON DOC listed as a 'Hidden Gem' and a 'Top Pick' in an editorially reviewed best-of list (reviewed 2026-10 |
| PBS Documentaries | documentary | What It Means to Be Lakhota Today | Full Documentary; Is the "Asian Work Ethic" Just Generational Trauma?; How Roller Skating Became a Sanctuary for Black Joy | POV Sh | Substack personal recommendation: Personal recommendation of the channel: 'Invest In Independence with PBS Documentaries... Outstanding document |
| vpro documentary | documentary | The Shadow War and the murder of journalists | VPRO Document; Hotline Hungary | VPRO Documentary; Ethiopia: Bitcoiners for Africa | VPRO Documentary | WorthWatch 'Best Documentary YouTube Channels': VPRO documentary listed as a 'Hidden Gem' in an editorially reviewed best-of list.; paperswithbacktest (documents Reddit/Hacker News recommendations): Documents Reddit and Hacker News users recommending VPRO documentaries such as 'Flash Crash 2010', 'Quants' an |
| Julius Grace TV | drama | WIFE COMES HOME FROM A BUSINESS TRIP TO SEE HER HUSBAND WITH; Billionaire businessman returns home to Surprise his wife Bu; Maid saves boss from envious friend😱😳 #inspiration #movie #c | Facebook comments on Julius Grace TV clips: Commenters calling clips 'lovely' and asking for the movie title and filming location.; vling channel profile: Lists Julius Grace TV as original Nollywood story-driven content from a real production company in Asaba. |
| MinnieMyra | drama | Let’s Finish The Year Off Strong #minniemyra; YOU the reason #minniemyra #justcomedy; First Time Playing GTA 6..This Funna Be a Breeze! | Facebook / Instagram comments: Comments overwhelmingly positive, praising the acting, camera work and dialogue, calling the series 'fire' and |
| Ms. Sade | drama | Living A Double Life; Living A Double Life (Part 1); Living A Double Life‼️😳 | Instagram comments: Commenters praise her consistency and work ethic ('Keep at it sis').; Facebook comments: Viewers ask for the next installment of the series. |
| Nadia Adelay | drama | The girls who get it, get it. 😊🤍 #GraceFoods #NadiaAdelay #T; HE asked for a photo with ME! And got rude when I said no 🙄🙄; When Imani gets a text from Sean.. iykyk 🥲😉 #SurpriseILoveYo | Instagram reel comments: Reel with 32K likes / 380 comments; fans say they are 'addicted to the series', demand Part 7, and call Melvin; Facebook comments: Similar fan enthusiasm, viewers demanding the next part of the series. |
| Sarah Wizeman | drama | The Christmas Bonus: PART 4; Part 3; Part 2 | Audible podcast description: Calls Sarah Wizeman the 'queen of TikTok wedding stories'.; Facebook comments: Comments overwhelmingly positive; viewers laughing at the stories and wishing they were longer. |
| Helpful Professor Explains! | education | Broken Windows Policing Theory: Definition and Examples; Reactive Attachment Disorder: Definition and Examples; Antisocial Personality Disorder: Definition and Examples | WorthWatch channel review: WorthWatch editorial verdict: 'Hidden Gem' - 'Clear, self-contained explanations linked to deeper article-base; UBC course syllabus PDF: UBC Political Science 395 course syllabus lists a Helpful Professor Explains video ('Every Cognitive Skill Exp |
| Science with Hazel | education | The Carbon & Nitrogen Cycle | Edexcel IGCSE Biology; Oxidation & Reduction | Edexcel IGCSE Chemistry; Electromagnetic (EM) Waves | Edexcel IGCSE Physics | ALeveler - Year 11 CAIE Science study resources: ALeveler study-resources guide: 'Top recommendations include: Science with Hazel, who provides full syllabus w; Instagram - Agastya Tutorials: Agastya Tutorials Instagram reel: 'Top 3 YouTube channels for Biology' lists Science with Hazel #1 'noted for  |
| The Study Coach - Tom Vorselen | education | After work study routine (professional exam edition); Watch this if you keep saying you'll study after this projec; Final exams coming? Try the questions first | Taraqqi Initiative study-methods guide (PDF): Taraqqi Initiative compiled a full guide to his framework ('Evidence-Based Study Recommendations') drawn from ; Instagram - @the_studycoach: Instagram comments on his study-system reel: 'One viewer explicitly thanks the coach and states they will adop |
| sapphael | education | Incel LOOZER vs 15th c Austrian Baddie - Malleus Maleficarum; Correcting LIES about Mary Magdalene !!; Why did they do that? Bones? As Interior Decor? Here is a ve | Instagram - @sapphael: Instagram comments on her 1-year anniversary reel: 'Hundreds of replies express gratitude, pride, and encourag; Branzly - Fastest Growing Education YouTube Channels 2026: Branzly: among small education channels, 'sapphael grew 39% to about 16,000 between 15 September and 1 Novembe |
| Ashleigh Burton | film-tv-animation | SUPERNATURAL * First time watching * reaction & commentary *; CONTACT (1997) * FIRST TIME WATCHING * reaction and commenta; INVISIBLE MAN (1933) and FREAKS (1932) * FIRST TIME WATCHING | ReactionSignals - Ashleigh Burton Reviews & Reactions: 6 community reviews, 9.3 average rating, 100% would watch again, authenticity 10/10. 'The community consistent; MonDAVEs blog: Blog recommendation of her reactions. URL not preserved from the original search; re-verify before merging. |
| Bryan Seeker † | film-tv-animation | This Should be the MCU's New X-Men Cast; Recasting the Hunger Games for a TV Series 3; Every actor who ALMOST played Joker in The Dark Knight | FindAChannel - 2026's 50 Best YouTube channels in the Movie Reviews Niche: Ranked #13 of 50 Best Movie Reviews channels 2026 (73.9 gravity). Also #7 in the Harry Potter niche.; myCast - Percy Jackson cast fan casting: "I got Percy, Annabeth, and Grover from a YouTube channel called 'Bryan Seeker', so go check out his channel o |
| Vance Peiffer | GOATA Coach | fitness-health | GOATA Movement Assessment tutorial, upload to the link in bi; If you can do this, you are GOATA; The Drop In is the exercise you need to master to be GOATA | Instagram - @hammergoata mobility routine reel: Commenters on his 5-minute mobility routine: "So blessed you don't gate keep!!" and "istg he's so generous wit; GOATA Movement - Find a GOATA Coach: Officially listed GOATA coach: 'Vance Peiffer, Iowa City, IA. Basketball, Football. Injury Preventative Traini |
| Food & Travel with "Danny The Medic" | food-review | Lets Visit the Ship's PAID CAFES! Serenade of the Seas. Roya; Lunch Only BURGER at Chops Grille. Specialty Dining. Serenad; Caribbean Night at the Main Dining. Serenade of the Seas. Ro | TripAdvisor Las Vegas Forum - 'What's your favorite Vegas YouTube channel to watch?': "I really enjoy Food and Travel with Danny The Medic. I'll check in with Ruby and Norma and most of the others; Vegas Message Board - 'Youtube Slot Channel Recommendations?': "I'm following Danny The Medic on what it seems like a dozen of his channels. He's seriously the best!" |
| Food Review Club | food-review | Subway Is Taking on Domino's... But Is It Any Good?; I Found an INSANE £28 Pastrami Sandwich in South London!; I Spent £190 on Sandwiches in a FURNITURE SHOP! | Ayozat News - 'If you want some food recommendations, better call Food Review Club!': "Food Review Club belongs to the category of notable channels, where you always go if you want to get your fut; Coventry Telegraph (via The Free Library) - Coventry takeaway review: Calls Matt Davies-Binge 'the UK's number one food reviewer' and notes 'over 1 million followers on Facebook, o |
| Greeno Eats | food-review | I Review Rick Stein's £50 Christmas Dinner (I Was Completely; A HUGE Roast Dinner... But This Visit Is About More Than Foo; Is This The BEST Farm Shop Breakfast in the UK? | Streamforge - Top 25 food micro-influencers on YouTube in 2026: Ranked #3 food micro-influencer (7M views in 12 months to Oct 20, 2026).; 4chan /bs/ thread (staffas.org archive): Enthusiastic multi-poster discussion of his zero-hygiene restaurant video ('glorious train-wreck review'). URL |
| Ka FoodTrip | food-review | 50 YEARS NA ANG SABAW?! Legendary Wattana Panich Beef Stew +; 100 PESOS STREET FOOD CHALLENGE in Pratunam, Bangkok! (Sulit; ULTIMATE BANGKOK CHINATOWN FOODTRIP! Grilled Spicy Seafood,  | Streamforge - Top 25 food micro-influencers on YouTube in 2026: Ranked #1 food micro-influencer (19.5M views in 12 months to Oct 20, 2026), ahead of Alin Food Walk and Greeno; IQFluence - 20 Filipino Food Content Creators: Listed among the top 20 Filipino food creators on YouTube (92K subs, 1.06% engagement). |
| Crafty | LEGO Fortnite | gaming-fortnite | I'm Changing LEGO Fortnite Odyssey FOREVER! (MASSIVE CHANGES; Avengers x LEGO Fortnite Odyssey is HERE! Doomsday Update! (; Dana the Thief Stole My WHOLE Inventory in LEGO Fortnite Ody | Discord - Crafty's LEGO Fortnite Community: "Crafty is a trusted LEGO Fortnite content creator and a partner of Epic Games." Server tagged #Epicpartner #L; OdysseyWiki - Featured Creators: "The community voices Epic and LEGO point to first when something new ships. Crafty: Long-running LEGO Fortnit |
| JCM | gaming-fortnite | I Finally Found the Pirate Shop Token!; I Opened 100,000 Chests and FINALLY..; Gold to Unreal Legends Solo SPEEDRUN.. (Fortnite Reload) | Instagram - Xen (@xen.gg) clip repost: Xen (100K followers) reposted JCM's sniper clip as 'one of his best sniper performances'; a viewer commented ' |
| Metaa | gaming-fortnite | whats even going on | Lucky Block Pillars; why was this intense | Lucky Block Pillars; what was that fail | Fortnite Parkour 1v1 | FNCS Draft - Youtube Metaa tournament record: 5 FNCS results on record (2021-2025), best finish 28th at FNCS 2025 Major 2 Last Chance Qualifier (NA West).; FortClips - Featured Creator: Listed as a FortClips 'Featured Creator' with a community-surfaced clip (54K views). URL not preserved from th |
| SUJA² | gaming-fortnite | ¿Y SI POLLO ACABA SIENDO MEJOR QUE PETERBOT? | FINAL FNCS RE; CASTEO FNCS SOLO RELOAD - GRAN FINAL (COMPLETO); Con 22 años tiene la vida solucionada? | ViewGrid - Fortnite FNCS Global Championship 2026: SUJA named as the Spanish-language co-streamer for the FNCS Global Championship 2026 world final (Sep 26-27, 2; StreamStats - SUJA Twitch stats: SUJA: Twitch Partner, 1.3M followers, bio 'Me llaman El Profesor. Streamer, presentador y caster.' Peak 7,705  |
| Foekoe † | gaming-indie-reviews | Gone. Forgotten. Delisted.; What Is The Hardest Achievement In Terraria?; The Best $10 I've Ever Spent | Favoree user ratings: Favoree (channel discovery/review site) user ratings: Foekoe rated 3.6/5 by 7 users, who tagged it 'Funny, Con; YouTube video description (Foekoe): Peer-creator endorsement: Foekoe's 'The ULTIMATE Indie Game Guide' (1.1M views) features guest appearances fro |
| I Dream of Indie Games | gaming-indie-reviews | Do You Have the Balls for This Indie Game?; Thief: The Dark Project Remastered Review - A 3D Stealth Leg; This Indie Game Is a Beyblade-Inspired Pixel Fighter | ResetEra forum: ResetEra thread 'Where do you get your indie gaming news?': a poster lists 'second wind, i dream of indies, st; ResetEra forum: ResetEra thread 'How do you stay up-to-date on upcoming/new indie or AA releases?': 'This is a nice indie focu |
| Indie Game Clinic | gaming-indie-reviews | Indies Under the Knife: Troublesome Tiles [Dominae / Chainri; Patron's Questions: Q&A and Chat Stream [December 2026]; IUTK: Action Games [Snakes with Lasers / DashCatchSmash / Ec | Squeaky Ideas blog (indie dev): Squeaky Ideas dev blog: 'I came across a Youtuber called Indie Game Clinic that I HIGHLY recommend. They reall; DeveloperEducators best game-dev channels list: DeveloperEducators lists Indie Game Clinic among the best YouTube channels for learning game development in 20 |
| Macho Nacho Productions | gaming-variety-retro | GameCube HOMEBREW Just Got Really EASY; Making The 25th Anniversary XBOX That Microsoft Should Have; M2Slim FIRST LOOK! Unleash the Power of Your PS2 Slim! | Tom's Hardware: Tom's Hardware on his Xbox prototype rebuild: 'It's got insanely high production value, an original score, and; eviltoast forum - Favorite retrogaming Youtube channels?: Forum user (eviltoast): 'I like Macho Nacho Productions, I'm currently looking for 79K PS2 Slim to turn into U |
| Retro Bird | gaming-variety-retro | PS1 Games With the Best Graphics - Retro Bird; Is the NES the Greatest Console of All Time? - Retro Bird; Watch Me Justify Every Console | RetroGameTalk forum - What are your favorite retro gaming YouTube channels?: RetroGameTalk forum: 'Retro Bird - I like his style, very informative but also very funny' and 'Sega Lord X, N; Gaming Retro - My 5 Favorite Retro Gaming YouTube Channels: Gaming Retro blog: 'His humour and how he deals with certain topics are one of the reasons as to why Retro Bir |
| TechDweeb | gaming-variety-retro | WOW FOREVER on Amazon's Cheapest Mini PC; These Gaming Doodads Are Cute as Heck; The N64 Game That Would Have Changed History | Tech in Bengali / Reddit r/Games: Tech in Bengali: TechDweeb's DOS hidden gems video 'hit Reddit's r/Games... The channel has become essential v; Facebook retro handheld group: Facebook retro-handheld group: 'Multiple users point David toward the same creators - Retro Game Corps, TechDw |
| Maiorianus | history-ancient-civilisations | 472 AD: The Real Fall of Rome Nobody Talks About; Exploring Rome Shortly Before "The Fall" : What Would You Ha; Is This Channel Dead Now?? Game Over For Maiorianus?? | ThoughtLeaders 'The 30 Best History Channels on YouTube (2026)': Maiorianus listed among the best ancient history channels: 'Visual reconstructions that walk you through ancie; byzantine-empire.com 'The TOP 5 Byzantine History YouTubers': 'Majorianius: Great YouTube who focuses on Byzantine History and culture. He does a lot of speculation, but he |
| Michael Button † | history-ancient-civilisations | The First Civilization Might Be Underwater; We No Longer Know When Humans First Appeared; Scientists Just Discovered an Entire Mayan City... | Podcast Rex / Joe Rogan Experience guest listing: Michael Button appeared as a guest on the Joe Rogan Experience (August 2026, twice) to discuss ancient history; Streamforge top history YouTubers: Ranked #9 among top history YouTubers with 20.6M views in 12 months. |
| Brofessor Stein | history-general | The World's Most Cursed Places You Might Not Want To Visit; How The Most Infamous Popes Died; Every Notorious Dictator's Favorite Food | Streamforge Top 25 history YouTubers 2026: Streamforge 'Top 25 history YouTubers in 2026' ranks Brofessor Stein #2 by views: 'History list videos on how ; Favoree channel reviews: Favoree user rating: Brofessor Stein rated 5/5 (1 review), users found it 'Trustworthy' and 'Instructional' in |
| Crazy About Castles † | history-medieval-castles | How I Designed a Castle to Stop an Army; The Colossal Siege of Osaka Castle - The Winter Siege; The Most Insane Siege of the Middle Ages? - Chateau Gaillard | YouTube reaction video by Mark from the States: Reaction creator 'Mark from the States' made a full video reacting to its Carlisle Castle documentary titled '; YouTube video description (Manor & Mystery): History/ghost-story channel Manor & Mystery, in its Dover Castle film, points viewers to it: 'Related topic co |
| So Chateaux International | history-medieval-castles | Inside an Art Collector's French Chateau in Normandy.; They Bought an Abandoned French Chateau | Full Tour as Resto; Dampierre: Antoni Calmon's Chateau Is for Sale. His Sister E | TripAdvisor attraction review: TripAdvisor reviewer of Chateau de Meung-sur-Loire: 'For people who would like a sneak peek there is an outsta; Tattle Life forum thread: Tattle Life chateau-community thread lists 'So Chateaux (in English) tours of chateaus in France' among the ch |
| Iron Mike Metaldetecting | history-ww2-relic-hunting | WWII US Airborne Drop Zone: Parachute & Glider Relics Found; Berlin's Historic Dumpsite: Nazi-era Relics Everywhere!; Berlin's battlefield: Digging the Frontline -  Rare Find: St | Feedspot 80 Metal Detecting YouTubers 2026: Feedspot '80 Metal Detecting YouTubers You Must Follow in 2026' includes Iron Mike Metaldetecting (122K subs).; Instagram (@ironmikemetaldet) comments: Instagram reel of an MG42 ammo-belt find: 'Commenters respond with enthusiasm and praise, using fire emojis an |
| WW2HistoryHunter | history-ww2-relic-hunting | We Found a German MP-40 & Belt Buckles ! Here the SS met the; 80 years untouched: Relic hunting SS Hill , last defense of ; 80 Years Untouched.Thousands of WW2 Relics in Forgotten Tren | Hive.blog 7 mysterious things found by YouTubers: Hive.blog '7 mysterious things found by YouTubers' ranks WW2HistoryHunter's hidden-bunker discovery #3: 'WW2Hi |
| Asher's Day Virtual Learning for Kids † | kids | 11 year old builds flame shooting ROBOT FROM JUNK!; We Built a HORROR ROBOT From JUNK...; Kids Storytelling - Asher's Marvelous Underground Journey -  | Feedspot '60 Kids Learning YouTubers You Must Follow in 2026': 'Asher's Day is a fun and educational Channel made by kids for kids! Geared towards toddlers babies and even o; Educational App Store 'Fresh & Active YouTube Channels for Kids (2026)': Listed for ages 3-8, Fundamentals/Play; 'Asher's Day is a mother to 4 homeschooled children, so it's safe to s |
| Candy Heroes † | kids | Johny Johny Yes Papa | The Most Famous Kids Song! | Part 1 #; Who took the Cookie!? Was it FOX or RABBIT? Part 2; Splish Splash + Itsy Bitsy Spider + Rabbit and Turtle & More | iHeart artist page: Candy Heroes has an iHeart artist page with released singles (Itsy Bitsy Spider, Trick or Treat, Baa Baa Black; Audience evidence (youtuber.wiki stats): 384M total views; top videos: 127.5M-view Short with 497,838 likes, 50.9M-view 'Johny Johny Yes Mama' with 50, |
| Forest Of Light | music-celtic-relaxation | Soft Medieval Music For Focus & Study | The Grey Wizard’s Wi; Relaxing Medieval Music for Focus & Stress Relief | The Jour; Soft Medieval Music For Study & Reading | One More Chapter B | Third-party YouTube playlist '3 Hours of Fantasy Music - Best of 2024 [no AI]': Forest Of Light track included in a curated best-of-2024 fantasy music playlist explicitly excluding AI music  |
| Gooseberry | music-indie-artist | Heart Shaped Box In Germany #nirvana #cover #germany; Shoutout To This Creepy Mf For Keeping It Safe #brussels #sa; Sometimes Castles Just Appear Outta Thin Air Over Here #engl | Guitar World — '15 hotshot NYC guitarists you need to hear': Gooseberry ranked #1 on Guitar World's list of hotshot NYC guitarists to hear.; Eclectic Music Lover: 'One of the finest acts to emerge from the crowded New York City music scene'; 'I love this song and I love th |
| Shallou | music-indie-artist | you have waited long enough, finally finished this with @EMB; you and me on a boat #djset #chillhouse #shallou; actin pretty #djset | SparklyPrettyBriiiight music blog: On 'Heal' by MYRNE & Shallou: 'I love when two musical powerhouses unite to craft some truly amazing music... ; AllMusic biography: Shallou's 2018 release Souls reached the Top 25 in Billboard's Top Dance/Electronic Albums chart; toured with  |
| Orpheus Audio Academy | music-production | Why Your Music Content Isn't Working (And How to Fix It); Make Your Drums PUNCH HARDER (Easy Parallel Distortion Trick; Why Your Mix Sounds Muddy (And How To Fix It) | SynthCtrl 'Best Serum Tutorials': Features three Orpheus Audio Academy videos, calling one 'one of the best tutorials out there on how to make a; Inside The Mix podcast episode 123: Host Reagan Ramm featured as an expert guest on the Inside The Mix podcast. |
| The News Movement | news | Young people are having less sex… here’s why that might not ; Jensen Huang grilled over affair with alleged spy; Dolly Alderton's Pride and Prejudice delivers justice for Mr | MarketingKind — The future of media with Lotte Jones: MarketingKind interview with CCO Lotte Jones: 'If you are not yet following The News Movement, Recount and Cap; Simon Owens — The Business of Content: Simon Owens podcast/newsletter: 'The playbook behind one of the fastest-growing social-first newsrooms' — The  |
| Under The Desk News | news | Ilana Glazer Has Words for the Incoming Progressive Caucus: ; Progressive Fighters Prepare to "Get C*nty" | Hot & Bothered; Justice Starts with Investigating the Wealthiest Man in the  | Substack — A Way Into Under the Desk News (Amy Laurel Hegy): Substack essay by Amy Laurel Hegy: 'Under the Desk News shorts have been one of my favorite quick-hit ways to ; Little Green Footballs — Under the Desk News on the Killing of Nex Benedict: Little Green Footballs: 'If you aren't already following Under The Desk News on Instagram or Tik Tok, I highly |
| Life of Sterling Newton | pets-animals | Taking Sterling For A Groom After His Splenectomy; Not sure Colin had any food on his plate 😂 #goldenretriever; Taking My Golden On A Post Op Shopping Trip  | Toronto Star (Donna Paris): Calls Sterling 'the "virtual therapy" golden retriever... credited with helping his fans stay positive during ; HelloBark interview: 'Meet Sterling Newton. He's one of the most famous Golden Retrievers on social media thanks to his goofy antic |
| Cox n Crendor Podcast | podcast-comedy-conversational | Cosmo Comes Back with a Bang | Cox n Crendor In the Morning ; Why Aren't People Drinking Anymore? | Cox n Crendor In the M; Shameless and Blameless | Cox n Crendor In the Morning Podca | Apple Podcasts reviews (via search result): Apple Podcasts listener review: 'This podcast creates a well balanced nerd culture spin on current affairs... ; Pod Engine: Pod Engine: Cox n' Crendor averages 4.9 stars from 5,740 listener ratings (Apple 4.9 from 2,538; Spotify 5.0 f |
| Fear& | podcast-comedy-conversational | We are thankful for NO DRAMA | Fear&; The Return of Gianmarco Soresi | Fear&; The Streamer Awards Are Rigged! | Fear& | Tildes community thread: Tildes user: 'I listen to his podcast, Fear&, and +1 agree' - listener endorsing the show in a community discu; Pod Engine: Pod Engine: Fear& averages 4.7 stars from 6,357 listener ratings; authority score 79/100. |
| Friends Keep Secrets | podcast-comedy-conversational | Learning vibrato with Demi Lovato; Demi Lovato on being confident and insecure; Making guacamole with Demi Lovato | Apple Podcasts reviews via Reason.fm: Apple review: 'I love this show. The contrast between Benny, Dave and Kristin works great... They even have gu; Apple Podcasts reviews via Podbay: Apple review: 'It kills me to see low ratings. I absolutely love the three of you and what you bring onto the  |
| GOONS Podcast | podcast-comedy-conversational | THE LAST PODCAST BEFORE GTA 6 - GOONS #275; TheDooo has died. - GOONS #274; MCNASTY WENT LIVE WITH SLACKJAW - GOONS #273 | Apple Podcasts reviews via Podvertise: Apple review: 'These guys are amazeballs. Would recommend if you like to turn down your car volume from what t; Apple Podcasts reviews via Podvertise: Apple review: 'actually on my 8th run through now' - listener re-listening repeatedly. |
| Giggly Squad | podcast-comedy-conversational | and we haven't heard from grace since; Two types of athletes; Giggling about nail beds, holy water, and vegetarians with H | Her Campus - You should listen to Giggly Squad: Her Campus student writer: 'What makes this show so good? The authenticity of their friendship and their incre; Lemon8 - Giggly Squad and Friendship: Lemon8 listener post: 'If you haven't checked out the Giggly Squad yet, I'd highly recommend starting with som |
| Girls Gotta Eat | podcast-comedy-conversational | Hunting Wives, Holiday Movies, and Who's Been Benched; What's Actually Keeping Women Single (and Men too) feat. Mar; Holiday Feelings + Our Favorite Things | Her Campus - On This Episode of the Pod: Her Campus writer: 'GGE has been #1 on my podcast list since I was a senior in high school... This is the real; Her Campus - Your New Favorite Podcast: Her Campus writer: 'If you're not on the podcast move yet, give Girls Gotta Eat a listen and I promise you, it |
| Punchin' | podcast-comedy-conversational | Reacting To Our HATERS, Relationship Age Gaps & Max Balegde'; What Do You Think About Age Gaps?; The Housekeeper Drama... | Podscan / Rephonic ratings: Podscan lists Punchin' at 4.8 Apple rating and 4.9 Spotify rating; Rephonic reports 4.9/5 from 2,319 listener ; Listen Notes: Listen Notes ranks Punchin' in the global top 2% of podcasts (Listen Score 40). |
| AreYouGarbage? Comedy Podcast | podcast-comedy-interview | Crime Stoppers! | Are You Garbage Comedy Podcast w/ Kevin Ry; Buying an Armored Truck! | Are You Garbage Comedy Podcast; Bobby Lee Returns! | Are You Garbage Comedy Podcast | Comedyville 'Best Stand-Up Comedy Podcasts in 2026': Ranked #9 of 15 best stand-up comedy podcasts 2026: 'Are You Garbage? takes a simple idea and turns it into an; Spotify USA Comedy chart: Ranked #26 on Spotify's USA Comedy chart (Oct 29, 2026). |
| Handsome Podcast | podcast-comedy-interview | Parvati Shallow asks us about soulmates; It's an accidental book club!; Hmmmm is this Parvati Shallow and Cirie Fields question actu | GLAAD Media Awards: In March 2026 Handsome won the Outstanding Podcast award at the GLAAD Media Awards, 'recognized for its impact; Million Podcasts lists: Ranked #7 of 100 Best Funny Women Podcasts (4.9/5, 14K reviews) and #3 of 97 Best Questions and Answers Podcas |
| The Romesh Ranganathan Show | podcast-comedy-interview | Shanthi's Best Man Rant, Romesh's Roast Advice & Shark Attac; Tis the season for family games | Team Romesh or Team Shanth; Saoirse-Monica Jackson: Derry Girls, This City Is Ours & Chr | Great Pods critic reviews: Critic reviews 5.0/5: 'the fact that he's now got his own interview series is a real treat. It's some of the b; Podcast Rex / Apple ratings: 4.8 stars overall from 72 Apple ratings; 66 five-star reviews. |
| We Might Be Drunk Podcast | podcast-comedy-interview | Marc Maron w/ Mark Normand & Sam Morril - We Might Be Drunk ; Sam Tallent & Adam Ray w/ Mark Normand & Sam Morril; Marc Maron says it wasn't beef with Jerry Seinfeld. He just  | Spotify USA Comedy chart: Ranked #27 on Spotify's USA Comedy chart (Oct 29, 2026); #33 on Nov 21, 2026 — consistently in the US comedy t; Million Podcasts '49 Best Drunk Podcasts (2026)': Ranked #3: Apple rating 4.8/5, 2,778 reviews. |
| GOCast Podcast | podcast-gaming-pokemon | Pokémon GO December 2026: New Events, GO Pass & Gigantamax I; GOCast 391 - Study Now, Shiny Later | Pokémon GO Podcast; GOCast 390 - Wish Upon a Clefable | Pokémon GO Podcast | Feedspot 20 Best Mobile Game Podcasts 2026: Feedspot '20 Best Mobile Game Podcasts to Listen to in 2026' ranks GOCast #1: Apple rating 4.8/5, 540 reviews,; MillionPodcasts 87 Best Pokemon Podcasts 2026: MillionPodcasts '87 Best Pokemon Podcasts (2026)' lists GOCast #6, Apple rating 4.8/5. |
| Hidden Power Podcast | podcast-gaming-pokemon | The END of Pokémon's 30th Anniversary | ft LoreKeeperToby; Pokémon Winds & Waves: Everything We Know | ft Lockstin || A; NEW Gen 10 Region: Everything We Know | Apple Podcasts listener reviews: Apple Podcasts reviews (4.1/5, 38 ratings; 4.6/5, 34 ratings): 'This is the best Pokémon podcast of all time';; Pokemon Crossroads podcast spotlight: Pokemon Crossroads 'Podcast Central' spotlight: 'If you are in for a good listen about any Pokemon topic then  |
| PKMNcast | podcast-gaming-pokemon | Unboxing $110 Metal Poké Ball, Gen V Dream Ball; Updated Winds & Waves Release Timeline | Pokémon Podcast; Pokémon 30 Collectable Transit Cards | Audible podcast listing + listener reviews: Audible listing: 'It's Super Effective is an award-winning podcast and one of the most downloaded Pokémon-base; MillionPodcasts 87 Best Pokemon Podcasts 2026: MillionPodcasts '87 Best Pokemon Podcasts (2026)' ranks It's Super Effective #1, Apple rating 4.7/5 with 2,046 |
| PUCL Podcast | podcast-gaming-pokemon | Will Pokemon Winds and Waves Make the Right Decisions?; Pokémon Champions' Balance Changes Reveal A LOT; Pokémon Sun & Moon Are 10 Years Old... Have They Held Up? | AppTrigger Top 5 Pokemon Podcast shows: Viridian Forest / AppTrigger 'Top 5 Pokemon Podcast shows': PUCL ranked #3 - 'With high reviews on podcast str; PodParadise Apple Podcasts reviews / Bulbapedia: Apple Podcasts reviews via PodParadise: 'PUCL is the Best - I love PUCL and have watched every episode and the |
| Shadowless | podcast-gaming-pokemon | First Pokémon Winds and Waves Merch Officially Revealed!; Pokemon Is FINALLY Making Cards Easier to Get!; Pokémon Cards Are Getting EVEN MORE Expensive... | MillionPodcasts 27 Best Pokemon TCG Podcasts 2026: MillionPodcasts '27 Best Pokemon TCG Podcasts to Listen to (2026)' ranks Shadowless Podcast #4: Apple rating 4; Shadowless Podcast EP#280 listener comment (via Podscan): Podscan episode transcript, listener comment read on air: 'love the dynamic you two have. Thank you. Appreciat |
| AlchemistCEO Podcast With Dylan Vanas | podcast-interview | Why 80% of Successful Men Still Feel Empty Inside | Jon H. A; The Guy That Turned Down Shark Tank Offer | Nick Friedman Po; The Guy Who Invented the Webinar | Went From Drug House to $ | PodSEO - AlchemistCEO Podcast SEO Report: 5.0 stars from 11 ratings; '13 shows recommend it'. Ranks #8 on Apple for 'sales closing skills'.; Listen Notes: Listen Score 25, global rank TOP 10% of podcasts. |
| Liftoff with Keith Newman | podcast-interview | Bill Reichert on Raising Capital in a Tough Startup Market; Bill Reichert on AI's Impact in the Next 5 Years; Uber Could Have Licensed the Tech to Cabs. It Built a New Un | MillionPodcasts - Best 35 Silicon Valley Podcasts 2026: Ranked #32 of the Best 35 Silicon Valley Podcasts to listen to in 2026. Also #97 of 100 Best Startup Business ; Liftoff with Keith official site: Apple Podcasts 4.6 from 40 ratings; 156 conversations with founders, funders and operators since March 2021. |
| MMA History Podcast (TM) | podcast-interview | John Perretti: The UFC Matchmaker They Erased | MMA History ; Frank Shamrock: From Prison & Lion's Den to Pancrase Legend ; Stephen Quadros: The Fight Professor on Pride FC's Golden Ag | MillionPodcasts - 100 Best MMA Podcasts 2026: Ranked #23 of 100 Best MMA Podcasts (Nov 27, 2026). Apple rating 5/5 from 107 reviews.; Feedspot - 59 Best MMA Podcasts 2026: Ranked #21 of 59 Best MMA Podcasts. Apple rating 4.9/5, 135 reviews. |
| Spinnin Backfist MMA Show | podcast-interview | UFC SAUDI BETTING PREVIEW; Is this Izzy's Last Fight? - What Is Going On At CKB?; UFC QATAR BETTING PREVIEW | Barstool Sports - Spinnin Backfist show page: Official Barstool Sports MMA show: 'breaks down all the biggest MMA cards and interviews your favorite MMA per; MillionPodcasts - 100 Best MMA Podcasts 2026: Ranked #28 of 100 Best MMA Podcasts; Apple rating 4.7/5 from 52 reviews. URL not preserved from the original s |
| Concert Buddie | podcast-music-interview-collector | Surface Noise | Are Vinyl Collectors Being Played? RSDBF26 F; BACK JACK LIVE 2026 | First Concert in 51 Years! | Historic ; Surface Noise | Record Store Day Black Friday 2026: MUST-BUY | Vinyl Community Podcasts (Podbean/PODash): Concert Buddie is a regular host on the Vinyl Community Podcasts network; his Vinyl Summit 2026 recap (#425, O; Audible / Vintage Media Grading podcast: VMG invited 'special guest Chance from the YouTube channel Concert Buddie' for a deep dive into the Huey Lewis |
| Discogs † | podcast-music-interview-collector | 10 years ago today, Childish Gambino released 'Awaken My Lov; Dawn Richard doesn't bow down to industry norms #5RecordsWit; 5 Records With Midnight Generation #5RecordsWithDiscogs | Instagram (@discogs, 760K followers): The '5 Records With' series draws strong engagement (2.6K likes, 52 comments on the Midnight Generation reel);; Facebook user post: A fan announced 'Discogs has launched a new series focused on vinyl collecting and expresses enthusiasm about  |
| Safe & Sound Texas Audio Excursion | podcast-music-interview-collector | Sweet Vinyl Sugar Cube SC-1 Mini Returns in 2027! Only 200 U; The Audio Quest | The Realities of The Audio Journey In A Co; Texas David & NovisNick Post-Thanksgiving Louisiana De-Brief | Vinyl Record Manufacturing Association collaboration: The VRMA (industry body) chose Safe & Sound Texas as its collaborator for the 'INSIDE RECORD MANUFACTURING' se; Vinyl Community Podcasts / Listen Notes: David Bianco's interviews with legendary mastering engineer Bernie Grundman and RTI owner Don MacInnis are fea |
| The Vinyl Guide Podcast | podcast-music-interview-collector | Ep575: Lance Barresi - 20 Years of Permanent Records, Brown ; Mike Love - The Beach Boys (1941-2026) - The Vinyl Guide Int; Ep574: Hole "Live Through This" w Eric Erlandson | Million Podcasts '27 Best Vinyl Records Podcasts (2026)': Ranked #1 vinyl records podcast. Also #49 of 100 Best Music Podcasts and #28 of 100 Best Music Interview Podca; Apple Podcasts listener reviews (via Reason.fm): 'Nate Goyer is one hell of an interviewer!!... I started listening to NOFX because of The Vinyl Guide!!!' (Sco |
| Vinyl Rewind | podcast-music-interview-collector | From Losing 8,000 Records to Building Discogs | Vinyl Rewind; Rebuilding a collection after losing 8K records to a house f; The OST to the 1986 film "Aliens" is getting a new repress t | Social Discovery 'best YouTube channels' (arts/hobbies/collecting): Listed #11: 'Vinyl Rewind is devoted to vinyl records and the analogue lifestyle, mixing music history video e; GenXFan 'Best 80s & 90s Nostalgia YouTube Channels': Listed among best Gen X channels: 'Album reviews, cassette unboxings, and the music formats that Gen X grew up |
| Cheesehead TV | podcast-sports-nfl-team-fan | Packers Daily: Saints Game The Fulcrum Of the Season; 2026 CHTV Watch Party: Green Bay Packers vs New Orleans Sain; Packers Offense Falls Apart Without Watson | Million Podcasts NFC North podcasts: Cheesehead TV shows listed among the best NFC North podcasts; Packers Daily 4.7/5 (86 Apple reviews), Packer T; Million Podcasts Green Bay Packers podcasts: Cheesehead TV shows listed among the best Green Bay Packers podcasts. |
| Crown Global Media | podcast-sports-nfl-team-fan | Cowboys vs Seahawks: Can Dak Solve Seattle's Elite Defense?!; Jerry Jones Still Believes in Brian Schottenheimer?! + Seatt; Is Brian Schottenheimer's Job With The #DallasCowboys Safe?! | Facebook group 'Talking Cowboys' recommendation thread: Group member Randy Esch recommends Voch Lombardi & Bryan Broaddus's 'Doin' Alright' and Crown Global Media as  |
| DolphinsTalk Podcast Network | podcast-sports-nfl-team-fan | The Juice Birthday Spectacular! Celebrating #81 | The Fish T; Willis' Return: Is He Risking His Job Behind This O-Line? #s; Dolphins Offensive Line Regression: Penalties and Performanc | Feedspot '41 Best Miami Dolphins Podcasts': DolphinsTalk.com Daily Podcast ranked #3 of 41 best Miami Dolphins podcasts, Apple rating 4.6/5 with 610 revie; Apple Podcasts listener reviews via Apple listing: Listener reviews: 'One of my current favorites!' and 'The best Dolphins podcast around. Great draft coverage t |
| Locked On Cowboys | podcast-sports-nfl-team-fan | COWBOYS SQUAD SHOW: After the Thanksgiving Day collapse, how; UNDER FIRE: Cowboys HC Brian Schottenheimer MUST DELIVER vs.; The flaws in the team building strategy used by the #dallasc | Facebook group 'Talking Cowboys' recommendation thread: Group members recommend Locked On Cowboys as a go-to source for Cowboys coverage, in the same thread that reco |
| Locked On Packers † | podcast-sports-nfl-team-fan | PACKERS SQUAD SHOW: Can Jordan Love Save the Packers' Season; CROSSOVER THURSDAY: Will Green Bay Packers or New Orleans Sa; DOGS WANTED: Micah Parsons is RIGHT, Green Bay Packers' toug | Apple Podcasts reviews via Podbay: Positive reviewers: 'I highly recommend this balanced, intelligent podcast', 'hands down the best Packers podc; Instagram recommendation reel: Instagram user recommending Locked On Packers. |
| Stand-Up On The Spot | podcast-stand-up | Pennies are the New Pokémon Cards | Jeff Arcuri, Stand-Up On; Everyone Has a Weird Uncle | Kim Congdon, Stand-Up On the Sp; Self Driving Cars Get Me Nuts!!! | Brian Holtzman, Stand-Up  | Podtail — Recommended Stand-Up podcasts: Listed under Podtail's 'Recommended Stand-Up podcasts': 'Comedians go up with no prepared material, ask for au; Podzilla — Top 100 Stand Up Podcasts: Ranked #27 in the Top 100 Stand Up Podcasts chart: 'Stand-Up On The Spot — Comedians perform unscripted stand- |
| Black True Crime Podcast | podcast-true-crime | Listen to the FULL episode now wherever you get your fav pod; Dr. Rob and Kill: Ishola Oyenusi, A Lagos Outlaw; 4 CHILLING clips from the Ashley Bocanegra case | Feedspot '32 Best Black True Crime Podcasts': Ranked #4 on Feedspot's best Black true crime podcasts list.; Million Podcasts best-of lists: Listed among the best murder-mystery podcasts. Apple Podcasts rating 4.4/5 from 2,300 listener reviews. |
| Clues with Kaelyn Moore | podcast-true-crime | Adam Shacknai's bizarre 911 call; the horrifying scene where Rebecca Zahau was found; Two Deaths in 48 Hours: The Rebecca Zahau Mansion Mystery | Apple Podcasts reviews via reason.fm: Tikishark (Oct 2026): 'First off, I really like this show. I think it's well researched, balanced, and well pr; Instagram @cluespodcast reel comments: Comments overwhelmingly supportive: viewers repeatedly call Clues their favorite true-crime podcast, praise th |
| Crawlspace Podcast | podcast-true-crime | Who Killed The Girl In Saskatoon?; 717 // The Girl In Saskatoon w/ Laura Riste; 716 // Missing Joan Risch | Feedspot Crawlspace Media podcasts: Ranked #3 among Crawlspace Media podcasts on Feedspot.; Million Podcasts serial killer podcasts: Listed among the best serial-killer podcasts. |
| Crime Weekly | podcast-true-crime | She Called 911, Then Vanished; The Search Near Vanport Bridge; What Zachariah Schuck's Family Shared | Reddit via gummysearch (4.0/5): Reddit users: 'Her channel and Crime Weekly are tied for my number one favourite true-crime content' and 'I li; Facebook true crime group recommendation thread: Members recommending Crime Weekly in a recommendation thread. |
| Generation Why | podcast-true-crime | What Brought Hugues De La Plaza Outside? Generation Why #sho; Hugues de la Plaza: One big question... Generation Why #shor; Hugues De La Plaza: Locked inside. No sign of a break-in. Ge | Reddit via gummysearch (4.7/5, 23 reviews): Reddit users call it 'my absolute favorite' and praise it as 'well researched'.; McGill University library guide: McGill library guide lists Generation Why among recommended true crime podcasts. |
| Swindled | podcast-true-crime | The Darkness (Jaycee Wasso / Mazal Group) | Audio Podcast; The Chamber (The Oxford Recovery Center / Ocean Hyperbaric N; The New Formula (Abbott Laboratories / ByHeart) | Audio Podc | Reddit via gummysearch (4.8/5): Reddit users call Swindled 'one of the best' and praise its 'favorite sound design'.; Factinate best true crime podcasts: Included in Factinate's best true crime podcasts list. |
| True Crime Garage TV | podcast-true-crime | Why Johnny Can't Come Home /// True Crime Garage; Why Johnny Can't Come Home /// Part 2 /// 974; Why Johnny Can't Come Home /// True Crime Garage | Reddit via gummysearch (4.6/5, 35 reviews): Reddit users: 'my all time fav true crime podcast' and 'they do a lot of research and stick to the story'.; katiesnooks blog: Personal blog listing True Crime Garage among the author's favourite true crime podcasts. |
| Police Release | police-bodycam | Police Recruit Arrested at the Academy Over Secret Snapchats; Cocky Passenger Finally Gets What He Deserves at Airport; Wife Discovers Her Husband of 13 Years Is a Predator | YouTube video descriptions — Cop Cam Reactions and other bodycam channels: Cop Cam Reactions video description: 'Video Credits and a Huge Shoutout to: YouTube Channel: Police Release (@; YouTube video description — Real Crime Action: Real Crime Action video description carries the same credit: 'Video Credits and a Huge Shoutout Goes to: YouTu |
| Florida Bushman | prank-bushman | Bushman Prank: TOTAL FREAKOUT 2026!!; Best Female scares St. Augustine; Bushman prank: Learned the ULTIMATE Lesson at the Beach | Facebook comments on Florida Bushman reel: Facebook commenters 'largely express enjoyment and amusement... many praising the creator as a hero for making; YouTube - Texas Bushman collab video description: Texas Bushman: 'Watching his videos inspired me to want to try my first Bushman Prank 3 years ago' - a fellow  |
| Zamonination1 | prank-bushman | Bushman prank: She Put Her Friend Between Her and the Bush; Bushman prank; Bushman prank | Facebook comments on Zamonination1 reel: Facebook comments on a Zamonination1 bushman clip are 'overwhelmingly positive and amused... Many praise the c; Facebook post by Zamonination1: A Zamonination1 Genoa bushman compilation drew 130K likes / 490 comments on Facebook, with viewers laughing an |
| KFoltyns Universe † | prank-challenge | Whatever You Can Build, I'll Buy It!; Eating My Family's Last Meals..; I Let GOOGLE IMAGES DECIDE What I EAT For 24 HOURS | Facebook post by Alley Smith: Facebook user Alley Smith recommends Foltyn as 'a safe, kid-friendly gaming channel for children... finding th; YouTube comments via Trari: Trari 'What viewers say' on a KFoltyns Universe video: public YouTube comments 'Foltyn fam on Top' / 'Foltyn f |
| Blake Bachert | prank-public | Trolling As A DayTrader!; Fake Pro Bowler Ragebaits Real Pros; He Was So Confused! | Instagram comments: Instagram reel comments: 'viewers laughing at the prank and praising Blake as underrated and funny... one user; Instagram comments: Instagram drive-thru prank comments: 'brief and amused, highlighting the customer's quick "no" responses... th |
| Mook Spud † | prank-public | Giant Vape in College Lecture Prank; Cutting Angry Pokemon Scalpers in Line!; Fake Mannequin Screaming in Stores Prank! | iqfluence curated creator shortlist: iqfluence 'Youtubers Soundboard' curated top-creator shortlist includes Mook Spud (#11) with 2.71% engagement ; Instagram engagement: Instagram reel of the Pokemon scalper prank drew 14K likes / 170 comments; recent reels consistently 7K-14K li |
| Mr Fester | prank-public | They Thought I Was Serious About This Fish; What Happens When You Talk for the Starbucks Barista?; They Had No Idea What I Was Doing | Trari video coverage: Trari coverage of 'The Look on Her Face When I Called the Manager': the Short hit 5.6M views with 138,665 like; Trari story: Trari: 'The Walmart prank drew about half a million views in seven hours, and retail workers in the comments h |
| SHARK BYTES | science-marine-biology | Great White Sharks Have Flooded Into Nova Scotia (Here's Why; Humans Built a Canal, and It's a Disaster For This Sea; Ridiculous Shark Viral Videos You HAVE To See! | Instagram - Cicely, marine biologist, Shark Week recommendation roundup: Marine biologist Cicely (@cic_ocean) Shark Week 2026 recommendation roundup lists SHARK BYTES among the YouTub; Beyond Jaws podcast: Beyond Jaws podcast (shark scientists) featured him: 'building one of the fastest growing shark science channe |
| Animated Physics | science-space-physics | The Antimatter Crisis Nobody's Talking About in 2026!; I Wish Someone Explained Slow Light Like This!; The Clever Physics Of The Thorium Nuclear Clock! | AnandTech Forums - 'A modest collection of useful youtube channels and websites, for fun and easy learning about science': "These physics and mathematics series from Animated Physics are a great explanation how nature really works. T; PostSingularity Institute review: Thorium nuclear clock video rated 9/10: 'thoroughly grounded in peer-reviewed literature, correctly describes  |
| ParallaxNick | science-space-physics | The Carrington Event: The Day The Sun Went Mad; You Are Here: A Tourist's Guide to the Local Interstellar Ne; Project Hail Mary, Star Trek, and the Planet That Wasn't | Hacker News - Ask HN: Favorite YouTube channels under a million subscribers: Commenter recommendation: 'ParallaxNick, deep talk about space'. Also recommended in HN's 'YouTube Channels fo; Lemmy.ca: "Hey, let me recommend one of the best channels out there in the vast sea of science/history YouTube content,  |
| The ScienceVerse † | science-space-physics | The Scienceverse Returns; Exotic Matter Explained: The Physics That Breaks Gravity; Are Meat Alternatives Healthy? | West Texas A&M University (WTAMU) - Science Questions with Surprising Answers, 'Prominent YouTube Channels' list: The ScienceVerse listed among Prominent YouTube Channels alongside Vsauce, SciShow and Joe Scott on a universi; YouTube University index - wormholes topic: Featured the channel's 'Could Wormholes Exist? Exotic Matter Explained' (387K views) in its curated wormhole l |
| 1v1 Thoughts † | sports-basketball-1v1 | This Is Why Nasir Core WILL NEVER PLAY Lamar Peters! Part5; This Is Why Nasir Core WILL NEVER PLAY Lamar Peters! Part4; This Is Why Nasir Core WILL NEVER PLAY Lamar Peters! Part3 | YouTube - D Wave, 'When Delusional Hoopers Get COOKED!': Fellow 1v1 creator's video description: 'Shoutout to 1v1 thoughts for the fire reaction content!'; TubeAI stats: 48,400 subs, 15M views, 518 videos; listed as a similar channel to B Ellis and other 1v1 scene creators. |
| B Ellis | sports-basketball-1v1 | Scar Found his Way on The Throne...Scar vs Judah Breakdown! ; "HE NERVOUS!" Malik just NUKED Left Hand Dom & I love it! *B; Lamar DESTROYS Eugene German! Mike Harden Turned MENACE! BIL | ThoughtLeaders - B Ellis YouTube stats and sponsorship insights: "The channel's focus on detailed predictions, injury updates, and community challenges has attracted a dedicat; Instagram - The Next Chapter (@next22chapter) on B Ellis's Achilles injury: 390 comments on the injury post, 'dominated by encouragement, with dozens of users writing speedy recovery, pr |
| FinnOnTrack | sports-track-field | My Coach LEFT Me At a Gas Station After State?!; Are Your Track PRs Actually Good? (The Truth); My reaction to your vertical jump PR #trackandfield #jumping | CU Boulder Leeds School profile: University of Colorado Boulder (Leeds School of Business) profile: 'His online presence, Finnontrack, was buil; Skool community: Runs the 'Track World' Skool community for track athletes: 'Hey, welcome to FinnOnTrack Community! I'm Finn —  |
| The Final Leg Track & Field | sports-track-field | You Forgot About the Greatest 100m Race in History; Letsile Tebogo Calls Out Noah Lyles and Kenny Bednarek...Wha; Tina & Tia Clayton Separated? New Jamaican Track Clubs? | 20 | CITIUS MAG contributor bio: CITIUS MAG (leading US track media) lists Anderson Emerole as 'an analyst and contributor to CITIUS MAG. He ru; The Final Leg media kit: Own media kit: 'independent, track and field media outlet founded in 2018... With over five years of individua |
| Carl Barron | stand-up-comedy | Queuing at the Bank; Getting Caned; Mum Told Me To | Disciples of Comedy / carlbarron.com bio: Career record: 'five of the ten best-selling DVDs in Australia'; first release 'Carl Barron Live' is 'the coun; carlbarron.com press quotes: Press quotes on his official site: 'Carl Barron is an awesome standup comedian... I had tears in my eyes' (The |
| Jeff Arcuri | stand-up-comedy | All blacks #funny #jokes #crowdwork #standupcomedy #newzeala; Pitbull #funny #jokes #crowdwork #standupcomedy #dogs; Spent the day making real deliveries with Duane. #ad | Ticketmaster artist page / fan reviews: Ticketmaster bio: 'His subreddit, r/JeffArcuri, ranks in the top 1% of all subreddits, boasting over 235,000 a; Comedyville editorial guide: Comedyville guide 'Best Stand-Up Comedians for Every Comedy Style': 'Best for Crowd Work: Jeff Arcuri... Arcur |
| Gadget Gig | tech-gadgets | Best Portable Blender Under ₹2,000? NutriPro Mixer Grinder R; This Mini Kitchen Gadget Seals Open Packets in Seconds! Smar; CHEAP Gadgets From MEESHO! SASTE Gadgets Under ₹500 #meeshoh | Feedspot best-of list: Feedspot '20 Gadget YouTubers You Must Follow in 2026' includes Gadget Gig: 'Gadget Gig shares videos and revi; Awisee best-of list: Awisee 'The 8 Best Gadget YouTubers to Follow In 2026' (#7): 'Gadget Gig appeals to viewers who want deeper pe |
| SmartWatch Ticks † | tech-gadgets | ROGBID Model R5G Android 4G (SIM & BT Calling) Large 2.4" Am; ROGBID Model R5G Android 4G (SIM & BT Calling) Large 2.4" Am; DTNo.1 Elite E1 Screenless Fitness Tracker Smart Band IP69 H | Feedspot best-of list: Feedspot '30 Unboxing YouTubers You Must Follow in 2026' includes SmartWatch Ticks among must-follow unboxing ; findachannel.net niche list: findachannel.net '2026's 34 Best YouTube channels in the Smart Watches Niche' ranks SmartWatch Ticks #3 (1.8K  |
| Destination Well Known | travel-europe-city-guides | How To Spend 2 Perfect Days in London; 14 Mistakes Tourists ALWAYS Make in London; 12 Things I Wish I Knew Before Visiting the Faroe Islands | Destination Unlocked editorial list: Destination Unlocked's '5 Best Travel YouTube Channels 2026' picks it as 'Best for Avoiding Tourist Traps': 'H; DISboards community forum thread: DISboards forum user recommending travel shows lists '5. Destination Well Known (Europe)' alongside Wolters Wo |
| In the Mood for Life | travel-europe-city-guides | Best pasta in Florence! Osteria Pastella; Florence Travel Guide: Part One | Italy Travel | Medici, Uff; Best Things To Do in Florence, Italy: Duomo, Chianti Wine &  | Rick Steves Travel Forum: Rick Steves forum thread 'Using Travel Videos to decide where to go next': the opening poster says of In the M |
| Lifestyle Hal | travel-europe-city-guides | This Is the Thailand You Need to See at Least Once in Your L; This is Why Strasbourg Christmas Market is No.1; I Went to a Polish City I'd Never Heard Of | Lifestyle Hal C | Rick Steves Travel Forum: Rick Steves forum: 'Lifestyle Hal is a young, London-based travel blogger... We prefer his YouTube episodes, w; Fodor's Travel Talk Forums: Fodor's Travel Talk forum thread recommending Lifestyle Hal: 'Very professional... impressive knowledge of les |
| Love and London | travel-europe-city-guides | Haunted house but it's central London at Christmas time; I tested London's craziest festive activities, so you don't ; This free LDN museum is re-opening | Europe Unlocked curated creator guide: Europe Unlocked curated guide to UK lifestyle creators lists Love and London: 'Expert London guides: what is n; Society19 list: Society19 '10 YouTube Channels To Subscribe To If You Live In London' includes Love and London at #5: 'a very  |
| Memory Seekers | travel-europe-city-guides | Christmas at Britain's Greatest Palace - Blenheim Palace; Kenilworth Castle: Inside England's Most Formidable Castle R; Abergavenny Wales Town Walk: Uncovering Medieval Castles & H | Rick Steves Travel Forum: Rick Steves forum thread: 'I love the Memory Seekers! Their travel guides focus mainly on the UK... They are w; Amazing Travel Discoveries blog: Amazing Travel Discoveries blog on their Bamburgh Castle video: 'One thing we particularly enjoy about Memory  |
| the tour guy | travel-europe-city-guides | The Legend of the Tower of London Ravens; Tower of London: What to See & How to Visit (Crown Jewels + ; Venice on a Budget: How to See Everything for 500 euros | Rick Steves Travel Forum: Rick Steves forum thread: a regular poster lists channels they subscribe to and like: 'Away Together and The T; Instagram comments on @thetourguy reel: Instagram reel teaching Tube etiquette: 'The comment section is dominated by polite requests for the London su |
| Alex in Malta | travel-malta-guides | Visiting Malta in December 2026? Weather, Things to Do & Wha; Is Birżebbuġa Worth Visiting? Malta's Quiet South Coast; The Christmas Tree in Malta Is UP! Valletta Is Ready for Dec | Europe Unlocked curated Malta guide: 'The only Malta channel with real scale, and the closest thing the island has to a running record of itself'.; Reddit r/Malta recommendations: 'Alex in Malta has some good videos'; 'check out YouTuber Alex in Malta for current events. He posts frequentl |
| Englishman in Malta | travel-malta-guides | MALTA FERRY GUIDE 🇲🇹 Sliema to Valletta for Just €3! Timetab; Valletta,Malta 1 Hour Walking Adventure from Sliema Ferry – ; FROZEN FISH FROM LIDL! Restaurant Quality or DISAPPOINTMENT? | Europe Unlocked curated Malta guide: Calls him 'the most consistent publishing schedule on this page' and notes 'meet-ups with subscribers who have |
| A Tiny Nomad | travel-vlog | Solo Overnight in Cozy Camper Van Room; One Day at Overland Expo East (worth it?); Retro Autumn Nights | Drive-in & Roller Rink | BuyMeACoffee supporters: Supporter Johnny Rasanen: 'You are an inspiration. Love your channel... Watching your videos has helped inspir; Streamforge top-25 list: Ranked #12 in Streamforge's Top 25 travel micro-influencers 2026 (by 12-month views, 3.4M). |
| Callum Abroad | travel-vlog | Visiting The "Comfirmed" Noah's Ark Site; Karahantepe: 11,000-Year-Old Mystery Site; Göbeklitepe -This place rewrites the civilisation timeline! | WatchTVAbroad recommendation list: WatchTVAbroad 'Top 7 Under-the-Radar Travel YouTubers': 'Callum Abroad is a thrilling channel for those with a; Bored Panda: Bored Panda feature on his dark-tourism travels; readers called his thread 'absolutely insane' (in admiration) |
| Deanna Leigh | travel-vlog | The Side of India Nobody Talks About | Meghalaya; Looking to start you very own clothing company but don't kno; Behind the scenes of how sarees are made | Facebook comments: Facebook post of her Leishe village tour: commenters reacted 'with overwhelming positivity', one dubbing her '; Instagram comments: Instagram reel of her 3-month India journey: 'comment section is overwhelmingly positive, with users praising  |
| Fly Man Yann | travel-vlog | Close call at Bahrain airport!; $263/night Grand Executive Suite at the Hilton Kuala Lumpur; SEMIFINALS: Can Tiny MEA Beat Qatar Airways? | Enzer's World awards: Enzer's World 14th Annual Independent Online Recognitions 2026: named winner, 'Outstanding Web Channel/Page - ; Streamforge top-25 list: Ranked #19 in Streamforge's Top 25 travel micro-influencers 2026 (2.9M views in 12 months). |
| HongisBored | travel-vlog | What Gear Does A Singaporean YouTuber Use?; This Unknown Mall Hides Many Indie Shops; Is Frozen Ke Kou Mian any good? | Travel Tainan (Tainan City Government): Tainan City Government (Taiwan) partnered with HongisBored to promote the Dongshan Coffee Route, praising his ; Streamforge top-25 list: Ranked #5 in Streamforge's Top 25 travel micro-influencers 2026 (5.9M views in 12 months). |
| KSquared † | travel-vlog | I Wasn't Expecting QATAR To Look Like THIS…; I can't believe this flight was only $90 #iran; This is Riyadh, Saudi Arabia in 2026 | china.izy.cn travel guide curation: china.izy.cn curates KSquared's China vlogs as a dedicated travel-guide resource, extracting 'firsthand tips' ; Streamforge top-25 list: Ranked #14 in Streamforge's Top 25 travel micro-influencers 2026 (3.3M views in 12 months). |
| One Pack Wanderers | travel-vlog | Australia's strange 1000 mile road of nothingness; WA's Spectacular Southern Coast; Why Perth is our favorite city in Australia | Travel Vloggers best-of list: travelvloggers.com.au 'Best Travel Vloggers to Follow on YouTube in 2026' (#6): 'Tia and Cheveyo travel light,; WatchTVAbroad recommendation list: WatchTVAbroad 'Top 7 Under-the-Radar Travel YouTubers' (#1): 'their storytelling style coupled with authentic  |
| Sanur Diaries | travel-vlog | 8 Hours on an Indian Train. Pure Hell.; India, You're Doing My Head In.; Lucknow Just Fed Me the Best Bloody Food in India. | Facebook recommendation post: Facebook post by Peter Saunders: 'you need to follow this YouTube channel' (Sanur Diaries) for deeper knowledg; realestate.com.au: realestate.com.au feature: 'Adam Poskitt lives in Bali's Sanur region where he regularly uploads videos about  |
| Sarah Berkowitz | travel-vlog | She left us | The end of our New England trip; The SCARIEST 48 Hours of Van Life; The Most Colorful Week in Vermont | Stowe & Woodstock | Instagram comments: Instagram post comments: 'overwhelming positivity, focusing on Sarah's resilience... Many commenters expressed; Instagram comments: Instagram van-life post: 'comment section is uniformly celebratory, with dozens of viewers expressing happines |
| Tanner | travel-vlog | Japan's Busy Train That Lost Millions of Riders.; Tokyo's Train Spots Social Media Never Shows You; Revisiting Japan's Rural Train Station 20 Years Later | MetaFilter (Ask MeFi): MetaFilter recommendation, favorited by 3 users: 'If you have even a passing interest in trains, Tanner's vide; RMTransit collaboration: RMTransit (large transit channel) made a collab video 'Exploring Tokyo's UNIQUE Rail Stations (w/ Tanner's vid |
| The Narrowboat Pirate | travel-vlog | How Far Can We Cruise? Onwards to the Canal Breach!; My Narrowboat's NEW Room… The BIG Reveal!; The Dirty Reality of Owning a Narrowboat…ENGINE BAY! | Towpath Talk recommendation: Towpath Talk 'Towpath Watches': 'Videos from Heidi, AKA The Narrowboat Pirate, are always a joy to watch... He; Whilton Marina recommendation: Whilton Marina 'Our favourite narrowboat vlogging channels' lists Narrowboat Pirate: Heidi 'is passionate abou |
| Wanderer Writam | travel-vlog | The Red Soil Country | Beautiful Eco Resort Near Siuri Birbh; Egypt Tour Final Day | Hurghada to Cairo Desert Road Trip, N; Hurghada, Egypt | Red Sea Cruise, Orange Bay, Sea-Facing Res | GorkhaTV best-of list: GorkhaTV 'Darjeeling Travel Videos & Guides' best-of list features Wanderer Writam's homestay videos (e.g. Mim; Streamforge top lists: Ranked #13 in Streamforge's Top 25 travel micro-influencers 2026 and #6 in Streamforge's Top 10 luxury travel  |
| Yorkshire Lee | travel-vlog | I Flew to Prague to Find a PROPER Christmas Market!; I Thought Going Out on My LAST NIGHT in Benidorm Was a Good ; 10 Things You NEVER Knew About Benidorm! | YouTube video description (creator's own): His own video 'My SUBSCRIBERS Got Me BLACKOUT DRUNK in BENIDORM!' documents a subscriber meet-up at Fitzy's Ba; Streamforge top-25 list: Ranked #6 in Streamforge's Top 25 travel micro-influencers 2026 (4.7M views in 12 months). |
| Behind Criminal Minds † | true-crime-behavioural-analysis | Everything Mackenzie Shirilla Doesn't Want You To Know #thec; Mackenzie Shirilla | Everything The Crash Didn't Tell You | ; Chris Watts | Did The DA Give Nichol Kessinger Total Immunit | GummySearch Reddit review aggregate (r/TrueCrimeDiscussion, r/TrueCrime et al.): GummySearch aggregate of 289 Reddit reviews across true-crime subreddits rates Behind Criminal Minds 4.0/5: 'B; Facebook group (Free Darlie Routier) recommendation thread: Facebook true-crime group thread: commenters recommending coverage of the Darlie Routier case list 'Behind Cri |
| Crime Analyst | true-crime-behavioural-analysis | Inside the Mind of a Predator: Profiling Russell Brand, Rape; Profiling a Coercive Controller and Stalker with Ruth Dodswo; The System Protects Him | Podpage listener reviews (Crime Analyst): Podpage listener reviews: 'I enjoy listening to Crime Analyst... respectful, thoughtful and thorough analysis'; crime-analyst.com 5-star review: 5-star review on her own site: 'Great expert analysis Laura on Nicola Bulley's case on crime analyst youtube.  |
| Hidden True Crime | true-crime-behavioural-analysis | The Tech That Reopened the Michelle Parker Case; The Last Time Cameras Saw All 3 of Them; Dad Refused to Tell Police Where His Baby Was... Then They H | Serialously with Annie Elise podcast (guest episode transcript): Serialously podcast host Annie Elise: 'They have an amazing YouTube channel and a podcast called Hidden True C |
| Police Science Dr † | true-crime-behavioural-analysis | Police Science Snippets Nr. 312; Police Science Snippets Nr. 311; Police Science Snippets Nr. 310 | PolicingTV feature interview: PolicingTV ran two dedicated feature interviews with the creator: 'Bridging the gap between police and researc; Castbox Best police Podcasts of 2026: Castbox 'Best police Podcasts of 2026' lists Police Science Dr Podcast (#7): 'Police Science Dr makes research |
| Profiling Evil | true-crime-behavioural-analysis | The Dingo Did it! Lindy Chamberlain Wrongly Convicted of Mur; Insider Tells About the Twelve Tribes Movement | Profiling E; 08 Hell Zones of the Predator | Profiling Evil | Feedspot 30 Crime YouTubers You Must Follow in 2026: Feedspot '30 Crime YouTubers You Must Follow in 2026' includes Profiling Evil: 'The Profiling Evil YouTube Cha; Apple Podcasts reviews: Apple Podcasts rating 4.8 out of 5 from 231 reviews for the Profiling Evil podcast. |
| Scott Rouse | true-crime-behavioural-analysis | Prince Harry on This Morning: Watch His Body Language; Trump, Xi & Putin: Who Looked Like the REAL Power?; Trump, Xi & Putin: What Trump's Body Language Reveals | QVC community forum thread: QVC community thread: 'Scott Rouse Behavior Analysist answers questions from viewers and breaks down and decod; SocialDiscovery best psychology channels list: SocialDiscovery 'Psychology & human behavior: best YouTube channels in English' lists Scott Rouse at #3: 'Scot |
| Justice With Matt Johnson † | true-crime-contemporary-reporting | Inside the Crime Scene: Brooke Hanlon's Chilling Murder Myst; Death Row Drama: Will Christa Pike Get New Date With The Nee; Did You Catch What He Did? - Russell Brand Body Language Bre | Podseo podcast SEO report (Apple ratings + recommendations): True Crime DEADLINE rated 4.7 stars from 277 ratings, and '28 shows recommend it'.; Listen Notes: Listen Score 46, global rank Top 1% of podcasts. |
| TRUE CRIME Loser | true-crime-contemporary-reporting | Relaxing sounds out my NYC window; Caleb Flynn Interrogation Analysis PART 2; TCL Halloween 4 | Reddit via gummysearch: Reddit user: 'True Crime Loser has some great and genuinely funny content (without disrespecting victims), and; Kiwifarms true crime community thread: Forum user: 'This is pretty much the only true crime YouTube channel I actually watch'. |
| Ample Originals | true-crime-documentary | Police Ignore Missing Child | The Disappearance of Craig Cor; One of the last people to see her alive... #himalayas #nepal; 3 Arrested in Nepal Missing Person Case... But Did They Do I | Mystery Tribune editorial list: Mystery Tribune's '35 Best True Crime YouTube Channels in 2026' names Ample Originals 'Best new channel of 202; Television Asia Plus (trade press): Television Asia Plus and multiple trade outlets covered the launch: Ample Entertainment is 'the Emmy Award-win |
| Unmasked True Crime † | true-crime-documentary | JonBenet Ramsey: Shifting Stories & The Golf Club Mystery (P; JonBenet Ramsey: What Police Missed in the First 72 Hours; Idaho 4: Why Is Dylan Mortensen Still Being Blamed? | Feedspot editorial list: Feedspot's '30 Crime YouTubers You Must Follow in 2026' includes Unmasked True Crime (135K subs, since May 201; ThoughtLeaders channel profile: ThoughtLeaders' channel profile: 'Its approach is both educational and compelling, making it a respected sourc |
| Bloodline Interrogations † | true-crime-interrogation | 16-Year-Old Blames Boyfriend for Uncle's Murder, Has No Idea; Killer Couple Have No Idea They're About to Be Arrested for ; 18-Year-Old Thinks She Can Laugh Her Way Out, Has No Idea De | Universaul True Crime directory — editorial 'Our Take': Universaul True Crime's 'Our Take': 'Overall, Bloodline Interrogations is worth exploring if you enjoy the inv; CrimeTrakr channel directory: Listed in the CrimeTrakr true-crime channel directory: 'Bloodlines Interrogation explores police interrogation |
| Red Thread Interrogations | true-crime-interrogation | 18-Year-Old Killer Has No Idea She Was Caught On CCTV; Cop Fist Bumps His Teen "Friend" At Murder Scene - Has No Id; Cops Track Down Daughter Who Killed & GRILLED Her Own Mom | ytubeinfluencers.com — Top True Crime YouTube Channels: Included in ytubeinfluencers.com's curated 'Top True Crime YouTube Channels' list (617 channels): 'Red Thread  |
| Solved Files - Interrogations | true-crime-interrogation | Husband Discovers His Wife Has Been Hiding From Police for 4; Killer Has No Idea Cops Have His Murder on Video; Police Confront “Grieving” Ex With Her Own Text Messages | Facebook post by Moneyline Nyne: Facebook user Moneyline Nyne recommending viewers watch Solved Files on Tubi, 'describing it as a must-watch'.; Facebook post by Quita Crockson: Facebook user Quita Crockson recommending the Solved Files series on Tubi: 'compelling and binge-worthy, stati |
| The Crime Seen † | true-crime-interrogation | Wannabe Gangster Murders Gay Men To Hide His Secret Male Esc; Husband Realizes His Wife Is Trying To Kill Him To Start A N; Killer Mom Murders Family To Get Back At Baby Daddy - Gets I | ytubeinfluencers.com — Top True Crime YouTube Channels: Included in ytubeinfluencers.com's curated 'Top True Crime YouTube Channels' list (617 channels): 'Watch rare, |
| They CAUGHT me | true-crime-interrogation | Police Coworker spills the tea...; Officer Gets a Little Too Close to Her Boss; He thought he could lie his way out of a murder charge | ytubeinfluencers.com — Top True Crime YouTube Channels: Included in ytubeinfluencers.com's curated 'Top True Crime YouTube Channels' list (617 channels): 'They Caught; Corvisk — They CAUGHT me channel page: Corvisk case index lists 11 videos from this channel across 6 solved cases (e.g. Killing of Ted Shaughnessy, K |
| Cold Case Detective | true-crime-long-form-investigation | They Went Missing... Then They Were Found | 3+ Hour True Cri; The 12-Year-Old Who Vanished — And Left Something Behind in ; America's Strangest Unsolved Murder - Stabbed in a Circle Ar | AdamEnfroy.com best horror/true-crime channels list: AdamEnfroy '15 Best Horror YouTube Channels': 'Cold Case Detective explores some of the most puzzling missing ; GummySearch Reddit review aggregate: GummySearch aggregate of 289 Reddit reviews: a Redditor writes 'Dark Curiosity, Merc Docs, I also love Cold Ca |
| The Interview Room | true-crime-long-form-investigation | Was Nancy Guthrie's Crime Scene Manipulated? A Forensic Deep; Why your local Senator can't boss around the police #shorts ; Exposing the Contradictions in a High-Stakes Missing Person  | Mystery Tribune 35 Best True Crime YouTube Channels 2026: Mystery Tribune '35 Best True Crime YouTube Channels In 2026' ranks The Interview Room #34: 'A homicide detect; Apple Podcasts listener review: Apple Podcasts review (4.2/5 overall): 'Is absolutely without a doubt the most amazing knowledgeable YouTube t |
| True Crime with the Sarge | true-crime-long-form-investigation | Roll Call:; Court TV's Matt Johnson Joins the Sarge: Brooke Hanlon, Nata; Roll Call: Tessa Majors Killer Goes Free | Franklin Gibson | | Instagram (@court_dawg_daniel) reel: Instagram creator Court Dawg Daniel, after sitting in court next to the Sarge at the Rex Heuermann sentencing: |
| MK True Crime | true-crime-long-form-legal | The 30-Second Test Detectives Keep Skipping: Ashleigh Mercha; Diving into Karen Read's Civil Lawsuits, with Martin Radner; Did She Do It? Lawyers Debate Reasonable Doubt in Karen Read | Pod Engine / Apple Podcasts + Spotify ratings: Pod Engine: 'MK True Crime averages 4.5 stars from 869 listener ratings (Apple Podcasts and Spotify)' — 4.5 fr; Audible reviews: Audible listener review: 'I absolutely LOVE this podcast and can't get enough. It's fantastic hearing from the |
| Matt Orchard - Crime and Society | true-crime-long-form-legal | Can YOU Believe Laurie Shaver?; HE SAID/SHE SAID: An Ill-Fated Hike; CIRCUMSTANTIAL PROOF: The Case Against Nancy Brophy | Mystery Tribune best-of list: Mystery Tribune '35 Best True Crime YouTube Channels in 2026' (#22): 'Slow-burn documentaries for viewers who ; Dark Documentaries: Dark Documentaries 'Best Dark Documentary Channels on YouTube' (#7): 'Terrifically written, Orchard writes, na |
| Potentially Criminal | true-crime-long-form-legal | Khaya v. Cook County - SCOTUS Oral Arguments - LIVE (Attorne; SCOTUS Preview - Khaya v. Cook County (AR15 Bans); Russell Involves The US Marshals; Minnesota HRO Finally Ends | Kiwifarms LawTube thread: Kiwifarms LawTube community thread: 'I forgot Sean/Potentially Criminal! He's everyone's favorite acerbic tedd; Laid Back Law YouTube panels: Laid Back Law (Nate the Lawyer / Eric Hunley) repeatedly invites Potentially Criminal onto multi-lawyer panels |
| Black Girl Gone: A True Crime Podcast | true-crime-missing-persons | A Mother Murdered, a Daughter Still Missing...Where Is Arian; She Won Bunny of the Year. A Year Later, She Was Murdered | ; Her Father Reported Her Missing. Then He Was Charged With He | Refinery29 editorial: Refinery29 lists Black Girl Gone among '8 Black True Crime Podcasts To Listen To', praising Amara Cofer for de; Facebook recommendation post: Asia Moton recommends the podcast to followers who enjoy true crime; commenters confirm habitual listening and |
| Daphne's Case Files | true-crime-missing-persons | JACK & LILLY SULLIVAN "NEW" LIVE UPDATE TODAY; NANCY GUTHRIE "NEW DETAILS" YOU NEED TO SEE THIS; NANCY GUTHRIE "NEW DETAILS" CHECK THIS OUT | Parade editorial list: Parade ranked Daphne's Case Files #10 in '10 YouTubers Obsessed With the Nancy Guthrie Case', noting her detai; YouTube collabs / other creators: Other true-crime creators (Clutch Them Pearls, Drunk Turkey Show) repeatedly invite Daphne as a guest expert f |
| Locations Unknown | true-crime-missing-persons | Search for Austin King Shifts From Rescue to Recovery #short; He Reached Eagle Peak—Then Vanished Without a Trace #shorts; He Climbed an 11,000-Foot Peak in Hail—Was It Worth the Risk | Million Podcasts '97 Best Missing Person Podcasts (2026)': Locations Unknown ranked #36 of 97 best missing-person podcasts, Apple rating 4.4/5, 880 reviews.; Podscan 'Best Podcasts About Wilderness Survival': Listed among best wilderness-survival podcasts (PRS 73, 'Large Audience'): 'a podcast that dives into the myst |
| Missing Persons Mysteries With Steve Stockton | true-crime-missing-persons | THEY VANISHED! 3 Hour Missing Persons Mysteries Marathon wit; Halloween Special - Campfire Stories with Steve Stockton; People who VANISHED on Halloween! | Spreaker / National Park Mysteries show page: 'Steve Stockton is quickly becoming a household name both the True Crime and Paranormal Communities! With reco; Reddit recommendation aggregation (GummySearch): Redditors recommending true-crime channels name 'Missing Persons Mysteries' alongside Criminally Listed and ot |
| Delidiary † | vlog | It's a very busy time; Why I have been gone; Melbourne city trip and new furniture! | GameRant Sims YouTubers list (creator Deligracy): GameRant '10 YouTubers To Watch If You Want To Design The Perfect Sims House' includes Deligracy (#10): 'YouTu; Facebook Sims community recommendation thread (creator Deligracy): Facebook Sims community recommendation thread: a user asking for Sims creators to watch gets 'Deligracy' recom |
| Loud & Yass | life in my 20s | vlog | A week in Paris with all my friends; I filmed EVERYTHING on the brand trip... 🇫🇷; What you missed part 3 : Travel prep, we're going to Paris ! | Instagram (@loudandyass) comments: Instagram launch post for the Loud & Yass podcast (7.8K likes, 170 comments): 'The comment section erupts with; Instagram (@loudandyass) comments: Instagram Episode 2 announcement (1.1K likes, 19 comments): viewers write 'Keep going girl' and 'I am obsessed |
| What The Vlog | vlog | Autumn in Sofia. Rescued kitten. Preparing a new show! Theat; I love trying new things, and I love the pain #figureskating; US Open Vlog. How tennis players build a team. MIRRA ANDREEV | TennisNerd.net tennis player YouTube channels 2026: TennisNerd 'Tennis player YouTube channels: Who to follow in 2026': 'Kasatkina and her fiancee Zabiiako (an Ol; TennisUpToDate: TennisUpToDate: 'Both have gained notoriety by showing behind-the-scenes glimpses of the WTA tour... The chann |

### Thin passes / caveats — re-check candidates

These passed but rest on thinner evidence than the rest; flagged here rather than silently kept:

- **1v1 Thoughts** — One creator shoutout only.
- **Asher's Day Virtual Learning for Kids** — Passed on Feedspot/Educational App Store 2026 lists, but has pivoted from preschool learning videos to junk-robot Shorts; last long-form educational video 2025-03-15 (52 views).
- **Behind Criminal Minds** — Single Reddit review + one Facebook mention; last upload 2026-06-26 (~5 months ago).
- **Bloodline Interrogations** — Curated-list/editorial inclusion rather than direct fan praise.
- **Bryan Seeker** — Sparse uploads — latest 2026-08-04 after a 2+ year gap.
- **Candy Heroes** — Massive real-audience evidence (384M views, 127.5M-view Short, iHeart distribution); no parent/blog recommendation write-ups exist.
- **Crazy About Castles** — Videos disclose AI-assisted scripting/production (ElevenLabs); human-directed with original Blender 3D work.
- **Delidiary** — Praise evidence is for the creator Deligracy generally, not the vlog channel specifically.
- **Discogs** — Official brand channel of the Discogs marketplace, not an independent creator; passed on its "5 Records With" series.
- **Everyday BBQ & Cooking** — Passed on older editorial praise; recent uploads have drifted into sponsored product content (Best Buy deals, vacuum-sealer reviews).
- **Flat Tire Farm** — Curated-list inclusion rather than direct fan praise.
- **Foekoe** — Weakest pass: no Reddit/forum recommendation; rests on Favoree user ratings (3.6/5, 7 users) + peer-creator endorsement.
- **GEDEON DOC** — Upload cadence slowed; last upload 2026-08-30 (still within the ~6-month activity bar).
- **Jake Parker** — 2020 plagiarism allegations re: his Inktober book (recorded; channel still widely recommended).
- **Justice With Matt Johnson** — Ratings-based evidence (4.7/5 Apple, Podseo, Listen Notes Top 1%) rather than quoted recommendations.
- **KFoltyns Universe** — Thinnest pass in its batch: praise is one Facebook parent recommendation + fan comments; subs growing +11K/week.
- **KSquared** — Evidence is third-party curation, not direct fan quotes.
- **Locked On Packers** — Polarized Apple reviews (3.0/5, 44% 1-star) but genuine positive recommendations exist alongside the criticism.
- **Loud & Yass** — Praise is Instagram fan comments only (launch post: 7.8K likes, 170 positive comments).
- **Michael Button** — Content leans alternative-archaeology / Graham Hancock-adjacent, though he is an ancient history graduate and widely recommended (incl. two Joe Rogan appearances).
- **Mook Spud** — No Reddit/forum praise found; pass rests on very high engagement ratios + cross-platform presence.
- **Police Science Dr** — Professional recognition (two PolicingTV feature interviews, Castbox Best Police Podcasts 2026); YouTube views only 11-35 per video.
- **SmartWatch Ticks** — List inclusion only; recent videos draw ~200-670 views despite 167K subs.
- **Tavakkul Wild Kitchen** — Spin-off of the 7.2M-sub Wilderness Cooking channel, not a standalone small creator.
- **The Crime Seen** — ytubeinfluencers list only.
- **The ScienceVerse** — WTAMU "Prominent YouTube Channels" list only.
- **Unmasked True Crime** — Feedspot list + ThoughtLeaders description; curated-list pass.

### Good channels that failed — re-check later

- **Last Known Location** (true-crime-missing-persons) — genuinely high-quality sourced documentaries, failed solely for lack of any audience/word-of-mouth; re-check in a few months once it has had time to be discovered.
- **The Dead Ordinary** (true-crime-documentary) — high-quality original research, failed for no third-party praise; YouTube demonetised it twice for "generic or repetitive content".
- **Time Of Crime** (true-crime-long-form-investigation) — strong numbers (24K-291K views) but zero recommendations found.
- **Nature Sound Retreat / Mind & Spirit Relaxation with Music / Brennan Moore** — active, original and popular (13M-view top video; 4.15M-view Loch Ness video) but no quotable praise after 4 search angles each; re-check later.
- **Candy Heroes / Asher's Day / Discogs / Tavakkul Wild Kitchen** — passes with structural caveats (see thin-pass list); re-check whether they still belong if the bar tightens.
