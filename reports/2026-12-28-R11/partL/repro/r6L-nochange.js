// R6 part L, class "saves that change what wasn't touched": every Leaflitter Edit screen opened on older-shape records and
// saved with no change. Every stored field of every list (and the phone's page storage) is diffed before and after.
// Run: REPO=<checkout> node r6L-nochange.js   → out/r6L-nochange.txt
const { app, tick, show, filesOf } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return { _raw: x.description }; } };
function snap(a) {
  const o = {};
  for (const k of ["tanks", "log", "supplies", "deleted"]) for (const x of a.lists()[k] || []) o[`${k}:${x.uid}`] = { summary: x.summary, status: x.status, d: P(x) };
  const ls = {}; for (let i = 0; i < a.w.localStorage.length; i++) { const k = a.w.localStorage.key(i); ls[k] = a.w.localStorage.getItem(k); }
  return { o, ls };
}
function diff(p, q) {
  const out = [];
  for (const k of new Set([...Object.keys(p.o), ...Object.keys(q.o)])) {
    const x = p.o[k], y = q.o[k];
    if (!x) { out.push(`${k} ADDED ${show(y.summary)}`); continue; }
    if (!y) { out.push(`${k} REMOVED ${show(x.summary)}`); continue; }
    if (x.summary !== y.summary) out.push(`${k} summary ${show(x.summary)} → ${show(y.summary)}`);
    if (x.status !== y.status) out.push(`${k} status ${show(x.status)} → ${show(y.status)}`);
    for (const f of new Set([...Object.keys(x.d), ...Object.keys(y.d)])) if (JSON.stringify(x.d[f]) !== JSON.stringify(y.d[f])) out.push(`${k} ${f} ${show(x.d[f])} → ${show(y.d[f])}`);
  }
  for (const k of new Set([...Object.keys(p.ls), ...Object.keys(q.ls)])) if (p.ls[k] !== q.ls[k] && !/lastOpen|seen|tab|toast|pref\.moneyView|scroll/i.test(k)) out.push(`localStorage ${k} ${String(p.ls[k]).slice(0, 80)} → ${String(q.ls[k]).slice(0, 80)}`);
  return out;
}
const report = (label, toast, d) => say(`${d.length ? "WROTE " : "KEPT  "} ${label} → ${show(toast)}${d.length ? `\n         ${d.join("\n         ")}` : ""}`);

