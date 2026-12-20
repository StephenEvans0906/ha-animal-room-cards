// Z7: which popup holds on to memory? Each kind opened and closed K times alone, heap after gc.
// Run: REPO=<checkout> node --expose-gc mem-which.js   (TANKS, PER, PHOTOS, K pick the size)
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick } = L;
(async () => {
  const nt = +(process.env.TANKS || 20), per = +(process.env.PER || 250), K = +(process.env.K || 100);
  const data = L.bigData({ tanks: nt, per, years: 10 }), photos = L.photoRows(data, +(process.env.PHOTOS || 0));
  const snap = () => { global.gc(); global.gc(); return process.memoryUsage().heapUsed / 1e6; };
  for (const kind of (process.env.KINDS || "tank-same,tank-cycle,money,search,edit,export").split(",")) {
    const h = await L.bootApp(data, { photos }); await tick(2500);
    const R = h.R, ids = [...R().querySelectorAll("[data-open]")].map((b) => b.dataset.open);
    const once = async (i) => {
      if (kind === "tank-same") R().querySelector(`[data-open="${ids[0]}"]`).click();
      else if (kind === "tank-cycle") R().querySelector(`[data-open="${ids[i % ids.length]}"]`).click();
      else if (kind === "tank-cycle-noselector") [...R().querySelectorAll("[data-open]")].find((b) => b.dataset.open === ids[i % ids.length]).click();
      else if (kind === "money") R().getElementById("moneyopen").click();
      else if (kind === "search") R().getElementById("searchbtn").click();
      else if (kind === "export") R().getElementById("exportopen").click();
      else if (kind === "edit") { R().querySelector(`[data-open="${ids[0]}"]`).click(); await tick(0); R().getElementById("editbtn").click(); }
      await tick(1); h.close(); if (R().getElementById("close")) h.close();
    };
    for (let i = 0; i < 5; i++) await once(i); await tick(100);
    const a = snap(); for (let i = 0; i < K; i++) await once(i); await tick(200); const b = snap();
    console.log(`${kind.padEnd(11)} ${K} opens: heap ${a.toFixed(1)} → ${b.toFixed(1)} MB, ${(((b - a) * 1000) / K).toFixed(1)} KB per open`);
    h.w.close(); await tick(100);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
