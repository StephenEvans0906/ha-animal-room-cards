# Leaflitter Review: Competitors, Three Keepers, And What To Fix (Dec 30 2026)

Report only: no app code was changed. Built from `main` at `246d245d`, the Play store build (`ISO_RELEASE=1`,
`ISO_STORE=play`, cut by `scripts/roomapp-store.js`), served and driven in Playwright on a 390 x 844 phone the way
`scripts/isopod-store-shots-v2.js` does it (stand-in billing; Free for the beginner, Pro for the other two). Data was
typed through the app's own forms or written through `isopod_add` / `isopod_log`, as the store-shot seeders do. All
names are made up. Screenshots are in the scratchpad, not the repo (file names are given as `a07-colony.png` and so on).

This builds on `docs/playbook/leaflitter-gaps-2026-12.md` (Dec 25). Most of that report's top 10 have shipped since:
Keep Lines Pure, Problem Kind chips, What Was Fed, Room Reading, Away Dates, Lineage, Available List, Buyer Book and
Waitlist, Shipped on a sale, Bin Labels. This review doesn't repeat them. It looks at **how the flows feel now** for real
keepers, and at **what Siphon does that Leaflitter doesn't**.

**What I could not reach:** reddit.com, play.google.com, apps.apple.com and community.morphmarket.com are blocked from
this session (the same as on Dec 25). So competitor details come from **web search snippets** and the Dec 25 report's
sources. No Reddit thread could be read, and search does not index r/isopods. Treat the praise and complaints columns
as leads to check before quoting them anywhere. Labels: **[S]** store or vendor snippet, **[R]** review or third-party
summary, **[D25]** carried over from the Dec 25 report.

---

## 1. What Keepers Use Today

| Option | What It Is | Isopod Features | Price | Praise | Complaints / Gaps |
|---|---|---|---|---|---|
| **Mancae – Isopod Tracker** (Android) **[S]**, new since Dec 25 | The only other isopod-only app found, and it's on **Android** like Leaflitter | Per-colony population charts, cross-colony totals and species breakdown, **guided photo-based population estimate** ("estimate population without counting every isopod"), mancae sightings with breeding pace and "first-wave detection", custom species (land or water), environment correlations. Offline, no account, no ads | Not shown in snippets | No reviews found | No sales, buyers, schedules or Today list seen. Data is lost on uninstall unless you export it |
| **CrabPod: Hermit Crab & Isopod** (iOS) **[S]** | Hermit crab app with an isopod side | Colony population, gravid females, baby sightings with counts, several enclosures, target temperature and humidity, reminders, iCloud sync. Premium: growth charts, "environment stability score", analytics | Free; $4.99/mo, $29.99/yr, $39.99 lifetime | None found | Growth charts are Premium. No sales or splits seen |
| **XenoKeeper** (iOS) **[S]** | General exotic-pet field journal | Isopod cultures as colonies, "colony size tracked as a real measurement over time" | Free; Pro and Pro+ subscriptions | None found | Not isopod-first |
| **InvertMate, MoltMate, Arachnifiles, LizardBox** **[D25]** | Tarantula and invertebrate trackers | Feeding, molts, photos, QR labels (MoltMate Pro, LizardBox), CSV export | $4.99–$8.99, or subscriptions | Easy feeding logs | Built around single animals, not colonies. Arachnifiles reviews report photo crashes and sync data loss [R] |
| **MorphMarket Husbandry / Husbandry.Pro** **[D25]** | Reptile breeder tools | Bulk logging, racks, QR labels, lineage, price lists, invoices | Free / $3.99–$49.99 | Bulk logging and QR labels | Reptile-first; invertebrates barely covered |
| **Google Sheets / Excel** **[S]** | What most sellers actually run | Whatever the keeper builds. One public isopod seller sheet is a **stock list with an availability status and a price per row** | Free | Flexible, shareable, has every column you want | No reminders, nothing on the phone at the rack, counts typed by hand, no history |
| **Etsy breeder sheets** **[S][D25]** | Paid Sheets/Excel templates ($4–$13) | Dog, cat and reptile breeder sheets with **litter waitlists**, buyer contact trackers, expense logs. None made for isopods | $4–$13 once | Waitlist and buyer tabs ready-made | Not for colonies; no reminders |
| **Notion** **[S]** | General database templates | Searched: **no isopod or invertebrate template exists**; only pet-care and collection trackers | Free | — | Keepers would have to build it themselves |
| **Facebook groups, Instagram, Reddit, Discord** (selling) **[S]** | Where the sales actually happen | Posts of "available now" lists; buyers comment to claim; sellers DM to arrange payment and shipping | Free | Reach | Facebook bans live-animal sales on Marketplace, and groups can remove sale posts, so sellers post lists in groups and stories and keep the real record somewhere else. **No tool keeps claims, holds, paid and shipped together** |
| **Vendor shipping rules** **[S]** | What sellers copy | Hold when it's too hot or cold; heat or cold packs "can only go so far"; unbox within 1–2 hours or bring inside within 60 minutes for the live arrival guarantee; express shipping required over $50 | — | — | Buyers report heat packs that arrived frozen (Chewy reviews): a seller needs a record of which pack went in which box |

