// N1R: one General sale opened from Search, in a log that has many sales tied to tanks. Money is drawn with every sale.
const { boot, rec, lg, tick, J } = require("./harness");
(async () => {
  const res = [];
  for (const N of [1000, 3000]) {
    const tanks = [rec("Breeder", { id: "tb", name: "Breeder", group: "Shrimp", livestock: [{ name: "Cherry", count: 500 }] })];
    const log = []; for (let j = 0; j < N; j++) log.push(lg(`s${j}`, "tb", "sale", Math.floor(j / 3) + 1, { what: "Cherry", count: 10, price: 20, ms: j }));
    log.push(lg("gsale", null, "sale", 1, { what: "old heater zq", count: 1, price: 15 }));
    const h = await boot({ tanks, log });
    await h.search("zq"); const el = h.$("sres").querySelector("[data-sle]");
    let t0 = Date.now(); el.click(); const ms = Date.now() - t0;
    const r = { tankSales: N, openGeneralSaleFromSearchMs: ms, title: h.$("mtitle").textContent, loglines: h.$("ov").querySelectorAll(".logline").length, popupKB: Math.round(h.$("ov").innerHTML.length / 1024) };
    t0 = Date.now(); h.set("le_note", "x"); r.keystrokeInEditorMs = null; h.$("lecancel").click(); r.cancelMs = Date.now() - t0;
    // the same entry from a tank log result in the same data, for comparison
    h.$("close").click(); await tick(); h.$("close") && h.$("close").click(); await tick();
    await h.search("cherry"); const tl = [...h.$("sres").querySelectorAll("[data-sle]")].filter((b) => b.dataset.sopen)[40];
    t0 = Date.now(); tl.click(); r.openTankSaleFromSearchMs = Date.now() - t0;
    res.push(r); console.log(J(r)); h.card.remove();
  }
  require("fs").writeFileSync(__dirname + "/out/s19_money_all_sales.json", J(res, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
