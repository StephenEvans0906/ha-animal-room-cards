// test5006 (Dec 29 2026): cut-off text, Leaflitter part 1 of 3. Every screen of the app (docs/design/ecosystem/audit/screens.json
// plus test/cutoff-rig.js EXTRA) with worst-case made-up data (40+ character names, $12,345.67, 1,250 livestock), measured in
// Chromium at 320 px and at 412 px with 200% text (Android's largest), and at 360, 412 or 800 px in turn: no text cut with
// "…", clipped, split mid-word or running off the screen. docs/design/cutoff/README.md has the fixes and pictures.
require("./cutoff-rig").run("leaflitter", 0, 3, 5006).catch((e) => { console.error(e); process.exit(1); });
