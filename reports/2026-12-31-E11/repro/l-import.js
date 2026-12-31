// E11 Leaflitter: Import From A Spreadsheet at scale (Rule 0 for E4 #6, Corkbark's import growing with the square of its
// rows): the app's own Bins export of the 300-colony phone (lineage, racks, schedules), imported into an empty phone, N
// colonies at a time, from importBytes to the toast; lineage checked after.   REPO=<checkout> node l-import.js [N ...]
const L = require("./l-lib.js"); const LD = require("./l-data.js");
const { hr, settle, until, recorder, mb, sleep } = require("./s-lib.js");
const Ns = process.argv.slice(2).map(Number).filter(Boolean); const list = Ns.length ? Ns : [25, 100, 300];
const R = recorder("l-import");
(async () => {
  const d = LD.data({ lines: 30, gens: 10, care: 56 });
  // the Bins export, made by the card itself on a small phone with the same colonies (no log: the export is per colony)
  const src = await L.boot({ files: { "fishroom/tanks.json": JSON.stringify(d.bins), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" }, now: "2026-12-30T19:00:00" });
  const ex = src.card()._exportData("bins"); const lines = ex.text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  R.note(`Bins export: ${lines.length - 1} rows, ${mb(ex.text.length)}; heading: ${lines[0].slice(0, 160)}`);
  try { src.w.close(); } catch (e) {}
  for (const N of list) {
    const a = await L.boot({ files: {}, now: "2026-12-30T19:00:00" }); const w = a.w;
    const text = [lines[0], ...lines.slice(1, N + 1)].join("\n") + "\n";
    let t = hr(); await w.IsoApp.importBytes("bins.csv", new TextEncoder().encode(text)); await until(() => w.document.getElementById("imgo"), 600000); const prev = hr() - t;
    const label = w.document.getElementById("imgo").textContent.trim();
    t = hr(); w.document.getElementById("imgo").click(); await until(() => /Imported|Added|⚠️|Nothing/.test(a.toast()), 1200000, 20); const go = hr() - t;
    await sleep(300);
    const bins = a.bins(); const withParent = bins.filter((b) => b.d.parent).length, gens = new Set(bins.map((b) => b.d.gen).filter(Boolean)).size;
    R.rec(`import ${N} colonies`, prev + go, { preview: Math.round(prev), save: Math.round(go), button: label.slice(0, 30), toast: a.toast().slice(0, 70), bins: bins.length, withParent, gens });
    try { w.close(); } catch (e) {}
  }
  R.save({});
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
