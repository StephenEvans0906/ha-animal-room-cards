// R5 part C: not a finding. Shows why a dashboard Bought / Count Update in these jsdom harnesses can leave the count unchanged: the
// dashboard side stamps entries with the real clock, the phone harness with its fake Dec 24 clock, so they sort out of order.
const path = require("path"); const REPO = process.env.REPO;
const { boot, tick, read } = require(path.join(REPO, "test/iso-boot.js")); const { seed } = require(path.join(REPO, "test/test1350.js"));
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
(async () => {
  const t = await boot({ freeColonies: 50 });
  await seed(t, [["isopod_add", { species: "Dairy Cow #2", count: "100", guide: "laevis-dairy-cow", line: "Line A" }, "2026-12-01"]]);
  console.log("bin #2 fields:", JSON.stringify(t.bins()[0].d));
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" }), dw = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) dw.eval(read(f));
  const ds = await new dw.FishStore.Store(dw.FishStore.memoryBackend({})).load(), local = dw.IsoHass.createLocalHass(ds, dw.IsoScripts);
  await dw.IsoScripts.runScript(ds, "isopod_add", { species: "Dairy Cow", count: "50" });
  const c = dw.document.createElement("isopod-room-card"); c.setConfig({}); dw.document.body.appendChild(c); c.hass = { ...local.hass, local: false }; await tick(120);
  const cfg = c._purchaseCfg(c._model().bins);
  const ok = await cfg.onSubmit({ what: "Dairy Cow", price: "10", cat: "Isopods", forVal: "Dairy Cow", qty: 3, note: "", date: "", seller: "", platform: "" }); await tick(200);
  console.log("dash buy same species ok", ok, ds.lists.tanks[0].description, ds.lists.log.map((x) => x.description).join("\n"));
  process.exit(0);
})();