const BINS = [
  ["dairy cow", { id: "n1", added: "2026-12-01", count: 40 }], // the HA chat's lower case name
  ["Rubber  Ducky", { id: "n2", added: "2026-12-01", count: 30 }], // two spaces
  ["Zebra / Magic Potion", { id: "n3", added: "2026-12-01", count: 30 }], // an old name with two lines in it (before the line rule)
  ["Sell Kept", { id: "n4", added: "2026-12-01", count: 60, sell: { size: "10", price: "12" } }],
  ["Tgt Half", { id: "n5", added: "2026-12-01", count: 30, tgt: { t: ["", "80"] } }],
  ["Tgt Reversed", { id: "n6", added: "2026-12-01", count: 30, tgt: { t: [80, 70] } }],
  ["Tgt Text", { id: "n7", added: "2026-12-01", count: 30, tgt: { moist: "Humid", t: "70-80" } }],
  ["Split Added", { id: "n8", added: "Dec 24, 2026", count: 5, parent: "Dairy Cow" }], // what Split and isopod_add write
  ["Note Spaces", { id: "n9", added: "2026-12-01", count: 30, notes: "  mist the left side  " }],
  ["Gen Number", { id: "n10", added: "2026-12-01", count: 30, line: "A", gen: 2 }],
  ["Every Numbers", { id: "n11", added: "2026-12-01", count: 30, every: { mist: 3, protein: 14, calcium: 0 } }],
  ["Count Spaces", { id: "n12", added: "2026-12-01", count: " 40 " }],
  ["Count Zero Text", { id: "n13", added: "2026-12-01", count: "0" }],
  ["Starter Dollar", { id: "n14", added: "2026-12-01", count: 30, starterPrice: "$25", starterSize: "10" }],
  ["Quarantine No Days", { id: "n15", added: "2026-12-01", count: 30, quarantine: { since: "2026-12-01" } }],
  ["Springtail Lower", { id: "n16", added: "2026-12-01", count: "", kind: "springtail", mixed: "true" }],
  ["Long " + "x".repeat(230), { id: "n17", added: "2026-12-01", count: 30 }], // over the 200 cap
  ["Moist Caps", { id: "n18", added: "2026-12-01", count: 30, moisture: "Damp", from: "  Kim  " }],
];
const LOG = [
  { summary: "Dec 10 · dairy cow · Count Update 40 adults", d: { type: "event", id: "l1", date: "2026-12-10", species: "dairy cow", event: "Count Update", qty: "40 adults" } },
  { summary: "Dec 11 · dairy cow · Treatment 14 days", d: { type: "event", id: "l2", date: "2026-12-11", species: "dairy cow", event: "Treatment", qty: "14 days", note: "mites" } },
  { summary: "Dec 12 · Sell Kept · Sold 5 · $25 · → kim", d: { type: "event", id: "l3", date: "2026-12-12", species: "Sell Kept", event: "Sold", qty: 5, price: "$25", buyer: "kim", fee: "2.50", platform: "facebook", ship: { date: "2026-12-13", pack: "heat", carrier: "USPS", track: "9400 1000 0000" }, doa: { date: "2026-12-15", n: 1, refund: 5, note: "cold box" } } },
  { summary: "Dec 12 · Sell Kept · Traded 3 · → Lee", d: { type: "event", id: "l4", date: "2026-12-12", species: "Sell Kept", event: "Traded", qty: "3", buyer: "Lee" } },
  { summary: "Dec 13 · Sell Kept · Bought 10 · $30 · Starter Culture", d: { type: "event", id: "l5", date: "2026-12-7", species: "Sell Kept", event: "Bought", qty: 10, price: 30, what: "starter culture", cat: "Isopods", seller: "bob" } },
  { summary: "Dec 14 · Sell Kept · Loss 1,5", d: { type: "event", id: "l6", date: "2026-12-14", species: "Sell Kept", event: "Loss", qty: "1,5" } },
  { summary: "Dec 15 · Sell Kept · Protein · Fish Flakes", d: { type: "event", id: "l7", date: "2026-12-15", species: "Sell Kept", event: "Protein", what: "fish flakes", note: "  half a pinch  " } },
  { summary: "Dec 16 · Sell Kept · Sold 2 · $25.5", d: { type: "event", id: "l8", date: "2026-12-16", species: "Sell Kept", event: "Sold", qty: 2, price: 25.5, fee: 0, ship: { date: "Dec 16" } } },
  { summary: "Dec 16 · Sell Kept · Sold 2 · $10", d: { type: "event", id: "l9", date: "2026-12-16", species: "Sell Kept", event: "Sold", qty: 2, price: 10, ship: { pack: "Heat", track: "1Z 999 AA1" } } },
  { summary: "Dec 17 · Sell Kept · Split 5 → Split Added", d: { type: "event", id: "l10", date: "2026-12-17", species: "Sell Kept", event: "Split", qty: 5, to: "Split Added" } },
  { summary: "Dec 18 · Sell Kept · Count Update 0", d: { type: "event", id: "l11", date: "2026-12-18", species: "Sell Kept", event: "Count Update", qty: 0 } },
  { summary: "Dec 19 · Sell Kept · Mancae Spotted", d: { type: "event", id: "l12", date: "2026-12-19", species: "Sell Kept", event: "Mancae Spotted" } },
];
const SUP = [
  { summary: "leaf litter", d: { id: "s1", qty: 2, low: 1 } }, // lower case, as the HA chat wrote it
  { summary: "Leaf Mix", d: { id: "s2", qty: "2 bags", low: "1", expires: "Jan 2027", prepared: "Dec 1" } },
  { summary: "Cuttlebone", d: { id: "s3", qty: 3, low: 1, unit: "pieces", prep: "Baked", note: " top shelf " } },
];
const LISTS = { tanks: BINS.map(([summary, d]) => ({ summary, d })), log: LOG, supplies: SUP };

