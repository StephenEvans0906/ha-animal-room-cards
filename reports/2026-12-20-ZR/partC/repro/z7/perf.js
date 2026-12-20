// Z7 big-data timings in the real app shell (jsdom). Run: REPO=<checkout> node --expose-gc --max-old-space-size=8000 perf.js
// Data: 200 tanks, 50,000 log entries over 10 years (real fish_log rules), 2,000 plants, 100 supplies, 500 photos.
// Every step runs 3 times; the median is reported (Search: one run a term, it takes over a minute). PARTS picks sections:
// start,popup,saves,screens,search,export,import (the measured runs: out/perf-part1.txt = start..screens and the first
// Search term; out/perf-part2.txt = PARTS=start,search,export,import TERMS=neon). FACTOR (default 4) turns this machine's ms into a mid-phone estimate.
const fs = require("fs"), path = require("path"), os = require("os");
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick, J, P, report, time3, load } = L;
const OUT = process.env.OUT || path.join(__dirname, "..", "..", "out");
const PH = +(process.env.PHOTOS || 500);
const PARTS = (process.env.PARTS || "start,popup,saves,screens,search,export,import").split(",");
const on = (p) => PARTS.includes(p);
(async () => {
  const gc = global.gc || (() => {});
  console.log(`Machine: ${os.cpus()[0].model}, ${os.cpus().length} cores, Node ${process.version}, TZ ${process.env.TZ || "(default)"}; load ${load()}; factor ×${L.FACTOR}`);
  const data = L.bigData();
  const photos = L.photoRows(data, PH);
  console.log(`Data: ${data.tanks.length} tanks, ${data.log.length} entries, ${data.tanks.reduce((n, x) => n + P(x.description).plants2.length, 0)} plants, ${data.supplies.length} supplies, ${photos.length} photos (${(photos.reduce((n, x) => n + x.data.length, 0) / 1e6).toFixed(0)} MB); log.json ${(J(data.log).length / 1e6).toFixed(1)} MB\n`);

  // ---- app start ----
  let h; const st = [];
  for (let i = 0; i < 3; i++) { if (h) h.w.close(); gc(); h = await L.bootApp(data, { photos }); st.push(h.start); }
  report("App start: scripts run → 200 tank tiles", L.med(st), `(runs ${st.map((x) => x.toFixed(0)).join(", ")}; load ${load()})`);
  await tick(3000); // reminders and first paint settle
  const card = h.card(), R = h.R;
  report("Main page render (cached model)", (await time3(() => card._render())).med);
  report("Model build from scratch (_model, cold)", (await time3(() => { card._modelKey = null; card._model(); })).med);
  report("Reminder schedule (dueSchedule(14))", (await time3(() => card.dueSchedule(14))).med);

  // ---- tank popup and what's in it ----
  const T = "Tank 100";
  const openT = async () => { h.openTank(T); };
  if (on("popup")) {
  { const r = []; for (let i = 0; i < 3; i++) { const t = performance.now(); await openT(); r.push(performance.now() - t); h.close(); } report(`Open a tank popup (${T}, 250 entries, 10 plants)`, L.med(r)); }
  { const r = []; for (let i = 0; i < 3; i++) { await openT(); const t = performance.now(); h.close(); r.push(performance.now() - t); } report("Close a tank popup (✕)", L.med(r)); }
  { const r = []; for (let i = 0; i < 3; i++) { card._phNewest = {}; await openT(); const t = performance.now(); while (!R().querySelector(".modal [data-thumb] img")) { await tick(0); if (performance.now() - t > 20000) break; } r.push(performance.now() - t); h.close(); }
    report("  its photo thumbnail shows (fake IndexedDB, 500 photos)", L.med(r), "(real IndexedDB not measured)"); }
  { const r = []; for (let i = 0; i < 3; i++) { await openT(); const t = performance.now(); R().getElementById("recentmore").click(); r.push(performance.now() - t); h.close(); } report("  Show More (whole history of the tank)", L.med(r)); }
  { const r = []; for (let i = 0; i < 3; i++) { await openT(); const b = R().querySelector("[data-plhist]"); const t = performance.now(); b.click(); r.push(performance.now() - t); h.close(); h.close(); } report("  a plant's history (Tank Map)", L.med(r)); }
  { const r = []; for (let i = 0; i < 3; i++) { await openT(); const t = performance.now(); R().querySelector("[data-trimform]").click(); r.push(performance.now() - t); h.close(); } report("  Trim form (picks plants)", L.med(r)); }
  { const r = []; for (let i = 0; i < 3; i++) { await openT(); const t = performance.now(); h.set("ev", "loss", "change"); r.push(performance.now() - t); h.close(); } report("  Log form: pick Loss (form redraws)", L.med(r)); }
  { const r = []; for (let i = 0; i < 3; i++) { await openT(); const t = performance.now(); R().getElementById("editbtn").click(); r.push(performance.now() - t); h.close(); } report("Open Edit Tank (10 plants, 3 livestock rows)", L.med(r)); }

  }
  // ---- saves ----
  if (on("saves")) {
  const save = async (go, label) => { const r = []; let said; for (let i = 0; i < 3; i++) { await openT(); await tick(5); card._lastTap = null; const n0 = h.toasts.length; const t = performance.now(); await go(i); said = await h.waitToast(n0); r.push(performance.now() - t); await tick(80); h.close(); h.close(); await tick(30); } report(label, L.med(r), `(${said})`); };
  await save(() => R().querySelector("[data-wc]").click(), "Save: quick 💧 water change (tap → toast)");
  await save(() => { h.set("ev", "loss", "change"); const sel = R().getElementById("f_what_sel"); if (sel) { sel.value = sel.options[1] ? sel.options[1].value : sel.value; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); } h.set("f_count", "1"); h.set("fdate", "2018-03-01"); R().getElementById("logbtn").click(); }, "Save: a Loss backdated 8 years (recount of the row)");
  await save((i) => { R().querySelector("[data-editlog]").click(); h.set("le_note", `edited ${i}`); R().getElementById("lesave").click(); }, "Save: Edit Entry (note) on the newest entry");
  await save(async () => { const b = R().querySelector("[data-del]"); b.click(); await tick(700); const b2 = R().querySelector(`[data-del="${b.dataset.del}"]`) || R().querySelector("[data-del]"); b2.click(); }, "Save: delete an entry (tap twice; includes the 0.7 s wait between taps)");
  await save(async (i) => { R().getElementById("editbtn").click(); await tick(5); const n = R().getElementById("ed_notes"); if (n) { n.value = `notes ${i}`; n.dispatchEvent(new h.w.Event("input", { bubbles: true })); } R().getElementById("edsave").click(); }, "Save: Edit Tank (notes only)");
  await save(async (i) => { R().getElementById("editbtn").click(); await tick(5); const c = R().querySelector('.erow[data-row="ls"] .r-count'); if (c) { c.value = String(30 + i); c.dispatchEvent(new h.w.Event("input", { bubbles: true })); } R().getElementById("edsave").click(); }, "Save: Edit Tank (a livestock count changed)");

  }
  // ---- header screens ----
  const scr = async (id, label, after) => { const r = []; for (let i = 0; i < 3; i++) { const t = performance.now(); R().getElementById(id).click(); r.push(performance.now() - t); if (after) await after(); h.close(); await tick(5); } report(label, L.med(r)); };
  if (on("screens")) {
  await scr("moneyopen", "Open Money (10 years of sales and purchases)");
  await scr("buyopen", "Open Purchase form");
  await scr("saleopen", "Open Sale form");
  await scr("addtankbtn", "Open Add Tank form");
  await scr("searchbtn", "Open Search");
  }
  // search: every keystroke searches (no debounce). One run per term (a term takes tens of seconds here).
  if (on("search")) { R().getElementById("searchbtn").click(); const q = R().getElementById("sq");
    for (const term of (process.env.TERMS || "neon|zzzz|java moss").split("|")) {
      const r = []; let hits = 0; for (let i = 0; i < +(process.env.SRUNS || 1); i++) { const t = performance.now(); q.value = term; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); r.push(performance.now() - t); hits = R().getElementById("sres").querySelectorAll("button, [data-sopen], [data-sle]").length; q.value = ""; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); }
      report(`Search keystroke: "${term}"`, L.med(r), `(${hits} results shown)`);
    }
    h.close(); }
  // export
  if (on("export")) {
  await scr("exportopen", "Open Export (counts photos not attached)", async () => { await tick(50); });
  const exp = async (id, label) => { const r = []; let said, size = 0; for (let i = 0; i < 3; i++) { R().getElementById("exportopen").click(); await tick(20); const n0 = h.toasts.length; const s0 = h.saved.length; const t = performance.now(); R().getElementById(id).click(); said = await h.waitToast(n0, 120000); r.push(performance.now() - t); const f = Object.keys(h.files).filter((k) => k.startsWith("exports/")).pop(); size = f ? h.files[f].length : 0; h.close(); await tick(20); gc(); } report(label, L.med(r), `(${said}; ${(size / 1e6).toFixed(1)} MB)`); };
  await exp("ex_log", "Export: Full Log CSV (50,000 rows)");
  await exp("ex_money", "Export: Sales & Purchases CSV (one year)");
  await exp("ex_json", "Export: Full Backup JSON with 500 photos");
  }
  const backupText = h.files[Object.keys(h.files).filter((k) => /siphon-backup/.test(k)).pop()];
  for (const k of Object.keys(h.files)) if (k.startsWith("exports/")) delete h.files[k];
  // Phone Data page
  { const r = []; for (let i = 0; i < 3; i++) { const t = performance.now(); h.$a("dataopen").click(); r.push(performance.now() - t); await tick(50); h.$a("back").click(); await tick(20); } report("Open Backup & Phone Data page", L.med(r)); }
  h.w.close(); gc();

  // ---- import: the backup made above, through the file picker, into a phone that already has the data ----
  if (on("import") && backupText) {
    const r = [], rp = []; let said = "";
    for (let i = 0; i < 3; i++) {
      gc(); const g = await L.bootApp(data, { photos: i ? photos : [] });
      g.$a("dataopen").click(); await tick(20);
      const inp = g.$a("file"), f = new g.w.File([backupText], "siphon-backup.json", { type: "application/json" });
      Object.defineProperty(inp, "files", { value: [f], configurable: true });
      const t = performance.now(); inp.dispatchEvent(new g.w.Event("change"));
      while (g.$a("preview").classList.contains("hidden")) { await tick(0); if (performance.now() - t > 120000) break; }
      rp.push(performance.now() - t);
      const t2 = performance.now(); g.$a("pgo").click();
      while (!/Imported/.test(g.$a("msg").textContent)) { await tick(0); if (performance.now() - t2 > 300000) break; }
      r.push(performance.now() - t2); said = g.$a("msg").textContent; g.w.close();
    }
    report("Import: pick the 100 MB backup → preview shown (read + check)", L.med(rp));
    report("Import: Replace Everything → done (lists + photos)", L.med(r), `(${said.slice(0, 120)})`);
  }

  // sync timings: sync.js, sync-first.js and sync-tap.js
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `perf-timings-${PARTS.join("+")}.json`), J(L.rows, null, 1));
  console.log(`\nload at the end: ${load()}`);
  console.log(`Over 1 s at ×${L.FACTOR}: ${L.rows.filter((r) => r.label === "BROKEN").map((r) => r.name.trim()).join("; ") || "none"}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
