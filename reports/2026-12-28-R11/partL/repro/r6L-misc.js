// R6 part L, smaller cases: quarantine read by the popup and by Edit Bin; Quarantine Days typed with the box unticked;
// what the Sale form's $0 line says next to the Purchase form's.
// Run: REPO=<checkout> node r6L-misc.js   → out/r6L-misc.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
(async () => {
  const a = await app();
  const L = { tanks: [
    { summary: "Q True", d: { id: "q1", added: "2026-12-01", count: 30, quarantine: true } },
    { summary: "Q Since", d: { id: "q2", added: "2026-12-01", count: 30, quarantine: { since: "2026-12-20", days: 28 } } },
    { summary: "Q None", d: { id: "q3", added: "2026-12-01", count: 30 } },
    { summary: "Q Old", d: { id: "q4", added: "2026-12-01", count: 30, quarantine: { since: "Dec 20", days: "28" } } },
  ], log: [], supplies: [] };
  await a.seed(L); await a.tab("colonies");
  for (const n of ["Q True", "Q Since", "Q Old"]) {
    const tile = txt(a.$$("[data-open]").find((x) => x.dataset.open === n));
    await a.open(n); const pop = a.$$(".modal .kv").map(txt).filter((t) => /Quarantine/i.test(t)).concat((txt(a.$(".modal")).match(/[^.]{0,30}Quarantine[^.]{0,40}/) || [""])[0]);
    await a.click("#editbtn", 120); const box = a.$("#ed_q") ? a.$("#ed_q").checked : "(no box)";
    const bb = a.card._model().bins.find((x) => x.summary === n); let sit = null; try { const it = await a.w.IsoSitter.item(bb, { from: "2026-12-26", to: "2027-01-02", photo: false }); sit = (it.donts || []).filter((t) => /Quarantine/.test(t)); } catch (e) { sit = e.message; }
    const avq = (a.w.ARC.ISOSELL.lines(a.card, a.card._model()).find((x) => x.line === n) || {}).quarantine;
    say(`   ${n}: card._quarantine ${show(a.card._quarantine(bb))} · Pet Sitter Sheet ${show(sit)} · Available List treats it as in quarantine: ${show(avq)}`);
    say(`${n} ${show(a.bins().find((b) => b.name === n).d.quarantine)}: tile ${show(tile)} · popup ${show(pop)} · Edit Bin "In Quarantine" ticked: ${show(box)}`);
    await a.closeAll();
  }
  await a.seed(L); await a.open("Q None"); await a.click("#editbtn", 120);
  a.type("#ed_qdays", "30"); await a.click("#edsave", 300);
  say(`Q None: Quarantine Days 30 typed, "In Quarantine" left unticked, Save → ${show(a.toast())} · stored ${show(a.bins().find((b) => b.name === "Q None").d.quarantine)}`);
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r6L-misc.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
