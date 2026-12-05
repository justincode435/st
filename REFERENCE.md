# SmallTube — Big-creator reference map

Checked **2026-12-03**. Counts are approximate (YouTube rounds them) and move
daily — treat them as approximate, not exact. Sources are in
`big_creators.json` per creator.

**Rule:** every small channel's `similar_to` in `channels.json` is assigned
**only** from this map, in the channel's exact sub-genre. Sub-genres are
specific, not broad: `podcast-interview` (Joe Rogan — long-form interviews
with famous actors, MMA people, business/culture figures) and
`podcast-stand-up` (Kill Tony — live stand-up, bucket-pull comics, roast /
panel) are **different sub-genres and are never tied together**. The same
applies everywhere: true crime vs drama vs police/bodycam vs prank vs vlog
are separate, each with its own reference creators.

## Food review / Kids
- **food-review** — Best Ever Food Review Show (~12.2M, street-food trips / reviews), Mark Wiens (~11.6M), BeardMeatsFood (~6.9M, restaurant eating challenges / reviews). Review / eating, NOT how-to cooking — do not use the cooking-weeknight-budget / cooking-bbq-griddle references here.
- **kids** — Cocomelon - Nursery Rhymes (~203M), Vlad and Niki (~151M), Kids Diana Show (~138M), Like Nastya (~133M). Family-friendly / made-for-kids only. See README "Kids content" for the made-for-kids / COPPA / ads rules: no kids-specific data collection, extra care before any ads on kids pages.

**Update (research merge, 2026-12-03):** food-review (4 channels), kids (4)
and vlog (4) now have verified channels — see the per-sub-genre table in
`VERIFICATION.md`. The map below now has **82 keys**; the new keys added in
the merge are listed in the "New keys (research merge)" section at the end.

## Prank
- **prank-public** — NELK (~8.4M), Just For Laughs Gags (~14.2M), VitalyzdTv (~10.1M)
- **prank-bushman** — Texas BUSHMAN (~560K), Juanillo Bushman (~249K). No multi-million dedicated Bushman channel exists.
- **prank-challenge** — FaZe Rug (~30.1M, overnight challenges), Airrack (~19.7M, sneak-in endurance), Stokes Twins (~151M)

## Podcast
- **podcast-comedy-conversational** — Bad Friends (~2.51M), Good Mythical MORE (~4.46M)
- **podcast-comedy-interview** — Theo Von (~4.83M), Bert Kreischer (~1.52M)
- **podcast-interview** — Joe Rogan (~21.2M), Figuring Out with Raj Shamani (~23M), The Diary of a CEO (~22M)
- **podcast-stand-up** — Kill Tony (~2.82M), The 85 South Comedy Show (~2.9M)
- **podcast-gaming-pokemon** — MandJTV (~2.71M, topic), Kinda Funny Games (~312K, format)
- **podcast-music-interview-collector** — Drink Champs (~586K, format only; hip-hop, not collector). No large collector-focused music-interview channel exists.
- **podcast-sports-nfl-team-fan** — Cowboys Report by Chat Sports (~248K), Cheesehead TV (~140K), Locked On Cowboys (~23.8K). Team-fan podcasts are per-team and small; do not map to generic NFL shows. Locked On Packers was removed from this key in the merge — it is now a listed SmallTube channel itself (37.7K), so it cannot be a "big creator" reference.

## True crime / police
- **true-crime-interrogation** — JCS - Criminal Psychology (~5.64M), Dr Insanity (~6.3M)
- **true-crime-missing-persons** — Kendall Rae (~4.1M), Bailey Sarian (~8M), Danelle Hallan (~712K)
- **true-crime-behavioural-analysis** — Dr. Todd Grande (~1.7M), OUTLORE with Eleanor Neale (~2.85M)
- **true-crime-long-form-investigation** — MrBallen (~11.4M), Rotten Mango (~6.98M)
- **true-crime-long-form-legal** — Rotten Mango (~6.98M), Coffeehouse Crime (~2.21M)
- **true-crime-contemporary-reporting** — True Crime News (~5.57M), Law&Crime Network (~7.75M)
- **police-bodycam** — EXPLORE WITH US (~7.6M), Dr Insanity (~6.3M), **Midwest Safety (~5.03M, verified — best reference for narrated bodycam/dashcam pursuit stories)**

