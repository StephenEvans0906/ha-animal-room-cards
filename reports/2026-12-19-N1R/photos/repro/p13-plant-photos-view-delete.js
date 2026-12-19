// N1R: plant photos can now be seen, opened and deleted (B2). And a merged plant: the photo of the plant merged into it.
const path = require("path");
const { REPO, J, tick, rec, IMG2, boot2 } = require("./h2.js");
const Sync = require(path.join(REPO, "app/www/sync.js"));
(async () => {
  {
    const plants2 = [{ id: "p1", name: "Java Fern", cells: ["bl"], tags: ["wood"] }, { id: "p2", name: "Crypt Wendtii", gone: "2026-11-02" }];
    const h = await boot2({ tanks: [rec("Scape", { id: "scape", name: "Scape", group: "Fish", plants2 })] }); const P = h.w.ARC.photos;
    await P.add("plant:scape:p1", IMG2("fern1")); await P.add("plant:scape:p1", IMG2("fern2")); await P.add("plant:scape:p2", IMG2("crypt"));
    await h.open("Scape"); await tick(80);
    const hist = async (name) => { const nm = [...h.R.querySelectorAll("[data-plhist]")].find((b) => b.textContent.includes(name)); nm && nm.click(); await tick(100); };
    await hist("Java Fern");
    const th = h.R.querySelector('.plhist [data-thumb="plant:scape:p1"]');
    const label = th && th.getAttribute("aria-label");
    th && th.click(); await tick(80);
    const v = h.R.getElementById("phv");
    const viewer = v && v.querySelector(".pvbar span").textContent;
    v.querySelector('[data-pv="del"]').click(); await tick(); v.querySelector('[data-pv="del"]').click(); await tick(100);
    console.log("Java Fern history:", J({ thumbLabel: label, viewer, afterDelete: (await P.list("plant:scape:p1")).length, toast: h.last(), viewerStill: !!h.R.getElementById("phv") }));
    // removed plant: its photo shows in its history (Restore is offered there)?
    h.R.getElementById("plhistclose")?.click(); await tick(60);
    await hist("Crypt Wendtii");
    console.log("removed plant history:", J({ open: !!h.R.querySelector(".plhist"), thumb: !!h.R.querySelector('.plhist [data-thumb="plant:scape:p2"] img'), addButton: !!h.R.querySelector('.plhist .phbtn') }));
  }
  {
    const merged = Sync.mergePlants([{ id: "p1", name: "Rotala", added: "2026-11-01" }, { id: "p2", name: "Rotala", added: "2026-12-01" }]).list;
    const h = await boot2({ tanks: [rec("Scape", { id: "scape", name: "Scape", group: "Fish", plants2: merged })] }); const P = h.w.ARC.photos;
    await P.add("plant:scape:p2", IMG2("rotala-from-p2"));
    await h.open("Scape"); await tick(80);
    const nm = [...h.R.querySelectorAll("[data-plhist]")].find((b) => b.textContent.includes("Rotala")); nm && nm.click(); await tick(100);
    const imgs = [...h.R.querySelectorAll("#ov [data-thumb] img")].map((i) => i.closest("[data-thumb]").dataset.thumb);
    console.log("merged Rotala:", J({ plants2: merged.map((p) => ({ id: p.id, ids: p.ids })), historyOpen: !!h.R.querySelector(".plhist"), photosShown: imgs, storedUnderMergedId: (await P.list("plant:scape:p2")).length }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
