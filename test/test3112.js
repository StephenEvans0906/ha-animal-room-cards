// Top Off inches round trips (test3112): the shared fish rules (the dashboard's and the app's fish_log) store `in` beside
// `gal` and say both in the summary; a Full Backup, cleanItem and the two-way sync keep `in` unchanged. An entry with
// inches but no gallons (from another source) gets its gallons worked out when read, on a tank with length and width
// (and none on a tank without), and those gallons count in the water totals. A Top Off schedule's Today row repeats the
// last top off by the inch, with this tank's gallons.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const FS = require("../app/www/store.js");
const S = require("../app/www/sync.js");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const now = Date.parse("2026-12-20T17:00:00Z");
  const tank = { id: "t1", name: "Reef Long", dimL: 36, dimW: 18, dimH: 16, dimUnit: "in", wcDays: 7, topDays: 2, livestock: [], started: "2026-11-01", updated: 1, v: 1 };
  const bare = { id: "t2", name: "Black Rose", volume: 40, volumeUnit: "gal", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1 };
  const lists = { tanks: [{ uid: "u1", summary: "Reef Long", status: "needs_action", description: J(tank) }, { uid: "u2", summary: "Black Rose", status: "needs_action", description: J(bare) }], log: [], supplies: [], deleted: [] };
  const out = FL.fishLog(lists, { tank: "Reef Long", type: "topoff", extra: { gal: 2.8, in: 1 }, detail: " · 1 in (≈2.8 gal)" }, { now, tz: -420, source: "ha" });
  assert.ok(out.result.ok, J(out.result));
  const e = JSON.parse(out.ops[0].description);
  assert.ok(e.type === "topoff" && e.gal === 2.8 && e.in === 1 && e.pct == null && e.fx == null, J(e));
  assert.strictEqual(out.ops[0].summary, "2026-12-20 · Reef Long · Top Off · 1 in (≈2.8 gal)");
  const logItem = { uid: "l1", summary: out.ops[0].summary, status: "needs_action", description: out.ops[0].description };
  // backup, cleanItem, sync
  const p = FS.parseBackup(J({ format: "fish-room-backup", version: 1, lists: { ...lists, log: [logItem] } }));
  assert.ok(p.ok && !p.skipped.length, J(p.skipped));
  const back = JSON.parse(p.lists.log[0].description);
  assert.ok(back.in === 1 && back.gal === 2.8, `backup keeps both: ${J(back)}`);
  const ci = FS.cleanItem("log", logItem);
  assert.ok(!ci.bad && JSON.parse(ci.description).in === 1, "cleanItem keeps in");
  const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
  const plan = S.planSync({ phone: { ...empty(), log: [logItem] }, ha: empty(), base: null });
  assert.strictEqual(plan.haOps[0].description, logItem.description, "sent unchanged");

  // inches only, from another source: the gallons worked out when read
  const onlyIn = (id, tankId, inch, date) => ({ uid: `x${id}`, summary: `${date} · Top Off`, status: "needs_action", description: J({ id, tankId, type: "topoff", in: inch, date, sortKey: Date.parse(`${date}T12:00:00Z`), source: "ha", updated: 2, v: 1 }) });
  const files = { "fishroom/tanks.json": J(lists.tanks), "fishroom/log.json": J([onlyIn("ha-1", "t1", 2, "2026-12-17"), onlyIn("ha-2", "t2", 1, "2026-12-17")]) };
  const h = await boot({ files });
  const card = h.card(), m = card._model();
  const reef = m.tanks.find((t) => t.id === "t1"), rose = m.tanks.find((t) => t.id === "t2");
  assert.strictEqual(reef.lastTop._d.gal, 5.6, "36 × 18 × 2 ÷ 231 = 5.6 gal");
  assert.ok(!(rose.lastTop._d.gal > 0), "no length and width: no gallons made up");
  assert.ok(card._formatLog(reef.lastTop, { hideTank: true }).includes("Top Off: 2 In (≈5.6 Gal)"), card._formatLog(reef.lastTop, { hideTank: true }));
  assert.ok(card._formatLog(rose.lastTop, { hideTank: true }).includes("Top Off: 1 In"), "inches still shown without gallons");
  assert.strictEqual(card._rgGalSince("2026-12-10"), 5.6, "the worked-out gallons count in the water totals");
  // the stored entry itself is left as it came (nothing written back)
  assert.ok(!("gal" in JSON.parse(JSON.parse(h.files["fishroom/log.json"]).find((x) => x.uid === "xha-1").description)), "not rewritten");

  // Today: the Top Off row repeats the last top off by the inch
  const row = card.widgetRows().find((r) => r.kind === "topoff" && r.tank === "t1");
  assert.ok(row, "Top Off due on Reef Long");
  assert.strictEqual(row.title, "Top Off · 2 In (≈5.6 Gal)");
  assert.ok(row.log.extra && row.log.extra.in === 2 && row.log.extra.gal === 5.6, J(row.log));
  assert.strictEqual(row.amt, "2 In (≈5.6 Gal)");
  console.log("test3112 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
