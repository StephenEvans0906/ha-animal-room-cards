// Room Equipment (test2080): equipment that belongs to the room, not a tank. Added from Tanks (under Supplies) with Kind,
// Button Says, Every + unit (months for an RO/DI unit), optional gallons, Last Done, and More (Bought On, Price, Warranty
// Until, Note). It is a kind "gear" record in todo.fish_supplies, left out of Supplies, and goes through the backup file as
// it is. Due on Today (by date, or by gallons from every Water Change and Top Off), opening its sheet; ✓ Replaced sets Last
// Done with Undo; Upcoming shows the day it comes due; Delete needs two taps and leaves a deletion marker.
const assert = require("assert");
const path = require("path");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  const { R, s, card } = b;
  await b.tank("Reef 40", { group: "Fish", volume: 40, volumeUnit: "gal", wcDays: 7 });
  card.appTab("tanks"); s.appGroup = "supplies"; await b.draw(); // (Supplies and Room Equipment: Tanks → the Supplies chip, D8 #5)
  // nothing yet: no section (the Tanks ⋮ menu has Add Room Equipment)
  assert.ok(![...R.querySelectorAll(".sect2")].some((x) => /^Room Equipment/.test(b.txt(x))), "no empty section");
  R.getElementById("appmenu").click(); await b.tick(30);
  const mi = R.getElementById("rgmenu");
  assert.ok(mi && b.txt(mi) === "Add Room Equipment", mi && b.txt(mi));
  // ---- add one ----
  mi.click(); await b.tick(40);
  assert.strictEqual(s.modal, "roomgear");
  assert.strictEqual(b.txt(R.getElementById("mtitle")), "Add Room Equipment");
  assert.strictEqual(R.getElementById("rg_kind").value, "rodi"); assert.strictEqual(R.getElementById("rg_act").value, "Replaced");
  assert.strictEqual(R.getElementById("rg_unit").value, "mo", "an RO/DI unit counts in months");
  assert.ok(!R.querySelector("[data-rgrodi]").hidden, "the gallons box shows for an RO/DI unit");
  // a kind change moves the button word (not yet picked by hand) and hides the gallons box
  const kind = R.getElementById("rg_kind"); kind.value = "ups"; kind.dispatchEvent(new b.w.Event("change"));
  assert.strictEqual(R.getElementById("rg_act").value, "Checked"); assert.ok(R.querySelector("[data-rgrodi]").hidden); assert.strictEqual(R.getElementById("rg_unit").value, "d");
  kind.value = "rodi"; kind.dispatchEvent(new b.w.Event("change"));
  // refusals
  R.getElementById("rgsave").click(); await b.tick(30);
  assert.strictEqual(b.last().message, "⚠️ Give The Equipment A Name");
  const set = (id, v) => { R.getElementById(id).value = v; };
  set("rg_name", "RO/DI Cartridges"); set("rg_every", "x");
  R.getElementById("rgsave").click(); await b.tick(30);
  assert.strictEqual(b.last().message, "⚠️ Every Must Be A Whole Number");
  set("rg_every", "6"); set("rg_gal", "50"); set("rg_last", "2026-06-20"); set("rg_bought", "2025-01-02"); set("rg_price", "$129.99"); set("rg_warr", "2027-01-02"); set("rg_note", "5-stage");
  R.getElementById("rgsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Added RO/DI Cartridges · 💰 Logged In Money: $129.99"); // (Log As A Purchase In Money: on for a new piece with a price, test2304)
  assert.strictEqual(s.modal, null);
  const raw = b.raw("RO/DI Cartridges");
  assert.deepStrictEqual([raw.kind, raw.gk, raw.act, raw.every, raw.everyU, raw.gal, raw.last, raw.bought, raw.price, raw.warranty, raw.note, raw.added], ["gear", "rodi", undefined, 6, "mo", 50, "2026-06-20", "2025-01-02", 129.99, "2027-01-02", "5-stage", "2026-12-20"]);
  assert.ok(raw.id && raw.updated && raw.v === 1, "stamped for the sync");
  assert.strictEqual(card._model().supplies.length, 0, "not a supply");
  assert.ok(R.querySelector(".onbempty") && /No Supplies Tracked Yet/.test(R.textContent), "Supplies still empty");
  const sect = [...R.querySelectorAll(".sect2")].map(b.txt);
  assert.ok(sect.findIndex((x) => /^Supplies/.test(x)) < sect.findIndex((x) => /^Room Equipment/.test(x)), `the section, after Supplies: ${sect.join(" | ")}`);
  // the row: every, due (6 months after Jun 20 = today), last, gallons, warranty
  let row = R.querySelector(".rgrow");
  assert.ok(row, "listed");
  assert.strictEqual(b.txt(row.querySelector(".supinfo")), "RO/DI CartridgesDue TodayReplaced 183d Ago · Every 6 Months Or 50 gal · 0 Of 50 gal Used · Warranty Until Jan 2, 2027"); // (R7 #27: due first)
  assert.strictEqual(b.txt(row.querySelector("[data-rgdone]")), "✓ Replaced");
  assert.ok(row.querySelector(".supinfo .warnc"), "due shows as a warning");
  // a second piece with the same name is refused
  R.getElementById("rgadd").click(); await b.tick(40);
  set("rg_name", "ro/di cartridges"); R.getElementById("rgsave").click(); await b.tick(30);
  assert.strictEqual(b.last().message, "⚠️ ro/di cartridges is already in Room Equipment");
  Object.assign(s, { modal: null }); await b.draw();

  // ---- Today: due now, opens its sheet; ✓ Replaced Today with Undo ----
  card.appTab("today"); await b.draw();
  let t = card._appToday();
  let r = t.due.find((x) => x.room);
  assert.ok(r, JSON.stringify(t.due));
  assert.deepStrictEqual([r.title, r.sub, r.kind, r.open], ["Replace RO/DI Cartridges", "Room Equipment", "gear", "room"]);
  const trow = R.querySelector(`[data-todayopen="${r.key}"]`); assert.ok(trow, "a Today row");
  trow.click(); await b.tick(50);
  assert.strictEqual(s.modal, "roomgear"); assert.strictEqual(b.txt(R.getElementById("mtitle")), "Edit RO/DI Cartridges");
  assert.strictEqual(b.txt(R.getElementById("rg_do")), "✓ Replaced Today");
  R.getElementById("rg_do").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Replaced: RO/DI Cartridges · Next Jun 20, 2027");
  assert.strictEqual(s.modal, null);
  let x = b.raw("RO/DI Cartridges");
  assert.strictEqual(x.last, "2026-12-20"); assert.deepStrictEqual(x.done, [{ date: "2026-12-20", act: "Replaced", gal: 0 }]);
  t = card._appToday();
  assert.ok(!t.due.some((y) => y.room), "no longer due");
  assert.ok(t.done.some((y) => y.title === "Replaced RO/DI Cartridges" && y.sub === "Room Equipment"), JSON.stringify(t.done));
  await b.undo();
  assert.strictEqual(b.last().message, "↩️ Undone: Replaced · RO/DI Cartridges");
  x = b.raw("RO/DI Cartridges"); assert.strictEqual(x.last, "2026-06-20"); assert.strictEqual(x.done, undefined, "Undo puts it back as it was");

  // ---- gallons: Water Changes (percent of the tank's 40 gal) and Top Offs logged since Last Done ----
  const it = card._items("todo.fish_supplies").find((y) => y.summary === "RO/DI Cartridges");
  await card._rgWrite(it.uid, { last: "2026-12-18", every: 0, everyU: null }); await b.tick(40);
  await b.log("Reef 40", { type: "wc", pct: 25, date: "2026-12-17" }); // before Last Done: not counted
  await b.log("Reef 40", { type: "wc", pct: 50, date: "2026-12-19" }); // 20 gal
  await b.log("Reef 40", { type: "topoff", date: "2026-12-20", extra: { gal: 15 } });
  let g = card._rgList()[0], st = card._rgState(g);
  assert.deepStrictEqual([st.galUsed, st.galLeft, st.due, st.next], [35, 15, false, null]);
  assert.ok(!card._appToday().due.some((y) => y.room));
  await b.log("Reef 40", { type: "wc", pct: 50, date: "2026-12-20" });
  st = card._rgState(card._rgList()[0]);
  assert.deepStrictEqual([st.galUsed, st.due, st.galDue], [55, true, true]);
  card.appTab("tanks"); await b.draw();
  assert.ok(/^RO\/DI CartridgesDue Now: Gallons Reached.*Every 50 gal/.test(b.txt(R.querySelector(".rgrow"))), b.txt(R.querySelector(".rgrow")));
  // the row's ✓ logs it too, and the gallons it had used go into its history
  await b.tick(1600); // (a second tap within 1.5 s is the same tap)
  R.querySelector("[data-rgdone]").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Replaced: RO/DI Cartridges · Next After 50 gal");
  assert.deepStrictEqual(b.raw("RO/DI Cartridges").done[0], { date: "2026-12-20", act: "Replaced", gal: 55 });

  // ---- Upcoming: a battery test every 2 weeks, last done 11 days ago, comes due in 3 days ----
  await b.addSup("Air Pump Battery", { kind: "gear", gk: "ups", every: 2, everyU: "w", last: "2026-12-09", added: "2026-12-01" });
  t = card._appToday();
  const up = t.upcoming.find((y) => y.rows.some((z) => z.room));
  assert.ok(up && up.date === "2026-12-23", JSON.stringify(t.upcoming));
  assert.strictEqual(up.rows.find((z) => z.room).title, "Check Air Pump Battery");
  assert.ok(!card._model().supplies.length, "still no supplies");
  // months: Jan 31 + 1 month is Feb 28
  assert.strictEqual(card._rgState({ every: 1, everyU: "mo", last: "2027-01-31" }, "2027-01-31").next, "2027-02-28");

  // ---- the backup file holds it as it is (a supplies record), so a restore brings it back ----
  const FishStore = require(path.join(__dirname, "../app/www/store.js"));
  const doc = card._exportData("backup");
  const p = FishStore.parseBackup(doc.text || doc);
  assert.ok(p.ok !== false, JSON.stringify(p).slice(0, 200));
  const back = (p.lists || p).supplies.find((y) => y.summary === "RO/DI Cartridges");
  assert.ok(back && JSON.parse(back.description).kind === "gear", "in the backup");

  // ---- Delete: two taps, then a deletion marker ----
  card._rgOpen(card._rgList().find((y) => y.name === "Air Pump Battery").uid); await b.tick(40);
  R.getElementById("rgdel").click(); await b.tick(20);
  assert.strictEqual(b.txt(R.getElementById("rgdel")), "Tap Again To Delete");
  await b.tick(400); R.getElementById("rgdel").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "🗑️ Deleted: Air Pump Battery");
  assert.ok(!card._items("todo.fish_supplies").some((y) => y.summary === "Air Pump Battery"));
  assert.ok(card._items("todo.fish_deleted").some((y) => JSON.parse(y.description).list === "supplies" && /Air Pump Battery/.test(JSON.parse(y.description).summary || "")), "deletion marker");
  console.log("test2080 ok: Room Equipment");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
