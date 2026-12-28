// R9 part L: Edit Entry with only the Note changed, on a sale stored with a date in each older shape (impossible days that
// R8 names, real days in shapes careIso doesn't read, and shapes it does read). Every stored field diffed.
// Run: REPO=<checkout> node r9L-entry-dates.js → out/r9L-entry-dates.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
(async () => {
  const a = await app();
  for (const dt of ["Dec 99", "13/45/2026", "Feb 30", "12/19/26", "2026-12-19T10:00:00", "19 December 2026", "12/19/2026", "Dec 19"]) {
    await a.seed({ tanks: [{ summary: "Zebra", d: { id: "z1", added: "2026-10-01", count: 50 } }], log: [{ summary: "Dec 19 · Zebra · Sold 2 · $10", d: { type: "event", id: "e1", date: dt, species: "Zebra", event: "Sold", qty: 2, price: 10 } }], supplies: [] });
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log[0], b = a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) { say(`${show(dt)}: no ✏️ on the Log tab`); continue; }
    await a.click(b, 150);
    const box = a.$("#le_date"); const shown = box && box.value, kind = box && box.type;
    a.type("#le_note", "checked");
    const before = P(a.lists().log[0]); await a.click("#lesave", 300); const t = a.toast(); await tick(100);
    const after = P(a.lists().log[0]);
    const ch = Object.keys({ ...before, ...after }).filter((k) => !["updated", "v"].includes(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k])).map((k) => `${k} ${show(before[k])} → ${show(after[k])}`);
    say(`${show(dt)}: date box ${show(shown)} (type ${kind}) → ${show(t)} · ${ch.join(" · ") || "nothing written"} · summary ${show(a.lists().log[0].summary)}`);
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r9L-entry-dates.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
