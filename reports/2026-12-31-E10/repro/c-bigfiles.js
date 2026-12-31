// E10 (Corkbark): how reading time grows with file size (an animals list at 1, 2 and 4 MB; a sensor export at 12, 25 and
// 50 MB, the size a year or more of one-minute Govee / SwitchBot readings makes). Time is wall time on this shared
// 4-CPU machine in jsdom; a phone's WebView is about 2-4x slower. REPO=<checkout> node c-bigfiles.js
const fs = require("fs"), path = require("path");
const L = require("./cork-lib.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const enc = new TextEncoder();
const sheetText = (T) => { const e = T.w.document.getElementById("sheethost"); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; };
async function read(name, s, save) {
  const T = await L.boot({ now: Date.parse("2026-12-24T15:00:00") }); T.R.db.settings.pro = true;
  if (save === "sensor") { await T.addAnimal("Verde"); }
  const m0 = process.memoryUsage().heapUsed, t0 = Date.now();
  await T.R.addFileBytes(name, enc.encode(s)); await L.sleep(50);
  const ms = Date.now() - t0, heap = Math.round((process.memoryUsage().heapUsed - m0) / 1048576);
  let sv = "";
  if (save && T.$('#sheethost [data-act="save"]')) { const t1 = Date.now(); T.$('#sheethost [data-act="save"]').click(); await L.sleep(100); sv = ` · Import ${Date.now() - t1} ms → "${T.toast().slice(0, 110)}" · saved log ${T.R.db.lists.log.length} entries`; }
  return `${ms} ms, heap +${heap} MB · "${sheetText(T).slice(0, 110)}"${sv}`;
}
(async () => {
  const head = "Name,Species,Morph,Sex,Acquired,Notes\r\n";
  for (const mb of [1, 2, 4]) {
    const row = "Gecko ROWNUM,Leopard Gecko,Normal,F,2026-01-01,a note\r\n"; const n = Math.floor((mb * 1048576) / row.length);
    const p = [head]; for (let i = 0; i < n; i++) p.push(row.replace("ROWNUM", i));
    say(`animals ${mb} MB (${n.toLocaleString()} rows): ${await read("a.csv", p.join(""))}`);
  }
  for (const mb of [12, 25, 50]) {
    const p = ["Timestamp for sample frequency every 1 min,Temperature_Fahrenheit,Relative_Humidity(%)\r\n"]; let t = Date.parse("2024-01-01T00:00:00Z"), sz = 0;
    while (sz < mb * 1048576) { const d = new Date(t).toISOString().replace("T", " ").slice(0, 16); const l = `${d},${(75 + Math.sin(t / 3.6e6) * 5).toFixed(1)},${(50 + Math.cos(t / 3.6e6) * 8).toFixed(1)}\r\n`; p.push(l); sz += l.length; t += 60000; }
    say(`sensor ${mb} MB (${(p.length - 1).toLocaleString()} rows, to ${new Date(t).toISOString().slice(0, 10)}): ${await read("govee.csv", p.join(""), "sensor")}`);
  }
  fs.writeFileSync(path.join(__dirname, "../out/c-bigfiles.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
