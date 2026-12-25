# Corkbark: Missing Features And Competitor Check (2026-12-25)

This is on branch `claude/corkbark-gaps`. It is research only: no app code was changed. The sibling study for Siphon is
`docs/playbook/siphon-gaps-2026-12.md`. This report names other apps so the evidence can be checked, but none of their names
should go into the app or the store text.

**How it was done**
- **Corkbark's features** come from reading the code on `main` at `8546da2` (`apps/reptile/www`: `rapp.js`, `rmodel.js`,
  `rbreed.js`, `rbreedui.js`, `rvet.js`, `rsitter.js`, `rshare.js`, `rguide*.js`, `rstore.js`, `rbilling.js`), not only the
  store text (`store/reptile/listing.md`).
- **Free and Pro:** Free has every feature for 5 active animals. Pro removes the limit for $3.99/mo, $29.99/yr or
  $69.99 lifetime. **No feature is Pro-only today.** Every recommendation below is marked Free to keep that promise.
  "Pro?" marks the few that could be Pro-only if that is ever wanted.
- **Competitors:** I opened no app store or vendor page. Every competitor feature comes from **web search snippets** of
  App Store and Play listings, vendor support pages (MorphMarket), directories (appshunter, mwm.ai) and forums
  (ball-pythons.net, MorphMarket community). Accessed 2026-12-25.
  - **[S]** means it was seen in a snippet of a store listing or the vendor's own page.
  - **[R]** means it came only from a review, a forum or a third-party snippet.
  - A blank cell means "not seen", not "doesn't have it".
  - Before quoting any of these in a listing or an ad, open the real page.
- **Names not found under the names in the brief:** "Gecko Track", "HerpTrack", "ReptiLog", "Animal Logic", "Herp Keeper",
  and an Exo Terra or Zoo Med logbook app. iHerp's own site never appeared, so everything about iHerp is from forums [R].
  Apps that did turn up instead were Reptile Scan, Husbandry.Pro, HerpVille, Scutely, ReptiDex, Gecko keeper and Reptile Rocket.
- **The owner's rule:** don't make the app cumbersome. Every item says where it would live in screens that exist today
  (Animals, Today, Log, Money, More, the animal page, the Log sheet, the Freezer) and how many taps it adds. **None of them
  adds a tab.** The common path (open, tap Done on Today, close) never gains a tap. Anything new sits behind a field
  that is already there or inside a screen that already exists.

## What Corkbark Has Today (From The Code)

- **Animals:** groups (Snakes, Lizards, Amphibians, Turtles, Other). Details cover species, morph, hets, sex, life stage,
  hatched, acquired, enclosure, breeder / source, lineage, notes, a photo timeline with captions, and Before & After.
  Archive keeps the history.
- **Log kinds:** Fed, Refused (with a retry date), Weight, Shed (Complete, Pieces, Stuck, Eye Caps), In Blue, Care, Waste,
  Handled, Cleaned, Vet, Note, Temp / Humidity reading, Medication course and Dose Given, Moved, Paired, Clutch,
  Bulb Changed, Gear, Brumation (start / end), Purchase, Sale. Undo comes after every save, and every entry can be edited.
- **Feeding:**
  - Each animal is on a schedule, log-only, or not tracked.
  - Feed day of the week, or the weekend after payday.
  - In Blue pauses feeding reminders.
  - Brumation pauses feeding and gives weigh-in reminders.
  - Prey % of body weight shows Time To Size Up or Prey Too Big.
  - Insect picks for amphibians and insect eaters (fruit flies, springtails, crickets, dubia, BSFL, mealworms, isopods,
    nightcrawlers, fruit diet). A `dusted` flag exists in the data.
- **Care:** six fixed schedules (Misting, Fresh Water, Spot Clean, Substrate Change, Calcium / Vitamins, Soak). Gear (heat
  mats, up to 3) has Replace Every. Bulbs (T5 HO, T8, Compact, Mercury Vapor, up to 4) have a Replace By date and a reminder
  3 weeks before. Temp and humidity targets warn when a reading is off.
- **Today:** one list of feeds, care, doses, gear, UVB, brumation weigh-ins, shed soon, an empty or low freezer, and low or
  expiring supplies, each with one-tap Done. There is a home-screen widget and a daily reminder.
- **Health:** Vet entry, medication courses (a dose a day on Today), a quarantine countdown, and the **Vet Sheet PDF** (one
  animal, made on the phone).
