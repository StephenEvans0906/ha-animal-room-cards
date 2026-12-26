// D2 Corkbark data-loss fuzzer: seeded, replayable random use of the real app (apps/reptile/www in jsdom, lib.js).
// Two kinds of action:
//   - targeted flows from the D2 list, all through the screens: Done For All Due (and its Undo), live feeder cultures
//     (add, Fed / Watered, Restarted, Plenty / Low / Crashed, edit, delete, their Today rows), For Sale → Log The Sale →
//     Archive As Sold (and Undo), Away Dates (the Pet Sitter Sheet's dates, I'm Not Away / I'm Away, Welcome Back), sales
//     and purchases (fees, shipping, Arrived OK / DOA), freezer buys and recounts, feeds, entries, edit and delete;
//   - "monkey": a few taps on any button the screen shows (data-act), filling the open sheet's fields with random
//     values before its Save; files, purchases of Pro, sample data, photos and picture sharing are left out.
// Every 100 steps an export → import round trip (Backup file → Restore), 50 steps after each a restart.
// Invariants after every step:
//   no thrown error (window errors, console.error, unhandled rejections); every tap toasts or changes the screen
//   the app's lists in memory = what it saved (localStorage); no NaN or negative freezer count, weight or money
//   each freezer item's count = its own replay of the freezer entries (last Recount, + buys, − pulls, never below 0)
//   Money (model and the Money tab's All Time box) = the sum of the saved sales, purchases, freezer buys and fees
//   nothing saved disappears unless the step deleted it (✕ twice, Delete, Undo); an unknown field from a newer build
//   (zKeep, put on every record by importNew) is never dropped by any later edit
//   Undo right after a change puts every list back exactly; export → import and a restart change nothing
//   Done For All Due: one Fed per checked animal; Log The Sale with Archive As Sold: the animal archived as Sold
"use strict";
const path = require("path");
const E = require("../engine.js");
const L = require("./lib.js");
const { Skip, pick, chance, tick, J, P, safeP, firstDiff } = E;
const DAY = 86400000;
const LISTS = ["animals", "log", "freezer", "supplies", "deleted"];
const NAMES = ["Bo", "Rex", "Kiwi", "Pumpkin", "Noodle", "Ruby", "Mango", "bo", "Spike", "Ünïcødé", "<b>x</b>", "O'Neil \"Snek\""];
const FEEDERS = ["Small Rats", "Mice Hoppers", "Crickets", "Dubia", "small rats"];
const ymd = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dateBack = (S, n) => ymd(S.env.now - n * DAY);
// buttons the monkey never taps: files and shares that need a real phone, Pro purchases, sample data, photos, PDFs
const NO_ACT = new Set(["export", "import", "addfile", "handover", "probuy", "prorestore", "promanage", "protest", "studio", "buildline", "samples", "samplesclear", "sampleskeep", "photo", "phcam", "phlib", "phview", "phshare", "phcompare", "phdel", "phcover", "phcap", "vetpdf", "vetimg", "lbgo", "shgo", "fspic", "stpdf", "stpng", "csv", "imsheet", "imorder", "more:feedback", "more:pro", "salelist", "sitter", "remon", "remhour", "more:labels", "labelopen", "gcompare", "gcmp", "gcmpre"]);
const QUIET_ACT = new Set(["tab", "atab", "lfilter", "agroup", "ggroup", "pickt", "picks", "pickst", "picksch", "pickk", "pickq", "pickn", "pickr", "pickc", "pickf", "pickprey", "pickdust", "pickfecal", "pickbk", "pickbt", "pickstr", "pickship", "brkind", "brmethod", "cfkind", "suplevel", "cflevel", "gshow", "setfd", "setrd"]);