**What this means:** Leaflitter is still the only app seen that has **splits, sales, buyers, a waitlist, shipping and a
sourced isopod guide** together. **Mancae is the new threat**: it's on the same store and has two things keepers love
that Leaflitter doesn't: **a count estimate that doesn't need an exact count**, and a breeding-pace readout. Sellers
otherwise live in spreadsheets plus social posts, so **importing a spreadsheet** and a **claims / holds / paid** record
are the two biggest reasons a seller would switch.

---

## 2. Walkthroughs

**Status, 31 Dec 2026:** I checked every ❌ row below in a browser against `main` at `c51e6e4` (test build, Playwright,
412 x 915). All of them are fixed already; no code was changed:

| ❌ Row | Now | Test |
|---|---|---|
| "Springtails" / "Pink springtails" not in the guide | Asks "Springtails are kept as a culture. Which one is it?" with the guide's cultures ("Pink springtails" → Tropical Pink) | test1368 |
| 4th bin refused, no way to Pro | Free keeps 5, springtails don't count, and the refusal opens the Pro sheet | test5840 |
| No spreadsheet import | More → Import From A Spreadsheet (CSV or Excel) | test5843 |
| Top-Up has no schedule, no quick button | Every 30 days by default, reaches Today, and Top Up Leaf Litter is a quick button on the colony page | test255 |
| + Log is a wall of colony chips | The Log sheet: one sideways row of colonies, then the kinds grid (2 taps), Several Colonies; the grid starts above the fold with 26 bins | test5802-5807 |
| ⏳ Waiting only on the Growth tab | Also on Overview, the Colonies row and the Available List line | test5841 |
| Buyer still waiting after the sale | The sale toast says "Sam Was Waiting For …" and offers Remove From Waitlist (with Undo) | test5841 |
| Claims count as Ready | Claims, Holds and Paid (Pro) come off Ready until sold or released | test5842 |

Rule 0: Corkbark and Siphon have no Buyer Book, waitlist or claims, and the springtail, Top-Up and free-limit rows are
Leaflitter only, so nothing to carry over.

Tap counts don't include typing into a box. "Open" means tapping a colony.

### (a) Beginner: Two Starter Cultures (Free)

Screens: `00-first-open`, `a01`–`a15`.