- **New Arrival Checklist**, from the care guide.
- **Breeding:** pairing stages (Paired, Lock, Ovulation, Pre-lay Shed, Gravid), clutches (eggs, good vs slugs, incubator,
  method, candling, losses, hatches), live births, a hatch window from the guide's incubation bands, hatchlings turned into
  animals (carrying dam, sire, clutch), and seasons with hatch rate.
- **Freezer** (frozen feeders by size, with cost, weeks left and online orders), **Supplies** (Plenty, Low, Out, expiry) and
  **Money** (in, spent, net; fees, platform, seller).
- **Care guide:** 333 species, Compare, Can Share An Enclosure?, and Use These Settings.
- **Sharing:**
  - Share Animal image.
  - Share Enclosure collage.
  - Growth charts (weight, length, sheds, feeds a month).
  - Pet Sitter Sheet (free; PDF, PNG or text).
- **Data:** search, CSV export, a one-file backup with photos, no account, offline. There is also an owner-only Home Assistant sync.

## 1. Missing Features, Ranked

The ranking weighs how many of the 12 example animals each item helps and how often, divided by how big it is to build.
- **Sizes:** **S** is under half a day, **M** is 1–2 days, and **L** is several days or needs a server.
- **Extra Taps** is what it adds to the path where it lives. "0" means it only shows something or is optional.
- **Beats Or Matches** says whether it would put Corkbark ahead of what competitors were seen to advertise, or level with them.

