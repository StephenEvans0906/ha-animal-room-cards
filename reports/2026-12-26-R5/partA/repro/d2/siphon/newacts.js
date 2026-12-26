// D2 (campaign 3): the Siphon actions added since Z2/ZR2, for the screen fuzzer (fuzz.js), plus their invariants.
// Every action goes through the screens: the app layout (bottom bar, tank page, ⋮ menus), More → Away Dates, the
// spreadsheet import sheet (SiphonSheetImport.open is the file picker's own entry point), toasts and their Undo.
//   health    open a Health case (symptom chips), ✅ Recovered, Lost (→ the Loss form, Disease), 💊 Start Treatment
//   autodose  add, change, pause / resume and remove a pump line (Automatic Doses)
//   bottle    a supply that is a bottle (Edit Supply: Bottle Size, mL Left Now), 🔄 New Bottle; manual Dose entries
//   season    Seasonal Schedules: a key, months on / off, an alternate interval, save or clear
//   away      More → Away Dates: add, edit, delete a trip (whole room or chosen tanks), Got It on Welcome Back
//   sheetImport  a controller CSV (Apex / Seneye layout) through the import sheet, then sometimes the toast's Undo
//   roomGear  Room Equipment: add (with a price: Log As A Purchase In Money), ✓ Replaced (row and sheet), edit, delete
//   moneyUI   the Money tab on All Time: the summary's In / Spent / Net against the sum of the saved entries
// Invariants (newCheck, after every step):
//   bottle mL Left (the card's model) = mL at mlAt − manual Dose entries after it − automatic doses after it (own oracle)
//   Money: the model's totals (MONEY.totals on All Time) = the sum of the saved sales, fees and purchases (own oracle)
//   a Health case closed Lost by a Loss: the Loss is there (an undone / deleted Loss opens the case again)
//   Room Equipment: last = the newest done date (when it has done entries); a buyId names a purchase that exists
//   the sheet import's Undo: the log is back to what it was before the import (every entry it added is gone, no other)
"use strict";
module.exports = function install(ctx) {
  const { A, WEIGHTS, Skip, pick, chance, dateBack, tick, J, P, DAY } = ctx;
  const safeP = (s) => { try { return P(s || "{}"); } catch (e) { return {}; } };
  const W = (S) => S.h.w, D = (S) => S.h.w.document;
  const ev = (S, el, type) => el.dispatchEvent(new (W(S).Event)(type, { bubbles: true }));
  const set = (S, el, v, label) => { if (!el) throw new Skip(`no field ${label}`); el.value = v; ev(S, el, "input"); ev(S, el, "change"); };
  const today = (S) => dateBack(S, 0);
  const DOSERS = ["Easy Green", "Thrive", "All In One", "Seachem Flourish", "Excel"];

  // ---------- app layout navigation ----------
  // the tank's page on a tab (Overview / Log); the page is the card's #ov (the bottom bar's Tanks list opens it)
  async function tankPage(S, r, filt, ttab = "overview") {
    const t = await S.openTank(r, filt);
    const tb = S.R.querySelector(`[data-ttab="${ttab}"]`); if (tb && tb.getAttribute("aria-selected") !== "true") await S.tap(tb, `tab ${ttab}`, { quiet: true });
    return t;
  }
  // a ⋮ menu item: the Tanks list's (#appmenu) or the tank page's (#tpmenu)
  async function menuItem(S, menuId, sel, label) {
    let it = S.R.querySelector(`.amenu ${sel}`);
    if (!it) { const m = S.R.getElementById(menuId); if (!m) throw new Skip(`no ${menuId}`); await S.tap(m, `${menuId} (⋮)`); it = S.R.querySelector(`.amenu ${sel}`) || S.R.querySelector(sel); }
    if (!it) { const x = S.R.getElementById("menuclose"); if (x) await S.tap(x, "menu close", { quiet: true }); throw new Skip(`no menu item ${label}`); }
    await S.tap(it, label);
  }
  ctx.menuItem = menuItem;

  // ---------- Health cases ----------
  A.health = async (S, r) => {
    const t = await tankPage(S, r, (x) => !x.archived && !x.planned);
    S.intent = { tanks: [t.id], newLog: true };
    const rec = S.qa("[data-hlrec]"), lost = S.qa("[data-hllost]"), treat = S.qa("[data-hltreat]");
    const x = r();
    if (rec.length && x < 0.25) { await S.tap(pick(r, rec), "health recovered"); return; }
    if (lost.length && x < 0.55) {
      const b = pick(r, lost), cid = b.dataset.hllost;
      await S.tap(b, "health lost");
      const ws = S.R.getElementById("f_what_sel"); if (ws && !ws.value) { const o = [...ws.options].map((o) => o.value).filter((v) => v && v !== "__other__"); if (o.length) { S.pickOpt(ws, pick(r, o)); await S.settle(); } }
      if (S.R.getElementById("f_count")) set(S, S.R.getElementById("f_count"), pick(r, ["1", "1", "2", "0", ""]), "count");
      S.hlLost = { cid, at: S.trace.length };
      await S.tap(S.R.getElementById("logbtn"), "log loss (case)");
      await ctx.dym(S, r);
      return;
    }
    if (treat.length && x < 0.7) {
      await S.tap(pick(r, treat), "health start treatment");
      set(S, S.R.getElementById("f_what"), pick(r, ["Ich-X", "Paraguard", "Salt"]), "medicine");
      set(S, S.R.getElementById("f_days"), pick(r, ["5", "7", "3"]), "days");
      await S.tap(S.R.getElementById("logbtn"), "log treatment (case)");
      return;
    }
    // a new case from Log Something (the Log tab)
    const tb = S.R.querySelector('[data-ttab="log"]'); if (tb) await S.tap(tb, "tab log", { quiet: true });
    const sel = S.R.getElementById("ev"); if (!sel || ![...sel.options].some((o) => o.value === "health")) throw new Skip("no Health kind");
    S.pickOpt(sel, "health"); await S.settle();
    const syms = S.qa("[data-hlsym]"); for (let i = 0, n = Math.floor(r() * 3); i < n && syms.length; i++) await S.tap(pick(r, S.qa("[data-hlsym]")), "symptom");
    const names = (t.livestock || []).map((y) => y.name);
    if (chance(r, 0.6)) set(S, S.R.getElementById("f_what"), names.length && chance(r, 0.8) ? pick(r, names) : pick(r, ["", "Neon", "two fish"]), "which");
    if (chance(r, 0.5)) set(S, S.R.getElementById("fnote"), pick(r, ["white spots", "", "gasping at top"]), "see");
    if (chance(r, 0.3)) set(S, S.R.getElementById("fdate"), dateBack(S, Math.floor(r() * 10)), "date");
    await S.tap(S.R.getElementById("logbtn"), "log health");
  };

  // ---------- a bottle supply (for automatic and manual doses) ----------
  A.bottle = async (S, r) => {
    await S.home();
    { const sc = S.R.querySelector('[data-appgroup="supplies"]'); if (sc && sc.getAttribute("aria-pressed") !== "true") await S.tap(sc, "supplies chip", { quiet: true }); } // (R5: since 0cc597f Supplies sit behind the Tanks filter row's Supplies chip)
    const sups = S.qa("[data-supopen]");
    const x = r();
    if (x < 0.45 || !sups.length) {
      const add = S.R.getElementById("supadd") || S.R.querySelector('[data-onbfix="supply"]'); if (!add) throw new Skip("no supadd"); // (R5: an empty Supplies has only ➕ Add A Supply)
      await S.tap(add, "add supply");
      set(S, S.R.getElementById("sp_name"), pick(r, DOSERS), "name");
      set(S, S.R.getElementById("sp_qty"), pick(r, ["1", "2"]), "qty");
      const u = S.R.getElementById("sp_unit"); if (u) set(S, u, "bottles", "unit");
      await S.settle();
      const sz = S.R.getElementById("sp_size"); if (!sz) throw new Skip("no Bottle Size");
      set(S, sz, pick(r, ["500", "250", "1000", "100"]), "size");
      const su = S.R.getElementById("sp_sizeu"); if (su) S.pickOpt(su, "mL");
      await S.settle();
      const ml = S.R.getElementById("sp_ml"); if (ml && chance(r, 0.6)) set(S, ml, pick(r, ["400", "250", "90", "", "0"]), "ml left");
      S.intent = { supplies: true };
      await S.tap(S.R.getElementById("spsave"), "save supply");
      return;
    }
    if (x < 0.65) { // 🔄 New Bottle, or a new mL Left Now
      await S.tap(pick(r, sups), "open supply");
      S.intent = { supplies: true, newLog: true };
      const nb = S.qa(".modal button").find((b) => /New Bottle/.test(b.textContent));
      if (nb && chance(r, 0.5)) { await S.tap(nb, "new bottle"); return; }
      const ml = S.R.getElementById("sp_ml"); if (!ml) throw new Skip("not a bottle");
      set(S, ml, pick(r, ["300", "120", "0"]), "ml left");
      await S.tap(S.R.getElementById("spsave"), "save supply");
      return;
    }
    // a manual Dose entry naming a bottle (Log Something → Dosed)
    const t = await tankPage(S, r, (y) => !y.archived && !y.planned, "log");
    const sel = S.R.getElementById("ev"); if (!sel) throw new Skip("no log form");
    S.pickOpt(sel, "dose"); await S.settle();
    const names = S.lastSnap.supplies.filter((y) => safeP(y.description).kind !== "gear").map((y) => y.summary).filter(Boolean);
    const ws = S.R.getElementById("f_what_sel");
    const nm = names.length ? pick(r, names) : pick(r, DOSERS);
    if (ws && [...ws.options].some((o) => o.value === nm)) { S.pickOpt(ws, nm); await S.settle(); } else { if (ws) { S.pickOpt(ws, "__other__"); await S.settle(); } set(S, S.R.getElementById("f_what"), chance(r, 0.8) ? nm : nm.toLowerCase(), "what"); }
    if (S.R.getElementById("f_amount")) set(S, S.R.getElementById("f_amount"), pick(r, ["2", "5", "0.5", "10"]), "amount");
    const fu = S.R.getElementById("f_unit"); if (fu) { const o = [...fu.options].map((y) => y.value); if (o.includes("mL")) S.pickOpt(fu, chance(r, 0.85) ? "mL" : pick(r, o)); }
    if (chance(r, 0.25)) set(S, S.R.getElementById("fdate"), dateBack(S, Math.floor(r() * 6)), "date");
    S.intent = { tanks: [t.id], newLog: true, supplies: true };
    await S.tap(S.R.getElementById("logbtn"), "log dose");
  };

  // ---------- Automatic Doses ----------
  A.autodose = async (S, r) => {
    const t = await tankPage(S, r, (y) => !y.archived && !y.planned);
    S.intent = { tanks: [t.id] };
    if (!S.R.querySelector(".modal [data-adopen]") || chance(r, 0.3)) await menuItem(S, "tpmenu", "[data-adopen]", "automatic doses (⋮)");
    else await S.tap(S.R.querySelector(".modal [data-adopen]"), "automatic doses");
    if (!S.R.getElementById("adnew") && !S.R.getElementById("adsave")) {
      if (W(S).document.getElementById("prosheet") && !W(S).document.getElementById("prosheet").classList.contains("hidden")) throw new Skip("Pro sheet");
      throw new Skip("no autodose list");
    }
    const lines = S.qa("[data-adedit]"), pauses = S.qa("[data-adpause]"), rms = S.qa("[data-adrm]");
    const x = r();
    if (pauses.length && x < 0.2) { await S.tap(pick(r, pauses), "pause/resume"); return; }
    if (rms.length && x < 0.3) {
      const b = pick(r, rms), id = b.dataset.adrm; await S.tap(b, "remove (arm)");
      S.env.now += 600; const b2 = S.qa("[data-adrm]").find((y) => y.dataset.adrm === id); if (b2) await S.tap(b2, "remove (confirm)");
      return;
    }
    if (lines.length && x < 0.55) await S.tap(pick(r, lines), "edit line");
    else await S.tap(S.R.getElementById("adnew"), "add pump line");
    if (!S.R.getElementById("adsave")) throw new Skip("no form");
    const names = S.lastSnap.supplies.filter((y) => safeP(y.description).kind !== "gear").map((y) => y.summary).filter(Boolean);
    if (chance(r, 0.6) || !S.R.getElementById("ad_what").value) set(S, S.R.getElementById("ad_what"), names.length && chance(r, 0.85) ? pick(r, names) : pick(r, DOSERS.concat([""])), "what");
    const isNew = !S.R.getElementById("ad_ml").value;
    if (isNew || chance(r, 0.6)) set(S, S.R.getElementById("ad_ml"), chance(r, 0.88) ? pick(r, ["1", "2", "0.5", "3", "12", "1.5"]) : pick(r, ["0", "x", ""]), "ml");
    if (chance(r, 0.5)) set(S, S.R.getElementById("ad_per"), pick(r, ["1", "2", "4", "0", "49"]), "per");
    const from = S.R.getElementById("ad_from"); if (from && chance(r, 0.5)) set(S, from, chance(r, 0.85) ? dateBack(S, Math.floor(r() * 20)) : dateBack(S, -3), "from");
    if (chance(r, 0.25)) for (const v of S.qa("[data-adwd]").map((e) => e.dataset.adwd)) if (chance(r, 0.35)) { const el = S.qa("[data-adwd]").find((e) => e.dataset.adwd === v); if (el) await S.tap(el, "weekday"); }
    await S.tap(S.R.getElementById("adsave"), "save pump line");
  };

  // ---------- Seasonal Schedules ----------
  A.season = async (S, r) => {
    const t = await tankPage(S, r, (y) => !y.archived && !y.planned);
    S.intent = { tanks: [t.id] };
    if (!S.R.querySelector(".modal [data-seopen]") || chance(r, 0.3)) await menuItem(S, "tpmenu", "[data-seopen]", "seasonal (⋮)");
    else await S.tap(S.R.querySelector(".modal [data-seopen]"), "seasonal");
    const keys = S.qa("[data-sekey]"); if (!keys.length) throw new Skip("no season keys");
    const k = pick(r, keys); await S.tap(k, `season key ${k.dataset.sekey}`);
    const clr = S.qa("[data-seclear]");
    if (clr.length && chance(r, 0.15)) { await S.tap(pick(r, clr), "season clear"); return; }
    const pre = S.qa("[data-sepre]"); if (pre.length && chance(r, 0.5)) { const p = pick(r, pre); await S.tap(p, "season preset", { quiet: true }); /* (it only sets the month chips: one already matching changes nothing) */ }
    for (const v of S.qa("[data-sem]").map((e) => e.dataset.sem)) if (chance(r, 0.12)) { const el = S.qa("[data-sem]").find((e) => e.dataset.sem === v); if (el) await S.tap(el, "month"); }
    if (chance(r, 0.35)) { for (const v of S.qa("[data-sea]").map((e) => e.dataset.sea)) if (chance(r, 0.2)) { const el = S.qa("[data-sea]").find((e) => e.dataset.sea === v); if (el) await S.tap(el, "alt month"); } const ev2 = S.R.getElementById("se_every"); if (ev2) set(S, ev2, pick(r, ["7", "3", "14", "", "0", "x"]), "every"); }
    const sv = S.R.getElementById("sesave"); if (!sv) throw new Skip("no season save");
    await S.tap(sv, "season save");
  };

  // ---------- Away Dates (More → Away Dates) ----------
  const awq = (S, sel) => D(S).querySelector(`#awayov ${sel}`), awqa = (S, sel) => [...D(S).querySelectorAll(`#awayov ${sel}`)];
  A.away = async (S, r) => {
    await S.home();
    if (!S.tankRecs().some((t) => !t.archived)) throw new Skip("no tanks");
    // Today's Welcome Back: Got It, sometimes
    if (chance(r, 0.2)) {
      await S.tap(S.h.$a("nav_today"), "nav today", { quiet: true });
      const got = S.R.querySelector("[data-awaygot]"); if (got) { await S.tap(got, "welcome back got it"); return; }
    }
    await S.tap(S.h.$a("nav_more"), "nav more", { quiet: true });
    const row = D(S).querySelector('#morehome [data-more="away"]'); if (!row) throw new Skip("no Away Dates row");
    await S.tap(row, "away dates");
    if (!D(S).getElementById("awayov")) throw new Skip("no away screen");
    S.intent = { tanks: S.tankRecs().map((t) => t.id) };
    const dels = awqa(S, "[data-awdel]"), eds = awqa(S, "[data-awedit]"), x = r();
    if (dels.length && x < 0.25) {
      const id = pick(r, dels).dataset.awdel; await S.tap(awq(S, `[data-awdel="${id}"]`), "trip delete (arm)");
      S.env.now += 700; await tick(520); const b = awq(S, `[data-awdel="${id}"]`); if (b) await S.tap(b, "trip delete (confirm)");
      return;
    }
    if (eds.length && x < 0.5) await S.tap(pick(r, eds), "trip edit"); else await S.tap(awq(S, "[data-awnew]"), "trip add");
    if (!D(S).getElementById("aw_from")) throw new Skip("no trip form");
    const st = Math.floor(r() * 40) - 25, len = pick(r, [0, 0, 1, 3, 7, 14, 30, 130]);
    if (chance(r, 0.8)) set(S, D(S).getElementById("aw_from"), dateBack(S, -st), "leave");
    if (chance(r, 0.8)) set(S, D(S).getElementById("aw_to"), chance(r, 0.92) ? dateBack(S, -(st + len)) : dateBack(S, -(st - 2)), "back");
    if (chance(r, 0.3)) set(S, D(S).getElementById("aw_note"), pick(r, ["Beach", "", "Mom's", "x".repeat(150)]), "note");
    if (chance(r, 0.4)) { const ids = awqa(S, "[data-awtank]").map((b) => b.dataset.awtank); for (const id of ids) if (chance(r, 0.4)) { const b = awqa(S, "[data-awtank]").find((x) => x.dataset.awtank === id); if (b) await S.tap(b, "trip tank"); } }
    else if (chance(r, 0.2)) { const rm = awq(S, "[data-awroom]"); if (rm) await S.tap(rm, "whole room"); }
    await S.tap(awq(S, "[data-awsave]"), "trip save");
  };

  // ---------- the spreadsheet import (a controller file), and its Undo ----------
  function apexCsv(S, r, n) {
    // an Apex-style datalog: Date, Time, Tmp, pH, ORP (temperature in °F); one row an hour, some days back
    const rows = ["Date,Time,Tmp,pH,ORP,Amp_3"];
    const d0 = S.env.now - Math.floor(r() * 10) * DAY;
    for (let i = 0; i < n; i++) {
      const d = new Date(d0 - i * 3600000 * pick(r, [1, 6, 24]));
      const ds = `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`, ts = `${String(d.getHours()).padStart(2, "0")}:${pick(r, ["00", "15", "30"])}`;
      rows.push(`${ds},${ts},${(76 + r() * 4).toFixed(1)},${(7.8 + r() * 0.5).toFixed(2)},${Math.floor(300 + r() * 100)},${(r() * 2).toFixed(2)}`);
    }
    return rows.join(chance(r, 0.3) ? "\r\n" : "\n") + "\n";
  }
  A.sheetImport = async (S, r) => {
    await S.home();
    const live = S.tankRecs().filter((t) => !t.archived && !t.planned); if (!live.length) throw new Skip("no tank");
    const t = pick(r, live);
    const W_ = W(S); if (!W_.SiphonSheetImport) throw new Skip("no importer");
    const text = apexCsv(S, r, 1 + Math.floor(r() * 12));
    const bytes = new TextEncoder().encode(text);
    S.preSheet = { log: S.lastSnap.log.map((x) => x.uid), at: S.trace.length };
    await W_.SiphonSheetImport.open({ name: "apex-datalog.csv", arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
    await S.settle();
    const $ = (id) => D(S).getElementById(id);
    const tq = $("si_q_tank"); if (tq) { const o = [...tq.options].map((y) => y.value); if (o.includes(t.id)) set(S, tq, t.id, "tank"); else if (o.length) set(S, tq, pick(r, o.filter(Boolean)) || o[0], "tank"); }
    if (!$("si_check")) { S.bad("import", `the import sheet has no Check (${($("sheetimp") || {}).textContent || ""})`.slice(0, 300)); return; }
    $("si_check").click(); for (let i = 0; i < 200 && !$("si_go") && !$("si_warn") && !$("si_none"); i++) await tick(10);
    S.intent = { tanks: live.map((y) => y.id), newLog: true };
    if (!$("si_go")) { const why = ($("si_warn") || $("si_none") || {}).textContent || ""; S.note(`sheet import didn't go: ${why.slice(0, 120)}`); const bk = W_.SiphonSheetImport.back; for (let i = 0; i < 4 && W_.SiphonSheetImport.isOpen(); i++) bk(); return; }
    const t0 = S.h.toasts.length;
    $("si_go").click(); for (let i = 0; i < 400 && !$("sheetimp").classList.contains("hidden") && !$("si_warn"); i++) await tick(10);
    await S.settle();
    const msg = ($("toasttext") || {}).textContent || "";
    if (!/✅ Imported/.test(msg)) S.bad("import", `the import didn't say it worked: ${msg}`);
    S.preSheet.lists = ctx.listsOf(S.lastSnap);
    // the whole import's Undo, on the toast, right away (half the time)
    if (chance(r, 0.5)) {
      const ub = S.h.$a("toastact"), tt = S.h.$a("toast");
      if (!ub || ub.classList.contains("hidden") || tt.classList.contains("hidden")) { S.bad("import", `the import's toast has no Undo: ${msg}`); return; }
      await S.tap(ub, "import undo");
      const um = ($("toasttext") || {}).textContent || "";
      if (!/Undone/.test(um)) S.note(`import undo toast: ${um}`);
      S.expectSheetUndo = S.preSheet;
    }
  };
  A.sheetUndo = async (S, r) => {
    if (S.sheetUndoReady == null || S.sheetUndoReady !== S.trace.length - 1) throw new Skip("no sheet import just now");
    const b = S.h.$a("toastact"), tt = S.h.$a("toast");
    if (!b || b.classList.contains("hidden") || tt.classList.contains("hidden")) throw new Skip("no toast undo");
    const pre = S.preSheet; S.intent = { tanks: S.tankRecs().map((t) => t.id), removeLog: S.lastNew || [] };
    await S.tap(b, "import undo");
    S.expectSheetUndo = pre;
  };

  // ---------- Room Equipment ----------
  A.roomGear = async (S, r) => {
    await S.home();
    S.intent = { supplies: true, newLog: true, removeSupply: true, tanks: [] };
    const rows = S.qa(".rgrow"), x = r();
    if (rows.length && x < 0.35) { const b = pick(r, S.qa("[data-rgdone]")); if (b) { S.rgDone = { at: S.trace.length }; await S.tap(b, "rg ✓ done"); return; } }
    if (rows.length && x < 0.75) {
      const o = S.qa("[data-rgopen]"); if (!o.length) throw new Skip("no rgopen");
      await S.tap(pick(r, o), "rg open");
      if (!S.R.getElementById("rgsave")) throw new Skip("no rg sheet");
      const y = r();
      if (y < 0.3 && S.R.getElementById("rg_do")) { await S.tap(S.R.getElementById("rg_do"), "rg done today"); return; }
      if (y < 0.45) { await S.tap(S.R.getElementById("rgdel"), "rg delete (arm)"); S.env.now += 600; await tick(420); if (S.R.getElementById("rgdel")) await S.tap(S.R.getElementById("rgdel"), "rg delete (confirm)"); return; }
      if (chance(r, 0.5)) set(S, S.R.getElementById("rg_every"), pick(r, ["6", "1", "12", "x", ""]), "every");
      if (chance(r, 0.4)) set(S, S.R.getElementById("rg_last"), dateBack(S, Math.floor(r() * 200)), "last");
      if (chance(r, 0.4)) { set(S, S.R.getElementById("rg_price"), pick(r, ["", "49.99", "$12", "0", "x"]), "price"); const bb = S.R.getElementById("rg_buy"); if (bb && chance(r, 0.6)) { bb.checked = !bb.checked; ev(S, bb, "change"); } }
      await S.tap(S.R.getElementById("rgsave"), "rg save");
      return;
    }
    // add one (Tanks ⋮ → Add Room Equipment, or the section's ➕)
    const add = S.R.getElementById("rgadd");
    if (add && chance(r, 0.5)) await S.tap(add, "rg add"); else await menuItem(S, "appmenu", "#rgmenu", "add room equipment (⋮)");
    if (!S.R.getElementById("rg_name")) throw new Skip("no rg form");
    set(S, S.R.getElementById("rg_name"), pick(r, ["RO/DI Cartridges", "Air Pump", "UPS", "Sump", "CO2 Tank", "ro/di cartridges", ""]) + (chance(r, 0.4) ? ` ${Math.floor(r() * 9)}` : ""), "name");
    const k = S.R.getElementById("rg_kind"); if (k && chance(r, 0.6)) { S.pickOpt(k, pick(r, [...k.options].map((o) => o.value))); await S.settle(); }
    if (chance(r, 0.7)) set(S, S.R.getElementById("rg_every"), pick(r, ["6", "30", "2", "x", ""]), "every");
    if (chance(r, 0.6)) set(S, S.R.getElementById("rg_last"), dateBack(S, Math.floor(r() * 120)), "last");
    if (chance(r, 0.6)) set(S, S.R.getElementById("rg_price"), pick(r, ["129.99", "$25", "0", "", "x"]), "price");
    if (chance(r, 0.4)) set(S, S.R.getElementById("rg_bought"), dateBack(S, Math.floor(r() * 300)), "bought");
    const bb = S.R.getElementById("rg_buy"); if (bb && chance(r, 0.25)) { bb.checked = false; ev(S, bb, "change"); }
    await S.tap(S.R.getElementById("rgsave"), "rg save");
  };

  // ---------- the Money tab (All Time) ----------
  A.moneyUI = async (S, r) => {
    await S.home();
    await S.tap(S.h.$a("nav_money"), "nav money", { quiet: true });
    const c = S.card(), s = c._state;
    if (s.modal !== "money") throw new Skip("no money page");
    const pb = S.R.getElementById("mperbtn"); if (!pb) throw new Skip("no period button");
    await S.tap(pb, "money period");
    const all = S.qa("#msheet button").find((b) => /All Time/.test(b.textContent));
    if (!all) throw new Skip("no All Time");
    await S.tap(all, "money all time");
    const sum = S.R.querySelector(".msum"); if (!sum) { if (/Nothing Logged/.test(S.R.textContent)) return; S.bad("money-ui", "no summary on All Time"); return; }
    const bigs = [...sum.querySelectorAll(".big")].map((b) => b.textContent.replace(/[^0-9.\-−+]/g, "").replace("−", "-"));
    const o = moneyOracle(S.lastSnap);
    const near = (a, b) => Math.abs(Number(a) - b) < 0.011;
    if (bigs.length === 3) {
      if (!near(bigs[0], o.in)) S.bad("money-ui", `All Time In shows ${bigs[0]}, the saved sales add up to ${o.in.toFixed(2)}`);
      if (!near(bigs[1], o.spent)) S.bad("money-ui", `All Time Spent shows ${bigs[1]}, the saved purchases + fees add up to ${o.spent.toFixed(2)}`);
      if (!near(Math.abs(Number(bigs[2])), Math.abs(o.in - o.spent))) S.bad("money-ui", `All Time Net shows ${bigs[2]}, In − Spent = ${(o.in - o.spent).toFixed(2)}`);
    }
  };

  // ---------- oracles ----------
  const realDate = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x + "T00:00:00Z")) && new Date(x + "T00:00:00Z").toISOString().slice(0, 10) === x;
  function moneyOracle(snap) {
    const tanks = new Map(snap.tanks.map((x) => { const d = safeP(x.description); return [d.id, d]; }));
    const kit = (d) => d.sampleKit || (tanks.get(d.tankId) || {}).sampleKit || (tanks.get(d.tankId) || {}).kit;
    let inn = 0, fees = 0, buys = 0;
    for (const x of snap.log) {
      const d = safeP(x.description); if (kit(d)) continue;
      if (d.type === "sale" && d.price != null) { inn += +d.price || 0; fees += Math.max(0, +d.fee || 0); }
      if ((d.type === "expense" || d.type === "added") && d.price != null && d.price !== "") buys += +d.price || 0;
    }
    return { in: Math.round(inn * 100) / 100, spent: Math.round((buys + fees) * 100) / 100, buys, fees };
  }
  const supKey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const ML = { ml: 1, tsp: 4.92892, tbsp: 14.7868, drops: 0.05, drop: 0.05, "fl oz": 29.5735, floz: 29.5735 };
  const toMl = (a, u) => { const k = String(u || "").toLowerCase().trim(); const f = ML[k] != null ? ML[k] : null; return f != null && Number.isFinite(+a) && +a > 0 ? +a * f : 0; };
  const addD = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
  // mL Left for each bottle supply, worked out from the saved records alone
  function mlOracle(S, snap) {
    const T = today(S), out = new Map();
    const sups = snap.supplies.map((x) => ({ x, d: safeP(x.description) })).filter(({ d }) => d.kind !== "gear" && !d.shop);
    const keys = sups.map(({ x }) => ({ uid: x.uid, n: supKey(x.summary) })).filter((k) => k.n).sort((a, b) => b.n.length - a.n.length);
    const match = (what) => { const w = supKey(what); if (!w) return null; const k = keys.find((k) => w.includes(k.n) || (w.length >= 3 && k.n.includes(w))); return k ? k.uid : null; };
    const uses = new Map();
    const push = (uid, u) => { if (!uses.has(uid)) uses.set(uid, []); uses.get(uid).push(u); };
    for (const it of snap.log) { const d = safeP(it.description); if (d.type !== "dose" || !realDate(d.date)) continue; const m = match(d.what); if (m) push(m, { date: d.date, ts: Number(d.ts) || 0, ml: toMl(d.amount, d.unit), src: "manual" }); }
    for (const it of snap.tanks) {
      const t = safeP(it.description); if (t.archived || t.planned || !Array.isArray(t.autoDoses)) continue;
      for (const v of t.autoDoses) {
        if (!v || !realDate(v.from) || !String(v.what || "").trim()) continue;
        const ml = Number(v.ml), per = Math.round(Number(v.per) || 1); if (!(ml > 0) || ml > 10000 || per < 1 || per > 48) continue;
        const wd = Array.isArray(v.wd) ? [...new Set(v.wd.map(Number).filter((q) => Number.isInteger(q) && q >= 0 && q <= 6))] : null;
        const wds = wd && wd.length && wd.length < 7 ? wd : null;
        const end = realDate(v.to) && v.to < T ? v.to : T;
        const m = match(v.what); if (!m) continue;
        for (let dd = v.from, i = 0; dd <= end && i < 1200; dd = addD(dd, 1), i++) if (!wds || wds.includes(new Date(dd + "T00:00:00Z").getUTCDay())) push(m, { date: dd, ts: 0, ml: +(ml * per).toFixed(3), src: "auto" });
      }
    }
    for (const { x, d } of sups) {
      const sz = Number(d.size), u = String(d.sizeU || "").toLowerCase();
      const bottle = sz > 0 && (u === "ml" ? sz : u === "fl oz" || u === "floz" ? sz * 29.5735 : 0);
      if (!bottle) continue;
      const at = Number(d.mlAt) || 0, base = d.ml0 != null && d.ml0 !== "" && Number.isFinite(+d.ml0) ? Math.max(0, +d.ml0) : bottle;
      const since = (q) => at > 0 && (q.ts ? q.ts > at && (!realDate(d.mlDay) || q.date >= d.mlDay) : realDate(d.mlDay) && q.date > d.mlDay);
      const us = (uses.get(x.uid) || []).filter((q) => q.ml && since(q));
      const used = us.reduce((a, q) => a + q.ml, 0);
      out.set(x.uid, { name: x.summary, left: Math.max(0, +(base - used).toFixed(2)), base, man: us.filter((q) => q.src === "manual").length, auto: us.filter((q) => q.src === "auto").length });
    }
    return out;
  }
  ctx.moneyOracle = moneyOracle;

  // ---------- invariants ----------
  ctx.newCheck = (S, before, after, F) => {
    const c = S.card(); if (!c || !c._model) return;
    let m; try { m = c._model(); } catch (e) { F("error", `card _model threw: ${e && e.message}`); return; }
    // the bottle's mL Left
    const o = mlOracle(S, after);
    for (const sp of m.supplies || []) {
      const want = o.get(sp.uid); if (!want || sp.mlLeft == null) continue;
      if (!Number.isFinite(sp.mlLeft) || sp.mlLeft < 0) F("count", `supply ${sp.name}: mL Left ${sp.mlLeft}`);
      if (Math.abs(sp.mlLeft - want.left) > 0.02) F("ml-left", `supply ${sp.name}: the card says ${sp.mlLeft} mL Left, the start amount minus manual (${want.man}) and automatic (${want.auto}) doses is ${want.left} (start ${want.base})`);
    }
    // Money: totals = the sum of the saved entries
    try {
      const M = S.h.w.ARC.MONEY, T = M.totals(m.money.moneySales || [], m.money.moneySpends || [], M.preset("all", today(S))), mo = moneyOracle(after);
      if (Math.abs(T.in - mo.in) > 0.011 || Math.abs(T.spent - mo.spent) > 0.011) F("money", `Money All Time In ${T.in} / Spent ${T.spent}, the saved entries add up to In ${mo.in} / Spent ${mo.spent}`);
      if (!Number.isFinite(T.net) || Math.abs(T.net - (T.in - T.spent)) > 0.011) F("money", `Money Net ${T.net} ≠ In ${T.in} − Spent ${T.spent}`);
    } catch (e) { F("error", `Money totals threw: ${e && e.message}`); }
    // Health cases: one closed Lost by a Loss keeps that Loss; a removed Loss opens it again
    const logs = after.log.map((x) => safeP(x.description)), byId = new Map(logs.map((d) => [String(d.id), d]));
    const prevLogs = before.log.map((x) => safeP(x.description));
    for (const p of prevLogs) {
      if (p.type !== "loss" || p.health == null || byId.has(String(p.id))) continue;
      const cs = byId.get(String(p.health));
      const prevCase = prevLogs.find((q) => String(q.id) === String(p.health));
      if (cs && cs.outcome === "lost" && prevCase && prevCase.outcome === "lost" && !logs.some((q) => q.type === "loss" && String(q.health) === String(cs.id)))
        { // finding S1 (repro-health-lost-delete.js): counted, not stopped on
          S.known = S.known || {}; S.known["S1-deleted-loss-case-stays-lost"] = (S.known["S1-deleted-loss-case-stays-lost"] || 0) + 1;
          if (S.cur !== "deleteEntry" && S.cur !== "money") F("health", `the Loss that closed health case ${cs.id} as Lost was removed (${S.cur}), but the case still says Lost (closed ${cs.closed})`);
        }
    }
    for (const d of logs) if (d.type === "health" && d.outcome != null && !["recovered", "lost"].includes(d.outcome)) F("health", `health case ${d.id} has outcome ${J(d.outcome)}`);
    // Room Equipment: last = the newest done; buyId names a purchase that is there
    const logIds = new Set(logs.map((d) => String(d.id)));
    for (const { it, d } of after.suppliesById.values()) {
      if (d.kind !== "gear") continue;
      if (Array.isArray(d.done) && d.done.length) { const newest = d.done.map((x) => x && x.date).filter(Boolean).sort().pop(); const was = [...before.suppliesById.values()].find((y) => y.d.id === d.id), wasBad = was && Array.isArray(was.d.done) && was.d.done.length && was.d.last && was.d.last < was.d.done.map((x) => x && x.date).filter(Boolean).sort().pop();
        if (newest && d.last && d.last < newest && S.cur !== "roomGear" && !wasBad && !(S.intent && (S.intent.wholesale || S.intent.none))) F("room-gear", `${it.summary}: Last Done ${d.last} is before its newest Done ${newest}`); }
      if (d.buyId != null && !logIds.has(String(d.buyId))) { const was = before.suppliesById.get(String(d.id)); if (!(was && was.d.buyId === d.buyId && !before.logById.has(String(d.buyId)))) S.note(`room equipment ${it.summary} names purchase ${d.buyId}, which isn't in the log (after ${S.cur})`); }
    }
    // the sheet import's Undo: back to the log from before the import
    if (S.expectSheetUndo) {
      const pre = new Set(S.expectSheetUndo.log), now = after.log.map((x) => x.uid);
      const extra = now.filter((u) => !pre.has(u)), miss = [...pre].filter((u) => !now.includes(u));
      if (extra.length || miss.length) F("import-undo", `after the import's Undo the log has ${extra.length} entries the import added still there and ${miss.length} older entries missing`);
      if (S.expectSheetUndo.lists) { const a = S.expectSheetUndo.lists.tanks, b = ctx.listsOf(after).tanks; const st = (d) => { const o = { ...d }; delete o.updated; delete o.v; return o; }; const dd = ctx.firstDiff(a.map((x) => st(x.d)), b.map((x) => st(x.d))); if (dd) S.note(`after the import's Undo a tank differs from before the import: ${dd}`); }
      S.expectSheetUndo = null;
    }
  };

  Object.assign(WEIGHTS, { health: 4, bottle: 3, autodose: 4, season: 2.5, away: 3, sheetImport: 2, sheetUndo: 0, roomGear: 3, moneyUI: 1.2 });
};
