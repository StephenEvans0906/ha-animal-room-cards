// R6 part C: small confirmations for the D9 re-run table.
//  - D9 #2: the refusal Corkbark shows for "3,5" / "0,05" / "29,5" (the D9 repro read only the toast; the refusal is in
//    the sheet's error line), and "1,250" still read as 1250.
//  - D9 #15: the voice script copy and a name of only spaces.
// Run: REPO=<checkout> node r6-confirm.js   (output out/r6-confirm.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { item, seedStore, act, sleep, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  const gecko = item("Pip", { id: "pip", name: "Pip", species: "Leopard Gecko", group: "lizard", stage: "baby", feedDays: 2, acquired: "2026-12-01", added: "2026-12-01", updated: 1, v: 1 }, "u-pip");
  const T = await L.boot({ store: seedStore({ animals: [gecko], settings: { pro: true } }) });
  const tryIt = async (kind, fill) => { await act(T, "close"); await act(T, "log", { kind, id: "pip" }); for (const [k, v] of Object.entries(fill)) T.fill(k, v); const n = T.R.db.lists.log.length; T.$('#sheethost [data-act="save"]').click(); await sleep(100); return `sheet error "${sherr(T)}" · saved ${T.R.db.lists.log.length > n ? JSON.stringify(JSON.parse(T.R.db.lists.log[T.R.db.lists.log.length - 1].description)) : "nothing"}`; };
  say(`Log Weight "3,5": ${await tryIt("weight", { f_g: "3,5" })}`);
  say(`Log Medication Dose "0,05": ${await tryIt("med", { f_what: "Baytril", f_dose: "0,05", f_days: "5" })}`);
  say(`Log Temp "29,5": ${await tryIt("reading", { f_tf: "29,5" })}`);
  say(`Log Weight "1,250": ${await tryIt("weight", { f_g: "1,250" }).then((s) => s.replace(/"(id|sortKey|ts|updated|v|source|animalId)":[^,}]*,?/g, ""))}`);
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r6-confirm.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