| Step | Taps | Does It Make Sense? | Where They'd Get Stuck / What's Missing |
|---|---|---|---|
| Open the app | 0 | ✅ Welcome card with Add Your First Colony, Try With Sample Colonies, Add Several Bins | — |
| Add "dairy cow", count 12, Starter Size 10, Starter Price 25 | 2 | ✅ The guide match appears as you type ("Care from the guide: Dairy Cow (Porcellio laevis). Is this the right species?") | **"Starter Price" is unclear.** It means what *you paid*, and it posts $25 to Money as spending. The toast says "**· $25 In Money Care card and targets…**": a run-on, and "$25 In" reads like income (`a03-added`) |
| Add "Zebra isopods", count 10 | 2 | ✅ Matched to Zebra (Armadillidium maculatum) | The add toast with Undo + Arrival Checklist stays up about 10 s and covers the colony list and the Status block (`a03`, `a07`) |
| Open Dairy Cow | 1 | 🟡 Big quick buttons, clear tiles | **A brand-new colony says "Misted + Fed: Tended · No Misting Date Yet"**, and Weekly Tending shows **"✓ This Wk"** with "No Weekly History Yet". It hasn't been tended (`a07`, `a08-colony-2`) |
| Find the New Arrival Checklist | 1 + scroll | 🟡 The most useful thing for a beginner | It's at the **bottom** of Overview, under Status, Add A Job and Weekly Tending (`a08-colony-2`) |
| Start Checklist | 1 | 🟡 Good steps from the guide | **It says "Protein Once A Week", but the colony's Protein schedule is every 14 days** (tile: "Due In 14d · Every 14 Days"). The two screens contradict each other. "Ventilation: About High" reads oddly (`a09-checklist`) |
| Misted + Fed | 1 | ✅ Toast with Undo; tile becomes "Due In 7d" | Misting and feeding are one event. A beginner who mists the damp side twice a week but feeds once can't log them apart |
| Look at Today | 1 | 🟡 "All Caught Up" | Zebra was never misted, but "Every colony is tended". A new colony is due nothing for 7 days, so a beginner gets no nudge in week 1 |
| Turn on reminders | More (1) + Daily Reminder (1) + … | 🟡 | **Daily Reminder is Off** and only found in More. Nothing in onboarding offers it |
| Log a count a month later | 3 (open, Log tab, Log) | ✅ Count Update is the default kind | — |
| Add "Springtails" or "Pink springtails" for the bins | 2 | ❌ **"Not in the guide"**, though the guide has Tropical Pink and four others. "Silver springtails" asks you to pick. The most common thing a beginner types gets no match | |
| Split the booming Dairy Cows into a third, then fourth bin | 5 | ❌ The 4th bin is refused with a toast: "**The Free Version Keeps 3 Active Colonies: Archive One, Or See Pro In More**". There's no button to Pro: it's a dead end (`a15-free-split`) | 3 bins is very small for isopods. Splits count as colonies, so a beginner with 2 starters hits the wall on their first split |

### (b) Hobbyist: 25 Bins, Weekly Tending Round (Pro)

Seeded: 24 bins across Porcellio, Armadillidium, Cubaris, dwarf whites and purples, Nesodillo and springtails, with care
spread over the last 3 weeks and one grain-mite problem. Screens: `b01`–`b09`.

