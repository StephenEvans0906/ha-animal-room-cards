// N1R M6: a merged plant, then one device removes it and the other edits it, in both orders (per-plant newer upd wins)
const L = require("./lib.js");
const { J, P, tick, rec, boot, makeStore, sync } = L;
const tankOf = (st) => P(st.lists.tanks.find((x) => P(x.description).id === "a").description);
async function editTank(h, fn) { await h.open("A"); await h.click(h.$("editbtn")); await fn(); await h.save(); const t = h.last(); await h.closeModal(); return t; }
(async () => {
  for (const order of ["remove first", "edit first"]) {
    const A = await makeStore({ tanks: [rec("A", { id: "a", name: "A", group: "Fish", plants2: [] })] }), D = await makeStore({});
    await sync(A, D); const ha = await boot(A), hd = await boot(D);
    await editTank(ha, async () => { await ha.plAdd("Moss", ["fl"]); }); await editTank(hd, async () => { await hd.plAdd("Moss", ["fr"]); });
    await sync(A, D, ha.local.hass); ha.local.notify(); hd.local.notify(); await tick();
    const m0 = tankOf(D).plants2.find((p) => p.name === "Moss");
    const rm = async () => editTank(ha, async () => { await ha.plOpen("Moss"); await ha.click(ha.$("pl_rm")); });
    const ed = async () => editTank(hd, async () => { await hd.plOpen("Moss"); await hd.click(hd.q('[data-plcell="mc"]')); await hd.click(hd.$("pl_done")); });
    const steps = order === "remove first" ? [rm, ed] : [ed, rm];
    for (const s of steps) { await s(); await tick(10); }
    await sync(A, D, ha.local.hass); ha.local.notify(); hd.local.notify(); await tick();
    const m = tankOf(D).plants2.filter((p) => p.name === "Moss");
    console.log(`${order}: merged ${m0.id.slice(-4)} ids=${J(m0.ids)} -> after: ${J(m.map((p) => [p.id.slice(-4), p.gone || "active", p.cells]))}; A equal: ${J(tankOf(A).plants2) === J(tankOf(D).plants2)}`);
  }
  process.exit(0);
})();
