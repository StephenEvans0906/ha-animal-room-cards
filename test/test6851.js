// test6851 (Duet campaign 4, E11 #3): Leaflitter with many colonies. Counted, not timed (counts don't depend on the
// machine): a draw of the Colonies tab, a search keystroke and Today build the model at most once and read the log once,
// not once per tile (the model checks its lists once per run of code); Log All Due reads each log entry's id
// once, not once per job (it read the whole log per job: 12 s of 18 at 300 colonies); dueSchedule hands each caller its
// own copy; and what is drawn and saved is the same as before.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" }), w = a.w, card = a.card();
  // 40 colonies and 400 entries, through the app's own scripts (one save each)
  const names = Array.from({ length: 40 }, (_, i) => `Colony ${String(i + 1).padStart(2, "0")}`);
  let r = await card._script("isopod_batch", { calls: names.map((n) => ({ service: "isopod_add", data: { species: n, count: "50" } })), all: true });
  check(r.ok, `40 colonies added (${r.error || ""})`);
  r = await card._script("isopod_batch", { calls: Array.from({ length: 400 }, (_, i) => ({ service: "isopod_log", data: { species: names[i % 40], event: "Note", note: `Note ${i}`, date: `2026-12-${String(1 + (i % 28)).padStart(2, "0")}` } })) });
  check(r.ok, `400 entries logged (${r.error || ""})`);
  await tick(100);
  const nLog = a.lists().log.length;
  // counters: JSON.parse calls (each is one log entry or bin read) and model builds
  const P0 = w.JSON.parse; let parses = 0; w.JSON.parse = function (...x) { parses++; return P0.apply(this, x); };
  const mb0 = card._modelBuild; let builds = 0; card._modelBuild = function (...x) { builds++; return mb0.apply(this, x); };
  const count = async (fn) => { parses = 0; builds = 0; await fn(); await tick(60); return { parses, builds }; };
  await L.closeAll(a); await a.tab("today");
  const col = await count(() => a.tab("colonies"));
  check(a.$$("[data-open]").length >= 40, "the Colonies tab draws every colony");
  check(col.builds <= 1, `the Colonies tab: at most one model build (${col.builds})`);
  check(col.parses < 3 * nLog, `and the log read about once, not once per tile (${col.parses} parses, ${nLog} entries)`);
  const tod = await count(() => a.tab("today"));
  check(tod.builds <= 1 && tod.parses < 3 * nLog, `Today: ${tod.builds} build, ${tod.parses} parses (${nLog} entries)`);
  // a search keystroke
  await L.closeAll(a); await a.tab("colonies"); a.$("#searchbtn").click(); await tick(100);
  const sq = () => a.$("#sq");
  const key = await count(async () => { sq().value = "colony 1"; sq().dispatchEvent(new w.Event("input", { bubbles: true })); });
  check(/Colony 10/.test(a.text ? a.text() : a.sr().textContent), "the search finds Colony 10");
  check(key.builds === 0 && key.parses < nLog, `a keystroke builds nothing new and reads little (${key.builds} builds, ${key.parses} parses)`);
  await L.closeAll(a);
  // dueSchedule: the same answer twice in one run of code, each a copy of its own
  const d1 = card.dueSchedule(3), d2 = card.dueSchedule(3);
  check(JSON.stringify(d1) === JSON.stringify(d2) && d1 !== d2 && d1[0] !== d2[0] && (d1[0].items[0] || {}) !== (d2[0].items[0] || 1), "dueSchedule: the same rows, a copy for each caller");
  if (d1[0].items.length) { d1[0].items[0].bin = "changed"; d1[0].named.push("x"); }
  check(JSON.stringify(card.dueSchedule(3)) === JSON.stringify(d2), "a caller changing its copy changes nothing for the next");
  // Log All Due: each id read once, not once per job
  // (three weeks on: every colony's misting is due)
  a.setNow("2027-01-26T19:00:00"); await L.closeAll(a); await a.tab("colonies");
  const res = await count(() => L.logAllDue(a));
  const t = res.t || a.toast();
  check(/✅ Tended 40 Bins/.test(t), `Log All Due saved them all (${t})`);
  check(parses < 12 * nLog, `Log All Due read the log a few times, not once per job (${parses} parses, ${nLog} entries; it was about 100 per entry at 40 colonies)`);
  // the saved entries have ids no other record has
  const ids = a.logs().map((x) => x.d.id).filter(Boolean);
  check(new Set(ids).size === ids.length, `every entry has its own id (${ids.length})`);
  w.JSON.parse = P0; card._modelBuild = mb0;
  // the per-run check still sees a list changed in place once other code has run
  const bin = a.lists().tanks.find((x) => x.summary === "Colony 01");
  const m1 = card._model(); await tick(10);
  const it = card._items("todo.isopods").find((x) => x.uid === bin.uid); it.description = JSON.stringify({ ...JSON.parse(it.description), notes: "Changed In Place" });
  await Promise.resolve(); await tick(0);
  const m2 = card._model();
  check(m2 !== m1 && m2.bins.find((b) => b.summary === "Colony 01")._d.notes === "Changed In Place", "a list changed in place is read again on the next run of code");
  done("test6851");
})().catch((e) => { console.error(e); process.exit(1); });