| Step | Taps | Does It Make Sense? | Where They'd Get Stuck / What's Missing |
|---|---|---|---|
| Get 25 bins in from their spreadsheet | 2 taps + typing **per bin** | ❌ There's no import. Restore takes only a Leaflitter backup. Add Several Bins makes numbered bins of **one** species | 25 rounds of the Add form before the app is any use. Siphon imports spreadsheets |
| Colonies tab | 0 | 🟡 The 💧 on each due row is great | The header says **53 Due**, the Today badge says **54** (it adds the problem). "Room Over Time" takes a full row above the list. Bins are sorted A–Z by species. There's **no rack or shelf** field and no sort, but a keeper walks the rack by position (`b01-colonies`) |
| Open Today | 1 | 🟡 Clear sections | **Organised by job, not by bin**: Mist + Feed (17), Protein (12), Calcium (24), Problems (1) = **54 rows for 24 bins**. The keeper standing at bin 7 has to find it in three lists (`b02-today`) |
| Tend All | 1 | ✅ "Tended 17 Bins" with Undo, no confirm | Can't skip one bin that's already too wet, other than undo-all or deleting its entry |
| Protein for the 12 due | **12** | 🟡 One Done each | No "All Done" for a section. What Was Fed chips are only in the colony's Log form, not on these Done buttons |
| Calcium for the 24 due | **24** | 🟡 Same | Same |
| **Round total** | **38** | | Done rows disappear, so there's no "18 Of 54 Done" and no "Done Today" list like Siphon has |
| Substrate top-up across the rack | **5 per bin** (open, + Log, kind, pick, Log) | ❌ Top-Up has **no default schedule** ("No Schedule"), so it never reaches Today, and it isn't a quick button | 25 bins = about 125 taps, or set Top-Up Every in Edit Bin on all 25 first |
| Check moisture / mold / mites | 6 per bin with a problem | 🟡 Mold / Grain Mites / Fungus Gnats / Phorid Flies chips are good (`b05-mold-form`) | **"Checked, All Fine" can't be logged**, so there's no record a bin was looked at. Moisture can't be logged at all, only set as a target |
| Log anything from the floating + Log | 1 + scroll | ❌ "What Happened?" is a **wall of 26 colony chips**. Purchase, Sale, Tend All and Split are below it, off screen. Picking a colony just opens its page (`b07-fab`, `b08-fab-colony`) | Siphon's Log sheet is colony + kind in 2 taps, with "Several Tanks" |
| Colony page | — | 🟡 | **Three "Log" controls on one screen**: the page's Log tab, the floating + Log, and the bottom Log tab. The floating + Log covers the Edit and Delete icons of the first Recent entry (`a11-logtab`). The header status reads "**● Tended**" **in the late red** when Calcium is overdue (`c07-rd-page`) |

### (c) Small Seller: Split, Count, Price, List, Waitlist, Ship, Record (Pro)

Same rack. Screens: `c01`–`c15`.

