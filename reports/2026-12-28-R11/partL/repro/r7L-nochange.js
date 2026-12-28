// R7 part L, class "saves that change what wasn't touched", the Edit screens and shapes R6 didn't open:
//  1. Edit Entry on more old shapes (lower-case events, yearless dates, text prices and fees, outer spaces, a platform or
//     category the select doesn't list, an open order, an Arrived entry, Selected / Mold / Top-Up / Note kinds);
//  2. an open order's 📦 Arrived → Save with the boxes as drawn, on older order shapes (text dates, "10 adults");
//  3. the Pet Sitter Sheet's details, saved with nothing typed, on an older sitter file;
//  4. Edit Bin on shapes R6 didn't try.
// Every stored field of every list (and the phone's page storage) is diffed before and after.
// Run: REPO=<checkout> node r7L-nochange.js   → out/r7L-nochange.txt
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
    for (const f of new Set([...Object.keys(x.d), ...Object.keys(y.d)])) if (JSON.stringify(x.d[f]) !== JSON.stringify(y.d[f])) out.push(`${k} ${f} ${String(show(x.d[f])).slice(0, 120)} → ${String(show(y.d[f])).slice(0, 120)}`);
  }
  for (const k of new Set([...Object.keys(p.ls), ...Object.keys(q.ls)])) if (p.ls[k] !== q.ls[k] && !/lastOpen|seen|tab|toast|pref\.moneyView|scroll/i.test(k)) out.push(`localStorage ${k} ${String(p.ls[k]).slice(0, 80)} → ${String(q.ls[k]).slice(0, 80)}`);
  return out;
}
const report = (label, toast, d) => say(`${d.length ? "WROTE " : "KEPT  "} ${label} → ${show(toast)}${d.length ? `\n         ${d.join("\n         ")}` : ""}`);

const BINS = [
  ["Dairy Cow", { id: "b1", added: "2026-12-01", count: 40 }],
  ["Zebra", { id: "b2", added: "2026-12-01", count: 30, line: "line b", gen: "f2" }],
  ["Every Text", { id: "b3", added: "2026-12-01", count: 30, every: { mist: "7", protein: "every 14 days", calcium: "30 days", topup: "" } }],
  ["Exact Text", { id: "b4", added: "2026-12-01", count: 30, maintExact: "true" }],
  ["Count Tilde", { id: "b5", added: "December 1, 2026", count: "~1.5k" }],
  ["Problem Old", { id: "b6", added: "2026-12-01", count: 30, problem: "mites: grain mites", mancae: "Dec 15", topup: "12/20/2026" }],
  ["Quar Strings", { id: "b7", added: "2026-12-01", count: 30, quarantine: { since: "2026-12-20", days: "28" } }],
  ["Tgt Medium Space", { id: "b8", added: "2026-12-01", count: 30, tgt: { moist: "medium ", t: ["70", "80"] } }],
  ["Care Error", { id: "b9", added: "2026-12-01", count: 30, care: { error: "timeout" }, guide: "no-such-entry" }],
  ["Starter Each", { id: "b10", added: "2026-12-01", count: 30, starterPrice: "12.99 each", starterSize: "10 adults" }],
];
const L1 = (id, date, ev, extra = {}, summary) => ({ summary: summary || `${date} · Dairy Cow · ${ev}`, d: { type: "event", id, date, species: "Dairy Cow", event: ev, ...extra } });
const LOG = [
  L1("e1", "2026-12-10", "protein", { what: "fish flakes" }, "Dec 10 · Dairy Cow · protein · fish flakes"),
  L1("e2", "2026-12-10", "misted & fed", {}, "Dec 10 · Dairy Cow · misted & fed"),
  L1("e3", "Dec 7", "Calcium", { what: "cuttlebone" }, "Dec 7 · Dairy Cow · Calcium · cuttlebone"),
  L1("e4", "2026-12-11", "Mold / Mites", { note: "  grain mites  " }),
  L1("e5", "2026-12-12", "Litter / Substrate Top-Up", { what: "oak leaves" }),
  L1("e6", "2026-12-12", "Selected", { qty: "5 kept" }),
  L1("e7", "2026-12-13", "Note", { note: "n".repeat(2500) }),
  L1("e8", "2026-12-13", "Bought", { qty: "10 adults", price: "12.99 each", cat: "isopods", what: "  starter culture  ", platform: "facebook", seller: "Kim" }),
  L1("e9", "2026-12-14", "Sold", { qty: 5, price: 25, fee: "$1.50", buyer: "  Kim  ", platform: "craigslist" }),
  L1("e10", "Dec 15", "Sold", { qty: 2, price: 10 }, "Dec 15 · Dairy Cow · Sold 2 · $10"),
  L1("e11", "2026-12-15", "Traded", { qty: 3, what: "for 5 zebra", buyer: "Lee" }),
  L1("e12", "2026-12-16", "Loss", { qty: "3 adults" }),
  L1("e13", "2026-12-16", "Bought", { qty: 10, price: 30, order: "open", what: "Dairy Cow" }),
  L1("e14", "2026-12-17", "Arrived", { qty: 8, pair: "e99", note: "2 Dead On Arrival" }),
  L1("e15", "2026-12-18", "Count Update", { qty: "~40" }),
  L1("e16", "2026-12-18", "Problem Cleared", { note: "" }),
  { summary: "Dec 7 · Dairy Cow · Added · ~about 40", d: null }, // summary-only (the first card's shape)
];
const ORDERS = [
  ["o1", "2026-12-20", 10],
  ["o2", "Dec 20", 11],
  ["o3", "2026/12/20", 12],
  ["o4", "12/20/2026", 13],
  ["o5", "2026-12-20", "14 adults"],
  ["o6", "December 20", 15],
];
const mk = (lists) => ({ tanks: lists.tanks, log: lists.log.map((x) => (x.d === null ? { summary: x.summary, description: "" } : x)), supplies: lists.supplies || [] });
const LISTS = mk({ tanks: BINS.map(([summary, d]) => ({ summary, d })), log: LOG });

