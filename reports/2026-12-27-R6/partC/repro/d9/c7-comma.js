// D9 part C: a decimal comma ("3,5", what a phone set to a comma-decimal language types on the number keyboard) in
// Corkbark's number boxes is read as 35, and saved without a question; the dashboard card reads the same "3,5" as 3.5.
// Follows the saved value downstream: the animal page, the growth line, the dose on Today, the Vet Sheet rows, the CSV.
// Run: REPO=<checkout> node c7-comma.js   (output out/c7-comma.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const R = require("./card-rig.js");
const { item, seedStore, act, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const gecko = () => item("Pip", { id: "pip", name: "Pip", species: "Leopard Gecko", group: "lizard", stage: "baby", feedDays: 2, acquired: "2026-12-01", added: "2026-12-01", updated: 1, v: 1 }, "u-pip");
const w0 = () => item("2026-12-20 · Pip · Weighed · 3.2 g", { id: "w0", animalId: "pip", type: "weight", grams: 3.2, date: "2026-12-20", sortKey: Date.parse("2026-12-20T12:00:00Z"), ts: 1 }, "u-w0");
(async () => {
  const T = await L.boot({ store: seedStore({ animals: [gecko()], log: [w0()], settings: { pro: true } }) });
  const logIt = async (kind, fill) => { await act(T, "log", { kind, id: "pip" }); for (const [k, v] of Object.entries(fill)) T.fill(k, v); T.$('#sheethost [data-act="save"]').click(); await sleep(100); return T.toast(); };
  say(`Corkbark, Log Weight "3,5" (last weight 3.2 g): toast "${await logIt("weight", { f_g: "3,5" })}"`);
  say(`Corkbark, Log Medication Baytril, Dose "0,05" mL, Course "5": toast "${await logIt("med", { f_what: "Baytril", f_dose: "0,05", f_days: "5" })}"`);
  say(`Corkbark, Log Temp "29,5" (°F box): toast "${await logIt("reading", { f_tf: "29,5" })}"`);
  const recs = T.R.db.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.id !== "w0");
  say(`stored: ${JSON.stringify(recs.map((d) => ({ type: d.type, grams: d.grams, doseMl: d.doseMl, tempF: d.tempF })))}`);
  await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: "pip" });
  await act(T, "atab", { t: "overview" }); say(`animal page: ${T.text("main").slice(0, 700)}`);
  await act(T, "tab", { t: "today" }); say(`Today: ${T.text("main").slice(0, 500)}`);
  say(`Log CSV: ${T.R.csvOf("log").split("\n").slice(0, 5).join(" / ")}`);
  // the dashboard card, same boxes, same text
  const h = R.make({ "todo.reptiles": [{ uid: "a1", summary: "Pip", description: { id: "pip", species: "Leopard Gecko", feedDays: 2 } }], "todo.reptile_log": [{ uid: "l0", summary: "2026-12-20 · Pip · Weighed · 3.2 g", description: { id: "w0", animalId: "pip", type: "weight", grams: 3.2, date: "2026-12-20", sortKey: Date.parse("2026-12-20T12:00:00Z") } }] });
  await h.ready(); await h.click("[data-open='a1']"); h.set("wq", "3,5"); await h.click("#wbtn");
  say(`\nDashboard card, Weigh "3,5": toast "${h.last()}" · stored ${JSON.stringify(h.logs().pop().grams)}`);
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c7-comma.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
