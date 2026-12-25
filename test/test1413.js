// Supplies running out (test1413): count supplies (root tabs, dry fert caps) keep using counts. A Dose naming one, in its
// unit (or with no unit when it counts single things), comes off On Hand; mL never does; Undo puts it back; − / + and a
// Purchase's Add To Supplies work from the count as shown; an older supply (saved before this) is left as it was until its
// count is next changed; the forecast works for counts too.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00" });
  const { R, s, card } = b;
  await b.tank("Black Rose", { group: "Fish", size: "40 gal", wcDays: 7 });
  // past doses (before the supply was added): they count for the forecast, not for On Hand
  for (const d of ["2026-11-08", "2026-11-22", "2026-12-06"]) await b.dose("Black Rose", "Root Tabs", 2, "tablets", d);
  await b.draw();
  R.getElementById("supadd").click(); await b.tick();
  const set = (id, v) => { const el = R.getElementById(id); el.value = v; el.dispatchEvent(new b.w.Event("change")); };
  set("sp_name", "Root Tabs"); set("sp_qty", "20"); set("sp_unit", "tabs");
  R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Added Root Tabs");
  let x = b.sup("Root Tabs");
  assert.strictEqual(x.qty, 20, "doses before it was added don't come off");
  // 2 tabs over 14 days a dose: 1/7 a day; 20 tabs last 140 days
  assert.ok(x.fc && Math.abs(x.fc.perDay - 1 / 7) < 1e-9, JSON.stringify(x.fc));
  await b.draw();
  const info = () => { const r = [...R.querySelectorAll(".suprow")].find((y) => /Root Tabs/.test(y.textContent)); return r.querySelector(".supinfo").innerHTML.replace(/<br>/g, " | ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(); };
  assert.strictEqual(info(), "Root Tabs | 20 tabs | About 5 Months Left · Runs Out Around May 9");
  assert.ok(!R.querySelector("[data-supnew]"), "no New Bottle for a count");

  // the Log form: 2 tablets off, the toast says what's left; Undo puts them back
  s.open = b.tankUid("Black Rose"); s.ev = "dose"; await b.draw();
  R.getElementById("f_what").value = "Root Tabs"; R.getElementById("f_amount").value = "2"; R.getElementById("f_unit").value = "tablets";
  R.getElementById("logbtn").click(); await b.tick(150); card._lastTap = null;
  assert.ok(/✅ Logged: .*Root Tabs.* · Root Tabs: 18 tabs Left$/.test(b.last().message), b.last().message);
  assert.strictEqual(b.sup("Root Tabs").qty, 18);
  await b.undo();
  assert.strictEqual(b.sup("Root Tabs").qty, 20, "Undo puts them back");
  // no amount, no unit: one tab; mL: not a tab
  await b.dose("Black Rose", "Root Tabs");
  assert.strictEqual(b.sup("Root Tabs").qty, 19);
  await b.dose("Black Rose", "Root Tabs", 5, "mL");
  assert.strictEqual(b.sup("Root Tabs").qty, 19, "mL never comes off a count");

  // − / + start from the count as shown, and later doses still come off
  s.open = null; await b.draw();
  R.querySelector(`[data-supdec="${b.sup("Root Tabs").uid}"]`).click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Root Tabs: 18 tabs");
  assert.strictEqual(b.raw("Root Tabs").qty, 18);
  await b.tick(5); await b.dose("Black Rose", "Root Tabs", 3, "tabs");
  assert.strictEqual(b.sup("Root Tabs").qty, 15);
  // a Purchase with Add To Supplies: +10 from the 15 shown; its Undo takes the 10 back off
  Object.assign(s, { modal: "buy", bfor: "black-rose", bcat: "Supplies", bsup: false, bsupTouched: false }); await b.draw();
  set("bwhat", "Root Tabs"); set("bqty", "10"); set("bprice", "12");
  const box = R.getElementById("bsup"); assert.ok(box, "Add To Supplies offered");
  box.checked = true; box.dispatchEvent(new b.w.Event("change"));
  R.getElementById("bsave").click(); await b.tick(200);
  assert.ok(/Supplies \+10 \(Root Tabs\)$/.test(b.last().message), b.last().message);
  assert.strictEqual(b.sup("Root Tabs").qty, 25);
  await b.undo();
  assert.ok(/Supplies −10/.test(b.last().message), b.last().message);
  assert.strictEqual(b.sup("Root Tabs").qty, 15, "the purchase's Undo");
  s.modal = null;

  // an older supply (no count time saved): doses leave it as it was until its count is next changed
  await b.addSup("Excel Caps", { qty: 10, unit: "caps" });
  await b.dose("Black Rose", "Excel Caps", 1, "caps");
  assert.strictEqual(b.sup("Excel Caps").qty, 10, "older supplies: as before");
  await card._supBump(b.sup("Excel Caps").uid, 1); await b.tick(60);
  assert.strictEqual(b.sup("Excel Caps").qty, 11);
  await b.tick(5); await b.dose("Black Rose", "Excel Caps", 1, "caps");
  assert.strictEqual(b.sup("Excel Caps").qty, 10, "from its next change on, doses come off");
  // Edit Supply shows the count as the list does; saving it untouched changes nothing
  s.modal = "supply"; s.supEdit = b.sup("Root Tabs").uid; card._edBase = b.raw("Root Tabs").updated; await b.draw();
  assert.strictEqual(R.getElementById("sp_qty").value, "15");
  const before = JSON.stringify(b.raw("Root Tabs"));
  R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "No Changes");
  assert.strictEqual(JSON.stringify(b.raw("Root Tabs")), before);
  // typed: counts from now
  s.modal = "supply"; s.supEdit = b.sup("Root Tabs").uid; card._edBase = b.raw("Root Tabs").updated; await b.draw();
  set("sp_qty", "30"); R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.sup("Root Tabs").qty, 30);
  await b.tick(5); await b.dose("Black Rose", "Root Tabs", 2, "tabs");
  assert.strictEqual(b.sup("Root Tabs").qty, 28);
  console.log("test1413 ok: count supplies");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
