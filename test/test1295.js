// Species & Plant Guide (test1295): app only. The Home Assistant dashboard card never shows it: no Open In Guide on the
// species or plant care cards (even with app/www/guide.js loaded), its care cards keep Close and the Edit hint, and the
// bundle (dist/) carries none of guide.js. In the app the guide is loaded by index.html right after plants.js, and
// without guide.js the Tanks menu has no Species & Plant Guide item.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot, rec, J, read } = require("./plant-boot.js");
const app = require("./app-boot.js");

(async () => {
  // the dashboard card, guide.js loaded on top
  const T = { id: "t1", name: "Black Rose", group: "Fish", volume: 40, livestock: [{ name: "Neon Tetras", count: 10, species: "neon-tetra" }], plants2: [{ id: "p1", name: "Java Fern", plant: "java-fern", cells: [3], tags: ["wood"] }] };
  const h = await boot({ tanks: [rec("Black Rose", T)] });
  h.w.eval(read("app/www/guide.js"));
  assert.ok(h.w.ARC.GUIDE, "loaded");
  h.card._render(); await new Promise((r) => setTimeout(r, 40));
  await h.open("Black Rose");
  const sp = h.q('[data-spinfo="neon-tetra"]'); assert.ok(sp, "species chip"); sp.click(); await new Promise((r) => setTimeout(r, 40));
  assert.ok(h.q(".spcard"), "care card");
  assert.ok(h.q(".spcard #spclose"), "Close kept");
  assert.ok(/Not linked right\? Change it in ✏️ Edit\./.test(h.q(".spcard").textContent), "edit hint kept");
  assert.ok(!h.q("[data-sgdopen]") && !/Open In Guide/.test(h.R.innerHTML), "no Open In Guide on the dashboard");
  const pl = h.q('[data-plhist="p1"]');
  assert.ok(pl, "plant on the Tank Map"); if (pl) { pl.click(); await new Promise((r) => setTimeout(r, 40)); assert.ok(h.q(".pgcard"), "plant card"); assert.ok(!h.q("[data-sgdopen]"), "no Open In Guide on the plant card"); assert.ok(/Not the right plant\? Change it in ✏️ Edit\./.test(h.q(".pgcard").textContent)); }
  // a stray modal value never draws the guide outside the app
  h.card._state.modal = "spguide"; h.card._render(); await new Promise((r) => setTimeout(r, 40));
  assert.ok(!h.q(".sgdm"), "no guide page on the dashboard");
  assert.strictEqual(h.card._sgdOn(), false);

  // the bundle: none of guide.js
  const dist = fs.readFileSync(path.join(__dirname, "../dist/ha-animal-room-cards.js"), "utf8");
  assert.ok(!/fishroom\/guide\.recent|ARC\.GUIDE\s*=|sgdbody/.test(dist), "guide.js is not in the dashboard bundle");
  assert.ok(!/guide\.js/.test(fs.readFileSync(path.join(__dirname, "../build/build.js"), "utf8").replace(/\.guide\.js/g, "")), "not a build part");
  // the app's page loads it right after plants.js
  const html = read("app/www/index.html"), srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.strictEqual(srcs.indexOf("guide.js"), srcs.indexOf("plants.js") + 1, "loaded right after plants.js");

  // the app without guide.js: no menu item, no Open In Guide
  const a = await app.boot({ extra: ["app/www/plant-data.js", "app/www/plants.js"] });
  await a.send("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish", livestock: [{ name: "Neon Tetras", count: 10, species: "neon-tetra" }] } }); await a.tick(150);
  await a.tap("#appmenu");
  assert.ok(!a.R("#sgdopen") && !a.RA('.amenu [role="menuitem"]').some((b) => /Guide/.test(b.textContent)), "no menu item");
  await a.tap("#menuclose");
  await a.tap("[data-open]"); await a.tap('[data-ttab="livestock"]'); await a.tap('[data-spinfo="neon-tetra"]');
  assert.ok(a.R(".spcard") && !a.R("[data-sgdopen]"), "no Open In Guide without the guide");
  // the app with it: the button on the care card is a real, named 48px target
  const b = await app.boot({ extra: ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js"] });
  await b.send("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish", livestock: [{ name: "Neon Tetras", count: 10, species: "neon-tetra" }] } }); await b.tick(150);
  await b.tap("[data-open]"); await b.tap('[data-ttab="livestock"]'); await b.tap('[data-spinfo="neon-tetra"]');
  const btn = b.R("[data-sgdopen]");
  assert.ok(btn && btn.tagName === "BUTTON" && btn.getAttribute("type") === "button" && btn.classList.contains("sgdopen"));
  assert.ok(/\.sgdopen \{ min-height: 48px; \}/.test(b.w.ARC.GUIDE.CSS));
  assert.ok(b.R("style") && [...b.root().querySelectorAll("style")].some((s) => s.textContent.includes(".sgdm .sgdit")), "the guide's styles are in the app's card");
  console.log("test1295 ok");
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
