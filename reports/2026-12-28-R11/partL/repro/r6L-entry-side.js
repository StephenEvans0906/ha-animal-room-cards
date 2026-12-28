// R6 part L: Edit Entry on a care entry whose Note was stored with a trailing space, saved with no change. Does the save
// write, and does it move the bin's last Protein / care date back to the entry's day?
// Run: REPO=<checkout> node r6L-entry-side.js   → out/r6L-entry-side.txt
const { app, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  const a = await app();
  const L = { tanks: [{ summary: "Zebra", d: { id: "b1", added: "2026-12-01", count: 30, protein: "2026-12-20", last_care: "2026-12-22" } }], log: [
    { summary: "Dec 15 · Zebra · Protein · fish flakes", d: { type: "event", id: "l1", date: "2026-12-15", species: "Zebra", event: "Protein", what: "fish flakes", note: "half a pinch " } },
    { summary: "Dec 20 · Zebra · Protein", d: { type: "event", id: "l2", date: "2026-12-20", species: "Zebra", event: "Protein" } },
    { summary: "Dec 12 · Zebra · Misted & Fed", d: { type: "event", id: "l3", date: "2026-12-12", species: "Zebra", event: "Misted & Fed", note: "x " } },
    { summary: "Dec 13 · Zebra · Protein · fish flakes", d: { type: "event", id: "l4", date: "2026-12-13", species: "Zebra", event: "Protein", what: "fish flakes" } }], supplies: [] };
  for (const [id, change] of [["l1", null], ["l3", null], ["l4", "note"]]) {
    await a.seed(L); await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => JSON.parse(y.description).id === id);
    await a.click(a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid), 150);
    if (change) a.type("#le_note", "checked");
    await a.click("#lesave", 300);
    say(`Edit Entry ${show(it.summary)}${change ? " (Note typed)" : " no change"} → ${show(a.toast())} · bin now ${show({ protein: a.bins()[0].d.protein, last_care: a.bins()[0].d.last_care })} (was protein "2026-12-20", last_care "2026-12-22")`);
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r6L-entry-side.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
