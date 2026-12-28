// R11 part S: a name the user typed that starts with an emoji the kit has a line icon for (🌱, 💧, 📦, ⭐, 🔥 …): does the
// kit's look pass (APPKIT.kitify) swap the user's emoji for its own icon where the name is a button's first words?
// AGENTS.md / appkit.js: "An item's own emoji (an animal, a colony) is never one of them". REPO=<checkout> node r11s-user-emoji.js
const B = require("./s-boot");
(async () => {
  const h = await B.boot({});
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); };
  ok(await h.send("fish_tank_update", { add: true, tank: "🌱 Grow Out", changes: { group: "Fish", size: "20 gal", wcDays: 7, feedDays: 1, food: "🔥 Fire Flakes", equipmentList: [{ name: "💧 Drip Filter", kind: "sponge", every: 7 }] } }));
  ok(await h.send("fish_log", { tank: "🌱 Grow Out", type: "added", what: "⭐ Star Rasbora", count: 6, date: "2026-12-01", extra: { cat: "Fish" } }));
  ok(await h.send("fish_log", { tank: "🌱 Grow Out", type: "expense", what: "📦 Bulk Order", price: 20, date: "2026-12-20" }));
  ok(await h.send("fish_log", { tank: "🌱 Grow Out", type: "wc", pct: 20, date: "2026-12-10" }));
  await h.render(); await h.tick(150);
  const look = (where) => {
    const hit = [h.w.document, h.root()].flatMap((r) => [...r.querySelectorAll("button")]).filter((b) => b.querySelector(".k-bi .k-emo") && /🌱|🔥|💧|⭐|📦/.test(b.querySelector(".k-bi .k-emo").textContent));
    for (const b of hit) console.log(`  ${where}: "${h.sq(b.textContent).slice(0, 60)}" → the user's ${b.querySelector(".k-bi .k-emo").textContent.trim()} drawn as the kit's line icon`);
    if (!hit.length) console.log(`  ${where}: none`);
    return hit.length;
  };
  let n = 0;
  for (const k of ["tanks", "today", "log", "money"]) { await h.tap(h.$(`nav_${k}`), 200); n += look(k); }
  await h.tap(h.$("nav_money"), 200); const it = h.R('[data-mtab="item"]'); if (it) { await h.tap(it, 150); n += look("money › Item"); }
  await h.tap(h.$("nav_tanks"), 150); for (const v of ["list", "cards"]) { const b = h.R(`[data-kview="${v}"]`); if (b) { await h.tap(b, 150); n += look(`tanks (${v})`); } }
  await h.tap(h.R("[data-open]"), 200); n += look("tank page");
  for (const t of ["livestock", "log"]) { await h.tap(h.R(`[data-ttab="${t}"]`), 150); n += look(`tank ${t}`); }
  await h.back(); await h.tap(h.R("#appfab"), 150); n += look("+ Log sheet");
  console.log(`\n${n} button(s) where a name the user typed lost its own emoji on screen`);
  process.exit(0);
})();
