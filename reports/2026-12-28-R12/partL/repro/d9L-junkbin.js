// D9 step 1, Leaflitter: Split → New Bin takes a name with no letters ("🐛", "½", "-5", "0", "1,5", "999999999") for the
// new bin. Does a bin named like that then keep its line (Dairy Cow) when other species are bought or split into it?
// Run: REPO=<checkout> node d9L-junkbin.js   → out/d9L-junkbin.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const BASE = () => ({
  tanks: [
    { summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, guide: "laevis-dairy-cow", updated: 1, v: 1 } },
    { summary: "Zebra", d: { id: "b3", added: "2026-12-01", count: 20, guide: "armadillidium-maculatum", updated: 1, v: 1 } },
    { summary: "Kim", d: { id: "b2", added: "2026-12-01", count: 20, updated: 1, v: 1 } },
  ], log: [], supplies: [],
});
(async () => {
  const a = await app({ freeColonies: 50 });
  const cnt = (n) => String((a.bin(n) || { d: {} }).d.count);
  for (const nm of ["🐛", "½", "0", "1,5"]) {
    await a.seed(BASE()); await a.open("Dairy Cow"); a.type("#ev", "Split"); await tick(60);
    a.type("#qty", "5"); a.type("#fsplit", "\u0001new"); await tick(40);
    a.$("#fsplitnew").value = nm; a.$("#fsplitnew").dispatchEvent(new a.w.Event("input", { bubbles: true }));
    await a.click("#logbtn", 350);
    const made = a.bin(nm);
    say(`Split 5 Dairy Cow into new bin ${show(nm)}: ${show(a.toast())} · new bin ${show(made && made.d)}`);
    if (!made) continue;
    // a Purchase of Zebra into it
    await a.closeAll(); await a.tab("money"); await a.click("#buyopen", 100);
    a.type("#bfor", nm); a.type("#bcat", "Isopods"); a.type("#bwhat", "Zebra"); a.type("#bqty", "5"); a.type("#bprice", "20"); await tick(30);
    let c0 = cnt(nm); await a.click("#bsave", 300);
    say(`  ${cnt(nm) !== c0 ? "MIXED" : "HELD "} Purchase 'Zebra' into ${show(nm)}: ${c0} → ${cnt(nm)} · ${show(a.toast())}`);
    // a Split from Zebra into it (an existing bin)
    await a.closeAll(); await a.open("Zebra"); a.type("#ev", "Split"); await tick(60);
    a.type("#qty", "3"); const opts = [...a.$("#fsplit").options].map((o) => o.value + (o.disabled ? " (off)" : "") + ` "${o.textContent.trim()}"`);
    a.type("#fsplit", nm); await tick(40);
    c0 = cnt(nm); await a.click("#logbtn", 300); const t1 = a.toast(); await a.click("#logbtn", 300);
    say(`  ${cnt(nm) !== c0 ? "MIXED" : "HELD "} Split 3 Zebra into ${show(nm)}: ${c0} → ${cnt(nm)} · ${show(t1)} · Into options ${show(opts)}`);
    // a Split from Kim (no guide) into it
    await a.closeAll(); await a.open("Kim"); a.type("#ev", "Split"); await tick(60);
    a.type("#qty", "3"); a.type("#fsplit", nm); await tick(40);
    c0 = cnt(nm); await a.click("#logbtn", 300); const t2 = a.toast(); await a.click("#logbtn", 300);
    say(`  ${cnt(nm) !== c0 ? "MIXED" : "HELD "} Split 3 Kim into ${show(nm)}: ${c0} → ${cnt(nm)} · ${show(t2)}`);
    // the voice script: a Bought of Zebra into it
    const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: nm, event: "Bought", quantity: "5", price: "20", what: "Zebra", cat: "Isopods" }); a.A.local.notify(); await tick(60);
    say(`  ${r.ok ? "MIXED" : "HELD "} isopod_log Bought 'Zebra' into ${show(nm)}: ${show(r.ok ? "ok" : r.error)}`);
  }
  // a bin the guide can't place (Kim) split into a new bin with no letters, then other species into that bin
  for (const nm of ["🐛", "½"]) {
    await a.seed(BASE()); await a.open("Kim"); a.type("#ev", "Split"); await tick(60);
    a.type("#qty", "5"); a.type("#fsplit", "\u0001new"); await tick(40);
    a.$("#fsplitnew").value = nm; a.$("#fsplitnew").dispatchEvent(new a.w.Event("input", { bubbles: true }));
    await a.click("#logbtn", 350);
    const made = a.bin(nm);
    say(`Split 5 Kim into new bin ${show(nm)}: ${show(a.toast())} · new bin ${show(made && made.d)}`);
    if (!made) continue;
    for (const w of ["Zebra", "Dairy Cow", "Cubaris"]) {
      await a.closeAll(); await a.tab("money"); await a.click("#buyopen", 100);
      a.type("#bfor", nm); a.type("#bcat", "Isopods"); a.type("#bwhat", w); a.type("#bqty", "5"); a.type("#bprice", "20"); await tick(30);
      const c0 = cnt(nm); await a.click("#bsave", 300);
      say(`  ${cnt(nm) !== c0 ? "MIXED" : "HELD "} Purchase ${show(w)} into ${show(nm)} (split from Kim): ${c0} → ${cnt(nm)} · ${show(a.toast())}`);
    }
    await a.closeAll(); await a.open("Dairy Cow"); a.type("#ev", "Split"); await tick(60);
    a.type("#qty", "3"); a.type("#fsplit", nm); await tick(40);
    const c0 = cnt(nm); await a.click("#logbtn", 300); const t1 = a.toast(); await a.click("#logbtn", 300);
    say(`  ${cnt(nm) !== c0 ? "MIXED" : "HELD "} Split 3 Dairy Cow into ${show(nm)} (split from Kim): ${c0} → ${cnt(nm)} · ${show(t1)}`);
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-junkbin.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
