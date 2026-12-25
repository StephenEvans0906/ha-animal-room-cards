// Breeding (test1424): the new kinds in the Tank Journal and in backups. The journal's Livestock section gets a Breeding
// table (Date · Animal · Seen · Count) for Berried, Spawn and Fry Seen; Births stay their own table; a period with none
// has no table. A Full Backup made in the app keeps Spawn, Fry Seen and the fry marks on a Move, and restores them as
// they were (Store.parseBackup); an old backup without any of them restores and the Breeding view works on it.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const X = require("./journal-fixtures.js");
const FS = require("../app/www/store.js");
const { boot } = require("./app-boot.js");
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

(async () => {
  // ---- the journal ----
  const window = {};
  new Function("window", fs.readFileSync(path.join(__dirname, "..", "cards/journal.js"), "utf8"))(window);
  const J = window.ARC.journal;
  const texts = (doc) => doc.pages.flatMap((p) => p.ops.filter((o) => o.t === "text").map((o) => J.unwin(o.s))).join(" | ");
  const ALL = { cover: true, summary: true, livestock: true, losses: true, water: true, maint: true, money: true, photos: true, notes: true };
  const t = X.betta();
  const extra = [
    { id: "b1", type: "berried", what: "Cherry Shrimp", count: 3, date: "2026-12-01", sortKey: 1 },
    { id: "b2", type: "spawn", what: "Female Bettas", count: 40, date: "2026-12-05", sortKey: 2 },
    { id: "b3", type: "fry", what: "Female Bettas", date: "2026-12-09", sortKey: 3 },
    { id: "b4", type: "spawn", what: "Female Bettas", date: "2025-06-01", sortKey: 4 },
  ];
  const data = { today: X.today, tanks: [{ ...t, logs: t.logs.concat(extra) }], money: X.money(), keptBy: "Stephen" };
  const F = J.facts(data, { period: "year", show: ALL });
  assert.deepStrictEqual(F.tanks[0].breeding, [
    { date: "2026-12-01", what: "Cherry Shrimp", kind: "Berried", count: 3 },
    { date: "2026-12-05", what: "Female Bettas", kind: "Spawn", count: 40 },
    { date: "2026-12-09", what: "Female Bettas", kind: "Fry Seen", count: null },
  ], "this year's, in date order (last year's spawn left out)");
  const txt = texts(J.build(data, { period: "year", show: ALL }));
  assert.ok(txt.includes("BREEDING | 3 Entries | DATE | ANIMAL | SEEN | COUNT | Dec 1, 2026 | Cherry Shrimp | Berried | 3 | Dec 5, 2026 | Female Bettas | Spawn | 40 | Dec 9, 2026 | Female Bettas | Fry Seen | –"), "the Breeding table: " + txt.slice(txt.indexOf("BREEDING") - 20, txt.indexOf("BREEDING") + 200));
  assert.ok(txt.indexOf("BIRTHS") >= 0 && txt.indexOf("BIRTHS") < txt.indexOf("BREEDING"), "Births still its own table, before it");
  const none = texts(J.build({ ...data, tanks: [t] }, { period: "year", show: ALL }));
  assert.ok(!none.includes("BREEDING") && !none.includes("Fry Seen"), "no breeding entries: no table");
  const noLs = texts(J.build(data, { period: "year", show: { ...ALL, livestock: false } }));
  assert.ok(!noLs.includes("Fry Seen"), "Livestock off: left out too");

  // ---- backups: made in the app, restored ----
  const h = await boot({ extra: ["app/www/breeding.js"] });
  const log = (tk, a) => h.send("fish_log", { tank: tk, ...a });
  ok(await h.send("fish_tank_update", { add: true, tank: "Rack 1", changes: { group: "Shrimp", livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Grow Out", changes: { group: "Shrimp", livestock: [] } }));
  ok(await log("Rack 1", { type: "added", what: "Cherry Shrimp", count: 10, date: "2026-11-01" }));
  ok(await log("Rack 1", { type: "berried", what: "Cherry Shrimp", count: 2, date: "2026-12-10" }));
  ok(await log("Rack 1", { type: "spawn", what: "Cherry Shrimp", count: 30, date: "2026-12-11" }));
  ok(await log("Rack 1", { type: "fry", what: "Cherry Shrimp", count: 12, date: "2026-12-12" }));
  ok(await log("Rack 1", { type: "birth", what: "Cherry Shrimp", count: 12, date: "2026-12-12" }));
  ok(await h.send("fish_move", { from: "Rack 1", to: "Grow Out", what: "Cherry Shrimp", count: 8, date: "2026-12-14", fry: true }));
  await h.tick(150);
  const bk = h.card()._exportData("backup");
  assert.ok(/^siphon-backup-/.test(bk.name));
  const doc = JSON.parse(bk.text);
  const kinds = (lists) => lists.log.map((it) => JSON.parse(it.description)).map((d) => `${d.type}${d.move ? `:${d.move}` : ""}${d.fry ? ":fry" : ""}${d.count != null ? `:${d.count}` : ""}`).sort();
  const P = FS.parseBackup(bk.text);
  assert.ok(P.ok, JSON.stringify(P));
  assert.deepStrictEqual(P.skipped, [], "nothing left out");
  assert.deepStrictEqual(kinds(P.lists), kinds(doc.lists), "every entry as it was");
  assert.ok(kinds(P.lists).includes("spawn:30") && kinds(P.lists).includes("fry:12") && kinds(P.lists).includes("loss:out:fry:8") && kinds(P.lists).includes("added:in:fry:8"), kinds(P.lists));
  for (const it of P.lists.log) { const o = doc.lists.log.find((x) => JSON.parse(x.description).id === JSON.parse(it.description).id); assert.strictEqual(it.description, o.description, "unchanged: " + it.summary); assert.strictEqual(it.summary, o.summary); }
  // restored on a fresh phone (its lists as the phone's files) the Breeding view draws the same
  const before = h.w.ARC.BREED.tankBlock(h.card(), h.card()._model().tanks.find((x) => x.name === "Rack 1"));
  const h3 = await boot({ extra: ["app/www/breeding.js"], files: Object.fromEntries(["tanks", "log", "supplies", "deleted"].map((k) => [`fishroom/${k}.json`, JSON.stringify(P.lists[k] || [])])) });
  await h3.tick(150);
  const t3 = h3.card()._model().tanks.find((x) => x.name === "Rack 1");
  assert.ok(t3, "restored");
  const after = h3.w.ARC.BREED.tankBlock(h3.card(), t3);
  assert.strictEqual(after.replace(/data-[a-z]+="local-[^"]*"/g, ""), before.replace(/data-[a-z]+="local-[^"]*"/g, ""), "the Breeding cards draw the same after a restore");
  assert.ok(/Fry Moved/.test(after) && /Spawn/.test(after) && /Fry Seen/.test(after));
  // ---- an old backup (none of the new kinds, Berried without a name) restores and works ----
  const OLD = JSON.stringify({ format: "fish-room-backup", version: 1, exported: "2025-06-01T10:00:00.000Z", lists: {
    tanks: [{ summary: "Old Rack", status: "needs_action", description: JSON.stringify({ id: "old-rack", name: "Old Rack", group: "Shrimp", livestock: [{ name: "Shrimp", count: 40 }], v: 1 }) }],
    log: [
      { summary: "2025-05-01 · Old Rack · Count · Shrimp · 40", status: "needs_action", description: JSON.stringify({ id: "ha-1", tankId: "old-rack", type: "count", what: "Shrimp", count: 40, date: "2025-05-01", sortKey: 1 }) },
      { summary: "2026-12-12 · Old Rack · Berried · 3", status: "needs_action", description: JSON.stringify({ id: "ha-2", tankId: "old-rack", type: "berried", count: 3, date: "2026-12-12", sortKey: 2 }) },
    ], supplies: [], deleted: [] } });
  const O = FS.parseBackup(OLD);
  assert.ok(O.ok && !O.skipped.length, JSON.stringify(O));
  const h4 = await boot({ extra: ["app/www/breeding.js"], files: Object.fromEntries(["tanks", "log", "supplies", "deleted"].map((k) => [`fishroom/${k}.json`, JSON.stringify(O.lists[k] || [])])) });
  await h4.tick(150);
  const t4 = h4.card()._model().tanks.find((x) => x.name === "Old Rack");
  const ob = h4.sq(h4.w.ARC.BREED.tankBlock(h4.card(), t4).replace(/<[^>]+>/g, " "));
  assert.ok(/Berried Since Dec 12 · 3 Seen · Hatch About Jan 11/.test(ob), "an unnamed Berried counts for the tank's only row: " + ob);
  await h4.tap("#appmenu"); await h4.tap("#bropen");
  assert.ok(/Shrimp Old Rack Berried Since Dec 12/.test(h4.sq(h4.R(".brbody").textContent).replace(/(Shrimp)(Old Rack)/, "$1 $2").replace(/(Old Rack)(Berried)/, "$1 $2")), h4.sq(h4.R(".brbody").textContent));
  console.log("test1424 ok: journal Breeding table, backups keep the new kinds, old backups restore");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