## Cooking / Science / History / DIY
- **cooking-weeknight-budget** — Joshua Weissman (~10.8M), Andy Cooks (~6.4M)
- **cooking-bbq-griddle** — Smokin' & Grillin with AB (~3.84M), BBQ Pit Boys (~2.23M)
- **science-space-physics** — PBS Space Time (~3.54M), Everyday Astronaut (~2.0M). Do not use Veritasium / Kurzgesagt here — broad science, not space/physics.
- **history-medieval-castles** — Shadiversity (~1.6M), Kings and Generals (~4.23M)
- **history-ww2-relic-hunting** — WWII METAL DETECTING (~611K), Metal Detecting WWII Battlegrounds (~609K)
- **diy-cabin-builds** — My Self Reliance (~2.21M), Erik Grankvist (~1.68M)
- **farm-life** — Ballerina Farm (~2.25M), Justin Rhodes (~1.13M), Gold Shaw Farm (~940K), Roots and Refuge Farm (~646K)

## Gaming / Travel / Music
- **gaming-indie-reviews** — Splattercatgaming (~994K), Northernlion (~1.39M)
- **gaming-variety-retro** — Cinemassacre (~4.05M), LGR (~1.82M)
- **travel-europe-city-guides** — Rick Steves' Europe (~2.09M), Wolters World (~1.2M)
- **music-celtic-relaxation** — Celtic Thunder (~661K). Thin lane: do not substitute general relaxation channels (Soothing Relaxation ~12.1M) — they are not Celtic.

## New keys (research merge, 2026-12-03)

All verified 2026-12-03; counts approximate. Sources in `big_creators.json`.

### Comedy / vlog
- **stand-up-comedy** — Gabriel Iglesias (~8.59M), Dry Bar Comedy (~3.09M), Comedy Central Stand-Up (~2.83M)
- **comedy-sketch** — Saturday Night Live (~17.6M, TV-show clip channel, not YouTube-native), Key & Peele (~7.39M), Studio C (~3.5M)
- **vlog** — Casey Neistat (~12.7M), Vlog Creations (~6.02M, primarily prank — Ross Smith, public pranks with granny), SteveWillDoIt (~1.82M, new channel; original 4M+ channel deleted Aug 2022, returned late 2025; stunt/challenge/gambling-heavy, daily vlogs live on @SteveWillDoItExtra ~298K)

### Podcast (true crime)
- **podcast-true-crime** — Crime Junkie (~710K, @crimejunkie — not @crimejunkiepodcast), Morbid (~137,708, @morbidpodcast — Choppity claims 680K, but Socialpruf/SocialCounts/PitchCentric agree ~137K; use 137,708), My Favorite Murder (~9,852, low-confidence — Mixerno 9,852 vs PitchCentric ~41K; huge on audio, small on YouTube), Sword and Scale (~410K, @swordandscaletv — not @swordandscale, Instagram)

### Documentary / drama
- **documentary** — DW Documentary (~6.54M), Real Stories (~6.77M), Free Documentary (~5.85M)
- **drama** — Dhar Mann Studios (~27.8M), DramatizeMe (~3.19M), Totally Studios (~960K)
- **true-crime-documentary** — MrBallen (~11.4M), Bailey Sarian (~8M), Kendall Rae (~4.1M) — reused from the existing keys with their sources

### Education / sports / music / DIY / tech / gaming (broad keys)
- **education** — TED (~27.8M), TED-Ed (~22.9M), CrashCourse (~17.2M), Khan Academy (~9.4M)
- **sports** — WWE (~114M), Dude Perfect (~62.9M), NBA (~24.7M), ESPN (~14.6M)
- **music** — T-Series (~315M), BLACKPINK (~101M), Justin Bieber (~79.3M), Taylor Swift (~63.4M) — broad pop key; chill-curation and indie-artist lanes have their own keys below
- **diy-home** — Home RenoVision DIY (~4.35M), Mr. Kate (~3.7M), This Old House (~2.34M)
- **tech-ai-education** (Update 67) — Two Minute Papers (~1.85M, vidIQ 2026-12-03), Matt Wolfe (~1.04M), AI Explained (~461K). Human-made AI education only — real people teaching how AI works, AI tools, AI news and tutorials. AI slop is rejected in this lane, as everywhere else.
- **tech-electronics-maker** (Update 67) — ElectroBOOM (~8.7M), GreatScott! (~2.1M). Electronics/maker channels (PCB design, test gear, RF, microcontrollers, home-lab builds), distinct from gadget-review tech-gadgets.
- **tech-gadgets** — Unbox Therapy (~25.6M), Mrwhosetheboss (~23M), MKBHD (~21.4M), Linus Tech Tips (~16.9M)
- **gaming** — PewDiePie (~109M), MrBeast Gaming (~63.1M), Markiplier (~39M), Ninja (~23.5M), SypherPK (~10.6M) — broad key; indie-reviews / variety-retro lanes have their own keys above

