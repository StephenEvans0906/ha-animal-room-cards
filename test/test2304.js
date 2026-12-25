// Room Equipment, Log As A Purchase In Money (test2304): a new piece with a Price $ offers it ticked; saving logs one
// Equipment purchase (on the Bought On date) and keeps its id on the piece (buyId), so it is never logged twice. Undo takes
// the purchase back and keeps the piece. An edit of a piece with a price never logged offers it unticked; a ticked box with
// nothing else changed still logs. No price: the box stays hidden until one is typed; unticked: nothing is logged.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  const { R, s, card } = b;
  await b.tank("Reef 40", { group: "Fish", volume: 40, volumeUnit: "gal" });
  const set = (id, v) => { const el = R.getElementById(id); el.value = v; el.dispatchEvent(new b.w.Event("input")); };
  const buys = () => card._items("todo.fish_log").map((x) => JSON.parse(x.description)).filter((d) => d.type === "expense");
  const open = async (name) => { card._rgOpen(name ? card._rgList().find((x) => x.name === name).uid : null); await b.tick(40); };
  // ---- a new piece with a price: ticked, logged once ----
  await open(null);
  let box = R.querySelector("[data-rgbuy]");
  assert.ok(box && box.style.display === "none" && R.getElementById("rg_buy").checked, "ticked, hidden until a price is typed");
  set("rg_name", "Air Pump"); set("rg_price", "$45.50");
  assert.ok(box.style.display === "", "shown once a price is typed");
  assert.strictEqual(b.txt(box), "Log As A Purchase In Money");
  assert.strictEqual(box.style.minHeight, "48px", "a 48px row");
  set("rg_bought", "2026-12-18");
  R.getElementById("rgsave").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Added Air Pump · 💰 Logged In Money: $45.50");
  let e = buys();
  assert.strictEqual(e.length, 1);
  assert.deepStrictEqual([e[0].what, e[0].price, e[0].cat, e[0].date], ["Air Pump", 45.5, "Equipment", "2026-12-18"]);
  assert.strictEqual(b.raw("Air Pump").buyId, e[0].id, "the piece keeps the purchase's id");
  // its sheet says so, with no box; a new price is saved without a second purchase
  await open("Air Pump");
  assert.ok(!R.getElementById("rg_buy") && /Logged As A Purchase In Money/.test(R.querySelector(".modal").textContent));
  set("rg_price", "50"); R.getElementById("rgsave").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Saved Air Pump");
  assert.strictEqual(buys().length, 1, "never logged twice");
  // ---- Undo on the purchase: gone, the piece stays and can be logged again ----
  await open(null);
  set("rg_name", "UPS"); set("rg_price", "120");
  R.getElementById("rgsave").click(); await b.tick(120);
  assert.strictEqual(buys().length, 2);
  await b.undo(); await b.tick(200);
  assert.ok(/^↩️ Undone: .* · Equipment Kept$/.test(b.last().message), b.last().message);
  assert.strictEqual(buys().length, 1, "the purchase is gone");
  assert.ok(card._rgList().some((x) => x.name === "UPS"), "the piece stays");
  assert.strictEqual(b.raw("UPS").buyId, undefined);
  // an edit: offered unticked (it has a price); ticked with nothing else changed, it still logs
  await open("UPS");
  box = R.querySelector("[data-rgbuy]");
  assert.ok(box && box.style.display === "" && !R.getElementById("rg_buy").checked, "offered, unticked");
  R.getElementById("rg_buy").checked = true;
  R.getElementById("rgsave").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Saved UPS · 💰 Logged In Money: $120");
  assert.strictEqual(buys().length, 2); assert.strictEqual(buys()[1].date, "2026-12-20", "no Bought On: logged today");
  // ---- no price, or unticked: nothing logged ----
  await open(null);
  set("rg_name", "Sump"); R.getElementById("rgsave").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Added Sump");
  await open(null);
  set("rg_name", "CO2 Cylinder"); set("rg_price", "80"); R.getElementById("rg_buy").checked = false;
  R.getElementById("rgsave").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Added CO2 Cylinder");
  assert.strictEqual(buys().length, 2);
  assert.strictEqual(s.modal, null);
  console.log("test2304 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
