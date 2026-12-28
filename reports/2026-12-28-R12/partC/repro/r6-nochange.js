// R6 part C, class 3 (saves that change what wasn't touched), Corkbark: the Edit screens D9 didn't open. Each record is
// opened in its own Edit screen and saved with nothing typed; every stored field that changed is printed.
//   bulbs (UVB with an old date / no type / lowercase brand, heat bulb), For Sale, breeding (Paired, Lock, Clutch, Candled,
//   Egg Loss, Hatched), Edit Entry on the kinds D9 didn't try (note, waste, handle, clean, vet, move, dose, care, gear, brum,
//   bulb, expense), Vet contact.
// Run: REPO=<checkout> node r6-nochange.js   (output out/r6-nochange.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { act, item, seedStore, snap, diff, sherr, sheetOpen, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
const IGN = new Set(["updated", "v"]);
function fieldDiff(b, a) {
  if (!b || !a) return [b ? "record REMOVED" : "record ADDED"];
  const out = [];
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (IGN.has(k)) continue;
    if (!(k in a)) out.push(`${k}: ${JSON.stringify(b[k])} → (gone)`);
    else if (!(k in b)) out.push(`${k}: (new) ${JSON.stringify(a[k])}`);
    else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) {
      if (Array.isArray(a[k]) && Array.isArray(b[k]) && a[k].every((x) => x && x.id)) { // a list of things with ids: per item
        const B = new Map(b[k].map((x) => [x.id, x]));
        a[k].forEach((x) => { const y = B.get(x.id); if (!y) out.push(`${k}[${x.id}]: (new)`); else { const d = fieldDiff(y, x); if (d.length) out.push(`${k}[${x.id}]: ${d.join(", ")}`); } });
        b[k].forEach((y) => { if (!a[k].some((x) => x.id === y.id)) out.push(`${k}[${y.id}]: (gone)`); });
      } else out.push(`${k}: ${JSON.stringify(b[k])} → ${JSON.stringify(a[k])}`);
    }
  }
  return out;
}
const ANIMALS = () => [
  item("Luna", { id: "luna", name: "Luna", species: "Ball Python", sex: "Female", group: "snake", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", checkup: 12,
    forSale: { since: "2026-12-01", price: "$150", note: "Proven breeder, eats f/t", platform: "MorphMarket" },
    bulbs: [{ id: "b1", kind: "uvb", type: "t8", brand: "zoo med", strength: "10.0", installed: "06/01/2026" }, { id: "b2", kind: "uvb", type: "t5", brand: "Arcadia", strength: "12%", installed: "2026-06-01", months: "12" }, { id: "b3", kind: "heat", name: "basking bulb", installed: "2026-11-01" }, { id: "b4", kind: "uvb", installed: "2026-05-01" }],
    updated: 1, v: 1 }, "u-luna"),
  item("Ivy", { id: "ivy", name: "Ivy", species: "Bearded Dragon", sex: "Female", group: "lizard", feedDays: 2, acquired: "2024-01-01", added: "2024-01-01", bulbs: [1, 2, 3, 4, 5].map((i) => ({ id: "v" + i, kind: "uvb", type: "t5", brand: "Arcadia", strength: "12%", installed: "2026-06-0" + i })), updated: 1, v: 1 }, "u-ivy"),
  item("Rex", { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", group: "snake", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", updated: 1, v: 1 }, "u-rex"),
  item("Bo", { id: "bo", name: "Bo", species: "Corn Snake", sex: "Male", group: "snake", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", forSale: { since: "2026-12-01", price: "150 obo" }, updated: 1, v: 1 }, "u-bo"),
  item("Cy", { id: "cy", name: "Cy", species: "Corn Snake", sex: "Female", group: "snake", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", forSale: { since: "2026-12-01", price: 120, note: "Ready now" }, updated: 1, v: 1 }, "u-cy"),
];
const e = (uid, summary, d, date, n) => item(summary, { ...d, id: uid.replace(/^u-/, ""), date, sortKey: sk(String(date).match(/^\d{4}-\d\d-\d\d$/) ? date : "2026-12-01", n), ts: 100 + n, updated: 1, v: 1 }, uid);
const LOG = () => [
  e("u-p1", "2026-10-01 · Luna · Paired · Rex", { animalId: "luna", type: "pair", mateId: "rex", what: "Rex", note: "first try" }, "2026-10-01", 1),
  e("u-p2", "2026-10-03 · Luna · Lock Observed · rex", { animalId: "luna", type: "lock", what: "rex" }, "2026-10-03", 2),
  e("u-c1", "2026-11-25 · Luna · Clutch Laid · 8 · Rex", { animalId: "luna", type: "clutch", count: 8, good: 6, slugs: 2, mateId: "rex", what: "Rex", incName: "Hovabator", incF: 88, incRh: 90, method: "Vermiculite", expect: "2027-01-28" }, "2026-11-25", 3),
  e("u-c2", "11/30/2026 · Luna · Clutch Laid · 8", { animalId: "luna", type: "clutch", count: "8", incF: "88°F", incRh: "90%", method: "perlite" }, "11/30/2026", 4),
  e("u-cd1", "2026-12-05 · Luna · Candled", { animalId: "luna", type: "candle", clutchId: "c1", good: 6 }, "2026-12-05", 5),
  e("u-el1", "2026-12-10 · Luna · Egg Loss · 1", { animalId: "luna", type: "eggloss", clutchId: "c1", count: "1" }, "2026-12-10", 6),
  e("u-h1", "2026-12-20 · Luna · Hatched · 2", { animalId: "luna", type: "hatch", clutchId: "c1", count: 2 }, "2026-12-20", 7),
  e("u-p3", "10/05/2026 · Luna · Paired · Rex", { animalId: "luna", type: "pair", mateId: "rex", what: "Rex" }, "10/05/2026", 21),
  e("u-cd2", "12/06/2026 · Luna · Candled", { animalId: "luna", type: "candle", clutchId: "c1", good: 6, slugs: 2 }, "12/06/2026", 22),
  e("u-n1", "2026-12-21 · Luna · Note · looks good", { animalId: "luna", type: "note", note: "looks good" }, "2026-12-21", 8),
  e("u-w1", "2026-12-21 · Luna · Waste", { animalId: "luna", type: "waste", note: "urate" }, "2026-12-21", 9),
  e("u-hd1", "2026-12-21 · Luna · Handled", { animalId: "luna", type: "handle", minutes: "10" }, "2026-12-21", 10),
  e("u-cl1", "2026-12-21 · Luna · Cleaned", { animalId: "luna", type: "clean", what: "full clean" }, "2026-12-21", 11),
  e("u-v1", "2026-12-14 · Luna · Vet · checkup · $85", { animalId: "luna", type: "vet", what: "checkup", price: "85", note: "fecal clear" }, "2026-12-14", 12),
  e("u-mv1", "2026-12-15 · Luna · Moved", { animalId: "luna", type: "move", what: "Rack 2", note: "to rack" }, "2026-12-15", 13),
  e("u-ds1", "2026-12-16 · Luna · Dose Given · Baytril", { animalId: "luna", type: "dose", what: "Baytril", doseMl: "0.2" }, "2026-12-16", 14),
  e("u-ca1", "2026-12-17 · Luna · Care · Misted", { animalId: "luna", type: "care", care: "mist", what: "Misted" }, "2026-12-17", 15),
  e("u-g1", "2026-12-17 · Luna · Gear · Thermostat", { animalId: "luna", type: "gear", what: "Thermostat" }, "2026-12-17", 16),
  e("u-br1", "2026-11-01 · Rex · Brumation · Started", { animalId: "rex", type: "brum", what: "Started", phase: "start" }, "2026-11-01", 17),
  e("u-bl1", "2026-12-01 · Luna · Bulb Changed", { animalId: "luna", type: "bulb", bulb: "b2", what: "Arcadia 12%" }, "2026-12-01", 18),
  e("u-ex1", "2026-12-02 · General · Expense · heat tape · $24.99", { type: "expense", what: "heat tape", price: "24.99", cat: "Equipment", platform: "Amazon", count: "2" }, "2026-12-02", 19),
  e("u-ex2", "2026-12-02 · Luna · Expense · Rack", { animalId: "luna", type: "expense", what: "Rack", price: 120, cat: "Equipment" }, "2026-12-02", 20),
];
const SETTINGS = () => ({ pro: true, sitter: { vet: { name: "Dr  Lee", phone: "555-0100 ext 2" }, notes: "Door code 1234" } });
const store = () => seedStore({ animals: ANIMALS(), log: LOG(), freezer: [], supplies: [], settings: SETTINGS() });
async function saveVia(T, open, opts = {}) {
  await act(T, "close"); await act(T, open[0], open[1], 80);
  if (!sheetOpen(T)) return { err: `sheet didn't open: ${T.sheet().slice(0, 140)}` };
  const shown = {}; T.$$("#sheethost input, #sheethost textarea, #sheethost select").forEach((x) => { if (x.id && x.type !== "hidden") shown[x.id] = x.type === "checkbox" ? x.checked : x.value; });
  const pressed = T.$$('#sheethost [aria-pressed="true"]').map((b) => `${b.dataset.act}=${b.dataset.v}`);
  const title = (T.$("#sheethost h2, #sheethost .sht") || { textContent: "" }).textContent.trim();
  if (opts.change) opts.change(T);
  const s0 = snap(T), set0 = JSON.stringify(T.R.db.settings); T.$('#sheethost [data-act="save"]').click(); await sleep(120);
  return { err: sherr(T), closed: !sheetOpen(T), toast: T.toast(), ch: diff(s0, snap(T)), setCh: set0 !== JSON.stringify(T.R.db.settings) ? [set0, JSON.stringify(T.R.db.settings)] : null, shown, pressed, title };
}
function report(label, r) {
  if (r.err && !r.closed) { say(`${label}: REFUSED "${r.err}" · box(es) shown ${JSON.stringify(r.shown)}`); return; }
  const parts = r.ch.map((c) => `${c.list}/${c.summary}: ${fieldDiff(c.before, c.after).join(" · ") || "(only updated / v)"}${c.before && c.after && c.before.updated !== c.after.updated ? " [updated/v stamped]" : ""}`);
  say(`${label}: toast "${r.toast}" · ${parts.length ? "WROTE " + parts.join(" | ") : "nothing written"}${r.setCh ? ` · SETTINGS ${r.setCh[0]} → ${r.setCh[1]}` : ""}`);
  say(`     shown ${JSON.stringify(r.shown)} · pressed ${r.pressed.join(",")}`);
}
(async () => {
  const T = await L.boot({ store: store() });
  say(`boot errors: ${JSON.stringify(T.errors)}`);
  say("== Bulbs (UVB & Heat), Edit → Save with nothing typed");
  for (const [b, what] of [["b1", "UVB t8, brand 'zoo med', strength '10.0', went in '06/01/2026' (HA chat shape)"], ["b2", "UVB t5 Arcadia 12%, months '12' (text)"], ["b3", "heat 'basking bulb'"], ["b4", "UVB with no type, brand or strength"]]) {
    report(`Bulb ${b} (${what})`, await saveVia(T, ["bulbedit", { id: "luna", b }]));
  }
  report("Ivy (5 bulbs stored, e.g. from Home Assistant's chat): bulb v1", await saveVia(T, ["bulbedit", { id: "ivy", b: "v1" }]));
  { const a = T.R.model.byId.ivy; say(`     Ivy's page lists ${a.bulbList.length} of ${JSON.parse(T.R.db.lists.animals.find((x) => x.uid === "u-ivy").description).bulbs.length} stored bulbs; bulb v5 opens: ${await (async () => { await act(T, "close"); await act(T, "bulbedit", { id: "ivy", b: "v5" }); return T.sheet().slice(0, 40); })()}`); }
  say("\n== For Sale, opened and saved with nothing typed");
  for (const [id, what] of [["luna", "price '$150', note, platform 'MorphMarket'"], ["bo", "price '150 obo'"], ["cy", "price 120, note (Corkbark's own shape: control)"]]) report(`For Sale ${id} (${what})`, await saveVia(T, ["forsale", { id }]));
  say("\n== Breeding and other entries: Edit Entry (data-act editlog) → Save with nothing typed");
  for (const it of LOG()) report(`${it.summary}`, await saveVia(T, ["editlog", { uid: it.uid }]));
  report("11/30/2026 clutch, after typing 88 in Incubator Temp and 90 in Humidity (the boxes it refused)", await saveVia(T, ["editlog", { uid: "u-c2" }], { change: (T) => { T.fill("b_incf", "88"); T.fill("b_incrh", "90"); } }));
  say("\n== Vet contact (Details → Vet), saved as shown");
  report("Vet 'Dr  Lee' / '555-0100 ext 2'", await saveVia(T, ["vetinfo", { id: "luna" }]));
  say(`\nall errors: ${JSON.stringify(T.errors)}`);
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r6-nochange.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "..", "out", "r6-nochange.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
