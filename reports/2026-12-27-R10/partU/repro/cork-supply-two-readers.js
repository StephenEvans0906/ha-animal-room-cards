// R6 part U: one supply saved as older data / the HA chat did ({qty: "2 bags", expires: "06/2027"}) read by Corkbark
// (rmodel.js) and by the Reptiles card (_supplies). Run: REPO=<checkout> node cork-supply-two-readers.js
const C = require("./cork-lib.js"), rig = require("./card-rig.js"), J = JSON.stringify;
const sup = [{ uid: "s2", summary: "Calcium", status: "needs_action", description: J({ id: "sup-2", qty: "2 bags", low: 1, expires: "06/2027", updated: 1, v: 1 }) }];
(async () => {
  const h = await C.boot(C.REPO, { "reptileroom/animals.json": "[]", "reptileroom/log.json": "[]", "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": J(sup) }, Date.parse("2026-12-21T12:00:00"));
  const a = (h.R.model.supplies || [])[0] || {};
  console.log(`Corkbark: ${J({ name: a.name, qty: a.qty, unit: a.unit, low: a.low, isLow: a.isLow != null ? a.isLow : a.low, expires: a.expires, expiresText: a.expiresText })}`);
  await h.tab("more").catch(() => {}); const row = h.$$("[data-act]").find((x) => /supplies/i.test(x.dataset.act || "")); if (row) { row.click(); await C.sleep(80); }
  console.log(`Corkbark Supplies screen: ${(h.$("#app") || h.w.document.body).textContent.replace(/\s+/g, " ").match(/Calcium.{0,120}/) || "(row not found)"}`);
  const r = rig.make({ "todo.reptile_supplies": sup.map((x) => ({ ...x })) }); await r.ready();
  const b = r.card._supplies()[0];
  console.log(`Reptiles card: ${J({ name: b.name, qty: b.qty, unit: b.unit, lowAt: b.lowAt, isLow: b.isLow, expires: b.expires })}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
