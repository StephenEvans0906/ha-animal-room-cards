// R7 part L, "junk that gets through" the voice scripts' JS copies (IsopodLogic.isoLog via script.isopod_log,
// IsoScripts.isopodAdd via script.isopod_add): values D9's junk list didn't hold (exponent and hex numbers, JSON numbers
// HA passes as numbers, very long text, odd events, a two-line Line, far dates), and the same values in the phone's
// Log form boxes for comparison.
// Run: REPO=<checkout> node r7L-voice.js   → out/r7L-voice.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const BASE = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, updated: 1, v: 1 } }], log: [], supplies: [] };
const cut = (v) => { const s = typeof v === "string" ? v : JSON.stringify(v); return s && s.length > 140 ? `${s.slice(0, 100)}… (${s.length} chars)` : s; };

(async () => {
  const a = await app();
  const run = (s, d) => a.w.IsoScripts.runScript(a.A.store, s, d);
  const LOGTRY = [
    ["Sold price 1e3", { event: "Sold", quantity: "5", price: "1e3" }],
    ["Sold price 0x10", { event: "Sold", quantity: "5", price: "0x10" }],
    ["Sold price Infinity", { event: "Sold", quantity: "5", price: "Infinity" }],
    ["Sold price number 1e9", { event: "Sold", quantity: "5", price: 1e9 }],
    ["Sold price number 0.001", { event: "Sold", quantity: "5", price: 0.001 }],
    ["Sold quantity number 1.5", { event: "Sold", quantity: 1.5, price: "30" }],
    ["Sold quantity 1e2", { event: "Sold", quantity: "1e2", price: "30" }],
    ["Sold quantity number -0", { event: "Sold", quantity: -0, price: "30" }],
    ["Sold fee bigger than price", { event: "Sold", quantity: "5", price: "10", fee: "50" }],
    ["Sold buyer 5000 chars", { event: "Sold", quantity: "5", price: "10", buyer: "B".repeat(5000) }],
    ["Protein what 5000 chars", { event: "Protein", what: "W".repeat(5000) }],
    ["Note note 100000 chars", { event: "Note", note: "n".repeat(100000) }],
    ["event lower case sold", { event: "sold", quantity: "5", price: "10" }],
    ["event unknown", { event: "Teleported", quantity: "5" }],
    ["Count Update 1e3", { event: "Count Update", quantity: "1e3" }],
    ["Count Update number 40.5", { event: "Count Update", quantity: 40.5 }],
    ["date yesterday", { event: "Protein", date: "yesterday" }],
    ["date Dec 99", { event: "Protein", date: "Dec 99" }],
    ["date 1999-01-01", { event: "Protein", date: "1999-01-01" }],
    ["Treatment quantity 1e3", { event: "Treatment", quantity: "1e3", note: "mites" }],
    ["Bought what Orange Dairy Cow", { event: "Bought", quantity: "5", price: "10", what: "Orange Dairy Cow" }],
    ["Bought what Cubaris", { event: "Bought", quantity: "5", price: "10", what: "Cubaris" }],
  ];
  say("== isopod_log (species Dairy Cow)");
  for (const [what, data] of LOGTRY) {
    await a.seed(BASE);
    const r = await run("isopod_log", { species: "Dairy Cow", ...data }); a.A.local.notify(); await tick(100);
    const e = a.logs().filter((x) => x.d.type === "event").pop(), bn = a.bin("Dairy Cow"), m = a.card._model();
    say(`${what} → ${r && r.ok ? "ok" : `refused ${show(r && r.error)}`}${r && r.ok ? ` · entry ${cut(e && e.d)} · summary ${cut(e && e.summary)} · bin count ${show(bn && a.L.binCount(bn.d).n)} · Money In ${show(m.money.sales.map((x) => x.price))} fee ${show(m.money.sales.map((x) => x.fee))}` : ""}`);
  }
  const ADDTRY = [
    ["count 1e3", { species: "Rubber Ducky", count: "1e3" }],
    ["count number 1.5", { species: "Rubber Ducky", count: 1.5 }],
    ["starterPrice 1e3", { species: "Rubber Ducky", starterPrice: "1e3" }],
    ["starterPrice number 1e9", { species: "Rubber Ducky", starterPrice: 1e9 }],
    ["species 3000 chars", { species: "R".repeat(3000) }],
    ["line A x B (two lines)", { species: "Rubber Ducky", line: "A x B" }],
    ["name with two lines", { species: "Rubber Ducky x Zebra" }],
    ["added 2099-01-01", { species: "Rubber Ducky", added: "2099-01-01" }],
    ["every protein -3", { species: "Rubber Ducky", every: { protein: -3 } }],
    ["every mist 99999", { species: "Rubber Ducky", every: { mist: 99999 } }],
    ["kind beetle", { species: "Rubber Ducky", kind: "beetle" }],
    ["mixed yes", { species: "Rubber Ducky", mixed: "yes" }],
    ["notes 100000 chars", { species: "Rubber Ducky", notes: "n".repeat(100000) }],
    ["quarantine days 99999", { species: "Rubber Ducky", quarantine: { since: "2026-12-20", days: 99999 } }],
  ];
  say("\n== isopod_add");
  for (const [what, data] of ADDTRY) {
    await a.seed(BASE);
    const r = await run("isopod_add", data); a.A.local.notify(); await tick(100);
    const nb = a.bins().find((b) => b.name !== "Dairy Cow");
    say(`${what} → ${r && r.ok ? "ok" : `refused ${show(r && r.error)}`}${r && r.ok && nb ? ` · bin ${cut(nb.name)} ${cut(nb.d)}` : ""}`);
  }
  // the phone's forms, for comparison: the Sale's Price and the Log's How Many with the same values
  say("\n== the phone's Sale form (Dairy Cow → 💵 Sale) for comparison");
  for (const v of ["1e3", "0x10", "Infinity", "1.5e2"]) {
    await a.seed(BASE); await a.open("Dairy Cow");
    const sb = a.$$(".modal button").find((x) => /Sale/.test(x.textContent)); if (!sb) { say("no Sale button"); break; }
    await a.click(sb, 120);
    const q = a.$("#sl_qty") || a.$("#sqty") || a.$$(".modal input").find((x) => /qty|many/i.test(x.id)); const p = a.$("#sl_price") || a.$$(".modal input").find((x) => /price/i.test(x.id));
    if (!q || !p) { say(`Sale form boxes not found (${a.$$(".modal input").map((x) => x.id).join(",")})`); break; }
    a.type(`#${q.id}`, "5"); a.type(`#${p.id}`, v);
    const go = a.$$(".modal button").find((x) => /^(Log|Save|💵)/.test(x.textContent.trim()) && x.id); if (go) await a.click(go, 300);
    say(`Sale Price ${show(v)} → ${show(a.toast())}`);
    await a.closeAll();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r7L-voice.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