| # | Feature | Who It Helps | Size | Free / Pro | Where It Lives · Extra Taps | Beats Or Matches | Why |
|---|---|---|---|---|---|---|---|
| 1 | **Your Own Care Items** (beyond the fixed six) | Everyone: tortoise Outdoor Time, chameleon Mister Refill, dart frog Leaf Litter Top-Up, Bioactive Reseed (springtails / isopods), Nail / Beak Check, Weigh Every N Days, Thermostat Probe Check | M | Free | Edit Animal → Care Schedules: an "Add Your Own" row (name + every N days). Each item shows on Today like Misting · 0 taps on the common path | Matches (ReptiTrack recurring care schedules [S]; Reptile Rocket auto-repeat events [S]) | The six fixed keys (`CARE` in `rmodel.js`) cover snakes but not half of what a frog, chameleon or tortoise keeper does weekly. This one change answers about a third of the day-in-the-life gaps below without a new screen. |
| 2 | **Away Dates** | Everyone who travels | S | Free | Pet Sitter Sheet → its dates (already saved in `db.settings.sitter`) get an "I'm Away" switch. Nothing goes Late on Today while away, and feeding counts again from the day you're back · 0–1 taps | Beats (none seen) | Coming home to 12 "Late" rows makes the list useless. The sitter dates already exist. |
| 3 | **Done For All Due** (feeding day for a rack, misting for all frogs) | Snake racks, frog rooms | S | Free | Today: each group header (Feeding, Care) gets "Done For All N", which opens one sheet listing the animals with each one's usual prey pre-filled. Untick any that refused · 2 taps instead of N | Matches (bulk feeding in iHerp [R], MorphMarket [S], HerpVille [S], Reptile Rocket [S], Reptile Scan [S]) | The most widely advertised feature Corkbark lacks. Siphon has Log For Several Tanks to copy. |
| 4 | **Live Feeder Cultures** (roaches, crickets, fruit fly cultures, BSFL, isopods / springtails as cleanup crews) | Dart frogs, geckos, beardie, chameleon | M | Free | The Freezer page becomes "Freezer & Feeders": a Cultures section with Started date, Restart Every N days (fruit fly cultures), Feed / Water the colony as a care item, and Plenty / Low / Crashed. Shows on Today like the freezer · 0 taps on the common path | Beats (ReptiTrack advertises feeder *inventory* [S]; colony care not seen) | The Freezer only counts frozen prey. Live feeders are a daily job that only Supplies' Plenty / Low touches today. Leaflitter's colony rules can be reused for isopods. |
| 5 | **Dusting And Supplements On The Feed** | Leopard and crested geckos, beardie, chameleon, frogs | S | Free | Fed sheet for insect eaters: a chip row (Plain · Calcium · Calcium + D3 · Multivitamin), with the last-used chip remembered. Animal page shows "D3 Last: 5 Days Ago" · 0 taps when you keep the default | Beats (none seen) | The `dusted` flag is already in the data and the sample frogs. Keepers rotate calcium, D3 and multivitamins on a pattern, and getting it wrong causes metabolic bone disease. A fixed "Calcium / Vitamins" schedule can't say *which* powder. |
| 6 | **Fecal Tests And Parasite History** | Quarantine, new arrivals, wild-caught, tortoise, chameleon | S | Free | Vet sheet → "Fecal Test" with result chips (Negative · Positive + what · Pending). Quarantine's end shows "Fecal: Not Done Yet". A yearly "Next Fecal" can be one of #1's care items. It prints on the Vet Sheet · 0 taps on the common path | Beats (vet and medication records seen in only 3 apps, fecal not seen) | A fecal test is the standard quarantine exit step. Today it's free text in a Vet note, so nothing can say "this animal's last fecal was Negative, 8 Months Ago". |
| 7 | **Vet Contact And Yearly Checkup** | Everyone | S | Free | Details → Vet (clinic, phone), shared by default across animals. "Checkup Every 12 Months" as a care item. The phone number goes on the Vet Sheet and the Pet Sitter Sheet · 0 taps | Matches | Sitters need the vet's number. The Sitter Sheet has contacts but the animal record doesn't. |
| 8 | **Family Tree** (parents, siblings, offspring) | Breeders | S | Free | Animal page → Details: "Parents: Luna × Atlas" and "Offspring: 14 (3 Clutches)", each a link. It reads the `dam` / `sire` / `clutchId` that hatchlings already carry · 0 taps | Matches (pedigrees: Scutely, ReptiDex, Husbandry.Pro [S]) | The data is already saved. Only the view is missing. |
| 9 | **For Sale List And Hand-Over File** | Breeders, anyone rehoming | M | Free (Pro?) | Animal page → Share gets "For Sale" (price, sex, morph, hatched, and the Share Animal image) and "Hand Over Records" (a file holding just that animal's history, which the buyer opens in Corkbark to add the animal with every feed, shed and weight). Sale entry gets Shipped (date, carrier, tracking) and Arrived OK / DOA · 1–2 taps, only when selling | Matches (record transfer: ReptiDex, Scutely [S]; buyers asked MorphMarket for "sales cards" [R]) | Buyers ask for feeding records. Doing it as a file keeps "no account". The share image code exists already. |
| 10 | **Enclosure QR Labels** | Racks, rooms, sitters | S–M | Free | Animal page → Share → "Print Label": name, species, morph, sex, hatched, and a QR that opens the animal in Corkbark (deep link). A sheet of labels for every animal, from More · 0 taps on the common path | Matches (QR or barcode labels: MorphMarket, Husbandry.Pro, Reptile Scan, HerpVille, Reptile Rocket, Time2Feed, ReptiTrack [S]) | The second most widely advertised feature. Scan the tub, land on the animal, tap Fed. A sitter can use it too. |
| 11 | **Import From Another App Or Sensor** (CSV) | Keepers switching apps; SwitchBot / Govee / Inkbird owners | M | Free | More → Backup & Restore → "Import A Spreadsheet": animals, feeds, sheds and weights from another app's CSV export, or temp / humidity readings from a sensor app's CSV onto an animal. It reuses Siphon's `importer.js` column finder · 0 taps on the common path | Beats for app import (none seen). Matches for sensors (Reptile Log's SwitchBot link [S], HabitatOS live sensors [S]) | Switching costs keep people on the apps they have, and years of feeding logs are the reason. A live sensor link would need accounts, so leave that to the Home Assistant extra. |
| 12 | **Refusal Streak Facts** | Ball pythons above all, winter feeders | S | Free | Animal page → Feeding: "Refused 4 In A Row Since Nov 2 · Weight −3% Since Last Meal" (facts only, no verdict) · 0 taps | Beats (Reptile Tracker's "feeding streaks" [S] are about fed days, not refusals) | Ball python keepers worry most about how long since the last meal and how much weight has been lost. Both numbers are already in the log. |
| 13 | **Outage Checklist** | Everyone | S | Free | More → Power Outage: what to do by group (wrap or insulate enclosures, heat packs, don't feed; snakes cope better than frogs with cold, frogs cope worse with heat). One tap logs a Note on every animal · 0 taps until needed | Beats (none seen) | Rare but frightening. It reuses #3's sheet for every animal. |
| 14 | **How Many (Group Records)** | Dart frog groups, feeder colonies, hatchling tubs | M | Free | Edit Animal → How Many (optional, default 1). The card shows "×4", Loss lowers it, and weights stay off unless turned on · 0 taps | Matches (Reptile Rocket "animal groups" [S]; MorphMarket groups / offspring groups [S]) | Keepers already name a record "Azureus Group". A count makes it honest. It's M because every count, Share and Money view has to respect it. Each group should still count as one animal for the free limit. |
| 15 | **Salads And Greens** for herbivores | Bearded dragon, tortoise, box turtle, crested gecko (CGD) | S | Free | Fed sheet: for lizards and turtles with a plant diet, food picks (Salad, Collards, Squash, CGD, Fruit) next to insects. It remembers the last one · 0 taps | Beats (none seen) | Today's quick food picks are insects only (`INSECTS` in `rapp.js`). A beardie eats salad daily and insects a few times a week. |
| 16 | **Morph / Genetics Calculator** | Ball python, leopard gecko and corn breeders | L | Pro? | Pairing sheet: "Possible Babies" from both parents' morph and hets, with odds · 0 taps | Matches (Scutely, Scute, Gecko keeper (Punnett), Husbandry.Pro [S]) | Common in breeder apps, but it needs a large, correct trait table (recessive, co-dominant, dominant, lethal combos such as Spider wobble and super Lemon Frost). A wrong answer here costs breeders money. Do it after the data work, starting with one species. |
| 17 | **Tadpoles And Morph-Outs** | Dart and tree frog breeders | S | Free | Clutch for amphibians: Hatched becomes "Tadpoles", and a "Morphed Out" step comes before hatchlings become animals · 0 taps | Beats (amphibian breeding not seen) | Frog breeding skips the "eggs → hatched" model for weeks. |
| 18 | **Running Cost** (power per enclosure) | Large rooms | S | Free | Gear and Bulbs get Watts. Money shows "About $X / Month To Run" at a kWh price · 0 taps | Beats (only ReptiManage tracks expenses [S]; running cost not seen) | The heat and UVB gear is already listed per animal. |
| 19 | **Shared Collection** (two phones) | Couples, staff | L (needs sync) | Pro | — | Matches (Reptile Scan Family Sharing [S]; ReptiTrack and ReptiDex sync with accounts [S]) | **Not now.** It breaks "no account" (DECISIONS). The owner-only Home Assistant sync covers Stephen. |
| 20 | **AI Morph / Species ID From A Photo** | Beginners | L | — | — | Matches (ReptiDex, Exotic Reptile Care [S]) | **Not recommended.** It needs a server and data leaving the phone, and morph ID from a photo is unreliable. The guide's species search already covers "what is this". |

## 2. Day In The Life: 12 Animals, One Keeper

**The keeper's animals:**
- Snakes: 2 ball pythons (one a winter non-feeder), a corn snake, a kingsnake
- Geckos and lizards: a female leopard gecko (lays infertile eggs), 2 crested geckos, a bearded dragon, a veiled chameleon on a mister
- Turtles: a Russian tortoise (outdoor pen and winter hibernation), a box turtle
- Amphibians: a group of 4 azureus dart frogs in a bioactive vivarium, a White's tree frog, a tiger salamander
- Feeders: a dubia colony, crickets, fruit fly cultures, and isopods and springtails as cleanup crews

**Key:** ✅ covered · 🟡 partly covered · ❌ not covered. "Corkbark today" was checked in the code on 2026-12-25.
"#" points to the ranked list.

### Daily

| Job | Corkbark Today | Where / Gap | How Corkbark Could Help |
|---|---|---|---|
| Feed the insect eaters (frogs, geckos, beardie, chameleon), dusted | 🟡 | Fed with insect picks; care "Calcium / Vitamins" schedule; `dusted` is in the data but not on the form | **Dusting chips on the Fed sheet** (#5) |
| Beardie and tortoise salad | 🟡 | Fed works; prey picks are insects only | **Greens picks** (#15) |
| Crested geckos: CGD in, old CGD out every 2–3 days | 🟡 | "Fruit Diet" pick; no "swap every 2 days" | A care item "CGD Swap Every 2 Days" (#1) |
| Mist frogs, chameleon, cresties | ✅ | Misting schedule, Today Done | **Done For All Due** for the 4 misted enclosures (#3) |
| Chameleon misting system: refill the reservoir, check the nozzles | ❌ | Not misting by hand, not gear | Care item "Mister Refill" / "Nozzle Clean" (#1) |
| Check basking and cool-side temps and humidity | ✅ | Temp / Humidity reading against targets with a warning | **Sensor CSV import** (#11) for those with SwitchBot or Govee |
| Fresh water, spot clean, poop check | ✅ | Fresh Water, Spot Clean; Waste entry | — |
| Feed the dubia colony and crickets, mist the springtail culture | ❌ | Supplies' Plenty / Low only | **Feeder Cultures** with their own care (#4) |
| Glance at what's due | ✅ | Today, widget, daily reminder | — |

### Weekly

| Job | Corkbark Today | Where / Gap | How Corkbark Could Help |
|---|---|---|---|
| Snake feeding day: frozen / thawed for 4 snakes | ✅ | Feed schedule, freezer count goes down, payday weekend, prey % | **Done For All Due** (#3) in 2 taps |
| A ball python refuses again | 🟡 | Refused with a retry date | **Refusal streak + weight since last meal** (#12) |
| Step prey up a size | ✅ | Prey % of body weight → Time To Size Up; freezer by size | — |
| Weigh the juveniles | 🟡 | Weight entry and graph; no "weigh every N days" except in brumation | "Weigh Every 14 Days" as a care item (#1) |
| Shed watch: blue, shed, stuck shed, soak | ✅ | In Blue pauses feeding, shed quality, Soak care, shed photo, next shed estimate | — |
| Restart fruit fly cultures (every 1–2 weeks) | ❌ | — | **Feeder Cultures** with Restart Every (#4) |
| Tortoise outdoor time in the pen (spring to fall) | ❌ | A Note | Care item "Outdoor Time" (#1). The box turtle too |
| Handling sessions | ✅ | Handled entry | — |
| Clean water bowls, soak the box turtle | ✅ | Fresh Water, Soak | — |

### Monthly And Yearly

| Job | Corkbark Today | Where / Gap | How Corkbark Could Help |
|---|---|---|---|
| Replace UVB tubes (T5 HO 12 months, T8 6 months) | ✅ | Bulbs with Replace By and a 3-week warning | **Better than any app seen.** Only Herpfiles has a UV bulb change date [S] |
| Check thermostat probes, heat mats, timers | 🟡 | Gear has Replace Every only | Care item "Thermostat Check" (#1) |
| Bioactive: top up leaf litter, reseed springtails / isopods, trim plants | ❌ | Substrate Change is the closest fit | Care items (#1); the cultures they come from (#4) |
| Full substrate change (non-bioactive) | ✅ | Substrate Change schedule | — |
| Restock frozen rodents | ✅ | Freezer: weeks left, cost, online orders, low warning | — |
| Restock calcium, D3, multivitamin, substrate | ✅ | Supplies Plenty / Low / Out and expiry | A shopping list made from Low items (Siphon idea #13) |
| Yearly vet checkup, fecal test | 🟡 | Vet entry, Vet Sheet PDF | **Fecal Tests** (#6), **Vet Contact + Checkup** (#7) |
| What did the room cost | ✅ | Money: in, spent, net, by animal | **Running Cost** of the power (#18) |

### Seasonal

| Job | Corkbark Today | Where / Gap | How Corkbark Could Help |
|---|---|---|---|
| Bearded dragon brumation | ✅ | Brumation start / end pauses feeding; weigh-in reminders | — |
| Tortoise hibernation (fridge or box, weigh every 1–2 weeks, temps 39–45 °F) | 🟡 | Brumation covers the pause and weigh-ins; there's no fridge temperature target during it | Optional "Hibernation Temps" on the brumation period, with a reading warning |
| Ball python winter fast | 🟡 | Refused entries | #12 shows how long it's been and the weight lost |
| Breeding season: pairing, locks, ovulation, pre-lay shed | ✅ | Pairing stages on the female | — |
| Leopard gecko lays (fertile or not), incubation | ✅ | Clutch, slugs, incubator, hatch window from the guide | — |
| Dart frog eggs → tadpoles → froglets | 🟡 | Clutch / hatch model is for eggs that hatch into babies | **Tadpoles and Morph-Outs** (#17) |
| Holidays: a sitter | ✅ | Pet Sitter Sheet (free) | **Away Dates** (#2), vet phone on the sheet (#7), QR labels (#10) |
| Summer heat or a winter power cut | ❌ | — | **Outage Checklist** (#13) |

### One-Off And Life Events

| Job | Corkbark Today | Where / Gap | How Corkbark Could Help |
|---|---|---|---|
| Plan a new species, build the enclosure | ✅ | Care guide (333 species), Compare, Can Share An Enclosure?, Use These Settings | — |
| New arrival and quarantine | ✅ | Arrival Checklist, quarantine countdown | Fecal result at quarantine end (#6) |
| Illness: stuck shed, respiratory infection, mites | ✅ | Vet, medication course, doses on Today, Vet Sheet PDF | — |
| Hatchlings become animals; who their parents are | 🟡 | Hatchlings carry dam / sire / clutch; nothing shows the tree | **Family Tree** (#8) |
| Sell, ship, hand over records | 🟡 | Sale with fee, platform, buyer; Share Animal image | **For Sale List + Hand-Over File + shipping details** (#9) |
| Switch from another app | ❌ | CSV export only | **Import a spreadsheet** (#11) |
| A group of frogs, or a tub of hatchlings | 🟡 | One record per animal, or a named record with no count | **How Many** (#14) |
| Morph planning before a pairing | ❌ | Morph and hets are text | **Genetics calculator** (#16), later |
| Death or escape | 🟡 | Archive; Note | A reason on Archive (Sold, Rehomed, Died, Escaped) is an S that rides along with #9 |

## 3. Competitors: What They Advertise, Next To Corkbark

All entries were accessed 2026-12-25 from search snippets only. None of the pages were read in full.
✅ advertised · — not seen (unknown). Corkbark's column is from the code.

| Area | Corkbark | Who Else Advertises It | Which Is Better, And Why |
|---|---|---|---|
| Feeding, sheds, weights, charts | ✅ Fed / Refused with retry, shed quality, weight graph, prey % | Everyone: MorphMarket (+ length) [S], ReptiTrack [S], Reptile Rocket [S], Husbandry.Pro (feeds vs weight gain) [S], iHerp [R] | **Corkbark**, for prey % with Time To Size Up and shed quality. Husbandry.Pro's feeds-vs-weight view is worth a look |
| Feeding reminders and overdue views | ✅ Today, widget, daily reminder, payday weekend, In Blue pause | ReptiTrack (Live Activity) [S], Reptile Rocket (blocks feeding too often) [S], HerpVille [S], Scute "needs attention" [S], Reptile Tracker [S] | **Corkbark** for In Blue and brumation pauses. Level otherwise |
| Bulk / rack logging | ❌ | iHerp [R], MorphMarket [S], HerpVille [S], Reptile Rocket [S], Reptile Scan (one scan feeds a rack) [S] | **Them.** Gap #3 |
| QR / barcode labels | ❌ | MorphMarket, Husbandry.Pro, Reptile Scan, HerpVille (printed cards), Reptile Rocket, Time2Feed, ReptiTrack [S]; Reptile Buddy [R] | **Them.** Gap #10 |
| Breeding: pairing → clutch → hatch | ✅ Pairing stages, clutches, candling, slugs, live births, hatch window from the guide, season hatch rate | MorphMarket Breeding Plans (due-in-7-days, idle pairs) [S], ReptiDex (per-egg) [S], Scutely (live-bearers) [S], HerpVille, Reptile Scan [S] | **About level, Corkbark ahead on the guide's incubation bands.** MorphMarket's "pair idle 30 days" nudge is a cheap idea to copy |
| Genetics calculator | ❌ | Scutely, Scute, Gecko keeper (Punnett, 11 leo morphs), Husbandry.Pro (custom tables) [S] | **Them.** Gap #16 (L) |
| Lineage / pedigree | 🟡 data only | Scutely, ReptiDex, Husbandry.Pro v2 [S] | **Them, cheaply fixed.** Gap #8 |
| Record transfer on sale | ❌ | ReptiDex, Scutely (also loans) [S] | **Them.** Gap #9, as a file, with no account |
| Feeders | ✅ Frozen freezer by size, cost, weeks left, orders | ReptiTrack feeder inventory [S]; Husbandry.Pro automatic feeder pick list [S] | **Corkbark** for frozen. **Nobody** for live cultures (gap #4) |
| Care schedules (misting, cleaning, water) | 🟡 six fixed kinds | ReptiTrack recurring care [S]; Herpfiles substrate changes [S]; Reptile Rocket auto-repeat [S] | **Them** for flexibility. Gap #1 |
| UVB and heat bulbs | ✅ Replace By per bulb type, 3-week warning | Herpfiles (UV bulb change date) [S] | **Corkbark** |
| Temp / humidity | ✅ Readings vs targets with a warning | HabitatOS live sensor + alerts [S]; Reptile Log SwitchBot [S]; Reptimo (species norms) [S]; ReptileCare (hot / cool side) [S] | **Them** for live sensors (they need hardware and accounts). Sensor CSV (#11) narrows it |
| Vet and medication | ✅ Vet entry, medication courses on Today, quarantine, **Vet Sheet PDF** | ReptiTrack, Reptile Tracker, Reptile Rocket (records) [S] | **Corkbark**: no other app was seen making a vet-ready PDF |
| Species guide | ✅ 333 species, Compare, Can Share?, Use These Settings | ReptiTrack (care refs, range maps, climate) [S]; Scutely HERPDEX (community voting) [S] | **Corkbark** for sourced entries and Use These Settings. ReptiTrack's climate data is a nice touch |
| Expenses and sales | ✅ Money: in, spent, net, fees, platform | ReptiManage [S] | **Corkbark** |
| Pet sitter | ✅ Pet Sitter Sheet | None seen | **Corkbark** |
| Photos and sharing | ✅ Timeline, Before & After, Share Animal, Share Enclosure | Reptile Rocket (photos) [S]; HerpVille (share a collection by link) [S] | **Corkbark** for the images |
| Marketplace / community | ❌ (shares out anywhere) | HerpVille (buy, sell, messaging) [S]; MorphMarket (marketplace) | **Different bet.** Needs servers and moderation |
| Sync / multi-user | 🟡 own-file backup; owner-only HA sync | ReptiTrack (account, web, offline then sync) [S]; ReptiDex [S]; Reptile Scan Family Sharing (6) [S] | **Them** for convenience. **Corkbark** for privacy. HerpVille needs a sign-in and internet [S] |
| Export | ✅ CSV, one-file backup | Time2Feed (CSV), Reptile Scan (PDF, Excel, web) [S] | Level. **Import** from others (gap #11) wasn't seen anywhere |
| AI | ❌ | ReptiDex morph ID, Exotic Reptile Care species ID [S] | Not recommended (gap #20) |
| Price | Free 5 animals; $3.99/mo, $29.99/yr, $69.99 lifetime; no feature-locks | ReptiTrack free 2, Pro $12.99 [S]; Reptile Scan $2.49–$5.99/mo [S]; Husbandry.Pro free 3, then CAD $5–24/mo [S, prices conflict]; ReptiDex free 10, $9.99/mo or $99.99/yr [S]; Scutely $14.99/mo [S]; Gecko keeper free [S] | **Corkbark** is cheaper than most and more generous than all but ReptiDex. No other app seen offers a lifetime option. Rivals' reviews complain about cost and hidden subscriptions [R] |

**Competitor complaints worth avoiding** [R]: subscriptions that are expensive or not shown until after sign-up (Reptile Rocket,
LizardBox, Reptile Scan, Time2Feed); apps that stop being updated (Reptile Buddy per a rival, HerpVille's dates conflict);
mobile versions with fewer features than the web (iHerp).

## 4. Things We Do Better (For Store Listings)

Each line is backed by code on `main`. The "unlike others" parts rest on snippets, so word them without naming anyone.
- **A vet-ready PDF in one tap:** weights, feeds, sheds, enclosure, lighting and medications, made on the phone.
- **UVB that tells you when to replace it:** a Replace By date for each tube type and a warning 3 weeks before.
- **It knows when they're in blue or brumating:** feeding reminders pause by themselves, and brumation weigh-ins are reminded.
- **Prey sizing for snakes:** the last meal as a % of body weight, with Time To Size Up.
- **A freezer that counts itself:** feeding takes the rat out of the count, and it warns weeks before you run out.
- **A care guide for 333 species**, with Compare, Can Share An Enclosure? and Use These Settings.
- **Incubation that knows your species:** hatch windows from the guide's temperature bands, candling, slugs and the season's hatch rate.
- **A Pet Sitter Sheet**, free, to print or text.
- **Sales as well as spending** in Money.
- **No account, no ads, works offline**, with a lifetime option and **every feature free for 5 animals**.

## 5. Top 10, In Build Order, Grouped For Parallel Helpers

All ten come to about 8–10 helper-days, with no server needed.
- **Groups:** each group has its own area of the code, so 5 helpers can work at once. Every group touches `rapp.js`, but
  in different screens. Each helper should keep to its own functions, put new logic in its own new module where marked,
  and the supervisor merges in the order shown.
- **Shared file (rmodel.js):** Groups A and B both touch it. A changes `CARE` and the Today build; B adds a cultures list
  beside the freezer. Merge A first.
- **Shared screen (the Share menu):** Groups D and E both add rows to the animal page's Share menu. Agree on the row order
  up front: For Sale, Hand Over Records, Print Label.

**Group A: Today and schedules** (`rmodel.js` care and Today rows; `rapp.js` Edit Animal care block and Today)
1. **Your Own Care Items** (M). This one comes first because #2 and parts of #6 and #7 use it.
2. **Away Dates** (S). Builds on `rsitter.js`'s saved dates, and nothing goes Late while away.
3. **Done For All Due** (S). One sheet from each Today group header; copy Siphon's Log For Several Tanks.

**Group B: Food** (`rapp.js` Fed sheet and the Freezer page; new `rfeeders.js` for cultures)

4. **Live Feeder Cultures** (M), inside the Freezer page ("Freezer & Feeders").
5. **Dusting Chips On The Fed Sheet** (S), with **Greens Picks** (#15, S) riding along. They're the same form.

**Group C: Health** (`rvet.js`; `rapp.js` vet sheet and Details)

6. **Fecal Tests And Parasite History** (S), shown at quarantine end and printed on the Vet Sheet.
7. **Vet Contact And Yearly Checkup** (S), on the Vet Sheet and the Pet Sitter Sheet (one small hand-off to `rsitter.js`
   after Group A merges). **Refusal Streak Facts** (#12, S) rides along on the animal page.

**Group D: Breeding and selling** (`rbreed.js`, `rbreedui.js`, `rshare.js`; Sale entry)

8. **Family Tree** (S). The data is already there.
9. **For Sale List + Hand-Over File + Shipping** (M), plus an Archive reason (Sold, Rehomed, Died, Escaped). After it, if
   there's time: **Tadpoles And Morph-Outs** (#17, S).

**Group E: Labels and data in** (new `rlabel.js` and `rimport.js`; More menu and Backup & Restore)

10. **Enclosure QR Labels** (S–M) and **Import A Spreadsheet** (another app's CSV, or sensor readings) (M), reusing
    Siphon's `importer.js`. **Outage Checklist** (#13, S) rides along in More.

**Leave for later or never:**
- **Genetics calculator:** L. It needs a trait table that has been checked, one species at a time.
- **How Many / group records:** M with wide reach. Do it after the top 10 settle.
- **Shared collection:** needs servers.
- **AI morph ID:** privacy and accuracy.
- **Marketplace:** needs moderation.

## Sources (search snippets, accessed 2026-12-25; none fully read)

**Vendor and store pages**
- MorphMarket Husbandry: https://support.morphmarket.com/article/302-animal-husbandry · /article/315-adding-husbandry-activities · /article/206-breeding-plans
- ReptiTrack: https://apps.apple.com/us/app/reptitrack/id6758921026
- Reptile Buddy: https://apps.apple.com/us/app/reptile-buddy/id1508892560
- Reptile Scan: https://apps.apple.com/us/app/reptile-scan/id501943048
- Husbandry.Pro: https://husbandry.pro · https://apps.apple.com/us/app/id1550079634 · https://apps.apple.com/app/id6761425491
- HerpVille: https://apps.apple.com/us/app/herpville/id1499428714
- Scutely: https://apps.apple.com/app/id6757319959
- ReptiDex: https://apps.apple.com/us/app/id6758026225
- Gecko keeper: https://appshunter.io/ios/app/gecko-keeper/id6769392687
- Reptile Rocket: https://apps.apple.com/app/id1558082005
- Time2Feed: https://apps.apple.com/us/app/time2feed/id507524240
- ReptiManage: https://apps.apple.com/app/id6740241646
- Herpfiles: https://apps.apple.com/us/app/herpfiles/id6478984865
- Reptile Log: https://mwm.ai/apps/reptile-log/6762501311
- HabitatOS: https://iphoneaddict.fr/apps/style-de-vie/habitatos-417.html
- ReptileCare: https://apps.apple.com/us/app/id6751821981
- Exotic Reptile Care: https://apps.apple.com/us/app/id6753999852
- Scute: https://apps.apple.com/app/id6787775128
- Reptile Tracker: https://apps.apple.com/app/id6746460491

**Forums and reviews**
- iHerp: https://ball-pythons.net/forums/showthread.php?p=1816514 · https://community.morphmarket.com/t/web-based-tracking-for-reptiles/18545
- A request for transferable sales cards: https://community.morphmarket.com/t/34867
- LizardBox complaints: https://play.google.com/store/apps/details?id=com.lizardbox (snippet)

**Corkbark's own features:** code on `main` at `8546da2` (`apps/reptile/www`), plus `store/reptile/listing.md`.
