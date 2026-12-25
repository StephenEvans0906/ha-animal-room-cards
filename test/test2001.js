// Time Of Day On Water Tests (test2001): the time travels with the test. FishLogic's fish_log saves it (the app; the
// Home Assistant script stores `extra` as it is, and the card orders by the time either way: the dashboard in Arizona
// time); a spreadsheet's Time column becomes the test's time; a backup keeps it (parseBackup, cleanItem: the sync
// cleaner); the Full Log CSV gets a Time column only once a test has a time (older files unchanged), and the Tank
// Journal's readings table says the time. An entry from an older app with no time still reads, sorts and exports.
const assert = require("assert");
const I = require("../app/www/importer.js");
const FL = require("../app/www/fishlogic.js");
const { boot, seed } = require("./app-boot.js");
(async () => {
  // FishLogic (the app's fish_log): the time orders the day, whenever it was typed; a bad one is ignored for the order
  {
    const lists = { tanks: [{ uid: "t1", summary: "Reef", description: JSON.stringify({ id: "reef", name: "Reef" }) }], log: [] };
    const now = new Date(2026, 11, 20, 21, 0).getTime();
    const r = FL.fishLog(lists, { tank: "Reef", type: "test", date: "2026-12-20", extra: { p_alk: 8.2, time: "07:15" } }, { now });
    assert.ok(r.result.ok, r.result.error);
    const e = JSON.parse(r.ops.find((o) => o.list === "log").description);
    assert.strictEqual(e.time, "07:15"); assert.strictEqual(e.sortKey, new Date(2026, 11, 20, 7, 15).getTime());
    // Home Assistant's zone (tz -420, Arizona): the same wall-clock time
    const ha = JSON.parse(FL.fishLog(lists, { tank: "Reef", type: "test", date: "2026-12-20", extra: { p_alk: 8.2, time: "07:15" } }, { now, tz: -420, source: "ha" }).ops.find((o) => o.list === "log").description);
    assert.strictEqual(ha.sortKey, Date.UTC(2026, 11, 20) + 7 * 3600000 + (7 * 60 + 15) * 60000);
    const bad = JSON.parse(FL.fishLog(lists, { tank: "Reef", type: "test", date: "2026-12-20", extra: { p_alk: 8, time: "7am" } }, { now }).ops.find((o) => o.list === "log").description);
    assert.strictEqual(bad.sortKey, FL.sortKeyFor("2026-12-20", now), "not HH:MM: ordered by when it was logged");
    // only a test takes it
    const wc = JSON.parse(FL.fishLog(lists, { tank: "Reef", type: "wc", pct: 20, date: "2026-12-20", extra: { time: "07:15" } }, { now }).ops.find((o) => o.list === "log").description);
    assert.strictEqual(wc.sortKey, FL.sortKeyFor("2026-12-20", now));
  }
  // the importer: a Time column becomes the test's time ("HH:MM")
  {
    const sheet = (await I.readFile({ name: "x.csv", text: "Date,Time,Tank,pH,Alkalinity\n12/1/2026,8:05 PM,Reef,8.1,8.4\n12/1/2026,6:30 AM,Reef,8.0,8.6\n12/2/2026,,Reef,8.2,8.3\n" })).sheets[0];
    const an = I.analyze(sheet), p = await I.plan([{ sheet, an, mapping: an.mapping }], { dates: "mdy" }, { tanks: [] });
    const b = await I.build({ tanks: [], log: [], supplies: [], deleted: [] }, p, {}, FL, { now: Date.UTC(2026, 11, 20) });
    assert.ok(b.ok, b.error);
    const logs = b.ops.filter((o) => o.list === "log" && o.op === "add").map((o) => JSON.parse(o.description));
    assert.deepStrictEqual(logs.map((l) => l.time || "").sort(), ["", "06:30", "20:05"], "times kept; none when the cell is blank");
    const m = logs.find((l) => l.time === "06:30"), e = logs.find((l) => l.time === "20:05");
    assert.ok(m.sortKey < e.sortKey, "morning first");
  }
  // the app: backup, the sync cleaner, the CSV and the journal
  const h = await boot(); await seed(h);
  const ok = (r) => { assert.ok(r && r.ok !== false, JSON.stringify(r)); return r; };
  ok(await h.send("fish_log", { tank: "Black Rose", type: "test", date: "2026-12-19", extra: { p_ph: 6.8, p_no3: 20, time: "21:30" } }));
  ok(await h.send("fish_log", { tank: "Black Rose", type: "test", date: "2026-12-19", extra: { p_ph: 7.0, time: "08:00" } }));
  const S = h.w.FishStore;
  const item = h.list("log").find((x) => JSON.parse(x.description).time === "21:30");
  const cl = S.cleanItem("log", item);
  assert.ok(!cl.bad && JSON.parse(cl.description).time === "21:30", "the sync cleaner keeps the time");
  const doc = JSON.stringify({ format: S.BACKUP_FORMAT, version: S.BACKUP_VERSION, lists: { tanks: h.list("tanks"), log: h.list("log"), supplies: [], deleted: [] } });
  const back = S.parseBackup(doc);
  assert.ok(back.ok, back.error);
  assert.strictEqual(JSON.stringify(Array.from(back.lists.log, (x) => JSON.parse(x.description).time).filter(Boolean).sort()), JSON.stringify(["08:00", "21:30"]), "a backup round-trips the times");
  // CSV: a Time column, filled for timed tests only
  const csv = h.card()._exportData("log").text.replace(/^\uFEFF/, "").split("\r\n");
  const head = csv[0].split(","), ti = head.indexOf("Time");
  assert.ok(ti > 0 && head[ti + 1] === "Note", "Time column before Note: " + csv[0]);
  const row = (re) => csv.find((l) => re.test(l)).split(",");
  assert.strictEqual(row(/^2026-12-19,Black Rose,Test,.*,6\.8,/)[ti], "9:30 PM");
  assert.strictEqual(row(/^2026-12-18,Black Rose,Test/)[ti], "", "an older test: blank");
  assert.strictEqual(row(/Water Change/)[ti], "");
  // the re-import of that CSV reads the Time column back
  {
    const sheet = (await I.readFile({ name: "siphon-log.csv", text: csv.join("\n") })).sheets[0];
    const an = I.analyze(sheet);
    assert.ok(Object.values(an.mapping).includes("time") || an.cols.some((c) => c.guess === "time"), "Time is recognised");
  }
  // journal: the readings table's date says the time
  if (!h.w.ARC.journal) h.w.eval(require("fs").readFileSync(require("path").join(__dirname, "../cards/journal.js"), "utf8"));
  const J = h.w.ARC.journal;
  {
    const data = h.card()._jnData("all");
    const jt = data.tanks.find((t) => t.name === "Black Rose");
    assert.ok(jt.logs.some((l) => l.time === "21:30"), "the journal gets the time");
    const built = J.facts(data, { period: "year", scope: "all" });
    const w = built.tanks.find((t) => t.name === "Black Rose").water.find((p) => p.k === "ph");
    assert.ok(w.pts.some((q) => q.time === "21:30") && w.pts.find((q) => q.v === 6.9 && !q.time), "readings keep the time; an older one has none");
    // the readings table (a value read once in the period): its date has the time
    const one = { ...data, tanks: [{ ...jt, logs: jt.logs.filter((l) => l.type !== "test" || l.time === "08:00") }] };
    const txt = JSON.stringify(J.build(one, { period: "year", show: { water: true } }).pages);
    assert.ok(/Dec 19, 2026 · 8:00 AM/.test(txt), "the Readings table says 8:00 AM");
  }
  console.log("test2001 ok: a test's time through FishLogic (app and Home Assistant zones), the importer, backup, sync cleaner, CSV and journal");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