### Beauty / fitness / finance / cars / pets / film / news / art / challenges
- **beauty-fashion** — James Charles (~23.6M), Jeffree Star (~15.5M), NikkieTutorials (~15.4M), Michelle Phan (~8.5M, vidIQ 2026-11-12)
- **fitness-health** — Chloe Ting (~26.1M), ATHLEAN-X (~14.3M), MadFit (~11.7M), Pamela Reif (~10.8M, vidIQ 2026-11-30), Jeff Nippard (~8.8M, TrendReport 2026-12-01), Yoga With Adriene (~13.7M, vidIQ 2026-11-18)
- **finance-business** — Mark Tilbury (~9.51M), Graham Stephan (~5.18M), The Ramsey Show Highlights (~4.6M), Andrei Jikh (~3.43M, vidIQ 2026-12-01), Humphrey Yang (~2.1M, TrendReport 2026-11-30)
- **cars** — Supercar Blondie (~22.4M), ChrisFix (~11.3M), carwow (~11.1M), Top Gear (~9.6M)
- **pets-animals** — That Little Puff (~38.6M), ViralHog (~30.1M), The Dodo (~18.9M), Dean Schneider (~11.3M); plus We Love Animals (~7.01M, @We_Love_Animals — NOT "Love Animals" @LoveAnimalsUK, 52,100 subs, a different small channel) and The Pet Collective (~9.59M)
- **film-tv-animation** — Corridor Digital (~10.1M), CinemaSins (~9.1M), ScreenRant (~8.4M), Screen Junkies (~6.8M); plus CineFix (~3.71M)
- **news** — BBC News (~20.3M), CNN (~20.1M), ABC News (~20M)
- **art-design** — Art for Kids Hub (~10.7M), Jazza (~6.7M), Proko (~4.4M). Anna McNulty (~16.2M) is a gymnast/flexibility creator, NOT art — never use her as an art-design reference.
- **challenges-entertainment** — MrBeast (~529M), Stokes Twins (~151M), Alejo Igoa (~127M), Dude Perfect (~62.9M); plus Fukra Insaan (~13.6M)

### Travel / cooking / music (specific lanes)
- **travel-vlog** — Kara and Nate (~4.56M), Lost LeBlanc (~2.29M), Drew Binsky (~7.58M)
- **travel-walking-tours** — Prowalk Tours (~768K), 4K Urban Life (~359K), World Wanderings: 4K Walking Tours (~261K)
- **van-life** — Eamon & Bec (~1.33M), Flying The Nest (~1.25M), Kombi Life (~510K)
- **tiny-house-living** — Living Big In A Tiny House (~4.79M), Exploring Alternatives (~2.68M), Tiny House Giant Journey (~2M)
- **overlanding** — 4WD 24-7 (~1.51M), TrailRecon (~688K), Ronny Dahl (~602K)
- **living-abroad** (renamed from slow-travel 2026-12-04) — Harald Baldr (~2.4M), Eva zu Beck (~1.93M), Sorelle Amore (~1.01M)
- **urban-exploration** — Exploring With Josh (~4.85M), The Proper People (~1.59M), Steve Ronin (~1.06M)
- **cooking-home-recipes** — Gordon Ramsay (~22M), Jamie Oliver (~6.23M), Binging with Babish (~10.5M, @BingingwithBabish — the brand is "Babish Culinary Universe")
- **cooking-outdoor-fire** — Guga Foods (~5.94M), HowToBBQRight (~1.99M), Meat Church BBQ (~1.23M)
- **music-chill-curation** — MrSuicideSheep (~12.7M), Chill Nation (~10.7M), NoCopyrightSounds (~34.4M). "The Vibe Guide" could not be verified — do not use it.
- **music-indie-artist** — AJR (~4.24M), Bon Iver (~690K), Jeremy Zucker (~2.7M)
- **music-production** — Andrew Huang (~2.37M), In The Mix (~1.2M)

