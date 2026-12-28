// D9 part S: a tank saved without an id (an older or hand-made record). Can it be logged to and edited?
// Run: REPO=<checkout> node repro/d9s-noid.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
(async () => {
  const tanks = [{ uid: "u-noid", summary: "No Id Tank", status: "needs_action", description: J({ name: "No Id Tank", group: "Fish", wcDays: 7, livestock: [{ name: "Guppies", count: 5 }], started: "2026-11-01", updated: 1, v: 1 }) }];
  const h = await boot({ files: { "fishroom/tanks.json": J(tanks) } });
  const { card, R } = h; const t = () => card()._model().tanks[0];
  console.log("model id:", J(t().id), "broken:", !!t().broken, "status:", t().statusText);
  Object.assign(card()._state, { open: t().uid, ttab: "overview", modal: null }); await h.render();
  const quick = h.RA("[data-q], .qb").map((b) => b.textContent.trim()).slice(0, 8);
  console.log("quick buttons:", J(quick));
  const wc = h.RA(".qb").find((b) => /Water Change|💧/.test(b.textContent));
  if (wc) { await h.tap(wc, 300); console.log("after Water Change tap toast:", J(h.toast()), "log:", J(h.recs("log").map((x) => ({ tankId: x.d.tankId, type: x.d.type, summary: x.summary })))); }
  console.log("status after:", t().statusText);
  card()._state.open = null; Object.assign(card()._state, { open: t().uid, editing: t().uid }); await h.render();
  R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300); console.log("Edit Tank one change toast:", J(h.toast()));
  const raw = await h.send("fish_tank_update", { tank: "No Id Tank", changes: { wcDays: 3 } }); console.log("fish_tank_update by name:", J(raw));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
