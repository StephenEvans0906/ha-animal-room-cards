// D9 part S: Top Off on old text sizes, through Log For Several Tanks and the typed form, and how much a typed top off
// may be (inches taller than the tank, gallons more than the tank holds).
// Run: REPO=<checkout> node repro/d9s-topoff-old.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
(async () => {
  const tanks = [mk("ax", "Axolotl", { size: "75g" }), mk("br", "Essie's", { size: "40g Breeder" }), mk("lg", "Pluto's", { size: "20g long" }), mk("cu", "Opae Ula Cube", { size: "about 31 gal cube (20x18x20 in)" })];
  const h = await boot({ files: { "fishroom/tanks.json": J(tanks) } });
  const { card, R } = h;
  const tank = (id) => card()._model().tanks.find((t) => t.id === id);
  const tops = () => h.recs("log").filter((x) => x.d.type === "topoff").map((x) => x.d);
  // Several Tanks: the three with a footprint (assumed from the text)
  await h.tap(h.$("nav_tanks")); Object.assign(card()._state, { logTank: null, open: null }); await h.render();
  await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
  for (const id of ["ax", "br", "lg"]) await h.tap(`[data-logsel="${tank(id).uid}"]`);
  await h.tap('[data-logkind="topoff"]');
  console.log("Several Tanks (75g, 40g Breeder, 20g long): inch choices:", !!R("#lm_in"), "gallon box:", !!R("#lm_gal"));
  if (R('[data-lmin="1"]')) { await h.tap('[data-lmin="1"]'); await h.tap("#lmgo", 400); console.log("  +1 In saved:", J(tops().map((d) => [d.tankId, d.in, d.gal, d.std]))); }
  // with the cube too (no footprint): what is offered
  await h.tap(h.$("nav_tanks")); Object.assign(card()._state, { logTank: null, open: null }); await h.render();
  await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
  for (const id of ["ax", "cu"]) await h.tap(`[data-logsel="${tank(id).uid}"]`);
  await h.tap('[data-logkind="topoff"]');
  console.log("Several Tanks (75g + the cube whose size text has 20x18x20 in): inch choices:", !!R("#lm_in"), "gallon box:", !!R("#lm_gal"));
  // how much: the typed form on the 20g long (12 in tall), in inches and in gallons
  for (const [unit, v] of [["in", "34"], ["in", "99"], ["gal", "500"], ["gal", "99999"]]) {
    Object.assign(card()._state, { open: tank("lg").uid, ttab: "log", ev: "topoff", modal: null, logSheet: false }); card()._skipIds = null; await h.render();
    if (R("#f_topu")) { R("#f_topu").value = unit; R("#f_topu").dispatchEvent(new h.w.Event("change")); await h.tick(30); }
    R("#f_gal").value = v; const n0 = tops().length; await h.tap("#logbtn", 250);
    const t = tops(); console.log(`20g long (12 in tall, 20 gal): typed ${v} ${unit} →`, t.length > n0 ? `SAVED ${J({ in: t[t.length - 1].in, gal: t[t.length - 1].gal })}` : "refused", J(h.toast().trim()));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