### Sports (specific lanes) / science / history
- **sports-track-field** — World Athletics (~2.54M), Olympics (~16.7M)
- **sports-basketball-1v1** — House of Highlights (~17.7M), Ballislife (~4.4M)
- **science-marine-biology** — BlueWorldTV (~1.3M), White Shark Ocean (~652K), Ocean Ramsey (~334K). MBARI and Shark Week could not be verified via YouTube search in this pass — do not use them until verified.
- **history-ancient-civilisations** — Fall of Civilizations (~1.53M), Invicta (~1.67M, @InvictaHistory — NOT @InvictaMetal, a metal band)
- **history-general** — Simple History (~5.12M), OverSimplified (~9.7M, @oversimplified, per TrendReport Nov 28, 2026)

### Additions to existing keys (merge, 2026-12-03)
- **prank-public** — + Nickxar (~1.13M), ThatWasEpic (~8.41M)
- **cooking-bbq-griddle** — + Guga Foods (~5.94M), HowToBBQRight (~1.99M), Meat Church BBQ (~1.23M)
- **kids** — + Super Simple Songs - Kids Songs (~47.4M), Little Baby Bum - Nursery Rhymes & Kids Songs (~41.6M)
- **food-review** — + The Food Ranger (~5.93M)
- **cross-lane copies (same verified entry listed in two keys where the lanes overlap):** Joshua Weissman + Andy Cooks also in cooking-home-recipes; Binging with Babish + Jamie Oliver also in cooking-weeknight-budget; Kara and Nate also in travel-europe-city-guides and travel-walking-tours; Drew Binsky + Lost LeBlanc + Wolters World also in travel-walking-tours; Wolters World also in travel-vlog; Kings and Generals also in history-ancient-civilisations and history-general; OverSimplified + Simple History also in history-ancient-civilisations; MrSuicideSheep + Chill Nation + NoCopyrightSounds also in music-indie-artist; ESPN also in sports-track-field; NBA also in sports-basketball-1v1; Just For Laughs Gags + Nickxar also in prank-bushman; Binging with Babish also in cooking-outdoor-fire.

### Tech / hobbies (new lanes, Update 73)
- **vintage-tech-restoration** — Odd Tinkering (~2.83M), The 8-Bit Guy (~1.46M), Restoration EG (~561K)
- **model-railroad** — Boulder Creek Railroad (~1.17M), Miniatur Wunderland (~939K), Sam'sTrains (~202K)
- **off-grid-living** — Off Grid w/ Jake & Nicolle (~2.56M), OFF GRID with DOUG & STACY (~1.32M), Wild Wonderful Off-Grid (~1.13M)
- **diesel-heaters** — Project Farm (~3.97M), UK Preppers Guide (~43.6K), John McK 47 (~22.4K)

### Gardens / comics / boats (new lanes, Update 73)
- **gardening** — Epic Gardening (~4.14M), Garden Answer (~2.07M), MIgardener (~1.4M)
- **minimalist-living** — Matt D'Avella (~4.06M), The Minimalists (~702K), Joshua Becker (~350K)
- **community-gardening** — GrowVeg (~1.15M), Huw Richards (~961K), Allotment Diary (~103K)
- **independent-comics** — Mark Crilley (~2.98M), Comicstorian (~3.13M), KeshArt (~810K), ComicTropes (~275K)
- **traditional-boat-building** — Sampson Boat Co (~597K), Acorn To Arabella (~171K), Tips from a Shipwright (~199K)

### Board games / history walks / solo female travel (new lanes, Update 73)
- **board-game-deep-dives** — Shut Up & Sit Down (~462K), Watch It Played (~432K), The Dice Tower (~364K)
- **local-history-walks** — Rick Steves' Europe (~2.09M), HONEST GUIDE (~1.87M), Map Men (~1.83M)
- **solo-travel** — Itchy Boots (~3.44M), Eva zu Beck (~1.93M), Sorelle Amore (~1.01M), Bald and Bankrupt (~4.55M), Indigo Traveller (~2.08M), Kurt Caz (~4.2M)

### RC cars (new lanes, Update 73)
- **rc-drift-cars** — RCDriftTok (~7.2M), The Motor Drift (~503K)
- **rc-drag-cars** — Oval RC (~1.7M)
- **rc-modifications** — Kevin Talbot (~3.6M), RCSparks Studio (~3.7M), RC HANDMADE (~799K)
- **rc-crawling** — Berm Peak Express (~1.2M)
- **rc-bashing** — Kevin Talbot (~3.6M), RCSparks Studio (~3.7M)

### Unboxing (new lanes, Update 73)
- **rc-unboxing** — Kevin Talbot (~3.63M), World of RC FANS (~2.37M), Oval RC (~1.74M)
- **unboxing-tech** — Unbox Therapy (~25.7M), Mrwhosetheboss (~23.2M), iJustine (~7.05M), Andru Edwards (~720K)

