// test5982 (Leaflitter, importfix): a split keeps the bin's lineage. Colony Tools › Split Into New Bins and the bin's own
// Split both carry the line, From, Selected For, rack and notes into the new bin, one generation on (F2 → F3), with a name
// the keeper can type; the bin's Split offers under Into only bins of the same species and line.
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot({ freeColonies: 50 });
  const st = a.w.IsoApp.store, by = (n) => a.bins().find((b) => b.name === n);
  const tool = async (t) => { await a.click('[data-isotool="tools"]'); await a.click(`#isotoolov [data-isotool="${t}"]`); };
  await tool("bulk"); a.type("#bk_sp", "Dairy Cow"); a.type("#bk_line", "Line B"); a.type("#bk_n", "2"); a.type("#bk_c", "40"); await a.click("#bk_go", 400);
  const src = st.lists.tanks.find((x) => x.summary === "Dairy Cow (Line B) #1");
  await st.applyOps([{ op: "update", list: "tanks", uid: src.uid, description: JSON.stringify({ ...JSON.parse(src.description), gen: "F2", lineFrom: "Bug Barn", selFor: "High White", rack: "Rack 2 · Shelf 1", notes: "from the winter show" }) }]);
  a.w.IsoApp.local.notify(); await tick(200);
  // ---- Colony Tools › Split: a typed name, the rack prefilled ----
  await tool("split");
  a.type("#sp_from", "Dairy Cow (Line B) #1"); a.$("#sp_from").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
  check(a.$("#sp_rack") && a.$("#sp_rack").value === "Rack 2 · Shelf 1", `Rack Or Shelf starts as the source's (${a.$("#sp_rack") && a.$("#sp_rack").value})`);
  check(a.$("#sp_name") && /Dairy Cow \(Line B\) #3/.test(a.$("#sp_name").placeholder), `the name box says what a blank gives (${a.$("#sp_name") && a.$("#sp_name").placeholder})`);
  a.type("#sp_n", "1"); a.type("#sp_each", "10"); a.type("#sp_name", "Dairy Cow (Line B) #20");
  await a.click("#sp_go", 600);
  const nb = by("Dairy Cow (Line B) #20");
  check(nb && nb.d.gen === "F3" && nb.d.line === "Line B" && nb.d.lineFrom === "Bug Barn" && nb.d.selFor === "High White" && nb.d.rack === "Rack 2 · Shelf 1" && nb.d.notes === "from the winter show" && nb.d.parent === "Dairy Cow (Line B) #1",
    `the new bin keeps the lineage, one generation on (${JSON.stringify(nb && [nb.d.gen, nb.d.line, nb.d.lineFrom, nb.d.rack, nb.d.notes, nb.d.parent])}; ${a.toast()})`);
  // a typed name that's already a bin is refused
  await tool("split"); a.type("#sp_from", "Dairy Cow (Line B) #1"); a.$("#sp_from").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
  a.type("#sp_n", "1"); a.type("#sp_each", "5"); a.type("#sp_name", "Dairy Cow (Line B) #2"); const n0 = a.bins().length;
  await a.click("#sp_go", 400);
  check(a.bins().length === n0 && /Already/.test(a.toast()), `a name already used is refused (${a.toast()})`);
  done("test5982");
})().catch((e) => { console.error(e); process.exit(1); });
