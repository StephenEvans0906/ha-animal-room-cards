// Automatic Doses (test2060): the pure counting in window.ARC.AUTODOSE and a pump line set up on a tank counting off a
// bottle's mL Left and its forecast, with manual doses on top; a change and a pause only change the days after; Undo.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  const A = b.w.ARC.AUTODOSE, T = "2026-12-20";
  // pure: every day from the start to today; weekdays only; ended versions; at most 48 a day
  const x = { id: "a", sid: "a", what: "Easy Green", ml: 2, per: 1, from: "2026-12-14" };
  assert.strictEqual(A.days(A.clean(x), T).length, 7, "Dec 14-20 is 7 days (today counts)");
  assert.strictEqual(A.days(A.clean({ ...x, wd: [1, 3, 5] }), T).length, 3, "Mon, Wed, Fri: Dec 14, 16, 18");
  assert.strictEqual(A.days(A.clean({ ...x, to: "2026-12-16" }), T).length, 3, "ended Dec 16");
  assert.strictEqual(A.days(A.clean({ ...x, from: "2026-12-25" }), T).length, 0, "starts later: none yet");
  assert.strictEqual(A.clean({ ...x, per: 49 }), null); assert.strictEqual(A.clean({ ...x, ml: 0 }), null); assert.strictEqual(A.clean({ ...x, from: "nope" }), null);
  assert.strictEqual(A.clean({ ...x, wd: [0, 1, 2, 3, 4, 5, 6] }).wd, null, "all 7 days is every day");
  const t = { autoDoses: [{ ...x, per: 2 }] };
  const u = A.uses(t, T); assert.strictEqual(u.length, 7); assert.strictEqual(u[0].amount, 4); assert.strictEqual(u[0].unit, "mL");
  assert.strictEqual(A.doseTxt(A.clean({ ...x, per: 2 })), "2 mL × 2 A Day"); assert.strictEqual(A.daysTxt(A.clean({ ...x, wd: [1, 3] })), "Mon, Wed");
  assert.ok(Math.abs(A.perDay(A.clean({ ...x, wd: [1, 3, 5], ml: 7 })) - 3) < 1e-9, "7 mL 3 days a week = 3 mL a day");
  // lines: the newest version of each line; gone ones left out
  const lines = A.lines({ autoDoses: [{ ...x, to: "2026-12-17" }, { ...x, id: "b", ml: 3, from: "2026-12-18" }, { id: "c", sid: "c", what: "Old", ml: 1, per: 1, from: "2026-11-01", to: "2026-11-30", gone: true }] });
  assert.strictEqual(JSON.stringify(lines.map((y) => [y.id, y.ml])), JSON.stringify([["b", 3]]));

  // on a tank: a 500 mL bottle set Dec 10 (mL Left 500); a pump line from Dec 14, 2 mL twice a day
  await b.tank("Reef 25", { wcDays: 7 });
  await b.addSup("Easy Green", { qty: 1, unit: "bottles", size: 500, sizeU: "mL", ml0: 500, mlAt: new Date("2026-12-10T09:00:00").getTime(), mlDay: "2026-12-10" });
  b.s.open = b.tankUid("Reef 25"); await b.draw();
  // (no dose logged from the bottle on this tank yet: not on the Overview, but in the tank's ⋮ menu; test2440)
  assert.ok(!b.R.querySelector("[data-adopen]"), "not on the Overview before a dose from a bottle");
  b.s.appMenu = "tank"; await b.draw();
  assert.ok(/Automatic Doses/.test(b.txt(b.R.querySelector(".amenu [data-adopen]"))), "the tank's ⋮ menu offers it");
  b.R.querySelector(".amenu [data-adopen]").click(); await b.tick();
  assert.strictEqual(b.s.modal, "autodose");
  b.R.getElementById("adnew").click(); await b.tick();
  const set = (id, v) => { b.R.getElementById(id).value = v; };
  set("ad_what", "easy green"); set("ad_ml", "2"); set("ad_per", "2"); set("ad_from", "2026-12-14");
  b.R.getElementById("adsave").click(); await b.tick(120);
  assert.ok(/^✅ Added Automatic Dose: Easy Green · 2 mL × 2 A Day · Every Day/.test(b.last().message), b.last().message);
  assert.ok(b.last().action, "Undo");
  let m = b.sup("Easy Green");
  assert.strictEqual(m.mlLeft, 500 - 7 * 4, "7 days × 4 mL counted (Dec 14-20)");
  assert.ok(m.fc && Math.abs(m.fc.perDay - 4) < 1e-9, "the forecast runs at 4 mL a day");
  assert.ok(m.auto && m.auto.perDay === 4);
  // a manual dose adds on top
  await b.dose("Reef 25", "Easy Green", 5, "mL");
  m = b.sup("Easy Green"); assert.strictEqual(m.mlLeft, 500 - 28 - 5);
  // the Supplies row says it's on a pump
  b.s.open = null; b.s.modal = null; b.s.appGroup = "supplies"; await b.draw(); // (Tanks → Supplies chip, D8 #5)
  assert.ok(/⚙️ Auto 4 mL A Day/.test(b.txt(b.R.querySelector(".suplist"))), b.txt(b.R.querySelector(".suplist")));
  // a change counts from today: the old version ends yesterday
  b.s.open = b.tankUid("Reef 25"); b.s.modal = "autodose"; await b.draw();
  b.R.querySelector("[data-adedit]").click(); await b.tick();
  set("ad_ml", "3"); b.R.getElementById("adsave").click(); await b.tick(120);
  assert.ok(/^✅ Changed Automatic Dose: Easy Green · 3 mL × 2 A Day/.test(b.last().message), b.last().message);
  m = b.sup("Easy Green"); assert.strictEqual(m.mlLeft, 500 - 6 * 4 - 6 - 5, "Dec 14-19 at 4 mL, today at 6 mL, plus the manual 5");
  const raw = JSON.parse(b.card._items("todo.fish_tanks")[0].description).autoDoses;
  assert.strictEqual(raw.length, 2); assert.strictEqual(raw[0].to, "2026-12-19"); assert.strictEqual(raw[1].from, T); assert.strictEqual(raw[1].sid, raw[0].sid);
  // Undo puts the old line back
  await b.undo();
  assert.ok(/Undone: Automatic Doses Back/.test(b.last().message), b.last().message);
  m = b.sup("Easy Green"); assert.strictEqual(m.mlLeft, 500 - 28 - 5);
  // pause: today and later don't count
  b.R.querySelector("[data-adpause]").click(); await b.tick(120);
  assert.ok(/^⏸️ Paused: Easy Green/.test(b.last().message), b.last().message);
  m = b.sup("Easy Green"); assert.strictEqual(m.mlLeft, 500 - 24 - 5, "Dec 14-19 only");
  assert.ok(/Paused/.test(b.txt(b.R.querySelector(".sxrow"))));
  b.R.querySelector("[data-adpause]").click(); await b.tick(120);
  assert.ok(/^▶️ Resumed: Easy Green · Counting From Today/.test(b.last().message), b.last().message);
  m = b.sup("Easy Green"); assert.strictEqual(m.mlLeft, 500 - 28 - 5);
  // remove (two taps): doses before today still count
  b.R.querySelector("[data-adrm]").click(); await b.tick(10);
  assert.strictEqual(b.txt(b.R.querySelector("[data-adrm]")), "Tap Again To Remove");
  await new Promise((r) => setTimeout(r, 700));
  b.R.querySelector("[data-adrm]").click(); await b.tick(120);
  assert.ok(/^🗑️ Removed: Easy Green · Doses Before Today Still Count/.test(b.last().message), b.last().message);
  m = b.sup("Easy Green"); assert.strictEqual(m.mlLeft, 500 - 24 - 5);
  assert.ok(/No Pump Lines Yet/.test(b.txt(b.R.querySelector(".modal"))));
  // refused: no product, no mL, no day
  b.R.getElementById("adnew").click(); await b.tick();
  b.R.getElementById("adsave").click(); await b.tick();
  assert.strictEqual(b.last().message, "⚠️ Name The Product The Pump Doses");
  set("ad_what", "Prime"); b.R.getElementById("adsave").click(); await b.tick();
  assert.strictEqual(b.last().message, "⚠️ Enter The mL Per Dose");
  set("ad_ml", "1"); b.R.querySelectorAll("[data-adwd]").forEach((el) => el.click()); b.R.getElementById("adsave").click(); await b.tick();
  assert.strictEqual(b.last().message, "⚠️ Pick At Least One Day");
  // ✕ on a typed form asks once, then goes back to the list; ✕ on the list goes back to the tank
  b.R.getElementById("close").click(); await b.tick();
  assert.ok(b.s.adEdit, "the typing isn't thrown away by one tap");
  await new Promise((r) => setTimeout(r, 700));
  b.R.getElementById("close").click(); await b.tick();
  assert.strictEqual(b.s.modal, "autodose"); assert.ok(!b.s.adEdit);
  b.R.getElementById("close").click(); await b.tick();
  assert.strictEqual(b.s.modal, null); assert.strictEqual(b.s.open, b.tankUid("Reef 25"));
  console.log("test2060 ok: automatic doses");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
