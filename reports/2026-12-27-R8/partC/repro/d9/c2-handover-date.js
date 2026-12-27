// D9 part C: a Hand Over Records file whose feed entry has a date in another shape: does it get in, and does Corkbark
// still start afterward? Run: REPO=<checkout> node c2-handover-date.js   (output out/c2-handover-date.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { seedStore, sleep } = L;
const out = [];
(async () => {
  for (const date of ["2026-12-18T10:00:00", "12/18/2026", "", "2026-02-30"]) {
    const file = JSON.stringify({ format: "corkbark-handover", version: 1, made: "2026-12-20T10:00:00Z", id: "luna", animal: { name: "Luna", species: "Ball Python" }, log: [{ id: "a", type: "feed", date, prey: "Small Rat" }, { id: "b", type: "weight", date: "2026-12-10", grams: 900 }] });
    const T = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T.R.addFileBytes("r.json", new TextEncoder().encode(file)); await sleep(60);
    const sheet = T.sheet().slice(0, 140); const sv = T.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(120); }
    const stored = T.R.db.lists.log.map((x) => JSON.parse(x.description)).map((d) => `${d.type} ${JSON.stringify(d.date)}`);
    let again = "";
    try { const T2 = await L.boot({ store: Object.fromEntries(Object.entries(T.w.localStorage).length ? Array.from({ length: T.w.localStorage.length }, (_, i) => [T.w.localStorage.key(i), T.w.localStorage.getItem(T.w.localStorage.key(i))]) : []) }); again = `restarts fine (${T2.R.model.animals.length} animal)`; } catch (e) { again = `APP DOESN'T START AGAIN: ${e.message}`; }
    out.push(`feed dated ${JSON.stringify(date)}: sheet "${sheet}" · toast ${T.toast()} · stored ${stored.join(", ")} · errors ${JSON.stringify(T.errors).slice(0, 160)} · next start: ${again}`);
  }
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c2-handover-date.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
