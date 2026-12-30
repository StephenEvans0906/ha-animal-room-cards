# Corkbark Review: Competitors, Three Keepers, And What To Fix (2026-12-30)

Report only: no app code was changed. A QA helper and an accessibility helper were editing the apps at the time.

## How This Was Done

- **The app:** the real current Corkbark (`apps/reptile/www`), built the way a Play store build is
  (`buildWww("play")` from `scripts/reptile-store-shots-v2.js`), served on 127.0.0.1 and driven with Playwright at
  390 x 844, dark mode, Arizona time, with a stand-in for the store plugin. Each keeper had their own saved profile and
  the clock was moved forward between steps (days for the new owner, months for the breeder). The 15-animal keeper and the
  breeder were seeded through `ReptileLogic`, as the store-shot scripts seed theirs. After that, every step went through
  the screens. About 70 screenshots were taken (kept outside the repo).
- **Tap counts** count taps on buttons, chips, menus and Save. Typing into a field isn't a tap. Picking from a
  drop-down counts as 2 taps.
- **Competitors:** web search only. **The App Store, Google Play, Reddit and the MorphMarket forum were all blocked from
  this session**, so nothing here comes from a store page or a Reddit thread read in full. Prices, features and review
  quotes come from search-result snippets of store listings, developer sites and forum pages. Check a listing before
  quoting it. No r/reptiles, r/BallPython, r/leopardgeckos or r/snakes threads could be read. Older forum threads
  (ball-pythons.net, the MorphMarket community) stand in for them.
- **Not checked:** the Pro sheet's subscription buttons. The store stand-in returned the lifetime price only, so the
  sheet showed "Lifetime: $69.99 Once" and no monthly or yearly plan. That is probably the stand-in, not the app. Check
  it on a real Play test build.

## Competitors

| App | Platforms | Model / Price | Main Features | Praised | Complained About |
|---|---|---|---|---|---|
| **Reptile Scan** | iOS, Android, web | Standard $2.49/mo or $24.99/yr; Professional $5.99/mo or $59.99/yr; 30-day trial | QR code per enclosure, **feed a whole rack with one scan**, refusals, pairings, clutches, racks / cages, web backup, PDF and Excel export | Organization, customer support, "essential for a small breeding program" (4.9 from only 23 US ratings) | Overpriced for a few animals; needs the subscription to work as advertised; no reminders; scanning is poor in low light (wants the flashlight) |
| **Husbandry.Pro** (and v2 "NEXT") | iOS, Android, web | Free for up to 3 active animals (the site also lists a Personal tier for 5); Breeder about $24 CAD/mo; the v2 listing shows tiers from $19.99 to $399.99 | QR labels, breeding plans, custom genetics tables, price list export, invoices, show reports, labels | Depth for breeders | 3.9 from 35 ratings; "feeding notifications broken or not how I want"; price |
| **MorphMarket** (Husbandry / Animal Manager) | iOS, Android, web | Free with a MorphMarket account | Feedings, cleaning, weight, breeding, offspring and lineage; records move with the animal when it's sold on MorphMarket | "Pretty thorough"; records carry over between buyer and seller | Few reviews yet; tied to the marketplace account |
| **Reptile Buddy** | iOS, Android | Free (no in-app purchases listed) | Growth, feeding, sheds, "tools for husbandry and breeding" | Does exactly what keepers want | "A few bugs"; a rival says it isn't updated often |
| **ReptiTrack** (Aevrard) | iOS, Android | Free for 2 reptiles; Pro $12.99; +$1.99 for more reptiles | Feeding, sheds, weights | — | (Another app with the same name requires an account) |
| **Monty: Ball Python Manager** | iOS | Free, Monty+ / Pro in-app | Per-animal feed schedule with prey presets, overdue dashboard, **batch feed (tick animals, Save)**, Skip / Refused on each animal, combo morph search, detailed stats (paid) | Too new for a rating | — |
| **Shed: Reptile Feeding Tracker** | iOS | Free for 5 animals with every feature; one-time Pro for unlimited animals and CSV | Feeding, weight, sheds, **alerts for weight drops and stuck sheds** | — | — |
| **Scutely** | iOS | Free, then Hobbyist $3.99/mo, Pro $14.99/mo or $142.99/yr | Breeding groups, pairings, clutches from lay to hatch, **genetics predictions** | — | Price |
| **ReptiDex** | iOS | Free for 10 animals and 5 pairs; Pro $4.99/mo or $49.99/yr | Made by a crested gecko breeder: pairings, pedigrees, **records transfer on sale**, offline | — | — |
| **Reptile Rocket** | iOS | 1 animal free, then paid | Feeding journal, calendar reminders, bulk feeding | — | — |
| **Reptile Keeper** (getreptilekeeper.com) | Android, iOS | Not found | Prey type, size and weight; each meal **Eaten / Refused / Regurgitated**; sheds Complete / Partial / Stuck; weight chart | — | — |
| **Scale & Tell** (from docs/launch/corkbark-update-1.md) | Web, account | $48/yr or $6.99/mo for 40 animals; breeders $69.99–79.99/yr | Govee sensor and Herpstat thermostat links | — | Account, subscription |
| **HerpVille** | iOS | Subscription for the full husbandry features | Keep and trade, pairing / clutch / hatch records, QR labels, messaging | — | "No results found" on most taps |
| **ReptiManage** | iOS | Pro $4.99, Ultimate $9.99 | Breeding logs, incubation tracking, **MorphMarket export** | — | — |
| **Exotic Reptile Care** | iOS, Android | Free + paid | Care guides, feeder inventory, reminders, AI species ID, breeding records | — | — |
| **THE RACK** (web) / **Herpository** (Android) | Web / Android | THE RACK free for 5 | THE RACK: breeding and business. Herpository: feeder stock counted down by each feed, spreadsheet import | — | — |
| **iHerp** (web, older) | Web | — | Long-standing records site | — | "The mobile site just outright sucks" (forum, old) |

