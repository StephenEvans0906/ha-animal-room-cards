// R8 part L (helpers copied from r7L-nochange.js), class "saves that change what wasn't touched": Edit Entry and Edit Bin
// saved with nothing changed (and Edit Bin with only Notes changed) on shapes R7 didn't open: events no form offers (older
// "Misted" / "Fed", "Teleported"), a lower-case "sold" as Home Assistant still stores it, impossible dates ("13/45/2026",
// "Dec 99", "Feb 30"), "1.5k", a renamed "Colony 🐛", schedule text no box takes, a text countBase.
// Every stored field of every list (and the phone's page storage) is diffed before and after.
// Run: REPO=<checkout> node r8L-nochange.js   → out/r8L-nochange.txt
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
  ["Colony 🐛", { id: "b2", added: "2026-12-01", count: 10 }],
  ["Every Odd", { id: "b3", added: "2026-12-01", count: 30, every: { mist: "2.5", protein: "0.4", calcium: "100000 days", topup: "1.5 weeks" } }],
  ["Bad Dates", { id: "b4", added: "2026-12-01", count: 30, last_care: "Dec 99", protein: "Feb 30", calcium: "Jun 31", mancae: "Dec 0" }],
  ["Base Text", { id: "b5", added: "2026-12-01", count: 30, countBase: { n: "30", text: "", at: 1797768000000 } }],
];
const L1 = (id, date, ev, extra = {}, summary) => ({ summary: summary || `${date} · Dairy Cow · ${ev}`, d: { type: "event", id, date, species: "Dairy Cow", event: ev, ...extra } });
const LOG = [
  L1("e1", "2026-12-10", "Misted", {}, "Dec 10 · Dairy Cow · Misted"),
  L1("e2", "2026-12-10", "Fed", { what: "carrot" }, "Dec 10 · Dairy Cow · Fed · carrot"),
  L1("e3", "2026-12-11", "Teleported", { qty: 5 }, "Dec 11 · Dairy Cow · Teleported 5"),
  L1("e4", "2026-12-12", "sold", { qty: 5, price: 10 }, "Dec 12 · Dairy Cow · sold 5 · $10"),
  L1("e5", "13/45/2026", "Sold", { qty: 2, price: 50 }, "Dec 21 · Dairy Cow · Sold 2 · $50"),
  L1("e6", "Dec 99", "Protein", { what: "fish food" }, "Dec 22 · Dairy Cow · Protein · fish food"),
  L1("e7", "Feb 30", "Calcium", {}, "Feb 30 · Dairy Cow · Calcium"),
  L1("e8", "2026-12-14", "Sold", { qty: "1.5k", price: 300 }, "Dec 14 · Dairy Cow · Sold 1.5k · $300"),
  L1("e9", "2026-12-15", "Bought", { qty: 10, price: 30, order: "arrived", arrived: "2026-12-18", what: "Dairy Cow" }, "Dec 15 · Dairy Cow · Bought 10 · $30 · Dairy Cow"),
  L1("e10", "2026-12-16", "Loss", { qty: 2, note: "x".repeat(300) }),
];
const LISTS = { tanks: BINS.map(([summary, d]) => ({ summary, d })), log: LOG, supplies: [] };

(async () => {
  const a = await app({ files: filesOf(LISTS) });
  const reset = async () => { await a.closeAll(); await a.seed(LISTS); };
  say("== 1. Edit Entry → Save with nothing changed");
  for (const x of LOG) {
    await reset(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === x.d.id);
    const b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) { say(`(no ✏️) Edit Entry ${show(x.summary.slice(0, 70))}${it ? "" : " (not in the list)"}`); continue; }
    await a.click(b, 150);
    const boxes = Object.fromEntries(a.$$("[id^=le_]").filter((el) => !/_l$/.test(el.id)).map((el) => [el.id.slice(3), String(el.value).length > 40 ? `${el.value.slice(0, 20)}…(${el.value.length})` : el.value]));
    if (!a.$("#lesave")) { say(`(no Save) Edit Entry ${show(x.summary.slice(0, 70))} boxes ${show(boxes)}`); continue; }
    const s0 = snap(a); await a.click("#lesave", 300); const t = a.toast(); await tick(100);
    report(`Edit Entry ${show(x.summary.slice(0, 70))} (boxes ${show(boxes)})`, t, diff(s0, snap(a)));
  }
  say("\n== 2. Edit Bin → Save with nothing changed");
  for (const [name] of BINS) {
    await reset();
    try { await a.open(name); } catch (e) { say(`Edit Bin ${show(name)}: ${e.message}`); continue; }
    await a.click("#editbtn", 120);
    if (!a.$("#edsave")) { say(`Edit Bin ${show(name)}: no Save`); continue; }
    const s0 = snap(a); await a.click("#edsave", 300); const t = a.toast(); await tick(100);
    report(`Edit Bin ${show(name)}`, t, diff(s0, snap(a)));
  }
  say("\n== 3. Edit Bin → change only Notes");
  for (const [name] of BINS) {
    await reset();
    try { await a.open(name); } catch (e) { continue; }
    await a.click("#editbtn", 120);
    const nt = a.$("#ed_notes"); if (!nt) { say(`Edit Bin ${show(name)}: no notes box`); continue; }
    a.type(nt, "checked in R8");
    const s0 = snap(a); await a.click("#edsave", 300); const t = a.toast(); await tick(100);
    report(`Edit Bin ${show(name)} (Notes only)`, t, diff(s0, snap(a)));
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r8L-nochange.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
