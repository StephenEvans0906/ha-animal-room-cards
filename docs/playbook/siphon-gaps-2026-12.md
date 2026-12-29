# Siphon: Missing Features And Competitor Check (2026-12-25)

Branch `claude/siphon-gaps`. Research only: no app code changed. This report names other apps so the evidence can be
checked; none of their names go into the app or the store text.

**How it was done**
- **Siphon's features** come from reading the code on `main` at build 178 + Update 2 (`cards/animal-room-cards.js`,
  `cards/calculators.js`, `app/www/*.js`), not only the store text. Free / Pro is as `store/listing.md` and `billing.js`
  say: 3 active tanks free; Pro $4.99/mo, $39.99/yr, or $99.99 lifetime.
- **Competitors:** every app store page and vendor site was **blocked by the network allow-list**: apps.apple.com,
  play.google.com, aquarimate.com, neptunesystems.com and reef2reef.com would not resolve. So every competitor feature
  below comes from **web search snippets** of store listings, vendor pages, mirrors (chrome-stats, appfollow, appshunter)
  and Reef Builders articles. **No page was read in full.** A blank cell means "not seen", not "doesn't have it".
  Earlier evidence: `docs/launch/competitor-gaps.md` (2026-12-24, complaints and reviews).
- Labels: **[S]** = seen in a store or vendor listing snippet; **[R]** = only from a review or a third-party summary.
  Before quoting any of these in a store listing or ad, open the real page.

## 1. Missing Features, Ranked

Ranked by how many of the 8 example tanks it helps, times how often, divided by build size.
Build sizes: **S** is under half a day, **M** is 1–2 days, **L** is several days or needs a server.
"Beats / Matches" says whether it would put Siphon ahead of what competitors were seen to advertise, or just level with them.