What keeps coming up across these apps:
- **Feeding many animals at once** (a whole rack, a QR scan, a ticked list) is the feature breeders pick an app for.
- **Genetics** (possible babies from a pairing, het percentages) and **records that go with an animal when it's sold** are
  what separates breeder apps. ReptiManage also has a **MorphMarket export**.
- **Complaints:** subscriptions for a few animals, accounts and logins, reminders that don't fire, bugs and slow updates.
  On the forums, keepers fall back to spreadsheets, paper cards or a Sharpie on the tub when an app asks for too much
  typing. One keeper logs only the animals that refused.
- **Regurgitation** is a meal outcome in Reptile Keeper. Stuck-shed and weight-drop **alerts** are a selling point for Shed.

### Where Corkbark Already Wins
No account, nothing leaves the phone, works offline. A $69.99 lifetime price (most rivals are subscription-only).
Five animals free with everything included. A care guide of 1,466 species with targets that fill in by themselves.
Bulk "Done For All" on Today. A freezer that counts down. QR enclosure labels, Hand Over Records, a For Sale picture,
the Vet Sheet PDF, brumation, UVB bulb Replace By dates, a New Arrival Checklist, a clutch countdown and spreadsheet
import. No single competitor found has all of these.

## Keeper A: New Ball Python Owner, 1 Snake (Free)