(async () => {
  const a = await app({ files: filesOf(LISTS) });
  const reset = async () => { await a.closeAll(); await a.seed(LISTS); };
  // 1. Edit Bin, Save with no change
  for (const [name] of BINS) {
    await reset();
    try { await a.open(name); } catch (e) { say(`Edit Bin ${show(name.slice(0, 30))}: ${e.message}`); continue; }
    await a.click("#editbtn", 120);
    if (!a.$("#edsave")) { say(`Edit Bin ${show(name.slice(0, 30))}: no Save`); continue; }
    const s0 = snap(a); await a.click("#edsave", 300); const t = a.toast(); await tick(100);
    report(`Edit Bin ${show(name.slice(0, 40))} no change`, t, diff(s0, snap(a)));
  }
  // 2. Edit Entry (✏️ in the Log tab), Save with no change
  for (const x of LOG) {
    await reset(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === x.d.id);
    const b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) { say(`Edit Entry ${show(x.summary)}: no ✏️`); continue; }
    await a.click(b, 150);
    const boxes = Object.fromEntries(a.$$("[id^=le_]").filter((el) => !/_l$/.test(el.id)).map((el) => [el.id.slice(3), el.value]));
    const s0 = snap(a); await a.click("#lesave", 300); const t = a.toast(); await tick(100);
    report(`Edit Entry ${show(x.summary)} no change (boxes ${show(boxes)})`, t, diff(s0, snap(a)));
  }
  // 3. Edit Supply, Save with no change
  for (const x of SUP) {
    await reset(); await a.tab("more");
    const b = a.$$("[data-supedit]").find((el) => (el.getAttribute("aria-label") || "").endsWith(x.summary) || (el.getAttribute("aria-label") || "").includes(`: ${x.summary}`));
    if (!b) { say(`Edit Supply ${show(x.summary)}: no ✏️ (${a.$$("[data-supedit]").map((e) => e.getAttribute("aria-label")).join(" | ")})`); continue; }
    await a.click(b, 150);
    const boxes = Object.fromEntries(a.$$(".overlay input, .overlay select").filter((y) => y.id).map((y) => [y.id, y.value]));
    const s0 = snap(a); await a.click("#susave", 300); const t = a.toast(); await tick(100);
    report(`Edit Supply ${show(x.summary)} no change (boxes ${show(boxes)})`, t, diff(s0, snap(a)));
  }
  // 4. a sale: Change Shipping and the DOA report's Change, saved with no change
  const SELL = a.w.ARC.ISOSELL;
  for (const id of ["l3", "l8", "l9"]) {
    for (const form of ["ship", "doa"]) {
      await reset();
      const it = a.lists().log.find((y) => P(y).id === id);
      SELL.go(a.card, "saled", { isoSaleUid: it.uid }); await tick(150);
      a.card._state.isoSaleForm = form; a.card._render(); await tick(100);
      const go = a.$(form === "ship" ? "#sd_shipgo" : "#sd_doago"); if (!go) { say(`Sale ${id} ${form}: no Save`); continue; }
      const boxes = Object.fromEntries(a.$$("[id^=sd_]").filter((y) => "value" in y && y.tagName !== "BUTTON").map((y) => [y.id, y.value]));
      const s0 = snap(a); await a.click(go, 300); const t = a.toast() || (a.card._lastToast || ""); await tick(100);
      report(`Sale ${id} ${form === "ship" ? "Change Shipping" : "DOA Change"} no change (boxes ${show(boxes)})`, t, diff(s0, snap(a)));
    }
  }
  // 5. Care card: ✏️ Edit Care, Save with no change (a care card with a number and a list in it)
  {
    const L2 = { ...LISTS, tanks: [...LISTS.tanks, { summary: "Care Mixed", d: { id: "c1", added: "2026-12-01", count: 30, care: { name: "Porcellio laevis", temperature: 75, diet: ["leaves", "fish flakes"], moisture: " damp " } } }] };
    await a.closeAll(); await a.seed(L2); await a.open("Care Mixed");
    if (a.$("#editcare")) { await a.click("#editcare", 120); const boxes = Object.fromEntries(a.$$("[id^=ce_]").map((y) => [y.id, y.value])); const s0 = snap(a); await a.click("#cesave", 300); report(`Edit Care "Care Mixed" no change (boxes ${show(boxes)})`, a.toast(), diff(s0, snap(a))); }
    else say("Edit Care: no ✏️ Edit Care button");
  }
  // 6. Available List: open, change nothing, Copy
  {
    await reset();
    SELL.go(a.card, "avail", {}); await tick(200);
    const s0 = snap(a); const cp = a.$("#isoavcopy") || a.$$("button").find((b) => /Copy/.test(b.textContent) && b.closest(".isotool, #isotoolov, .modal, .overlay"));
    if (!cp) say(`Available List: no Copy button (${a.$$("button").map((b) => b.id || b.textContent.trim().slice(0, 12)).join(" | ")})`);
    else { await a.click(cp, 400); report(`Available List, nothing typed, ${show(cp.textContent.trim())}`, a.toast(), diff(s0, snap(a))); }
  }
  // 7. Buyer Book: open Kim's page, Save Note with no change
  {
    await reset(); const k = SELL.keyOf ? SELL.keyOf("kim") : "kim";
    SELL.go(a.card, "buyer", { isoBuyer: k }); await tick(200);
    if (!a.$("#bb_notesave")) say(`Buyer Book: no Save Note for ${k}`);
    else { const s0 = snap(a); await a.click("#bb_notesave", 300); report(`Buyer Book "kim" Save Note no change`, a.toast(), diff(s0, snap(a))); }
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r6L-nochange.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
