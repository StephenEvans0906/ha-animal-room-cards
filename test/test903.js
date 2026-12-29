// Reptile app: Edit Entry (✏️ on every log row). The same record keeps its id and time, gets updated / v stamps and a new
// line; checks refuse bad input; a feed moved to another day takes its freezer pull with it; Undo puts it back.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const t = await boot();
  await t.addFeeder("Small Rats", 10);
  await t.addAnimal("Noodle");
  await t.click('[data-act="animal"]');
  // set the feeder through Edit so quick Fed pulls from it
  await t.click('.appbar [data-act="editanimal"]'); t.w.document.getElementById("a_fz").value = "small_rats"; await t.click('[data-act="save"]');
  await t.click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]');
  await t.click('.qgrid [data-kind="weight"]'); t.fill("f_g", "400"); await t.click('[data-act="save"]');
  await t.click('[data-act="atab"][data-t="history"]');
  // edit the weight: blank refused, then 405 saved, same id, v 2, line updated
  const wRow = () => t.$$(".lrow").find((r) => /Weighed/.test(r.textContent));
  const before = t.R.db.lists.log.find((x) => JSON.parse(x.description).type === "weight"), bd = JSON.parse(before.description);
  await t.click(wRow().querySelector('[data-act="editlog"]'));
  assert.ok(/Edit Noodle · Weighed/.test(t.$(".sheet h2").textContent));
  t.fill("e_g", ""); await t.click('[data-act="save"]'); assert.ok(/Weight: Enter A Number/.test(t.$("#sherr").textContent));
  t.fill("e_g", "405.5"); t.fill("e_note", "after shed"); await t.click('[data-act="save"]');
  assert.strictEqual(t.toast(), "✅ Saved: Noodle Weighed");
  const after = t.R.db.lists.log.find((x) => x.uid === before.uid), ad = JSON.parse(after.description);
  assert.strictEqual(ad.id, bd.id); assert.strictEqual(ad.ts, bd.ts); assert.strictEqual(ad.grams, 405.5); assert.strictEqual(ad.note, "after shed"); assert.strictEqual(ad.v, 2);
  assert.ok(/405\.5 g/.test(after.summary), after.summary);
  assert.ok(/405\.5 g \(14\.3 oz\)/.test(t.$("main").textContent));
  // clearing the note saves the clearing
  await t.click(wRow().querySelector('[data-act="editlog"]')); t.fill("e_note", ""); await t.click('[data-act="save"]');
  assert.strictEqual(JSON.parse(t.R.db.lists.log.find((x) => x.uid === before.uid).description).note, undefined);
  // the feed moved to yesterday and changed to Refused: its pull moves too; Undo puts both back
  const fRow = () => t.$$(".lrow").find((r) => /Fed|Refused/.test(r.textContent));
  await t.click(fRow().querySelector('[data-act="editlog"]'));
  t.fill("e_date", "2026-12-30"); await t.click('[data-act="save"]'); assert.ok(/Can't Be In The Future/.test(t.$("#sherr").textContent));
  t.fill("e_date", "2026-12-23"); await t.click('[data-act="pickr"][data-v="refuse"]'); await t.click('[data-act="save"]');
  const feed = t.R.model.logs.find((l) => l.d.type === "refuse"), pull = t.R.model.logs.find((l) => l.d.type === "freezer" && l.d.kind === "pull");
  assert.strictEqual(feed.d.date, "2026-12-23"); assert.strictEqual(pull.d.date, "2026-12-23");
  assert.strictEqual(t.R.model.freezer[0].count, 10, "the pull is now before the Recount made today, which already counts it");
  assert.ok(/Refused/.test(t.R.db.lists.log.find((x) => x.uid === feed.uid).summary));
  assert.ok(feed.d.sortKey < Date.parse("2026-12-24T00:00:00-07:00"), "sorts on its new day");
  await t.click("#toastact"); await t.sleep(30);
  assert.strictEqual(t.toast(), "↩️ Undone"); assert.ok(t.R.model.logs.some((l) => l.d.type === "feed" && l.d.date === "2026-12-24"));
  // a deleted-while-open entry: the save says so
  await t.click(fRow().querySelector('[data-act="editlog"]'));
  const uid = t.R.ui.sheet.uid; t.R.db.lists.log = t.R.db.lists.log.filter((x) => x.uid !== uid);
  await t.click('[data-act="save"]'); assert.ok(!t.$(".sheet") || /gone|Deleted/.test(t.toast() + t.$(".sheet").textContent));
  // money entries are editable from the Money tab too
  await t.click('[data-act="tab"][data-t="money"]'); await t.click('[data-act="purchase"]'); t.fill("m_what", "uvb bulb"); t.fill("m_price", "30"); await t.click('[data-act="save"]');
  // (the shared kit's Latest: the row itself opens Edit)
  const uvb = t.$$(".lrow").find((r) => /Uvb Bulb|UVB/i.test(r.textContent));
  await t.click(uvb.matches('[data-act="editlog"]') ? uvb : uvb.querySelector('[data-act="editlog"]'));
  t.fill("e_price", "34.99"); await t.click('[data-act="save"]');
  assert.strictEqual(t.R.model.money.month.out, 34.99);
  console.log("test903 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
