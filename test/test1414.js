// Supplies running out (test1414): CO2. A CO2 piece's Refilled dates (its ✓ Refilled button, GEAR_ACTS) forecast the next
// refill from the average gap: the tank's Equipment line says "Next Refill Around … · Usually Lasts …" (none with one refill;
// ✓ Checked doesn't count). A CO2 cylinder supply (Bottle Size in lb) shows the same on Supplies, its 🔄 Refilled logs the
// piece's Refilled entry (Undo removes it); one with no CO2 piece to go by keeps its own refill dates (with Undo).
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00" });
  const { R, s, card } = b;
  await b.tank("Black Rose", { group: "Fish", size: "40 gal", wcDays: 7, equipmentList: [{ name: "CO2 Cylinder", kind: "co2" }, { name: "Canister", kind: "canister" }] });
  const refill = (date, act = "Refilled") => b.log("Black Rose", { type: "filter", what: "CO2 Cylinder", date, extra: { act } });
  const gearLine = async () => { s.open = b.tankUid("Black Rose"); await b.draw(); const g = [...R.querySelectorAll(".kv.gear")].find((x) => /CO2 Cylinder/.test(x.textContent)); return b.txt(g); };
  await refill("2026-10-01");
  await refill("2026-10-20", "Checked");
  assert.ok(!/Next Refill/.test(await gearLine()), "one refill: no forecast");
  await refill("2026-11-19");
  assert.ok(/Next Refill Around Jan 7 · Last One Lasted 7 Weeks/.test(await gearLine()), await gearLine());
  assert.ok(!/Next Refill/.test(b.txt([...R.querySelectorAll(".kv.gear")].find((x) => /Canister/.test(x.textContent)))), "only CO2 pieces");

  // a CO2 cylinder supply, added with its size in lb
  s.open = null; s.modal = "supply"; s.supEdit = null; await b.draw();
  const set = (id, v) => { const el = R.getElementById(id); el.value = v; el.dispatchEvent(new b.w.Event("change")); };
  set("sp_name", "CO2 Cylinder"); set("sp_size", "5"); set("sp_sizeu", "lb");
  assert.ok(R.querySelector("label[data-liq]").hidden, "no mL Left for a cylinder");
  R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Added CO2 Cylinder");
  await b.draw();
  const info = () => { const r = [...R.querySelectorAll(".suprow")].find((y) => /CO2 Cylinder/.test(y.textContent)); return r.querySelector(".supinfo").innerHTML.replace(/<br>/g, " | ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(); };
  let x = b.sup("CO2 Cylinder");
  assert.ok(x.co2 && x.co2Gear.length === 1 && x.cf, JSON.stringify(x));
  assert.strictEqual(info(), "CO2 Cylinder | 5 lb · Next Refill Around Jan 7 · Last One Lasted 7 Weeks");
  // 🔄 Refilled: the piece's Refilled entry, with Undo
  [...R.querySelectorAll("[data-suprefill]")][0].click(); await b.tick(150);
  assert.strictEqual(b.last().message, "✓ Refilled CO2 Cylinder · Black Rose"); assert.ok(b.last().action, "with Undo");
  x = b.sup("CO2 Cylinder");
  assert.deepStrictEqual([x.cf.last, x.cf.avg, x.cf.n, x.cf.next], ["2026-12-20", 40, 2, "2027-01-29"]); // gaps 49 and 31
  await b.draw();
  assert.strictEqual(info(), "CO2 Cylinder | 5 lb · Next Refill Around Jan 29 · Usually Lasts 6 Weeks");
  assert.ok(/Refilled Today/.test(await gearLine()), "the tank's Equipment line has it too");
  await b.undo();
  assert.ok(/^↩️ Undone/.test(b.last().message), b.last().message);
  assert.strictEqual(b.sup("CO2 Cylinder").cf.next, "2027-01-07", "Undo takes the refill back out");
  // running low: within its Running Low Under (14 days default) of the next refill
  assert.strictEqual(b.sup("CO2 Cylinder").cf.days, 18); assert.ok(!b.sup("CO2 Cylinder").runLow, "18 days out: not low at 14");
  const it = card._items("todo.fish_supplies").find((y) => y.summary === "CO2 Cylinder");
  await card._supWrite(it.uid, { lowDays: 21 }); await b.tick(40);
  assert.ok(b.sup("CO2 Cylinder").runLow, "under its own 21 days");

  // a cylinder with no CO2 piece to go by (two pieces, neither named in it): its own refill dates, with Undo
  await b.tank("Shrimp Rack", { group: "Shrimp", size: "10 gal", wcDays: 0, equipmentList: [{ name: "Paintball Tank", kind: "co2" }] });
  await b.addSup("Spare Tank", { size: 2.5, sizeU: "lb", refills: ["2026-10-10", "2026-11-14"] });
  x = b.sup("Spare Tank");
  assert.strictEqual(x.co2Gear.length, 0, "two CO2 pieces, neither named: none linked");
  assert.deepStrictEqual([x.cf.avg, x.cf.next], [35, "2026-12-19"]);
  await b.draw();
  assert.ok(/Refill Was Due Around Dec 19/.test(b.txt([...R.querySelectorAll(".suprow")].find((y) => /Spare Tank/.test(y.textContent)))));
  card._lastTap = null;
  R.querySelector(`[data-suprefill="${x.uid}"]`).click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Refilled Spare Tank");
  assert.deepStrictEqual(b.raw("Spare Tank").refills, ["2026-10-10", "2026-11-14", "2026-12-20"]);
  assert.strictEqual(b.sup("Spare Tank").cf.next, "2027-01-25"); // gaps 35, 36 → 36 (rounded 35.5)
  // a second tap the same day is refused
  card._lastTap = null; await b.draw();
  R.querySelector(`[data-suprefill="${x.uid}"]`).click(); await b.tick(120);
  assert.strictEqual(b.last().message, "⚠️ Spare Tank Already Refilled Today");
  // Undo (of the first) takes the date back out
  const u = b.toasts.filter((t) => t.message === "✅ Refilled Spare Tank").pop(); await u.action.action(); await b.tick(80);
  assert.strictEqual(b.last().message, "↩️ Undone: Refilled Spare Tank");
  assert.deepStrictEqual(b.raw("Spare Tank").refills, ["2026-10-10", "2026-11-14"]);
  // named in it: "Paintball" links the piece of that name
  await b.addSup("Paintball Tank Spare", { size: 20, sizeU: "lb" });
  assert.strictEqual(b.sup("Paintball Tank Spare").co2Gear.map((g) => g.name).join(), "Paintball Tank");
  console.log("test1414 ok: CO2 refill forecast");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
