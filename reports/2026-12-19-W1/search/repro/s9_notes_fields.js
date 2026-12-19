// Words a user typed elsewhere: tank Notes / Lights / Stock Notes in Edit Tank, a plant's Note. Does Search find them?
const L = require("./lib.js");
const { roomHarness, dumpRes } = require("./s1_queries.js");
const { search } = require("./s2_open_back.js");
(async () => {
  const h = await roomHarness();
  L.openTank(h, "Planted 29"); await L.tick(); L.click(h, "editbtn"); await L.tick();
  const p = [...h.R().querySelectorAll("[data-plopen]")].find((x) => /Java/.test(x.textContent)); p.click(); await L.tick();
  L.set(h, "pl_note", "tied to driftwood with cotton thread"); L.click(h, "pl_done"); await L.tick();
  L.set(h, "ed_notes", "CO2 at 1 bubble per second, lights 8 hours"); L.set(h, "ed_lights", "Fluval Plant 3.0");
  await L.act(h, "Edit Tank: plant note, Notes, Lights → Save", async () => { L.click(h, "edsave"); await L.tick(300); }, { wait: 300 });
  L.click(h, "close"); await L.tick();
  for (const q of ["driftwood", "cotton", "co2", "bubble", "fluval plant", "lights"]) { await search(h, q); console.log(`🔍 "${q}"\n${dumpRes(h)}`); }
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
