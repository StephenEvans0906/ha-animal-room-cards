// R5 (r5D): sanity check that axe-core in jsdom looks inside the Siphon card's shadow root and honours lib.js's
// drawn test: a nameless button is put into the card's shadow root, a drawn one and a hidden one; also runs the
// sheets that are hidden by default (Quick Tips, Report A Problem) open.   REPO=<checkout> node axe-sanity.js
const L = require("./lib.js"), SEED = require("./seeds.js"), A = require("./axe-common.js");
(async () => {
  const h = await L.bootSiphon({ now: SEED.NOW });
  for (const [svc, data] of SEED.siphonKeeper()) await h.call(svc, data);
  h.w.eval(L.read("scripts/phone-sweep-page.js"));
  await h.w.__PS.run("tanks");
  const host = h.root().querySelector("ha-card.app") || h.root();
  const b1 = h.d.createElement("button"); b1.id = "r5probe1"; host.appendChild(b1);
  const b2 = h.d.createElement("button"); b2.id = "r5probe2"; b2.setAttribute("hidden", ""); host.appendChild(b2);
  const r = await A.axeCheck(h.w);
  console.log("probe in shadow root (drawn): flagged", r.violations.some((v) => /r5probe1/.test(v.el + v.html)), "· probe hidden: flagged", r.violations.some((v) => /r5probe2/.test(v.el + v.html)));
  b1.remove(); b2.remove();
  for (const sc of ["quick-tips", "report-problem", "sort-tanks", "search", "tanks-menu", "money-add", "purchase", "log-water-test", "edit-tank"]) {
    const x = await h.w.__PS.run(sc); if (x.error) { console.log(sc, "SKIPPED", x.error); continue; }
    await L.tick(250); const o = await A.axeCheck(h.w);
    console.log(sc, o.error || JSON.stringify(o.violations.map((v) => ({ id: v.id, impact: v.impact, el: v.el, html: v.html.slice(0, 120) }))), JSON.stringify(o.hiddenArtefacts));
    await h.w.__PS.reset();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