| Step | Taps | Notes |
|---|---|---|
| First run → Add Your First Animal | 1 | A clear welcome. Try With Sample Animals and Restore are there too. |
| Name "noodle", Ball Python chip, Juvenile, Add Animal | 3 | 4 taps from first open. The name became "Noodle". Feeding filled in from the guide: Every 11 Days, 10–15% prey. Targets filled in (75–90°F day, 70–80% humidity). |
| Start New Arrival Checklist | 1 + 1 | The toast offers Arrival Checklist and the animal page shows it. 6 good steps: warm side, humidity, enclosure size, leave alone 5–7 days, weigh, first feed on day 7. |
| Weigh On Arrival (from the checklist) | 2 | Tap the step → type 180 → Save. Prey Size then says "Aim For 18–27 g". |
| Day 7: Today shows "Feed Due Today"; it refused | 3 | Fed ▾ → Refused → Save. Next offer in 4 days. |
| Day 11: Fed With… a rat pup, 20 g | 3 | Fed ▾ → Fed With… → type → Save. The animal page then reads "11% · ✅ On Target". |
| Shed: In Blue, then a Stuck Shed | 3 + 4 | Shed ▾ → In Blue → Save (a sheet with only a date). Shed ▾ → Shed → Stuck Shed → Save. Today shows "Retained Shed: Check Eye Caps And Tail Tip". Feeding paused while in blue. |
| Log a Water Change | 4 | Care opens the full Log sheet. What is a drop-down: Care → drop-down (2) → Save. |

What makes sense: the arrival checklist, the guide filling in everything, prey size in grams and percent, in-blue
pausing feeds, and a retained-shed warning. This is better than any competitor found for a first-time owner.

Where they'd get stuck or wonder:
1. **The checklist doesn't notice what was logged elsewhere.** The feed and the refusal were logged from Today, but
   "First Feeding After 7 Days" still says Not Done three weeks later. Only a step tapped in the checklist gets ticked
   (Weigh did).
2. **Today never shows the checklist's dated steps** ("Set Warm Side", "Leave Alone Until Jan 6"). Arrival day showed
   "All Caught Up" while the checklist had 3 steps due that day.
3. **No water bowl reminder by default.** The guide fills temperatures but no care schedule. Fresh water every few
   days is the one job every snake has. Today stays empty between feeds.
4. **Prey is free text with no picks for rodents.** Insect eaters get chips. A ball python owner has to type "Rat Pup"
   and know its weight. The page knows "Aim For 18–27 g", but the feed sheet doesn't show it.
5. **No Regurgitated outcome.** It is the worrying event a new owner most needs to record, and Reptile Keeper has it.
   It can only go in as a Note.
6. **The Log sheet shows 15 kinds** for one juvenile of unknown sex, Paired and Clutch Laid included. Picking Care
   opens a drop-down, unlike Siphon's quick menus.
7. "In 3d", "Overdue 7d" and "Feed Overdue 897d" use short forms where the rest of the app says "Days".

## Keeper B: 15 Animals, Weekly Feeding Day (Pro)

The collection: 3 ball pythons, a corn snake, a California kingsnake, a hognose, 2 leopard geckos, a crested gecko,
a bearded dragon, a veiled chameleon, a blue-tongued skink, a pacman frog and 2 dart frogs. Feeding Day is Saturday,
there are 5 freezer sizes, and Duchess refused last time.

| Step | Taps | Notes |
|---|---|---|
| Open Today | 1 | 26 rows, plus "Done For All: Feeding (14), Water Change (6), Calcium / Vitamins (3), Misting (3)". |
| Feeding (14) → clear Duchess → Log Feeds | 3 | Each line shows its usual prey and freezer count ("Bowser · Medium Rat · Freezer: 8 Left"). The freezer went down by 2 Adult Mice, 1 Medium Rat, 1 Small Rat and 1 Hopper Mouse. |
| Duchess Refused | 3 | Fed ▾ → Refused → Save. |
| Water Change, Calcium, Misting for all | 2 each (6) | |
| **The whole feeding day** | **about 13 taps** | For 26 jobs. Better than any app found except a QR "feed the rack" scan. |

Where they'd get stuck or wonder:
1. **Nothing says what to thaw.** Today's rows say "Feed Due Today", not "Medium Rat". No line sums it up ("Thaw:
   3 Medium Rats, 1 Small Rat, 2 Adult Mice, 1 Hopper Mouse"). The Home Assistant card's Feeding List has a Pulled
   button, but the app hides it (`W.__pulledButton` is off). Thawing is the first thing done on a feeding day.
