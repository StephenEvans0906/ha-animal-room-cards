// R9 part C: renames and no-change saves on old-shape records other than gear: a feeder culture, a heat bulb, a UVB bulb's
// brand, a freezer item, a supply, an own care item, the animal itself. Every stored field is diffed, and what the page
// reads before and after (last care / last fed / due) is compared. Run: REPO=<checkout> node r9-renames.js
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z");
const sk = (d, n) => Date.parse(d + "T12:00:00-07:00") + n;
const save = async (T, ms = 150) => { const b = T.$('#sheethost [data-act="save"]'); if (b) { b.click(); await sleep(ms); } return !!b; };
const fdiff = (a, b) => { const out = []; const walk = (x, y, p) => { if (J(x) === J(y)) return; if (x && y && typeof x === "object" && typeof y === "object") { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p ? `${p}.${k}` : k); return; } out.push(`${p} ${J(x) === undefined ? "undefined" : J(x).slice(0, 60)} → ${J(y) === undefined ? "undefined" : J(y).slice(0, 60)}`); }; walk(a, b, ""); return out.filter((x) => !/^(updated|v) /.test(x)); };
(async () => {
  const cultures = [{ id: "cf-1", name: "Fruit Flies #1", kind: "ff", started: "12/01/2026", restart: "14 days", care: 3, level: "LOW", lastCare: "Dec 19, 2026", note: "hydei", extra: "x" }];
  const ann = { id: "ann", name: "Ann", species: "Ball Python", sex: "Female", feedDays: "10-14", acquired: "2025-01-01", added: "2025-01-01", freezerItem: "fz-1",
    care: { water: "every 3 days", own_perch: 14 }, careOwn: [{ k: "own_perch", name: "Perch Check", every: 14 }], careSet: { own_perch: "2026-12-01" },
    bulbs: [{ id: "b1", kind: "uvb", type: "t5", brand: "zoo med", strength: "12%", installed: "06/01/2026", months: "12" }, { id: "b2", kind: "heat", name: "basking bulb", installed: "2026-11-01", since: "2026-11-01", watts: 75 }], updated: 1, v: 1 };
  const fz = { id: "fz-1", name: "Small Rats", grams: "40g", low: "3", note: "Big Cheese", price: "$2.50" };
  const sup = { id: "s-1", name: "cypress mulch", qty: "2 bags", low: 1, level: "ok", expires: "01/15/2027", note: "Zoo Med" };
  const log = [item("2026-12-15 · Ann · Fed · Small Rat", { id: "f1", animalId: "ann", type: "feed", prey: "Small Rat", freezerItem: "fz-1", date: "2026-12-15", sortKey: sk("2026-12-15", 1), ts: 1, updated: 1, v: 1 }, "u-f1"),
    item("2026-12-18 · Ann · Care · Perch Check", { id: "c1", animalId: "ann", type: "care", care: "own_perch", what: "Perch Check", date: "2026-12-18", sortKey: sk("2026-12-18", 2), ts: 2, updated: 1, v: 1 }, "u-c1"),
    item("2026-12-01 · Ann · Bulb Changed", { id: "bl1", animalId: "ann", type: "bulb", bulb: "b2", what: "basking bulb", date: "2026-12-01", sortKey: sk("2026-12-01", 3), ts: 3, updated: 1, v: 1 }, "u-bl1"),
    item("2026-12-02 · Freezer · Bought 10 · Small Rats", { id: "fb1", type: "freezer", item: "fz-1", kind: "buy", qty: 10, date: "2026-12-02", sortKey: sk("2026-12-02", 4), ts: 4, updated: 1, v: 1 }, "u-fb1")];
  const store = () => seedStore({ animals: [item("Ann", ann, "u-ann")], log, freezer: [item("Small Rats", fz, "u-fz1")], supplies: [item("cypress mulch", sup, "u-s1")], settings: { pro: true, cultures } });
  const view = (T) => { const a = T.R.model.byId.ann; const c = (T.w.ReptileFeeders && T.w.ReptileFeeders.build ? T.w.ReptileFeeders.build(T.R.db.settings.cultures, "2026-12-21") : [])[0] || {};
    return { careDue: (a.careDue || []).map((x) => `${x.name} last ${x.last} due ${x.due}`), bulbs: (a.bulbList || []).map((b) => `${b.label} ${b.since || b.installed || ""} ${b.state}`), lastFeed: a.lastFeed && a.lastFeed.d.date, feeder: (T.R.model.freezer || []).map((f) => `${f.name} ${f.count}`), supply: (T.R.model.supplies || []).map((s) => `${s.name} ${s.level} ${s.expires || ""}`), culture: `${c.name} care ${c.care} last ${c.lastCare} level ${c.level}` }; };
  const cases = [
    ["Feeder culture: rename Fruit Flies #1 → Hydei Culture", ["cfedit", { id: "cf-1" }], (T) => T.fill("cf_name", "Hydei Culture")],
    ["Feeder culture: saved as shown", ["cfedit", { id: "cf-1" }], () => {}],
    ["Heat bulb: rename basking bulb → Basking Bulb 75W", ["bulbedit", { id: "ann", b: "b2" }], (T) => T.fill("b_name", "Basking Bulb 75W")],
    ["UVB bulb: brand zoo med → Zoo Med (only that box)", ["bulbedit", { id: "ann", b: "b1" }], (T) => T.fill("b_brand", "Zoo Med")],
    ["Freezer item: rename Small Rats → Small Rats (F/T)", ["fzedit", { id: "fz-1" }], (T) => T.fill("z_name", "Small Rats (F/T)")],
    ["Freezer item: saved as shown", ["fzedit", { id: "fz-1" }], () => {}],
    ["Supply: rename cypress mulch → Cypress Mulch Bag", ["supedit", { id: "s-1" }], (T) => T.fill("u_name", "Cypress Mulch Bag")],
    ["Supply: saved as shown", ["supedit", { id: "s-1" }], () => {}],
    ["Own care: rename Perch Check → Perch Wipe", ["editanimal", { id: "ann" }], (T) => T.fill("a_own_n0", "Perch Wipe")],
    ["Animal: rename Ann → Annie", ["editanimal", { id: "ann" }], (T) => T.fill("a_name", "Annie")],
  ];
  for (const [label, [a, data], edit] of cases) {
    const T = await L.boot({ store: store(), now: NOW });
    const v0 = view(T); const s0 = snap(T); const c0 = J(T.R.db.settings.cultures);
    await act(T, a, data, 100); if (!T.$('#sheethost [data-act="save"]')) { say(`?? ${label}: no sheet (${T.sheet().slice(0, 80)})`); continue; }
    try { edit(T); } catch (e) { say(`?? ${label}: ${e.message}`); continue; }
    await save(T);
    const ch = diff(s0, snap(T)).map((c) => `${c.list}/${c.summary}: ${J(fdiff(c.before, c.after))}`);
    const cch = c0 === J(T.R.db.settings.cultures) ? "" : `cultures: ${J(fdiff(JSON.parse(c0), T.R.db.settings.cultures))}`;
    const v1 = view(T); const vd = Object.keys(v0).filter((k) => J(v0[k]) !== J(v1[k])).map((k) => `${k}: ${J(v0[k])} → ${J(v1[k])}`);
    say(`${label}: toast ${J(T.toast())} · error ${J(sherr(T))}\n   written: ${[...ch, cch].filter(Boolean).join(" | ") || "nothing"}\n   page: ${vd.join(" · ") || "same"}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r9-renames.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
