// E11 Corkbark: start-up, every screen, the common taps, scroll-sized lists, search, charts (Growth: weights and the
// Govee Temperature / Humidity charts), Money, backup / restore, Hand Over, Govee live readings, at one size.
// jsdom (localStorage backend, as E4's boot) on a shared machine: relative numbers, not phone times.
//   REPO=<checkout> node c-scale.js <animals> <years> <sensors>     e.g. 50 1 2 · 500 1 10 · 500 5 10   (PROF=1: per step)
const L = require("./c-boot.js");
const C = require("./c-data.js");
const { hr, settle, until, recorder, mb, sleep } = require("./s-lib.js");
const NA = +(process.argv[2] || 50), YR = +(process.argv[3] || 1), NS = +(process.argv[4] || 2);
const R = recorder(`c-scale-${NA}x${YR}`);
const NOW = Date.parse("2026-12-30T18:30:00");
(async () => {
  const d = C.data({ animals: NA, years: YR, sensors: NS }); const store = C.files(d);
  R.note(`data: ${d.animals.length} animals, ${d.log.length} entries, log.json ${mb(store["reptileroom/log.json"].length)}, animals.json ${mb(store["reptileroom/animals.json"].length)}, ${NS} Govee sensors with 90 days`);
  let T;
  for (const k of [1, 2]) { const t = hr(); T = await L.boot({ store: { ...store }, now: NOW }); R.rec(`cold start ${k} (scripts → Today drawn)`, hr() - t); if (k === 1) { try { T.w.close(); } catch (e) {} } }
  const { w } = T; const RR = T.R;
  if (T.errors.length) R.note("errors at start: " + T.errors.slice(0, 3).join(" | "));
  // instrumentation: model builds and the bytes each save writes
  const M = w.ReptileModel, ob = M.build; let nb = 0, bms = 0; M.build = function (...a) { const t = hr(); const r = ob.apply(this, a); bms += hr() - t; nb++; return r; };
  const be = RR.db.backend, owr = be.write.bind(be); let wc = 0, wn = 0; be.write = async (n, t) => { wc += String(t).length; wn++; return owr(n, t); };
  const cost = () => { const s = `model×${nb} ${Math.round(bms)}ms · ${wn} writes ${mb(wc)}`; nb = 0; bms = 0; wc = 0; wn = 0; return s; };
  const nodes = () => w.document.querySelectorAll("#app *, #sheethost *").length;
  const actEl = (a, data = {}) => w.document.querySelector(`#sheethost [data-act="${a}"]${Object.entries(data).map(([k, v]) => `[data-${k}="${v}"]`).join("")}`) || w.document.querySelector(`[data-act="${a}"]${Object.entries(data).map(([k, v]) => `[data-${k}="${v}"]`).join("")}`);
  let tb = ""; const clr = () => { tb = T.toast(); const t = w.document.getElementById("toastmsg"); if (t) t.textContent = ""; };
  const newT = (re = /./) => () => { const t = T.toast(); return t && t !== tb && re.test(t); };
  const closeSheet = async () => { for (let i = 0; i < 3; i++) { const b = w.document.querySelector('#sheethost [data-act="close"]'); if (!b) break; b.click(); await settle(w); } };
  cost();
  // every tab
  for (const t of ["today", "animals", "log", "money", "more", "animals"]) await R.step(`tab ${t}`, w, () => actEl("tab", { t }).click(), null, () => ({ nodes: nodes(), cost: cost() }));
  R.note(`Animals: ${w.document.querySelectorAll('#app [data-act="animal"]').length} rows drawn of ${d.animals.length}; Show More: ${!!actEl("amore") || /Show More/.test(T.text())}`);
  const kv = w.document.querySelector('[data-act="kview"]:not([aria-pressed="true"])'); if (kv) await R.step("Animals: other view", w, () => kv.click(), null, () => ({ nodes: nodes(), cost: cost() }));
  const kv2 = w.document.querySelector('[data-act="kview"]:not([aria-pressed="true"])'); if (kv2) await R.step("Animals: back", w, () => kv2.click(), null, () => ({ nodes: nodes() }));
  // search
  await R.step("Search: open", w, () => actEl("search").click(), () => w.document.querySelector("#sheethost input"));
  const sq = w.document.querySelector("#sheethost input");
  let q = ""; for (const ch of "python") { q += ch; await R.step(`Search: type "${q}"`, w, () => { sq.value = q; sq.dispatchEvent(new w.Event("input", { bubbles: true })); }, null, () => ({ nodes: nodes() })); }
  await sleep(300); R.note(`search "python": ${w.document.querySelectorAll("#sheethost [data-act]").length} buttons in the sheet`);
  await R.step(`Search: type "pied 4"`, w, () => { sq.value = "pied 4"; sq.dispatchEvent(new w.Event("input", { bubbles: true })); }, null, () => ({ nodes: nodes() }));
  await closeSheet(); cost();
  // the Log tab, a filter and Show More
  await R.step("tab log (again)", w, () => actEl("tab", { t: "log" }).click(), null, () => ({ rows: w.document.querySelectorAll("#app .lrow, #app [data-act=editlog], #app li").length, nodes: nodes() }));
  const lf = w.document.querySelectorAll('[data-act="lfilter"]')[1]; if (lf) await R.step(`Log: filter ${lf.dataset.f}`, w, () => lf.click(), null, () => ({ nodes: nodes() }));
  const lm = actEl("logmore"); if (lm) await R.step("Log: Show More", w, () => lm.click(), null, () => ({ nodes: nodes() }));
  // an animal with a sensor: its page, every tab (Growth: the charts)
  const sensor = RR.model.active.find((a) => a.govee) || RR.model.active[0];
  const plain = RR.model.active.find((a) => !a.govee && a.id !== sensor.id);
  actEl("tab", { t: "animals" }).click(); await settle(w); cost();
  await R.step("open an animal (with a sensor)", w, () => actEl("animal", { id: sensor.id }).click(), () => actEl("atab"), () => ({ entries: RR.model.byId[sensor.id].logs.length, nodes: nodes(), cost: cost() }));
  for (const tb2 of [...w.document.querySelectorAll('[data-act="atab"]')].map((b) => b.dataset.v || b.dataset.t || b.textContent.trim()).filter((v, i, a) => a.indexOf(v) === i).slice(0, 5)) {
    const b = [...w.document.querySelectorAll('[data-act="atab"]')].find((x) => (x.dataset.v || x.dataset.t || x.textContent.trim()) === tb2); if (!b) continue;
    await R.step(`animal tab ${b.textContent.trim().slice(0, 20)}`, w, () => b.click(), null, () => ({ nodes: nodes(), svg: w.document.querySelectorAll("#app svg").length, pts: w.document.querySelectorAll("#app svg circle, #app svg path, #app svg polyline").length, cost: cost() }));
  }
  // chart data prep alone: the Govee history as chart points (rgovee.js histSeries) for 90 days and 7 days
  { const G = w.CorkbarkGovee; const a = RR.model.byId[sensor.id]; if (G && G.histSeries && a.goveeHist) { for (const days of [90, 7]) { const from = new Date(NOW - days * 864e5).toISOString().slice(0, 10); const t = hr(); let s; for (let i = 0; i < 10; i++) s = G.histSeries(a.goveeHist, a, from, "2026-12-30"); R.rec(`chart prep: Govee histSeries ${days} days (×1 of 10)`, (hr() - t) / 10, { points: a.goveeHist.length, series: s.t.day.length + s.t.night.length }); } } else R.note(`no CorkbarkGovee.histSeries (${!!G})`); }
  // the common taps on a plain animal
  actEl("tab", { t: "animals" }).click(); await settle(w); actEl("animal", { id: plain.id }).click(); await settle(w); cost();
  clr(); await R.step("✓ Fed (one tap) → toast", w, () => actEl("quickfeed", { id: plain.id }).click(), newT(), () => ({ toast: T.toast().slice(0, 50), cost: cost() }));
  await sleep(300); clr(); await R.step("Shed (one tap) → toast", w, () => actEl("quickshed", { id: plain.id }).click(), newT(), () => ({ toast: T.toast().slice(0, 50), cost: cost() }));
  await sleep(300);
  const wb = [...w.document.querySelectorAll(`[data-act="log"][data-id="${plain.id}"]`)].find((b) => /Weigh/.test(b.textContent));
  if (wb) { await R.step("Weigh: open the sheet", w, () => wb.click(), () => w.document.querySelector("#sheethost input")); const gi = [...w.document.querySelectorAll("#sheethost input")].find((i) => /gram|weight|_g\b|^l_g/i.test(i.id + i.name + (i.getAttribute("aria-label") || ""))) || w.document.querySelector("#sheethost input[inputmode=decimal]"); if (gi) { gi.value = "812"; gi.dispatchEvent(new w.Event("input", { bubbles: true })); } clr(); await R.step("Weigh: Save → toast", w, () => w.document.querySelector('#sheethost [data-act="save"]').click(), newT(), () => ({ toast: T.toast().slice(0, 50), cost: cost() })); }
  await closeSheet(); await sleep(300);
  // Today: Done For All feeds (the sheet, then Save)
  actEl("tab", { t: "today" }).click(); await settle(w); cost();
  const bulk = actEl("bulk", { k: "feed" }) || actEl("bulk");
  if (bulk) {
    const lbl = bulk.getAttribute("aria-label");
    await R.step(`Today: ${lbl.slice(0, 40)}: open`, w, () => bulk.click(), () => w.document.querySelector('#sheethost [data-act="save"]'), () => ({ rows: w.document.querySelectorAll("#sheethost .bulkrow").length, cost: cost() }));
    clr(); await R.step("Done For All: Save → toast", w, () => w.document.querySelector('#sheethost [data-act="save"]').click(), newT(), () => ({ toast: T.toast().slice(0, 60), cost: cost() }));
  } else R.note("no Done For All on Today");
  await closeSheet();
  // Money
  await R.step("tab money", w, () => actEl("tab", { t: "money" }).click(), null, () => ({ nodes: nodes(), cost: cost() }));
  // backup and restore
  let text = "";
  { const t = hr(); text = await RR.db.exportBackup(new Date(NOW)); R.rec("Backup: the file made (db.exportBackup)", hr() - t, { size: mb(text.length) }); }
  { const t = hr(); const info = w.ReptileStore ? null : null; void info; }
  actEl("tab", { t: "more" }).click(); await settle(w); actEl("more:backup").click(); await settle(w);
  clr(); await R.step("Backup: Save Backup File → toast", w, () => actEl("export").click(), newT(), () => ({ toast: T.toast().slice(0, 50), size: mb((w.__lastDownload || {}).text ? w.__lastDownload.text.length : 0) }));
  cost();
  await R.step("Restore: read the file → sheet", w, () => RR.importText(text.replace(/"Rack 1"/, '"Rack 1 Restored"')), () => w.document.querySelector('#sheethost [data-act="save"]'), () => ({ sheet: T.sheet().slice(0, 80) }));
  clr(); await R.step("Restore: Restore → toast", w, () => w.document.querySelector('#sheethost [data-act="save"]').click(), newT(/Restored|Not Restored|⚠️/), () => ({ toast: T.toast().slice(0, 70), cost: cost() }));
  R.note(`after the restore: ${RR.db.lists.log.length} entries, ${RR.db.lists.animals.length} animals; files: ${Object.keys(T.w.localStorage).length} keys, ${Object.entries((() => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k).length; } return o; })()).filter(([, n]) => n > 100000).map(([k, n]) => `${k.replace("reptileroom/", "")} ${mb(n)}`).join(", ")}`);
  // Hand Over Records: the file for the animal with the most history, then read back as the new keeper's phone would
  await closeSheet();
  const big = RR.model.active.slice().sort((a, b) => b.logs.length - a.logs.length)[0];
  actEl("tab", { t: "animals" }).click(); await settle(w); actEl("animal", { id: big.id }).click(); await settle(w);
  clr(); w.__lastDownload = null;
  await R.step(`Hand Over: make the file (${big.logs.length} entries)`, w, () => { const b = w.document.createElement("button"); b.dataset.act = "handover"; b.dataset.id = big.id; w.document.getElementById("app").appendChild(b); b.click(); b.remove(); }, () => w.__lastDownload && /handover/.test(w.__lastDownload.text.slice(0, 300)), () => ({ size: mb(((w.__lastDownload || {}).text || "").length), toast: T.toast().slice(0, 50) }));
  if (w.__lastDownload && w.__lastDownload.text) {
    const ho = w.__lastDownload.text; const IM = w.CorkbarkImport;
    let t = hr(); const h2 = IM.readHandover(ho, { today: "2026-12-30" }); R.rec("Hand Over: read it (readHandover)", hr() - t, { ok: h2 && h2.ok, entries: h2 && h2.log ? h2.log.length : "?" });
    t = hr(); const p = IM.handoverPlan(h2, RR.db.lists); R.rec("Hand Over: plan against this big phone (handoverPlan)", hr() - t, { keys: Object.keys(p || {}).slice(0, 6).join(",") });
    // the new keeper: a phone with nothing on it
    const T2 = await L.boot({ store: {}, now: NOW });
    t = hr(); T2.R.importText(ho); await until(() => T2.w.document.querySelector('#sheethost [data-act="save"]'), 60000); R.rec("Hand Over: open it on a new phone (sheet)", hr() - t);
    t = hr(); T2.w.document.querySelector('#sheethost [data-act="save"]').click(); await until(() => /Added|⚠️/.test(T2.toast()), 120000); R.rec("Hand Over: Add on the new phone → toast", hr() - t, { toast: T2.toast().slice(0, 60), entries: T2.R.db.lists.log.length });
    try { T2.w.close(); } catch (e) {}
  }
  // Govee: one listen of every sensor (the mock Bluetooth hears each one), and the save of their history
  if (NS) {
    const G = w.CorkbarkGovee; R.note(`Govee module: ${!!G}; sensors on animals: ${RR.model.active.filter((a) => a.govee).length}`);
  }
  global.gc && global.gc(); R.note(`heap used ${mb(process.memoryUsage().heapUsed)}, rss ${mb(process.memoryUsage().rss)}`);
  T.errors.length && R.note("errors: " + T.errors.slice(0, 5).join(" | "));
  R.save({ animals: NA, years: YR, sensors: NS, entries: d.log.length, logMB: +(store["reptileroom/log.json"].length / 1048576).toFixed(2) });
  process.exit(0);
})().catch((e) => { console.error(e); R.save({ crash: String(e.stack) }); process.exit(1); });
