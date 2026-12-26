// D8: the Siphon tank page quick-log chips (a sideways row): their order and where Fed sits at 360px (widths estimated: 8.2px a letter, icon and padding 46px).
//   REPO=<checkout> node quick-chips.js
const L = require("./lib.js");
(async () => {
  const h = await L.bootSiphon({ pro: false });
  await h.call("fish_tank_update", { add: true, tank: "My First Tank", changes: { group: "Fish", size: "20 gal", volume: 20, volumeUnit: "gal", wcDays: 7, feedDays: 1, livestock: [] } });
  h.w.eval(L.read("scripts/phone-sweep-page.js"));
  await h.w.__PS.run("tanks");
  const row = L.allEls(h.d).find((e) => e.matches(".tr, .tc") && L.rendered(e)); row.click(); await L.tick(600);
  const chips = [...h.root().querySelectorAll(".tpanel .quick .qb")].filter((e) => L.rendered(e));
  let x = 16; const at = chips.map((c) => { const t = L.txt(c); const w = 24 + t.length * 8.2 + 22; const r = { t, left: Math.round(x), w: Math.round(w) }; x += w + 8; return r; });
  console.log(at.map((c) => `${c.t} @${c.left}px`).join(" | "));
  const fed = at.find((c) => /^Fed|Fed$/.test(c.t.replace(/[^\w ]/g, "").trim()) || /Fed/.test(c.t));
  console.log(`Fed chip is #${at.indexOf(fed) + 1} of ${at.length}, starting about ${fed.left}px from the left at 1x (screen 360px), about ${fed.left * 2}px at 200% text`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
