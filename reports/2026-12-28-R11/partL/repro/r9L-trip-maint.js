// R9 part L: a Pet Sitter trip with Maintenance Days on: a job whose real due date is in the trip but moved after it (Later),
// or after the trip but moved into it (Earlier / Closest). Popup row vs tile vs Today vs the Pet Sitter Sheet.
// Run: REPO=<checkout> node r9L-trip-maint.js → out/r9L-trip-maint.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const txt = (el) => { if (!el) return ""; const c = el.cloneNode(true); c.querySelectorAll("style").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
(async () => {
  const a = await app(); const W = a.w;
  const page = () => [...a.sr().children].filter((x) => x.tagName !== "STYLE").map(txt).join(" ");
  // today Thu Dec 24; trip Dec 22 to Dec 30 (last night away Dec 29). Maintenance Day: Thursday (4) only.
  const bins = [["Real 27", "2026-12-20"], ["Real 29", "2026-12-22"], ["Real Jan 1", "2026-12-25"]];
  for (const mode of ["later", "earlier", "closest"]) {
    await a.seed({ tanks: bins.map(([n, lc], i) => ({ summary: n, d: { id: `m${i}`, added: "2026-11-01", count: 30, last_care: lc === "2026-12-25" ? "2026-12-24" : lc, every: lc === "2026-12-25" ? { mist: 8 } : undefined, protein: "2026-12-20", calcium: "2026-12-20" } })), log: [], supplies: [] });
    a.A.maintSave({ days: [4], mode }); await tick(100);
    await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: true, from: "2026-12-22", to: "2026-12-30" }); await tick(150);
    say(`== mode ${mode} · maint ${show(a.A.maint())}`);
    await a.closeAll(); await a.tab("today"); say(`Today: ${show(page().slice(0, 300))}`);
    await a.tab("colonies");
    for (const [n] of bins) {
      const tile = a.$$("[data-open]").filter((x) => x.dataset.open === n).map(txt)[0];
      await a.open(n); const kv = a.$$(".modal .kv").find((x) => txt(x.children[0]).startsWith("Misted")); const big = kv && kv.querySelector(".duebig"); const sm = kv && kv.querySelector(".muted.small"); await a.closeAll();
      let sit = ""; try { const bb = a.card._model().bins.find((x) => x.summary === n); const it = await W.IsoSitter.item(bb, { from: "2026-12-22", to: "2026-12-30", photo: false }); const t = (it.tasks || []).find((x) => x.key === "mist"); sit = t ? t.next : "none"; } catch (e) { sit = e.message; }
      const plan = a.card.dueSchedule(14).map((d) => [d.date, d.items.filter((x) => x.bin === n && x.kind === "Misting").length]).filter((x) => x[1]).map((x) => x[0]);
      say(`  ${n}: tile ${show(tile)} · popup ${show(txt(big))} [${big && big.className}] / ${show(txt(sm))} · sitter mist next ${show(sit)} · dueSchedule misting ${show(plan)}`);
    }
    await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: false, from: "", to: "" }); a.A.maintSave({ days: [] }); await tick(100);
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r9L-trip-maint.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
