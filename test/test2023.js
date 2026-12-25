// Cause Of Loss and Health Log data (test2023): everything is plain fish_log entries (a Loss's `cause`; a `health` case's
// `symptoms`, `what`, `outcome`, `closed`; `health` on a Treatment or Loss), so it round-trips through the Full Backup
// (FishStore.parseBackup), the owner's Home Assistant sync (SiphonSync.planSync: new and edited records both ways), the
// Tank Journal (losses with a Cause column, health cases under Maintenance And Treatments) and the dashboard's tank popup.
// A build that doesn't know these fields keeps them (cleanLog keeps unknown fields; an unknown type shows by its name).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, seed, read } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const h = await boot(); await seed(h);
  const { card } = h;
  const tank = () => card()._model().tanks.find((t) => t.name === "Black Rose");
  const ok = (r) => { assert.ok(r && r.ok !== false, J(r)); return r; };
  ok(await h.send("fish_log", { tank: "Black Rose", type: "health", what: "Ember Tetras", date: "2026-12-18", note: "Salt grains", detail: " · White Spots", extra: { symptoms: ["White Spots", "Gasping"] } }));
  await h.tick(60);
  const caseRec = () => h.recs("log").find((x) => x.d.type === "health");
  const cid = caseRec().d.id;
  ok(await h.send("fish_log", { tank: "Black Rose", type: "treat", what: "Ich-X", date: "2026-12-18", extra: { days: 5, health: cid } }));
  ok(await h.send("fish_log", { tank: "Black Rose", type: "loss", what: "Ember Tetras", count: 1, date: "2026-12-19", extra: { cause: "disease", health: cid } }));
  await h.tick(60);
  assert.ok(await card()._hlClose(cid, "lost", "2026-12-19", true), "closed");
  const c0 = caseRec().d;
  assert.ok(c0.outcome === "lost" && c0.closed === "2026-12-19" && J(c0.symptoms) === J(["White Spots", "Gasping"]) && c0.updated > 0, J(c0));
  assert.ok(/Health · Ember Tetras · White Spots, Gasping · Lost$/.test(caseRec().summary), caseRec().summary);

  // 1. Full Backup: the file keeps every field, and a phone restored from it shows them
  const FS = require("../app/www/store.js");
  const doc = { format: FS.BACKUP_FORMAT, version: FS.BACKUP_VERSION, exported: "2026-12-20T10:00:00Z", lists: { tanks: h.list("tanks"), log: h.list("log"), supplies: [], notes: [], deleted: [] } };
  const pb = FS.parseBackup(J(doc));
  assert.ok(pb.ok && !pb.skipped.length, J(pb.skipped));
  const back = (t) => pb.lists.log.map((x) => JSON.parse(x.description)).find((d) => d.type === t && (t !== "loss" || d.cause));
  assert.strictEqual(J(back("health").symptoms), J(["White Spots", "Gasping"]));
  assert.ok(back("health").outcome === "lost" && back("loss").cause === "disease" && back("loss").health === cid && back("treat").health === cid);
  const h2 = await boot({ files: { "fishroom/tanks.json": J(pb.lists.tanks), "fishroom/log.json": J(pb.lists.log) } });
  const t2 = h2.card()._model().tanks.find((t) => t.name === "Black Rose");
  Object.assign(h2.card()._state, { open: t2.uid, ttab: "overview" }); await h2.render();
  assert.ok(/Lost/.test(h2.R(".hlblock").textContent), "restored: the case shows as Lost this week");
  Object.assign(h2.card()._state, { ttab: "livestock" }); await h2.render();
  assert.ok(/Disease/.test(h2.R(".hlloss").textContent), "restored: the cause counts");

  // 2. the Home Assistant sync: a new case goes up whole; an outcome set on the other side comes down
  const SY = require("../app/www/sync.js");
  const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
  const phone = { ...empty(), tanks: h.list("tanks"), log: h.list("log") };
  const p1 = SY.planSync({ phone, ha: empty(), base: null });
  const up = p1.haOps.filter((o) => o.list === "log").map((o) => JSON.parse(o.description));
  const upCase = up.find((d) => d.type === "health");
  assert.ok(upCase && J(upCase.symptoms) === J(["White Spots", "Gasping"]) && upCase.outcome === "lost" && upCase.closed === "2026-12-19", J(upCase));
  assert.ok(up.find((d) => d.type === "loss" && d.cause === "disease"), "the cause goes up");
  const it = h.list("log").find((x) => JSON.parse(x.description).type === "health");
  const base = SY.baseOf({ ...phone });
  const later = { ...JSON.parse(it.description), outcome: "recovered", closed: "2026-12-20", updated: JSON.parse(it.description).updated + 5000 };
  const p2 = SY.planSync({ phone, ha: { ...phone, log: phone.log.map((x) => (x.uid === it.uid ? { ...x, uid: "ha-x", description: J(later) } : x)) }, base });
  const down = p2.phoneOps.find((o) => o.list === "log" && /"health"/.test(o.description));
  assert.ok(down && JSON.parse(down.description).outcome === "recovered", "the other side's outcome comes to the phone");

  // 3. the Tank Journal: losses say their cause; cases are under Maintenance And Treatments
  h.w.eval(read("cards/journal.js"));
  const F = h.w.ARC.journal.facts(card()._jnData(tank().uid), { period: "all" });
  const ft = F.tanks[0];
  assert.ok(ft.losses.some((x) => x.cause === "Disease"), J(ft.losses));
  const hm = ft.maint.find((m) => m.kind === "Health");
  assert.ok(hm && hm.what === "White Spots, Gasping" && /Ember Tetras · Lost Dec 19, 2026/.test(hm.detail), J(hm));
  const pdf = h.w.ARC.journal.make ? await h.w.ARC.journal.make(card()._jnData(tank().uid), { period: "all" }) : null;
  if (pdf && pdf.doc) { const svg = h.w.ARC.journal.svg(pdf.doc, 1); assert.ok(typeof svg === "string"); }

  // 4. a build that doesn't know them: the record cleaner keeps every field; the label falls back to the type's name
  const src = read("cards/animal-room-cards.js");
  assert.ok(/const cleanLog = \(raw\) => \{\n  const d = \{ \.\.\.raw \};/.test(src), "cleanLog starts from the whole record");
  assert.ok(/F_LABEL\[d && d\.type\] \|\| \(d && d\.type\)/.test(src), "an unknown type shows by its name");

  // 5. the dashboard's tank popup (no app layout) has the Health section and Losses too
  const h3 = await boot({ layout: false, files: { "fishroom/tanks.json": J(h.list("tanks")), "fishroom/log.json": J(h.list("log").map((x) => (JSON.parse(x.description).type === "health" ? { ...x, description: J({ ...JSON.parse(x.description), outcome: undefined, closed: undefined }) } : x))) } });
  const t3 = h3.card()._model().tanks.find((t) => t.name === "Black Rose");
  Object.assign(h3.card()._state, { open: t3.uid }); await h3.render();
  assert.ok(h3.R(".hlblock [data-hlrec]") && h3.R(".hlloss"), "dashboard popup: Health and Losses");
  await h3.tap(".hlblock [data-hllost]", 120);
  assert.strictEqual(h3.R("#ev").value, "loss", "dashboard: Lost opens Loss");
  assert.strictEqual(h3.R('[data-lcause="disease"]').getAttribute("aria-pressed"), "true");
  console.log("test2023 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