2. **What To Buy recommends feeders nobody eats.** Fuzzy Mice (no animal set to them) showed "Shop Run: 7 Fuzzy Mice
   · Enough For The Next 3 Weeks" right beside "No Animal Eats These Yet". Today also lists "Fuzzy Mice: None Left".
   Keeper C saw the same thing for Pinky Mice and Rat Pups.
3. **A refusal can't be marked in the bulk list.** You clear it, save, then find its row and log Refused (3 more taps
   each). Monty has Skip / Refused right in its batch list.
4. **The bulk feed toast is 7 lines** ("13 Fed · 2 Adult Mice Taken From The Freezer (21 Left) · 1 Medium Rats…")
   and covers half of Today. "1 Medium Rats" and "Pulled 1 Small Rats" aren't singular.
5. **The Log after a feeding day is a wall.** About 30 rows for one day, and every freezer pull is its own row
   beside its feed.
6. **Animals added with no feed logged never come due.** A corn snake added through Add Animal (Acquired 19 months
   ago) said "No Feeds Logged Yet". It wasn't on Today or Coming Up 18 days later either. The Add form has no Last Fed
   or Last Shed. Without them, a keeper moving 15 animals over has to back-date a feed and a shed for each one (about
   10 taps each) before reminders work. (Animals seeded through ReptileLogic with an old Acquired date and no feed went
   the other way: "Feed Overdue 897d".)
7. **The summary tiles don't add up:** "15 Feeds Due · 23 Overdue · 12 Care Due". Overdue counts care too, so it can
   be bigger than Feeds Due.
8. **No grouping by rack or enclosure** on Animals or in the bulk list. The only grouping is by type (Snakes /
   Lizards / Amphibians). Big snakes show weight as "1640 g (57.8 oz)"; US keepers think in pounds above about 2 lb.
9. **No weigh day.** Weights are entered one animal at a time (3 taps each) and never in a list.

## Keeper C: Small Breeder (Pro)

Ball pythons Rex (Pastel Het Clown) and Bowie (Clown) were paired with Duchess (Mojave Het Clown), Pearl and Ruby.
The leopard geckos were Zeus × Hera.

| Step | Taps | Notes |
|---|---|---|
| More → Breeding → Pairing → female → male → Save | about 8 | The male list includes Zeus (a leopard gecko) for a ball python female: no species filter. |
| Lock Observed | 1 (from Breeding) | "1 Lock, Last Today". Good. |
| Ovulation, Pre-lay Shed | about 5 each | Helpful hint ("pre-lay shed usually follows in two to three weeks"). The sheet's title is still "Log Pairing". |
| Clutch Laid (7 eggs, 1 slug, 89°F, 95%, HatchRite) | 3 + 4 fields | The father filled in. The clutch page: "Hatch In 55–60 Days", window May 2–May 7. |
| Hatching soon on Today | 0 | "🐣 Hatching Soon: Window Opens In 2 Days". Good. |
| Hatched (from Today) → Save | 2 | Then nothing on Today says the hatchlings need adding. |
| More → Breeding → Add 6 → Add All 6 | 4 | 6 animals "Hatchling #1"–"#6" with the parents, the hatch date and "Own Breeding". |
| Mark For Sale ($150) | 3 + price | Share icon → For Sale → Mark For Sale. Hidden under Share. |
| Log The Sale and archive as Sold | 3 | For Sale line → Log The Sale → Save. Price and Archive As Sold filled in. Shipping can be added. |

Where they'd get stuck or wonder:
1. **The clutch form says the guide has no incubation time for Ball Python.** It does (55–60 days at 88–90°F), and
   the clutch page shows it once saved. The guide hasn't loaded when the form first opens. A breeder told "unknown"
   for the most-bred snake there is will doubt the guide.
