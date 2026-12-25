// Siphon flow after batch 4 (test2440): new features stay out of the way until they matter.
// - Seasonal Schedules: on a tank's Overview only for a pond / outdoor tub (or once a rule is set); other tanks have it in
//   the tank's ⋮ menu. The dashboard is unchanged (no link until a rule is set).
// - Automatic Doses: with no pump line, one quiet link on a tank with Regular Doses or a dose logged from a bottle (no
//   section heading); other tanks have it in ⋮. A tank with pump lines keeps its section.
// - Today: open Health cases come before Done Today; the Log sheet's Loss tile has its own icon (not Health's).
// - Away Dates: a Whole Room trip covers Room Equipment too (Sitter, never Overdue).
const assert = require("assert");
const path = require("path");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  await b.tank("Living Room 40", { wcDays: 7, feedDays: 1, started: "2026-01-01" });
  await b.tank("Patio Pond", { wcDays: 14, feedDays: 1, started: "2026-01-01" });
  const page = async (name, menu) => { b.s.open = b.tankUid(name); b.s.appMenu = menu ? "tank" : null; await b.draw(); };
  // Seasonal Schedules
  await page("Living Room 40");
  assert.ok(!b.R.querySelector(".tpanel [data-seopen]"), "an indoor tank's Overview has no Seasonal Schedules link");
  await page("Living Room 40", true);
  const se = b.R.querySelector(".amenu [data-seopen]");
  assert.ok(se && /Seasonal Schedules/.test(b.txt(se)), "it's in the tank's ⋮ menu");
  se.click(); await b.tick(); assert.strictEqual(b.s.modal, "seasons", "the menu item opens the screen");
  b.s.modal = null;
  await page("Patio Pond");
  assert.ok(b.R.querySelector(".tpanel [data-seopen]"), "a pond keeps the link on its Overview");
  await page("Patio Pond", true);
  assert.ok(!b.R.querySelector(".amenu [data-seopen]"), "and not twice (⋮)");
  // Automatic Doses
  await page("Living Room 40");
  assert.ok(!b.R.querySelector("[data-adopen]"), "no pump link on a tank that doses nothing");
  await page("Living Room 40", true);
  assert.ok(b.R.querySelector(".amenu [data-adopen]"), "⋮ has Automatic Doses");
  await b.addSup("Easy Green", { qty: 1, unit: "bottles", size: 500, sizeU: "mL", ml0: 500, mlAt: new Date("2026-12-10T09:00:00").getTime(), mlDay: "2026-12-10" });
  await b.log("Living Room 40", { type: "dose", what: "Easy Green", date: "2026-12-19", extra: { amount: 2, unit: "mL" } });
  await page("Living Room 40");
  const ad = b.R.querySelector(".tpanel [data-adopen]");
  assert.ok(ad && /Dosing Pump\? Set Up Automatic Doses$/.test(b.txt(ad)), b.txt(ad));
  assert.ok(!/<h\d[^>]*>[^<]*Automatic Doses/.test(b.R.querySelector(".tpanel").innerHTML) && ![...b.R.querySelectorAll(".tpanel .sect, .tpanel h2, .tpanel h3")].some((h) => /Automatic Doses/.test(h.textContent)), "no section heading while there's no pump line");
  await page("Living Room 40", true);
  assert.ok(!b.R.querySelector(".amenu [data-adopen]"), "not twice (⋮)");
  await b.call("fish_tank_update", { tank: "Living Room 40", changes: { autoDoses: [{ id: "a1", sid: "a1", what: "Easy Green", ml: 2, per: 1, from: "2026-12-18" }] } });
  await page("Living Room 40");
  assert.ok(/Change Automatic Doses/.test(b.txt(b.R.querySelector(".tpanel [data-adopen]"))), "with a pump line: its section and Change");
  // Track Cycling (⋮): a new tank, or one whose tests read ammonia lately; not a long-settled one
  if (!b.card._cycOn && b.w.eval) b.w.eval(require("fs").readFileSync(path.join(__dirname, "../app/www/cycling.js"), "utf8"));
  if (b.card._cycOn) {
    const m = () => b.card._model().tanks.find((t) => t.name === "Living Room 40");
    assert.ok(!b.card._cycOn(m()), "started a year ago, clean tests: no Track Cycling");
    await b.log("Living Room 40", { type: "test", date: "2026-12-19", extra: { p_nh3: 0.5 } });
    assert.ok(b.card._cycOn(m()), "ammonia this week: Track Cycling");
  } else console.log("test2440: (cycling.js not loaded in this rig; Track Cycling checked in the browser sweep)");
  // the Log sheet: Loss and Health look different
  const APP = b.w.ARC.APP;
  assert.notStrictEqual(APP.KIND_ICON.loss, APP.KIND_ICON.health, "Loss has its own icon");
  assert.ok(APP.PATHS[APP.KIND_ICON.loss], "and it exists");
  // Today: Health before Done Today
  await b.log("Living Room 40", { type: "feed", date: "2026-12-20" });
  await b.log("Living Room 40", { type: "health", what: "Neons", date: "2026-12-18", extra: { id: "h1", symptoms: ["Clamped Fins"] } });
  b.s.open = null; b.s.appMenu = null;
  const html = APP.todayHtml(b.card);
  const hi = html.indexOf('id="thealth"'), di = html.indexOf('id="tdone"');
  assert.ok(hi > 0 && di > 0 && hi < di, `Health (${hi}) comes before Done Today (${di})`);
  // Away Dates: a Whole Room trip covers Room Equipment
  require(path.join(__dirname, "../app/www/away.js"));
  const A = b.w.ARC.AWAY || global.ARC && global.ARC.AWAY;
  const fake = { _model: () => ({ awayAll: [{ id: "r", room: true, tanks: [], from: "2026-12-01", to: "2027-01-30" }], tanks: [] }) };
  const rows = A.rowsWithout(fake, [{ key: "room|g1", tank: "rg:g1", room: "g1", kind: "gear", title: "Replace RO/DI Cartridges", sub: "Room Equipment", late: 19 }]);
  assert.ok(rows.length === 1 && rows[0].late === 0 && rows[0].sitter, JSON.stringify(rows));
  const fake2 = { _model: () => ({ awayAll: [{ id: "t", room: false, tanks: ["x"], from: "2026-12-01", to: "2027-01-30" }], tanks: [] }) };
  assert.strictEqual(A.rowsWithout(fake2, [{ tank: "rg:g1", room: "g1", late: 19 }])[0].late, 19, "a trip for chosen tanks doesn't");
  console.log("test2440 ok: Siphon flow after batch 4");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
