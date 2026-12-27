// R7 part C: D9 #16 re-check. The Pet Sitter Sheet with only the vet phone "call me" (every other box fine).
// Run: REPO=<checkout> node r7-sitter.js   (output out/r7-sitter.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { item, seedStore, sleep } = L;
(async () => {
  const out = [];
  for (const [box, v] of [["st_vp", "call me"], ["st_op", "abc"], ["st_vp", "555-0100 ext 2"]]) {
    const T = await L.boot({ store: seedStore({ animals: [item("Loki", { id: "loki", name: "Loki", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 }, "u-loki")], settings: { pro: true } }) });
    T.R.openSitter(); await sleep(300);
    const e = T.w.document.getElementById(box); e.value = v; e.dispatchEvent(new T.w.Event("change", { bubbles: true }));
    T.w.document.getElementById("stsave").click(); await sleep(200);
    out.push(`${box} = ${JSON.stringify(v)} → toast "${T.toast()}" · saved ${JSON.stringify(T.R.db.settings.sitter && (T.R.db.settings.sitter.vet || T.R.db.settings.sitter.owner))}`);
  }
  console.log(out.join("\n"));
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r7-sitter.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