### Cameras / aquaponics / neurodivergent travel (new lanes, Update 73)
- **vintage-camera-collecting** — Willem Verbeeck (~445K), grainydays (~295K), Teo Crawford (~405K)
- **aquaponics** — Rob Bob's Aquaponics & Backyard Farm (~407K), Hoocho (~248K), Mahobi TM (~547K)
- **neurodivergent-travel** — Morgan Foley (~595K), FatheringAutism (~732K), Auticate (~249K)

### Storytelling (new lane, Update 73)
- **storytelling** — The Moth (~196K), StoryCorps (~345K), Storied (~1.14M)

### New lanes, Update 73 (beekeeping, retro-gaming-repair)
- **beekeeping** — Texas Beeworks (~2.04M), Mr. Mrs. Bee Rescue (~1.03M), bees (~899K), Flow Hive (~398K), David Burns (~196K)
- **retro-gaming-repair** — My Mate VINCE (~933K), The Retro Future (~654K), TronicsFix (~1.8M)
- **specialty-coffee** (renamed from small-time-coffee-roasting 2026-12-04) — James Hoffmann (~2.58M), Morgan Eckroth (~1.46M), Seattle Coffee Gear (~693K)
- **storytelling-kids** — Cool School (~2M), Little Fox - Kids Stories and Songs (~3.01M), StorylineOnline (~1.02M)
- **foraging** — BlackForager (~1.51M), Learn Your Land (~602K), Feral Foraging (~556K)


## New lanes, Update 79 (2026-12-04)
32 new lanes, 346 fully-vetted channels. Fishing is one broad lane covering all types (fly, spin, ice, saltwater, shore, boat). Bushcraft and survival are two separate lanes. Parent assignments: Crafts, Performing Arts and Learning are new parents; paranormal-ghost-hunting has no fitting parent and sits under "Other categories".

### Crafts
- **blacksmithing-metalwork** — Alec Steele (~3.37M), Black Beard Projects (~2.28M), Forged in Fire (~981K)
- **knitting-crochet** — naztazia (~2.35M), TL Yarn Crafts (~1.04M), Jayda InStitches (~692K), VeryPink Knits (~558K)
- **lego-brick-building** — Jangbricks (~1.36M), MandRproductions (~722K), BrickVault (~679K)
- **pottery-ceramics** — brett wulc (~2.39M), Florian Gadsby (~1.87M)
- **sewing-quilting** — withwendy (~1.48M), Missouri Star (~1.01M), SewVeryEasy (~516K)
- **woodworking** — Blacktail Studio (~3.47M), Steve Ramsey - Woodworking for Mere Mortals (~1.97M), Bourbon Moth Woodworking (~1.26M)

### DIY & Home
- **tiny-living** — Kirsten Dirksen (~2.2M), Tiny House Giant Journey (~1.9M), Tiny House Expedition (~603K)

### DIY & Home / Travel
- **bushcraft** — TA Outdoors (~2.5M), Joe Robinet (~1.5M), Corporals Corner (~1.1M)

### Food
- **cocktails-bartending** — Tipsy Bartender (~8.98M), How To Drink (~1.76M), Anders Erickson (~653K)

### History
- **mythology-folklore** — Overly Sarcastic Productions (~2.58M), See U in History / Mythology (~2.34M), Mythology & Fiction Explained (~1.55M)

### Learning
- **language-learning** — Learn French with Alexa (~2.48M), Butterfly Spanish (~1.69M), Langfocus (~1.54M), Learn German with Anja (~1.38M)

### Performing Arts
- **asmr** — Jojo's ASMR (~5.53M), Gibi ASMR (~5.23M), Gentle Whispering ASMR (~2.45M)
- **cosplay** — Kleiner Pixel (~2.33M), KamuiCosplay (~1.35M), Jessica Nigri (~1.21M)
- **dance** — 1MILLION Dance Studio (~26.4M), Matt Steffanina (~15.6M), Kyle Hanagami (~4.98M)
- **magic-card-tricks** — Chris Ramsay (~7.05M), Shin Lim (~1.29M), 52Kards (~1.12M)

