// E5 finding (BROKEN): a colony linked in the Species Guide to a morph its name doesn't spell (a bin named "Zebra" holding
// Chocolate Zebras: Overview › 📖 Change › Chocolate Zebra › ✅ Use For Zebra) can never be split into a new bin: Split ›
// ➕ New Bin, name left blank, is refused "Zebra #2 isn't Zebra's species or morph. Leave New Bin blank for Zebra #2."
// The same happens in Colony Tools › Split Into New Bins. Run: REPO=<checkout> node f3-relinked-split.js
const L = require("./lib.js"); const { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Zebra", count: 40 });
  console.log("linked on Add:", a.bins()[0].d.guide);
  // the colony's Species Guide › Change › Chocolate Zebra › Use For Zebra
  await L.open(a, "Zebra"); a.$("#gpick").click(); await tick(150);
  a.put("#gq", "Chocolate Zebra"); await tick(150);
  const row = a.$$("[data-gid]").find((x) => x.dataset.gid === "maculatum-chocolate"); if (!row) throw new Error("no Chocolate Zebra row"); row.click(); await tick(150);
  const use = a.$$("[data-guse]").find((x) => x.dataset.guse === "maculatum-chocolate"); console.log("button:", use && use.textContent.trim()); use.click(); await tick(400);
  console.log("relinked:", a.toast(), "→", a.bins()[0].d.guide);
  await L.closeAll(a);
  const t = await L.logEv(a, "Zebra", "Split", { qty: 5 });
  console.log(/Split 5/.test(t) ? "ok  " : "BAD ", "Split › ➕ New Bin (name blank):", t);
  // Colony Tools › Split Into New Bins
  await L.closeAll(a); await a.tab("colonies"); a.$('[data-isotool="tools"]').click(); await tick(100); a.$('[data-isotool="split"]').click(); await tick(120);
  a.put("#sp_from", "Zebra"); a.put("#sp_n", "1"); a.put("#sp_each", "5"); await tick(40); await a.click("#sp_go", 600);
  console.log(/Split 5/.test(a.toast()) ? "ok  " : "BAD ", "Colony Tools › Split Into New Bins (name blank):", a.toast());
  console.log("bins:", a.bins().map((b) => `${b.name} ${b.d.count}`).join(", "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
