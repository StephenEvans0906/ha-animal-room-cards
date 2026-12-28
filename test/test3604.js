// test3604 (R11 finding 14): with the shared look kit, a name the person typed that starts with an emoji the kit has a line
// icon for keeps the person's emoji on screen (the kit's icon swap is only for the apps' own labels): a tank "🌱 Grow Out"
// in the + Log sheet's tank chips, a purchase "📦 Bulk Order" in Money → Breakdown → Item. Our own labels ("➕ ...",
// "📷 ...") still get the kit's icons. Walks every main tab, the tank page and its tabs, as Duet's r11s-user-emoji.js.
const assert = require("assert");
const { boot } = require("./app-boot.js");
(async () => {
  const h = await boot();
  const ok = (r) => assert.ok(r && r.ok !== false, JSON.stringify(r));
  ok(await h.send("fish_tank_update", { add: true, tank: "🌱 Grow Out", changes: { group: "Fish", size: "20 gal", wcDays: 7, feedDays: 1, food: "🔥 Fire Flakes", equipmentList: [{ name: "💧 Drip Filter", kind: "sponge", every: 7 }] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Plain Tank", changes: { group: "Fish", size: "10 gal" } }));
  ok(await h.send("fish_log", { tank: "🌱 Grow Out", type: "added", what: "⭐ Star Rasbora", count: 6, date: "2026-12-01", extra: { cat: "Fish" } }));
  ok(await h.send("fish_log", { tank: "🌱 Grow Out", type: "expense", what: "📦 Bulk Order", price: 20, date: "2026-12-20" }));
  ok(await h.send("fish_log", { tank: "🌱 Grow Out", type: "wc", pct: 20, date: "2026-12-10" }));
  await h.render(); await h.tick(150);
  const USER = /🌱|🔥|💧|⭐|📦/;
  const swapped = () => [h.w.document, h.root()].flatMap((r) => [...r.querySelectorAll("button")]).filter((b) => b.querySelector(".k-bi .k-emo") && USER.test(b.querySelector(".k-bi .k-emo").textContent)).map((b) => h.sq(b.textContent).slice(0, 50));
  const check = (where) => assert.deepStrictEqual(swapped(), [], `${where}: the person's emoji is drawn as the kit's icon`);
  for (const k of ["tanks", "today", "log", "money"]) { await h.tap(h.$(`nav_${k}`), 200); check(k); }
  const it = h.R('[data-mtab="item"]'); assert.ok(it, "Money's Group By Item"); await h.tap(it, 150);
  const row = h.RA(".mrowbtn").find((b) => /Bulk Order/.test(b.textContent));
  assert.ok(row && row.textContent.includes("📦") && !row.querySelector(".k-bi"), "Money › Item: 📦 Bulk Order keeps its 📦");
  check("Money › Item");
  await h.tap(h.$("nav_tanks"), 150);
  for (const v of ["list", "cards"]) { const b = h.R(`[data-kview="${v}"]`); if (b) { await h.tap(b, 150); check(`Tanks (${v})`); } }
  await h.tap(h.RA("[data-open]").find((b) => /Grow Out/.test(b.textContent)), 200); check("the tank page");
  for (const t of ["livestock", "log"]) { await h.tap(h.R(`[data-ttab="${t}"]`), 150); check(`the tank's ${t}`); }
  await h.back(); await h.tap(h.R("#appfab"), 150);
  const chip = h.RA("[data-logtank]").find((b) => /Grow Out/.test(b.textContent));
  assert.ok(chip && chip.textContent.includes("🌱") && !chip.querySelector(".k-bi"), "+ Log: the 🌱 Grow Out chip keeps its 🌱");
  check("+ Log sheet");
  // our own labels still get the kit's line icons (kitify's swap is unchanged for them)
  const div = h.w.document.createElement("div"); div.innerHTML = '<button class="btn">➕ Add Something</button><button class="btn" data-kown>📦 Their Box</button>';
  h.w.APPKIT.kitify(div);
  assert.ok(div.children[0].querySelector(".k-bi svg") && div.children[0].textContent === "➕ Add Something", "our own ➕ label: the kit's icon, the text reads as before");
  assert.ok(!div.children[1].querySelector(".k-bi") && div.children[1].textContent === "📦 Their Box", "a button marked data-kown: the emoji stays");
  console.log("test3604 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
