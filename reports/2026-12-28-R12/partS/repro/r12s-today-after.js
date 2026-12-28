// R12 part S (copy of r11s-today-after.js; steps 1-2 changed: Today now opens, so there is no tank list left on screen to tap;
// step 1 taps Today's own Log Something instead and step 2 + Log). R11 part S: what the app does after Today's empty state failed once (r11s-today-empty.js case A): the card keeps Today as its
// tab, so later taps on the Tanks screen still showing draw Today again. REPO=<checkout> node r11s-today-after.js
const B = require("./s-boot");
(async () => {
  const h = await B.boot({});
  await h.send("fish_tank_update", { add: true, tank: "Lone Tank", changes: { size: "10 gal", wcDays: 30, feedDays: 0 } });
  await h.send("fish_log", { tank: "Lone Tank", type: "wc", pct: 30, date: "2026-12-20" });
  await h.render(); await h.tick(150);
  await h.tap(h.$("nav_today"), 200);
  const e0 = h.errors.length;
  console.log(`after Today: errors ${e0}, card tab ${h.card()._state.appTab}`);
  // 1. tap the tank still on screen
  console.log(`   Today on screen: title "${h.sq((h.R("#apptitle") || {}).textContent)}" · empty state "${h.sq((h.R(".k-empty, .tempty") || {}).textContent || "")}" · tank list left on screen ${!!h.R("[data-open]")}`);
  const lb = h.R("#todayfirst"); if (lb) { lb.click(); await h.tick(200); }
  console.log(`1. tap Today's Log Something: found ${!!lb}; new errors ${h.errors.length - e0}; log sheet open ${!!h.R("[data-logkind]")}`);
  await h.back(); await h.tick(150);
  // 2. + Log (still on screen)
  const e1 = h.errors.length; const f = h.R("#appfab"); if (f) { f.click(); await h.tick(200); }
  console.log(`2. tap + Log: new errors ${h.errors.length - e1}; sheet open ${!!h.R("[data-logkind]")}`);
  // 3. Tanks tab brings it back
  const e2 = h.errors.length; await h.tap(h.$("nav_tanks"), 200);
  console.log(`3. tap Tanks: new errors ${h.errors.length - e2}; card tab ${h.card()._state.appTab}; then tap the tank: `);
  h.R("[data-open]").click(); await h.tick(200); console.log(`   tank page open ${!!h.R("#ov .tpage")}`);
  // 4. a log from the tank page, then Today again (Done Today now has one: no empty state)
  const e3 = h.errors.length; const fd = h.R("[data-wc='30']"); if (fd) { fd.click(); await h.tick(300); }
  await h.back(); await h.tap(h.$("nav_today"), 200);
  console.log(`4. log a water change, then Today: new errors ${h.errors.length - e3}; card tab ${h.card()._state.appTab}; title "${h.sq((h.R("#apptitle") || {}).textContent)}"`);
  process.exit(0);
})();
