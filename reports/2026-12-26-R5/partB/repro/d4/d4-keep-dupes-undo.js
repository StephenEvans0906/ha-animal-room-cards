// D4: Readings To Keep (One Per Hour / Day / Every Reading), duplicate detection and whole-import Undo, through the
// importer's own plan / build / undoOps on plain lists (the app saves the same ops with one journalled applyOps).
process.env.TZ = "America/Phoenix";
const L = require("./lib.js");
const { I } = L;
const fs = require("fs"), path = require("path");
const lines = []; let bad = 0;
const say = (s) => { lines.push(s); console.log(s); };
const check = (ok, msg, extra = "") => { if (!ok) bad++; say(`${ok ? "ok  " : "FAIL"} ${msg}${extra ? ` (${extra})` : ""}`); };
const pad = (n) => String(n).padStart(2, "0");
// an Apex-style datalog: every 10 minutes for `days` days from Dec 18, newest first as some exports write it
function apex(days, { from = 18, newestFirst = false } = {}) {
  const rows = [];
  for (let d = 0; d < days; d++) for (let m = 0; m < 1440; m += 10) rows.push(`12/${from + d}/2026 ${pad(Math.floor(m / 60))}:${pad(m % 60)}:00,${(78 + (m % 60) / 100).toFixed(2)},${(8 + (m % 120) / 1000).toFixed(3)}`);
  if (newestFirst) rows.reverse();
  return "Date,Tmp,pH\n" + rows.join("\n") + "\n";
}
const tests = (lists) => lists.log.map((it) => JSON.parse(it.description)).filter((d) => d.type === "test");
(async () => {
  // ---- Readings To Keep ----
  let x = await L.runImport({ name: "apex.csv", text: apex(3) });
  check(x.p.dense && x.p.thin === "hour", "a 10-minute datalog is dense and keeps One Per Hour by default", `thin ${x.p.thin}`);
  check(x.log.length === 72, "One Per Hour: 72 tests for 3 days", `${x.log.length}`);
  check(x.log.every((e) => /:00$/.test(e.time)), "each hour keeps its first reading (:00)");
  let y = await L.runImport({ name: "apex.csv", text: apex(3, { newestFirst: true }) });
  check(y.log.length === 72 && y.log.every((e) => /:00$/.test(e.time)), "newest-first file: the same 72, still the first in each hour", `${y.log.length}, ${y.log.slice(0, 2).map((e) => e.time)}`);
  y = await L.runImport({ name: "apex.csv", text: apex(3) }, { thin: "day" });
  check(y.log.length === 3 && y.log.every((e) => e.time === "00:00"), "One Per Day: 3 tests at 00:00", `${y.log.length}`);
  y = await L.runImport({ name: "apex.csv", text: apex(3) }, { thin: "all" });
  check(y.log.length === 432, "Every Reading: 432", `${y.log.length}`);
  // the summary line
  check(/Left Out: One Per Hour/.test(I.summaryLine(x.p, 1)), "summary says what was left out", I.summaryLine(x.p, 1));
  // ---- duplicates ----
  const lists = x.lists;
  y = await L.runImport({ name: "apex.csv", text: apex(3) }, { lists });
  check(y.p.entries.length === 0 && y.p.dupes > 0, "the same file again: nothing new", `new ${y.p.entries.length}, dupes ${y.p.dupes}`);
  y = await L.runImport({ name: "apex.csv", text: apex(3) }, { lists, thin: "all" });
  check(y.p.entries.length === 360, "the same file with Every Reading after One Per Hour: only the 360 not kept before", `${y.p.entries.length}`);
  const z = await L.runImport({ name: "apex.csv", text: apex(4) }, { lists, thin: "all" });
  check(z.p.entries.length === 144, "an updated export with one more day: only that day's 144", `${z.p.entries.length}`);
  // the tank renamed between two exports (Edit Tank), the next export picked into it: are the readings already there skipped?
  const l2 = (await L.runImport({ name: "apex.csv", text: apex(2) })).lists; // into a new tank "Reef 40"
  const tk = l2.tanks[0]; const d = JSON.parse(tk.description);
  const r = L.FL.fishTankUpdate(l2, { tank: d.id, changes: { name: "Display Reef" } }, { now: L.NOW });
  L.applyOps(l2, r.ops);
  const nm = l2.tanks[0].summary;
  const again = await L.runImport({ name: "apex.csv", text: apex(3) }, { lists: l2, tank: nm });
  check(again.p.entries.length === 24, `tank renamed to "${nm}", the next export (one more day) brings only the new day`, `${again.p.entries.length} new, ${again.p.dupes} duplicates; tests on the tank now ${tests(again.lists).length} (expected 72)`);
  // ---- whole-import Undo ----
  const base = { tanks: [], log: [], supplies: [], deleted: [] };
  const seed = L.FL.fishTankUpdate(base, { add: true, tank: "Reef 40", changes: { group: "Fish", volume: 40 } }, { now: L.NOW - 1e6 }); L.applyOps(base, seed.ops);
  const tankBefore = base.tanks[0].description;
  const imp = await L.runImport({ name: "ghl.csv", text: "Date;Time;Temp 1 (°C);Redox 1 (mV)\n18.12.2026;08:00;26,4;336\n19.12.2026;08:00;26,2;334\n" }, { lists: base });
  check(imp.ok && imp.lists.tanks.length === 1 && tests(imp.lists).length === 2, "import into the phone's Reef 40 (adds ORP to its values)");
  let u = I.undoOps(imp.lists, imp.b.undo, L.NOW + 1000);
  check(u.ok && u.removed === 2, "Undo: both entries", JSON.stringify(u.error || ""));
  L.applyOps(imp.lists, u.ops);
  const back = JSON.parse(imp.lists.tanks[0].description), was = JSON.parse(tankBefore);
  check(JSON.stringify(back.waterParams || null) === JSON.stringify(was.waterParams || null), "Undo puts the tank's water values back", `${JSON.stringify(back.waterParams && back.waterParams.map((w) => w.k))} vs ${JSON.stringify(was.waterParams && was.waterParams.map((w) => w.k))}`);
  check(tests(imp.lists).length === 0 && imp.lists.deleted.length === 2, "and leaves deletion markers for the sync");
  // a new tank, then something typed on it: refused, nothing changed
  const n = await L.runImport({ name: "seneye.csv", text: "Date,Temperature (°C),pH\n2026-12-19 00:30:00,25.0,8.2\n" }, { tank: "Quarantine" });
  const t2 = JSON.parse(n.lists.tanks[0].description);
  const hand = L.FL.fishLog(n.lists, { type: "note", tank: t2.id, note: "added by hand", date: "2026-12-20" }, { now: L.NOW + 5 }); L.applyOps(n.lists, hand.ops);
  u = I.undoOps(n.lists, n.b.undo, L.NOW + 9);
  check(!u.ok && /Logged On An Imported Tank/.test(u.error), "Undo refused once something is logged on the imported tank", u.error);
  // two imports into the same new tank: the first one's Undo
  const m1 = await L.runImport({ name: "a.csv", text: "Date,Tank,pH\n12/18/2026,Frag,8.1\n" });
  const m2 = await L.runImport({ name: "b.csv", text: "Date,Tank,pH\n12/19/2026,Frag,8.2\n" }, { lists: m1.lists });
  u = I.undoOps(m2.lists, m2.b.undo, L.NOW + 9);
  check(u.ok && u.removed === 1, "the second import (into the tank the first made) undoes alone", JSON.stringify(u));
  say(bad ? `${bad} FAILED` : "all ok");
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-keep-dupes-undo.txt"), lines.join("\n") + "\n");
})().catch((e) => { console.error(e); process.exit(1); });