| # | Feature | Who It Helps | Size | Free / Pro | Beats Or Matches | Why |
|---|---|---|---|---|---|---|
| 1 | **Time Of Day On Water Tests** | Reefers testing alk morning and night; anyone logging two tests in a day; CO2 tanks checking the pH drop before and after lights on | M (3–4 h, estimated 2026-12-24) | Free | Beats | It was the top "rigid logging" complaint (competitor-gaps #6). No competitor was seen advertising it. It also fixes the order of same-day entries. |
| 2 | **Automatic Doses** (a dosing pump schedule that logs itself) | Nano reef with a 2-part pump, all-in-one ferts on a doser, Kalk ATO | M | Pro | Beats | The bottle forecast (`SUPRUN`) already counts mL left from Dose entries. A daily pump shouldn't need a daily tap. ReefBeat and Kamoer only do this for their own pumps [S], and Kamoer's reviews say non-daily schedules miscount [R]. Siphon would do it for any brand. |
| 3 | **Cause Of Loss** and room loss rate | Every tank, quarantine most of all | S | Free (the room chart in Pro, like the insights) | Beats | Loss today records only what died and how many. One optional chip row (Old Age, Disease, Jumped, Aggression, Water Quality, DOA, Unknown) answers "is my QT losing more than it should?" No competitor seen. |
| 4 | **Health Log**: symptom, treatment, outcome on one card | Quarantine, community, cichlids | M | Free | Beats | The Treatment entry and Medication calculator exist but nothing ties them together. Pick symptoms (white spots, clamped fins, gasping, bloating), attach a photo, link the Treatment course, then close it as Recovered or Lost. No logbook was seen with medication tracking. AI photo-diagnosis apps exist, but they guess. Siphon would keep a record and leave the diagnosis to the keeper (safer for store review, too). |
| 5 | **Room Equipment** (not tied to a tank): RO/DI unit, the room's air pump, battery backups, the water-change pump | Anyone with RO/DI or a rack | M | Free | Matches (AquaticLog has RO/DI filter life [S]) | Equipment schedules (Replaced, Bulb Changed, Checked) already exist. They just need a "Fish Room" place that isn't a tank. RO/DI cartridges, membranes and backup batteries are the jobs keepers forget most. |
| 6 | **ICP Import** | Nano reef | M–L | Pro | Matches | AquaticLog, Reef Analysis, Reef Diary and Reef Trak advertise it [S]. Start with CSV and pasted text from Triton / ATI / Oceamo into the existing custom values. The importer already maps columns. A PDF or photo reader is the L part. |
| 7 | **Controller And Monitor CSV Import** (Apex, GHL, Seneye, Hanna Lab exports) | High-tech planted, reef | S–M | Free | Matches (AquaticLog, Reef Trak link to Apex live [S]) | `importer.js` already reads CSV and Excel and finds the columns. Adding the column names these exports use is cheap. A live link is L, needs accounts and breaks "no account". Leave that out. |
| 8 | **Away Dates** (vacation / sitter mode) | Everyone who travels | S | Free | Beats | Mark dates away: nothing goes Late on Today, and Smart Reminders' learned rhythm ignores the gap. It ties straight into the Pet Sitter Sheet's dates, which are already saved. Seneye has a 3-hour "maintenance mode" [S]; nothing longer was seen. |
| 9 | **Graph Overlays**: two values on one chart, with water changes and doses marked | Reef (alk vs Ca), planted (nitrate vs ferts), cycling | M | Pro | Matches (Aquarimate [S], Aquarium Assistant [R]) | This is what reviews praise most (competitor-gaps "what happy reviewers praise"). Siphon has one graph per value. |
| 10 | **Cycling Tracker** | Every new tank | S | Free | Beats | It reads the tests Siphon already has. It shows stages (Ammonia Spike → Nitrite Spike → Nitrate Only) and a "Looks Cycled" line after a week of 0 / 0. That's the most-asked beginner question, and no app was seen with it. It's good for first-week retention. |
| 11 | **Seasonal Schedules** (only in some months) and pond hints | Pond, outdoor tubs | S–M | Free | Beats (Fishkeeper does ponds [S], but seasons weren't seen) | For example, a pond's Feed schedule from April to October, a de-icer check from December to February, a leaf net in October. Add "stop feeding below 50 °F" to the pond preset's tips. |
| 12 | **Live Food Cultures** | Breeders, fry tanks, killifish and betta keepers | M | Free | Beats | Microworms, vinegar eels, BBS hatchery, daphnia: a light record with a Restart / Split / Harvest schedule. Today it's a fake tank. The isopod app already has "culture" ideas (springtails) to reuse. |
| 13 | **Shopping List** from low supplies | Everyone | S | Free | Beats | Supplies already flag low stock and forecast run-out, so this makes one list to copy or share. Nothing seen does it. |
| 14 | **Test Kit Per Value** | Shrimp and reef keepers | S | Free | Beats | Pick the kit per value: strip, API, Salifert, Hanna. A reading from a strip and one from a Hanna checker aren't the same; the graph marks a kit change. No app was seen with kit lists. |
| 15 | **Light Schedule** (on, off, CO2 on time) | Planted, reef | S | Free | Matches (hardware apps control lights; logbooks don't) | It replaces the free-text Lights note with times. It shows on the tank page and the Pet Sitter Sheet ("lights on 10 AM to 6 PM"). It also answers the Sitter question "should the lights be on?". |
| 16 | **For Sale List** made from counts | Breeders (fry tank, shrimp racks) | M | Pro | Beats | A share image or text: "Available Now: 40 Blue Dream Shrimp, $3 each". The counts are already right, and Share Tank already draws images. |
| 17 | **Fry Growth And Batches** | Breeding tank | M | Free | Beats (no app was seen with breeding tracking at all) | Add batch labels (Spawn Dec 10) and size checks over time to the Breeding view. |
| 18 | **Electricity Cost** per tank | Everyone with a big room | S | Pro (Money) | Beats | Watts and hours on equipment give $ a month at a kWh price, and the Money tab shows the room's real cost. Nothing seen does it. |
| 19 | **Outage Checklist** | Everyone | S | Free | Beats | A screen from More: battery air pumps on, no feeding, blankets on tanks. One tap logs a Note on every tank (Log For Several Tanks already does the batch). Apex and Seneye alert you, but only with their hardware [S]. |
| 20 | **Plant Move / Split** between tanks | Planted keepers | S | Free | Beats | Move Livestock exists; plants have no move. |
| 21 | **Tank QR Label** | Big rooms, sitters, clubs | S | Free | Matches (Aquadesk [S]) | Print a QR code per tank that opens that tank's page in Siphon. Shortcuts and deep links already exist. A sitter scans it to see the tank's sheet. |
| 22 | **Shared Room** on two phones (partner, kids, club) | Families, fish rooms with helpers | L (needs a sync service) | Pro | Beats (none seen) | It's the biggest ask a growing room will make. It needs servers and accounts, which go against "no account" (DECISIONS). It could later run through Cloud Backup's folder. Not now. |
| 23 | **AI Assistant / Photo Diagnosis** | Beginners | L | Pro | Matches (Reef Buddy, Reefi, Aquabuildr, TankSync [S]) | **Not recommended now.** It needs a server and sending data out, which breaks the privacy promise that is Siphon's best selling point. It also carries a risk of wrong health advice. The Health Log (#4) and Cycling Tracker (#10) give the help without the risk. |
| 24 | **Test-Strip Photo Reading** | Strip users | M–L | — | Matches (JBL ProScan, TankLab [S]) | **Not recommended.** Reviews call these readers inaccurate (competitor-gaps #14). Typing stays the safe default. |
| 25 | **Watch App** (Apple Watch, Wear OS) | Quick loggers | L | Pro | Matches (Aqua Box only [S]) | Widgets, quick actions and Siri already cover quick logging. Low payoff for the work. |

## 2. Day In The Life: 8 Tanks, One Keeper

The keeper: a 40 gal freshwater community, a 30 gal high-tech planted tank with pressurized CO2, a 10 gal Caridina shrimp
tank on RO/DI and remineralizer, a 20 gal breeding / fry tank (guppies and a pair of rams), a 10 gal quarantine tank, a
55 gal Malawi cichlid tank, a 25 gal nano reef, and a 300 gal stock-tank pond on the patio.

Key: ✅ covered · 🟡 partly covered · ❌ not covered. "Where" names the Siphon feature that does it today (checked in the
code on 2026-12-25, not the store text).

### Daily

| Job | Siphon today | Where / gap | How Siphon could help |
|---|---|---|---|
| Feed 8 tanks (flakes, pellets, frozen, live) | ✅ | Feed entry with what, amount, unit; feeding schedule with fast days; Log For Several Tanks; widget tick (Pro) | **Food Rotation**: saved foods per tank, tap the one you used |
| Keep live-food cultures going (brine shrimp hatchery, microworms, vinegar eels, daphnia) | ❌ | Nothing for a culture; a supply or a fake "tank" is the workaround | **Cultures**: a light record with a restart / split / harvest reminder |
| Check temps and that every heater, filter and light is running | 🟡 | Temp is a water-test value; the HA dashboard reads sensors, the store app doesn't | **Quick Look Check**: one tap "all OK" per tank, or note what wasn't |
| Count heads / spot a missing or sick fish | 🟡 | Count and Loss entries; Notes | **Health Note** kind with symptom chips (white spots, clamped fins, gasping) |
| Top off evaporation (reef, pond, open tops) | ✅ | Top Off with gallons and water source; schedule | Evaporation rate per tank ("loses 0.4 gal a day") from top-off gallons |
| Dose all-in-one ferts (planted) | ✅ | Doses with schedule, supply mL-left forecast | — |
| Reef: dosing pump running 2-part / Kalk | 🟡 | A dose can be logged, but a pump that doses every day by itself needs a tap every day | **Automatic Doses**: a dose that counts itself each day until you change it, so the bottle forecast stays right |
| Photoperiod on, CO2 on 1 h before lights | 🟡 | Lights is a free-text note | **Light Schedule** field (on / off / ramp) shown on the tank and in the Sitter Sheet |
| Glance at what's due across all tanks | ✅ | Today, widgets, reminders (Pro), Smart Reminders learn the rhythm | — |

### Weekly

| Job | Siphon today | Where / gap | How Siphon could help |
|---|---|---|---|
| Water changes, % per tank | ✅ | Water Change with %; schedule; calculator; rack batch log | Gallons used and RO/DI made per week, for the water bill and the RO membrane |
| Test water: strips for the community tank, liquid kits for the reef | 🟡 | Water Test form with targets, graphs, Test Timer; **no time of day**, no "which kit" | **Time Of Day** on tests; **Test Kit** per value (strip vs Salifert) so readings from different kits aren't mixed |
| Shrimp: TDS / GH / KH of the new water before it goes in | 🟡 | A test logs the tank, not the bucket | **New Water Check**: log the change water's TDS/GH on the Water Change entry |
| Reef: alk, Ca, Mg, nitrate, phosphate, salinity | ✅ | Marine preset with all of these; graphs; falling-KH warning | **Dosing Adjust Helper**: from alk trend and tank volume, how many mL more or less to dose |
| Remineralize RO water (Salty Shrimp, Equilibrium) | 🟡 | Logged as a dose on a tank; no "batch of water" | Calculator tab: grams of remineralizer for a target GH in X gallons |
| Glass, gravel vac, trim plants | ✅ | Trim entry; Note; Filter Clean; equipment Checked / Cleaned | — |
| Clean pond skimmer basket and pre-filter | ✅ | Equipment with its own every-N-days clean | — |
| Check supplies (food, salt, test reagents) | ✅ | Supplies with low-stock flags, mL-left and CO2 refill forecasts | **Shopping List** made from low supplies, shareable as text |

### Monthly And Quarterly

| Job | Siphon today | Where / gap | How Siphon could help |
|---|---|---|---|
| Rinse sponges, clean canister, replace carbon / filter floss | ✅ | Equipment kinds with Cleaned / Replaced / Changed and their own schedules | Media lines inside one filter (floss monthly, Purigen 3 months) |
| Refill the CO2 cylinder | ✅ | Supply in lb forecasts the next refill from Refilled dates | — |
| Change UV bulb (6–12 months), RO/DI cartridges and membrane | 🟡 | "Bulb Changed" and "Replaced" exist on equipment; RO/DI isn't a tank so it has no home | Equipment **not tied to a tank** (RO/DI unit, the fish room air pump, battery backups) |
| Replace light bulbs / check LED age | ✅ | Light kind with Bulb Changed | — |
| Test air-pump battery backups, generator | ❌ | — | Room-level equipment (above) with a Checked schedule |
| Prune and propagate plants, sell or give away trimmings | 🟡 | Plant list per tank; Sale entry | Plant **Moved / Split** between tanks (like Move Livestock) |
| Money: what did the room cost this month | ✅ | Money tab: in, spent, net, by tank and category | **Running Cost**: electricity per tank from watts × hours (heaters, lights, pumps) |
| Reef: ICP test every 1–3 months | ❌ | Custom values can hold any element, but 30+ values by hand is no one's idea of fun | **ICP Import**: paste or import a Triton / ATI / Oceamo result (CSV or PDF text) into custom values |

### Seasonal

| Job | Siphon today | Where / gap | How Siphon could help |
|---|---|---|---|
| Pond: spring start-up, stop feeding below 50 °F, winter de-icer, net for leaves | 🟡 | Pond can be a tank; schedules; no season rules | **Seasonal Tasks**: a schedule that runs only in some months; a "stop feeding below" temp hint for ponds |
| Summer heat: chiller, fans, hotter = less oxygen | 🟡 | Chiller kind exists; temp swing warning | Room alert from Temp trend (only with sensors) |
| Holiday: someone else feeds | ✅ | Pet Sitter Sheet (free): feeding days, contacts, printable checklist, PDF/PNG/text | **Sitter Check-In**: the sitter ticks days on a web page and the owner sees it (needs a server: big) |
| Vacation feeder / fasting | 🟡 | Fast days; Note | Mark "Away" dates so nothing goes Late and the learned rhythm ignores the gap |

### One-Off And Life Events

| Job | Siphon today | Where / gap | How Siphon could help |
|---|---|---|---|
| Plan a new tank and its stock | ✅ | Stocking Planner, Will It Fit?, Species & Plant Guide, Turn Into Tank | — |
| Cycle a new tank (fishless, ammonia dosing) | 🟡 | Tests and graphs show it; nothing says "cycled" | **Cycling Tracker**: ammonia → nitrite → nitrate stages with a "Looks Cycled" line after 0/0 for a week |
| Buy fish (store, online, auction), pay shipping | ✅ | Purchase with price incl. ship/tax, category and seller; online orders (Not Arrived Yet → Arrived, with dead-on-arrival as a Loss) | Seller ratings ("good from this store, bad from that one") per seller |
| Acclimate and quarantine | ✅ | New Arrival Checklist from the guide; Quarantine Tank countdowns; treatment courses | — |
| Treat an illness (ich, fin rot, internal parasites) | 🟡 | Treatment entry with days, amount; Medication calculator; Start Treatment | **Health Log**: symptom → treatment → outcome on one card, with a photo; dose day reminders |
| A fish dies | 🟡 | Loss entry; row moves to Gone; Note | **Cause Of Loss** (age, disease, jumped, unknown) so the room's loss rate and causes can be seen |
| Breed, raise fry, cull, grow out | ✅ | Breeding view: Spawn, Berried, Fry Seen, Fry Moved, Births, hatch dates, colony chart | Fry **Growth Size** log (length over time) and batch / generation labels |
| Sell / trade / ship fish | 🟡 | Sale entry with buyer; Money | **Price Lists And Stock For Sale**: a shareable list ("Available Now") from counts; shipping log |
| Power outage | ❌ | — | **Outage Mode**: a checklist (battery air pumps, no feeding, insulate) and a Note on every tank at once |
| Move house / move tanks | 🟡 | Move Livestock between tanks; Note | Moving checklist; Log For Several Tanks covers the "did it" part |
| Join a club / post to a forum or Instagram | ✅ | Share Tank image; Tank Journal PDF (Pro); Photo Timeline | Before / After share image from two timeline photos |
| A controller (Apex, GHL, Neptune Trident) or Seneye logs values | ❌ | Owner-only HA sync; the store app reads no device | **Import From Controller CSV** using the existing importer (cheap), live link (big) |
| Smart plugs and sensors | ❌ (store app) | HA dashboard has them; the store app doesn't | Out of scope for the store app; keep it a Home Assistant extra |
| Two people keep the same room | ❌ | One phone; Cloud Backup is a copy, not a sync | **Shared Room** across two phones (big: needs a sync service) |

## 3. Competitors: What They Advertise, Next To Siphon

All accessed 2026-12-25 from search snippets only (see "How it was done"). ✅ advertised · — not seen (unknown) ·
Siphon's column is from the code.

| Area | Siphon | Who Else Advertises It | Which Is Better, And Why |
|---|---|---|---|
| Water tests, targets, graphs | ✅ 13 values + custom, presets, falling/rising/swing warnings, Test Timer | Nearly all: Aquarimate, AquaticLog (50+), Reef Buddy, Fishkeeper, Aquarium Log | **Siphon**, for its warnings (falling KH, pH swing) and Same As Another Tank. **Aquarimate**, for graphs that overlay several values with events [S] (gap #9). |
| Time of day on tests | ❌ | None seen | Gap #1, a cheap way to lead |
| Dosing log and schedule | ✅ Doses with schedules; Dosing calculator | AquaticLog, Reef Trak, Reef Tracker [S]; hardware: ReefBeat, Apex DOS, GHL | Level for hand dosing. A pump that logs itself is gap #2. |
| Dosing bottle / reagent running out | ✅ mL left, count left, CO2 refill forecast | ReefBeat (ReefDose), Kamoer, Apex Trident: own hardware only [S] | **Siphon**: it works for any brand and for ferts, and the CO2 cylinder forecast wasn't seen anywhere |
| ICP import | ❌ | AquaticLog, Reef Analysis (8 labs), Reef Diary, Reef Trak [S] | **Them** (gap #6). Reef-only apps win reefers here. |
| Controller / monitor data | ❌ in the store app (the HA dashboard has sensors) | Apex Fusion, GHL Connect, Seneye, Hanna Lab, ReefBeat, HYDROS (own apps); AquaticLog and Reef Trak import Apex / Seneye [S] | **Them** for live data. CSV import (gap #7) closes most of it without an account. |
| Light schedules | 🟡 text note | ReefBeat, BlueIQ, GHL, Apex (they control the lights) [S] | Different jobs: they switch lights, Siphon only needs to record the times (gap #15) |
| CO2 | 🟡 CO2 gear kind, cylinder refill forecast, Planted (CO2) preset | JBL ProScan works out CO2 from pH and KH [S] | Add a **CO2 From pH / KH** line to the hardness calculator (S). Then Siphon is ahead. |
| Species database | ✅ 1029 species, 303 plants, every entry sourced, Good / Bad Tankmates, Compare | Aquarimate (Aquaribase), AquaHome, Fishkeeper [S] | **Siphon**: sourced entries and Use These Settings. Rivals' reviews complain about wrong entries (competitor-gaps #7). |
| Compatibility / stocking | ✅ Will It Fit? (crowding of all fish together), Stocking Planner, Good Additions | Aquabuildr (with fixes, sex ratios), TankSync [S] | **About level**. Aquabuildr's "suggested fixes" and sex ratios are worth copying into the Planner (S): "add 2 more to make a group of 6". |
| Disease help | 🟡 Treatment courses, Medication calculator, quarantine countdown | AI photo apps (Fish Disease Identifier, AI Aquarium Doctor) [S]; Reef Buddy photo analysis [S] | **Siphon's record-keeping is safer.** A Health Log (gap #4) gives the history without guessing. |
| Medication tracking | ✅ Treatment entry with days, Start Treatment from the calculator | None seen | **Siphon** |
| Breeding | ✅ Breeding view, hatch dates, colony chart, Fry Moved | None seen | **Siphon**, by a long way |
| Quarantine and new arrivals | ✅ Arrival Checklist from the guide, QT countdown | AquaHome (quarantine reminders) [S] | **Siphon** |
| Expenses | ✅ Money tab with sales, buyers, net, by tank and category, online orders | Aquarimate, Aquarium Note, AquaHome, Reef Diary, TankLab [S] | **Siphon**: sales and net, not only spending. Nobody else was seen tracking sales. |
| Equipment / inventory | ✅ Equipment with schedules and actions; Supplies | Aquarimate, AN2, AquaHome, AquaticLog, Reef Diary (purchase date and cost) [S] | **Siphon** for the schedules. **Reef Diary** for purchase date and cost; a **Warranty Until** date is a cheap add (S). |
| Calculators | ✅ Water change, dosing, medication, volume (rectangle, cylinder, bowfront), units, hardness, salinity | Aquarimate, Aquarium Note, Reefi, Reef Trak, aquaPlanner [S]; Reef Analysis does Moonshiners element dosing [S] | **Siphon**: results save straight to doses and treatments |
| Reminders | ✅ Pro phone reminders with Log It / snooze; Smart Reminders learn your rhythm; Today and widgets free | Nearly all | **Siphon**: learned rhythm and act-from-the-notification. Reminders that fail are rivals' #2 complaint. |
| Widgets, shortcuts, voice | ✅ 4 widgets with logging (Pro), long-press shortcuts, Siri App Intents, Lock Screen widget | Reef Book, Aquary, AquaLog (widgets); Reef Trak (voice); Aqua Box (Apple Watch) [S]; Apex has no widgets [R] | **Siphon**, except the watch |
| Photos | ✅ Tank, livestock and plant photos; Photo Timeline; Share Tank image; Tank Journal PDF (Pro) | Aquarimate, AN2, AquaticLog (video too), Reef Trak [S] | **Siphon** for the share image and PDF. **AquaticLog** has video [S]. |
| Social feed / community | ❌ (Share Tank posts anywhere) | Aquabuildr, Reef2Reef app, ReefBot, Reef Factory [S] | **Different bet.** A feed needs servers and moderation. Sharing out to the places people already post is the better fit. |
| Sync across devices / web app | 🟡 Cloud Backup (Pro) to the keeper's own Drive; restoring is free | AquaticLog (web), Aquarimate Live, Reef Buddy (account) [S] | **Them** for convenience. **Siphon** for privacy and no login, and login trouble is rivals' #3 complaint. |
| Shared tank (two people) | ❌ | None seen | Gap #22 |
| Export / import | ✅ CSV, one-file backup, import from a spreadsheet or another app (CSV / Excel) | Aquarium Note (HTML / XML), Aquarium Log (CSV), Hanna (PDF / CSV) [S] | **Siphon**: import from other apps wasn't seen anywhere |
| Pond | 🟡 a pond can be a tank with its own schedules | Fishkeeper [S] | Level. Seasonal schedules (gap #11) would put Siphon ahead. |
| Barcode / QR | ❌ | Fishkeeper (scans store labels), Reef Trak / Reef Analysis (ICP barcode), Aquadesk (tank QR) [S] | **Them**. Tank QR (gap #21) is cheap. Store-label scanning only works for one retailer's labels. |
| Pet sitter | ✅ Pet Sitter Sheet (free): PDF / image / text, feeding days, contacts, checklist | None seen | **Siphon** |
| Account, ads, offline | ✅ no account, no ads, fully offline | Reef Buddy, AquaticLog and Aquarimate Live need accounts; Aquarium Log has ads [S] | **Siphon** |
| Price | Free 3 tanks; $4.99/mo, $39.99/yr, $99.99 lifetime | AquaticLog: free for 1 tank, about $4.99/mo [S]; Reefi: $9.99/mo, $79.99/yr [S]; Reef Diary: $2.99/mo, $24.99/yr [S]; Reef Trak: one-time Premium [S] | **Siphon**'s free tier is more generous than AquaticLog's. Its yearly price is mid-pack. |

**Not seen in any competitor:** time of day on tests, medication logs, breeding records, multi-user tanks, warranty tracking, salt / food
running-out forecasts, NFC, Wear OS. Siphon already has three of these (medication, breeding, running-out forecasts).

## 4. Things We Do Better (For Store Listings)
Each line is backed by code on `main`. The "unlike others" parts rest on snippets, so word them without naming anyone.
- **Breeding built in**: berried dates, hatch estimates, spawns, fry moved, colony growth charts. No other logbook was seen with it.
- **Treatment courses and quarantine countdowns**, with a medication calculator that starts the course for you.
- **Knows when you'll run out**: mL left in each fertilizer or reef bottle and the next CO2 refill, worked out from what you logged. It works with any brand.
- **Learns your routine**: Smart Reminders suggest a schedule from your own log, and you can log right from the notification.
- **Sales as well as spending**: the Money tab shows what the room earns, not only what it costs.
- **A Pet Sitter Sheet in one tap**: a printable feeding plan and checklist for a trip.
- **Plan before you buy**: Will It Fit? and the Stocking Planner check the whole tank's stock together, from 1029 sourced species and 303 plants.
- **Racks are easy**: Log For Several Tanks does one water change for 12 tanks in one go.
- **No account, no ads, works offline**: your data stays on your phone, with free restore and import from other apps or spreadsheets.
- **3 tanks free**, where some rivals stop at one.

## 5. Top 10 Recommendation
In build order. All ten are about 6–8 days of helper time in total, with no server needed.
1. **Time Of Day On Water Tests** (M, Free). The top logging complaint; no rival was seen with it.
2. **Cause Of Loss** (S, Free; the room loss chart in Pro). A tiny change with a lot of insight.
3. **Away Dates** (S, Free). It ties into the Pet Sitter Sheet, and nothing goes Late while you're away.
4. **Cycling Tracker** (S, Free). Reads the tests Siphon already has; helps beginners in their first week.
5. **Automatic Doses** (M, Pro). Dosing pumps and the existing bottle forecast, for any brand.
6. **Room Equipment** (M, Free). RO/DI cartridges, air pumps and backup batteries, with schedules that aren't tied to a tank.
7. **Health Log** (M, Free). Symptom → Treatment → Outcome, with a photo; builds on Treatment courses.
8. **Controller CSV Import + ICP CSV Import** (M, Free import / Pro ICP). Uses the existing importer; matches the reef apps without an account.
9. **Graph Overlays** (M, Pro). Two values and your water changes on one chart: the most praised feature in rivals' reviews.
10. **Shopping List + Seasonal Schedules** (S + S–M, Free). Two small wins: low supplies become one list to share, and ponds get schedules by month.

Small extras that could ride along: CO2 From pH / KH in the hardness calculator, a Warranty Until date on equipment,
"add 2 more to make a group of 6" in the Planner, and Plant Move.

Leave for later, or never: Shared Room (needs servers), AI assistant and photo diagnosis (privacy and safety), strip
reading (accuracy), watch apps (low payoff), and a social feed (moderation).

## Sources (search snippets, accessed 2026-12-25; none fully read)
- Aquarimate: https://apps.apple.com/us/app/id587215055 · https://play.google.com/store/apps/details?id=com.wiselogic.aquarimate
- Aquarium Note: https://www.appbrain.com/app/aquarium-note/com.dyhwang.aquariumnote · AquaHome: https://apps.apple.com/ca/app/aquahome/id1560830257
- Fishkeeper: https://apps.apple.com/us/app/fishkeeper/id6473835925 · Reef Buddy: https://apps.apple.com/us/app/reef-buddy/id1593580822
- Reefi: https://apps.apple.com/ca/app/reefi-aquarium-tracker/id6756351188 · ReefBeat: https://play.google.com/store/apps/details?id=com.hippotec.redsea
- AquaticLog: https://apps.apple.com/us/app/aquaticlog/id583895470 · Aquarium Log: https://www.appbrain.com/app/aquarium-log-tank-management/com.kosick.aquadiary.android
- Aquabuildr: https://apps.apple.com/us/app/aquabuildr/id1568234361 · BlueIQ: https://play.google.com/store/apps/details?id=com.central.blueiq.app
- Apex Fusion / Trident (Neptune Systems FAQ and Reef Builders snippets), Seneye, GHL Connect, Hanna Lab, Reef Trak, Reef Diary, Reef Analysis,
  Reef Tracker (id1639391565), JBL ProScan (https://play.google.com/store/apps/details?id=de.jbl.proscan), Kamoer, HYDROS, TankSync, TankLab,
  Aqua Box, Reef Book, Aquadesk: store-listing snippets found by web search. Open the store page before quoting any of them.
- Earlier repo research: `docs/launch/competitor-gaps.md` (reviews and complaints, 2026-12-24).
