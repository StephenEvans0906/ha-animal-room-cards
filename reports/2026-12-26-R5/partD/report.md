Report for R5 part D
Commit tested: b9e0733

Part D is the re-check of every D7 (privacy, store and Pro promises) and D8 (fresh eyes, accessibility, screens) repro, plus the axe-core checks that D8 couldn't run.

**Release blockers: none.**

- **D7:** all 11 findings are fixed or changed on purpose. One fix left store and privacy text behind. Leaflitter's label QR no longer visits a web page, but the listing and the privacy page still say it does (new finding 1).
- **D8:** 11 of the 12 findings are fixed, going by what jsdom can show. Finding 6 (one word per feature) is mostly fixed; four small word differences are left (new finding 2).
- **axe-core** (now installed), run in jsdom on the main screens of all three apps: **no violations.** What jsdom can't judge is listed below.

## How this was tested

- **Worktree:** /root/w/r5wD, detached at b9e0733. No code was changed, and `git status` is clean after the runs. Everything ran single-process.
- **Repros:** copied from reports/2026-12-26-D7 and D8 into `repro/d7/` and `repro/d8/`, then run with REPO=/root/w/r5wD. The whole set runs with `REPO=<checkout> sh /root/w/r5D/repro/run-r5D.sh` (about 25 minutes). Outputs are in `out/` (D7) and `out/d8/` (D8).
- **Changes to the copied repros** (every default path is now /root/w/r5wD; outputs go to `out/d8`):
  - `d7/d7-siphon-pro-gates.js`: the wording changed on purpose, so two word lists are wider. The planner list adds "more than 1 Stocking Plan" and the Today list adds "logging tasks on the widget and Today". The ICP check also looks for the old refusal text. The script now prints the Pro sheet's new `#prowhy` line.
  - `d7/d7-deeplinks.js`: also shows Leaflitter's new "Open <Colony>? / Keep Typing" ask and taps both buttons.
  - `d8/lib.js`: OUT is now `out/d8`. `run-all.sh` follows.
  - `d8/findings.js`: kept unchanged, and its output is in `out/d8/findings.txt`. Read it with care:
    - Its checks 1 and 2 test whether the menu sits inside the dialog. The fix keeps it outside and uses `aria-owns`, so they still say FOUND.
    - Its Siphon check 7 reads a missing `aria-controls` as broken.
    - **`d8/r5-checks.js` replaces it**, with one check per finding written for the fixes in 0cc597f (`out/d8/r5-checks.txt`).
