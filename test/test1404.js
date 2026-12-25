// Top Off round trips (test1404): the shared fish rules (FishLogic.fishLog, the dashboard's and the app's fish_log) store a
// `topoff` entry with its gallons and "Top Off" in the summary, and no tank change (no fx); a Full Backup with top offs
// and a Top Off schedule reads back with both kept, and an older backup with neither still reads (no topDays, no
// Top Off row); the two-way sync carries a top off both ways unchanged, and an entry Home Assistant's older script wrote
// ("Topoff" summary, no gallons) is shown as Top Off and never as a water change.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const FS = require("../app/www/store.js");
const S = require("../app/www/sync.js");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const now = Date.parse("2026-12-20T17:00:00Z");
  const tank = { id: "t1", name: "Black Rose", wcDays: 7, livestock: [], updated: 1, v: 1 };
  const lists = { tanks: [{ uid: "u1", summary: "Black Rose", status: "needs_action", description: J(tank) }], log: [], supplies: [], deleted: [] };
  // the shared rules
  const out = FL.fishLog(lists, { tank: "Black Rose", type: "topoff", what: "RO/DI", extra: { gal: 2 }, detail: " · 2 gal" }, { now, tz: -420, source: "ha" });
  assert.ok(out.result.ok, J(out.result));
  assert.strictEqual(out.ops.length, 1, "one write: the entry (no tank change)");
  const e = JSON.parse(out.ops[0].description);
  assert.ok(e.type === "topoff" && e.gal === 2 && e.what === "RO/DI" && e.tankId === "t1" && e.pct == null && e.fx == null, J(e));
  assert.strictEqual(out.ops[0].summary, "2026-12-20 · Black Rose · Top Off · RO/DI · 2 gal");
  assert.ok(/^ha-/.test(e.id) && e.updated === now && e.v === 1, "stamped as the sync contract says");
  const bare = FL.fishLog(lists, { tank: "t1", type: "topoff" }, { now, tz: -420 });
  assert.strictEqual(bare.ops[0].summary, "2026-12-20 · Black Rose · Top Off");

  // backups: one with top offs and a schedule, and an older one with neither
  const logItem = { uid: "l1", summary: out.ops[0].summary, status: "needs_action", description: out.ops[0].description };
  const doc = { format: "fish-room-backup", version: 1, lists: { tanks: [{ ...lists.tanks[0], description: J({ ...tank, topDays: 3 }) }], log: [logItem], supplies: [], deleted: [] } };
  const p = FS.parseBackup(J(doc));
  assert.ok(p.ok && !p.skipped.length, J(p.skipped));
  assert.strictEqual(JSON.parse(p.lists.log[0].description).gal, 2, "the gallons came back");
  assert.strictEqual(JSON.parse(p.lists.log[0].description).type, "topoff");
  assert.strictEqual(JSON.parse(p.lists.tanks[0].description).topDays, 3, "the schedule came back");
  const old = { format: "fish-room-backup", lists: { tanks: lists.tanks, log: [{ uid: "l0", summary: "2026-12-01 · Black Rose · Water Change · 30%", status: "needs_action", description: J({ id: "app-1", tankId: "t1", type: "wc", pct: 30, date: "2026-12-01", sortKey: 1, updated: 1, v: 1 }) }], supplies: [], deleted: [] } };
  const po = FS.parseBackup(J(old));
  assert.ok(po.ok && !po.skipped.length && !("topDays" in JSON.parse(po.lists.tanks[0].description)), "an older backup reads, no Top Off field added");
  // Home Assistant records cleaned on the way in keep the gallons
  const ci = FS.cleanItem("log", logItem);
  assert.ok(!ci.bad && JSON.parse(ci.description).gal === 2, "cleanItem keeps gal");

  // sync: a top off on the phone goes to Home Assistant as it is, and one from Home Assistant comes to the phone
  const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
  let plan = S.planSync({ phone: { ...empty(), log: [logItem] }, ha: empty(), base: null });
  assert.strictEqual(plan.haOps.length, 1); assert.strictEqual(plan.haOps[0].description, logItem.description, "sent unchanged");
  const haOld = { uid: "h1", summary: "2026-12-19 · Black Rose · Topoff", status: "needs_action", description: J({ id: "ha-9", tankId: "t1", type: "topoff", date: "2026-12-19", sortKey: 5, source: "ha", updated: 2, v: 1 }) };
  plan = S.planSync({ phone: empty(), ha: { ...empty(), log: [haOld] }, base: null });
  assert.strictEqual(plan.phoneOps.length, 1); assert.strictEqual(JSON.parse(plan.phoneOps[0].description).type, "topoff", "comes to the phone");

  // the app with both: shown as Top Off, the water change still due by its own date
  const files = { "fishroom/tanks.json": J([{ ...lists.tanks[0], description: J({ ...tank, started: "2026-11-01" }) }]), "fishroom/log.json": J([old.lists.log[0], haOld]) };
  const h = await boot({ files });
  const t = h.card()._model().tanks[0];
  assert.ok(t.lastTop && t.lastTop._d.id === "ha-9", "Last Top Off from Home Assistant's entry");
  assert.ok(t.lastWc && t.lastWc._d.id === "app-1" && t.nextWc === "2026-12-08" && t.status === "late", `water change still from Dec 1: ${t.nextWc} ${t.status}`);
  assert.ok(h.card()._formatLog(t.logs.find((l) => l._d.id === "ha-9"), { hideTank: true }).includes("Top Off"), "listed as Top Off");
  // an entry type this build doesn't know (a newer one) is listed, not a crash
  const unk = { _d: { id: "x", type: "mist", date: "2026-12-19" } };
  assert.ok(/mist/.test(h.card()._formatLog(unk, { hideTank: true })), "unknown kinds still list");
  console.log("test1404 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
