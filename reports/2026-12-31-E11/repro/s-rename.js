// E11 Rule 0 for the Leaflitter rename: Siphon's Edit Tank rename (entries are keyed by tank id; their lines keep the old name) at 20 tanks × 5
// years: one journalled save or one per entry? Time, writes and where the entries end up.   REPO=<checkout> node s-rename.js
const { boot, setNow } = require("./s-boot.js"); const D = require("./s-data.js");
const { hr, settle, until, recorder, mb } = require("./s-lib.js");
const R = recorder("s-rename");
(async () => {
  const d = D.data({ tanks: +(process.env.TANKS || 20), years: +(process.env.YEARS || 5) }); setNow("2026-12-30T18:30:00");
  const h = await boot({ files: D.files(d), build: { number: 1, store: "play", proForAll: true }, settle: 1500 }); const w = h.w;
  let wn = 0, wc = 0; const fsP = w.Capacitor.Plugins.Filesystem, ow = fsP.writeFile; fsP.writeFile = async (o) => { wn++; wc += String(o.data || "").length; return ow.call(fsP, o); };
  const t = h.card()._model().tanks[0], old = t.name, nw = old + " Renamed";
  const n = JSON.parse(h.files["fishroom/log.json"]).filter((x) => x.summary.includes(` · ${old} · `)).length;
  h.$("nav_tanks").click(); await settle(w); h.R(`[data-open="${t.uid}"]`).click(); await settle(w); h.R("#editbtn").click(); await settle(w);
  h.type("#ed_name", nw); const t0 = hr(); h.R("#edsave").click(); await until(() => /✅|⚠️/.test(h.toast()), 600000);
  const after = JSON.parse(h.files["fishroom/log.json"]);
  R.rec(`Edit Tank rename (${n} of ${d.log.length} entries name it in their line)`, hr() - t0, { writes: wn, written: mb(wc), toast: h.toast().slice(0, 60), linesNew: after.filter((x) => x.summary.includes(` · ${nw} · `)).length, linesOld: after.filter((x) => x.summary.includes(` · ${old} · `)).length });
  R.save({});
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
