// N1R: Export popup wording, singular/plural, Delete tapped twice, Delete when storage fails (all or none).
const { J, tick, rec, IMG2, boot2, serialIDB } = require("./h2.js");
const tank = () => rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] });
const openExport = async (h) => { h.card._state.modal = "export"; h.card._render(); await tick(120); };
(async () => {
  {
    const h = await boot2({ tanks: [tank()] }); const P = h.w.ARC.photos;
    await P.add("tank:gone1", IMG2(1));
    await openExport(h);
    const txt = [...h.R.querySelectorAll(".muted.small")].map((x) => x.textContent).filter((t) => /Photo/.test(t));
    console.log("export wording:", J(txt), "| orphan line:", J(h.R.getElementById("phorph").textContent.trim()));
    await P.add("tank:gone2", IMG2(2)); await P.add("tank:gone3", IMG2(3)); h.card._render(); await tick(120);
    let asks = 0; h.w.confirm = () => { asks++; return true; };
    const b = h.R.getElementById("phorphdel"); b.click(); b.click(); await tick(200);
    console.log("Delete tapped twice:", J({ asks, toasts: h.toasts.map((t) => t.message), left: (await P.all()).length }));
  }
  {
    const idb = serialIDB(); const h = await boot2({ tanks: [tank()] }, { idb }); const P = h.w.ARC.photos;
    for (let i = 1; i <= 3; i++) await P.add("tank:gone" + i, IMG2(i));
    await openExport(h); h.w.confirm = () => true;
    idb._fault.op = "delete"; idb._fault.nth = (idb._counters.delete || 0) + 2; // the second of three deletes fails
    h.R.getElementById("phorphdel").click(); await tick(200); idb._fault.op = null;
    console.log("Delete with a storage failure:", J({ toast: h.last(), left: (await P.all()).length, line: h.R.getElementById("phorph").textContent.trim() }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
