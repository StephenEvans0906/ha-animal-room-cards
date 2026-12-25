// Leaflitter Bin Size (test1355): an optional field on the colony, set in Edit (blank clears it, over 24 characters is
// refused), shown on the colony page and read by Share Colony; it is part of the bin record, so a backup restored on another
// phone brings it back, a backup from before it still restores, and the dashboard card's own Edit keeps it.
const { JSDOM } = require("jsdom");
const { boot, tick, check, done, read } = require("./iso-boot.js");
const { seed } = require("./test1350.js");

(async () => {
  const t = await boot();
  const { w } = t;
  await seed(t, [["isopod_add", { species: "Dairy Cow", count: "150" }, "2025-03-10"]]);
  const d = () => t.bins().find((b) => b.name === "Dairy Cow").d;
  await t.click('[data-open="Dairy Cow"]');
  await t.click("#editbtn");
  check(!!t.$("#ed_binsize") && t.$("#ed_binsize").value === "", "Edit has an empty Bin Size box");
  t.type("#ed_binsize", "x".repeat(25)); await t.click("#edsave", 120);
  check(/Bin Size Can Be Up To 24 Characters/.test(t.toast()) && d().binSize == null, `too long: refused (${t.toast()})`);
  t.type("#ed_binsize", "  32 qt "); await t.click("#edsave", 160);
  check(d().binSize === "32 qt", `saved on the colony: ${d().binSize}`);
  check(!!d().tgt === false && +d().count === 150, "nothing else on the colony changed");
  check([...t.$$(".kv")].some((x) => /Bin Size\s*32 qt/.test(x.textContent)), "shown on the colony page");
  await t.click("#isochshare", 120);
  const prev = () => decodeURIComponent(t.$(".isoch-prev img").getAttribute("src").replace(/^data:image\/svg\+xml;charset=utf-8,/, ""));
  check(/32 qt/.test(prev()) && /Bin Size: 32 qt/.test(t.$("#isochov").textContent), "Share Colony reads it");
  await t.click("#isochx");
  // the backup carries it; a fresh phone restores it
  const doc = w.IsoApp.backupDoc(), text = JSON.stringify(doc);
  check(JSON.parse(doc.lists.bins.find((x) => x.summary === "Dairy Cow").description).binSize === "32 qt", "in the backup");
  const t2 = await boot();
  const r = t2.w.IsoApp.readBackup(text);
  check(r.ok, "the backup reads on another phone");
  await t2.w.IsoApp.store.importBackup(r.parsed); await t2.w.IsoApp.store.load(); t2.w.IsoApp.local.notify(); await tick(80);
  check(t2.bins().find((b) => b.name === "Dairy Cow").d.binSize === "32 qt", "restored with its Bin Size");
  await t2.click('[data-open="Dairy Cow"]');
  check([...t2.$$(".kv")].some((x) => /Bin Size\s*32 qt/.test(x.textContent)), "and shown there");
  // a backup from before Bin Size: restores, no Bin Size row
  const old = JSON.parse(text); old.lists.bins = old.lists.bins.map((x) => { const j = JSON.parse(x.description); delete j.binSize; return { ...x, description: JSON.stringify(j) }; });
  const t3 = await boot(), r3 = t3.w.IsoApp.readBackup(JSON.stringify(old));
  await t3.w.IsoApp.store.importBackup(r3.parsed); await t3.w.IsoApp.store.load(); t3.w.IsoApp.local.notify(); await tick(80);
  await t3.click('[data-open="Dairy Cow"]');
  check(r3.ok && !t3.$$(".kv").some((x) => /Bin Size/.test(x.textContent)) && +t3.bins()[0].d.count === 150, "an older backup still restores");
  // clearing it
  await t.click('[data-open="Dairy Cow"]'); await t.click("#editbtn");
  check(t.$("#ed_binsize").value === "32 qt", "Edit shows it");
  t.type("#ed_binsize", ""); await t.click("#edsave", 160);
  check(!("binSize" in d()), "blank clears it");
  // the dashboard card (no Bin Size box) keeps it through its own Edit
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const dw = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) dw.eval(read(f));
  const st = await new dw.FishStore.Store(dw.FishStore.memoryBackend({})).load();
  const local = dw.IsoHass.createLocalHass(st, dw.IsoScripts);
  await dw.IsoScripts.runScript(st, "isopod_add", { species: "Zebra", count: "20" }, {});
  const z = st.lists.tanks[0], zd = JSON.parse(z.description); zd.binSize = "6 qt"; z.description = JSON.stringify(zd);
  const c = dw.document.createElement("isopod-room-card"); c.setConfig({}); dw.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(80);
  c.shadowRoot.querySelector('[data-open="Zebra"]').click(); await tick(60);
  c.shadowRoot.getElementById("editbtn").click(); await tick(60);
  check(!c.shadowRoot.getElementById("ed_binsize"), "the dashboard's Edit has no Bin Size box");
  const n = c.shadowRoot.getElementById("ed_notes"); n.value = "Calm"; n.dispatchEvent(new dw.Event("input", { bubbles: true }));
  c.shadowRoot.getElementById("edsave").click(); await tick(160);
  const after = JSON.parse(st.lists.tanks[0].description);
  check(after.notes === "Calm" && after.binSize === "6 qt", "the dashboard's Edit keeps the app's Bin Size");
  done("test1355");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