(async () => {
  const a = await app({ files: filesOf(LISTS) });
  const reset = async (L = LISTS) => { await a.closeAll(); await a.seed(L); };
  // 1. Edit Entry
  say("== 1. Edit Entry → Save with nothing changed");
  for (const x of LOG) {
    await reset(); await a.tab("log");
    const it = a.lists().log.find((y) => (x.d ? P(y).id === x.d.id : y.summary === x.summary));
    const b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) { say(`(no ✏️) Edit Entry ${show(x.summary.slice(0, 70))}${it ? "" : " (not in the list)"}`); continue; }
    await a.click(b, 150);
    const boxes = Object.fromEntries(a.$$("[id^=le_]").filter((el) => !/_l$/.test(el.id)).map((el) => [el.id.slice(3), String(el.value).length > 40 ? `${el.value.slice(0, 20)}…(${el.value.length})` : el.value]));
    if (!a.$("#lesave")) { say(`(no Save) Edit Entry ${show(x.summary.slice(0, 70))} boxes ${show(boxes)}`); continue; }
    const s0 = snap(a); await a.click("#lesave", 300); const t = a.toast(); await tick(100);
    report(`Edit Entry ${show(x.summary.slice(0, 70))} (boxes ${show(boxes)})`, t, diff(s0, snap(a)));
  }
  // 2. open orders: 📦 Arrived → Save with the boxes as drawn
  say("\n== 2. An open order: 📦 Arrived, then Save with the boxes as drawn");
  for (const [id, date, qty] of ORDERS) {
    const L = mk({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [{ summary: `${date} · Dairy Cow · Bought ${qty} · $30`, d: { type: "event", id, date, species: "Dairy Cow", event: "Bought", qty, price: 30, order: "open" } }] });
    await reset(L); await a.open("Dairy Cow");
    const head = (a.$$(".modal .kv.order").map((el) => el.textContent.replace(/\s+/g, " ").trim())[0]) || "(no On Order row)";
    const arr = a.$("[data-arrive]"); if (!arr) { say(`order ${id} (date ${show(date)}, qty ${show(qty)}): ${show(head)} · no 📦 Arrived`); continue; }
    await a.click(arr, 120);
    const boxes = { date: (a.$("#oarrdate") || {}).value, alive: (a.$("#oalive") || {}).value, doa: (a.$("#odoa") || {}).value };
    await tick(1600); // (past the card's 1.5 s double-tap guard, keyed per bin)
    const s0 = snap(a); await a.click("#oarrsave", 400); const t = a.toast(); await tick(100);
    report(`order ${id} (date ${show(date)}, qty ${show(qty)}): row ${show(head)} · boxes ${show(boxes)}`, t, diff(s0, snap(a)).filter((l) => !/ADDED/.test(l) || true));
  }
  // 3. Pet Sitter Sheet details, saved with nothing typed
  say("\n== 3. Pet Sitter Sheet: Save with nothing typed, on an older sitter file");
  {
    await reset();
    const old = { owner: { name: "  Stephen  ", phone: "(480) 555-0100" }, backup: { name: "Kim", phone: "480.555.0101" }, vet: { name: "", phone: "" }, notes: "Mist daily. " + "n".repeat(2400), itemNotes: { b1: "  half a pinch  " } };
    try { await a.A.sitterSave(old); } catch (e) { say(`sitterSave: ${e.message}`); }
    const before = JSON.stringify(a.A.sitterLoad());
    await a.w.IsoSitter.open(); await tick(150);
    const D = a.w.document; const boxes = Object.fromEntries([...D.querySelectorAll("[id^=st_]")].filter((el) => "value" in el && el.tagName !== "BUTTON").map((el) => [el.id, String(el.value).length > 40 ? `${el.value.slice(0, 20)}…(${el.value.length})` : el.value]));
    D.getElementById("stsave").click(); await tick(200);
    const after = JSON.stringify(a.A.sitterLoad());
    const bo = JSON.parse(before), af = JSON.parse(after), dd = [];
    for (const k of new Set([...Object.keys(bo), ...Object.keys(af)])) if (JSON.stringify(bo[k]) !== JSON.stringify(af[k])) dd.push(`sitter ${k} ${show(bo[k]).slice(0, 90)} → ${show(af[k]).slice(0, 90)}${k === "notes" ? ` (${String(bo[k] || "").length} → ${String(af[k] || "").length} chars)` : ""}`);
    report(`Pet Sitter Sheet Save, nothing typed (boxes ${show(boxes)})`, a.toast(), dd);
    if (D.getElementById("stclose")) D.getElementById("stclose").click(); await tick(60);
  }
  // 4. Edit Bin on more shapes
  say("\n== 4. Edit Bin → Save with nothing changed");
  for (const [name] of BINS) {
    await reset();
    try { await a.open(name); } catch (e) { say(`Edit Bin ${show(name)}: ${e.message}`); continue; }
    await a.click("#editbtn", 120);
    if (!a.$("#edsave")) { say(`Edit Bin ${show(name)}: no Save`); continue; }
    const s0 = snap(a); await a.click("#edsave", 300); const t = a.toast(); await tick(100);
    report(`Edit Bin ${show(name)}`, t, diff(s0, snap(a)));
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r7L-nochange.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