| Step | Taps | Does It Make Sense? | Where They'd Get Stuck / What's Missing |
|---|---|---|---|
| Split Powder Orange #1 (300) into 2 new bins of 50 | 5 (⋮, Split Into New Bins, From, pick, Split) | ✅ Live preview "New: … Keeps …", toast "Split 100 … Now 200" with Undo (`c02`) | — |
| Price lines and make an Available List | 3 (⋮, Sales Log, Available List) + a price per line | ✅ Live counts, keeps 20 to breed, prices remembered, Copy As Text / Square image (`c04-avail`) | Buried 3 deep under ⋮ "Colony Tools". **One starter size per line**: real sellers offer 10 ct and 25 ct, or juveniles and adults. Rare Cubaris under 20 + a starter are left off (right), but there's no "Waitlist Only" line to post. **Doesn't show who's waiting** |
| Add a waiting buyer | 4 (⋮, Sales Log, Buyer Book, Add) | 🟡 Name + Waiting For (`c05`, `c06`) | **No contact or handle field** (FB, IG, email): a seller has to put it in the note. Leaving takes **3 Backs** (buyer → Buyer Book → Sales Log). (In my run, Escape right after adding a buyer didn't close the sheet; focus may have been in a box, so check on a phone) |
| See that someone is waiting | open + Growth tab (2) | ❌ The "⏳ 1 Waiting" chip is **only on the Growth tab**, not on Overview, the colony row, Today or the Available List (`c07b-growth`) | A seller won't see it when it matters |
| Log the sale with shipping | 7 (open, Sale, Shipped, pack ×2, carrier, Save) + 6 boxes typed | 🟡 Shipped row: date, 🔥 Heat Pack / ❄️ Cold Pack, carrier, tracking. Toast says it all ("… 📦 Shipped Dec 30 · Heat Pack · USPS · Count Now 30") (`c10`, `c11`) | **Doesn't use what the app knows**: no prefill of the starter size or the $35 just set in Available List; **Buyer doesn't suggest Buyer Book names**. Placeholders "e.g. Facebook, AquaBid" (a fish auction site; "e.g." breaks the house style) and "Who bought it" (not Title Case). The **sale Date is at the very bottom, under the optional Shipped row**, so it's easy to miss. Saving closes the colony page |
| Waitlist after selling to that buyer | 5 + 3 Backs | ❌ **Sam is still "Waiting For Rubber Ducky"** after the sale to Sam (`c13-buyerbook-after`) | Must be removed by hand: ⋮ → Sales Log → Buyer Book → Sam → Remove |
| Claims, holds, paid | — | ❌ None. A claimed starter still counts as Ready in the Available List | This is the Facebook "claim in the comments" flow, and what sellers keep a sheet for |
| Money and Breeder Money | 1–2 | ✅ Fees, Kept, profit and avg price per species (`c14`, `c15`) | Avg is per animal ($3.50), but sellers think per starter ($35) |

---

## 3. Siphon Patterns Leaflitter Lacks Or Does Worse (Rule 0)

Seen side by side in the same harness (Siphon's sample room, `s01`–`s09`).

| Siphon Pattern | Siphon | Leaflitter | Gap |
|---|---|---|---|
| **Log sheet** (floating + Log) | Item chips across the top + a **grid of 15 kinds** (Water Change, Fed, Test …, Purchase, Sale) + **Several Tanks** for any kind: 2 taps (`s02-fab`) | "What Happened?": a wall of colony chips that only opens the colony page; actions are below the fold (`b07-fab`) | **Worse.** Port the sheet: colony + kind grid + **Several Colonies** |
| **Quick-action popup menus** | Water Change ▾ 10% / 30% / 50% / Other Amount…; 6 quick buttons including **More** (`s07-tank-quickmenu`) | 4 quick buttons (Misted + Fed, Protein, Calcium, Sale), no menus, no More; Top-Up and Mold need the Log tab dropdown | **Missing.** Misted + Fed ▾ (Both / Misted Only / Fed Only), Protein ▾ (last 3 foods), Calcium ▾, a **Top-Up** button and **More** |
| **Item ⋮ menu** | Edit, Share, Tank Journal, Pet Sitter Sheet, Automatic Doses, Seasonal Schedules, Add A Job, Move Livestock, Calculators, Plan Additions, Archive (`s08-tank-menu`) | Share + Edit icons only; Label and Archive are in the footer; Add A Job is a button on Overview | **Missing.** A colony ⋮ with Label, Split From Here, Sale, Add A Job, Journal, Archive |
| **Today** | "**2 Of 9 Done**", group rows with one Done ("Feed · 5 Tanks · Done"), **Done Today** list with undo, dated Upcoming (`s04-today`) | Job sections, no progress, only misting has a bulk button (Tend All), done rows vanish, Coming Up as a run-on line | **Worse.** Progress line, section "All Done", Done Today list |
| **Add A Job** | Tank page Jobs block + ⋮ | Colony Overview button, Today's Jobs | ✅ Same (already ported) |
| **Money** | Month / year, drill-down, Sales | Same tile + Sales Log + Breeder Money | ✅ Leaflitter is ahead for sellers |
| **Share card** | Share Tank image (layouts, colors, fun stats) | Share Colony + Available List image | ✅ Same idea |
| **What's New** | More → Help | More → Help | ✅ Same |
| **Import From Spreadsheet Or App** | Free; any CSV, column mapping, template | None | **Missing.** The biggest reason a sheet-keeper won't switch |
| **Smart Reminders** (learned rhythm, `habits.js`) | Learns each tank's real gap from the log, nudges "usually every 6 days" | Fixed schedules only | **Missing.** Especially useful for Cubaris that get misted more in summer |
| **Seasonal Schedules** | Per-tank summer / winter schedules | None | **Missing.** Isopod misting changes a lot by season (AZ summer) |
| **Tank Journal (PDF)** | Per-tank history as a PDF | None (the PDF engine already prints Bin Labels) | **Missing.** A **Colony Journal / Line History** PDF is proof of a pure line for a buyer |
| **Sort Tanks** | ⋮ → Sort Tanks | A–Z by species only | **Missing.** Sort by Rack, Most Overdue, Count, Added |
| **Free limit tap-through** | "⭐ … With Siphon Pro" buttons open the Pro sheet | A toast saying "See Pro In More" | **Worse.** One-line fix |

Leaflitter has things Siphon doesn't (Arrival Checklist, Waitlist, Available List, Shipped, Labels with QR, Lines). Siphon
could take **Shipped on a sale** and **Buyer Book** for fish and shrimp sellers, under the same rule.

---

## 4. Ranked Gaps

Ranked by how many keepers it helps × how often ÷ effort. **S** under half a day, **M** 1–2 days, **L** several days.

| # | What | Why It Matters For A Real Keeper / Seller | Who Else Has It | Effort | Free / Pro | Fix Or New |
|---|---|---|---|---|---|---|
| 1 | **Tending Round** on Today: walk bins in rack order, one card per bin with Mist / Fed / Protein / Calcium / Top-Up / Looks Fine / Problem toggles, then Next Bin; plus **All Done** on each Today section and a **"18 Of 54 Done"** line with a Done Today list | The weekly round is *the* daily-use moment. Today is 54 rows for 24 bins and 38 taps; it should be about 25 taps (one per bin) or a few with All Done | Siphon (group Done, progress); MorphMarket (bulk logging) | M | Free | New (Today) + fix |
| 2 | **Log sheet like Siphon's**: colony picker + kind grid + **Several Colonies** for every kind | "What Happened?" is a chip wall that just opens a page. Logging a top-up on 10 bins is 50 taps today; with Several Colonies it's about 13 | Siphon | M | Free | Port (Rule 0) |
| 3 | **Quick buttons: More + popup menus + Top-Up**: Misted + Fed ▾ (Both / Misted Only / Fed Only), Protein ▾ last foods, Top-Up, Looks Fine | Misting and feeding are separate jobs for most keepers; top-up and checks are weekly jobs with no button | Siphon (Water Change ▾, More) | S–M | Free | Port |
| 4 | **Waitlist that works**: "⏳ 2 Waiting" on Overview, the colony row and the Available List line; the Sale form suggests waiting buyers and Buyer Book names; selling to a waiting buyer asks "Remove Sam From The Waitlist?" (Undo) | Today a seller doesn't see who's waiting and the list goes stale after every sale | Etsy breeder sheets (waitlist tab) | S–M | Free | Fix |
| 5 | **Status wording fixes**: no "Tended" or "✓ This Wk" on a never-tended colony; the header status isn't "Tended" in red; one Due number in the header and badge; the Arrival Checklist's protein matches the schedule; the add toast reads "· $25 Spent · Care From The Guide"; Starter Price → "Paid For Starter $" | Each one makes a beginner doubt the app on day 1 | — | S | Free | Fix |
| 6 | **Import a spreadsheet** (colonies: name, species, count, added, line, rack, last misted / protein / calcium; optional sales) using Siphon's importer | Almost every serious keeper and seller already has a sheet. Typing 25 bins is the first hour and a reason to quit | Siphon | M | Free | Port |
| 7 | **Rack / Shelf** on each bin + **Sort Colonies** (Rack, Most Overdue, Name, Count) | Racks of identical shoeboxes are worked by position; labels already print, so print the rack too | Siphon (Sort), MorphMarket (racks) | S–M | Free | New |
| 8 | **Claims, Holds and Paid** on sales: Claimed → Paid → Shipped → Arrived; a hold takes a starter out of "Ready" in the Available List | This is the Facebook/Discord claim flow and the main thing sellers use a sheet for | Nobody seen | M | Pro | New |
| 9 | **Free limit: tap-through to Pro**, and reconsider the limit (5 bins, or count per species/line, not per bin) | Splits count as colonies, so beginners hit the wall on their first split, and the toast doesn't lead anywhere | Siphon (tap-through); CrabPod / Mancae seem not to limit by colony | S (fix) / decision | — | Fix + pricing decision |
| 10 | **Count Estimate** helper (counted in a part × parts, or a photo guide) on Count Update | Mancae's headline feature; nobody counts 1,500 dwarf whites | Mancae (photo estimate) | S | Free | New |
| 11 | **Colony Journal / Line History PDF** (source, generation, splits, counts, photos) to hand a buyer | Proof of a pure line; the PDF engine already exists for labels | Siphon (Tank Journal); Husbandry.Pro (lineage reports) | M | Pro | Port |
| 12 | **Several starter sizes per line** on the Available List (10 ct $35, 25 ct $75; Juveniles / Adults) and a "Waitlist Only" line | How isopods are actually listed | Seller sheets | S–M | Free | New |
| 13 | **Buyer contact / handle** field (FB, IG, Discord, email) in the Buyer Book, still phone-only and never synced | Sellers need to know where to message a buyer | Etsy sheets (buyer contact tab) | S | Free | New |
| 14 | **Moisture check / "Looks Fine"** entry and a default **Top-Up** schedule (e.g. 30 days) | A round with no record of a check isn't a record; top-ups never reach Today | CrabPod (moisture reminders) | S | Free | New + fix |
| 15 | **Smart Reminders** and **Seasonal Schedules** from Siphon | Misting changes with the season; learned gaps beat fixed 7 days | Siphon | M | Pro | Port |
| 16 | **Guide matching**: "Springtails", "Pink springtails", "Mixed powders" → a pick list (springtail entries, Mixed Bin) | The most common words a beginner types | — | S | Free | Fix |
| 17 | **Reminders offered at the first add** (Daily Reminder is Off and buried in More) | A beginner never finds it | Siphon onboarding offers reminders | S | Free | Fix |
| 18 | **Breeding pace**: added → first mancae → first split, against the guide's speed | Mancae advertises it; sellers plan from it | Mancae | S–M | Free | New |
| 19 | **Sale form order and wording**: Date up top; placeholders in Title Case without "e.g."; platform suggestions Facebook Group, Instagram, MorphMarket, Reddit, Discord, Expo; avg per starter in Breeder Money | Small, but it's the form a seller fills in most | — | S | Free | Fix |
| 20 | **Colony ⋮ menu** (Label, Split From Here, Sale, Add A Job, Journal, Archive) | Puts seller actions where the colony is; less hunting in ⋮ Colony Tools | Siphon | S | Free | Port |

---

## 5. Top 10 Recommendations

1. **Tending Round + All Done + progress on Today** (#1, M, Free). Cuts the weekly round from 38+ taps across three lists to about one tap per bin, in rack order.
2. **Siphon's Log sheet with Several Colonies** (#2, M, Free). Colony + kind in 2 taps; any kind for many bins at once.
3. **Quick buttons: More, popup menus, Top-Up, Looks Fine** (#3 + #14, S–M, Free). Misted Only / Fed Only; last foods on Protein; checks are recorded.
4. **Make the Waitlist work** (#4, S–M, Free). Visible on the colony and the Available List; the Sale form knows buyers and prices; selling to a waiting buyer offers to clear them.
5. **Fix the day-one wording** (#5 + #16 + #17 + #19, S, Free). Tended / ✓ This Wk / red "Tended" / 53 vs 54 / protein weekly vs 14 days / "$25 In Money" / "Starter Price" / "Springtails" not matched / reminders off.
6. **Spreadsheet import** (#6, M, Free). Reuse Siphon's importer; it's the bridge from the sheets sellers already keep.
7. **Rack / Shelf + Sort Colonies** (#7, S–M, Free). The round, the labels and Today all follow the rack.
8. **Claims, Holds and Paid** (#8, M, Pro). The one seller job no tool seen does, and it fits Pro.
9. **Free limit tap-through, and a decision on the limit** (#9, S + decision). At least make the refusal open Pro; consider 5 bins or a per-line limit so a first split isn't a paywall.
10. **Count Estimate + breeding pace** (#10 + #18, S–M, Free). Answers Mancae's two headline features on the same store.

Rule 0 for these: 1, 2, 3, 5 (the matching wording), 7 (Sort) and 9 already exist in Siphon or are Siphon fixes being
ported; Corkbark should be checked for the same Today and Log sheet patterns; the dashboard card shares the status
wording and the Sale form (`cards/isopod-room-card.js`), so #5 and #19 apply there too.

---

## 6. Confusing Or Wrong In Current Flows

1. **"Tended" on a colony that was never tended** (tile, header dot, "✓ This Wk" with "No Weekly History Yet"). `a07`, `a08-colony-2`.
2. **Header status "● Tended" drawn in the late red** when calcium is overdue: the color and the word disagree. `c07-rd-page`.
3. **Arrival Checklist says "Protein Once A Week"**, while the colony's Protein tile says "Every 14 Days". `a09-checklist`.
4. **Colonies header "53 Due" vs Today badge "54"** (the badge counts the problem). `b01-colonies`.
5. **Add toast run-on and ambiguous money**: "✅ Added Dairy Cow. · $25 In Money Care card and targets from the guide (Dairy Cow)." `a03-added`.
6. **"Starter Size / Starter Price"** in Add and Edit Bin means *what you paid*, but next to the Available List's selling price a seller reads it as their price.
7. **"What Happened?" sheet**: 26 colony chips push Purchase, Sale, Tend All and Split off screen, and a chip only opens the colony page. `b07-fab`.
8. **Three "Log" controls on one screen**, and the floating + Log covers the first Recent entry's Edit / Delete. `a11-logtab`.
9. **Waitlist chip only on the Growth tab**, and the waitlist doesn't clear after a sale to that buyer. `c07b-growth`, `c13-buyerbook-after`.
10. **Buyer pages stack 3 deep** (Sales Log → Buyer Book → buyer), each needing its own Back.
11. **Sale form**: Date sits under the optional Shipped row; "e.g. Facebook, AquaBid" (fish auction site, and "e.g." is against the house style); "Who bought it" isn't Title Case; no Buyer Book suggestions; Available List price and size aren't prefilled. `c08`, `c10`.
12. **Free limit refusal is a dead-end toast** ("…Or See Pro In More"). `a15-free-split`.
13. **"Springtails" and "Pink springtails" aren't matched** to the guide's springtail entries.
14. **Top-Up has no default schedule**, so it never reaches Today; there's no way to log "checked, looks fine".
15. **Cancel on Add A Colony needs a second tap** ("Not Saved Yet. Tap Again To Discard") even with only a name typed. That's the house rule, but on Cancel itself (an explicit choice) it reads as the button not working.
16. **Toasts with Undo stay up about 10 s** and cover the colony list or Status block right after adding.

---

## Sources

- Mancae – Isopod Tracker: https://play.google.com/store/apps/details?id=com.kc.mancae (snippets only; blocked)
- CrabPod: https://apps.apple.com/app/id6756488972 (snippets); https://www.saashub.com/crabpod; https://alternativeto.net/software/crabpod-hermit-crab-and-isopod/
- XenoKeeper: https://chrome-stats.com/d/id6778471543
- Isopod seller stock sheet (public Google Sheet): https://docs.google.com/spreadsheets/d/1wscRIdQaqCuoqaNKV5-qXvwUEgHU3pwlBcla2eLua60/edit?gid=0
- Etsy breeder sheets with waitlists: https://www.etsy.com/listing/4519936782, https://www.etsy.com/listing/4481844641
- Notion pet templates (no isopod template): https://www.notion.com/templates/collections/pets-are-people-too
- Shipping rules: https://rubberduckyisopods.com/collections/all/products/dubrovnik-isopods-armadillidum-klugii-10-count, https://shop.terrariumtribe.com/policies/shipping-policy, https://www.pangeareptile.com/pages/live-insect-and-isopod-shipping, https://light.fish/listing?id=734, https://www.thebiodude.com/pages/perishable-and-live-animal-shipping
- Heat pack reviews: https://www.chewy.com/joshs-frogs-dwarf-tropical-white/dp/928398
- Facebook live-animal sales: https://light.fish/blog/can-you-sell-fish-on-facebook
- Counting threads: https://arachnoboards.com/threads/safest-way-to-count-isopods.357404
- Everything marked [D25]: `docs/playbook/leaflitter-gaps-2026-12.md` section 3
