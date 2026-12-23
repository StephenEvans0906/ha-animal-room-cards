// Reptile R9: Supplies (todo.reptile_supplies: On Hand / Low / Expires, Used and Bought with Undo), feeder orders
// (Not Arrived Yet → Arrived: the freezer count goes up then / Cancelled: the payment stays), medication courses (day N
// of M, Dose Given, finished), quarantine with Quarantine Done, moves (the enclosure follows), breeding hidden until used.
const assert = require("assert");
const R = require("./reptile-rig.js");
const fzCount = (h, id) => h.card._model().fz.find((f) => f.id === id);
(async () => {
  const seed = R.SEED();
  seed["todo.reptile_supplies"] = [
    { uid: "p1", summary: "Calcium Powder", description: { id: "sp1", qty: 1, low: 1, unit: "Tubs" } },
    { uid: "p2", summary: "Coco Fiber", description: { id: "sp2", qty: 4, expires: "2027-01-05" } },
  ];
  const h = R.make(seed); await h.ready();
  // ---- supplies
  assert.ok(/1 Supply Low/.test(h.text()) && /1 Supply Expiring/.test(h.text()), "header: " + h.text().slice(0, 300));
  assert.ok(/📦 Supplies/.test(h.text()) && /Calcium Powder/.test(h.text()), "Supplies section once there are any");
  await h.click("#supopen");
  await h.click("[data-supuse='p1']");
  assert.strictEqual(JSON.parse(h.data["todo.reptile_supplies"][0].description).qty, 0);
  assert.ok(/Used 1 Calcium Powder · 0 Left · Low/.test(h.last()) && h.lastT().action, h.last());
  await h.lastT().action.action(); await h.tick();
  assert.strictEqual(JSON.parse(h.data["todo.reptile_supplies"][0].description).qty, 1, "Undo of Used");
  h.set("supn_p2", "-2"); await h.click("[data-supbuy='p2']"); assert.ok(/Can't Be Negative/.test(h.last()));
  h.set("supn_p2", "2"); await h.click("[data-supbuy='p2']");
  assert.strictEqual(JSON.parse(h.data["todo.reptile_supplies"][1].description).qty, 6, "Bought 2");
  // add one (capitalized, duplicate refused); the form is guarded
  await h.click("#supadd"); h.set("sup_name", "calcium powder"); await h.click("#supsave"); assert.ok(/Already On The List/.test(h.last()));
  h.set("sup_name", "repti carpet"); h.set("sup_qty", "2"); await h.click("#close");
  assert.ok(h.$("sup_name"), "✕ with typed text asks first");
  await h.click("#supsave");
  const added = h.data["todo.reptile_supplies"].find((x) => x.summary === "Repti Carpet");
  assert.ok(added && JSON.parse(added.description).qty === 2 && JSON.parse(added.description).updated, "added, stamped");
  await h.click("#close");

  // ---- online feeder orders
  await h.click("#fzopen"); h.set("fzitem", "weanedrat"); h.set("fzqty", "25"); h.set("fzprice", "60"); h.$("fzorder").checked = true;
  await h.click("#fzbuy");
  const ord = h.logs().pop();
  assert.strictEqual(ord.order, "open"); assert.ok(/On Order/.test(h.last()), h.last());
  assert.strictEqual(fzCount(h, "weanedrat").count, 20, "an open order doesn't count");
  assert.strictEqual(fzCount(h, "weanedrat").onOrder, 25);
  assert.ok(/On Order: 25/.test(h.text()));
  // money still counts it on the order date
  assert.ok(h.card._model().spend.moneySpends.some((e) => e.item._d.id === ord.id && e.price === 60));
  await h.click("#fzopen"); await h.click(`[data-arrived='${ord._uid}']`);
  assert.strictEqual(fzCount(h, "weanedrat").count, 45, "arrived: counted");
  assert.ok(/Arrived: 25 Weaned Rat/.test(h.last()) && h.lastT().action, h.last());
  await h.lastT().action.action(); await h.tick();
  assert.strictEqual(fzCount(h, "weanedrat").count, 20, "Undo: on order again");
  await h.click("#fzopen"); await h.click(`[data-ocancel='${ord._uid}']`); await h.click(`[data-ocancel='${ord._uid}']`);
  assert.strictEqual(h.logs().find((l) => l.id === ord.id).order, "cancelled");
  assert.strictEqual(fzCount(h, "weanedrat").count, 20, "cancelled: never counted");
  await h.click("#close");

  // ---- medication course
  await h.click("[data-open='a3']");
  h.set("ev", "med"); await h.tick();
  h.set("fwhat", "baytril"); await h.click("#logbtn"); assert.ok(/Course Length/.test(h.last()), h.last());
  h.set("fdays", "5"); await h.click("#logbtn");
  const med = h.logs().pop(); assert.ok(med.type === "med" && med.what === "Baytril" && med.days === 5 && med.dosed === true, JSON.stringify(med));
  assert.ok(/Day 1 Of 5 · 1 Of 5 Doses Given/.test(h.modal()) && /Dosed Today/.test(h.modal()), h.modal().slice(0, 400));
  h.set("ev", "med"); await h.tick(); h.set("fwhat", "Baytril"); h.set("fdays", "3"); h.advance(3000); await h.click("#logbtn");
  assert.ok(/Already Running/.test(h.last()), "a second course of the same medicine is refused");
  // next day: the dose is due, Dose Given logs it
  h.advance(24 * 3600000); h.card._render();
  assert.ok(/Day 2 Of 5/.test(h.modal()) && h.q("[data-dose]"), "day 2: Dose Given offered");
  assert.ok(h.card.dueSchedule(1)[0].named.some((x) => /Baytril Dose Due: Gus/.test(x)));
  await h.click("[data-dose]");
  assert.ok(/Dose Given/.test(h.last()) && /Day 2 Of 5/.test(h.last()), h.last());
  assert.ok(/2 Of 5 Doses Given/.test(h.modal()));
  // after the course: finished, with the count
  h.advance(5 * 24 * 3600000); h.card._render();
  assert.ok(/Finished .*: 2 Of 5 Doses Given/.test(h.modal()), h.modal().slice(0, 500));
  // ---- move: the enclosure follows
  h.set("ev", "move"); await h.tick(); h.set("fwhat", "rack b2"); await h.click("#logbtn", 30);
  assert.strictEqual(h.animal("Gus").enclosure, "Rack B2");
  // ---- breeding: hidden until used
  assert.ok(!/Breeding/.test(h.modal()));
  h.set("ev", "clutch"); await h.tick(); h.set("fcount", "6"); h.advance(3000); await h.click("#logbtn");
  assert.ok(/Breeding/.test(h.modal()) && /Clutch: 6 Eggs/.test(h.modal()));
  // ---- quarantine
  await h.click("#editbtn"); h.set("ed_qDays", "30"); h.set("ed_qSince", ""); await h.click("#edsave");
  assert.ok(/Need A Quarantine Since Date/.test(h.last()));
  const since = R.make === null ? "" : new Date(h.now() - 7 * 3600000 - 25 * 24 * 3600000).toISOString().slice(0, 10);
  h.set("ed_qSince", since); await h.click("#edsave", 30);
  assert.strictEqual(h.animal("Gus").qDays, 30);
  h.card._render();
  assert.ok(/Quarantine: 5 Days Left/.test(h.text()), "tile badge");
  const ds = h.card.dueSchedule(7); assert.ok(ds[5].named.some((x) => /^Quarantine Done: Gus/.test(x)), JSON.stringify(ds[5]));
  console.log("test209 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
