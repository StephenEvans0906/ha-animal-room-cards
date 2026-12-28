// D9 step 1, Leaflitter: the Home Assistant voice scripts (script.isopod_log / script.isopod_add) through their JS copies
// (IsopodLogic.isoLog / IsoScripts.isopodAdd, which test258 keeps in step with HA), with the D9 junk list. For each: did the
// script refuse it, what it stored, and what the card then shows (count, Money In / Spent, Need A Look, the entry's line).
// Run: REPO=<checkout> node d9L-voice.js   → out/d9L-voice.txt
const { app, tick, JUNK, show, health } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const BASE = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, updated: 1, v: 1 } }], log: [], supplies: [] };

(async () => {
  const a = await app();
  const run = (s, d) => a.w.IsoScripts.runScript(a.A.store, s, d);
  const TRY = [
    ["isopod_log Count Update quantity", (v) => ({ species: "Dairy Cow", event: "Count Update", quantity: v })],
    ["isopod_log Sold quantity", (v) => ({ species: "Dairy Cow", event: "Sold", quantity: v, price: "30" })],
    ["isopod_log Sold price", (v) => ({ species: "Dairy Cow", event: "Sold", quantity: "5", price: v })],
    ["isopod_log Sold fee", (v) => ({ species: "Dairy Cow", event: "Sold", quantity: "5", price: "30", fee: v })],
    ["isopod_log Loss quantity", (v) => ({ species: "Dairy Cow", event: "Loss", quantity: v })],
    ["isopod_log Bought price (General)", (v) => ({ species: "", event: "Bought", price: v, what: "Leaf Litter", cat: "Supplies" })],
    ["isopod_log Treatment days", (v) => ({ species: "Dairy Cow", event: "Treatment", quantity: v, note: "mites" })],
    ["isopod_log date", (v) => ({ species: "Dairy Cow", event: "Protein", date: v })],
    ["isopod_add count", (v) => ({ species: "Rubber Ducky", count: v })],
    ["isopod_add starterSize", (v) => ({ species: "Rubber Ducky", starterSize: v })],
    ["isopod_add starterPrice", (v) => ({ species: "Rubber Ducky", starterPrice: v })],
  ];
  for (const [what, mk] of TRY) {
    for (const v of [...JUNK, "1,500", "$1,250.50", "25 each"]) {
      await a.seed(BASE);
      const r = await run(what.startsWith("isopod_add") ? "isopod_add" : "isopod_log", mk(v)); a.A.local.notify(); await tick(120);
      const m = a.card._model();
      const e = a.logs().filter((x) => x.d.type === "event").pop();
      const bn = what.startsWith("isopod_add") ? a.bin("Rubber Ducky") : a.bin("Dairy Cow");
      const c = bn ? a.L.binCount(bn.d) : null;
      const shown = { count: c && c.n, countText: c && c.text, in: m.money.sales.map((x) => x.price), spent: m.money.spends.map((x) => x.price), needLook: m.money.unpriced.length, fee: m.money.sales.map((x) => x.fee) };
      const stored = e ? Object.fromEntries(Object.entries(e.d).filter(([k]) => ["qty", "price", "fee", "date"].includes(k))) : null;
      const binStored = bn ? Object.fromEntries(Object.entries(bn.d).filter(([k]) => ["count", "countNote", "starterSize", "starterPrice"].includes(k))) : null;
      let hp = [];
      if (r && r.ok && ["999999999", "-5", "abc", "25 each"].includes(v)) hp = await health(a, { skipBackup: false, names: [bn ? bn.name : "Dairy Cow"] });
      say(`${what} · ${show(v)} → ${r && r.ok ? "ok" : `refused ${show(r && r.error)}`} · entry ${show(stored)} · bin ${show(binStored)} · card reads ${show(shown)}${hp.length ? ` · DOWNSTREAM ${hp.join(" | ")}` : ""}`);
    }
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-voice.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