### Sports
- **climbing-bouldering** — Magnus Midtbø (~3.7M), Adam Ondra (~649K)
- **cycling** — Global Cycling Network (~3.6M), Berm Peak (~2.8M), Global Mountain Bike Network (~2.1M)
- **fishing** — BlacktipH (~5.1M), Jon B. (~1.9M), LakeForkGuy (~1M)
- **hunting** — deermeatfordinner (~3.55M), Bowmar Bowhunting (~2.65M), MeatEater (~1.90M), The Hunting Public (~833K)
- **martial-arts** — fightTIPS (~3.43M), Tony Jeffries (~2M), Jesse Enkamp (~1.68M)
- **skateboarding** — Braille Skateboarding (~5.7M), ThrasherMagazine (~3.5M), The Berrics (~1.5M)

### Tech
- **3d-printing** — Maker's Muse (~1.4M), CNC Kitchen (~1.2M), 3D Printing Nerd (~1.1M), Thomas Sanladerer (~536K)
- **coding-programming** — freeCodeCamp.org (~12M), Fireship (~4.2M), Traversy Media (~2.4M)
- **tech-repair** — JerryRigEverything (~10.4M), Phone Repair Guru (~6.3M), iFixit (~1.3M), Hugh Jeffreys (~1.01M)
- **watches** — Nico Leonard (~2.1M), Teddy Baldassarre (~1.5M), Wristwatch Revival (~1.23M), Watchfinder & Co. (~1.17M)

### Tech / RC
- **drones-fpv** — FliteTest (~2.1M), Drone Racing League (~1.6M), Mr Steele (~562K)

### Travel
- **camping** — Outdoor Boys (~21.2M), Steve Wallis (~2.17M), The Outdoor Gear Review (~775K)
- **sailing** — Sailing La Vagabonde (~2M), Sailing SV Delos (~1M), Gone with the Wynns (~723K)
- **prepping** (renamed from survival 2026-12-04) — Canadian Prepper (~1.4M), City Prepping (~1.2M), Sensible Prepper (~895K), Black Scout Survival (~700K)

### Vehicles
- **aviation-planes** — Mentour Pilot (~2.6M), Captain Joe (~1.7M), 74 Gear (~1.4M)

### Art & Comics
- **photography** — Peter McKinnon (~6M), Jessica Kobeissi (~1.9M), Jared Polin (~1.5M)

### Other categories
- **paranormal-ghost-hunting** — Sam and Colby (~16.8M), The Paranormal Files (~1.49M), Twin Paranormal (~1.43M)

## New lanes, Update 81 (2026-12-04)
9 new lanes, 111 fully-vetted channels. Sports-general is one broad lane covering sports with no lane of their own (surfing inside it — 4 of its 12 channels — plus soccer, golf, tennis, volleyball, baseball, snowboarding, skiing, parkour); there is no separate surfing lane. Collecting is a new parent (pokemon-collecting, coin-collecting, military-collecting, plus vintage-camera-collecting moved in from "Other categories"). Aquariums has no fitting parent and sits under "Other categories" alongside pets-animals. No re-files: Baker Bettie stays in cooking-home-recipes and the five fishkeeping channels stay in pets-animals (see VERIFICATION.md).

### Crafts
- **glassblowing** — 2BGlass (~1.37M), Eric Blows Glass (~931K), Raiffe (~708K)
- **leatherworking** — Corter Leather (~720K), Little King Goods (~570K)

### DIY & Home
- **interior-design** — Mr. Kate (~3.7M), Lone Fox (~1.78M), Alexandra Gater (~1.0M), Nick Lewis (~809K), Studio McGee (~642K)

### Food
- **baking** — Rosanna Pansino (~14.8M), Preppy Kitchen (~6.3M), How To Cake It (~4.2M), Bigger Bolder Baking (~2.9M), Cupcake Jemma (~2.6M), Joy of Baking (~1.6M), benjaminthebaker (~1.4M)

### Sports
- **sports-general** — surfing: Blind Surfer Pete Gustin (~2.52M), World Surf League (~1.75M), Jamie O'Brien (~1.38M); soccer: F2Freestylers (~13.9M), Unisport (~5.5M), AllAttack (~3.93M); golf: Rick Shiels Golf (~3.09M), Good Good (~2.18M), Danny Maude (~1.74M); tennis: Wimbledon (~2.67M), Tennis TV (~2.21M), US Open (~1.89M); volleyball: Volleyball World (~4.73M), Elevate Yourself (~916K); baseball: MLB (~7.5M), Jomboy Media (~2.35M), Baseball Doesn't Exist (~1.08M); snowboarding: Red Bull Snow (~1.12M), SnowboardProCamp (~673K); skiing: Candide Thovex (~576K); parkour: STORROR (~11.03M), Ronnie Street Stunts (~2.46M), TappBrothers (~1.20M)