2. **Hatchlings get the mother's adult setup.** Feeding is "Every 14 Days" for a Life Stage: Hatchling ball python
   (the guide says 5–7 days for babies). Every baby's Morph is filled in as "Mojave" (the mother's), though a Pastel
   het Clown × Mojave het Clown clutch can be Normal, Pastel, Mojave or Pastel Mojave, all 50% possible het Clown.
   There's no Sex, Hets, prey size or freezer size per baby, and no "first shed, then first meal" step. A hatchling
   was "Overdue 44d" at 2 months with no meal offered.
3. **Hatched on Today leads nowhere.** The toast has no "Add Hatchlings" button. You have to know to go to More →
   Breeding.
4. **No genetics calculator.** It's planned (corkbark-update-1.md). Scutely and Husbandry.Pro have one, and breeders
   choose apps for it.
5. **Pairings never end.** "Paired Since Oct 5, 2026 · No Locks Logged Yet" was still there months later. There's no
   Separated or End Pairing, and no male rotation view ("Rex: with Ruby since…").
6. **No expected lay date.** After a pre-lay shed, the gravid row could say "Lay Expected Around Mar 7 (About 30 Days
   After The Shed)".
7. **Selling has no buyer record beyond a name,** no deposit / on hold, and no MorphMarket listing export. Hand Over
   Records exists but sits under Share.
8. Only 10 species have incubation data (ball python, corn, California king, Honduran milk, western hognose, leopard,
   African fat-tailed, crested and gargoyle geckos, bearded dragon). Blood pythons, boas (live birth, so a gestation
   countdown), carpet pythons and tokays get no countdown unless typed.

## Siphon's Patterns In Corkbark (Rule 0)

