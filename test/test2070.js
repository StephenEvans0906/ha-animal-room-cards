// Shopping List (test2070): low and running-low supplies on the list by themselves, items typed in (kept out of Supplies),
// checking off with Undo, a checked supply back once its amount is set again and still low, the text to share / copy,
// Log Purchase opening Money's Purchase with the name in What (and back to the list), Clear Checked Items with Undo.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00" });
  await b.tank("Planted 20", {});
  await b.addSup("Prime", { qty: 1, unit: "bottles", low: 1 });
  await b.addSup("Flake Food", { qty: 3, unit: "jars", low: 1 });
  // a bottle running low: 40 mL left, 4 mL a day
  await b.addSup("Easy Green", { size: 500, sizeU: "mL", ml0: 40, mlAt: new Date("2026-12-01T09:00:00").getTime(), mlDay: "2026-12-01" });
  for (const d of ["2026-12-14", "2026-12-16", "2026-12-18"]) await b.dose("Planted 20", "Easy Green", 8, "mL", d);
  await b.draw();
  const open = b.R.getElementById("shopopen"); assert.ok(open, "Supplies has the list button");
  assert.ok(/🛒 List · 2/.test(b.txt(open)), b.txt(open));
  open.click(); await b.tick();
  assert.strictEqual(b.s.modal, "shop");
  const rows = () => [...b.R.querySelectorAll("[data-shopck]")].map((el) => b.txt(el));
  assert.ok(rows().some((x) => /^PrimeLow · 1 bottle Left$/.test(x)), JSON.stringify(rows()));
  assert.ok(rows().some((x) => /^Easy GreenRunning Low · About \d+ Days? Left$/.test(x)), JSON.stringify(rows()));
  assert.ok(!rows().some((x) => /Flake/.test(x)), "not low: not on the list");
  // add an item
  b.R.getElementById("shop_new").value = "filter floss"; b.R.getElementById("shopaddb").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Added To The Shopping List: Filter Floss"); assert.ok(b.last().action);
  assert.ok(rows().some((x) => x === "Filter Floss"));
  assert.ok(!b.card._model().supplies.some((x) => x.name === "Filter Floss"), "an item typed in is no supply");
  b.R.getElementById("shop_new").value = "Filter Floss"; b.R.getElementById("shopaddb").click(); await b.tick(40);
  assert.strictEqual(b.last().message, "⚠️ Filter Floss Is Already On The List");
  // the text
  assert.strictEqual(b.card._shopText().split("\n")[0], "Shopping List");
  assert.ok(/☐ Prime \(Low · 1 bottle Left\)/.test(b.card._shopText()) && /☐ Filter Floss$/m.test(b.card._shopText()), b.card._shopText());
  // copy: the browser clipboard
  let copied = ""; b.w.navigator.clipboard = { writeText: async (x) => { copied = x; } };
  b.R.getElementById("shopcopy").click(); await b.tick(40);
  assert.strictEqual(b.last().message, "✅ Copied Shopping List"); assert.strictEqual(copied, b.card._shopText());
  // share: through the app's ARC.shareText
  let shared = null; b.w.ARC.shareText = async (x) => { shared = x; return "Shared Shopping List"; };
  b.R.getElementById("shopshare").click(); await b.tick(40);
  assert.strictEqual(b.last().message, "✅ Shared Shopping List"); assert.strictEqual(shared.text, b.card._shopText());
  // check Prime off: in the cart, Undo puts it back
  const ck = (name) => [...b.R.querySelectorAll("[data-shopck]")].find((el) => el.getAttribute("aria-label").startsWith(name));
  ck("Prime").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Got It: Prime");
  assert.strictEqual(ck("Prime").getAttribute("aria-checked"), "true");
  assert.ok(!/Prime/.test(b.card._shopText()), "checked items aren't in the text");
  await b.undo(); assert.strictEqual(b.last().message, "↩️ Undone: Prime");
  assert.strictEqual(ck("Prime").getAttribute("aria-checked"), "false");
  await new Promise((r) => setTimeout(r, 1600));
  ck("Prime").click(); await b.tick(80);
  // Log Purchase: Money's Purchase with Prime in What, Add To Supplies ticked; ✕ goes back to the list
  b.R.querySelector("[data-shopbuy]").click(); await b.tick(40);
  assert.strictEqual(b.s.modal, "buy"); assert.strictEqual(b.R.getElementById("bwhat").value, "Prime");
  assert.ok(b.R.getElementById("bsup") && b.R.getElementById("bsup").checked, "Add To Supplies ticked for a supply");
  b.R.getElementById("close").click(); await b.tick(40);
  if (b.s.modal === "buy") { await new Promise((r) => setTimeout(r, 700)); b.R.getElementById("close").click(); await b.tick(40); } // (a form with typing asks once)
  assert.strictEqual(b.s.modal, "shop", "back to the list");
  // a new amount, still low: Prime comes back unchecked (bought, but set to 1 again)
  await new Promise((r) => setTimeout(r, 20));
  const pr = b.card._model().supplies.find((x) => x.name === "Prime");
  await b.card._supWrite(pr.uid, { qty: 1 }); await b.draw();
  assert.strictEqual(ck("Prime").getAttribute("aria-checked"), "false");
  // check the typed item off, then Clear Checked Items (with Undo)
  ck("Filter Floss").click(); await b.tick(80);
  b.R.getElementById("shopclear").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "🗑️ Cleared 1 Checked Item");
  assert.ok(!rows().some((x) => /Filter Floss/.test(x)));
  const del = b.st.lists.deleted.map((x) => JSON.parse(x.description)); assert.ok(del.some((x) => x.list === "supplies"), "a deletion marker");
  await b.undo(); assert.strictEqual(b.last().message, "↩️ Undone: 1 Item Back");
  assert.ok(rows().some((x) => /Filter Floss/.test(x)));
  console.log("test2070 ok: shopping list");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
