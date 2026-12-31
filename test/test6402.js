// Stocking Planner (test6402, Duet E2 #3): Turn Into Tank saves the phone's own day as the new tank's Added date, as Add
// Tank does: never the UTC day (tomorrow from 5 PM in Phoenix, yesterday on a morning in Sydney).
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/planner.js"];
const make = async (tz, now, want) => {
  process.env.TZ = tz;
  const h = await boot({ extra: EXTRA, pro: true, now });
  const type = async (sel, v, ev = "input") => { const el = h.R(sel); el.value = v; el.dispatchEvent(new h.w.Event(ev)); await h.tick(); };
  const r = await h.send("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish", volume: 40, livestock: [] } });
  assert.ok(r && r.ok !== false, JSON.stringify(r));
  await h.tick(150);
  await h.tap("#appmenu"); await h.tap("#plnopen"); await h.tap("#plnnew");
  await type("#plnname", "Nano Plan");
  await type("#plngal", "10", "change");
  await type("#plnq", "harlequin rasbora"); await h.tap('#plnres [data-plnadd="harlequin-rasbora"]');
  await h.tap("#plntank", 400);
  assert.strictEqual(h.toast(), "✅ Planned Tank Made: Nano Plan");
  const t = h.recs("tanks").find((x) => x.d.name === "Nano Plan").d;
  assert.strictEqual(t.added, want, `${tz} ${now}: ${t.added}`);
  assert.strictEqual(t.added, h.w.ARC.todayStr(), "the same day as the app's today");
};
(async () => {
  await make("America/Phoenix", "2026-12-31T20:00:00", "2026-12-31");
  await make("Australia/Sydney", "2027-01-01T08:00:00", "2027-01-01");
  await make("Europe/London", "2026-12-31T20:00:00", "2026-12-31");
  console.log("test6402 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
