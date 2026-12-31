// E11 Siphon: the spreadsheet importer (More → Import Your History) at growing sizes, into the 50 tanks × 10 years phone
// (or TANKS / YEARS): water tests for the phone's own tanks, N rows, from the file pick to the "Imported" toast, split into
// read + map, Check Import (the plan), and Import (build + one journalled save). Rule 0 for E4 #6 (Corkbark's import grows
// with the square of its rows): does Siphon's?   REPO=<checkout> node s-import.js [N ...]
const { boot, tick, setNow } = require("./s-boot.js");
const D = require("./s-data.js");
const { hr, until, recorder, mb, settle } = require("./s-lib.js");
const NT = +(process.env.TANKS || 50), YR = +(process.env.YEARS || 10);
const Ns = process.argv.slice(2).map(Number).filter(Boolean); const list = Ns.length ? Ns : [1000, 4000, 16000];
const R = recorder(`s-import-${NT}x${YR}`);
(async () => {
  const d = D.data({ tanks: NT, years: YR });
  setNow("2026-12-30T18:30:00");
  const names = d.tanks.map((t) => t.summary);
  for (const N of list) {
    const h = await boot({ files: D.files(d), build: { number: 1, store: "play", proForAll: true }, settle: 50 });
    const { w, $ } = h;
    const rows = ["Date,Time,Tank,Temp,pH,Ammonia,Nitrite,Nitrate,GH,KH"];
    for (let i = 0; i < N; i++) { const dt = new Date(Date.parse("2014-01-01") + Math.floor(i / names.length) * 864e5).toISOString().slice(0, 10); rows.push(`${dt},07:15,${names[i % names.length]},${76 + (i % 4)},6.${i % 9},0,0,${5 + (i % 30)},6,4`); }
    const text = rows.join("\n");
    const f = $("sheetfile");
    let t = hr();
    Object.defineProperty(f, "files", { value: [{ name: "history.csv", arrayBuffer: async () => new TextEncoder().encode(text).buffer }], configurable: true }); f.dispatchEvent(new w.Event("change"));
    await until(() => $("si_check"), 600000); const mapMs = hr() - t;
    t = hr(); $("si_check").click(); await until(() => $("si_go") || ($("si_warn") && $("si_warn").textContent), 600000); const checkMs = hr() - t;
    const into = [...$("si_body").querySelectorAll("select[id^=si_tm]")].map((s) => s.options[s.selectedIndex] && s.options[s.selectedIndex].textContent);
    const goLabel = $("si_go") ? $("si_go").textContent : ($("si_warn") || {}).textContent;
    const before = JSON.parse(h.files["fishroom/log.json"]).length;
    t = hr(); if ($("si_go")) $("si_go").click(); await until(() => /Imported|Not Imported/.test(h.toast() + (($("si_warn") || {}).textContent || "")), 900000); const goMs = hr() - t;
    await settle(w);
    const after = JSON.parse(h.files["fishroom/log.json"]).length;
    R.rec(`import ${N} rows (${mb(text.length)})`, mapMs + checkMs + goMs, { read: Math.round(mapMs), check: Math.round(checkMs), save: Math.round(goMs), added: after - before, into: `${into.filter((x) => x && x !== "New Tank").length}/${into.length} existing`, button: goLabel.slice(0, 30), toast: h.toast().slice(0, 70) });
    try { w.close(); } catch (e) {}
  }
  R.save({ tanks: NT, years: YR, entries: d.log.length });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
