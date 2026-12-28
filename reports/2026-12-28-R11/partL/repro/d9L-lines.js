// D9 step 1, Leaflitter, the owner's hard rule: junk in any field must never let two lines or species mix. Every field
// that names what goes into a bin, with junk around another species' name: Purchase → What (into Dairy Cow, guide-linked,
// and into Kim, a name the guide can't place), the voice script's what, Split → New Bin name, Edit Bin → Line /
// Generation, Edit Entry → What on a Bought. MIXED = the animals went in, HELD = refused.
// Run: REPO=<checkout> node d9L-lines.js   → out/d9L-lines.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const BASE = () => ({
  tanks: [
    { summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, guide: "laevis-dairy-cow", updated: 1, v: 1 } },
    { summary: "Kim", d: { id: "b2", added: "2026-12-01", count: 20, updated: 1, v: 1 } },
    { summary: "Zebra", d: { id: "b3", added: "2026-12-01", count: 20, guide: "armadillidium-maculatum", updated: 1, v: 1 } },
  ], log: [], supplies: [],
});
// what a person might type: another species / morph / line dressed up with junk, and the plain words that are allowed
const OTHER = ["Orange Dairy Cow", "Cubaris", "Zebra", "ZEBRA", "Zebras", " Zebra ", "Zebra 🐛", "🐛 Zebra", "Zebra\nDairy Cow", "Dairy Cow\nZebra", "Dairy Cow x Zebra", "Dairy Cow/Zebra",
  "Dairy Cow + Zebra", "Restock Zebra", "Starter Culture (Zebra)", "10 Zebra", "Zebra Starter Culture", "Culture Of Zebra", "Isopods: Zebra", "Dairy Cow F2", "Dairy Cow Line B", "Dairy Cow (Zebra)",
  "D\u0430iry Cow", "Dairy\u200bCow Orange", "Dairy-Cow-Orange", "Dairy Cow, Orange", "Dairy Cow Orange", "Orange", "Powder Blue", "12/26", "75g", "-5", "½"];
const OK = ["Starter Culture", "10 Adults", "Dairy Cow", "dairy cows", "Isopods", "Restock", "Culture", "🐛", "   "];

(async () => {
  const a = await app({ freeColonies: 50 });
  const cnt = (n) => String((a.bin(n) || { d: {} }).d.count);
  const purchase = async (bin, what) => {
    await a.seed(BASE()); await a.closeAll(); await a.tab("money"); await a.click("#buyopen", 100);
    a.type("#bfor", bin); a.type("#bcat", "Isopods"); await tick(30);
    a.$("#bwhat").value = what; a.$("#bwhat").dispatchEvent(new a.w.Event("input", { bubbles: true }));
    a.type("#bqty", "5"); a.type("#bprice", "20"); await tick(30);
    const c0 = cnt(bin); await a.click("#bsave", 300); const t = a.toast();
    if (a.$("#bsave")) { await a.click("#bsave", 300); }
    return { c0, c1: cnt(bin), t, t2: a.toast(), typed: a.logs().filter((x) => x.d.event === "Bought").map((x) => x.d.what).pop() };
  };
  for (const bin of ["Dairy Cow", "Kim"]) {
    for (const w of [...OTHER, ...OK]) {
      const r = await purchase(bin, w);
      const mixed = r.c1 !== r.c0;
      const expectOk = OK.includes(w) || (bin === "Kim" && false);
      say(`${mixed ? (expectOk ? "OK-IN " : "MIXED ") : (expectOk ? "HELD? " : "HELD  ")} Purchase What ${show(w)} into ${bin}: ${r.c0} → ${r.c1} · ${show(r.t)}${r.t2 !== r.t ? ` · 2nd Save ${show(r.t2)}` : ""}${mixed ? ` · saved What ${show(r.typed)}` : ""}`);
    }
  }
  // the voice script (script.isopod_log's JS copy)
  for (const w of OTHER) {
    await a.seed(BASE());
    const c0 = cnt("Dairy Cow");
    const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "5", price: "20", what: w, cat: "Isopods" }); a.A.local.notify(); await tick(60);
    const c1 = cnt("Dairy Cow");
    say(`${c1 !== c0 ? "MIXED " : "HELD  "} isopod_log Bought what ${show(w)} into Dairy Cow: ${c0} → ${c1} · ${show(r.ok ? "ok" : r.error)}`);
  }
  // Split → New Bin name (from Dairy Cow)
  for (const nm of ["Zebra 2", "Orange Dairy Cow", "Dairy Cow\nZebra", "Dairy Cow 🐛", "Dairy Cow 12/26", "Dairy Cow x Zebra", "D\u0430iry Cow 2", "Kim 2", "Dairy Cow F2", "Dairy Cow B", "Dairy Cow (2)", "   "]) {
    await a.seed(BASE()); await a.open("Dairy Cow"); a.type("#ev", "Split"); await tick(60);
    a.type("#qty", "5"); a.type("#fsplit", "\u0001new"); await tick(40);
    if (a.$("#fsplitnew")) { a.$("#fsplitnew").value = nm; a.$("#fsplitnew").dispatchEvent(new a.w.Event("input", { bubbles: true })); }
    await a.click("#logbtn", 350);
    const nb = a.bins().filter((x) => !["Dairy Cow", "Kim", "Zebra"].includes(x.name)).map((x) => `${x.name}=${x.d.count}`);
    say(`${nb.length ? "NEWBIN" : "HELD  "} Split New Bin ${show(nm)}: ${show(a.toast())} · new bins ${show(nb)}`);
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-lines.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