| Siphon Pattern | Corkbark | Verdict |
|---|---|---|
| Quick-action pop-up menus | Feeding ▾ (Fed / Refused / Fed With…) and Shed ▾ on the animal page; Fed ▾ on Today | **Has it.** But **Care** opens the full Log sheet with a drop-down, not a menu of the animal's care jobs (Water Change, Misting, Spot Clean). Siphon's job tiles open a menu. |
| Add A Job | On every animal page | **Has it.** |
| Today list | Today with Done For All, Coming Up, freezer and clutches | **Has it, and better** (bulk). Long: 26 rows on a feeding day, the same animal repeated for each job. |
| Money | In / Spent / Net, Purchase and Sale, shipping | **Has it.** |
| Share card | Square / Story, Forest / Sand, For Sale picture | **Has it.** |
| What's New | More → What's New | **Has it.** |
| **Weekly automatic backup** (`app/www/app.js` autoBackup) | Only a `.bak` of the last save, plus a backup file you make yourself | **Missing.** Data loss is the top complaint across these apps (docs/launch/competitor-gaps.md). |
| **Cloud Backup** (Siphon Pro, Google Drive) | None | **Missing.** It would also give Pro a reason beyond the animal limit. |
| **Photo files kept outside page storage** (photokeeper.js) | rstore.js keeps photos in `photos/` | Likely fine (different code). Not checked on a phone. |
| **Smart Reminders** (habits.js learns each job's rhythm) | Only "Longer Than Usual Since Last Meal" | **Partly.** |
| **Report A Problem** (problems.js, a local error log you can send) | Send Feedback email only | **Missing.** |
| Away Dates | From the Pet Sitter Sheet's dates | Has it. |
| Arrival checklist | New Arrival Checklist | Has it, but it doesn't tick from logged entries (see Keeper A). |
| Sample tank / samples | Try With Sample Animals | Has it. |

## Ranked Gaps

S, M and L are rough effort. "Fix" means something that's there but wrong; "New" means it isn't there.

| # | What | Why It Matters To A Keeper | Competitors With It | Effort | Free / Pro | Fix / New |
|---|---|---|---|---|---|---|
| 1 | Hatchlings start with the guide's hatchling feeding and an empty Morph (or a list of possible morphs), not the mother's adult schedule and morph | Babies need feeding every 5–7 days. Wrong reminders in the first weeks are when hatchlings fail. Wrong morphs end up on sale records | Scutely, ReptiDex, Husbandry.Pro track hatchlings | S | Free | Fix |
| 2 | The clutch form loads the guide before saying "no incubation time" | It tells ball python breeders the guide doesn't know their species | ReptiManage, Scutely (incubation) | S | Free | Fix |
| 3 | What To Buy and the low warnings skip sizes no animal eats | It tells you to buy feeders you don't use. Breeders keep spare sizes | Herpository counts stock | S | Free | Fix |
| 4 | A Thaw line on feeding day ("Thaw: 3 Medium Rats, 1 Small Rat…") plus the prey on each Today row; turn on the Pulled button | Thawing happens hours before feeding. It's what a rodent keeper needs first | The HA card's Feeding List already does it | S–M | Free | New (port from the card) |
| 5 | Last Fed and Last Shed on Add Animal, and animals with no feed logged come due one schedule after they're added | Moving an existing collection in is the first hour of use. Right now those animals never remind | Most apps ask for the last feed | S | Free | Fix + small new |
| 6 | Automatic weekly backup on the phone (as Siphon) and a backup reminder | Data loss is the top complaint. One phone loss wipes years of breeding records | Reptile Scan (web backup), Husbandry.Pro (cloud) | M (copy Siphon) | Free | New (Rule 0) |
| 7 | Refused and Skip in the bulk feed list | Most feeding days have a refuser. Today it costs 3 more taps per refusal | Monty, Reptile Scan | S | Free | New |
| 8 | Regurgitated as a feed outcome, with an alert and a "wait 10–14 days" next feed | A health event keepers must track | Reptile Keeper | S | Free | New |
| 9 | New Arrival Checklist ticks from what's logged, and its dated steps show on Today | Otherwise it says Not Done after the snake has eaten twice | — | S | Free | Fix |
| 10 | Genetics calculator (ball python, leopard gecko first) | The main breeder feature; already planned | Scutely, Husbandry.Pro, Monty (morph search) | L | Pro | New |
| 11 | Hatched offers "Add 6 Hatchlings" in its toast and on Today | One less hunt through More → Breeding | — | S | Free | Fix |
| 12 | Care quick menu on the animal page (Water Change, Misting, Spot Clean, Calcium… as one-tap choices) | Care is 4 taps now, Feeding is 2. Siphon's pattern | Siphon | S | Free | Fix (Rule 0) |
| 13 | Group Animals and the bulk lists by enclosure / rack (Enclosure is already a field) | Racks are fed and cleaned in order | Reptile Scan (racks), THE RACK | M | Free | New |
| 14 | Cloud Backup (Google Drive / iCloud file) | Pro value beyond the animal limit; peace of mind | Reptile Scan, Husbandry.Pro | M (copy Siphon) | Pro | New (Rule 0) |
| 15 | Pairing species filter, End Pairing, an expected lay date after the pre-lay shed | Breeders run several pairings and rotate males | Scutely, Husbandry.Pro | S–M | Free | Fix + new |
| 16 | Weigh Day: a list of animals with a weight box each | Breeders weigh every hatchling weekly | Monty (stats) | M | Free | New |
| 17 | MorphMarket listing CSV and a For Sale list export | Sellers post on MorphMarket; ReptiManage exports to it | ReptiManage, MorphMarket | M | Pro | New |
| 18 | Rodent prey picks (Pinky, Fuzzy, Hopper, Adult Mouse, Rat Pup, Weaned Rat, Small / Medium Rat) with typical weights, and "Aim For 18–27 g" on the feed sheet | Rodent keepers shouldn't have to type or weigh prey | Reptile Keeper (prey size) | S | Free | New |
| 19 | Report A Problem (Siphon's local error log) | Bugs are a top complaint; it shortens the fix loop | Siphon | S | Free | New (Rule 0) |
| 20 | Weights over 1 kg also in lb; full words for "3d" / "7d" / "897d" | US keepers; Title Case / full words house style | — | S | Free | Fix |
| 21 | Short bulk toasts ("13 Fed · 5 Feeders Out Of The Freezer"), singular counts, freezer pulls folded into their feed in the Log | Readability on the busiest day | — | S | Free | Fix |
| 22 | Incubation data for more species, and gestation for live-bearers (boas) | A countdown for every common breeding project | ReptiManage | M | Free | New (data) |
| 23 | Govee sensors (planned in corkbark-update-1.md) | Ends typing readings in by hand | Scale & Tell | L | Free link, Pro logging | New |

## Top 10 Recommendations

1. **Fix the hatchling defaults:** the guide's hatchling feeding interval and prey size, Morph left empty (or offered
   as a list of possible results), plus a Sex and Hets box on the Add All sheet. (S, Free)
2. **Fix the clutch form's "no incubation time" message:** load the guide when the form opens. (S, Free)
3. **Add a Thaw line on feeding days and the prey on each Today feed row.** Turn on the Pulled button the HA card
   already has. (S–M, Free)
4. **Stop What To Buy and the low warnings for sizes no animal eats.** (S, Free)
5. **Make onboarding an existing collection work:** Last Fed and Last Shed on Add Animal, and an animal with no feed
   logged comes due. (S, Free)
6. **Copy Siphon's weekly automatic backup, and put Cloud Backup in Pro** (Rule 0). It covers the biggest complaint
   about these apps and gives Pro more than the animal limit. (M, Free / Pro)
7. **Refused / Skip inside the bulk feed list, and Regurgitated as a feed outcome** with its own "next feed" rule.
   (S, Free)
8. **Link the New Arrival Checklist to what's logged** (a logged feed or weight ticks its step) and show its dated steps
   on Today. Hatched should offer "Add Hatchlings" right away. (S, Free)
9. **Give Care a quick menu like Feeding and Shed,** and add rodent prey picks with weights. These are the most common
   logs after Fed. (S, Free)
10. **Build the genetics calculator next** (ball python and leopard gecko first), as decided in corkbark-update-1.md. Add
    End Pairing and an expected lay date while that area is open. (L, Pro)

## Confusing Or Wrong In The Current Flows

- Clutch form: "Typical Range Unknown: the care guide has no incubation time for Ball Python" (wrong; the guide has
  55–60 days at 88–90°F).
- Add All Hatchlings: every baby's Morph is filled in with the mother's ("Mojave"), and the feeding is the mother's adult
  "Every 14 Days" though Life Stage says Hatchling.
- Freezer: "Shop Run: 7 Fuzzy Mice · Enough For The Next 3 Weeks" right above "No Animal Eats These Yet".
- New Arrival Checklist: "First Feeding After 7 Days · Not Done" after two logged feeds.
- Animals summary: "15 Feeds Due · 23 Overdue". Overdue counts care jobs too, so it reads bigger than Feeds Due.
- An animal added with no feed logged is never due (not on Today or Coming Up). Seeded through ReptileLogic with an old
  Acquired date, the same kind of animal showed "Feed Overdue 897d".
- Log Pairing lists males of every species (a leopard gecko for a ball python). Ovulation and Pre-lay Shed open a sheet
  still titled "Log Pairing".
- In Blue opens a sheet with only a date and Save. Logging today could be one tap with Undo, like Fed.
- For Sale and Hand Over Records sit under the Share icon, where a seller won't look.
- Short forms against the house style: "In 3d", "Overdue 7d", "Feed Overdue 897d".
- Plurals: "1 Medium Rats Taken From The Freezer", "Pulled 1 Small Rats".
- The bulk feed toast runs to 7 lines and covers half of Today.
- Weights such as "1640 g (57.8 oz)": pounds would read better for big snakes.
