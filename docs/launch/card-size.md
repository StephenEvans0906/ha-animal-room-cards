# Home Assistant card size (j5, 2026-12-24)

Branch `claude/launch-card-size`. Tests test890-test892 (test893-test899 unused).

## What was in the bundle

`dist/ha-animal-room-cards.js` was 2,346,844 bytes: 642 KB gzipped, 602 KB brotli as jsDelivr served it. By source file
(raw bytes before build):

| Part | Bytes | Now |
|---|---:|---|
| cards/animal-room-cards.js (Fish Room) | 624 K | bundle |
| app/www/species-data.js (554 species) | 260 K | **guide chunk** |
| cards/shared.js | 202 K | bundle |
| cards/reptile-room-card.js | 167 K | bundle |
| cards/morning-brief-card.js | 151 K | bundle |
| cards/isopod-room-card.js | 144 K | bundle |
| cards/home-card.js | 113 K | bundle |
| app/www/fishlogic.js | 112 K | bundle |
| app/www/plant-data.js (167 plants) | 93 K | **guide chunk** |
| cards/journal.js (Tank Journal PDF) | 69 K | **journal chunk** |
| cards/share-card.js (Share Tank) | 49 K | **share chunk** |
| cards/calculators.js | 32 K | **calc chunk** |
| 15 smaller cards and rules | ~390 K | bundle |

No fonts or images are inlined as base64 (the journal uses the PDF core fonts; Share Tank draws with canvas text).

## What changed

1. **Minified**: `build/build.js` runs esbuild (`minifyWhitespace` + `minifySyntax`, `target: esnext`, no renaming, so
   class names, error messages and stack traces still read as the source). esbuild is pinned to 0.24.2 so CI's rebuild of
   `dist/` matches byte for byte. Renaming would save only ~1% more after brotli (measured), so it isn't worth the risk.
2. **Chunks fetched on first use** (`build/lazy.js`, `window.ARC.chunk`, in the dashboard bundle only):
   - `ha-animal-room-cards.guide.js`: species and plant data. The rules (species.js, plants.js) stay in the bundle.
     The card draws first; the first time it asks the guide for something it fetches the data and draws again.
   - `.share.js` (Share Tank), `.journal.js` (Tank Journal, fetches share first), `.calc.js` (Calculators): fetched
     when the button is tapped. The buttons show as before.
   - The loader finds its own folder (a module script has no `currentScript`, so from the stack trace, then the
     `<script>` tag), so the commit-pinned jsDelivr URL loads chunks of **the same commit**.
   - Failure: a toast ("Couldn't load Share Tank. Check your connection and try again.", same for Tank Journal and
     Calculators; "Couldn't load the species and plant guide. Check your connection." once per page), no popup, no
     script error. The next tap tries again; the card's own background fetch of the guide waits a minute after a failure.
   - Card changes (`cards/animal-room-cards.js`, about 20 lines): `_need` / `_lazyGuide` / `_lazyHas`, the three
     `_…On()` checks, and a wait at the three entry points (📸 Share Tank, `_jnOpen`, `_calcOpen`).
3. **Siphon app**: unchanged. It loads every card file and the guide itself (app/www/index.html, copy-card.js) and has
   no `ARC.chunk`, so `_need` resolves at once (test892). test510's dashboard fingerprint is unchanged (it renders from
   `cards/`, with everything loaded).

## Before / after

| | Before | After |
|---|---:|---|
| Bundle, raw | 2,346,844 | 1,387,868 (-41%) |
| Bundle, gzip -9 | 642 KB | 406 KB (-37%) |
| Bundle, brotli (local q11) | 482 KB | 308 KB (-36%) |
| Guide chunk (br) | - | 55 KB, after first draw |
| Share / Journal / Calc (br) | - | 12 / 15 / 7 KB, on tap |

Load time of the bundle to `onload` in Chromium, 6x CPU slowdown (a mid-range phone), served gzipped, median of 4
(script: module `<script>` appended to `<head>`, as Home Assistant does):

| | Before | After |
|---|---:|---:|
| 4G-ish (9 Mbps, 85 ms RTT) | 1,064 ms | 571 ms |
| No network limit (parse + run only) | 470 ms | 169 ms |

First draw of the Fish Room card after that: ~20-30 ms either way.

## jsDelivr

- Pinned `@<sha>` files are served with `cache-control: public, max-age=31536000, immutable` and `content-encoding: br`
  (checked on the current bundle: 602 KB on the wire). Chunks get the same treatment.
- Per-file limit for GitHub files is 20 MB; nothing here is close.
- `.github/workflows/test.yml` purges only `@main/dist/ha-animal-room-cards.js`; the dashboard uses pinned URLs, so the
  chunks need no purge.

## For the supervisor at deploy

The CLAUDE.md step "check that URL serves the same sha256 as your `dist/` file" should now cover all five files
(`ha-animal-room-cards.js` plus `.guide.js`, `.share.js`, `.journal.js`, `.calc.js`) at the pinned commit. The dashboard
resource stays the single bundle URL, type module.

## Not changed, and why

- Splitting the other cards (Morning Brief 151 K, Home 113 K, Reptile, Isopod) into their own chunks: Home Assistant needs
  each custom element defined when the bundle loads, so that would mean stub elements that load their real class: a much
  bigger card change while the Reptile and Isopod helpers edit those files.
- The `SLIM` pre-pass in build.js stays (harmless before minifying; removing it would only churn).
- Six existing tests that looked for code inside the single bundle now look in the chunk or accept minified spacing:
  test258, test336, test351, test352, test412, test450.
