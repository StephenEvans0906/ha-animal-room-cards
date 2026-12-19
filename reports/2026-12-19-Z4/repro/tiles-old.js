// Z4 extra: what the main page says about each tank on build 81 and on this build, same files (J's two-year data).
// Shows the visible change at the upgrade (schedules counted from the tank's start: a tank with a WC schedule and no
// water change logged is now Due). Run: REPO=<checkout> node OUT/repro/tiles-old.js
const fs = require("fs"), path = require("path");
const L = require("./lib");
const { tick, say, text } = L;
const { jData } = require("./z4");
(async () => {
  const jd = jData(); const pf = () => { const f = {}; for (const [k, v] of Object.entries(jd.files)) f[`fishroom/${k}`] = v; return f; };
  L.setClock(new Date().toISOString().slice(0, 16));
  const tiles = async (read) => { const h = await L.boot({ read, files: pf(), idb: false, label: "t" }); await tick(200); const head = text(h.R().querySelector(".hsum, .big, .sum")) ; return { head: [...h.R().querySelectorAll("*")].map((e) => e.children.length ? "" : e.textContent).find((x) => /Due|Low/.test(x)) || "", t: [...h.R().querySelectorAll("[data-open]")].map((b) => text(b).slice(0, 110)) }; };
  const a = await tiles(L.buildReader(81)), b = await tiles(L.buildReader("new"));
  say(`header: build 81 "${a.head}" | this build "${b.head}"`);
  a.t.forEach((x, i) => { if (x !== b.t[i]) say(`  build 81: ${x}\n  now:      ${b.t[i]}`); });
  fs.writeFileSync(path.join(L.OUT, "out", "tiles-old.txt"), L.log.join("\n") + "\n");
  process.exit(0);
})();
