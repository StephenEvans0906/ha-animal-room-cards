// R7 part L: isopod_log's JS copy (IsopodLogic.isoLog) with the event name in another case or with outer spaces. The
// line checks (Split / Split In / Arrived need a pair; a Bought's `what` goes through buyCheck) look for the exact event
// name; does a "split in" / "Bought " get past them, and what does the count engine and Money then make of it?
// Run: REPO=<checkout> node r7L-event-case.js   → out/r7L-event-case.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const BASE = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 20 } }], log: [], supplies: [] };
(async () => {
  const a = await app();
  const run = (s, d) => a.w.IsoScripts.runScript(a.A.store, s, d);
  const TRY = [
    ["Split In (exact, control)", { species: "Dairy Cow", event: "Split In", quantity: "5" }],
    ["split in (lower case)", { species: "Dairy Cow", event: "split in", quantity: "5" }],
    ["\"Split In \" (trailing space)", { species: "Dairy Cow", event: "Split In ", quantity: "5" }],
    ["\" Split\" (leading space)", { species: "Zebra", event: " Split", quantity: "5" }],
    ["Bought what Zebra (exact, control)", { species: "Dairy Cow", event: "Bought", quantity: "5", price: "10", what: "Zebra" }],
    ["bought what Zebra (lower case)", { species: "Dairy Cow", event: "bought", quantity: "5", price: "10", what: "Zebra" }],
    ["\"Bought \" what Orange Dairy Cow (trailing space)", { species: "Dairy Cow", event: "Bought ", quantity: "5", price: "10", what: "Orange Dairy Cow" }],
    ["\"Arrived \" (trailing space, no order)", { species: "Dairy Cow", event: "Arrived ", quantity: "5" }],
    ["sold (lower case)", { species: "Dairy Cow", event: "sold", quantity: "5", price: "10" }],
    ["\"Sold \" (trailing space)", { species: "Dairy Cow", event: "Sold ", quantity: "5", price: "10" }],
    ["count update 0 (lower case)", { species: "Dairy Cow", event: "count update", quantity: "0" }],
    ["\"Misted & Fed \" (trailing space)", { species: "Dairy Cow", event: "Misted & Fed " }],
    ["protein (lower case)", { species: "Dairy Cow", event: "protein" }],
  ];
  for (const [what, data] of TRY) {
    await a.seed(BASE);
    const r = await run("isopod_log", data); a.A.local.notify(); await tick(100);
    const e = a.logs().filter((x) => x.d.type === "event").pop(), m = a.card._model();
    const cnt = Object.fromEntries(a.bins().map((b) => [b.name, a.L.binCount(b.d).n]));
    const dc = a.bin("Dairy Cow").d;
    say(`${what} → ${r && r.ok ? "ok" : `refused ${show(r && r.error)}`}${r && r.ok ? ` · stored event ${show(e && e.d.event)} what ${show(e && e.d.what)} · summary ${show(e && e.summary)} · counts ${show(cnt)} · Money In ${show(m.money.sales.map((x) => x.price))} Spent ${show(m.money.spends.map((x) => x.price))} · Dairy Cow last_care ${show(dc.last_care)} protein ${show(dc.protein)}` : ""}`);
    try { const iss = a.A.lineIssues ? a.A.lineIssues() : null; if (iss && iss.length) say(`   lineIssues: ${show(iss)}`); } catch (er) { say(`   lineIssues: ${er.message}`); }
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r7L-event-case.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
