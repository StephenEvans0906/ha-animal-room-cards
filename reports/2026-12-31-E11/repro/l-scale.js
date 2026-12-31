// E11 Leaflitter: start-up, every tab, a colony 10 generations deep, the common taps (a Today chip, Log All Due, a Count
// Update, a Split into a new bin at F11), Edit Bin rename of a line's root (its child points at the new name, its entries
// move), scroll-sized lists, search, the Room Over Time chart, Money, backup / restore, at one size.
// jsdom on a shared machine: relative numbers, not phone times.
//   REPO=<checkout> node l-scale.js <lines> <gens> <care days>     e.g. 3 10 14 · 30 10 56 · 30 10 14   (PROF=1: per step)
const L = require("./l-lib.js");
const LD = require("./l-data.js");
const { hr, settle, until, recorder, mb, sleep } = require("./s-lib.js");
const LN = +(process.argv[2] || 3), GN = +(process.argv[3] || 10), CD = +(process.argv[4] || 14);
const R = recorder(`l-scale-${LN * GN}x${CD}`);
(async () => {
  const d = LD.data({ lines: LN, gens: GN, care: CD }); const files = LD.files(d);
  R.note(`data: ${d.bins.length} colonies (${LN} lines × ${GN} generations), ${d.log.length} entries, log.json ${mb(files["fishroom/log.json"].length)}`);
  let a;
  for (const k of [1, 2]) { const t = hr(); a = await L.boot({ files: { ...files }, now: "2026-12-30T19:00:00" }); R.rec(`cold start ${k} (scripts → colonies drawn)`, hr() - t); if (k === 1) { try { a.w.close(); } catch (e) {} } }
  const { w } = a;
  if (a.errs.length) R.note("errors at start: " + a.errs.slice(0, 3).join(" | "));
  // writes per step
  let wn = 0, wc = 0; const fsP = w.Capacitor.Plugins.Filesystem, ow = fsP.writeFile; fsP.writeFile = async (o) => { wn++; wc += String(o.data || "").length; return ow.call(fsP, o); };
  const card = a.card(); let nm = 0; const om = card._model.bind(card); card._model = (...x) => { nm++; return om(...x); };
  const cost = () => { const s = `_model×${nm} · ${wn} writes ${mb(wc)}`; nm = 0; wn = 0; wc = 0; return s; };
  const nodes = () => a.sr().querySelectorAll("*").length + w.document.querySelectorAll("#sheetbody *").length;
  let tb = ""; const clr = () => { tb = a.toast(); const t = w.document.getElementById("toast"); if (t) t.classList.add("hidden"); };
  const newT = (re = /./) => () => { const t = a.toast(); return t && t !== tb && re.test(t); };
  const navEl = (t) => a.$(`.iso-nav [data-tab="${t}"]`) || w.document.querySelector(`[data-tab="${t}"]`);
  cost();
  for (const t of ["colonies", "today", "log", "money", "more", "colonies"]) { await L.closeAll(a); await R.step(`tab ${t}`, w, () => navEl(t).click(), null, () => ({ nodes: nodes(), cost: cost() })); }
  R.note(`Colonies: ${a.$$("[data-open]").length} tiles drawn of ${d.bins.length}`);
  const cards = a.$('[data-kview="cards"]'); if (cards) { await R.step("Colonies: Photo Cards view", w, () => cards.click(), null, () => ({ nodes: nodes() })); await R.step("Colonies: List view", w, () => a.$('[data-kview="list"]').click(), null, () => ({ nodes: nodes() })); }
  // Room Over Time (the chart)
  const ch = a.$("#isochroom"); if (ch) { await R.step("Room Over Time chart", w, () => ch.click(), null, () => ({ nodes: nodes(), svg: a.sr().querySelectorAll("svg").length + w.document.querySelectorAll("#sheetbody svg").length, cost: cost() })); await L.closeAll(a); }
  // search
  await L.closeAll(a); await a.tab("colonies");
  await R.step("Search: open", w, () => a.$("#searchbtn").click(), () => a.sr().querySelector("#sq") || w.document.querySelector("#sheetbody input"));
  const sq = a.sr().querySelector("#sq") || w.document.querySelector("#sheetbody input");
  let q = ""; for (const c of "dairy") { q += c; await R.step(`Search: type "${q}"`, w, () => { sq.value = q; sq.dispatchEvent(new w.Event("input", { bubbles: true })); }, null, () => ({ nodes: nodes() })); }
  await sleep(300); await R.step(`Search: type "A-10"`, w, () => { sq.value = "A-10"; sq.dispatchEvent(new w.Event("input", { bubbles: true })); }, null, () => ({ nodes: nodes() }));
  await sleep(300); await L.closeAll(a); cost();
  // the deepest colony of the first line: its page, then a Count Update, then a Split into a new bin (F11)
  const deep = d.bins.find((b) => /-10$/.test(b.summary) && !/Springtails/.test(b.summary)).summary;
  await a.tab("colonies");
  await R.step(`open a colony 10 generations deep (${deep})`, w, () => a.$$("[data-open]").find((x) => x.dataset.open === deep).click(), () => a.$("#ev"), () => ({ nodes: nodes(), line: (L.vis(a).match(/Line [A-Z] · F\d+[^·]*·[^·]*/) || [""])[0].slice(0, 60), cost: cost() }));
  a.put("#ev", "Count Update"); await sleep(40); a.put("#qty", "77"); clr();
  await R.step("Count Update: Log → toast", w, () => a.$("#logbtn").click(), newT(/Count|⚠️/), () => ({ toast: a.toast().slice(0, 50), cost: cost() }));
  await sleep(300);
  await L.open(a, deep); a.put("#ev", "Split"); await sleep(40); a.put("#qty", "5"); a.put("#fsplit", [...a.$("#fsplit").options].slice(-1)[0].value); await sleep(40); clr(); cost();
  await R.step("Split 5 into a new bin (F11) → toast", w, () => a.$("#logbtn").click(), newT(/Split|⚠️/), () => ({ toast: a.toast().slice(0, 60), cost: cost() }));
  await sleep(1500);
  { const nb = a.bins().find((b) => b.d.parent === deep); R.note(`the new bin: ${nb ? `${nb.name} · ${nb.d.line} · ${nb.d.gen} · parent ${nb.d.parent}` : "NOT FOUND"}`); }
  // Today: one chip of the bin-by-bin round, then Log All Due
  await L.today(a); const vb = a.$('[data-tview="bin"]'); if (vb) { vb.click(); await settle(w); } cost();
  const c1 = L.chips(a).find((x) => !x.done);
  if (c1) await R.step(`Today chip (${c1.k}, By Bin) → done`, w, () => c1.el.click(), () => L.chips(a).some((x) => x.bin === c1.bin && x.k === c1.k && x.done), () => ({ chips: L.chips(a).length, cost: cost() }));
  await sleep(400); await L.today(a);
  const ta = a.$("#tendall"); if (ta) { const n = (ta.textContent.match(/\((\d+)\)/) || [])[1]; clr(); await R.step(`Log All Due (${n} jobs) → toast`, w, () => ta.click(), newT(/Tended|Logged|⚠️/), () => ({ toast: a.toast().slice(0, 60), cost: cost() })); }
  await sleep(400);
  // Edit Bin: rename a line's root (F1): its child's parent and its own entries follow (NORENAME=1 skips it: one save per entry)
  if (!process.env.NORENAME) {
  const root0 = d.bins.find((b) => /-1$/.test(b.summary) && !/Springtails/.test(b.summary)).summary;
  await L.open(a, root0); a.$("#editbtn").click(); await settle(w); cost();
  const nEnt = a.logs().filter((x) => x.d.species === root0).length;
  a.put("#ed_name", root0.replace(/-1$/, "-1 Founders")); clr();
  await R.step(`Edit Bin: rename the root (${nEnt} entries) → toast`, w, () => a.$("#edsave").click(), newT(/Saved|Renamed|⚠️/), () => ({ toast: a.toast().slice(0, 80), cost: cost() }));
  await sleep(500);
  { const ch1 = a.bins().find((b) => b.name === root0.replace(/-1$/, "-2")); R.note(`after the rename: ${root0.replace(/-1$/, "-2")}'s parent is "${ch1 && ch1.d.parent}"; entries still under the old name: ${a.logs().filter((x) => x.d.species === root0).length}`); }
  }
  await L.closeAll(a);
  // the Log tab and Show More
  await R.step("tab log (again)", w, () => navEl("log").click(), null, () => ({ nodes: nodes(), cost: cost() }));
  const more = [...a.sr().querySelectorAll("button")].find((b) => /Show More|Older/.test(b.textContent) && !b.closest(".hidden")); if (more) await R.step("Log: Show More", w, () => more.click(), null, () => ({ nodes: nodes() }));
  // Money
  await R.step("tab money", w, () => navEl("money").click(), null, () => ({ nodes: nodes(), cost: cost() }));
  // backup and restore
  let text = "";
  { const t = hr(); const doc = await w.IsoApp.backupFile(); text = JSON.stringify(doc, null, 1); R.rec("Backup: the file made (backupFile + stringify)", hr() - t, { size: mb(text.length) }); }
  { const t = hr(); const r = w.IsoApp.readBackup(text); R.rec("Restore: read the file (readBackup)", hr() - t, { ok: r.ok, log: r.ok && r.parsed.counts.log }); }
  await L.closeAll(a); cost();
  await R.step("Restore: open the sheet", w, () => w.IsoApp.restore(text.replace("Rack 1", "Rack 1 Restored")), () => w.document.getElementById("rgo"));
  clr(); await R.step("Restore: Replace Everything → toast", w, () => w.document.getElementById("rgo").click(), newT(/Restored|⚠️/), () => ({ toast: a.toast().slice(0, 70), cost: cost() }));
  R.note(`files after the restore: ${Object.entries(a.files).filter(([, v]) => String(v).length > 100000).map(([k, v]) => `${k.replace("fishroom/", "")} ${mb(String(v).length)}`).join(", ")}`);
  // automatic backup
  { cost(); const t = hr(); try { await w.IsoApp.autoBackup(); } catch (e) { R.note("autoBackup: " + e.message); } R.rec("Automatic Backup: run now", hr() - t, { cost: cost() }); }
  global.gc && global.gc(); R.note(`heap used ${mb(process.memoryUsage().heapUsed)}, rss ${mb(process.memoryUsage().rss)}`);
  a.errs.length && R.note("errors: " + a.errs.slice(0, 5).join(" | "));
  R.save({ lines: LN, gens: GN, care: CD, colonies: d.bins.length, entries: d.log.length, logMB: +(files["fishroom/log.json"].length / 1048576).toFixed(2) });
  process.exit(0);
})().catch((e) => { console.error(e); R.save({ crash: String(e.stack) }); process.exit(1); });