### Collecting
- **pokemon-collecting** — PokeRev (~3.3M), UnlistedLeaf (~2.7M), Deep Pocket Monster (~2.4M), RealBreakingNate (~2.1M), Leonhart (~2.0M)
- **coin-collecting** — The Coin Channel (~1.47M), Couch Collectibles (~1M)
- **military-collecting** — World War Wisdom (~940K), Forgotten Weapons (~3.16M), Metal Detecting WWII Battlegrounds (~609K)

### Other categories
- **aquariums** — SerpaDesign (~2.04M), CoralFish12g (~1.99M), The King of DIY (~1.67M), Aquarium Co-Op (~1.14M), MD Fish Tanks (~1.04M), Green Aqua (~617K)

## New lanes, Update 88 (2026-12-04)
83 new fully-vetted channels added (2,061 -> 2,144 total, 145 -> 171 lanes). 234 pending channels dropped for failing the channel-self word-of-mouth rule or other bars (see VERIFICATION.md). Two new parents: **Pets** (aquariums, pets-animals, dog-training, cat-care, bird-keeping, reptile-keeping) and **Crypto** (crypto-news, crypto-gaming — crypto-news has no vetted channels yet, so the lane is listed but empty). **Fortnite** is the single allowed single-game lane (Justin, 2026-12-04): exactly one Fortnite category in the whole site, under the Gaming parent alongside pc-gaming, 9 channels, **cap 25 creators** (stricter than the general 40-per-lane cap). The 9 Fortnite channels live there and nowhere else — not in gaming-variety-retro, not in the general pc-gaming lane. A full placement audit moved 62 existing channels to better-fitting lanes (see VERIFICATION.md); tiny-living now has 1 channel left (Jarrod Tocci) — dissolving the lane is an open decision for Justin. Storm-chasing-weather has 1 channel (Convective Chronicles); the three near-500K storm chasers (Brandon Copic, Live Storms Media, StormChasingVideo) all failed the WOM bar and were not merged. Mycology and fermentation lanes were not created (0 passes; psilocybin channels excluded outright under the standing no-psychoactive-drug rule). Motorcycles and book-reviews lanes were not created (0 passes). Homebrewing keeps all 15 that pass (not trimmed to ~10).

### Pets
- **bird-keeping** — Alen AxP (~1.06M), That Little Puff (~38.60M), The Dodo (~18.90M), ViralHog (~30.10M)
- **cat-care** — Jackson Galaxy (~2.60M), Kitten Lady (~1.70M), Cole and Marmalade (~1.40M), Cat Man Chris (~939K)
- **dog-training** — The Dodo (~18.90M), The Pet Collective (~9.59M), Dean Schneider (~11.30M), ViralHog (~30.10M)
- **reptile-keeping** — Snake Discovery (~3.51M), Clint's Reptiles (~993K), New England Reptile Distributors (~885K), Kamp Kenan (~868K)

### Crypto
- **crypto-gaming** — Crypto Bros (~1.25M), Vortex: Next Gen (~1.60M)

### Gaming
- **fortnite** — Ninja (~23.50M), SypherPK (~10.60M)
- **pc-gaming** — IGN (~19M), gameranx (~8.60M), jackfrags (~5M), The Gaming Merchant (~1.03M), Digital Foundry (~1.30M), Skill Up (~1.30M), LegacyKillaHD (~724K), Karmakut (~699K), The Salt Factory (~563K), RandomGaminginHD (~560K), GVMERS (~540K), Testing Games (~540K)
- **sim-racing** — aarava (~869K), Tiametmarduk (~741K)

### Sports
- **archery** — Clay Hayes (~1.02M), World Archery (~652K), Lars Andersen (~638K)
- **calisthenics** — ATHLEAN-X (~14.30M), MadFit (~11.70M), Jeff Nippard (~8.80M)
- **trail-running** — Beau Miles (~876K), The Run Experience (~675K)
- **yoga** — Yoga With Adriene (~13.70M), Breathe and Flow (~4.24M), Yoga with Kassandra (~3.36M), Charlie Follows (~1.49M), Yoga With Bird (~1.13M), Fightmaster Yoga (~738K), Travis Eliot (~572K), Yoga With Tim (~540K), Pamela Reif (~10.80M), Chloe Ting (~26.10M)

### Travel
- **rv-living** — Keep Your Daydream (~569K), Tiny House Giant Journey (~2M), Kirsten Dirksen (~2.20M), Kara and Nate (~4.56M), Lost LeBlanc (~2.29M)

