// E11 Siphon: start-up, every screen, the common taps, scroll-sized lists, search, charts, Money, backup / restore, at one
// size. jsdom on a shared machine: relative numbers, not phone times (real phone timings: the build session).
//   REPO=<checkout> node s-scale.js <tanks> <years>      e.g. 5 1 · 20 5 · 50 10     (PROF=1: top functions per step)
// Output: out/s-scale-<tanks>x<years>.json and the console.
const path = require("path");
const { boot, tick, setNow } = require("./s-boot.js");
const D = require("./s-data.js");
const { hr, settle, until, recorder, mb, sleep } = require("./s-lib.js");
const NT = +(process.argv[2] || 5), YR = +(process.argv[3] || 1);
const R = recorder(`s-scale-${NT}x${YR}`);
(async () => {
  const t0 = hr(); const d = D.data({ tanks: NT, years: YR }); const files = D.files(d);
  R.note(`data: ${d.tanks.length} tanks, ${d.log.length} entries, log.json ${mb(files["fishroom/log.json"].length)} (made/read in ${Math.round(hr() - t0)} ms)`);
  setNow("2026-12-30T18:30:00");
  const phone = { files, build: { number: 1, store: "play", proForAll: true }, settle: 50 };
  // writes: count and size of every file write
  const W = { n: 0, chars: 0, list: [] };
  const watch = (h) => { const fsP = h.w.Capacitor.Plugins.Filesystem; const ow = fsP.writeFile; fsP.writeFile = async (o) => { W.n++; W.chars += String(o.data || "").length; W.list.push(`${o.path}:${String(o.data || "").length}`); return ow.call(fsP, o); }; };
  const wsum = () => { const s = `${W.n} writes ${mb(W.chars)}`; W.n = 0; W.chars = 0; W.list = []; return s; };
  // 1. cold start (twice: the second is a restart on the same files)
  let h;
  for (const k of [1, 2]) {
    const ta = hr(); h = await boot(phone); const ms = hr() - ta;
    R.rec(`cold start ${k} (scripts → tanks drawn)`, h.bootMs, { scriptsEval: Math.round(h.evalMs), total: Math.round(ms) });
    if (k === 1) { await tick(1500); h.pause(); await tick(200); await h.close(); }
  }
  watch(h);
  const { w } = h; const c = h.card(); const root = h.root();
  const nodes = () => root.querySelectorAll("*").length;
  if (h.errors.length) R.note("errors at start: " + h.errors.slice(0, 3).join(" | "));
  let tBefore = "";
  const clearToast = () => { tBefore = h.toast(); const t = h.$("toast"); if (t) t.classList.add("hidden"); };
  const toastNew = (re = /✅|⚠️|Logged|Saved|Tap Again|Couldn|Not /) => () => { const t = h.toast(); return t && t !== tBefore && re.test(t); };
  const nav = (n) => h.$("nav_" + n);
  // 2. every tab
  for (const tb of ["today", "tanks", "log", "money", "more", "tanks"]) await R.step(`tab ${tb}`, w, () => nav(tb).click(), null, () => ({ nodes: nodes(), writes: wsum() }));
  const tiles = h.RA("[data-open]").length; R.note(`Tanks: ${tiles} tiles drawn of ${d.tanks.length}`);
  await R.step("Tanks: Photo Cards view", w, () => h.R('[data-kview="cards"]').click(), null, () => ({ nodes: nodes() }));
  await R.step("Tanks: List view", w, () => h.R('[data-kview="list"]').click(), null, () => ({ nodes: nodes() }));
  // 3. the Log tab: how many rows it draws, a filter, Show More
  await R.step("tab log (again)", w, () => nav("log").click(), null, () => ({ rows: h.RA("[data-editlog]").length, nodes: nodes() }));
  await R.step("Log: filter Tests", w, () => h.R('[data-alogf="tests"]').click(), null, () => ({ rows: h.RA("[data-editlog]").length }));
  const more = () => [...root.querySelectorAll("button")].find((b) => /^Show More|^Show \d+ More/.test(h.nameOf(b)) && !h.hidden(b));
  if (more()) await R.step("Log: Show More", w, () => more().click(), null, () => ({ rows: h.RA("[data-editlog]").length }));
  await R.step("Log: filter All", w, () => h.R('[data-alogf="all"]').click(), null, () => ({ rows: h.RA("[data-editlog]").length }));
  // 4. a tank page (the first: as big as any), its four tabs, the water chart and an overlay
  nav("tanks").click(); await settle(w);
  const tk = c._model().tanks[0];
  await R.step("open a tank", w, () => h.R(`[data-open="${tk.uid}"]`).click(), () => h.R("#tt-overview"), () => ({ nodes: nodes() }));
  for (const tt of ["water", "livestock", "log", "overview"]) await R.step(`tank tab ${tt}`, w, () => h.R(`#tt-${tt}`).click(), null, () => ({ nodes: nodes(), ...(tt === "water" ? { chartDots: root.querySelectorAll("svg circle, svg rect").length } : {}) }));
  h.R("#tt-water").click(); await settle(w);
  const wov = h.RA("[data-wover]"); R.note(`water tab: ${wov.length} overlay choices, ${h.RA("svg").length} svg`);
  const pick = wov.find((b) => b.dataset.wover && b.dataset.wover !== "none" && b.dataset.wover !== "");
  if (pick) await R.step(`water: overlay ${pick.dataset.wover}`, w, () => pick.click(), null, () => ({ nodes: nodes() }));
  const dose = h.R("[data-wdose]"); if (dose) await R.step("water: 🧪 Doses marks", w, () => dose.click(), null, () => ({ nodes: nodes() }));
  // chart data prep alone (the card's own chart HTML for the tank's whole history)
  h.R("#tt-log").click(); await settle(w);
  if (more()) await R.step("tank log: Show More", w, () => more().click(), null, () => ({ rows: h.RA("[data-editlog]").length }));
  h.R("#tt-overview").click(); await settle(w);
  // 5. the common taps, from the tap to the toast
  wsum();
  const wcB = h.R('[data-qjob="wc"]');
  await R.step("💧 Water Change: open its menu", w, () => wcB.click(), () => !root.getElementById(wcB.dataset.kqm).hidden);
  const wcItem = root.getElementById(wcB.dataset.kqm).querySelector('[role="menuitem"]'); R.note(`WC menu first choice: ${h.nameOf(wcItem)}`);
  clearToast(); await R.step("💧 Water Change: pick → toast", w, () => wcItem.click(), toastNew(), () => ({ toast: h.toast().slice(0, 50), writes: wsum() }));
  await sleep(300);
  clearToast(); await R.step("Fed → toast", w, () => h.R("[data-feed]").click(), toastNew(), () => ({ toast: h.toast().slice(0, 50), writes: wsum() }));
  await sleep(300);
  // a water test through its form
  await R.step("Test: open the form", w, () => h.R("[data-test]").click(), () => h.R("#f_p_ph"));
  for (const [k, v] of [["temp", "78"], ["ph", "6.9"], ["nh3", "0"], ["no2", "0"], ["no3", "20"], ["gh", "6"], ["kh", "4"]]) h.type("#f_p_" + k, v);
  clearToast(); await R.step("Test: Log → toast", w, () => h.R("#logbtn").click(), toastNew(), () => ({ toast: h.toast().slice(0, 50), writes: wsum() }));
  await sleep(300);
  // Edit Tank, nothing changed: Save
  if (h.R("#close")) { h.R("#close").click(); await settle(w); }
  nav("tanks").click(); await settle(w); h.R(`[data-open="${tk.uid}"]`).click(); await settle(w);
  await R.step("Edit Tank: open", w, () => h.R("#editbtn").click(), () => h.R("#edsave"));
  clearToast(); await R.step("Edit Tank: Save (notes changed)", w, () => { const n = h.R("#ed_notes"); if (n) h.type(n, "E11 note"); h.R("#edsave").click(); }, toastNew(), () => ({ toast: h.toast().slice(0, 50), writes: wsum() }));
  await sleep(300);
  // Today: Log All for the water changes
  for (let i = 0; i < 3 && h.R("#close"); i++) { h.R("#close").click(); await settle(w); }
  await R.step("tab today (after the logs)", w, () => nav("today").click(), null, () => ({ nodes: nodes() }));
  const la = h.R('[data-todaygcheck^="feed"]') || h.R('[data-todaygcheck^="wc"]') || h.R("[data-todaygcheck]");
  if (la) { const nm = h.nameOf(la).slice(0, 44); la.click(); await sleep(400); const la2 = h.R(`[data-todaygcheck="${la.dataset.todaygcheck}"]`) || la; clearToast(); await R.step(`Today: ${nm} (2nd tap) → toast`, w, () => la2.click(), toastNew(/✅|⚠️|Logged/), () => ({ toast: h.toast().slice(0, 60), writes: wsum() })); }
  await sleep(300);
  // 6. Search: each keystroke of "neon", then a tank name
  nav("tanks").click(); await settle(w);
  await R.step("Search: open", w, () => h.R("#searchbtn").click(), () => h.R("#sq"));
  const sq = h.R("#sq");
  const typeKey = async (v) => { sq.value = v; sq.dispatchEvent(new w.Event("input", { bubbles: true })); };
  let q = ""; for (const ch of "neon") { q += ch; await R.step(`Search: type "${q}"`, w, () => typeKey(q), null, () => ({ nodes: nodes() })); }
  await sleep(400); await settle(w); R.note(`search "neon": ${h.vis(root).match(/\d[\d,]* (Results?|Matches)/) || "?"} · nodes ${nodes()}`);
  await R.step(`Search: type "Tank 07"`, w, () => typeKey("Tank 07"), null, () => ({ nodes: nodes() }));
  await R.step(`Search: type "nitrate"`, w, () => typeKey("nitrate"), null, () => ({ nodes: nodes() }));
  await sleep(400);
  if (h.R("#close")) { h.R("#close").click(); await settle(w); }
  // 7. Money: the tab, All Time, Breakdown, Transactions
  await R.step("tab money", w, () => nav("money").click(), null, () => ({ nodes: nodes() }));
  const btnBy = (re) => [...root.querySelectorAll("button"), ...w.document.querySelectorAll("button")].find((b) => re.test(h.nameOf(b)) && !h.hidden(b));
  const det = btnBy(/Tap For Details|Money/); if (det && !h.R("#mperbtn")) await R.step("Money: open details", w, () => det.click(), () => h.R("#mperbtn"));
  if (h.R("#mperbtn")) {
    await R.step("Money: period sheet", w, () => h.R("#mperbtn").click(), () => h.R("#msheet"));
    const at = btnBy(/^All Time$/); if (at) await R.step("Money: All Time", w, () => at.click(), null, () => ({ nodes: nodes() }));
    const tx = h.R('[data-mtab="txn"]') || btnBy(/^Transactions$/); if (tx) await R.step("Money: Transactions", w, () => tx.click(), null, () => ({ nodes: nodes() }));
    const bd = btnBy(/^Breakdown$/); if (bd) await R.step("Money: Breakdown", w, () => bd.click(), null, () => ({ nodes: nodes() }));
  } else R.note("Money: no period button found");
  for (let i = 0; i < 3 && h.R("#close"); i++) { h.R("#close").click(); await settle(w); }
  // 8. backup: the Full Backup file (the card's own export), the Full Log CSV, then a restore of that file (Replace Everything)
  let backup = null;
  { const ta = hr(); const f = await c._exportData("json"); R.rec("Export: Full Backup file made", hr() - ta, { size: mb(f.text.length) }); backup = f.text; }
  { const ta = hr(); const f = await c._exportData("log"); R.rec("Export: Full Log CSV made", hr() - ta, { size: mb(f.text.length) }); }
  { const ta = hr(); const p = w.FishStore.parseBackup(backup); R.rec("Restore: read the backup (parseBackup)", hr() - ta, { ok: p.ok, log: p.counts && p.counts.log }); }
  nav("more").click(); await settle(w);
  const dv = h.$("dataopen") || w.document.querySelector('[data-more="backup"]'); dv.click(); await settle(w);
  const file = h.$("file");
  if (file) {
    await R.step("Restore: pick the file → preview", w, () => { Object.defineProperty(file, "files", { value: [new w.File([backup], "siphon-backup.json", { type: "application/json" })], configurable: true }); file.dispatchEvent(new w.Event("change")); }, () => !h.$("preview").classList.contains("hidden") || /⚠️/.test((h.$("msg") || {}).textContent || ""), () => ({ detail: ((h.$("p_detail") || {}).textContent || h.$("msg").textContent).slice(0, 80) }));
    wsum();
    await R.step("Restore: Replace Everything → done", w, () => h.$("pgo").click(), () => /Restored|Imported|✅/.test(((h.$("msg") || {}).textContent || "") + h.toast()), () => ({ msg: (((h.$("msg") || {}).textContent || "") + " | " + h.toast()).slice(0, 90), writes: wsum() }));
    const after = JSON.parse(h.files["fishroom/log.json"]).length; R.note(`after the restore: ${after} entries (was ${d.log.length})`);
  }
  // 9. the automatic backup (weekly): its file
  { const ab = Object.keys(h.files).filter((k) => /auto/.test(k)); R.note(`automatic backup files: ${ab.map((k) => `${k} ${mb(h.files[k].length)}`).join(", ") || "none yet"}`); }
  // 10. memory
  global.gc && global.gc(); R.note(`heap used ${mb(process.memoryUsage().heapUsed)}, rss ${mb(process.memoryUsage().rss)}`);
  if (h.errors.length) R.note("errors: " + h.errors.slice(0, 5).join(" | "));
  R.save({ tanks: NT, years: YR, entries: d.log.length, logMB: +(files["fishroom/log.json"].length / 1048576).toFixed(2) });
  process.exit(0);
})().catch((e) => { console.error(e); R.save({ crash: String(e.stack) }); process.exit(1); });
