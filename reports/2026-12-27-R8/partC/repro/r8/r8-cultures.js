// R8 part C: feeder cultures in older / hand-edited shapes (only Started was given readDate in R7, rfeeders.js:37):
// restart "14 days", care "every 3 days", lastCare "12/20/2026", level "LOW". What Today makes of them, what Edit shows,
// and Edit saved with nothing changed (every stored field compared), then a change to another culture (this one kept?).
// Run: REPO=<checkout> node r8-cultures.js   (output OUT/out/r8-cultures.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { seedStore, sleep, act } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z");
const save = async (T, ms = 150) => { const b = T.$('#sheethost [data-act="save"]'); if (b) { b.click(); await sleep(ms); } return !!b; };
(async () => {
  const cultures = [{ id: "cf-1", name: "Fruit Flies #1", kind: "ff", started: "2026-12-10", restart: "14 days", care: null, level: "ok", lastCare: "" },
    { id: "cf-2", name: "Dubia Colony", kind: "dubia", started: "2026-12-01", restart: null, care: "every 3 days", level: "LOW", lastCare: "12/20/2026" },
    { id: "cf-3", name: "Springtails", kind: "spring", started: "2026-12-01", restart: null, care: 7, level: "ok", lastCare: "Dec 19, 2026" }];
  const T = await L.boot({ store: seedStore({ settings: { pro: true, cultures } }), now: NOW });
  const v = T.w.ReptileFeeders && T.w.ReptileFeeders.build ? T.w.ReptileFeeders.build(cultures, "2026-12-21") : null;
  if (v) v.forEach((c) => say(`${c.name}: stored ${J(cultures.find((x) => x.id === c.id))}\n   read as restart ${c.restart} · care ${c.care} · lastCare ${J(c.lastCare)} · level ${c.level} · careDue ${c.careDue || "-"} · Today rows ${J(c.rows.map((r) => r.text))}`));
  else say("(ReptileFeeders.build not reachable)");
  for (const c of cultures) {
    const T2 = await L.boot({ store: seedStore({ settings: { pro: true, cultures } }), now: NOW });
    await act(T2, "cfedit", { id: c.id });
    const shown = Object.fromEntries([...T2.$$("#sheethost input, #sheethost select")].filter((e) => e.id).map((e) => [e.id, e.value]));
    const pressed = T2.$$('#sheethost [aria-pressed="true"]').map((b) => `${b.dataset.act}=${b.dataset.v}`);
    const b0 = J(T2.R.db.settings.cultures); await save(T2);
    say(`Edit ${c.name} saved as shown: toast "${T2.toast()}" · ${b0 === J(T2.R.db.settings.cultures) ? "nothing written" : "WROTE " + J(T2.R.db.settings.cultures.find((x) => x.id === c.id))} · shown ${J(shown)} · pressed ${J(pressed)}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r8-cultures.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
