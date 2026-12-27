// test2600 (Duet campaign 3, D4): Siphon's importer reads what controller and lab files really write.
// A time-zone suffix (Z, +01:00, UTC) is the phone's clock time; a Unix time (seconds or ms) is a date-time; in a
// decimal-comma file a thousands dot is thousands (Magnesium 1.350 = 1350; a specific gravity 1.025 stays); a test-kit log
// with 8 element symbols isn't ICP; a Seneye NH3 column without the light columns is still free ammonia when it reads
// to 3 decimals (a kit's NH3 stays total ammonia); a tank called "__proto__" imports; a tank renamed since an import still
// finds that import's rows as duplicates (importTank on each entry, plan's ctx.labels); long files that used to be
// quadratic, a 30 MB cell and a 10,000-column file stay quick.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const I = require("../app/www/importer.js");
const FL = require("../app/www/fishlogic.js");
const NOW = new Date(2026, 11, 24, 12).getTime();
const read = async (text, name = "a.csv") => { const r = await I.readFile({ name, text }); assert.ok(r.ok, r.error); return r; };
async function planOf(text, answers = { tank: "Reef 40" }, ctx = {}) {
  const r = await read(text);
  const parts = r.sheets.map((sheet) => { const an = I.analyze(sheet); return { sheet, an, mapping: an.mapping }; });
  return { an: parts[0].an, p: await I.plan(parts, answers, { tanks: [], now: NOW, ...ctx }) };
}
(async () => {
  // ---- time zones: every row is 8:30 PM on Dec 18 in Arizona ----
  for (const c of ["2026-12-19T03:30:00Z", "2026-12-19T03:30:00.000Z", "2026-12-19T04:30:00+01:00", "2026-12-18T20:30:00-07:00", "2026-12-19T03:30:00+0000", "2026-12-19 03:30:00 UTC", "2026-12-18 20:30"]) {
    assert.deepStrictEqual(I.readDate(c, "mdy"), { date: "2026-12-18", time: (20 * 60 + 30) * 60000 }, c);
  }
  let x = await planOf("Date,Temperature (°F),pH\n2026-12-19T03:30:00Z,78.2,8.1\n");
  assert.deepStrictEqual([x.p.entries[0].date, x.p.entries[0].time], ["2026-12-18", (20 * 60 + 30) * 60000], "a UTC reading lands on the phone's day and time");
  // ---- Unix times: seconds and milliseconds ----
  const unix = Math.floor(new Date(2026, 11, 18, 20, 30).getTime() / 1000);
  assert.deepStrictEqual(I.readDate(String(unix), "mdy"), { date: "2026-12-18", time: (20 * 60 + 30) * 60000 });
  assert.deepStrictEqual(I.readDate(String(unix * 1000), "mdy"), { date: "2026-12-18", time: (20 * 60 + 30) * 60000 });
  x = await planOf(`Timestamp,Temperature (°F),pH\n${unix},78.2,8.1\n${unix + 3600},78.4,8.2\n`);
  assert.strictEqual(x.p.entries.length, 2, JSON.stringify(x.p.skipped)); assert.strictEqual(x.p.skipped.length, 0);
  assert.ok(!I.dateParts("12345678901"), "11 digits is no date"); assert.ok(!I.dateParts("9999999999999"), "past 2100 is no date");
  // ---- thousands dots in decimal-comma files ----
  assert.strictEqual(I.readValue("10.780", true).v, 10780);
  assert.strictEqual(I.readValue("1.350", true).v, 1350);
  assert.strictEqual(I.readValue("1.234.567", true).v, 1234567);
  assert.strictEqual(I.readValue("1.025", true).v, 1.025, "a specific gravity stays");
  assert.strictEqual(I.readValue("1.025", true, true).v, 1025, "unless there's none (Corkbark)");
  assert.strictEqual(I.readValue("1.350", false).v, 1.35, "a comma file: a dot is a decimal point");
  assert.strictEqual(I.readValue("7,2", true).v, 7.2); assert.strictEqual(I.readValue("1.234,5", true).v, 1234.5); assert.strictEqual(I.readValue("12.5", true).v, 12.5);
  x = await planOf("Date;Magnesium (mg/L);Calcium (mg/L);KH (dKH)\n20.12.2026;1.350;430;8,1\n21.12.2026;1.360;425;8,0\n");
  assert.ok(x.an.dc);
  assert.deepStrictEqual(x.p.entries.map((e) => [e.vals.mg, e.vals.ca, e.vals.kh]), [[1350, 430, 8.1], [1360, 425, 8]]);
  // ---- a test-kit log with 8 element symbols isn't ICP; a lab file still is ----
  x = await planOf("Date,Alk,Ca,Mg,K,I,Sr,Fe,B,Cu,NO3,PO4\n2026-12-20,8.2,430,1350,400,0.06,8,0.01,4.4,0.02,5,0.05\n");
  assert.strictEqual(x.an.icp, "", "a kit log");
  x = await planOf("Date,Na,Mg,Ca,K,Sr,B,Br,I\n2026-12-01,10700,1340,420,400,8,4.4,65,60\n");
  assert.strictEqual(x.an.icp, "wide", "Sodium and Bromine: a lab");
  // ---- Seneye NH3 without light columns ----
  x = await planOf("Date,Temperature (°C),pH,NH3 (ppm)\n2026-12-20 10:00,25.1,8.1,0.004\n2026-12-20 10:30,25.2,8.1,0.005\n");
  assert.strictEqual(x.an.mapping[x.an.cols.findIndex((c) => /NH3/.test(c.heading))], "custom", "3 decimals: a monitor's free ammonia");
  assert.ok(x.p.entries[0].vals.c_free_ammonia === 0.004 && x.p.entries[0].vals.nh3 == null, JSON.stringify(x.p.entries[0].vals));
  x = await planOf("Date,pH,NH3 (ppm)\n2026-12-19,7.2,0.25\n2026-12-20,7.2,0\n");
  assert.strictEqual(x.p.entries[0].vals.nh3, 0.25, "a kit's NH3 is total ammonia");
  x = await planOf("Date,pH,Free Ammonia\n2026-12-20,7.2,0.02\n");
  assert.strictEqual(x.p.entries[0].vals.c_free_ammonia, 0.02, "a Free Ammonia heading is always free ammonia");
  // ---- a tank named "__proto__" (and "constructor") ----
  x = await planOf("Date,Tank,pH\n2026-12-20,__proto__,8.1\n2026-12-20,constructor,8.2\n2026-12-20,Reef,8.3\n");
  let b = await I.build({ tanks: [], log: [], supplies: [], deleted: [] }, x.p, Object.create(null), FL, { now: NOW });
  assert.ok(b.ok, b.error);
  const newTanks = b.ops.filter((o) => o.list === "tanks").map((o) => JSON.parse(o.description));
  const newLog = b.ops.filter((o) => o.list === "log").map((o) => JSON.parse(o.description));
  assert.deepStrictEqual(newTanks.map((t) => t.name), ["__proto__", "Constructor", "Reef"]);
  assert.deepStrictEqual(newLog.map((e) => [e.tankId, e.p_ph]), [["proto", 8.1], ["constructor", 8.2], ["reef", 8.3]]);
  assert.deepStrictEqual(Object.keys(Object.prototype), [], "nothing polluted");
  // ---- a tank renamed since the import: the next export's old rows are duplicates ----
  const apex = (days) => { const rows = ["Date,Tmp,pH"]; for (let d = 1; d <= days; d++) for (let h = 0; h < 24; h++) rows.push(`12/${10 + d}/2026 ${String(h).padStart(2, "0")}:00:00,78.${h % 9},8.${h % 9}`); return rows.join("\n"); };
  const lists = { tanks: [], log: [], supplies: [], deleted: [] };
  const apply = (ops) => { for (const o of ops) { if (o.op === "add") lists[o.list].push({ uid: `u${lists[o.list].length}-${o.list}`, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "update") { const it = lists[o.list].find((y) => y.uid === o.uid); if (o.description != null) it.description = o.description; if (o.rename != null) it.summary = o.rename; } } };
  x = await planOf(apex(2), { tank: "Reef 40" });
  b = await I.build(lists, x.p, Object.create(null), FL, { now: NOW }); assert.ok(b.ok, b.error); apply(b.ops);
  assert.strictEqual(lists.log.length, 48);
  assert.ok(lists.log.every((it) => JSON.parse(it.description).importTank === "reef 40"), "each entry keeps the label its key was made with");
  const tid = JSON.parse(lists.tanks[0].description).id;
  const ren = FL.fishTankUpdate(lists, { tank: tid, changes: { name: "Display Reef" } }, { now: NOW }); assert.ok(ren.result.ok); apply(ren.ops);
  const keys = new Set(lists.log.map((it) => JSON.parse(it.description).importKey));
  const labels = new Map([[tid, new Set(lists.log.map((it) => JSON.parse(it.description).importTank))]]);
  const tanks = lists.tanks.map((it) => ({ id: JSON.parse(it.description).id, name: it.summary }));
  x = await planOf(apex(3), { tank: "Display Reef" }, { tanks, keys, labels });
  assert.deepStrictEqual([x.p.entries.length, x.p.dupes], [24, 48], "only the new day");
  x = await planOf(apex(3), { tank: "Display Reef" }, { tanks, keys });
  assert.strictEqual(x.p.entries.length, 72, "(without the labels every row would come in again: the bug)");
  // ---- files that were quadratic ----
  let t0 = Date.now();
  x = await planOf("Date,Parameter,Value\n12/01/2026,pH,8\n" + ",pH,8\n".repeat(60000), { tank: "Reef 40" });
  assert.strictEqual(x.p.entries.length, 60001);
  assert.ok(Date.now() - t0 < 8000, `one parameter many times on one day: ${Date.now() - t0} ms`);
  t0 = Date.now();
  x = await planOf("Date,pH\n12/01/2026,8\nDate,pH\n" + "Trimmed the plants\n".repeat(60000), { tank: "Reef 40" });
  assert.ok(Date.now() - t0 < 4000, `tank blocks with many single cells: ${Date.now() - t0} ms`);
  t0 = Date.now();
  const huge = await read(`Date,pH,Notes\n12/01/2026,8,${"x".repeat(30e6)}\n`);
  assert.ok(Date.now() - t0 < 3000, `a 30 MB cell: ${Date.now() - t0} ms`);
  assert.strictEqual(huge.sheets[0].rows[1][2].length, 20000, "a huge cell is cut to 20,000 characters");
  // the long-layout grouping keeps its old rule: the same parameter twice on a day with no time is a second test
  x = await planOf("Date,Parameter,Value\n12/01/2026,pH,8\n12/01/2026,Nitrate,10\n12/01/2026,pH,8.2\n12/01/2026,Nitrate,20\n12/01/2026,KH,6\n");
  assert.deepStrictEqual(x.p.entries.map((e) => e.vals), [{ ph: 8, no3: 10, kh: 6 }, { ph: 8.2, no3: 20 }], "pH and Nitrate pair up per test");
  // ---- a 10,000-column file: the first 300 columns are read, and said ----
  const wide = ["Date," + Array.from({ length: 10000 }, (_, i) => `P${i}`).join(","), "12/01/2026," + Array.from({ length: 10000 }, (_, i) => i).join(",")].join("\n");
  const wr = await read(wide), wan = I.analyze(wr.sheets[0]);
  assert.strictEqual(wan.cols.length, 300); assert.strictEqual(wan.colsCut, 9701);
  console.log("test2600 ok: zones, Unix times, thousands dots, ICP and NH3 rules, odd tank names, renamed tanks, big files");
})().catch((e) => { console.error(e); process.exit(1); });
