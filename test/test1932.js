// Siphon speed with years of data (test1932; device checks, docs/playbook/device-checks.md "Follow-ups"). A save used to
// redo whole-list work: every log entry parsed again for the model, every tank's habits worked out again, FishLogic
// parsing every entry again to find free ids (its memo was per object, and the app hands it new objects), and the first
// save hashing the whole log file. Now:
// 1. _buildModel keeps each entry's parsed record by its description text; the records are never changed by anything that
//    reads them (here every one is frozen and the app is used: a write would throw), and an edited entry is parsed again.
// 2. _habOf keeps a tank's habits while its entries (the same records) and settings are the same; a change on a tank, or a
//    new day, works them out again.
// 3. nameKey / realDate / habits' real keep their answers (pure functions), the same as without.
// 4. FishLogic reads ids by entry text (new objects for the same entries hit); ids stay unique.
// 5. store.js works out each list file's fingerprint when the phone is idle after start (the same hash), and FishLogic's ids.
// The stored format, the journal and backups are unchanged (the store and sync tests run as before).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, seed, tick } = require("./app-boot.js");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

(async () => {
  const h = await boot({ pro: true, extra: ["app/www/habits.js"] }); await seed(h);
  const c = h.card(), w = h.w;
  const deepFreeze = (o) => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
  const errs = []; w.addEventListener("error", (e) => errs.push(String(e.message || e.error)));
  w.addEventListener("unhandledrejection", (e) => errs.push(String(e.reason && e.reason.message || e.reason)));

  // ---- 1. parsed records kept and read-only ----
  let m = c._model();
  assert.ok(m.logs.length > 5, "seeded entries");
  m.logs.forEach((l) => deepFreeze(l._d));
  const byId = new Map(m.logs.map((l) => [l._d.id, l._d]));
  const r1 = await h.send("fish_log", { tank: "Black Rose", type: "wc", pct: 30, date: "2026-12-20" }); assert.ok(r1.ok, JSON.stringify(r1)); await tick(80);
  const m2 = c._model();
  assert.notStrictEqual(m2, m, "the model was rebuilt after the save");
  const kept = m2.logs.filter((l) => byId.get(l._d.id) === l._d).length;
  assert.strictEqual(kept, m.logs.length, `every unchanged entry kept its parsed record (${kept} of ${m.logs.length})`);
  m2.logs.forEach((l) => deepFreeze(l._d));
  // the app used with every record frozen: kinds logged, tanks opened, tabs, Money, an edit
  for (const a of [{ type: "test", extra: { p_ph: 6.9 } }, { type: "filter" }, { type: "dose", what: "Easy Green" }, { type: "feed" }, { type: "note", note: "hi" }, { type: "sale", what: "Shrimp", count: 2, price: 10 }, { type: "expense", what: "Food", price: 6, cat: "Food" }]) {
    const r = await h.send("fish_log", { tank: "Black Rose", date: "2026-12-21", ...a }); assert.ok(r.ok, JSON.stringify([a, r]));
    await tick(40); c._model().logs.forEach((l) => deepFreeze(l._d));
  }
  for (const t of c._model().tanks) { const b = h.R(`[data-open="${t.uid}"]`) || h.RA("[data-open]").find((x) => x.textContent.includes(t.name)); if (b) { b.click(); await tick(60); await h.back(); } }
  for (const tab of ["today", "money", "tanks"]) { const b = w.document.getElementById(`nav_${tab}`); if (b) { b.click(); await tick(80); } }
  // an edit: the entry's text changed, so it is parsed again (and shows the new value)
  const wc = c._model().logs.find((l) => l._d.type === "wc" && l._d.pct === 30);
  const re = await h.send("fish_edit", { uid: wc.uid, changes: { pct: 45 } });
  await tick(80);
  if (re && re.ok !== false) { const after = c._model().logs.find((l) => l.uid === wc.uid); assert.ok(after && after._d.pct === 45 && after._d !== wc._d, "an edited entry is parsed again: " + JSON.stringify(after && after._d)); }
  assert.deepStrictEqual(errs, [], "nothing tried to change a parsed record");
  assert.ok(c._logParsed instanceof w.Map && c._logParsed.size <= c._model().logs.length + 1, "the parse memo holds only the current entries");

  // ---- 2. habits kept per tank ----
  // (tanks whose habits are worked out at all: not archived, planned or the sample tank)
  const tanks = c._model().tanks.filter((t) => c._habOf(t) === c._habOf(t));
  assert.ok(tanks.length >= 2, "two tanks with habits: " + tanks.length + " " + JSON.stringify(c._model().tanks.map((t) => [t.name, !!t.archived, !!t.planned, !!t.broken, t.id])));
  const before = new Map(tanks.map((t) => [t.uid, c._habOf(t)]));
  await h.send("fish_log", { tank: tanks[0].name, type: "wc", date: "2026-12-22" }); await tick(80);
  const t0 = c._model().tanks.find((t) => t.uid === tanks[0].uid), t1 = c._model().tanks.find((t) => t.uid === tanks[1].uid);
  assert.notStrictEqual(c._habOf(t0), before.get(t0.uid), "the tank logged on: habits worked out again");
  assert.strictEqual(c._habOf(t1), before.get(t1.uid), "another tank: the same habits kept");
  assert.ok(/JSON\.stringify\(\[todayStr\(\), t\.id, t\.wcDays, t\.testDays, t\.feedDays, t\.gear, t\.treats, t\.doses\]\)/.test(read("cards/animal-room-cards.js")), "a new day or changed settings work them out again");

  // ---- 3. memoized helpers give the same answers ----
  const A = w.ARC;
  for (const x of ["Cherry  Shrimps", "cherry shrimp", "FX-6", "ネオン", "🐟", "", "Berries", "glass", "__proto__", "constructor"]) assert.strictEqual(A.nameKey(x), A.nameKey(x), x);
  assert.strictEqual(A.nameKey("Cherry  Shrimps"), "cherry shrimp"); assert.strictEqual(A.nameKey(null), ""); assert.strictEqual(A.nameKey(12), "12");
  for (const [x, v] of [["2026-02-28", true], ["2026-02-30", false], ["2028-02-29", true], ["2026-13-01", false], ["2026-1-01", false], [null, false], [20260101, false], ["constructor", false]]) { assert.strictEqual(A.realDate(x), v, String(x)); assert.strictEqual(A.realDate(x), v, String(x) + " again"); }

  // ---- 4. FishLogic ids by text ----
  const FL = w.FishLogic;
  const fl = read("app/www/fishlogic.js");
  assert.ok(/const logDs = idTsAll\(items\(lists, "log"\)\);/.test(fl) && /typeof k === "string" \? memo\.get\(k\)/.test(fl), "fishLog reads ids through the text memo");
  const r2 = await Promise.all([h.send("fish_log", { tank: "Black Rose", type: "note", note: "a", date: "2026-12-23" }), h.send("fish_log", { tank: "Black Rose", type: "note", note: "b", date: "2026-12-23" })]); await tick(80);
  const ids = c._model().logs.map((l) => l._d.id);
  assert.strictEqual(new Set(ids).size, ids.length, "entry ids are still unique");
  assert.ok(r2.every((r) => r.ok), "both saved");
  assert.strictEqual(typeof FL.warmIds, "function");

  // ---- 5. the store's idle warm-up ----
  const S = w.FishStore, files = {};
  const be = { async read(f) { return f in files ? files[f] : null; }, async write(f, t) { files[f] = t; } };
  const items = Array.from({ length: 50 }, (_, i) => ({ uid: `u${i}`, summary: `e${i}`, status: "needs_action", description: JSON.stringify({ id: `x${i}`, ts: i }) }));
  files["log.json"] = JSON.stringify(items); files["tanks.json"] = "[]";
  const idle = []; w.requestIdleCallback = (fn) => { idle.push(fn); return idle.length; };
  let warmed = null; const realWarm = FL.warmIds; FL.warmIds = (log) => { warmed = log; };
  const st = new S.Store(be); await st.load();
  assert.ok(!("log" in st._disk), "not hashed during start");
  for (let i = 0; i < 10 && idle.length; i++) idle.shift()();
  assert.strictEqual(st._disk.log, S.listPrint(items), "the log fingerprint, worked out when idle"); // (per record since Duet E11 #4)
  assert.ok(typeof st._disk.log === "string" && st._disk.log.length > 0, "fingerprint made");
  assert.strictEqual(warmed, st.lists.log, "FishLogic read the ids while idle");
  FL.warmIds = realWarm; delete w.requestIdleCallback;
  // and a save after it works
  await st.applyOps([{ list: "log", op: "add", summary: "new", description: JSON.stringify({ id: "n1" }) }]);
  assert.ok(st.lists.log.length === 51, "saved");
  console.log("test1932 ok: Siphon saves reuse unchanged work (parsed entries, habits, ids, fingerprints)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
