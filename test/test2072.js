// Automatic Doses, Seasonal Schedules and the Shopping List round-trip (test2072): a Full Backup made from a phone with all
// three, read back by parseBackup (the restore) into a new phone, works out the same (mL Left, the forecast, the season's
// due dates, the list); records arriving from Home Assistant (cleanItem, the sync) keep the new fields unchanged.
const assert = require("assert");
const path = require("path");
const { boot } = require("./suprun-rig.js");
const FS = require(path.join(__dirname, "../app/www/store.js"));
(async () => {
  const now = "2026-12-20T10:00:00";
  const a = await boot({ now });
  await a.tank("Patio Pond", { wcDays: 14, feedDays: 1, seasons: { feed: { on: [4, 5, 6, 7, 8, 9, 10] } }, autoDoses: [{ id: "ad1", sid: "ad1", what: "Easy Green", ml: 2, per: 1, wd: null, from: "2026-12-01" }] });
  await a.log("Patio Pond", { type: "feed", date: "2026-10-31" });
  await a.addSup("Easy Green", { size: 500, sizeU: "mL", ml0: 500, mlAt: new Date("2026-11-30T09:00:00").getTime(), mlDay: "2026-11-30" });
  await a.addSup("Prime", { qty: 0, unit: "bottles" });
  await a.card._shopAdd("Filter Floss");
  const sum = (b) => { const m = b.card._model(), t = m.tanks[0], e = m.supplies.find((x) => x.name === "Easy Green"); return JSON.stringify({ ml: e.mlLeft, fc: e.fc && e.fc.days, auto: e.auto && e.auto.perDay, feed: [t.feedStatus, t.feedText, t.nextFeed], sup: m.supplies.map((x) => x.name), shop: b.card._shopItems().map((x) => [x.name, x.got]) }); };
  const before = sum(a);
  assert.ok(/"ml":460/.test(before) && /"sup":\["Easy Green","Prime"\]/.test(before) && /Filter Floss/.test(before), before);
  // Full Backup -> restore
  const doc = JSON.stringify({ format: FS.BACKUP_FORMAT, version: FS.BACKUP_VERSION, exported: new Date().toISOString(), lists: { tanks: a.st.lists.tanks, log: a.st.lists.log, supplies: a.st.lists.supplies, notes: [], deleted: a.st.lists.deleted } });
  const p = FS.parseBackup(doc); assert.ok(p.ok, p.error);
  const b = await boot({ now, lists: { tanks: p.lists.tanks, log: p.lists.log, supplies: p.lists.supplies } });
  assert.strictEqual(sum(b), before, "the restored phone works it out the same");
  // from Home Assistant: cleaned the same way, nothing dropped or changed
  for (const [list, items] of [["tanks", a.st.lists.tanks], ["supplies", a.st.lists.supplies]]) for (const it of items) {
    const c = FS.cleanItem(list, it); assert.ok(!c.bad, c.bad);
    const d0 = JSON.parse(it.description), d1 = JSON.parse(c.description);
    for (const k of ["autoDoses", "seasons", "shop"]) assert.strictEqual(JSON.stringify(d1[k]), JSON.stringify(d0[k]), `${list} ${k}`);
  }
  // an edit of the tank that doesn't touch them (Edit Tank, an older app's save) keeps them
  await a.call("fish_tank_update", { tank: "Patio Pond", changes: { wcDays: 10, notes: "net in fall" } });
  const raw = JSON.parse(a.st.lists.tanks[0].description);
  assert.ok(Array.isArray(raw.autoDoses) && raw.autoDoses.length === 1 && raw.seasons && raw.seasons.feed, JSON.stringify(raw));
  // a tank from before (no new fields) and broken ones are left alone: schedules as always
  const c = await boot({ now, lists: { tanks: [{ uid: "x1", summary: "Old", description: JSON.stringify({ id: "old", name: "Old", wcDays: 7, autoDoses: "junk", seasons: { wc: { on: "x" } } }) }] } });
  const t = c.card._model().tanks[0]; assert.ok(!t.broken); assert.ok(t.nextWc, "an unreadable rule is no rule");
  console.log("test2072 ok: round trip through backup and Home Assistant");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
