// R7 part L, "junk that gets through" Restore From A Backup (R6 added IsopodLogic.restoreJunk): fields and side files
// restoreJunk doesn't look at. A hand-made isopod-backup file; what readBackup skips or warns about, what is stored, and
// what the screens then show.
// Run: REPO=<checkout> node r7L-restore.js   → out/r7L-restore.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const rec = (summary, d, status) => ({ summary, status: status || "needs_action", description: JSON.stringify(d) });
const cut = (v) => { const s = typeof v === "string" ? v : JSON.stringify(v); return s && s.length > 90 ? `${s.slice(0, 60)}… (${s.length} chars)` : s; };

(async () => {
  const a = await app();
  const W = a.w;
  const doc = {
    format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z",
    lists: {
      bins: [
        rec("🐛", { id: "r1", added: "2026-12-01", count: 30 }), // a name no form takes (R6: "A Bin Name Needs A Letter")
        rec("0", { id: "r2", added: "2026-12-01", count: 30 }),
        rec("Base Junk", { id: "r3", added: "2026-12-01", count: 30, countBase: { n: -500, text: "", at: "2026-12-02" } }),
        rec("Base Huge", { id: "r4", added: "2026-12-01", countBase: { n: 999999999, text: "", at: "2026-12-02" } }),
        rec("N".repeat(3000), { id: "r5", added: "2026-12-01", count: 30 }), // a name over every form's 200 cap
        rec("Long Notes", { id: "r6", added: "2026-12-01", count: 30, notes: "z".repeat(200000) }),
        rec("Supply Text Count", { id: "r7", added: "2026-12-01", count: "999999999 adults" }),
        rec("Every Text Neg", { id: "r8", added: "2026-12-01", count: 30, every: { protein: "every -3 days", mist: "0.5" } }),
        rec("Dup", { id: "r9", added: "2026-12-01", count: 10 }),
        // (two bins named "Dup" are refused whole: "This backup has two colonies named Dup", clean)
      ],
      log: [
        rec("Dec 20 · Dup · Sold 5 · $10", { type: "event", id: "g1", date: "2026-12-20", species: "Dup", event: "Sold", qty: 5, price: 10, doa: { date: "2026-12-21", n: 999999, refund: -50 } }),
        rec("Dec 20 · Dup · Sold 2 · $10", { type: "event", id: "g2", date: "2026-12-20", species: "Dup", event: "Sold", qty: 2, price: 10, doa: { date: "2099-01-01", n: 1, refund: 5000000 } }),
        rec("Dec 20 · Dup · Bought 10", { type: "event", id: "g3", date: "2026-12-20", species: "Dup", event: "Bought", qty: 10, price: 10, order: "arrived", alive: -5, doa: 999 }),
        rec("Dec 21 · Dup · Teleported 5", { type: "event", id: "g4", date: "2026-12-21", species: "Dup", event: "Teleported", qty: 5 }),
        rec("Dec 21 · Dup · Sold 1,5", { type: "event", id: "g5", date: "2026-12-21", species: "Dup", event: "Sold", qty: "1,5", price: "1e3" }),
        rec("Dec 21 · Dup · Note", { type: "event", id: "g6", date: "13/45/2026", species: "Dup", event: "Note", note: "q".repeat(100000) }),
        rec("Dec 22 · Dup · Sold 3", { type: "event", id: "g7", date: "2026-12-22", species: "Dup", event: "Sold", qty: 3, price: 9, ship: { date: "2099-05-05", track: "x".repeat(3000) } }),
      ],
      supplies: [rec("Supply Big Text", { id: "u1", qty: "999999999 bags", low: "1e9" }), rec("s".repeat(2000), { id: "u2", qty: 2 })],
      deleted: [], notes: [],
    },
    buyers: { b: { kim: { name: "K".repeat(5000), wants: [{ id: "w1", what: "Zebra", n: 3, at: "2026-12-01" }], note: "n".repeat(50000) } } },
    sitter: { owner: { name: "o".repeat(3000), phone: "x".repeat(500) }, notes: "y".repeat(20000), away: true, from: "2026-12-30", to: "2026-12-01", itemNotes: { r1: "i".repeat(9000) } },
  };
  const r = a.A.readBackup(JSON.stringify(doc));
  say(`readBackup: ok ${r.ok}${r.ok ? ` · skipped ${show(r.parsed.skipped)} · warn ${show(r.warn)}` : ` · ${r.error}`}`);
  if (!r.ok) { finish(); return; }
  await a.A.restore(JSON.stringify(doc)); await tick(80);
  say(`sheet: ${show(txt(W.document.getElementById("sheetbody")).slice(0, 400))}`);
  const go = W.document.getElementById("rgo"); if (go) { go.click(); await tick(500); }
  say(`toast: ${show(a.toast())}`);
  for (const x of a.lists().tanks) say(`bin ${show(cut(x.summary))}: ${cut(P(x))}`);
  for (const x of a.lists().log) { const d = P(x); for (const k of ["note"]) if (typeof d[k] === "string" && d[k].length > 60) d[k] = `${d[k].slice(0, 10)}… (${d[k].length} chars)`; if (d.ship && d.ship.track && d.ship.track.length > 60) d.ship = { ...d.ship, track: `(${d.ship.track.length} chars)` }; say(`log ${show(cut(x.summary))}: ${JSON.stringify(d)}`); }
  for (const x of a.lists().supplies) say(`supply ${show(cut(x.summary))}: ${cut(P(x))}`);
  const s = a.A.sitterLoad() || {};
  say(`sitter stored: owner.name ${String((s.owner || {}).name || "").length} chars, owner.phone ${String((s.owner || {}).phone || "").length} chars, notes ${String(s.notes || "").length} chars, away ${show(s.away)} from ${show(s.from)} to ${show(s.to)}, itemNotes.r1 ${String((s.itemNotes || {}).r1 || "").length} chars`);
  const bb = a.A.buyersLoad ? a.A.buyersLoad() : null;
  say(`buyers stored: ${cut(bb)}`);
  const m = a.card._model();
  say(`counts: ${show(m.bins.map((b) => [cut(b.summary), a.L.binCount(b._d).n]))}`);
  say(`Money: In ${show(m.money.sales.map((e) => [e.entity, e.price, e.qty, e.refund]))} · Refunds ${show(m.money.refunds || null)}`);
  await a.tab("colonies");
  say(`tiles: ${show(a.$$("[data-open]").map((t) => cut(txt(t))).slice(0, 12))}`);
  await a.tab("money"); say(`money tab: ${show(txt(a.sr()).replace(/.*}\s*/, "").slice(0, 300))}`);
  finish();
  function finish() { require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r7L-restore.txt"), lines.join("\n") + "\n"); process.exit(0); }
})().catch((e) => { console.error(e); process.exit(1); });
