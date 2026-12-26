Report for R5 part C
Commit tested: b9e0733

Scope: I re-ran every repro from reports/2026-12-26-D5 (Corkbark) and 2026-12-26-D6 (Leaflitter) against b9e0733. For Leaflitter I also retried every path D6 used to mix lines, and tried new paths the fixes might have opened. Everything ran in jsdom, in the boots the D5/D6 repros use (`test/reptile-app-rig.js` through `repro/d5/lib.js`, and `test/iso-boot.js` plus test1201's pretend Home Assistant).

- **Repros:** `OUT/repro/d5/` and `OUT/repro/d6/` hold copies of the D5/D6 repros, plus new `r5-*.js` probes. Run any of them as `REPO=<checkout> node OUT/repro/<d5|d6>/<file>.js` from any directory. `run-all.sh` in each folder runs the set.
- **Outputs:** `OUT/out/d5/` and `OUT/out/d6/`. The new regression tests (2650-2651, 2700-2704, 2750-2753) all pass in WT: `OUT/out/tests.txt`.
- **What I changed in the copied repros (the app's behaviour changed on purpose, or the check was wrong):**
  - `d5-dupid.js`: the "one card only" check looked for /Fed|Today/, which the card text ("Next Feed Dec 31") never matched. It now wants "Next Feed" on Боб's card only.
  - `d5-limit.js` check 8: it compared two formulas inside the repro. It now reads the app's own room formula in `rbreedui.js`. The behaviour check is `d5-breed.js` part B, which was already there and passes.
  - `d6-lines.js` / `d6-dupname.js`: restore() was private at 17b4bc7, so D6 called the Store directly. It's now on `IsoApp.restore`, so the repros drive the app's real Restore step, then tap Replace Everything when the sheet opens.
  - `d6-qr.js`'s #11 and #15 lines read a stale toast, and removed the bin with a raw Store remove, which leaves no deletion record. `r5-qr2.js` checks both the way the fix works.
- **Couldn't run:** Playwright/Chromium aren't installed, so I took no screenshots and checked no layout, on a phone or in a browser. I didn't run the real Home Assistant (the YAML scripts): `script.isopod_log` is checked through its JS copy `isoLog`, and by reading the saved YAML in `docs/playbook/backups/`.
- **Harness note (not a finding):** in the sync and dashboard harnesses, a Count Update or Bought can leave the count unchanged. The dashboard side stamps entries with the real clock (Dec 26), and the phone with its fake Dec 24 clock, so the entries sort out of order (`repro/d6/r5-harness-clock.js`). I judged those rows by the toast and by which bin the entry was filed under, never by the count.
- **WT is unchanged:** `git status` is clean. configure.js only writes its gitignored copies.

## Release blockers

The owner's rule for Leaflitter is that lines are never mixed, and D6 treated any way to mix two lines or species as a blocker. Three paths still mix them, all listed below as findings N1–N3:

1. **N1. DATA:** a sync can still leave two bins with one name, which then share one log. That happens when the name comes from a **rename** (D6 B3, partly fixed).
2. **N2. DATA:** `script.isopod_log` / `isoLog` still moves animals into any bin (D6 B4, partly fixed). A Split In or Arrived with any made-up `pair` gets through, and so does a Bought whose What is another species. The live HA YAML in the repo is unchanged.
3. **N3. DATA:** Purchase still counts another line or species into a bin when the What is written without "(Line …)" or isn't one the guide is sure of (D6 B1, partly fixed).

Corkbark (D5): every finding is fixed except two small wording leftovers (POLISH). D5's blocker (duplicate animal ids) is fixed.

## Table: D5 (Corkbark) findings

| # | Finding (D5) | Now | Evidence |
|---|---|---|---|
| 1 | DATA: animals with no a–z letters get one id | **Fixed** | `d5-dupid.txt`: Лиза / Боб / Кузя get `animal_T`, `animal_T_T`, `animal_T_T_2`. Боб's card opens Боб, and the feed shows on Боб's card only. Emoji hand-adds give 3 ids. 0 FAIL / 6. |
| 2 | BROKEN: Restore ignores the 5-animal limit | **Fixed** | `d5-limit.txt`: an 8-animal restore on Free gives "✅ Restored 8 Animals And 0 Log Entries · 3 Kept In Archived Animals (Free Keeps 5 Active)". Same in a Play build, and onto a phone with 2. 0 FAIL / 19. |
| 3 | BROKEN: Make Animals counts samples toward the limit | **Fixed** | `d5-breed.txt` part B: with samples, Make All adds 3 and says "5 Still Waiting". `rbreedui.js:247`/`:378` leave samples out. |
| 4 | BROKEN: no Dusting / food picks for Leopard Gecko, chameleons from the guide | **Fixed** | `d5-dust.txt`: Leopard Gecko and Veiled Chameleon get food picks and the 4 Dusting chips. Matches AGENTS.md "insect eater: … with Prey blank the guide's diet". |
| 5 | CONFUSING: first feed from the checklist not on Today | **Fixed** | `d5-firstfeed.txt`: Noodle is first due Dec 31 (checklist day 7) and Today lists it. Pancake is due Dec 26 (day 2). |
| 6 | CONFUSING: Pro sheet doesn't say why it opened | **Fixed** | `d5-pro.txt`: "You have 5 active animals, and Corkbark Free keeps 5. Archive one to add another…". More reads "Free: Up To 5 Active Animals · You Have 7". An owner gets Close, not Not Now. |
| 7 | CONFUSING: every clutch says "Typical Range Unknown" | **Fixed (for the 10 species with data, when the dam is guide-linked)** | `d5/r5-inc.txt`: Ball Python "Hatch Window Nov 25–Nov 30 (About At 88–90°F: 55–60 Days)". Leopard Gecko at 82°F uses its 82–85°F band. Corn Snake too. D5's own `d5-breed.js` still says Unknown, because it types "Ball Python" without picking the guide match, so the dam has no guide link. That's expected. See N7 for a small gap. |
| 8 | CONFUSING: a label scan while a sheet is open throws the typing away | **Fixed** | `d5-docs.txt`: the sheet stays open, with the toast "⚠️ Not Saved Yet: Save or cancel this first, or tap Open Mr. Noodle #2 to leave what you typed." |
| 9 | CONFUSING: backdated feed says "Taken From The Freezer" but takes nothing | **Changed on purpose (fixed by the toast)** | `d5-feed.txt`: "✅ Logged: Atlas Fed · No Small Rat Taken: The Freezer Had None On Dec 14". The count stays 10, which is D5's second option. AGENTS.md: "A backdated Fed whose freezer pull took nothing … says 'No <Feeder> Taken: The Freezer Had None On <Date>'". The two D5 checks that still want 10 → 9 are the old expectation. |
| 10a | POLISH: "Corkbark Free Holds 5 Animals. Remove The Samples Instead" | **Fixed** | Now "⚠️ Not Kept: Corkbark Free keeps 5 active animals. Remove the samples instead." |
| 10b | POLISH: "Not Saved Yet. Press Back Again…" not sentence case | **Fixed** | The old string is gone (`r5-inc.txt` 10b). |
| 10c | POLISH: hint says "More → Freezer" | **Fixed** | `rapp.js:1177` now says "More → Freezer & Feeders." |
| 10d | POLISH: Pet Sitter Sheet "Feed: Feed On …" when no food named | **Still broken** | `d5-docs.txt` Copy As Text: "== Kyle (Veiled Chameleon) == / Feed: Feed On Friday". Cause: `app/www/sitter.js:197`, where the title falls back to "Feed". See N6. |
| 10e | POLISH: lateness punctuated two ways | **Fixed** | `d5-docs.txt` Today: "Misting: 10 Days Late", "Feed: 9 Days Late". Matches AGENTS.md "late feed rows read 'Feed: N Days Late' like care rows". |
| 10f | POLISH: Crested gecko picks start with Salad/Collards/Squash | **Fixed** | `d5-dust.txt`: Crested Gecko picks start with CGD, Fruit. |
| 10g | POLISH: Vet Sheet "Owned Since Jun 1, 2026 (Today)" | **Still broken** | `d5-docs.txt`: "Owned SinceJun 1, 2026 (Today)" above months of history. Cause: `apps/reptile/www/rvet.js:54`. See N6. |

All 11 D5 repros: 0 FAIL, except d5-feed's two old-expectation checks (#9, changed on purpose). No thrown errors.

## Table: D6 (Leaflitter) findings

| # | Finding (D6) | Now | Evidence |
|---|---|---|---|
| B1 | DATA: Purchase puts another species into a bin | **Partly fixed → N3** | `d6-lines.txt`: Purchase of Rubber Ducky into Dairy Cow #1, and into Powder Orange (form on screen), refused with "⚠️ Lines Stay Separate: Rubber Ducky Can't Go Into Dairy Cow #1. Pick ➕ New Bin Under Bin". The open-order What edit is refused too (`r5-newpaths.txt`). But other spellings of another line or species still go in (N3). |
| B2 | DATA: Edit Entry moves animals across species, or makes an unpaired Split In | **Fixed** | `d6-lines.txt`: moving the Bought to Dairy Cow #1 gives `{"error":"⚠️ Lines Stay Separate…"}`, and the counts are unchanged. The event list no longer offers Split / Split In / Arrived. `d6-counts.txt`: 0 FAIL. Moving a Count Update to another bin is allowed. It moves no animals, so that's a fair correction. |
| B3 | DATA: two bins with one name after sync / restore share a log | **Restore: fixed. Sync of a new bin: fixed. Sync of a rename: still broken → N1** | Restore: "⚠️ This backup has two colonies named Bin A, so their logs can't be told apart. Nothing was changed." (also with Bin A / bin a; `d6-dupname.txt`, `d6-lines.txt`). Sync of a new bin: `d6-sync-samename.txt` gives "Colony 3 (2)" on both sides, with the Dairy Cow entries moved along. Renames: `r5-sync-rename.txt`. |
| B4 | DATA: `script.isopod_log` takes a Split / Split In between any bins | **Partly fixed → N2** | Unpaired is refused: `{"ok":false,"error":"A split is made in the app or on the dashboard, where the line check runs…"}`. A made-up pair still gets through, a Bought of another species gets through, and the HA YAML is unchanged (N2). |
| B5 | BROKEN: dashboard only asks once before splitting two different names | **Fixed** | `d6-lines.txt`: the dashboard refuses Dairy Cow → Rubber Ducky and Dairy Cow → Orange Dairy Cow ("…have different names, and nothing shows they are the same species and line, so they stay apart"). A second tap does nothing. The app refuses Dairy Cow #1 → Bin 7 twice. Matches AGENTS.md "a bin it can't tell about is refused too … no second tap splits". |
| 6 | BROKEN: Available List adds two lines together | **Fixed** | `d6-avail.txt`: "Dairy Cow (Line A) · … 18 Ready" and "Dairy Cow (Line B) · … 13 Ready" on separate lines. |
| 7 | DATA (lineage): a new bin with the old name becomes the split's parent | **Fixed** | `d6-lines.txt`: Zebra #2's Line row reads "Split From Zebra Line A", with parent "Zebra Line A". |
| 8 | DATA (counts): a backdated Count Update via the script ignores later splits | **Fixed** | `d6-script-backdate.txt`: the bin says 110 (120 − 10), and 110 / 30 after a backdated split. |
| 9 | BROKEN: old bin's label says "open this colony once" but opening never gives an id | **Fixed** | `d6-noid-label.txt`: the bin gets an id on the first open, and the label has a QR. |
| 10 | CONFUSING: restore takes "Line A x Line B" and a cross-species Split silently | **Fixed** | The Restore sheet says "⚠️ 1 Colony Has Two Lines In Its Line Box Or Name: Give Each Line Its Own Bin" and "⚠️ 1 Split Moved Animals Between Two Different Species Or Lines: Check Those Colonies". Two bins with the same id: the second is dropped as damaged, as before. |
| 11 | CONFUSING: label scan drops Edit Bin's typing | **Fixed** | `r5-qr2.txt`: the sheet says "What you typed isn't saved yet. Opening this colony throws it away. [Open Zebra] [Keep Typing]". Keep Typing keeps the notes. |
| 12 | POLISH: One Line Per Bin misses common two-line spellings | **Mostly fixed; leftovers → N5** | `r5-onelines.txt`: ",", "/", "+", "&", with, plus, vs, Hybrid, Mixed Lines and "x" are all caught, with no false hits on Xmas, Axanthic, Max, Rex or Oxford. Leftovers in N5. |
| 13 | POLISH: Split into ➕ New Bin starts with an empty name | **Fixed** | `d6-fresh.txt`: the placeholder reads "New Bin Name (Blank: Dairy Cow #2)", and a blank name splits into Dairy Cow #2. |
| 14 | POLISH: "Porcellio laevis · A morph of Porcellio Laevis" | **Fixed** | `d6-fresh.txt`: "Porcellio laevis · A Morph". |
| 15 | POLISH: a removed bin's label says "Isn't On This Phone" | **Fixed** | `r5-qr2.txt`: "⚠️ That Label's Colony (Temp Bin) Was Removed From This Phone". A raw Store remove with no deletion record still gets the general message, which is right. |

Other D6 areas, all still clean:
- The free limit of 3 holds on every path (`d6-free.txt`).
- Counts and splits through the screens (`d6-counts.txt`, `d6-backdate.txt`: 0 FAIL).
- QR codes and the landing page (`d6-qr.txt`: all ok).
- Edit Bin's rename-onto-another-name guard.
- Every Line box spelling D6 tried.

## Findings, worst first

### N1. DATA (blocker): a sync where a rename meets a bin of the same name leaves two bins with one name and one shared log (D6 B3, still broken for renames)
- **Repro:** `REPO=<checkout> node OUT/repro/d6/r5-sync-rename.js` (output in `out/d6/r5-sync-rename.txt`).
  1. The phone and the dashboard sync with Dairy Cow (60) and Rubber Ducky (40).
  2. While they're out of sync, either:
     - the phone renames Dairy Cow → "Colony X" in Edit Bin, and the dashboard renames Rubber Ducky → "Colony X" in its Edit Bin; or
     - the phone renames Dairy Cow → "Colony X", and the dashboard adds a new bin "Colony X" (`isopod_add`).
  3. Sync.
- **Expected:** one side's bin becomes "Colony X (2)", and the sync says so. That's what happens when the phone's bin is new (scenario 3 gives "Colony X (2)").
- **Actual:**
  - Rename on both sides: phone bins "Colony X[60]; Colony X[40]", and HA the same.
  - Entries filed under Colony X on the phone: "Added 60 | Added 40", so the Dairy Cow and Rubber Ducky logs are now one log.
  - The rename-and-add case is the same: "Colony X[60]; Rubber Ducky[40]; Colony X[7]".
  - No "(2)" and no message.
- **Where:** `app/www/isopodlogic.js:288`. `dupRename` skips every bin that was in the last sync (`if (!id || inBase("tanks", id)) continue;`), so a renamed bin is never checked. It also only renames phone bins, not a bin renamed on Home Assistant. It's called from `apps/shared/roomlink.js:58-61`.
- **KNOWN_ISSUES:** "A rename on the losing device that matches an existing name: the kept row becomes 'Name 2'" still doesn't hold for Leaflitter bins. The two lines share one log, so this is worse than written.

### N2. DATA (blocker): `script.isopod_log` still counts animals into any bin (D6 B4, partly fixed)
- **Repro:** `REPO=<checkout> node OUT/repro/d6/r5-newpaths.js`, sections A and B (`out/d6/r5-newpaths.txt`).

| Call to `isopod_log` (as Assist or an automation sends it) | Result |
|---|---|
| `{species: "Rubber Ducky", event: "Split In", quantity: 5, note: "From Dairy Cow #1", pair: "made-up-1"}`, with no Split half anywhere | `{"ok":true}`, Rubber Ducky 20 → 25 |
| `{species: "Rubber Ducky", event: "Arrived", quantity: 7, what: "Dairy Cow", pair: "no-such-order"}` | `{"ok":true}`, Rubber Ducky 25 → 32 |
| `{species: "Dairy Cow #1", event: "Bought", quantity: 10, what: "Rubber Ducky", cat: "Isopods"}` ("I bought 10 Rubber Duckies for the Dairy Cow bin") | `{"ok":true}`, Dairy Cow #1 100 → 110. The card refuses exactly this (B1), but the script has no `_whatCheck`. |

- **Expected:**
  - A Split In or Arrived is taken only when its `pair` names a real other half (a Split on the named bin, or an open order on that bin).
  - A Bought whose What is another species or line is refused, with the card's rule.
- **Where:**
  - `app/www/isopodlogic.js:215` only checks that `pair` is non-empty.
  - The Bought path has no line check at all.
- **The real Home Assistant script hasn't changed:**
  - The newest saved YAML, `docs/playbook/backups/isopod_log-2026-12-23-after-I8.yaml`, still adds a Split In / Arrived quantity to any named bin.
  - Its `pair` field is described to Assist as "Optional: the id that ties two entries together", so Gemini can fill it in.
  - No newer YAML or HA-followups entry for this change is in the repo.
  - AGENTS.md line 176 says "`isoLog` / `script.isopod_log` refuses a Split, Split In or Arrived with no `pair`". That's true of the JS copy only, until the YAML on the HA box is updated.
- This change needs your Code HA session.

### N3. DATA (blocker): Purchase still counts another line or species into a bin when the What isn't written as "(Line …)" or the guide isn't sure of it (D6 B1, partly fixed)
- **Repro:** `REPO=<checkout> node OUT/repro/d6/r5-buywhat.js` (`out/d6/r5-buywhat.txt`). The app has the guide loaded. Each line below is Money → Purchase (`onSubmit`), 3 Isopods, into a guide-linked Dairy Cow bin.
- **Refused now (good):**
  - "rubber ducky", "Rubber Duckies", "Cubaris sp. Rubber Ducky", "Panda King", "Armadillidium vulgare", "Porcellio scaber", "Zebra", "Orange Laevis", "Magic Potion".
  - "Dairy Cow (Line B)" into a bin whose Line is "Line A".
- **Still counted in:**

| What | Into | Result |
|---|---|---|
| "Dairy Cow Line B" | Dairy Cow #2, Line "Line A" | "✅ Logged … Count Now 103". The same line, written with parentheses, is refused. |
| "Line B" | the same Line A bin | logged, 103 → 106 |
| "Dairy Cow (Line B)" / "Dairy Cow Line B" | Dairy Cow #1 (no Line set) | logged. A Split refuses "a Line on one side only". |
| "Orange Dairy Cow", "Dairy Cow F2" | Dairy Cow #1 | logged (the guide only offers choices) |
| "Cubaris" (another genus) | Dairy Cow #1 | logged (no guide match) |

- **On the dashboard (no guide):** "rubber duckies", "Panda King" and "Cubaris" into Dairy Cow are logged. Only the exact bin name "Rubber Ducky" is refused.
- **Expected:** a Purchase into an existing bin follows the same rule as Split into it. A What that names another line in any spelling is refused, and so is a What the card can't place, with "Pick ➕ New Bin". Or it's at least asked with a separate confirm, so it isn't logged silently.
- **Where:** `cards/isopod-room-card.js:343-344`. `if (c.unsure && !(other && a.sp !== b.sp)) return { ok: true };` lets every "unsure" What through. The Line is only read from "(…)" (`_lineInfo`).
- **The owner's call:** AGENTS.md line 176 narrows Purchase to "a What the guide is sure of, another bin's name, or another '(Line …)'". So "Orange Dairy Cow" and "Cubaris" pass by that wording. "Dairy Cow Line B" into a Line A bin is another line, and passes only because it's written without parentheses.

### N4. CONFUSING: after a sync names a bin "Colony 3 (2)", the line check reads "(2)" as a Line and tells the keeper how to merge them
- **Repro:** `REPO=<checkout> node OUT/repro/d6/r5-sync-dup2.js` (`out/d6/r5-sync-dup2.txt`). Run the D6 B3 sync, which now ends with "Colony 3" (from Rubber Ducky) and "Colony 3 (2)" (from Dairy Cow). Then split Colony 3 (2) into Colony 3.
- **Actual:**
  - The split is refused, which is good. But the reason is "Only one of them has a Line set. Set the same Line on both in Edit Bin, or use a new bin."
  - Following that advice would let a Dairy Cow line split into a Rubber Ducky bin.
  - A Purchase of "Colony 3" into "Colony 3 (2)" passes `_whatCheck` (`{"ok":true}`).
- **Expected:** the "(n)" the sync adds isn't read as a Line. The why says the two bins came from different parents (`parent` Dairy Cow / Rubber Ducky are on the bins).
- **Where:**
  - `cards/isopod-room-card.js` `_lineInfo` / `_lineCmp`. The "(…)" part of the name is taken as the Line.
  - `app/www/isopodlogic.js:281` (dupRename picks the "(2)" form).

### N5. POLISH: One Line Per Bin leftovers (D6 #12)
- **Repro:** `REPO=<checkout> node OUT/repro/d6/r5-onelines.js`.
- **Still saved in a Line box:**
  - "Line A ✕ Line B" (✕, which isn't the × the rule knows)
  - "Line A; Line B", "Line A | Line B"
  - "Line A or Line B"
  - "AxB"
- **Still saved as a bin name** (the rule is `twoNames`, which has no "/" and no "Mixed" alone):
  - "Rubber Ducky / Dairy Cow"
  - "Mixed Isopods"
  - "Cubaris Mix"
- `script.isopod_add` itself accepts "Dairy Cow (Line A x Line B)" (`{"ok":true}`). The card's Add Species refuses it, but Assist and HA automations call the script.
- **Where:** `app/www/isopodlogic.js:270` and `:273`; `apps/isopod/src/isoscripts.js` (isopod_add has no `twoNames`).

### N6. POLISH: two D5 #10 wording items are unchanged
- **Pet Sitter Sheet:** "Feed: Feed On Friday" when no food is named (`d5-docs.txt`, Kyle). The cause is `app/www/sitter.js:197`. It's shared, so Siphon and Leaflitter show it too.
- **Vet Sheet:** "Owned Since Jun 1, 2026 (Today)" above feeds and weights from months before (`apps/reptile/www/rvet.js:54`).

### N7. POLISH: a clutch whose incubator is outside the guide's band shows the band's window with no word
- **Repro:** `r5-inc.js`. A Corn Snake clutch at 88°F reads "Hatch Window Nov 25–Dec 5 (About At 78–82°F: 55–65 Days)".
- It's honest about which band it used. But it doesn't say the incubator is 6°F above it, or that eggs at that heat usually hatch sooner.
- **Where:** `apps/reptile/www/rbreed.js:51-66` (`incOf` / `hatchWindow`).

## Areas that are clean
- **Corkbark:** every other D5 area re-ran clean, with no thrown errors:
  - fresh user (9 checks), feeding with the freezer (17 of 19; the other 2 are #9's old expectation), care and own items (14), docs, labels and Vet/Sitter (19), QR ids (14), Pro on/off (14) and the free limit (19).
- **Leaflitter:**
  - Every path that D6 found mixing lines is held now. B3 renames (N1), B4's script holes (N2) and B1's other spellings (N3) are the exceptions.
  - Split ➕ New Bin under another bin's name (any case or spacing) and `isopod_add` near-duplicates are refused.
  - Moving an open order's What to another species is refused.
  - Restore refuses two bins named Bin A / bin a.
  - The free limit of 3, counts, backdating, QR codes and the landing page are all clean.

Release blockers: N1 (a sync rename leaves two bins with one name and one log), N2 (`script.isopod_log` takes a Split In / Arrived with any pair and a Bought of another species, and the HA YAML is unchanged), N3 (Purchase counts in another line or species when the What isn't "(Line …)" or the guide isn't sure). Corkbark: none.
