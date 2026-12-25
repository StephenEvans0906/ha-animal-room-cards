// Supplies running out (test1416): backups. A Full Backup carries the new supply fields (bottle size, mL Left's starting
// point, count time, CO2 refill dates, Running Low Under, the reminder tick); restoring it (the app's parseBackup, then a
// fresh phone) shows the same mL Left, counts and forecasts. An older backup (supplies without them) restores and shows as
// before. The Home Assistant dashboard is unchanged (test510's fingerprint) and draws nothing new for plain supplies.
const assert = require("assert");
const path = require("path");
const { boot } = require("./suprun-rig.js");
const FS = require("../app/www/store.js");
(async () => {
  const a = await boot({ now: "2026-12-20T10:00:00" });
  await a.tank("Black Rose", { group: "Fish", size: "40 gal", wcDays: 7, equipmentList: [{ name: "CO2 Cylinder", kind: "co2" }] });
  for (const d of ["2026-12-01", "2026-12-08", "2026-12-15"]) await a.dose("Black Rose", "Easy Green", 5, "mL", d);
  await a.addSup("Easy Green", { qty: 1, unit: "bottles", size: 16.9, sizeU: "fl oz", ml0: 300, mlAt: Date.now(), mlDay: "2026-12-20", lowDays: 21, remind: true });
  await a.addSup("Root Tabs", { qty: 12, unit: "tabs", qAt: Date.now(), qDay: "2026-12-20" });
  await a.addSup("CO2 Cylinder", { size: 5, sizeU: "lb", refills: ["2026-10-01"] });
  await a.log("Black Rose", { type: "filter", what: "CO2 Cylinder", date: "2026-11-19", extra: { act: "Refilled" } });
  await a.tick(5);
  await a.dose("Black Rose", "Easy Green", 5, "mL");
  await a.dose("Black Rose", "Root Tabs", 2, "tabs");
  const pick = (x) => JSON.stringify({ mlLeft: x.mlLeft, qty: x.qty, fc: x.fc && [x.fc.days, x.fc.date], cf: x.cf && [x.cf.avg, x.cf.next], runLow: x.runLow, remindOn: x.remindOn || null });
  const before = ["Easy Green", "Root Tabs", "CO2 Cylinder"].map((n) => pick(a.sup(n)));
  assert.strictEqual(a.sup("Easy Green").mlLeft, 295); assert.strictEqual(a.sup("Root Tabs").qty, 10);
  // Full Backup
  const doc = a.card._exportData("json");
  const parsed = FS.parseBackup(doc.text);
  assert.ok(parsed.ok, JSON.stringify(parsed));
  const sd = Object.fromEntries(parsed.lists.supplies.map((x) => [x.summary, JSON.parse(x.description)]));
  assert.deepStrictEqual([sd["Easy Green"].size, sd["Easy Green"].sizeU, sd["Easy Green"].ml0, sd["Easy Green"].lowDays, sd["Easy Green"].remind], [16.9, "fl oz", 300, 21, true]);
  assert.ok(sd["Easy Green"].mlAt > 0 && sd["Root Tabs"].qAt > 0, "the starting points are in the backup");
  assert.deepStrictEqual(sd["CO2 Cylinder"].refills, ["2026-10-01"]);
  // restored on a fresh phone: the same numbers
  const b = await boot({ now: "2026-12-20T10:00:00", lists: parsed.lists });
  const after = ["Easy Green", "Root Tabs", "CO2 Cylinder"].map((n) => pick(b.sup(n)));
  assert.deepStrictEqual(after, before);

  // an older backup: supplies with only {id, qty, unit, low, expires, note}
  const old = {
    format: "fish-room-backup", version: 1, exported: "2026-11-01T10:00:00.000Z",
    lists: {
      tanks: [{ summary: "Black Rose", status: "needs_action", description: JSON.stringify({ id: "black-rose", name: "Black Rose", group: "Fish", size: "40 gal", wcDays: 7, updated: 1, v: 1 }) }],
      log: [{ summary: "2026-10-20 · Black Rose · Dose · Prime", status: "needs_action", description: JSON.stringify({ id: "ha-1", tankId: "black-rose", type: "dose", what: "Prime", amount: 5, unit: "mL", date: "2026-10-20", sortKey: 1, ts: 1, updated: 1, v: 1 }) }],
      supplies: [{ summary: "Prime", status: "needs_action", description: JSON.stringify({ id: "sup-1", qty: 2, unit: "bottles", low: 1, expires: "2027-06-01", updated: 1, v: 1 }) }],
      deleted: [],
    },
  };
  const p2 = FS.parseBackup(JSON.stringify(old));
  assert.ok(p2.ok);
  const c = await boot({ now: "2026-12-20T10:00:00", lists: p2.lists });
  const x = c.sup("Prime");
  assert.deepStrictEqual([x.qty, x.liquid, x.co2, x.counted, x.fc, x.runLow], [2, undefined, undefined, undefined, undefined, false]);
  await c.draw();
  const row = c.R.querySelector(".suprow");
  assert.strictEqual(c.txt(row.querySelector(".supinfo")), "Prime2 bottles · Expires Jun 1");
  assert.ok(!row.querySelector("[data-supnew], [data-suprefill], .supchip"), "nothing new on an older supply");
  assert.ok(!/\.supchip/.test(c.R.innerHTML), "no run-out CSS when nothing uses it");
  // its Edit Supply opens with the new fields empty, and saving it untouched changes nothing
  Object.assign(c.s, { modal: "supply", supEdit: x.uid }); c.card._edBase = c.raw("Prime").updated; await c.draw();
  assert.deepStrictEqual(["sp_size", "sp_sizeu", "sp_lowd"].map((id) => c.R.getElementById(id).value), ["", "", ""]);
  assert.ok(!c.R.getElementById("sp_remind").checked);
  const was = JSON.stringify(c.raw("Prime"));
  c.R.getElementById("spsave").click(); await c.tick(80);
  assert.strictEqual(c.last().message, "No Changes"); assert.strictEqual(JSON.stringify(c.raw("Prime")), was);

  // the Home Assistant dashboard: unchanged
  const D = require("./dash-render.js"), snap = require("./fixtures/dash-snapshot.json");
  const now = D.hash(await D.render(path.join(__dirname, "../cards")));
  assert.deepStrictEqual(Object.keys(snap.screens).filter((k) => now[k] !== snap.screens[k]), [], "dashboard screens unchanged");
  console.log("test1416 ok: backups and the dashboard");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