const app = { name: "corkbark", tapGap: 0 };
app.env = (seed) => ({ ls: seed % 2 ? { "reptileroom/settings.json": J({ pro: true }) } : {}, now: Date.parse("2026-05-01T15:00:00") + (seed % 1000) * 60000 });
app.boot = (env) => L.boot(env);
// a Save whose sheet already shows its error (the same one again) has answered the tap
app.responded = (S, el) => { const e = $(S, "#sherr"); return !!(el && el.closest && el.closest("#sheethost") && sheetOpen(S) && e && visible(e) && e.textContent); };
// (the Pet Sitter Sheet and the Vet Sheet open after an await: the guide, the photos; give them a moment)
app.afterTap = (label) => (/sitter|vet/i.test(label) ? 200 : 0);
app.domText = (S) => { const d = S.h.w.document; return (d.querySelector("main") ? d.body.innerHTML : d.body.innerHTML); };
app.busySig = (S) => `${S.h.toasts.length}:${(S.h.w.localStorage.getItem("reptileroom/log.json") || "").length}:${(S.h.w.document.getElementById("sheethost") || {}).innerHTML?.length}`;
app.snap = (S) => {
  const ls = S.h.w.localStorage, out = { raw: {} };
  for (const n of LISTS) { let a = []; try { a = P(ls.getItem(`reptileroom/${n}.json`) || "[]"); } catch (e) { a = [{ broken: String(e) }]; } out[n] = a; out.raw[n] = ls.getItem(`reptileroom/${n}.json`) || "[]"; out[n + "ById"] = new Map(a.map((x) => { const d = safeP(x.description); return [String(d.id != null ? d.id : `uid:${x.uid}`), { it: x, d }]; })); }
  try { out.settings = P(ls.getItem("reptileroom/settings.json") || "{}"); } catch (e) { out.settings = { broken: true }; }
  return out;
};
const R_ = (S) => S.h.R, $ = (S, s) => S.h.w.document.querySelector(s), $$ = (S, s) => [...S.h.w.document.querySelectorAll(s)];
const visible = (el) => el && !el.disabled && !el.closest(".hidden") && !el.closest("[hidden]");
const sheetOpen = (S) => { const sh = $(S, "#sheethost"); return !!(sh && visible(sh) && sh.innerHTML.trim()); };
const model = (S) => S.h.R.model;
async function goTab(S, t) { const b = $(S, `[data-act="tab"][data-t="${t}"]`); if (!b) throw new Skip(`no tab ${t}`); await S.tap(b, `tab ${t}`, { quiet: true }); }
async function home(S) {
  for (let i = 0; i < 6 && sheetOpen(S); i++) { const c = $(S, '#sheethost [data-act="close"]') || $$(S, "#sheethost button").find((b) => /Cancel/.test(b.textContent)); if (!c) break; await S.tap(c, "close sheet", { quiet: true }); }
  const so = $(S, "#sitterov #stclose"); if (so) await S.tap(so, "sitter close", { quiet: true });
}
// fill the open sheet's fields: each with some chance, a value that fits its type (or a bad one now and then)
function fillSheet(S, r, p = 0.5) {
  const els = $$(S, "#sheethost input, #sheethost select, #sheethost textarea").filter(visible);
  for (const el of els) {
    if (!chance(r, p)) continue;
    const id = el.id || "", t = el.type;
    if (t === "file" || t === "hidden") continue;
    if (el.tagName === "SELECT") { const o = [...el.options].map((x) => x.value); if (o.length) S.fill(el, pick(r, o), id); continue; }
    if (t === "checkbox") { S.fill(el, !el.checked, id); continue; }
    if (t === "date") { S.fill(el, chance(r, 0.93) ? dateBack(S, Math.floor(r() * 60) - (chance(r, 0.1) ? 5 : 0)) : pick(r, ["", "2026-02-30", "1989-01-01"]), id); continue; }
    if (t === "time") { S.fill(el, pick(r, ["08:00", "19:45", ""]), id); continue; }
    const num = t === "number" || /decimal|numeric/.test(el.getAttribute("inputmode") || "") || /price|fee|qty|count|cnt|_g$|grams|feed|days|low|len|every|restart|care|weight|oz|tf|rh|paid|qdays/.test(id);
    if (num) S.fill(el, chance(r, 0.85) ? String(pick(r, [1, 2, 3, 5, 7, 10, 14, 25, 120, 0.5, 250])) : pick(r, ["", "x", "-3", "0", "1e9", "2.5.1"]), id);
    else S.fill(el, chance(r, 0.9) ? pick(r, NAMES.concat(FEEDERS, ["note", "Jo", "UPS", "1Z999", ""])) : pick(r, ["x".repeat(300), "🐍", "__proto__", "<img src=x onerror=1>"]), id);
  }
}
const A = {};
// a few taps on whatever the screen offers (a sheet's buttons first when one is open)
A.monkey = async (S, r) => {
  const n = 1 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    // (the Pet Sitter Sheet covers the page too: only its own buttons, which have ids, not data-act)
    const so = $(S, "#sitterov");
    if (so) {
      const sb = [...so.querySelectorAll("button")].filter(visible).filter((x) => !/pdf|png|share|copy|text/i.test(x.id || ""));
      if (!sb.length) throw new Skip("nothing to tap on the sitter sheet");
      const x = pick(r, sb); if (x.id === "stsave") { for (const el of [...so.querySelectorAll("input, textarea")].filter(visible)) if (chance(r, 0.3)) S.fill(el, el.type === "date" ? dateBack(S, Math.floor(r() * 20) - 10) : el.type === "checkbox" ? !el.checked : pick(r, ["Jo", "555-0100", "", "feed Tuesdays"]), el.id); }
      const pn = (S.h.w.document.getElementById("stpgn") || {}).textContent || "", m = pn.match(/(\d+)\D+(\d+)/);
      const atEnd = /^(stpgp|stpgn2)$/.test(x.id) && (!m || (x.id === "stpgp" && m[1] === "1") || (x.id === "stpgn2" && m[1] === m[2]));
      await S.tap(x, `sitter:${x.id || x.textContent.trim().slice(0, 12)}`, { quiet: atEnd || x.getAttribute("aria-pressed") === "true" }); // (finding L4: the pager's ends do nothing)
      continue;
    }
    const scope = sheetOpen(S) ? "#sheethost " : ""; // (an open sheet covers the page: only its own buttons can be tapped)
    let bs = $$(S, `${scope}[data-act]`).filter(visible).filter((b) => !NO_ACT.has(b.dataset.act));
    if (!bs.length) bs = $$(S, "[data-act]").filter(visible).filter((b) => !NO_ACT.has(b.dataset.act));
    if (!bs.length) throw new Skip("nothing to tap");
    let b = pick(r, bs); const act = b.dataset.act;
    // (filling a field can redraw the sheet: the button is found again after it)
    if (act === "save") { fillSheet(S, r, 0.4); b = $$(S, '#sheethost [data-act="save"]').filter(visible)[0] || b; }
    if (b.getAttribute("aria-pressed") === "true" && /^(pick|br|cf|sh|lb|ph)/.test(act)) { await S.tap(b, act, { quiet: true }); continue; } // (a chip already picked)
    // (R5) the Growth tab's chart box with one point holds only the hint "Weigh again to see a chart" (no svg): a tap there has
    // nothing to pick, and jsdom has no layout, so a tap on a real chart always picks its last point; neither is a silent button
    if (act === "gpt") { await S.tap(b, act, { quiet: true }); continue; }
    // finding C2 (repro-stale-tap-again.js): a row still says "Tap Again" after another tap disarmed it; that tap only arms it
    if (/^(delanimal|dellog|archive)$/.test(act) && /Tap Again/.test(b.textContent) && !S.h.R.ui.open) { S.known["C2-stale-tap-again"] = (S.known["C2-stale-tap-again"] || 0) + 1; await S.tap(b, `${act} (stale arm)`, { quiet: true }); continue; }
    if (/^(delanimal|dellog|delsup|delbulb|cfdel|archive)$/.test(act)) { await S.tap(b, act); S.env.now += 900; await tick(20); const b2 = $$(S, `[data-act="${act}"]`).filter(visible).find((x) => x.dataset.id === b.dataset.id && x.dataset.uid === b.dataset.uid); if (b2 && chance(r, 0.7)) await S.tap(b2, `${act} (confirm)`); continue; }
    await S.tap(b, act, { quiet: QUIET_ACT.has(act) });
  }
};
A.addAnimal = async (S, r) => {
  await home(S);
  if ((model(S).active || []).length >= 6) throw new Skip("enough animals");
  await goTab(S, "animals");
  await S.tap($(S, '[data-act="addanimal"]'), "add animal");
  if (!$(S, "#a_name")) throw new Skip("no animal form (limit)");
  S.fill($(S, "#a_name"), pick(r, NAMES) + (chance(r, 0.4) ? ` ${Math.floor(r() * 9)}` : ""), "name");
  if (chance(r, 0.8)) S.fill($(S, "#a_feed"), pick(r, ["7", "5", "10", "14", "", "x"]), "feed");
  if (chance(r, 0.7)) S.fill($(S, "#a_acq"), dateBack(S, Math.floor(r() * 90)), "acquired");
  const fz = $(S, "#a_fz"); if (fz && chance(r, 0.75)) { const o = [...fz.options].map((x) => x.value).filter(Boolean); if (o.length) S.fill(fz, pick(r, o), "freezer"); }
  if (chance(r, 0.3)) fillSheet(S, r, 0.2);
  await S.tap($(S, '#sheethost [data-act="save"]'), "save animal");
};
A.freezer = async (S, r) => {
  await home(S); await goTab(S, "more"); await S.tap($(S, '[data-act="more:freezer"]'), "freezer & feeders");
  const items = $$(S, '[data-act="fzbuy"]'), x = r();
  if (!items.length || x < 0.3) {
    const add = $(S, '.appbar [data-act="fzadd"]') || $(S, '[data-act="fzadd"]'); await S.tap(add, "add feeder");
    S.fill($(S, "#z_name"), pick(r, FEEDERS) + (chance(r, 0.3) ? " XL" : ""), "name"); if ($(S, "#z_qty")) S.fill($(S, "#z_qty"), pick(r, ["10", "25", "0", "", "x"]), "qty");
    await S.tap($(S, '#sheethost [data-act="save"]'), "save feeder"); return;
  }
  if (x < 0.65) { await S.tap(pick(r, items), "freezer buy"); fillSheet(S, r, 0.7); if ($(S, "#z_qty")) S.fill($(S, "#z_qty"), pick(r, ["5", "12", "1", "0", "x"]), "qty"); if ($(S, "#z_price")) S.fill($(S, "#z_price"), pick(r, ["20", "12.50", "", "0", "x"]), "price"); await S.tap($(S, '#sheethost [data-act="save"]'), "save buy"); return; }
  const cs = $$(S, '[data-act="fzcount"]'); if (!cs.length) throw new Skip("no recount");
  await S.tap(pick(r, cs), "freezer recount"); if ($(S, "#z_qty")) S.fill($(S, "#z_qty"), pick(r, ["4", "0", "30", "x", ""]), "qty"); await S.tap($(S, '#sheethost [data-act="save"]'), "save recount");
};
A.quickfeed = async (S, r) => {
  await home(S); await goTab(S, "today");
  const q = $$(S, 'main [data-act="quickfeed"]'); if (!q.length) throw new Skip("no quick feed");
  S.intent.feedLog = true; await S.tap(pick(r, q), "quick fed");
};
// Done For All Due: the sheet (everyone checked), some unticked, Log; half the time Undo right away
A.bulk = async (S, r) => {
  await home(S); await goTab(S, "today");
  let bs = $$(S, 'main [data-act="bulk"]');
  if (!bs.length) { S.env.now += (3 + Math.floor(r() * 5)) * DAY; S.h.R.refresh(); S.h.R.render(); await S.settle(); bs = $$(S, 'main [data-act="bulk"]'); } // (days go by until feeds come due)
  if (!bs.length) throw new Skip("no Done For All");
  const b = pick(r, bs); await S.tap(b, `done for all ${b.dataset.k}`);
  const boxes = $$(S, "#sheethost .bulkrow input"); if (!boxes.length) { S.bad("bulk", "the Done For All sheet lists nobody"); return; }
  for (const x of boxes) if (chance(r, 0.2)) S.fill(x, !x.checked, "untick");
  const picked = boxes.filter((x) => x.checked).map((x) => ({ id: x.dataset.id, care: x.dataset.care }));
  const before = app.snap(S);
  await S.tap($(S, '#sheethost [data-act="save"]'), "log for all");
  const after = app.snap(S);
  if (picked.length && after.raw.log !== before.raw.log) {
    const nw = [...after.logById.values()].filter((x) => !before.logById.has(x.d.id ? String(x.d.id) : `uid:${x.it.uid}`)).map((x) => x.d);
    for (const p of picked) { const k = b.dataset.k === "feed" ? nw.filter((d) => d.type === "feed" && d.animalId === p.id).length : nw.filter((d) => d.type === "care" && d.animalId === p.id).length; if (k !== 1) S.bad("bulk", `Done For All (${b.dataset.k}): animal ${p.id} got ${k} entries, expected 1 (toast: ${S.lastToast()})`); }
    if (chance(r, 0.5)) { const u = $(S, "#toastact"); if (visible(u)) { await S.tap(u, "undo (done for all)"); S.expect = { lists: before, why: "Undo right after Done For All" }; } }
  }
};
// live feeder cultures: add, the card's jobs, edit, delete; their Today rows
A.culture = async (S, r) => {
  await home(S);
  if (chance(r, 0.3)) { await goTab(S, "today"); const tj = $$(S, 'main [data-act="cfcare"], main [data-act="cfrestart"], main [data-act="cflevel"]'); if (tj.length) { await S.tap(pick(r, tj), "today culture job"); return; } }
  await goTab(S, "more"); await S.tap($(S, '[data-act="more:freezer"]'), "freezer & feeders");
  const cards = $$(S, 'main [data-act="cfedit"]'), x = r();
  if (!cards.length || x < 0.25) {
    await S.tap($(S, '.appbar [data-act="cfadd"]') || $(S, 'main [data-act="cfadd"]'), "add culture");
    const k = $$(S, '#sheethost [data-act="cfkind"]'); if (k.length) await S.tap(pick(r, k), "culture kind", { quiet: true });
    if (chance(r, 0.6)) S.fill($(S, "#cf_name"), pick(r, ["Flies #1", "Dubia Colony", "Crickets", "", "Springtails"]), "name");
    if ($(S, "#cf_restart") && chance(r, 0.4)) S.fill($(S, "#cf_restart"), pick(r, ["14", "7", "0", "x", ""]), "restart");
    if ($(S, "#cf_care") && chance(r, 0.4)) S.fill($(S, "#cf_care"), pick(r, ["3", "1", "0", "x"]), "care");
    if ($(S, "#cf_start") && chance(r, 0.4)) S.fill($(S, "#cf_start"), dateBack(S, Math.floor(r() * 30)), "start");
    await S.tap($(S, '#sheethost [data-act="save"]'), "save culture"); return;
  }
  const jobs = $$(S, 'main [data-act="cfcare"], main [data-act="cfrestart"], main [data-act="cflevel"]');
  if (jobs.length && x < 0.75) { await S.tap(pick(r, jobs), "culture job"); return; }
  await S.tap(pick(r, cards), "edit culture");
  if (chance(r, 0.25)) { const d = $(S, '#sheethost [data-act="cfdel"]'); if (d) { await S.tap(d, "delete culture"); S.env.now += 900; const d2 = $(S, '#sheethost [data-act="cfdel"]'); if (d2) await S.tap(d2, "delete culture (confirm)"); return; } }
  fillSheet(S, r, 0.4); await S.tap($(S, '#sheethost [data-act="save"]'), "save culture");
};
// For Sale → Log The Sale (Archive As Sold) → archived
A.forSale = async (S, r) => {
  await home(S); await goTab(S, "animals");
  const as = $$(S, 'main [data-act="animal"]').filter(visible); if (!as.length) throw new Skip("no animals");
  const a = pick(r, as), id = a.dataset.id; await S.tap(a, `animal ${id}`);
  const fs = $(S, ".fsline");
  if (fs && chance(r, 0.6)) {
    await S.tap(fs, "for sale line");
    const sold = $(S, '#sheethost [data-act="fssold"]');
    if (sold && chance(r, 0.75)) {
      await S.tap(sold, "log the sale");
      if (!$(S, "#m_price")) { S.bad("forsale", "Log The Sale didn't open the Sale sheet"); return; }
      const arch = $(S, "#m_arch"); if (arch && chance(r, 0.2)) S.fill(arch, !arch.checked, "archive as sold");
      const archOn = !!(arch && arch.checked), animal = ($(S, "#m_animal") || {}).value;
      if (chance(r, 0.5)) S.fill($(S, "#m_buyer"), pick(r, ["Jo", "Sam Lee", ""]), "buyer");
      if ($(S, "#m_fee") && chance(r, 0.4)) S.fill($(S, "#m_fee"), pick(r, ["12.50", "0", "x", ""]), "fee");
      if (chance(r, 0.3)) { const sh = $(S, '#sheethost [data-act="shipshow"]'); if (sh) { await S.tap(sh, "shipped?"); if ($(S, "#m_shipdate")) S.fill($(S, "#m_shipdate"), dateBack(S, Math.floor(r() * 4)), "ship date"); } }
      const before = app.snap(S);
      await S.tap($(S, '#sheethost [data-act="save"]'), "save sale");
      const after = app.snap(S);
      if (archOn && animal && after.raw.log !== before.raw.log) {
        const x = after.animalsById.get(String(animal));
        if (!x || !x.d.archived || x.d.archivedWhy !== "sold" || x.d.forSale) S.bad("forsale", `Log The Sale with Archive As Sold: animal ${animal} is ${x ? J({ archived: x.d.archived, why: x.d.archivedWhy, forSale: x.d.forSale }) : "gone"} (toast: ${S.lastToast()})`);
        if (chance(r, 0.4)) { const u = $(S, "#toastact"); if (visible(u)) { await S.tap(u, "undo (sale)"); S.expect = { lists: before, why: "Undo right after Log The Sale" }; } }
      }
      return;
    }
    const off = $(S, '#sheethost [data-act="fsoff"]'); if (off && chance(r, 0.5)) { await S.tap(off, "take off for sale"); return; }
    if ($(S, "#fs_price")) S.fill($(S, "#fs_price"), pick(r, ["250", "75.50", "", "x"]), "price");
    await S.tap($(S, '#sheethost [data-act="save"]'), "save for sale"); return;
  }
  const sh = $(S, '[data-act="sharea"]'); if (!sh) throw new Skip("no share (archived?)");
  await S.tap(sh, "share");
  const f = $(S, '#sheethost [data-act="forsale"]'); if (!f) throw new Skip("no For Sale");
  await S.tap(f, "for sale");
  if ($(S, "#fs_price")) S.fill($(S, "#fs_price"), pick(r, ["250", "75.50", "", "x", "1e6"]), "price");
  if ($(S, "#fs_note") && chance(r, 0.4)) S.fill($(S, "#fs_note"), "eating f/t", "note");
  await S.tap($(S, '#sheethost [data-act="save"]'), "save for sale");
};
A.money = async (S, r) => {
  await home(S); await goTab(S, "money");
  const sale = chance(r, 0.55);
  await S.tap($(S, `main [data-act="${sale ? "sale" : "purchase"}"], .appbar [data-act="${sale ? "sale" : "purchase"}"]`), sale ? "sale" : "purchase");
  if (!$(S, "#m_price")) throw new Skip("no money sheet");
  S.fill($(S, "#m_what"), pick(r, ["Hatchling", "Heat Mat", "Substrate", "", "Pumpkin", "Rats"]), "what");
  S.fill($(S, "#m_price"), pick(r, ["25", "12.99", "0", "", "x", "100000"]), "price");
  if ($(S, "#m_count") && chance(r, 0.5)) S.fill($(S, "#m_count"), pick(r, ["1", "3", "0", "x"]), "count");
  if ($(S, "#m_fee") && chance(r, 0.4)) S.fill($(S, "#m_fee"), pick(r, ["3.50", "40", "0", "x"]), "fee");
  if ($(S, "#m_animal") && chance(r, 0.4)) { const o = [...$(S, "#m_animal").options].map((x) => x.value); S.fill($(S, "#m_animal"), pick(r, o), "animal"); }
  if (chance(r, 0.3)) fillSheet(S, r, 0.3);
  await S.tap($(S, '#sheethost [data-act="save"]'), "save money");
  if (sheetOpen(S) && /Tap Save Again|Again/.test(($(S, "#sherr") || {}).textContent || "") && chance(r, 0.6)) await S.tap($(S, '#sheethost [data-act="save"]'), "save money (again)");
};
// any log entry from the Log tab or an animal's ➕
A.logEntry = async (S, r) => {
  await home(S);
  if (chance(r, 0.5)) { await goTab(S, "log"); await S.tap($(S, '.appbar [data-act="log"]') || $(S, '[data-act="log"]'), "log"); }
  else { await goTab(S, "today"); const ls = $$(S, 'main [data-act="log"]').filter(visible); if (!ls.length) throw new Skip("no log button"); await S.tap(pick(r, ls), "log (animal)"); }
  if (!sheetOpen(S)) throw new Skip("no log sheet");
  const kinds = $$(S, '#sheethost [data-act="pickt"]'); if (kinds.length && chance(r, 0.8)) await S.tap(pick(r, kinds), "kind", { quiet: true });
  for (const c of $$(S, '#sheethost [data-act^="pick"]').filter(visible)) if (c.dataset.act !== "pickt" && chance(r, 0.15)) await S.tap(c, c.dataset.act, { quiet: true });
  fillSheet(S, r, 0.5);
  await S.tap($(S, '#sheethost [data-act="save"]'), "save entry");
};
A.editEntry = async (S, r) => {
  await home(S); await goTab(S, chance(r, 0.7) ? "log" : "money");
  const es = $$(S, 'main [data-act="editlog"]').filter(visible); if (!es.length) throw new Skip("nothing to edit");
  const x = r();
  if (x < 0.3) { const ds = $$(S, 'main [data-act="dellog"]').filter(visible); if (ds.length) { const d = pick(r, ds), uid = d.dataset.uid; await S.tap(d, "delete entry"); S.env.now += 900; const d2 = $$(S, 'main [data-act="dellog"]').find((y) => y.dataset.uid === uid); if (d2) await S.tap(d2, "delete entry (confirm)"); return; } }
  await S.tap(pick(r, es), "edit entry");
  if (!sheetOpen(S)) throw new Skip("no edit sheet");
  for (const c of $$(S, '#sheethost [data-act^="pick"]').filter(visible)) if (chance(r, 0.12)) await S.tap(c, c.dataset.act, { quiet: true });
  fillSheet(S, r, 0.35);
  await S.tap($(S, '#sheethost [data-act="save"]'), "save edit");
};
// Away Dates: the Pet Sitter Sheet's dates (More → Pet Sitter Sheet), then Today's I'm Not Away / I'm Away / Got It
A.away = async (S, r) => {
  await home(S);
  if (chance(r, 0.45)) { await goTab(S, "today"); const b = $$(S, 'main [data-act="awayoff"], main [data-act="awayon"], main [data-act="awayseen"]'); if (b.length) { await S.tap(pick(r, b), "away button"); return; } }
  await goTab(S, "more"); await S.tap($(S, '[data-act="more:sitter"]'), "pet sitter sheet");
  if (!$(S, "#st_from")) throw new Skip("no sitter sheet");
  const st = Math.floor(r() * 30) - 15, len = pick(r, [0, 1, 4, 7, 20, 100]);
  S.fill($(S, "#st_from"), dateBack(S, -st), "from"); S.fill($(S, "#st_to"), chance(r, 0.9) ? dateBack(S, -(st + len)) : dateBack(S, -(st - 3)), "to");
  const sv = $(S, "#stsave"); if (!sv) throw new Skip("no sitter save");
  await S.tap(sv, "save sitter");
  const c = $(S, "#stclose"); if (c) await S.tap(c, "close sitter", { quiet: true });
  // finding C1 (repro-sitter-stale-today.js): saving the dates doesn't redraw Today; counted, then redrawn so the run goes on
  const m0 = modelSig(S); S.h.R.refresh(); S.h.R.render(); await S.settle();
  if (modelSig(S) !== m0) S.known["C1-sitter-dates-stale-today"] = (S.known["C1-sitter-dates-stale-today"] || 0) + 1;
};
A.undo = async (S, r) => {
  const u = $(S, "#toastact"); if (!visible(u) || $(S, "#toast").classList.contains("hidden")) throw new Skip("no undo");
  S.intent.undo = true; const t = S.lastToast(); await S.tap(u, "undo");
  if (/Restored/.test(t)) { S.zKeep = false; S.intent.wholesale = true; } // (Undo Restore: the phone as before the import)
};
A.day = async (S, r) => {
  await home(S);
  S.env.now += (1 + Math.floor(r() * 3)) * DAY + Math.floor(r() * 5) * 3600000;
  S.h.R.refresh(); S.h.R.render(); await S.settle();
};
// the Backup file (db.exportBackup, what Backup & Restore's Export writes) restored with Restore From A File
async function restoreText(S, r, text) {
  S.h.R.importText(text); await tick(30); await S.settle();
  const sv = $(S, '#sheethost [data-act="save"]'); if (!sv) { S.bad("import", `the restore sheet didn't open (toast: ${S.lastToast()})`); return false; }
  await S.tap(sv, "restore");
  if (!/Restored/.test(S.lastToast())) { S.bad("import", `restore didn't say it worked: ${S.lastToast()}`); return false; }
  return true;
}
const listsOf = (snap) => { const o = {}; for (const n of ["animals", "log", "freezer", "supplies"]) o[n] = snap[n].map((x) => ({ s: x.summary, st: x.status, d: safeP(x.description) })).sort((a, b) => String(a.d.id).localeCompare(String(b.d.id))); o.settings = snap.settings; return o; };
A.roundTrip = async (S, r) => {
  await home(S);
  const before = app.snap(S), m0 = modelSig(S);
  const text = await S.h.R.db.exportBackup(new Date(S.env.now));
  S.exports.push(text); if (S.exports.length > 3) S.exports.shift();
  if (!(await restoreText(S, r, text))) return;
  S.intent.wholesale = true; S.expect = { lists: before, why: "export → import round trip", model: m0 };
};
A.importNew = async (S, r) => {
  if (!S.exports.length) throw new Skip("no backup yet");
  await home(S);
  let b; try { b = P(S.exports[S.exports.length - 1]); } catch (e) { S.bad("export", "the backup isn't JSON"); return; }
  let n = 0; const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") { if (typeof o.description === "string" && o.description.startsWith("{")) { const d = P(o.description); d.zKeep = `z${++n}`; o.description = J(d); } else Object.values(o).forEach(walk); } };
  walk(b.lists || b); if (!n) throw new Skip("no records");
  if (!(await restoreText(S, r, J(b)))) return;
  S.intent.wholesale = true; S.zKeep = true;
};
A.restart = async (S, r) => {
  await home(S);
  const before = app.snap(S), m0 = modelSig(S);
  S.env.ls = S.h.dump(); S.h.close();
  S.h = await app.boot(S.env); S.errN = 0;
  S.intent.wholesale = true; S.expect = { lists: before, why: "closing and opening the app", model: m0 };
};
const modelSig = (S) => { const m = model(S); return J({ animals: m.animals.map((a) => [a.id, a.name, a.status, a.due, a.archived]), fz: m.freezer.map((f) => [f.id, f.count]), money: m.money.all, due: m.dueCount }); };
app.A = A;
app.WEIGHTS = { monkey: 30, addAnimal: 4, freezer: 5, quickfeed: 6, bulk: 7, culture: 7, forSale: 7, money: 6, logEntry: 8, editEntry: 6, away: 4, undo: 5, day: 4, roundTrip: 0.4, importNew: 0.5, restart: 0.4 };

// ---------- invariants ----------
const num = (v) => (v == null || v === "" ? null : Number(v));
function freezerOracle(snap) {
  const out = new Map();
  const logs = snap.log.map((x) => safeP(x.description)).map((d) => ({ ...d, sortKey: Number(d.sortKey) || 0 })).sort((a, b) => a.sortKey - b.sortKey || (a.ts || 0) - (b.ts || 0));
  for (const { d } of snap.freezerById.values()) {
    if (d.unused) continue;
    const id = d.id, fl = logs.filter((l) => l.type === "freezer" && l.item === id);
    const counts = fl.filter((l) => l.kind === "count"), base = counts[counts.length - 1];
    let c = base ? Math.max(0, +base.qty || 0) : 0;
    for (const l of fl) if ((!base || l.sortKey > base.sortKey) && (l.kind === "buy" || l.kind === "pull")) c = Math.max(0, c + (l.kind === "buy" ? +l.qty || 0 : -(+l.qty || 1)));
    out.set(String(id), c);
  }
  return out;
}
function moneyOracle(snap) {
  let inn = 0, out = 0;
  for (const x of snap.log) {
    const d = safeP(x.description), p = num(d.price);
    if (d.type === "sale" && p != null && Number.isFinite(p)) { inn += p; const f = num(d.fee); if (f != null && Number.isFinite(f)) out += f; }
    if ((d.type === "expense" || (d.type === "freezer" && d.kind === "buy")) && p != null && Number.isFinite(p)) out += p;
  }
  return { in: inn, out };
}
const REMOVE_TAPS = /delete|dellog|delanimal|delsup|delbulb|cfdel|undo|restore|archive/i;
app.check = (S, before, after, F) => {
  const R = S.h.R;
  // in memory = saved
  for (const n of LISTS) { const mem = J(R.db.lists[n] || []); if (mem !== after.raw[n]) F("shown-vs-saved", `${n}: the app holds ${R.db.lists[n].length} records, the phone saved ${after[n].length} (${firstDiff(R.db.lists[n], after[n])})`); }
  const m = R.model;
  // freezer
  const fo = freezerOracle(after);
  for (const f of m.freezer || []) {
    if (!Number.isFinite(f.count) || f.count < 0) F("count", `freezer ${f.name}: count ${f.count}`);
    const want = fo.get(String(f.id)); if (want != null && want !== f.count) F("freezer", `freezer ${f.name}: the app says ${f.count} left, its entries replay to ${want}`);
  }
  // money
  const mo = moneyOracle(after), all = m.money && m.money.all;
  if (!all || !Number.isFinite(all.in) || !Number.isFinite(all.out) || !Number.isFinite(all.net)) F("money", `Money All Time isn't a number: ${J(all)}`);
  else {
    if (Math.abs(all.in - mo.in) > 0.011 || Math.abs(all.out - mo.out) > 0.011) F("money", `Money All Time In ${all.in} / Spent ${all.out}; the saved entries add up to In ${mo.in.toFixed(2)} / Spent ${mo.out.toFixed(2)}`);
    if (Math.abs(all.net - (all.in - all.out)) > 0.011) F("money", `Net ${all.net} ≠ In − Spent`);
  }
  if (R.ui && R.ui.tab === "money" && !sheetOpen(S)) {
    const box = $$(S, "main .card").find((c) => /All Time/.test(c.textContent));
    if (box) { const v = [...box.querySelectorAll("b")].map((b) => Number(b.textContent.replace(/[^0-9.]/g, ""))); if (v.length >= 2 && (Math.abs(v[0] - Math.abs(all.in)) > 0.011 || Math.abs(v[1] - Math.abs(all.out)) > 0.011)) F("money-ui", `the Money tab's All Time shows In ${v[0]} / Spent ${v[1]}, the entries add up to ${all.in} / ${all.out}`); }
  }
  // weights and numbers in the log
  for (const { it, d } of after.logById.values()) for (const k of ["g", "price", "fee", "qty", "count"]) if (d[k] != null && d[k] !== "" && typeof d[k] !== "string" && !(Number.isFinite(+d[k]) && +d[k] >= 0)) F("count", `log ${it.summary}: ${k} = ${J(d[k])}`);
  // nothing lost that the step didn't delete
  if (!S.intent.wholesale) {
    const removing = S.taps.some((t) => REMOVE_TAPS.test(t));
    for (const n of ["animals", "log", "freezer", "supplies"]) for (const [id, x] of before[n + "ById"]) if (!after[n + "ById"].has(id) && !removing) F("lost", `${n} record ${x.it.summary} (${id}) is gone after ${S.cur} [${S.taps.join(", ")}]`);
  }
  if (S.zKeep) for (const n of ["animals", "log", "freezer", "supplies"]) for (const [id, x] of after[n + "ById"]) if (x.d.zKeep == null) { const was = before[n + "ById"].get(id); if (was && was.d.zKeep != null) F("lost-field", `${n} record ${x.it.summary} lost the unknown field zKeep (from a newer build's backup) after ${S.cur} [${S.taps.join(", ")}]`); }
  // whole-list expectations
  if (S.expect) {
    const a = listsOf(S.expect.lists), b = listsOf(after);
    for (const n of Object.keys(a)) { const d = firstDiff(a[n], b[n]); if (d) F("roundtrip", `${S.expect.why}: ${n} differ: ${d}`); }
    if (S.expect.model) { const d = firstDiff(S.expect.model, modelSig(S)); if (d) F("roundtrip", `${S.expect.why} (the app's model): ${d}`); }
  }
};
const X = E.make(app);
module.exports = { app, ...X };
if (require.main === module) X.main().catch((e) => { console.error(e); process.exit(2); });
