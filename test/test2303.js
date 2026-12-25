// Room Equipment on the widget and phone reminders (test2303): a piece that is due joins widgetRows (the Today widget's
// rows and each reminder's tasks) as a tank's equipment does: "Replace RO/DI Cartridges" under "Room Equipment", kind
// gear, no Log It (its tap opens its sheet through widgetOpen("rg:<uid>")), and dueSchedule names it
// ("Replace RO/DI Cartridges · Room Equipment"). A later day has the pieces due by then. The app's Today shows each once.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  const { R, s, card } = b;
  await b.tank("Reef 40", { group: "Fish", volume: 40, volumeUnit: "gal" });
  const add = async (name, f) => {
    card._rgOpen(null); await b.tick(40);
    for (const [id, v] of Object.entries({ rg_name: name, ...f })) R.getElementById(id).value = v;
    R.getElementById("rgsave").click(); await b.tick(100);
    assert.strictEqual(b.last().message, `✅ Added ${name}`);
  };
  await add("RO/DI Cartridges", { rg_kind: "rodi", rg_act: "Replaced", rg_every: "6", rg_unit: "mo", rg_last: "2026-06-20" }); // due today
  await add("Air Pump", { rg_kind: "air", rg_act: "Checked", rg_every: "1", rg_unit: "mo", rg_last: "2026-11-23" }); // due Dec 23
  const ro = card._rgList().find((x) => x.name === "RO/DI Cartridges"), air = card._rgList().find((x) => x.name === "Air Pump");
  // today: the widget's rows
  let rows = card.widgetRows().filter((r) => r.key.startsWith("room|"));
  assert.strictEqual(rows.length, 1, JSON.stringify(rows));
  const r = rows[0];
  assert.deepStrictEqual([r.key, r.tank, r.kind, r.title, r.sub, r.late, r.open, !!r.log], [`room|${ro.uid}`, `rg:${ro.uid}`, "gear", "Replace RO/DI Cartridges", "Room Equipment", 0, "room", false]);
  assert.strictEqual(r.text, "Room Equipment · Replace RO/DI Cartridges");
  assert.deepStrictEqual([r.kindLabel, r.lateText, r.short], ["Gear", "Due Today", "Replace RO/DI Cartridges"]);
  // a later day: by then the Air Pump too (the cartridges stay due until done)
  rows = card.widgetRows("2026-12-23").filter((x) => x.key.startsWith("room|"));
  assert.deepStrictEqual([...rows.map((x) => x.title)].sort(), ["Check Air Pump", "Replace RO/DI Cartridges"]);
  assert.strictEqual(card.widgetRows("2026-12-22").filter((x) => x.key.startsWith("room|")).length, 1);
  // phone reminders: today's line names it; Dec 23 counts both
  const sch = card.dueSchedule(14);
  const d0 = sch.find((d) => d.date === "2026-12-20"), d3 = sch.find((d) => d.date === "2026-12-23");
  assert.ok(d0.named.includes("Replace RO/DI Cartridges · Room Equipment"), JSON.stringify(d0));
  assert.ok(/1 Room Equipment Due/.test(d0.text), d0.text);
  assert.ok(d3.named.includes("Room Equipment Due: Replace RO/DI Cartridges, Check Air Pump"), JSON.stringify(d3.named));
  // the widget's (or a reminder's) tap opens its sheet
  assert.strictEqual(card.widgetOpen(`rg:${ro.uid}`, "room"), true);
  await b.tick(40);
  assert.strictEqual(s.modal, "roomgear"); assert.strictEqual(b.txt(R.getElementById("mtitle")), "Edit RO/DI Cartridges");
  assert.strictEqual(card.widgetOpen("rg:gone", "room"), false, "a piece deleted since: nothing opens");
  Object.assign(s, { modal: null, rgEdit: null }); await b.draw();
  // the app's Today: once in Due, the Air Pump once under Dec 23
  const t = card._appToday();
  assert.strictEqual(t.due.filter((x) => x.room === ro.uid).length, 1);
  const up = JSON.parse(JSON.stringify(t.upcoming.flatMap((u) => u.rows.filter((x) => x.room).map((x) => [u.date, x.title]))));
  assert.deepStrictEqual(up, [["2026-12-23", "Check Air Pump"]]);
  // done: off the widget and today's reminder
  card._rgDone(ro.uid); await b.tick(120);
  assert.ok(!card.widgetRows().some((x) => x.key.startsWith("room|")), "done: no longer due");
  assert.ok(!(card.dueSchedule(14).find((d) => d.date === "2026-12-20") || { named: [] }).named.some((x) => /Room Equipment/.test(x)));
  console.log("test2303 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
