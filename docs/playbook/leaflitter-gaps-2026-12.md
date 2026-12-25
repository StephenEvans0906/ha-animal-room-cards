# Leaflitter: Missing Features And Competitor Check (2026-12-25)

Branch `claude/leaflitter-gaps`. Research only: no app code changed. This report names other apps so the evidence can be
checked; none of their names go into the app or the store text. Same layout as `siphon-gaps-2026-12.md` (branch
`claude/siphon-gaps`).

**How it was done**
- **Leaflitter's features** come from reading the code on `main` (`8546da2`, 25 Dec 2026): `apps/isopod/src/*.js`,
  `cards/isopod-room-card.js`, `app/www/isopodlogic.js`, the store text (`apps/isopod/store/listing.md`) and
  `docs/playbook/DECISIONS.md`, not only the store text. Free has every feature for 3 active colonies; Pro removes the
  limit: $2.99/mo, $19.99/yr (7-day trial), $44.99 lifetime.
- **Competitors:** see section 3 for what was reachable. App stores are blocked by the network allow-list, so app
  features come from **web search snippets**; vendor pages on the allow-list were read in full.
- Labels: **[S]** = seen in a store or vendor listing snippet; **[P]** = read on the page itself; **[R]** = only from a
  review or a third-party summary. Before quoting any of these in a store listing or ad, open the real page.
- **Rules every suggestion keeps** (the owner's): no new tabs; each feature lives where the keeper already looks (a
  colony's popup, the Log form, Today, Money, the Sales Log or More); the common path (Misted & Fed, Tend All, Count
  Update) gets no extra taps; and **lines stay pure**: nothing here combines or crosses two species or lines (the owner
  rejected that: "why would anyone want to combine two types of isopods to ruin their lines?").

## 1. Missing Features, Ranked

Ranked by how many keepers it helps, times how often, divided by build size. **S** is under half a day, **M** is 1–2
days, **L** is several days or needs a server. "Taps" is what the feature adds to the path it sits on; "0" means the
common path is unchanged.