- **New scripts:**
  - `d8/axe-common.js`, `axe-siphon.js`, `axe-rooms.js` and `axe-sanity*.js` (the axe run);
  - `d8/kinds.js` (summary of the walks' screen-reader checks);
  - `d8/walks.sh` (the D8 walks);
  - `r5/leaf-label-text.js`.
- **Repo tests, all passing** (`out/tests/`): test2086 (ICP on Free), 2144, 2220, 2222, 2223, 2800, 2801 and 2850-2853.
- **Couldn't run:** Playwright and Chromium aren't installed. So `scripts/device/a11y.js`, `scripts/phone-sweep.js` and `scripts/phone-sweep-rooms.js` didn't run as written. Their scenes and the repo's own axe settings were reused in jsdom. There was no device, so TalkBack and VoiceOver weren't heard.

## New findings, worst first

### 1. CONFUSING (store and privacy text versus code): Leaflitter still says a label scan opens a web page and needs the internet, but the QR now opens the app directly

- **Repro:** `REPO=<checkout> node /root/w/r5D/repro/r5/leaf-label-text.js` (`out/r5-leaf-label-text.txt`).
- **Steps:** add a colony, give it its label id, then read the label link and the texts.
- **What the code does now:** the QR holds `leaflitter://colony/bin-app-…` (`apps/isopod/src/isolabel.js:97-99`). AGENTS.md's Leaflitter selling bullet says the same ("no internet, no web page"). This is the D7 #6 fix.
- **What the texts still say:**
  - `apps/isopod/store/listing.md:81`: "• Works offline (scanning a bin label opens a web page first)".
  - `site/isopod/privacy.html:32`: "A bin label's QR code opens a page of this website … Scanning one needs the internet, and the phone that scans it visits that page (… the site's host sees the phone's IP address)".
- **Expected:** both say a scan opens Leaflitter directly, with no internet. The listing can go back to "Works fully offline". The privacy page can add that labels printed before Dec 26 still open the web page first. The help page (`site/leaflitter/help/index.html:73`) is already right.

### 2. POLISH (D8 #6 left over): four word differences remain after "one word per feature"

- **Repro:** `out/d8/r5-checks.txt` and the walk outlines (`out/d8/*-outlines/`, `out/d8/today-stack.txt`).
- **What's left:**
  - **Siphon's trip banner heading:** it reads "✈️ Away · Back Dec 23" (`app/www/away.js:264`), not "✈️ Away Until …" as AGENTS.md's D8 bullet says and the other two apps show.
    - The merge 4c25651 kept D3's "Away · Back" (first day home) with D8's emoji. test2042 asserts it.
    - So this is probably intended. If so, AGENTS.md should say Siphon differs.
  - **Leaflitter's trip sentence:** it says "Nothing shows **as due** while you're away" (`apps/isopod/src/isoroom.js:167`). AGENTS.md's one sentence is "Nothing shows as late while you're away, and reminders wait until you're back."
  - **Corkbark Late versus Overdue:** a late feed is "Feed: N Days Late" on Today but "Feed Overdue Since Dec 22" on the animal page (`apps/reptile/www/rmodel.js:284`; see `out/d8/corkbark-outlines/keeper-today.txt` and `keeper-animal.txt`). The colon is now consistent.
  - **Leaflitter's sale button:** Money still says "💵 Sale / Trade" (`apps/isopod/src/isolayout.js:315`, `:358`), against "Sale" in the other two. This wasn't in the fix list.

## D7 findings: re-check

| # | D7 finding | R5 result | Evidence |
|---|---|---|---|
| 1 | BROKEN: Siphon Pro gates missing from the store, website and Pro sheet; ICP breaks "import is free" | **Fixed** | Every gate is named in all 5 texts (`out/d7-siphon-pro-gates.txt`). The ICP gate is gone from `app.js` (test2086: an ICP file on Free comes in, with no Pro mark). The website row reads "…a controller or ICP lab results ✓ / ✓". The App Review note now names every gate, adds "Everything else, imports included, is free", and no longer says "every other screen works without Pro". The Pro sheet says why it opened: "Automatic Doses Are Part Of Siphon Pro" (`#prowhy`). |
| 2 | CONFUSING: the owner HA sync carries buyer names and notes | **Changed on purpose** | Stephen's decision, written in docs/duet-campaign3.md D7: test builds only, to the owner's own HA. All three privacy pages say so (`site/privacy.html:62`, `site/reptile-privacy.html:63-65`, `site/isopod/privacy.html:36`). The Buyer Book is still never synced: `buyers.json` is only on the phone and in the backup (`out/d7-leaflitter-privacy.txt`). |
| 3 | CONFUSING: the Available List takes its price from the last sale | **Fixed** | All lines now read "10 ct · Ask" (`out/d7-leaflitter-avail-price.txt`). AGENTS.md: "never from a sale … (Duet D7 #3)". |
| 4 | CONFUSING: the Tank Journal prints sellers' names | **Fixed** | Journal document and PDF: no marker (`out/d7-siphon-privacy.txt`). The privacy page says "never a buyer's or a seller's name". |
| 5 | CONFUSING: privacy pages miss the newer ways data leaves the phone | **Fixed** | Each page lists them. Corkbark: Hand Over Records, Vet Sheet, Pet Sitter, Share / For Sale, labels. Leaflitter: Available List, Share Colony, Pet Sitter, Bin Labels, Buyer Book. Siphon: Tank Journal, Pet Sitter. The Leaflitter label line is now wrong the other way (new finding 1). |
| 6 | CONFUSING: Leaflitter labels need the internet and github.io | **Fixed in code** | The QR is `leaflitter://colony/<id>` (`out/r5-leaf-label-text.txt`). Old labels still work through `idFromUrl`. The listing and privacy text weren't updated (new finding 1). |
| 7 | POLISH: a label link closes a form with typed text | **Fixed** | Corkbark: the form stays, with the toast "⚠️ Not Saved Yet: Save or cancel this first, or tap Open Old to leave what you typed." Leaflitter: it asks first, with "Open Dairy Cow" / "Keep Typing". Keep Typing keeps the typed buyer; Open moves to the colony (`out/d7-deeplinks.txt`). |
| 8 | POLISH: Leaflitter's save toast repeats the buyer and note | **Fixed** | The toast is now "✅ Logged: Dec 24 · Rubber Ducky · Sold 10 · $913.57 · 📦 Shipped Dec 24 · Heat Pack · USPS · Count Now 70". The Buyer Book's own "⏳ <Name> Is Waiting For …" toast still names the buyer. It appears only on the Buyer Book page, where the name is already on screen, so it isn't reported. |
| 9 | POLISH: a broken label link does nothing | **Fixed** | Bad encoding, an empty id, `<script>`, `%00`, `../` and 2 MB links all toast "⚠️ That Label's Link Is Damaged" in both apps. Unknown ids still say "…Isn't On This Phone". No crash, and every link takes under 120 ms (`out/d7-deeplinks.txt`). |
| 10 | POLISH: Leaflitter's backup rules miss `sync-state.json` | **Fixed** | It is excluded in `backup_rules.xml:6` and `data_extraction_rules.xml:12`, `:23`. |
| 11 | POLISH (docs): out-of-date Pro notes | **Fixed** | `apps/isopod/store/listing.md:7` says `"proOnSale": true`. The AGENTS.md Available List line says "Copy As Text and the Square image both free". The KNOWN_ISSUES Pro line now describes billing in the store builds. |

The D7 clean areas still hold (`out/d7-*.txt`):
- No buyer, price, shipping or DOA marker in any picture, list, label, sitter sheet, Vet Sheet, widget, reminder, feedback mail or problem report.
- The Corkbark Hand Over file is clean.
- Search still finds buyers.
- Guide counts are unchanged.

## D8 findings: re-check

| # | D8 finding | R5 result | Evidence |
|---|---|---|---|
| 1 | CONFUSING / possibly BROKEN (VoiceOver): the tank page ⋮ menu is outside the dialog | **Fixed** (by `aria-owns`, as D8 suggested) | With the menu open, the dialog has `aria-owns="tpfab menuclose amenu"`. All 7 dialog children are inert, with 0 controls left reachable in the page. `#tpfab` is inert. Focus is on "Edit Tank" inside the menu. Escape closes it, clears the inert attributes and puts focus back on ⋮ ("More Options"). Edit Tank from the menu still opens its form (`out/d8/r5-checks.txt`, test2850). **Still needs the one VoiceOver check on an iPhone that D8 asked for:** the menu stays outside the dialog in the DOM, and screen readers' support for `aria-owns` has been uneven. |
| 2 | CONFUSING: the + Log button is outside the dialog | **Fixed** | With the menu closed, the dialog has `aria-owns="tpfab"`. The D8 walk's own check still lists `#tpfab` as outside the modal, because it doesn't read `aria-owns`. The same device check applies. |
| 3 | CONFUSING: Fed is the 8th of 13 chips | **Fixed** | Fed is now #1 of 13, starting about 16 px from the left (`out/d8/quick-chips.txt`). |
| 4 | CONFUSING: a Corkbark animal with an old Acquired date is hundreds of days late | **Fixed** | Rex (Acquired 2025-06-01, fed every 7 days) is `added` 2026-12-24 and shows "No Feeds Logged Yet", due Dec 31. Today is "All Caught Up". **Changed on purpose** (AGENTS.md Corkbark first-feeds bullet): animals added with no Acquired date follow the New Arrival Checklist's day. So 12 animals added Dec 24 are all "Feed: 7 Days Late" on Jan 2, whatever their schedule (`out/d8/today-stack.txt`; it was 2 days late at 17b4bc7). |
| 5 | CONFUSING: the Tanks screen ends with Supplies, Room Equipment and money | **Fixed** | The Tanks screen shows only Tanks plus a "Supplies" chip. Supplies and Room Equipment appear only under that chip. "General Purchases & Sales" is gone from Tanks. |
| 6 | CONFUSING: different words for the same feature | **Mostly fixed** | Fixed: I'm Back (Corkbark), ✈️ everywhere, Add A Colony, No Money Logged Yet in all three, Overdue 5d, the Today badge, "things came due … from today" and the Corkbark colon. Left: new finding 2. |
| 7 | CONFUSING: full-screen Away / Pet Sitter / Leaflitter sheets leave the page reachable | **Fixed** | 0 controls are reachable behind Siphon Away Dates and Pet Sitter or Leaflitter More → Reminders and Privacy (`findings.js` 3). The walks no longer flag Corkbark's or Leaflitter's Pet Sitter, or Leaflitter's Pro, Storage and Privacy sheets (`kinds.js` summaries below). |
| 8 | POLISH: the Pro sheet, Quick Tips and Report A Problem leave the bottom bar reachable | **Fixed** | `#appnav` is inert in all three. |
| 9 | POLISH: Siphon's empty Money is the busiest | **Fixed** | It shows only "No Money Logged Yet…" with Log A Purchase / Log A Sale. There are 0 month-bar buttons. |
| 10 | POLISH: Corkbark's badge uses `aria-label` on a span | **Fixed** | `<span class="badge" aria-hidden="true">1</span><span class="vh">, 1 Due</span>`, so the tab reads "Today, 1 Due". |
| 11 | POLISH: Money focuses a title inside the inert card | **Fixed** | Focus goes to `div#mtitle "Money"` in the Money region (`out/d8/money-tab.txt`). |
| 12 | POLISH: missing-id `aria-controls`, headings that hold buttons, placeholder-only fields | **Fixed** | Siphon ⓘ: there is no `aria-controls` while collapsed; open, it points at `lsinfotxt`, which exists. Leaflitter ⚙: the same with `msetpanel`. There are 0 Siphon headings with a button inside. Leaflitter `#qty` reads "New Count", `#fnote` "Note (Optional)" and `#sq` "Search", all from labels. |

- **Walks: the stand-in screen-reader checks.** `kinds.js` compares the old and new walk output. The stand-in checks don't read `aria-owns`.
  - **Siphon:** what's left is `#tpfab` listed as outside the modal (see 2) and the walk's own `.amenu` / Money region "popup-role" notes (D8 had these too, and they aren't problems). The `lsinfo` aria-ref, the `.morepro` behind Pet Sitter and Away, the bottom bar behind the Pro sheet and Report A Problem, and Money's focus are all gone.
  - **Corkbark:** nothing flagged; D8 had one.
  - **Leaflitter:** nothing flagged; D8 had 6 kinds.
- **D8's clean areas still hold:**
  - Insets: `out/d8/css-insets.txt` differs only in line numbers.
  - 200% text estimate: `out/d8/bigtext.txt` is the same; the only "near" items are the 10/30/50% Water Change chips at about 268 of 328 px.
  - Today grouping: `out/d8/today-stack.txt`.
- **Still needs a device, as D8 said:** the keyboard open, phone landscape, the foldable, and the VoiceOver check above.

## axe-core checks (new in R5)

**What ran:**
- axe-core 4.14.1 inside each jsdom window, through shadow roots.
- The repo's own rule set from `scripts/device/a11y-page.js`: WCAG 2.0/2.1 A and AA plus best-practice. That file turns off colour-contrast, target-size, region, label-content-name-mismatch, landmark-one-main, page-has-heading-one and meta-viewport.

**Screens:**
- **Siphon:**
  - Keeper (12 tanks): Tanks, Today, Money, More, tank Overview / ⋮ menu / Water / Livestock / Log, the Log sheet, Add Tank, the Pro sheet, Away Dates and Pet Sitter.
  - Beginner: Tanks, Today, Money, More.
  - Extra: Quick Tips, Report A Problem, Sort, Search, Tanks ⋮, Money +, Purchase, Water Test, Edit Tank.
- **Corkbark:** the empty Welcome and Today; one animal; and the keeper's Animals, Today, Log, Money, More, an animal page, Add An Animal, the Log sheet and Pet Sitter.
- **Leaflitter:** the empty Welcome and Today; one colony; and the keeper's Colonies, Today, Log, Money, More, the colony popup, Add A Colony, the Log sheet and Pet Sitter.

**Result: 0 violations on any of those screens** (`out/d8/axe-siphon.json`, `axe-corkbark.json`, `axe-leaflitter.json`, `axe-sanity.txt`).

**Checks that the harness works** (`out/d8/axe-sanity*.txt`): a nameless button added to Siphon's card shadow root, to Corkbark's page and to Leaflitter's card shadow root is flagged each time. The same button with `hidden` isn't.

**Where jsdom limits axe:**
- **Hidden elements look drawn.** jsdom drops a whole `<style>` at the first rule it can't parse, and never applies a shadow root's styles. So axe's own visibility test sees CSS-hidden elements as drawn.
  - Every axe node is kept only if D8's cascade (`lib.js rendered()`, at 360 px) says it and its ancestors are drawn.
  - The dropped nodes were all closed sheets with empty titles, counted under `hiddenArtefacts`:
    - Siphon `#tips` (aria-dialog-name, empty-heading) and `#probpreview` (aria-prohibited-attr) while closed;
    - the hidden `#update` button (button-name);
    - Leaflitter's closed `#appsheet` (aria-dialog-name, empty-heading).
  - Run open, Quick Tips and Report A Problem are clean.
- **Colour contrast can't be judged:** jsdom has no real colours or layout. With the rule on, axe returns it as "incomplete" on every app (`_contrastProbe`). The rule is off in the repo's own rule set too, where it's left to the phone sweeps.
- **Not checked at all:**
  - target size, and anything that needs layout (reflow at 200%, focus order on screen, overlap);
  - canvas pictures;
  - how TalkBack and VoiceOver treat `aria-owns` and `inert`.

Release blockers: none