### DIY & Home
- **bonsai** — Bonsai Tricks And a Lot More (~1.19M), Bonsai and Gardening Zone (~1.04M), Bonsai Empire (~567K), Herons Bonsai (~518K)
- **home-cleaning-tidying** — Clean My Space (~2.16M), Clutterbug (~1.31M), Clean That Up (~1.41M), That Practical Mom (~1.35M), The Minimal Mom (~884K), Matt D'Avella (~4.06M), The Minimalists (~702K)
- **home-repair** — This Old House (~2.30M), Everyday Home Repairs (~1.32M), See Jane Drill (~1.10M), Home Repair Tutor (~720K)

### Crafts
- **arts-crafts** — 5-Minute Crafts (~80.50M), Craft it Up (~18.90M), Blossom (~12.90M), Moriah Elizabeth (~10.98M)
- **candle-soap-making** — Royalty Soaps (~931K), Bramble Berry (~697K)

### Vehicles
- **car-repair** — ChrisFix (~11.30M), Scotty Kilmer (~6.70M), EricTheCarGuy (~1.82M), 1A Auto (~2.90M), South Main Auto (~1.01M), carwow (~11.10M), Supercar Blondie (~22.40M)
- **car-restoration** — Vice Grip Garage (~2.60M), Jay Leno's Garage (~4M), Hagerty (~3.89M), ChrisFix (~11.30M), carwow (~11.10M), Top Gear (~9.60M)

### Food
- **homebrewing** — Golden Hive Mead (~1.18M), Still It (~510K)

### Science
- **astrophotography** — AstroBackyard (~538K), Chuck's Astrophotography (~695K)
- **rockhounding-geology** — The Crystal Collector (~689K), PioneerPauly (~939K), Michigan Rocks (~600K), Ask Jeff Williams (~527K), Atlas Pro (~1.28M), Dan Hurd (~1.52M)
- **storm-chasing-weather** — Ryan Hall, Y'all (~3.57M), Max Velocity (~2.25M), Reed Timmer (~2.14M), Pecos Hank (~1.25M), The Weather Channel (~1.40M)

### Tech
- **pc-repair** — JayzTwoCents (~4.36M), Gamers Nexus (~2.75M), Greg Salazar (~900K), Tech YES City (~626K)
- **pc-reviews** — Linus Tech Tips (~16.90M), JayzTwoCents (~4.40M), GamersNexus (~2.80M), Hardware Unboxed (~1.20M)

## How to add a new channel (matching rule)
1. Watch/read the channel and decide its **one specific sub-genre** from the list above (add a new sub-genre to this file only if you first research its big creators the same way).
2. Pick its `similar_to` **only** from that sub-genre's list in this file.
3. Write a 2–3 sentence `why_similar` in your own words saying **what** is similar (format, tone, topics, guests) — not just the genre name.
4. Write a short original `blurb` and a `watch_first` recommendation.
5. Verify its subscriber count (< 500,000) and its RSS feed, and record both in `channels.json` / `VERIFICATION.md`.

## Update 92 merge (2026-12-04/05): 16 new lanes, 84 channels, 2,385 total
- New lanes: birdwatching (Science), djing-mixing (Music), golf (Sports), horse-riding-equestrian (Sports), jewelry-making (Crafts), lock-picking (DIY & Home), parenting-family-life (unparented — Other categories), skiing-snowboarding (Sports), sneaker-collecting (Collecting), speedcubing (Gaming), speedrunning (Gaming), study-productivity (Learning), surfing (Sports), tea-culture (Food), theatre-stage (Performing Arts), vinyl-collecting (Collecting). Sports parent now 16 subs (Justin-approved, over cap). Golf Sidekick moved sports-general → golf; Surf Simply, Barefoot Surf, Surfing With Noz moved sports-general → surfing.
- Map notes: speedrunning anchors SmallAnt, Summoning Salt, Karl Jobst, ryukahr. Golf anchors Rick Shiels Golf, Good Good, Grant Horvat Golf, Bob Does Sports, Danny Maude, Peter Finch Golf, Bryan Bros Golf (Chris Ryan Golf / Mark Crossfield dropped at merge — barely over cap and not re-verifiable live). Tea-culture has NO >500K anchor — peer anchors Mei Leaf, Jesse's Teahouse, West China Tea. Vinyl anchors are nearest big music channels (The Needle Drop, Professor of Rock), not vinyl channels. Jewelry has one >500K anchor (Beadaholique) plus in-lane peers Nancy Hamilton and Perfectly Twisted Jewelry Tutorials.
