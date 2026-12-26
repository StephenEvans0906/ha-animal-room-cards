// Corkbark Maintenance Days in the app: the Settings card (Mon-first weekday chips, Move Due Dates: Earlier | Closest |
// Later, the muted line), each tap saved with a toast; Keep Exact Date in Edit Details only while they're on, saved on
// the animal; the animal page's light "(Maintenance Day)" note; reminders and the widget agree with Today; the setting
// survives a backup and restore.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({}, Date.parse("2026-12-27T10:00:00")); // a Sunday (reminders cover Dec 27 – Jan 2)
  const { $, $$, click, fill, toast, R, w } = T;
  await T.addAnimal("Rex", { a_feed: "10" });
  const rex = () => R.model.animals.find((x) => x.name === "Rex");
  // fed Dec 21: due Dec 31 (Thu)
  R.db.lists.log.push({ uid: "l1", summary: "Rex Fed", description: JSON.stringify({ id: "l1", type: "feed", animalId: rex().id, date: "2026-12-21", sortKey: Date.parse("2026-12-21") }) });
  R.refresh(); R.render();
  assert.strictEqual(rex().due, "2026-12-31");
  // Settings
  const settings = async () => { await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:settings"]'); };
  await settings();
  assert.deepStrictEqual($$('[data-act="mdday"]').map((b) => b.textContent), ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  assert.deepStrictEqual($$('[data-act="mdmode"]').map((b) => b.textContent), ["Earlier", "Closest", "Later"]);
  assert.strictEqual($('[data-act="mdmode"][aria-pressed="true"]').textContent, "Closest", "Closest by default");
  assert.ok(!$$('[data-act="mdday"]').some((b) => b.getAttribute("aria-pressed") === "true"), "no days on by default");
  assert.ok(/Jobs still follow their schedules; their due dates move to these days\./.test($("main").textContent));
  await click('[data-act="mdday"][data-v="6"]');
  assert.strictEqual(toast(), "✅ Maintenance Days: Sat · Closest");
  assert.strictEqual(JSON.stringify(R.db.settings.maint), JSON.stringify({ days: [6], mode: "closest" }));
  await click('[data-act="mdday"][data-v="1"]'); assert.strictEqual(toast(), "✅ Maintenance Days: Mon, Sat · Closest");
  await click('[data-act="mdmode"][data-v="later"]'); assert.strictEqual(toast(), "✅ Maintenance Days: Mon, Sat · Later");
  await click('[data-act="mdday"][data-v="1"]'); await click('[data-act="mdday"][data-v="1"]'); await click('[data-act="mdday"][data-v="1"]');
  assert.strictEqual(toast(), "✅ Maintenance Days: Sat · Later");
  assert.ok(/Maintenance Days are on/.test($("main").textContent), "the Feeding Day card says they replace it");
  // Sat, Later: Dec 31 → Jan 2
  assert.strictEqual(rex().due, "2027-01-02");
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${rex().id}"]`);
  assert.ok(/Every 10 Days · Next Jan 2, 2027 \(Maintenance Day\)/.test($("main .kv").textContent), $("main .kv").textContent);
  // Keep Exact Date: only while Maintenance Days are on; saved on the animal
  await click('.appbar [data-act="editanimal"]');
  assert.ok($("#a_exact") && !$("#a_exact").checked);
  assert.ok(/Keep Exact Date/.test($("#a_exact").parentNode.textContent));
  $("#a_exact").checked = true; await click('[data-act="save"]');
  assert.ok(/^✅/.test(toast()), toast());
  assert.strictEqual(rex().keepExact, true); assert.strictEqual(rex().due, "2026-12-31");
  await click('.appbar [data-act="editanimal"]'); assert.ok($("#a_exact").checked); $("#a_exact").checked = false; await click('[data-act="save"]');
  assert.strictEqual(rex().keepExact, false); assert.strictEqual(rex().due, "2027-01-02");
  // reminders: none on Dec 31 for Rex, one on Jan 2, matching Today's rows on those days
  R.db.settings.remind = { on: true, hour: 9 }; await R.scheduleReminders();
  const plan = w.__reminders;
  const on = (d) => plan.find((p) => p.extra.wall.startsWith(d));
  assert.ok(!on("2026-12-31") || !/Rex/.test(on("2026-12-31").body));
  assert.ok(on("2027-01-02") && /Feed Rex/.test(on("2027-01-02").body), JSON.stringify(plan.map((p) => p.extra.wall + " " + p.body)));
  // the widget's day for Jan 2 has Rex due
  R.render(); await sleep(10);
  const wd = JSON.parse(w.__widget);
  assert.ok(wd.days["2027-01-02"].rows.some((r) => r.name === "Rex" && r.text === "Feed Due Today"));
  assert.ok(!wd.days["2026-12-31"].rows.some((r) => r.name === "Rex" && r.state !== "ok"));
  // turning every day off: "Maintenance Days Off"; back to Dec 31
  await settings(); await click('[data-act="mdday"][data-v="6"]');
  assert.strictEqual(toast(), "✅ Maintenance Days Off"); assert.strictEqual(rex().due, "2026-12-31");
  // backup and restore keep the setting and the animal's Keep Exact Date
  await settings(); await click('[data-act="mdday"][data-v="5"]'); await click('[data-act="mdmode"][data-v="earlier"]');
  R.db.lists.animals = R.db.lists.animals.map((it) => { const d = JSON.parse(it.description); if (d.id === rex().id) d.keepExact = true; return { ...it, description: JSON.stringify(d) }; });
  const file = await R.db.exportBackup();
  const T2 = await boot({}, Date.parse("2026-12-26T10:00:00"));
  T2.R.importText(file); await T2.click('[data-act="save"]'); await T2.sleep(40);
  assert.strictEqual(JSON.stringify(T2.R.db.settings.maint), JSON.stringify({ days: [5], mode: "earlier" }));
  assert.strictEqual(T2.R.model.animals.find((x) => x.name === "Rex").keepExact, true);
  assert.ok(T2.R.model.maint);
  console.log("test2932 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
