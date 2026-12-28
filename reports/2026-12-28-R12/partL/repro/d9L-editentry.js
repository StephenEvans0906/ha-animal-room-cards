// D9 step 3, Leaflitter: Edit Entry (✏️ on a log line) on the log entries older scripts wrote (price and How Many as text,
// "1,250.50" with its comma, "12/12/2026" dates, no id). What the boxes show, Save with no change, then with the Note changed.
// Run: REPO=<checkout> node d9L-editentry.js   → out/d9L-editentry.txt
const { app, tick, show, filesOf } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const LISTS = {
  tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 40 } }],
  log: [
    { summary: "Dec 9 · Dairy Cow · Sold 10 · $1,250.50", d: { type: "event", id: "e1", date: "2026-12-09", sortKey: 1796799600000, species: "Dairy Cow", event: "Sold", qty: "10", price: "1,250.50", buyer: "Kim" } },
    { summary: "Dec 10 · General · Bought · $12.99 each · Leaf Litter", d: { type: "event", id: "e2", date: "2026-12-10", sortKey: 1796886000000, species: "", event: "Bought", price: "12.99 each", what: "Leaf Litter", cat: "Supplies" } },
    { summary: "Dec 11 · Zebra · Sold 1,500", d: { type: "event", id: "e3", date: "2026-12-11", sortKey: 1796972400000, species: "Zebra", event: "Sold", qty: "1,500", price: "30" } },
    { summary: "Dec 11 · Zebra · Loss 3 adults", d: { type: "event", id: "e4", date: "2026-12-11", sortKey: 1796972400001, species: "Zebra", event: "Loss", qty: "3 adults" } },
    { summary: "12/12 · Zebra · Protein", d: { type: "event", id: "e5", date: "12/12/2026", species: "Zebra", event: "Protein" } },
    { summary: "Dec 13 · Zebra · Misted & Fed", d: { type: "event", date: "2026-12-13", species: "Zebra", event: "Misted & Fed" } },
  ],
};
(async () => {
  const a = await app({ files: filesOf(LISTS) });
  const P = (x) => { try { return JSON.parse(x.description); } catch (e) { return {}; } };
  for (const [i, x] of LISTS.log.entries()) {
    await a.seed(LISTS); await a.closeAll(); await a.tab("log");
    const it = a.lists().log[i], before = P(it);
    const b = a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) { say(`${x.summary}: no ✏️ in the Log tab`); continue; }
    await a.click(b, 120);
    const boxes = Object.fromEntries(a.$$("[id^=le_]").filter((el) => !/_l$/.test(el.id)).map((el) => [el.id.slice(3), el.value]));
    await a.click("#lesave", 250); const t1 = a.toast(); const after1 = P(a.lists().log.find((y) => y.uid === it.uid) || {});
    await a.closeAll(); await a.tab("log");
    const b2 = a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid); let t2 = "(no ✏️)", after2 = after1;
    if (b2) { await a.click(b2, 120); if (a.$("#le_note")) a.type("#le_note", "checked in D9"); await a.click("#lesave", 300); t2 = a.toast(); after2 = P(a.lists().log.find((y) => y.uid === it.uid) || {}); }
    const diff = (p, q) => [...new Set([...Object.keys(p), ...Object.keys(q)])].filter((k) => JSON.stringify(p[k]) !== JSON.stringify(q[k])).map((k) => `${k}: ${show(p[k])} → ${show(q[k])}`);
    const d1 = diff(before, after1), d2 = diff(before, after2).filter((s) => !/^(note|updated|v|sortKey|fx):/.test(s));
    say(`${x.summary}\n   boxes ${show(boxes)}\n   no change → ${show(t1)}${d1.length ? ` CHANGED ${d1.join("; ")}` : " (kept)"}\n   Note changed → ${show(t2)}${d2.length ? ` ALSO CHANGED ${d2.join("; ")}` : " (rest kept)"}`);
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-editentry.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
