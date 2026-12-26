// D2 Siphon: the spreadsheet import's whole-import Undo, record by record: the log and the tank as they were before?
// A controller file (Apex layout) into a tank that has no water values of its own yet; then the toast's Undo.
// REPO=<checkout> node probe-import-undo.js
const L = require("./lib.js");
const P = JSON.parse;
(async () => {
  const env = { files: {}, idb: L.fakeIndexedDB(), now: Date.parse("2026-05-10T15:00:00"), pro: true };
  const h = await L.boot(env); const w = h.w, $ = (id) => w.document.getElementById(id), tick = L.tick;
  await h.card()._script("fish_tank_update", { add: true, tank: "Reef 40", changes: { group: "Fish" } }); await tick(60);
  const tankRaw = () => P(h.files["fishroom/tanks.json"]).map((x) => P(x.description))[0];
  const before = JSON.stringify(tankRaw()), logBefore = h.files["fishroom/log.json"];
  const csv = "Date,Time,Tmp,pH,ORP\n05/09/2026,08:00,78.1,8.10,350\n05/09/2026,20:00,78.4,8.05,340\n";
  const b = new TextEncoder().encode(csv);
  await w.SiphonSheetImport.open({ name: "apex.csv", arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }); await tick(40);
  const tq = $("si_q_tank"); if (tq) { tq.value = tankRaw().id; tq.dispatchEvent(new w.Event("change", { bubbles: true })); }
  $("si_check").click(); for (let i = 0; i < 200 && !$("si_go"); i++) await tick(10);
  $("si_go").click(); for (let i = 0; i < 300 && !$("sheetimp").classList.contains("hidden"); i++) await tick(10); await tick(100);
  console.log("import toast:", $("toasttext").textContent);
  const mid = tankRaw(); console.log("after import: tank waterParams", JSON.stringify(mid.waterParams || null).slice(0, 120), "· fat", JSON.stringify(mid.fat || null));
  $("toastact").click(); await tick(400);
  console.log("undo toast:", $("toasttext").textContent);
  const after = tankRaw();
  console.log("log back as before:", h.files["fishroom/log.json"] === logBefore);
  const strip = (d) => { const o = { ...d }; delete o.updated; delete o.v; return o; };
  const a = strip(JSON.parse(before)), z = strip(after);
  for (const k of new Set([...Object.keys(a), ...Object.keys(z)])) if (JSON.stringify(a[k]) !== JSON.stringify(z[k])) console.log(`tank field ${k}: before ${JSON.stringify(a[k])} → after Undo ${JSON.stringify(z[k])}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
