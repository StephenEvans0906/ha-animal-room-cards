// R11 part C: a rough speed check of the new look's extra work after every draw (APPKIT.kitify and APPKIT.watch) on a big
// collection: 150 animals, 3,000 log entries. jsdom times are not phone times; compare this build with 594b96e on the
// same machine. Run: REPO=<checkout> TAG=<name> node r11-perf.js   (output OUT/out/r11-perf-<TAG>.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js"); const { item, seedStore, sleep } = L;
const TAG = process.env.TAG || "new", out = []; const say = (s) => { out.push(s); console.log(s); };
(async () => {
  const animals = [], log = [];
  for (let i = 0; i < 150; i++) animals.push(item(`A${i}`, { id: `a${i}`, name: `Animal ${i}`, species: i % 2 ? "Ball Python" : "Leopard Gecko", group: i % 2 ? "snake" : "lizard", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", care: { mist: 2 }, updated: 1, v: 1 }, `u-a${i}`));
  for (let j = 0; j < 3000; j++) { const d = new Date(Date.parse("2026-01-01T12:00:00Z") + (j % 350) * 86400000).toISOString().slice(0, 10); log.push(item(`${d} · x`, { id: `l${j}`, animalId: `a${j % 150}`, type: j % 3 ? "feed" : "weight", date: d, prey: "Small Rat", grams: 100 + j % 50, sortKey: Date.parse(d + "T15:00:00Z") + j, updated: 1, v: 1 }, `u-l${j}`)); }
  const t0 = Date.now();
  const T = await L.boot({ store: seedStore({ animals, log, settings: { pro: true } }), now: Date.parse("2026-12-24T15:00:00") });
  say(`boot to Animals: ${Date.now() - t0} ms · ${T.$$("#app [data-act=\"animal\"]").length} animal rows`);
  for (const t of ["today", "log", "money", "more", "animals"]) { const s = Date.now(); await T.tab(t); say(`tab ${t}: ${Date.now() - s} ms (incl. 40 ms wait)`); }
  let s = Date.now(); await T.openAnimal("a1"); say(`open an animal: ${Date.now() - s} ms`);
  s = Date.now(); await L.act(T, "quickfeed", { id: "a1" }, 40); say(`✓ Fed: ${Date.now() - s} ms · ${T.toast()}`);
  s = Date.now(); await L.act(T, "atab", { t: "history" }, 40); say(`History tab: ${Date.now() - s} ms`);
  say("errors: " + T.errors.length);
  const OUT = path.join(__dirname, "..", "..", "out"); fs.writeFileSync(path.join(OUT, `r11-perf-${TAG}.txt`), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
