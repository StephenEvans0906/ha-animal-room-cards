// R5 (r5D): axe-core on Siphon's main screens in jsdom (keeper with 12 tanks, and a beginner with none).
//   REPO=<checkout> node axe-siphon.js  → out/d8/axe-siphon.json (+ a summary printed)
const L = require("./lib.js"), SEED = require("./seeds.js"), A = require("./axe-common.js");
const LAYERS = "#ov .modal, #sheetov .modal, #sortov .modal, .lsheet, .amenu, .ptlview, .pvov, #prosheet .sheet, #probsheet .sheet, #tips .sheet, #sheetimp .sibox, #sitterov, #awayov, #awayov .awform";
const topLayer = (h) => { const R = h.root(); const l = [...R.querySelectorAll(LAYERS), ...h.d.querySelectorAll(LAYERS)].filter((e) => L.rendered(e) && !e.closest(".hidden")); return l.length ? l[l.length - 1] : null; };
const MAIN = ["tanks", "today", "money", "more", "tank-overview", "tank-menu", "tank-water", "tank-livestock", "tank-log", "log-sheet", "add-tank", "pro-paywall", "away-dates", "pet-sitter"];
(async () => {
  const res = {};
  const run = async (persona, h, names) => {
    for (const n of names) {
      const r = await h.w.__PS.run(n);
      if (r.error) { res[persona + ":" + n] = { skipped: r.error }; console.log(persona, n, "SKIPPED", r.error); continue; }
      await L.tick(250);
      const out = await A.axeCheck(h.w);
      res[persona + ":" + n] = out; console.log(persona, n, out.error || (out.violations.map((x) => x.id).join(",") || "clean"), JSON.stringify(out.hiddenArtefacts || {}));
    }
  };
  const h = await L.bootSiphon({ now: SEED.NOW });
  for (const [svc, data] of SEED.siphonKeeper()) await h.call(svc, data);
  h.w.eval(L.read("scripts/phone-sweep-page.js"));
  await run("keeper", h, MAIN);
  await h.w.__PS.reset(); await h.w.__PS.run("tanks");
  res._contrastProbe = await A.contrastProbe(h.w);
  const b = await L.bootSiphon({ now: SEED.NOW, pro: false });
  b.w.eval(L.read("scripts/phone-sweep-page.js"));
  await run("beginner0", b, ["tanks", "today", "money", "more"]);
  res._errors = h.errs.concat(b.errs);
  L.writeOut("axe-siphon.json", JSON.stringify(res, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