| # | Feature | Who It Helps | Size | Free / Pro | Where It Lives (Extra Taps) | Why |
|---|---|---|---|---|---|---|
| 1 | **Keep Lines Pure guard** on Split Into an existing bin | Every breeder with morph lines | S | Free | The card's Split form (`_split`, `cards/isopod-room-card.js:256`) and Split Into New Bins. 0 taps when the target is the same line; 1 confirm otherwise | Today a split can go **into any bin**, even another species or line, with no check (read in `_split`: it only checks the count and the name). One mis-pick mixes two lines and the log calls it a normal split. Refuse a different species ("⚠️ Dairy Cow Can't Go Into Rubber Ducky: Lines Stay Separate") and ask once for a different line of the same species. Guide's Bin Mates already says why each line keeps its own bin, so the app should enforce what it teaches. |
| 2 | **Problem Kind chips** (Mold, Grain Mites, Fungus Gnats, Phorid Flies, Ants, Die-Off, Dried Out, Waterlogged) and **Cause Of Loss** chips | Every keeper | S | Free | One optional chip row on the existing Mold / Mites and Loss entries (0 taps if skipped) | "Mold / Mites" is one event today, so the bin's problem line can't say which. Gnats and mites are treated differently (dry the top vs. predatory mites). Loss has no cause, so "this rack keeps losing Cubaris in summer" can't be seen. A room line in Colonies' header: "3 Bins With Gnats". Same idea as Siphon's #3. |
| 3 | **Room Reading** (temperature, optional humidity) with **Too Warm / Too Cold For** lines | Everyone, most of all Cubaris / Nesodillo keepers in summer and winter | S–M | Free | Today's header: one 🌡️ chip "Log Room Temp" (2 taps: chip, number). Shown nowhere else | Each colony already has care targets `tgt.t` [low, high] °F from the guide, but **nothing ever compares them with a reading**. One room reading (or a rack's) gives "Too Warm For 4 Colonies: Cubaris Jupiter, Rubber Ducky…" on Today. Summer heat is the most common way rare Cubaris colonies crash. A history line on the colony page lets a keeper see the July spike next to the losses (#2). |
| 4 | **Feeding Detail: What Was Fed** (remembered per bin) | Every keeper; breeders tuning protein | S | Free | Protein and Calcium entries (and optional on Misted & Fed): a chip row of the bin's last 3 foods, last one pre-picked. 0 extra taps to repeat | Protein is a date only today. Keepers rotate fish flakes, shrimp pellets, dried mealworms, gammarus, cuttlebone, eggshell, Repashy. "What did the Zebras get last time, and did they eat it?" is a real question. Tarantula / invert apps advertise feeding logs (section 3). |
| 5 | **Lineage Card**: source, generation, parent bin, Selected For | Morph breeders (Dairy Cow, Rubber Ducky, Powder Orange, high whites), anyone who sells "pure lines" | M | Free | A "Line" row on the colony page under the name (shown only when set; auto-filled for splits). Edit Bin gets 3 boxes | A bin knows its Line only through its name ("Dairy Cow (Line B) #3"). It doesn't record **where the line came from** (breeder, date), its generation (F1, F2…), its parent bin (a split already writes "From Dairy Cow #1" in the log, but the page doesn't show it) or what it's being selected for ("high white", "no spots"). Buyers ask "where's the line from?" and pure-line sellers want to answer with a record. Also a **Selected** entry: "Kept 20 high whites, culled 35" (Cull Or Sell Out already does the cull; this adds the trait note). Pure lines only: a bin has one line, and the Line field never takes two. |
| 6 | **Available List** (share a price list from live counts) | Anyone who sells starters | M | Pro | Sales Log → "📣 Share Available List" (1 tap from a page already there). Per bin "Price Per Starter" + "Starter Size" (Edit Bin already has Starter Size / Price) | Counts and Could Split Soon already say what can be sold. Breeders post "Available Now" lists on Facebook groups, Instagram, Reddit and MorphMarket. Share Colony already draws images. Text and a Square image: "Rubber Ducky · 10 ct · $60 · 2 starters ready". Nothing on a server. |
| 7 | **Buyer Book** and **Waitlist** | Sellers with repeat customers | M | Free | Sales Log → tap a Top Buyer (already listed) → their history, notes, and "Wants". The waitlist shows as a quiet chip on the colony page ("2 Waiting") | Top Buyers exists but is a total only. Breeders keep a spreadsheet of who bought what, who paid, who wants the next Cubaris starter. Tapping a buyer shows every entry (already in the log). "Wants" is a short list per buyer (bin or species + count); Could Split Soon + "2 Waiting" tells the keeper when to split. |
| 8 | **Shipping Details on a Sale**: ship date, heat / cold pack, carrier and tracking, arrived alive / DOA | Anyone who ships | M | Free | Sale form: one collapsed "📦 Shipped" row (0 taps when not shipped; 3–4 taps when shipped). DOA from the buyer later: the entry's Edit → "Buyer Reports DOA" | Leaflitter has online **orders** coming in (Not Arrived Yet → Arrived, with DOA as a Loss), but nothing for **sales going out**. Vendors ship overnight, hold shipments when either end is under about 30–35 °F or over 90 °F, and want DOA reports within 1–3 hours with a photo (Josh's Frogs, Backwater Reptiles, The Bio Dude, LLL Reptile: section 3). No tracker app was seen with a shipping log. A seller needs "which orders went with a heat pack, which arrived dead, did I refund?" A DOA refund becomes a negative sale in Money so the net stays right. |
| 9 | **Away Dates** (trip mode) | Everyone who travels | S | Free | The Pet Sitter Sheet already saves trip dates; one box "Don't Show Late While I'm Away" (1 tap, on a screen already opened for the trip) | Same as Siphon's #8. While away nothing goes Late on Today or in the reminder, and the sitter's ticks (if logged after) don't look like missed care. |
| 10 | **Bin Labels** (print or share: name, line, added date, a QR that opens the colony) | 10+ bins, sitters, expo tables | S–M | Free | Colony popup footer "🏷️ Label", and the Add Several Bins toast "Print Labels" (1 tap where bins are made) | Matches: QR labels are advertised by MorphMarket Husbandry, LizardBox, MoltMate Pro, Husbandry.Pro and ReptiTrack (section 3) [S], so it is the most-copied feature Leaflitter lacks. Racks of identical shoeboxes are told apart only by tape. Numbered bins ("#3") already exist from Add Several Bins; a sheet of labels for the set is the step after. A QR opens the colony (deep links exist for Siphon; Leaflitter would need its own). A sitter or a helper scans a bin to see its care. |
| 11 | **Supply Batches and Use** (leaf litter, substrate, moss, rotten wood) | Keepers who bake / freeze litter, mix substrate | S–M | Free | Supplies: a "Prepared" date and method (Baked, Frozen, Bought Ready). Litter / Substrate Top-Up gets an optional "From" supply chip that takes 1 off On Hand (0 taps if skipped) | Supplies have On Hand and Low At, but a top-up never uses any, so On Hand only changes by hand. Litter batches are prepared ahead (baked or frozen against mites and hitchhikers) and keepers want to know which batch went into which bin when mites show up (#2). |
| 12 | **Shopping List** from low supplies | Everyone | S | Free | Supplies → "🛒 Copy Shopping List" (1 tap) | Supplies already flag low stock. One shareable text list. Same as Siphon's #13. |
| 13 | **Count By Sample** helper | Anyone counting big colonies | S | Free | The Count Update box: "🧮 Estimate" link (2 taps: counted in a part, how many parts) | Ranges (20-30, 1.5k) exist. "Counted 38 under one quarter of the litter → about 150" is how keepers count. The result fills the box as "About 150"; nothing else changes. |
| 14 | **Expo Day** (fast sales at a table) | Expo and swap-meet sellers | M | Pro | Sales Log → "🛍️ Expo Day": the Available List (#6) as tap targets; each tap logs a Sold with the expo as Platform and the price. A day total at the end. Undo per sale | Sale exists, but logging 30 cash sales at a table one form at a time is slow. Uses #6's prices. Platform is already stored on sales. |
| 15 | **Heat Wave / Outage / Cold Snap checklist** | Everyone in hot or cold places (Arizona summer) | S | Free | Today: a chip appears only when a Room Reading (#3) is out of range or the keeper taps "Power Out". A Note on every colony at once (Tend All already batches) | What to do: move Cubaris lower, frozen water bottle near (not in) bins, add moisture, no heat lamps on bins; in cold, a heat mat on the side, not under. One tap logs "Heat Wave: Moved To Floor" on every bin. |
| 16 | **Cleanup Crew Sent To Vivarium** | Reptile / amphibian keepers who seed vivariums (dwarf whites, powder blues, springtails) | S | Free | Cull Or Sell Out → reason "Seeded A Vivarium" (no money; the vivarium's name as a note) | Today a seeding is a Loss or a Traded with a note, so it looks like a die-off or a gift. A reason keeps losses honest (#2). Later, Corkbark could log the "Cleanup Crew Added" on the enclosure (L, cross-app; not now). |
| 17 | **Springtail Culture Jobs**: Feed Yeast, Restart, Harvest | Springtail cultures (already their own bins) | S | Free | The Log form for a culture swaps "Protein / Calcium" for "Fed Yeast" and "Harvested" (0 taps more) | Cultures already get a kind and their own care card, but share the isopod events. "Harvested a scoop into 3 bins" is a split for springtails; a Restart schedule (every 3–6 months) fits the existing `every` schedules. |
| 18 | **Mancae Batches And Growth** | Breeders tracking generation time | S–M | Free | Mancae Spotted gets an optional "About How Many"; a colony's page shows "First Mancae 3 Months After Added" | Mancae Spotted is a date only. Generation time (added → first mancae → first adults) is the number a breeder uses to plan splits and price lines. Could Split Soon reads counts; this adds the breeding speed it can be checked against the guide's breeding speed. |
| 19 | **Costs Per Bin** (supplies and starters spread over bins) | Sellers pricing starters | M | Pro | Breeder Money already shows in vs out per species; add the supply spend spread by active bins | Breeder Money counts starter purchases only. Litter, substrate and shipping boxes are real costs. Low payoff for the work. |
| 20 | **Shared Room on two phones** | Couples, small businesses with a helper | L | Pro | — | Needs a sync service and accounts (against "no account"). Owner-only HA sync exists for test builds (`docs/launch/roomapps-sync.md`). Not now. |
| 21 | **Photo ID / AI care assistant** | Beginners | L | — | — | **Not recommended.** Needs a server and sending photos out; morph ID from a photo is unreliable. The guide's sourced entries already do the job safely. |
| — | **Combine / cross lines** | — | — | — | — | **Rejected by the owner; not proposed.** #1 goes the other way and guards against it. |

## 2. Day In The Life: 25 Bins, One Keeper

The keeper: 25 bins on two wire racks in a spare room (Arizona, so hot summers): Porcellio (Dairy Cow, Powder Orange,
Spanish Orange) in three numbered lines, Armadillidium (Magic Potion, Zebra), Cubaris (Rubber Ducky, Panda King and one
rare, expensive Cubaris), one Nesodillo, dwarf whites and powder blues grown as cleanup crews for a crested gecko's and a
dart frog's vivariums, and 3 springtail cultures. They sell starters
online and at a monthly expo, trade with two other breeders, and travel twice a year.

Key: ✅ covered · 🟡 partly covered · ❌ not covered. "Where" names the Leaflitter feature that does it today (checked in
the code on 2026-12-25).

### Daily And Every Few Days

| Job | Leaflitter today | Where / gap | How Leaflitter could help |
|---|---|---|---|
| Walk the rack, see what's due | ✅ | Today with Done on each line, Tend All, daily reminder, Due Today widget | Away Dates so a trip doesn't fill Today with Late (#9) |
| Mist the humid side, keep a moisture gradient | ✅ | Misted & Fed with per-bin schedule (`every.mist`), care targets dry / medium / humid from the guide | — (a "both sides OK" tick would add taps to the commonest path; leave it out) |
| Feed veg / leaf litter | 🟡 | Misted & Fed covers it as one event (by design: one care event); nothing says what was fed | What Was Fed chips, last food pre-picked (#4) |
| Check the room temperature (summer above 85 °F, winter below 65 °F) | ❌ | Each colony has a target range (`tgt.t`), but no reading is ever logged or compared | Room Reading on Today with "Too Warm For…" lines (#3), heat-wave checklist (#15) |
| Check ventilation / condensation on lids | 🟡 | The guide's ventilation line on the care card | Waterlogged / Dried Out problem chips (#2) |
| Spot mold, grain mites, fungus gnats, phorid flies | 🟡 | "Mold / Mites" is one event; problem shows on the bin; Problem Cleared; Treatment course with day count; Quarantine | Problem Kind chips (#2), and the room line "3 Bins With Gnats" |
| Spot mancae | ✅ | Mancae Spotted (flag shows 30 days) | About How Many, first-mancae timing (#18) |
| Feed springtail cultures (yeast) and harvest some into isopod bins | 🟡 | Cultures are bins with their own kind and care card; feeding is "Misted & Fed"; a harvest has to be a Split | Culture jobs Fed Yeast / Harvested / Restart (#17) |

### Weekly And Every Two Weeks

| Job | Leaflitter today | Where / gap | How Leaflitter could help |
|---|---|---|---|
| Protein (fish flakes, shrimp pellets, dried mealworms) | ✅ | Protein entry + schedule (default 14 days) | What was fed (#4) |
| Calcium (cuttlebone, eggshell, limestone) | ✅ | Calcium entry + schedule (default 30 days) | What was fed (#4) |
| Top up leaf litter / substrate, add rotten wood, moss | ✅ | Litter / Substrate Top-Up + schedule | Which supply batch went in (#11) |
| Prepare litter: bake or freeze a batch, sort oak / magnolia | 🟡 | Supplies with On Hand, Low At, Expires | Prepared date and method; top-ups use it (#11); Shopping List (#12) |
| Count or estimate bins | ✅ | Count Update takes a number, a range or "1.5k"; "No Count In 90d" flag; Colony Size chart | Count By Sample helper (#13) |
| Check summer / winter: move bins, add heat mats | ❌ | — | Heat Wave / Cold Snap checklist from the Room Reading (#3, #15) |

### Monthly And Seasonal

| Job | Leaflitter today | Where / gap | How Leaflitter could help |
|---|---|---|---|
| Decide which bins to split | ✅ | Could Split Soon chip (count doubled), Room Over Time chart | Waitlist "2 Waiting" next to it (#7) |
| Split a colony | ✅ | Split Into New Bins (numbered), card Split into a new or existing bin, Undo | **Keep Lines Pure guard** when the target is another species or line (#1) |
| Cull a morph line, keep the best for a trait | 🟡 | Cull Or Sell Out in one step | Selected entry with the trait kept, Lineage Card (#5) |
| Start a new line: buy from a breeder, record where it's from | 🟡 | Purchase → New Bin with seller and platform; Arrival Checklist; Quarantine | Lineage Card: source, generation, parent bin (#5) |
| Restart a springtail culture | ❌ | — | Restart schedule (#17) |
| Money for the month / year | ✅ | Money (in, spent, net, by month and year), Breeder Money per species, Sales Log | Costs per bin (#19, low priority) |
| Buy supplies (litter, substrate, boxes, heat packs) | 🟡 | Supplies with low flags; Purchase in Money | Shopping List (#12) |

### Selling, Shipping, Trading

| Job | Leaflitter today | Where / gap | How Leaflitter could help |
|---|---|---|---|
| Post an "available" list (Facebook groups, Reddit, MorphMarket) | 🟡 | Share Colony image (one colony at a time) | Available List from live counts and starter prices (#6) |
| Take an order, keep a waitlist for a rare Cubaris | ❌ | — | Buyer Book with Wants; "2 Waiting" chip (#7) |
| Log a sale with platform and fees | ✅ | Sold with price, buyer, platform, fees; "= each" line; refuses selling more than the bin holds | — |
| Ship: overnight box, heat or cold pack, ship early in the week, hold when origin or destination is under about 30–35 °F or over 90 °F (vendors' rules, section 3) | ❌ | — | Shipped row on the sale: date, pack, carrier, tracking (#8) |
| Buyer reports DOA, refund or reship | ❌ | DOA exists for orders coming **in** only | "Buyer Reports DOA" on the sale; a refund line in Money (#8) |
| Trade starters with another breeder | ✅ | Traded (with buyer as who) | — |
| Expo / show table | 🟡 | Sold with Platform "Expo", one form per sale | Expo Day quick sales (#14) |
| Repeat customers | 🟡 | Sales Log Top Buyers (total only) | Buyer history on tap (#7) |
| Labels for the boxes on the rack and at the expo | ❌ | Numbered names from Add Several Bins | Bin Labels with QR (#10) |
| Seed a vivarium with dwarf whites or springtails | 🟡 | Loss or Traded with a note | "Seeded A Vivarium" reason (#16) |

### Life Events

| Job | Leaflitter today | Where / gap | How Leaflitter could help |
|---|---|---|---|
| A trip, a sitter mists the bins | ✅ | Pet Sitter Sheet (free): days, contacts, checklist, PDF / image / text | Away Dates (#9) |
| Power outage or AC failure in July | ❌ | — | Outage / heat-wave checklist, one Note on every bin (#15) |
| A colony crashes | 🟡 | Loss; problem; notes; photos | Cause Of Loss (#2) and the Room Reading history (#3) beside it |
| A new keeper starts out | ✅ | Species guide (166 species and morphs, sourced), Compare, Use These Settings, Arrival Checklist, sample colonies | — |
| A second person helps with the rack | ❌ | One phone; backup / restore is a copy | Shared Room (#20, L, not now) |
| Phone lost / new phone | ✅ | Backup file with photos, CSV export, restore (free) | — |

## 3. Competitors: What They Advertise, Next To Leaflitter

**What was reachable (2026-12-25):** apps.apple.com, play.google.com, MorphMarket's support and forum pages,
husbandry.pro and lllreptile.com were blocked; thebiodude.com answered with a bot check; reptifiles.com loaded but has no
isopod page. So **every app feature below is from web search snippets [S] or third-party pages [R]; no app page was read
in full.** Josh's Frogs and Backwater Reptiles pages were read in full [P]. The search tool summarizes snippets, and one
summary was wrong where it could be checked (it gave Josh's Frogs' arid isopod range as 60–80 °F; the page says
70–90+ °F), so treat [S] as leads to confirm. Names searched for and **not found at all**: "PodPal", "Isopod Keeper",
"BugBase", a roach colony tracker, "Invert Log", "HerpTracker", "Animal Records", and any Etsy sheet made for isopods.

### Who Else Is Out There

| Competitor | Type | Platforms | Price Seen | What It Advertises | Source |
|---|---|---|---|---|---|
| **CrabPod: Hermit Crab & Isopod** (the only isopod-specific app found) | App | iPhone / iPad | Free; Premium $4.99/mo, $29.99/yr, $39.99 lifetime | Colony population tracking, gravid females and baby sightings with counts, several enclosures, substrate details, target temperature and humidity ranges, reminders (protein, moisture checks), iCloud sync. Premium: growth charts, analytics, "environment stability score", molt predictions | apps.apple.com/app/id6756488972 [S]; appstore-discounts.com, saashub.com [R] |
| **InvertMate** (same maker as CrabPod) | App | iOS | $5.99/mo, $29.99/yr; ads when free | Collection with photos and tags, care guides, feeding schedule, molt history and predictions, temperature and humidity, growth charts, photo timeline, CSV / JSON export. Isopods not seen | apps.apple.com/app/id6754847996 [S]; appshunter.io [R] |
| **MoltMate** | App | Android, iOS | Pro about $8.99 once; free holds 2 | Molts, feedings with prey and acceptance, weight. Pro: breeding (pairings, egg sacs, offspring counts), **QR labels and scanner**, temperature and humidity, reminders, wishlist, iCloud backup. Data on the device | play.google.com …com.moltmate [S]; apps.apple.com id6760183071 [S] |
| **Arachnifiles** | App | iOS | Pro $4.99/mo, yearly, lifetime | Pet profile cards, feeding and molt tracking, share image of the collection; snippet lists isopods and millipedes among animals covered. Reviews: photo crashes, sync data loss | apps.apple.com id1617877723 [S], reviews [R]; 3.7★ / 50 ratings [S] |
| **LizardBox – Critter Manager** | App | iOS, Android | Free + Pro | Insects, arachnids, myriapods; logbook with filters, reminders, length and weight, **QR per critter**, CSV export. Pro: unlimited, photo species ID, weekly recap email | apps.apple.com id1603903840 [S]; play.google.com com.lizardbox [S] |
| **Tarantula Tracker** · **Terrarium Tracker** · **The Spinner's Keep** | Apps | iOS | Free · not seen · $99 | Feeding reminders, molt predictions, JSON backup · care logs with PDF journals · feeding log with prey accepted / refused | apps.apple.com id6754264263, id6752220718, id6759729519 [S] |
| **MorphMarket Husbandry** | Free log inside a marketplace | Web, iOS | Free | Feeding (food and amount), cleaning, weight, pairings; single or **bulk logging**; racks; **printable QR enclosure labels**; "Sales Cards with transferable QR codes and animal history" | support.morphmarket.com articles 302, 315 [S]; community.morphmarket.com/t/48613, /t/34867 [R] |
| **MorphMarket (isopod listings)** | Marketplace | Web | e.g. Cubaris murina "Papaya" 10 ct $14.99 | Isopod listings and seller stores, an Invertebrates forum, per-seller DOA policies (keep the DOA, video proof) | shop.morphmarket.com/collections/isopods-for-sale [S]; community.morphmarket.com/c/invertebrates/43 [S] |
| **Husbandry.Pro** | App (+ web) | iOS | $3.99 to $49.99 tiers seen | Pairings, clutches, offspring, genetic traits, **lineage**, projects; PDF reports (pricing, sales, shows, invoices, labels); QR and NFC tags; **price list export**. Invertebrates not seen | apps.apple.com id6761425491, id1550079634 [S]; husbandry.pro [S] |
| **ReptiTrack** · **Vivarium** · **ExotiKeeper** | Apps (reptile first) | iOS | Free + Pro · $7.99–$19.99/mo · free | Feeding, sheds, food inventory, reminders, export, QR profiles · breeding pairs, smart reminders · feeding and molt intervals. Invertebrates not seen | apps.apple.com id6742119956, id6758921026, id6765792488, id1626789251 [S]; MorphMarket forum t/48836 [R] |
| **Etsy breeder sheets** (generic) | Spreadsheet template | Google Sheets / Excel | $3.63–$12.79 | Breeding log with a **buyer contact tracker**; a dog breeder sheet with a **waitlist** | etsy.com/listing/4503462016 [S] (others as snippets) |

### Shipping And DOA Rules Keepers Follow (for #8)

| Vendor | Rule | Source |
|---|---|---|
| Josh's Frogs | Animals FedEx Priority Overnight. Temperatures checked at scheduling and on ship day; **delayed if origin or destination is over 90 °F or the overnight low is under 30 °F**; under 40 °F, held at a staffed FedEx location. Animal DOA: tell them within 1 hour, photos within 24 h. Insects: a 3-day guarantee, claims within 72 h. Orders can be held up to a month | joshsfrogs.com/live-arrival-guarantee, /shipping-and-returns [P] |
| Backwater Reptiles | Live arrival + 7 days. Claim photo of the animal on the shipping label **within 3 hours**. Void under 30 °F or over 90 °F at the delivery zip, or if no one is home | backwaterreptiles.com/guarantee/live-arrival-guarantee.html [P] |
| The Bio Dude | Isopods covered when shipped FedEx Express; DOA reported **within 1 hour**; holds for weather and holidays; heat packs need a 12×9×6 box or bigger | thebiodude.com/pages/perishable-and-live-animal-shipping [S] |
| LLL Reptile | Guarantee only if transit is **35–90 °F** | lllreptile.com/store/policies/animal-shipping [S] |

A seller's DOA window is often 1–3 hours, so the record a buyer's DOA claim needs (ship date, pack used, carrier,
tracking, photo) has to be on the sale already. That's #8.

### Side By Side

✅ advertised · — not seen (unknown) · Leaflitter's column is from the code.

| Area | Leaflitter | Who Else Advertises It | Which Is Better, And Why |
|---|---|---|---|
| Colony counts and growth | ✅ exact or range, Colony Size chart, Room Over Time, Could Split Soon, "No Count In 90d" (all free) | CrabPod (counts free, growth charts Premium) [S] | **Leaflitter**: ranges, splits and sales move the count, and charts aren't paywalled |
| Babies / mancae | ✅ Mancae Spotted (flag 30 days) | CrabPod (baby sightings with counts, gravid females) [S] | **CrabPod** logs how many; #18 closes it (S) |
| Care schedules and reminders | ✅ misting, protein, calcium, top-up per bin; Today; daily reminder; widget | CrabPod, MoltMate, LizardBox, Tarantula Tracker [S] | **Leaflitter**: four schedules per bin and one Today list for 25 bins; Tend All |
| Temperature / humidity | 🟡 targets per colony from the guide; no readings | CrabPod (targets + stability score), InvertMate, MoltMate Pro [S] | **Them** for readings. A room reading on Today (#3) is lighter than per-bin logs and does more ("Too Warm For 4 Colonies") |
| Feeding detail | 🟡 date only | Most apps: food type; MoltMate and Spinner's Keep: accepted / refused [S] | **Them**. #4 with remembered chips keeps it at 0 extra taps |
| Species guide | ✅ 166 species and morphs + 5 springtails, sourced; Bin Mates, Compare, Use These Settings | InvertMate (care guides), Tarantula Tracker (57 presets) [S]; CrabPod not seen | **Leaflitter**, by far, for isopods |
| Morph lines and lineage | 🟡 line in the bin name; numbered bins | Husbandry.Pro (traits, lineage, projects) [S]; no invert app seen | **Husbandry.Pro** for reptiles; nobody for isopods. #5 makes Leaflitter the first |
| Splits / culls | ✅ Split Into New Bins, Cull Or Sell Out, Undo | Not seen in any app | **Leaflitter**. The one hole: no guard against splitting into another line (#1) |
| Breeding events | ✅ mancae, splits, Could Split Soon | MoltMate (egg sacs, offspring), Vivarium, MorphMarket (pairings) [S] | Different animals: isopods breed in colonies, so Leaflitter's colony model fits better |
| Sales, money, buyers | ✅ Sold / Traded / Bought with platform and fees, Money, Breeder Money, Sales Log with Top Buyers | Husbandry.Pro (sales, invoices, price lists) [S]; Etsy sheets (buyer tracker, waitlist) [S]; CrabPod not seen | **Leaflitter** among invert apps (none seen with sales). **Husbandry.Pro** for price lists, **Etsy sheets** for waitlists: #6, #7 |
| Orders in, shipping out | 🟡 online orders in with DOA; nothing for sales going out | None seen | Nobody does shipping out. #8 would lead |
| QR labels | ❌ | MorphMarket, LizardBox, MoltMate Pro, Husbandry.Pro (+ NFC), ReptiTrack [S] | **Them**: the most-copied feature Leaflitter lacks. #10 |
| Bulk logging | ✅ Tend All, Add Several Bins | MorphMarket (bulk logging) [S] | Level |
| Photos | ✅ per bin and per entry, Photo Timeline, Share Colony image | InvertMate, Arachnifiles (share image), ReptiTrack [S] | **Leaflitter**: share image of one colony with the photo whole; backups carry photos |
| Pet sitter | ✅ Pet Sitter Sheet (free) | None seen | **Leaflitter** |
| Arrival / quarantine | ✅ New Arrival Checklist from the guide, Quarantine, Treatment course | None seen | **Leaflitter** |
| Export / backup | ✅ CSV, one-file backup with photos, free restore | InvertMate (CSV / JSON), LizardBox (CSV), Tarantula Tracker (JSON), Terrarium Tracker (PDF) [S] | **Leaflitter**: a full restore, photos included |
| Sync across devices | 🟡 backup file; owner-only HA sync in test builds | CrabPod (iCloud), MoltMate (iCloud backup), ReptiTrack [S]; Arachnifiles reviews report sync data loss [R] | **Them** for convenience; **Leaflitter** for no account. #20 later |
| Supplies | ✅ On Hand, Low At, Expires | ReptiTrack (food inventory) [S] | **Leaflitter** (litter, substrate, calcium); #11 makes top-ups use it |
| Ads, account, offline | ✅ no ads, no account, offline | InvertMate has ads when free [S] | **Leaflitter** |
| Price | Free 3 colonies; $2.99/mo, $19.99/yr, $44.99 lifetime | CrabPod $4.99 / $29.99 / $39.99; InvertMate $5.99 / $29.99; MoltMate ~$8.99 once; Vivarium $7.99–$19.99/mo [S] | **Leaflitter** is cheapest monthly and yearly; CrabPod's lifetime is $5 less |

**Not seen in any competitor:** splits and culls, a sitter sheet, an arrival checklist, sales tracking in an invert app,
shipping records, waitlists in an app, a sourced isopod guide with morphs. Leaflitter already has all but shipping and
waitlists.

## 4. Things We Do Better (For Store Listings)

Each line is backed by code on `main`. The "unlike others" parts rest on snippets, so word them without naming anyone.
- **A species guide for 166 isopods and morphs, every entry sourced**, with Bin Mates, Compare and Use These Settings. The one isopod-specific rival seen shows no guide.
- **Growth charts free**: Colony Size, Room Over Time and Could Split Soon, where the nearest rival puts growth charts behind Premium [S].
- **Splits and culls in one step**: Split Into New Bins makes numbered bins of the same line; Cull Or Sell Out; Undo on both. No invert app was seen with splits.
- **Counts that follow the log**: ranges like 20-30, and sales, splits and losses move the count, refusing to sell more than a bin holds.
- **Four care schedules per bin** (misting, protein, calcium, litter top-up), one Today list for the whole rack, Tend All.
- **Sales, trades and Money** with platform, fees, Breeder Money per species and top buyers. No invertebrate app was seen tracking sales.
- **New Arrival Checklist and quarantine** from the guide's care, and online orders with dead-on-arrival records.
- **A Pet Sitter Sheet in one tap**, free.
- **No account, no ads, works offline**, with a full backup (photos included) and free restore.
- **Cheapest Pro seen** monthly and yearly: $2.99 / $19.99, against $4.99–$5.99 and $29.99.

## 5. Top 10 Recommendation, In Build Order

All ten need no server. About 7–9 days of helper time in total, or 2–3 days of wall time with 5 helpers in parallel.

### Build Order
1. **Keep Lines Pure guard** (#1, S, Free). A data-safety fix as much as a feature: a split must not mix lines.
2. **Problem Kind + Cause Of Loss chips** (#2, S, Free). One optional chip row each.
3. **What Was Fed** (#4, S, Free). Remembered per bin, last food pre-picked: 0 extra taps.
4. **Room Reading + Too Warm / Too Cold lines** (#3, S–M, Free). Uses the care targets every linked colony already has.
5. **Away Dates** (#9, S, Free). One box on the Pet Sitter Sheet's trip dates.
6. **Lineage Card + Selected entry** (#5, M, Free). Source, generation, parent bin, Selected For; one line per bin.
7. **Available List** (#6, M, Pro). From live counts and starter prices, as text or a Square image.
8. **Buyer Book + Waitlist** (#7, M, Free). Tap a Top Buyer; "2 Waiting" on the colony.
9. **Shipping On A Sale + Buyer Reports DOA** (#8, M, Free). Nobody else does it.
10. **Bin Labels With QR** (#10, S–M, Free). The feature rivals copy most; prints a numbered set straight from Add Several Bins.

Ride-alongs (S, each fits the group that owns the file): Supply Batches and Shopping List (#11, #12) with Group E,
Count By Sample (#13) with Group A, "Seeded A Vivarium" reason (#16) with Group A, Mancae About How Many (#18) with
Group A.

### Groups For Parallel Helpers

Each group owns its own region of a file, so 5 helpers can work at once. Shared rules for all of them:
`app/www/isopodlogic.js` and `script.isopod_log`-style fields change **additively only** (new optional fields; no
renames, AGENTS rule 2); `dist/` is rebuilt, never hand-merged; each group takes its own test-number block below and adds
its own lines to `test/run.js` (expect a one-line merge there); `I_THEME` is not touched; new text in Title Case,
`esc()` on everything shown, toasts confirm success or failure.

| Group | Items | Owns (files and regions) | Must not touch | Tests |
|---|---|---|---|---|
| **A · Log Form Chips** | #2 Problem / Loss chips, #4 What Was Fed (+ #13, #16, #18) | `cards/isopod-room-card.js`: the Log form and Edit Entry (`I_EV_FIELDS`, `I_EV_LBL`, the log form's quick buttons), `isobreed.js` Cull Or Sell Out reasons only | `_split`, Edit Bin, supplies, sale form | test2000–2019 |
| **B · Lines** | #1 Keep Lines Pure, #5 Lineage Card + Selected | `cards/isopod-room-card.js`: `_split` and Edit Bin (`_editBinHtml`, its save); `isobreed.js` Split Into New Bins; the colony page block under the name (`isolayout.js`) | Log form, Sales Log, Today | test2020–2039 |
| **C · Selling** | #6 Available List, #7 Buyer Book + Waitlist | `isobreed.js` Sales Log (`salesHtml` and below); `isocharts.js` Share (a new "Available List" image beside Share Colony); a "Waiting" chip on the colony page (one line, coordinated with B by placing it after B's Line row) | Split, Cull, Log form | test2040–2059 |
| **D · Room And Trips** | #3 Room Reading + Too Warm lines, #9 Away Dates (+ #15 checklist) | `isolayout.js` Today page header; `isositter.js` trip dates; a new small file `apps/isopod/src/isoroom.js` for readings (stored on the phone and in the backup, like sitter.json: `isoapp.js` backup lines only) | Colonies page, card forms | test2060–2079 |
| **E · Ship And Stock** | #8 Shipping + DOA, #10 Bin Labels (+ #11, #12) | `cards/isopod-room-card.js`: `_saleCfg` (sale form) and the supplies block (`_suppliesHtml`, `_supplyModalHtml`); a new `apps/isopod/src/isolabel.js` for labels (and its button in the colony footer and the Add Several Bins toast) | Log form, `_split`, Edit Bin | test2080–2099 |

Collision notes: A, B and E all edit `cards/isopod-room-card.js`, but in separate functions; merge B first (its guard is
a fix), then A and E. B and C both add a line to the colony page: B's Line row first, C's chip after it. D's and E's new
files are copied by `apps/isopod/scripts/build.js` on their own (it copies all of `src/`), but each needs a `<script>` line
in `apps/isopod/src/index.html`: one line each, a trivial merge. Test numbers 2000–2099 are unused on `main` today. The QR code in #10
needs a deep link into Leaflitter that doesn't exist yet (Siphon has one); E owns adding it.

Leave for later, or never: Expo Day (#14, after #6), Costs Per Bin (#19), Shared Room (#20, needs servers), photo ID / AI
(#21), and combining or crossing lines (rejected by the owner).
