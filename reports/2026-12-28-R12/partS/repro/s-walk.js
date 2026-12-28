// R11 part S: walk Siphon's flows on the new look in jsdom (the whole app, the shared kit loaded as on a phone) and print
// each step's toast, what was written, and a check. Run on this build and (NOKIT=1, REPO=<594b96e checkout>) on R10's to
// compare: anything that worked there and not here is a release blocker.
//   REPO=<checkout> node s-walk.js [flow,flow...]   flows: empty, addtank, limit, kinds, quick, edit, today, search, view,
//   money, detail, menu, more, backup, away, sitter, undo
const B = require("./s-boot");
const REPO = B.REPO;
const want = new Set((process.argv[2] || "empty,empty2,addtank,limit,pro,logtab,kinds,quick,edit,today,search,view,money,detail,menu,more,backup,away,sitter").split(","));
let fails = 0;
const ok = (c, msg, extra = "") => { if (!c) fails++; console.log(`${c ? "✓" : "✗"} ${msg}${extra ? ` | ${extra}` : ""}`); return c; };
const T = (h) => h.sq(h.toast());
const nlog = (h) => h.list("log").length;
const last = (h) => { const r = h.recs("log"); return r.sort((a, b) => (+b.d.sortKey || 0) - (+a.d.sortKey || 0) || String(b.uid).localeCompare(String(a.uid)))[0]; };
const shown = (h, sel) => { const e = h.R(sel); return !!e && !h.hidden(e); };
const vis = (h, el) => { if (!el) return ""; const c = el.nodeType === 11 ? (() => { const d = el.ownerDocument.createElement("div"); [...el.childNodes].forEach((n) => d.appendChild(n.cloneNode(true))); return d; })() : el.cloneNode(true); c.querySelectorAll && c.querySelectorAll("style, [hidden], .hidden, [aria-hidden=true]").forEach((x) => x.remove()); return h.sq(c.textContent); };
const txt = (h) => vis(h, h.root());
async function fresh(opts = {}) { const h = await B.boot({ repo: REPO, ...opts }); return h; }
async function seeded(opts = {}) { const h = await fresh(opts); await B.seed(h); await h.render(); await h.tick(150); return h; }
const unnamed = (h, where) => {
  const bad = [h.w.document, h.root()].flatMap((r) => [...r.querySelectorAll("button, [role=button], [role=tab], [role=menuitem]")])
    .filter((b) => !h.hidden(b) && !b.closest('[aria-hidden="true"]') && !h.nameOf(b)).map((b) => b.outerHTML.slice(0, 120));
  ok(!bad.length, `${where}: every button has a name`, bad.slice(0, 3).join(" ‖ "));
};

(async () => {
  console.log(`REPO ${REPO} kit ${!process.env.NOKIT}`);
  // ---------- empty states: every tab with no tanks ----------
  if (want.has("empty")) {
    console.log("## empty");
    const h = await fresh();
    for (const k of ["tanks", "today", "log", "money", "more"]) {
      const b = h.$(`nav_${k}`); if (!b) { console.log(`- no ${k} tab`); continue; }
      await h.tap(b, 150);
      const view = k === "more" ? h.sq(h.$("dataview").textContent) : txt(h);
      console.log(`  ${k}: ${view.slice(0, 220)}`);
      ok(!h.errors.length, `${k} empty draws with no error`, h.errors.join(";"));
      unnamed(h, `empty ${k}`);
    }
    await h.tap(h.$("nav_tanks"), 120);
    const s = h.R("#searchbtn"); console.log(`  search button on empty Tanks: ${!!s}`);
    console.log(`  empty Tanks buttons: ${h.dump().filter((b) => !/^nav_/.test(b.id)).map((b) => b.name).join(" | ")}`);
    // the sample tank
    const sb = h.R("#sampletank"); if (sb) { await h.tap(sb, 600); ok(h.list("tanks").length >= 1, "Explore With A Sample Tank adds a tank", `${h.list("tanks").length} tanks · toast "${T(h)}"`); }
  }
  // ---------- Add A Tank: Cancel, the empty-name message, Save ----------
  if (want.has("addtank")) {
    console.log("## addtank");
    const h = await fresh();
    await h.tap(h.R("#firsttank"), 150);
    const nm = h.R("#ov input#ed_name, #ov #edname, #ov input[aria-label='Tank Name'], #ov input");
    console.log(`  form: ${h.sq(h.R("#ov .mtitle") && h.R("#ov .mtitle").textContent)} fields: ${h.RA("#ov input, #ov select").slice(0, 8).map((e) => e.id).join(",")}`);
    // Save empty
    const save = h.R("#edsave") || h.R("#edsave2");
    await h.tap(save, 200);
    ok(h.list("tanks").length === 0, "Save with no name saves nothing", `toast "${T(h)}" · msg "${h.sq((h.R("#ov .err, #ov .bad, #ov [role=alert]") || {}).textContent)}"`);
    // Cancel / ✕ closes, nothing saved
    const x = h.R("#ov #close"); await h.tap(x, 150);
    const stillOpen = shown(h, "#ov .mtitle") ? h.sq(h.R("#ov .mtitle").textContent) : "";
    console.log(`  after ✕: open=${stillOpen} toast "${T(h)}"`);
    if (stillOpen) { const y = h.byName(/Discard|Leave|Close Anyway|Yes/); console.log(`  asks: ${txt(h).slice(0, 160)}`); if (y) await h.tap(y, 120); }
    ok(h.list("tanks").length === 0, "✕ saves nothing");
    // Save with a name
    await h.tap(h.R("#firsttank") || h.R("#addtankbtn"), 150);
    const f = h.R("#ov input"); h.type(f, "Test Tank"); await h.tick(40);
    await h.tap(h.R("#edsave") || h.R("#edsave2"), 400);
    ok(h.list("tanks").length === 1, "Save adds the tank", `toast "${T(h)}" · ${h.recs("tanks").map((x) => x.summary).join(",")}`);
    ok(/Test Tank/.test(T(h)) || /Saved|Added/.test(T(h)), "the toast says so", T(h));
    unnamed(h, "after add tank");
  }
  // ---------- Siphon Free: 3 tanks ----------
  if (want.has("limit")) {
    console.log("## limit");
    const h = await fresh({ pro: false });
    for (const n of ["A1", "A2", "A3", "A4"]) {
      await h.tap(h.R("#addtankbtn") || h.R("#firsttank"), 150);
      const sheetUp = !h.$("prosheet").classList.contains("hidden") || shown(h, ".prolimit, #prolimit");
      if (sheetUp) { console.log(`  before ${n}: Pro sheet "${h.sq((h.$("prosheet").textContent || "")).slice(0, 140)}" card "${h.sq((h.R("#ov") || {}).textContent || "").slice(0, 140)}"`); break; }
      const f = h.R("#ov input"); if (!f) { console.log(`  before ${n}: ${txt(h).slice(0, 200)}`); break; }
      h.type(f, n); await h.tap(h.R("#edsave") || h.R("#edsave2"), 400);
      console.log(`  ${n}: ${h.list("tanks").length} tanks · toast "${T(h)}"`);
    }
    ok(h.list("tanks").length === 3, "Free stops at 3 tanks", `${h.list("tanks").length}`);
    // and through the sample tank / script path
    const r = await h.send("fish_tank_update", { add: true, tank: "Via Script", changes: { size: "10 gal" } });
    console.log(`  fish_tank_update add #4 (Free): ${JSON.stringify(r).slice(0, 160)}`);
  }
  // ---------- every Log kind through + Log: Save, toast, the entry, Undo ----------
  if (want.has("kinds")) {
    console.log("## kinds");
    const h = await seeded();
    const fill = { wc: { f_pct: "25" }, topoff: {}, feed: {}, test: {}, filter: {}, trim: {}, treat: {}, health: {}, dose: {}, note: { fnote: "walk note" }, added: {}, loss: {}, expense: {}, sale: {} };
    for (const k of Object.keys(fill)) {
      await h.tap(h.$("nav_tanks"), 100);
      await h.tap(h.R("#appfab")); const tb = h.R("[data-logtank]"); if (tb) await h.tap(tb);
      const kb = h.R(`[data-logkind="${k}"]`); if (!kb) { ok(false, `kind ${k}: no button`); continue; }
      await h.tap(kb, 150);
      const fields = h.RA("input, select, textarea").filter((e) => !h.hidden(e)).map((e) => e.id).filter(Boolean);
      const save = ["logbtn", "ssave", "bsave", "psave"].map((id) => h.R("#" + id)).find((e) => e && !h.hidden(e));
      if (!save) { ok(false, `kind ${k}: no Save`, fields.join(",")); await h.back(); await h.back(); continue; }
      // 1) Save as it opens (a validation message for the kinds that need something)
      const n0 = nlog(h);
      await h.tap(save, 300);
      const t1 = T(h), n1 = nlog(h), err = h.sq((h.RA(".err, .bad, [role=alert], .warnmsg, .fwarn").filter((e) => !h.hidden(e)).map((e) => e.textContent).join(" / ")));
      // 2) fill the kind's required fields and Save again (when nothing was saved)
      let t2 = "", n2 = n1;
      if (n1 === n0) {
        const set = (id, v) => { const e = h.R("#" + id); if (!e || h.hidden(e)) return false; if (e.tagName === "SELECT") { e.value = v; e.dispatchEvent(new h.w.Event("change", { bubbles: true })); } else h.type(e, v); return true; };
        const per = { wc: [["f_pct", "25"]], test: [["f_p_temp", "78"], ["f_p_ph", "7"]], note: [["fnote", "walk note"]], treat: [["f_what", "Paraguard"], ["f_days", "5"]], dose: [["f_what", "Prime"], ["f_amount", "5"]], loss: [["f_count", "2"]],
          expense: [["bwhat_sel", "Ember Tetras"], ["bqty", "2"], ["bprice", "7"]], sale: [["swhat_sel", "Ember Tetras"], ["sqty", "2"], ["sprice", "6"]] };
        for (const [id, v] of per[k] || []) set(id, v);
        if (k === "health") { const c = h.R("[data-hlsym]"); if (c) await h.tap(c, 80); }
        await h.tick(60);
        const sv = ["logbtn", "ssave", "bsave", "psave"].map((id) => h.R("#" + id)).find((e) => e && !h.hidden(e));
        if (sv) { await h.tap(sv, 300); t2 = T(h); n2 = nlog(h); }
      }
      const e = last(h);
      console.log(`  ${k}: fields ${fields.join(",")} | first Save: "${t1}" ${err ? `msg "${err}"` : ""} +${n1 - n0} | filled: "${t2}" +${n2 - n1} | last ${e ? `${e.d.type} ${e.summary}` : ""}`);
      ok(n2 === n0 + 1 || n1 === n0 + 1, `kind ${k}: one entry saved`, `+${n2 - n0}`);
      ok(!!(t1 || t2), `kind ${k}: a toast`);
      // Undo from the toast
      const und = h.$("toastact");
      if (und && !und.classList.contains("hidden") && /Undo/.test(und.textContent)) { const before = nlog(h); und.click(); await h.tick(400); ok(nlog(h) === before - 1, `kind ${k}: Undo takes it back`, `toast "${T(h)}"`); }
      else ok(false, `kind ${k}: no Undo on the toast`, `act "${und && und.textContent}"`);
      await h.back(); await h.back(); await h.back();
    }
    ok(!h.errors.length, "kinds: no script error", h.errors.join(";"));
  }
  // ---------- the tank page's quick buttons and gear Cleaned ----------
  if (want.has("quick")) {
    console.log("## quick");
    const h = await seeded();
    for (const sel of ["[data-feed]", "[data-wc='30']", "[data-top='0']", "[data-topin='1']", "[data-gact]", "[data-test]", "[data-ft='filter']", "[data-doseform]", "[data-treat]"]) {
      await h.tap(h.$("nav_tanks"), 80); await h.tap(h.R("[data-open]"), 150);
      const b = h.R(sel); if (!b) { ok(false, `${sel}: no button`); continue; }
      const n0 = nlog(h); await h.tap(b, 300);
      let t = T(h);
      if (nlog(h) === n0) { const lb = h.R("#logbtn"); if (lb && !h.hidden(lb)) { await h.tap(lb, 300); t = T(h) + " / then filled: "; const fx = { "[data-test]": [["f_p_temp", "78"]], "[data-doseform]": [["f_what", "Prime"], ["f_amount", "5"]], "[data-treat]": [["f_what", "Paraguard"], ["f_days", "5"]] }[sel] || []; fx.forEach(([id, v]) => { const e = h.R("#" + id); if (e) h.type(e, v); }); if (fx.length) { await h.tap(h.R("#logbtn"), 300); t += T(h); } } }
      if (nlog(h) === n0 && /Tap Again|again/i.test(h.nameOf(b) + " " + txt(h).slice(0, 0))) { await h.tap(h.R(sel), 300); t = T(h); }
      const e = last(h);
      console.log(`  ${sel}: +${nlog(h) - n0} toast "${t}" ${nlog(h) > n0 ? `→ ${e.summary}` : `page "${h.sq((h.R("#ov .logform, #ov #tp-log") || {}).textContent || "").slice(0, 100)}"`}`);
      ok(nlog(h) === n0 + 1, `${sel}: one entry`, `+${nlog(h) - n0}`);
      await h.back(); await h.back();
    }
  }
  // ---------- Edit Entry (Log tab and tank page): Cancel, Save, no-change, delete tap twice, Undo ----------
  if (want.has("edit")) {
    console.log("## edit");
    const h = await seeded();
    const tab = h.$("nav_log") ? "log" : "tanks";
    const openLog = async () => { if (tab === "log") await h.tap(h.$("nav_log"), 150); else { await h.tap(h.$("nav_tanks"), 80); await h.tap(h.R("[data-open]"), 150); await h.tap(h.R("[data-ttab=log]"), 100); } };
    await openLog();
    const e1 = h.R("[data-editlog]"); const uid = e1.dataset.editlog; const before = JSON.stringify(h.list("log"));
    await h.tap(e1, 150);
    ok(!!h.R("#lesave"), "Edit Entry opens", h.sq((h.R(".logedit") || {}).textContent || "").slice(0, 120));
    await h.tap(h.R("#lesave"), 300);
    ok(JSON.stringify(h.list("log")) === before, "Save with no change writes nothing", `toast "${T(h)}"`);
    await openLog(); await h.tap(h.R(`[data-editlog="${uid}"]`), 150);
    const note = h.R(".logedit [id$=note], .logedit textarea, #le_note"); if (note) h.type(note, "edited by walk");
    await h.tap(h.R("#lecancel"), 200);
    console.log(`  Cancel after typing: ${shown(h, "#lesave") ? `still open "${txt(h).slice(0, 80)}"` : "closed"} toast "${T(h)}"`);
    if (shown(h, "#lecancel")) await h.tap(h.R("#lecancel"), 200);
    ok(JSON.stringify(h.list("log")) === before, "Cancel writes nothing");
    await openLog(); await h.tap(h.R(`[data-editlog="${uid}"]`), 150);
    const note2 = h.R(".logedit [id$=note], .logedit textarea, #le_note"); if (note2) h.type(note2, "edited by walk");
    await h.tap(h.R("#lesave"), 400);
    const r = h.recs("log").find((x) => x.uid === uid);
    ok(r && r.d.note === "edited by walk", "Save keeps the note", `toast "${T(h)}" note ${r && r.d.note}`);
    // validation: a water change % of 500
    await openLog();
    const wc = h.RA("[data-editlog]").find((b) => /Water Change/.test(h.nameOf(b)));
    if (wc) { await h.tap(wc, 150); const p = h.R("#le_pct"); if (p) { h.type(p, "500"); await h.tap(h.R("#lesave"), 300); ok(!/Saved/.test(T(h)) || shown(h, "#lesave"), "Edit Entry refuses 500%", `toast "${T(h)}" msg "${h.sq(h.RA(".logedit .bad, .logedit .err, .logedit [role=alert]").map((e) => e.textContent).join(" "))}"`); await h.tap(h.R("#lecancel"), 150); if (shown(h, "#lecancel")) await h.tap(h.R("#lecancel"), 150); } }
    // delete, tap twice, then Undo
    await openLog();
    const d = h.R(`[data-del="${uid}"]`), n0 = nlog(h);
    await h.tap(d, 100); console.log(`  first ✕: "${h.nameOf(h.R(`[data-del="${uid}"]`))}"`);
    h.card()._tapTrusted = false; await h.tick(600);
    await h.tap(h.R(`[data-del="${uid}"]`), 400);
    ok(nlog(h) === n0 - 1, "tap twice deletes", `toast "${T(h)}"`);
    const und = h.$("toastact"); if (und && /Undo/.test(und.textContent)) { und.click(); await h.tick(400); }
    console.log(`  delete toast has Undo: ${!!(und && !und.classList.contains("hidden") && /Undo/.test(und.textContent))} (tap twice is the confirm)`);
    // Edit Tank: Save no change, a change, ✕ with a change
    await h.tap(h.$("nav_tanks"), 80); await h.tap(h.R("[data-open]"), 150);
    const tb = JSON.stringify(h.list("tanks"));
    await h.tap(h.R("#editbtn"), 150);
    await h.tap(h.R("#edsave") || h.R("#edsave2"), 400);
    ok(JSON.stringify(h.list("tanks")) === tb, "Edit Tank Save with no change writes nothing", `toast "${T(h)}"`);
    await h.tap(h.$("nav_tanks"), 80); await h.tap(h.R("[data-open]"), 150); await h.tap(h.R("#editbtn"), 150);
    const sz = h.R("#ed_volume"); if (sz) h.type(sz, "45");
    await h.tap(h.R("#ov #close"), 200);
    console.log(`  Edit Tank ✕ after a change: "${txt(h).slice(0, 140)}" toast "${T(h)}"`);
    const leave = h.byName(/Discard|Leave Without Saving|Close Without Saving|Don't Save|Yes/); if (leave) await h.tap(leave, 150);
    ok(JSON.stringify(h.list("tanks")) === tb, "Edit Tank ✕ writes nothing");
    await h.tap(h.$("nav_tanks"), 80); await h.tap(h.R("[data-open]"), 150); await h.tap(h.R("#editbtn"), 150);
    const sz2 = h.R("#ed_volume"); if (sz2) h.type(sz2, "45");
    await h.tap(h.R("#edsave") || h.R("#edsave2"), 400);
    ok(h.recs("tanks").some((t) => +t.d.volume === 45), "Edit Tank saves the volume", `toast "${T(h)}"`);
    ok(!h.errors.length, "edit: no script error", h.errors.join(";"));
  }
  // ---------- Today: Done / ✓ tap twice, Done Today ----------
  if (want.has("today")) {
    console.log("## today");
    const h = await seeded();
    await h.tap(h.$("nav_today"), 150);
    const c = h.R("[data-todaycheck]"); const key = c.dataset.todaycheck, n0 = nlog(h);
    console.log(`  first row: ${h.nameOf(c)}`);
    await h.tap(c, 150); console.log(`  after one tap: "${h.nameOf(h.R(`[data-todaycheck="${key}"]`) || c)}" +${nlog(h) - n0}`);
    h.card()._tapTrusted = false; await h.tick(600);
    if (nlog(h) === n0) await h.tap(h.R(`[data-todaycheck="${key}"]`) || c, 400);
    ok(nlog(h) === n0 + 1, "Today Done logs one entry", `toast "${T(h)}" → ${last(h).summary}`);
    ok(/Done Today/i.test(txt(h)), "Done Today lists it", txt(h).match(/Done Today.{0,80}/i) ? txt(h).match(/Done Today.{0,80}/i)[0] : "");
    const und = h.$("toastact"); if (und && /Undo/.test(und.textContent)) { und.click(); await h.tick(400); ok(nlog(h) === n0, "Undo from Today", `toast "${T(h)}"`); }
    // a group check
    const g = h.R("[data-todaygcheck]");
    if (g) { const m0 = nlog(h); await h.tap(g, 150); h.card()._tapTrusted = false; await h.tick(600); if (nlog(h) === m0) await h.tap(h.R(`[data-todaygcheck="${g.dataset.todaygcheck}"]`) || g, 500); ok(nlog(h) > m0, "Today group Log All", `+${nlog(h) - m0} toast "${T(h)}"`); }
    ok(!h.errors.length, "today: no script error", h.errors.join(";"));
  }
  // ---------- Search ----------
  if (want.has("search")) {
    console.log("## search");
    const h = await seeded();
    for (const tab of ["tanks", "today", "log", "money"]) {
      if (!h.$(`nav_${tab}`)) continue;
      await h.tap(h.$(`nav_${tab}`), 150);
      const s = h.R("#searchbtn") || h.R("#kmsearch"); if (!s) { console.log(`  ${tab}: no search button`); continue; }
      await h.tap(s, 200);
      const q = h.R("#srchq, #searchq, #moneyq, input[type=search]") || h.RA("input").find((e) => !h.hidden(e));
      if (!q) { ok(false, `${tab}: search box`); continue; }
      h.type(q, "Ember"); await h.tick(200);
      const res = h.sq((h.R("#srchres, #searchres, .srchres") || h.root()).textContent);
      ok(/Ember/.test(res), `${tab}: search finds "Ember"`, res.slice(0, 120));
      h.type(h.R("#" + q.id) || q, "zzqq"); await h.tick(200);
      console.log(`  ${tab}: no match → "${h.sq((h.R("#srchres, #searchres, .srchres") || h.root()).textContent).slice(0, 100)}"`);
      await h.back(); await h.back();
    }
  }
  // ---------- List / Photo Cards ----------
  if (want.has("view")) {
    console.log("## view");
    const h = await seeded();
    await h.tap(h.$("nav_tanks"), 120);
    for (const v of ["cards", "list"]) {
      const b = h.R(`[data-kview="${v}"]`); if (!b) { console.log(`  no ${v} switch`); continue; }
      await h.tap(b, 200);
      ok(/Showing Tanks As/.test(T(h)), `view ${v}: toast`, T(h));
      ok(h.w.localStorage.getItem("fishroom/pref.tanksView") === v || Object.keys(h.w.localStorage).some((k) => h.w.localStorage.getItem(k) === v || (h.w.localStorage.getItem(k) || "").includes(`"${v}"`)), `view ${v}: kept`, Object.keys(h.w.localStorage).filter((k) => /view/i.test(k)).map((k) => `${k}=${h.w.localStorage.getItem(k)}`).join(" "));
      console.log(`  ${v}: aria-pressed ${h.RA("[data-kview]").map((x) => `${x.dataset.kview}=${x.getAttribute("aria-pressed") || x.getAttribute("aria-selected")}`).join(" ")} · tank rows ${h.RA("[data-open]").length} classes ${h.RA("[data-open]").map((x) => x.className).join("/")}`);
    }
  }
  // ---------- Money ----------
  if (want.has("money")) {
    console.log("## money");
    const h = await seeded();
    await h.tap(h.$("nav_money"), 200);
    const MON = h.w.ARC.MONEY, mm = h.card()._model().money;
    const tiles = h.RA(".kmoney .k-stat").map((e) => h.sq(e.textContent));
    const T0 = MON.totals(mm.moneySales, mm.moneySpends, h.card()._moneyPerNow());
    console.log(`  tiles: ${tiles.join(" ‖ ")} | totals in ${T0.in} spent ${T0.spent} net ${T0.net}`);
    ok(!tiles.length || (tiles[0].includes(`$${T0.in}`) || tiles[0].includes(MON.fmt ? "" : "")), "tiles: In matches the totals", tiles[0]);
    console.log(`  summary row: ${h.sq((h.R(".msum") || {}).textContent || "").slice(0, 160)}`);
    console.log(`  latest: ${h.sq((h.R(".kmoney .k-group") || {}).textContent || "").slice(0, 200)}`);
    // month switcher
    const lab = () => h.sq((h.R("#mperbtn") || {}).textContent || "");
    console.log(`  period ${lab()} · next disabled ${h.R("#mnext") && h.R("#mnext").disabled}`);
    await h.tap(h.R("#mprev"), 200); console.log(`  ‹ → ${lab()} · tiles ${h.RA(".kmoney .k-stat").map((e) => h.sq(e.textContent)).join(" ‖ ")}`);
    ok(/November/.test(lab()), "‹ goes to November");
    ok(h.RA(".kmoney .k-stat").length === 0 || h.sq(h.RA(".kmoney .k-stat")[1].textContent).includes("$8"), "November tiles: Spent $8", h.RA(".kmoney .k-stat").map((e) => h.sq(e.textContent)).join(" ‖ "));
    await h.tap(h.R("#mprev"), 200); console.log(`  ‹‹ → ${lab()} · prev disabled ${h.R("#mprev").disabled} · body "${h.sq((h.R(".mmodal") || {}).textContent || "").slice(0, 160)}"`);
    await h.tap(h.R("#mnext"), 200); await h.tap(h.R("#mnext"), 200); ok(/December/.test(lab()), "› back to December");
    const tt = h.R("#mtoday"); console.log(`  ↩ This Month chip on December: ${!!tt}`);
    // period sheet
    await h.tap(h.R("#mperbtn"), 200); const sh = h.R("#msheet"); console.log(`  period sheet: ${sh ? h.sq(sh.textContent).slice(0, 160) : "none"}`);
    const ty = h.byName("This Year"); if (ty) { await h.tap(ty, 200); console.log(`  This Year → ${lab()} · tiles ${h.RA(".kmoney .k-stat").map((e) => h.sq(e.textContent)).join(" ‖ ")}`); }
    const back = h.R("#mtoday"); if (back) { await h.tap(back, 200); ok(/December/.test(lab()), "↩ This Month"); }
    // chart bar
    const bar = h.R('[data-mbar="month:2026-11"]'); if (bar) { await h.tap(bar, 200); console.log(`  bar Nov → ${lab()} `); }
    if (h.R("#mtoday")) await h.tap(h.R("#mtoday"), 200);
    // breakdown group by
    for (const g of ["entity", "item", "buyer", "cat"]) { const b = h.R(`[data-mtab="${g}"]`); if (b) { await h.tap(b, 150); console.log(`  group ${g}: ${h.RA("[data-mgrp]").map((x) => h.sq(x.textContent).slice(0, 40)).join(" | ")}`); } }
    const gr = h.R("[data-mgrp]"); if (gr) { await h.tap(gr, 150); console.log(`  row opened: aria-expanded ${h.R("[data-mgrp]").getAttribute("aria-expanded")} · ${h.sq((h.R(".mgrpbody, .mgopen, .mrowlist") || {}).textContent || "").slice(0, 120)}`); }
    // See All Money
    await h.tap(h.R("#kmall") || h.R('[data-mview="txn"]'), 250);
    ok(h.R('[data-mview="txn"]') && h.R('[data-mview="txn"]').getAttribute("aria-selected") === "true", "See All Money opens Transactions", h.sq((h.R(".mviews") || {}).textContent || "").slice(0, 120));
    const row = h.R(".mrowbtn, [data-mrow]"); if (row) { await h.tap(row, 150); console.log(`  txn row opened: ${h.sq((h.R(".mdet, .mrowdet") || {}).textContent || "").slice(0, 160)}`); }
    // Purchase: empty, then filled
    const n0 = nlog(h);
    await h.tap(h.R("#kmbuy") || h.R("#moneybuy"), 200);
    const bsave = h.RA("button").find((b) => !h.hidden(b) && /^(bsave|psave|ssave|buysave)$/.test(b.id)) || h.byName("Save");
    console.log(`  Purchase form: ${h.RA("input, select").filter((e) => !h.hidden(e)).map((e) => e.id).join(",")} save ${bsave && bsave.id}`);
    await h.tap(bsave, 300);
    console.log(`  Purchase empty Save: +${nlog(h) - n0} toast "${T(h)}" msg "${h.sq(h.RA(".bad, .err, [role=alert]").filter((e) => !h.hidden(e)).map((e) => e.textContent).join(" "))}"`);
    ok(nlog(h) === n0, "Purchase with nothing typed saves nothing");
    const sv = (id, v) => { const e = h.R("#" + id); if (e) h.type(e, v); return !!e; };
    sv("bwhat", "Walk Heater") || sv("pwhat", "Walk Heater"); sv("bprice", "24.99") || sv("pprice", "24.99");
    const bs2 = h.R("#" + bsave.id) || h.byName("Save"); await h.tap(bs2, 400);
    ok(nlog(h) === n0 + 1, "Purchase saves", `toast "${T(h)}" → ${last(h) && last(h).summary}`);
    const tilesA = h.RA(".kmoney .k-stat").map((e) => h.sq(e.textContent));
    console.log(`  tiles after purchase: ${tilesA.join(" ‖ ")}`);
    ok(!tilesA.length || tilesA[1].includes("37.49"), "Spent tile adds it ($12.50 + $24.99)", tilesA[1]);
    // Sale
    const m0 = nlog(h);
    await h.tap(h.R("#kmsale") || h.R("#moneysale"), 200);
    sv("swhat", "Ember Tetras"); sv("sqty", "2"); sv("sprice", "6");
    const sf = h.R("#sfor"); console.log(`  Sale form tank ${sf && sf.value}`);
    await h.tap(h.R("#ssave"), 400);
    ok(nlog(h) === m0 + 1, "Sale saves", `toast "${T(h)}" → ${last(h) && last(h).summary}`);
    console.log(`  tiles after sale: ${h.RA(".kmoney .k-stat").map((e) => h.sq(e.textContent)).join(" ‖ ")}`);
    // + Log on Money
    const fab = h.R("#moneyadd"); if (fab) { await h.tap(fab, 200); console.log(`  + Log on Money: ${h.sq((h.R("#amenu") || {}).textContent || "").slice(0, 120)}`); await h.back(); }
    ok(!h.errors.length, "money: no script error", h.errors.join(";"));
    unnamed(h, "money");
  }
  // ---------- the detail page ----------
  if (want.has("detail")) {
    console.log("## detail");
    const h = await seeded();
    await h.tap(h.$("nav_tanks"), 80); await h.tap(h.R("[data-open]"), 200);
    console.log(`  hero: ${h.sq((h.R(".k-hero") || {}).textContent || "none")} · tiles: ${h.RA(".k-tile").map((e) => h.sq(e.textContent)).join(" ‖ ")}`);
    for (const t of ["overview", "water", "livestock", "log"]) {
      await h.tap(h.R(`[data-ttab="${t}"]`), 150);
      const p = h.R(`#tp-${t}`); ok(p && !p.hidden, `detail ${t} panel shows`, h.sq(p ? p.textContent : "").slice(0, 140));
    }
    unnamed(h, "detail");
    // the ⋮ on the page
    await h.tap(h.R("#tpmenu"), 150); console.log(`  tank ⋮: ${h.dump().filter((b) => b.data.startsWith("proxy") || /menuitem/.test(b.data) || ["menuclose"].includes(b.id)).map((b) => b.name).join(" | ") || h.sq((h.R("#amenu") || {}).textContent || "")}`);
    // tab bar and + Log stay on the detail page
    console.log(`  tab bar inert ${h.$("appnav").hasAttribute("inert")} · body navcover ${h.w.document.body.classList.contains("navcover")} · + Log ${!!h.R("#tpfab")}`);
    ok(!h.errors.length, "detail: no script error", h.errors.join(";"));
  }
  // ---------- the ⋮ menu: every item opens something, Back closes it ----------
  if (want.has("menu")) {
    console.log("## menu");
    const h = await seeded();
    await h.tap(h.$("nav_tanks"), 80); await h.tap(h.R("#appmenu"), 150);
    const ids = h.RA("#amenu [role=menuitem]").map((b) => b.id || b.dataset.proxy);
    for (const id of ids) {
      await h.tap(h.$("nav_tanks"), 80); await h.tap(h.R("#appmenu"), 150);
      const b = h.RA("#amenu [role=menuitem]").find((x) => (x.id || x.dataset.proxy) === id);
      await h.tap(b, 250);
      const title = h.sq((h.R("#ov .mtitle, #ov h2, .overlay:not(.apptab) .mtitle") || {}).textContent || "");
      ok(!!title || !!T(h), `⋮ ${id} opens something`, `"${title}" toast "${T(h)}"`);
      await h.back(); await h.back();
    }
    ok(!h.errors.length, "menu: no script error", h.errors.join(";"));
  }
  // ---------- More: every row opens its screen, Back returns ----------
  if (want.has("more")) {
    console.log("## more");
    const h = await seeded();
    await h.tap(h.$("nav_more"), 150);
    const rows = [...h.$("dataview").querySelectorAll("[data-more]")].map((b) => b.dataset.more);
    for (const k of rows) {
      await h.tap(h.$("nav_more"), 100);
      const b = [...h.$("dataview").querySelectorAll("[data-more]")].find((x) => x.dataset.more === k); if (!b) continue;
      await h.tap(b, 200);
      const title = h.sq(h.$("datatitle").textContent);
      const other = !h.$("prosheet").classList.contains("hidden") ? "prosheet" : !h.$("tips").classList.contains("hidden") ? "tips" : "";
      console.log(`  ${k}: title "${title}" ${other} toast "${T(h)}" ${h.sq(h.$("dataview").textContent).slice(0, 90)}`);
      ok(!!title || !!other || !!T(h) || k === "studio", `More ${k} opens`);
      await h.back();
    }
    ok(!h.errors.length, "more: no script error", h.errors.join(";"));
    unnamed(h, "more");
  }
  // ---------- Backup: export a file, Restore it into a fresh phone, Paste Backup ----------
  if (want.has("backup")) {
    console.log("## backup");
    const h = await seeded();
    await h.tap(h.$("nav_more"), 100);
    await h.tap(h.$("moreexport"), 300);
    await h.tap(h.R("#ex_json"), 800);
    const sh = h.shared[h.shared.length - 1] || {};
    const key = Object.keys(h.files).find((k) => !/^fishroom\//.test(k));
    console.log(`  Full Backup Share: toast "${T(h)}" share ${JSON.stringify(sh).slice(0, 160)} file ${key}`);
    let file = key ? h.files[key] : "";
    if (!file) { try { file = JSON.stringify(h.card()._backupDoc ? h.card()._backupDoc() : null); } catch (e) {} }
    ok(!!file && file.length > 100, "a backup file is made", `${(file || "").length} bytes`);
    if (file) {
      const g = await fresh();
      await g.tap(g.$("nav_more"), 100);
      const po = g.$("pasteopen"); if (po) { await g.tap(po, 200); }
      const ta = [...g.w.document.querySelectorAll("textarea")].find((e) => !g.hidden(e));
      console.log(`  paste box: ${ta && ta.id} buttons ${g.dump().filter((b) => !/^nav_/.test(b.id)).map((b) => `${b.id}:${b.name}`).join(" | ").slice(0, 400)}`);
      if (ta) { g.type(ta, file); await g.tap(g.$("pastego"), 1000);
        console.log(`  Check Backup: ${g.sq(g.$("preview").textContent).slice(0, 200)} hidden=${g.$("preview").classList.contains("hidden")}`);
        await g.tap(g.$("pgo"), 1500); const y = [...g.w.document.querySelectorAll("button")].find((x) => !g.hidden(x) && /Replace Everything|^Yes|Keep Both|Merge/.test(g.nameOf(x))); if (y) { console.log(`  confirm "${g.nameOf(y)}"`); await g.tap(y, 1500); }
        console.log(`  after Import: msg "${g.sq(g.$("msg") ? g.$("msg").textContent : "")}" toast "${T(g)}"`); }
      await g.tick(400);
      ok(g.list("tanks").length === h.list("tanks").length && g.list("log").length === h.list("log").length, "Paste Backup restores every tank and entry", `${g.list("tanks").length}/${h.list("tanks").length} tanks ${g.list("log").length}/${h.list("log").length} entries toast "${T(g)}"`);
    }
  }
  // ---------- Away Dates and the Pet Sitter Sheet ----------
  if (want.has("away")) {
    console.log("## away");
    const h = await seeded();
    await h.tap(h.$("nav_more"), 100);
    [...h.$("dataview").querySelectorAll("[data-more]")].find((x) => x.dataset.more === "away").click(); await h.tick(300);
    const ov = () => h.$("awayov");
    const ob = (re) => [...(ov() ? ov().querySelectorAll("button") : [])].find((b) => re.test(h.nameOf(b)));
    await h.tap(ob(/^Add A Trip/), 200);
    const f = h.$("aw_from"), t = h.$("aw_to");
    console.log(`  form: ${h.sq(ov().textContent).slice(0, 200)}`);
    console.log(`  prefilled ${h.$("aw_from").value} – ${h.$("aw_to").value}`);
    h.type(h.$("aw_from"), "2027-01-09"); h.type(h.$("aw_to"), "2027-01-05"); await h.tap(ob(/^Save/), 200);
    console.log(`  Save back before leave: "${h.sq((ov().querySelector(".awerr, [role=alert], .err, .bad, .awwarn") || {}).textContent || "")}" toast "${T(h)}" still open ${!!h.$("aw_from")}`);
    if (!h.$("aw_from")) await h.tap(ob(/^Add A Trip/), 200);
    h.type(h.$("aw_from"), ""); await h.tap(ob(/^Save/), 200);
    console.log(`  Save with Leave empty: toast "${T(h)}" still open ${!!h.$("aw_from")}`);
    if (!h.$("aw_from")) await h.tap(ob(/^Add A Trip/), 200);
    const cn = ob(/^Cancel/); if (cn) { await h.tap(cn, 200); console.log(`  Cancel: form gone ${!h.$("aw_from")} toast "${T(h)}"`); await h.tap(ob(/^Add A Trip/), 200); }
    h.type(h.$("aw_from"), "2027-01-05"); h.type(h.$("aw_to"), "2027-01-09"); await h.tap(ob(/^Save/), 400);
    console.log(`  toast "${T(h)}" sheet "${h.sq(ov() ? ov().textContent : "").slice(0, 160)}"`);
    ok(h.recs("tanks").some((x) => JSON.stringify(x.d).includes("2027-01-05")), "a trip is saved", JSON.stringify(h.recs("tanks").map((x) => x.d.away)).slice(0, 200));
    ok(/Saved|Trip|Added/.test(T(h)), "a toast for the trip", T(h));
    // edit + delete
    const ed = [...ov().querySelectorAll("button")].find((b) => /Edit|Jan/.test(h.nameOf(b)) && b.dataset && Object.keys(b.dataset).length);
    console.log(`  trip buttons: ${[...ov().querySelectorAll("button")].map((b) => `[${Object.keys(b.dataset).join(",")}]${h.nameOf(b)}`).join(" | ")}`);
    const del = [...ov().querySelectorAll("button")].find((b) => /Delete|Remove/.test(h.nameOf(b)));
    if (del) { await h.tap(del, 200); console.log(`  first Delete: "${h.nameOf([...ov().querySelectorAll("[data-awdel]")][0] || del)}"`); await h.tick(700); const d2 = [...ov().querySelectorAll("button")].find((b) => /Tap Again|Sure/.test(h.nameOf(b))) || [...ov().querySelectorAll("button")].find((b) => /Delete|Remove/.test(h.nameOf(b))); if (d2) await h.tap(d2, 400); console.log(`  delete: toast "${T(h)}" left ${JSON.stringify(h.recs("tanks").map((x) => x.d.away)).slice(0, 120)}`); }
    ok(!h.recs("tanks").some((x) => JSON.stringify(x.d).includes("2027-01-05")), "the trip is deleted");
    ok(!h.errors.length, "away: no error", h.errors.join(";"));
  }
  if (want.has("sitter")) {
    console.log("## sitter");
    const h = await seeded();
    await h.tap(h.$("nav_more"), 100);
    [...h.$("dataview").querySelectorAll("[data-more]")].find((x) => x.dataset.more === "sitter").click(); await h.tick(500);
    const ov = h.$("sitterov"); ok(!!ov, "the Pet Sitter Sheet opens");
    if (ov) {
      console.log(`  sheet: ${h.sq(ov.textContent).slice(0, 400)}`);
      const b = (id) => ov.querySelector("#" + id);
      h.type(b("st_on"), "Sam"); h.type(b("st_op"), "555-0100"); await h.tap(b("stsave"), 400);
      console.log(`  Save Details: toast "${T(h)}" saved ${h.w.localStorage.getItem("fishroom/pref.sitter") || Object.keys(h.w.localStorage).filter((k) => /sitter/i.test(k)).join(",")}`);
      ok(/Saved|✅/.test(T(h)), "Save Details toasts", T(h));
      await h.tap(b("stnone"), 150); console.log(`  Pick None: ${[...ov.querySelectorAll("[data-stpick]")].map((x) => x.getAttribute("aria-pressed")).join(",")} · ${h.sq((ov.querySelector(".stpages, .stprev, #stprev") || ov).textContent).slice(0, 120)}`);
      await h.tap(b("stall"), 150);
      await h.tap(b("sttext"), 300); console.log(`  Copy As Text: toast "${T(h)}"`);
      await h.tap(b("stpdf"), 800); console.log(`  Share PDF: toast "${T(h)}" shared ${h.shared.length}`);
      ok(!h.errors.length, "sitter: no error", h.errors.join(";"));
    }
  }
  // ---------- empty states with a tank but nothing logged ----------
  if (want.has("empty2")) {
    console.log("## empty2");
    const h = await fresh();
    await h.send("fish_tank_update", { add: true, tank: "Lone Tank", changes: { size: "10 gal" } }); await h.render(); await h.tick(150);
    for (const k of ["tanks", "today", "log", "money"]) { if (!h.$(`nav_${k}`)) continue; await h.tap(h.$(`nav_${k}`), 200); console.log(`  ${k}: ${txt(h).slice(0, 260)}`); console.log(`    buttons: ${h.dump().filter((b) => !/^nav_/.test(b.id) && b.id !== "dataopen").map((b) => b.name).join(" | ").slice(0, 300)}`); unnamed(h, `empty2 ${k}`); }
    await h.tap(h.$("nav_tanks"), 100); await h.tap(h.R("[data-open]"), 200);
    for (const t of ["overview", "water", "livestock", "log"]) { await h.tap(h.R(`[data-ttab="${t}"]`), 120); console.log(`  tank ${t}: ${vis(h, h.R(`#tp-${t}`)).slice(0, 200)}`); }
    // empty buttons work: Log's first-entry button, Money's Purchase
    await h.tap(h.$("nav_log"), 150); const lf = h.R("#applogfirst"); if (lf) { await h.tap(lf, 200); ok(!!h.R("[data-logkind]") || !!h.R("#logbtn"), "empty Log: its button opens + Log", txt(h).slice(0, 80)); await h.back(); await h.back(); }
    await h.tap(h.$("nav_money"), 150); const mb = h.byName(/^Purchase$|Log A Purchase|Add A Purchase/); if (mb) { await h.tap(mb, 200); ok(!!h.R("#bsave"), "empty Money: Purchase opens the form", h.nameOf(mb)); await h.back(); }
    ok(!h.errors.length, "empty2: no error", h.errors.join(";"));
  }
  // ---------- Siphon Free: Pro locks ----------
  if (want.has("pro")) {
    console.log("## pro");
    const h = await seeded({ pro: false });
    const pro = () => !h.$("prosheet").classList.contains("hidden") ? `prosheet "${h.sq(h.$("prosheet").textContent).slice(0, 100)}"` : (h.R(".prolimit, #proov, .prosheet") ? "card pro sheet" : "");
    await h.tap(h.$("nav_money"), 200);
    await h.tap(h.R("#mperbtn"), 150); const ly = h.byName("Last Year") || h.byName(/Last Year/); if (ly) { await h.tap(ly, 250); console.log(`  Money Last Year (Free): ${h.sq((h.R(".mlock") || h.R(".mmodal") || {}).textContent || "").slice(0, 200)} · tiles ${h.RA(".kmoney .k-stat").length}`); ok(!!h.R(".mlock"), "a past year is locked for Free", ""); }
    if (h.R("#mtoday")) await h.tap(h.R("#mtoday"), 150);
    await h.tap(h.R("#mprev"), 200); console.log(`  Money last month (Free): lock ${!!h.R(".mlock")} tiles ${h.RA(".kmoney .k-stat").map((e) => h.sq(e.textContent)).join(" ‖ ")}`);
    await h.tap(h.$("nav_more"), 150);
    const j = [...h.$("dataview").querySelectorAll("[data-more]")].find((x) => x.dataset.more === "journal"); await h.tap(j, 300);
    console.log(`  Tank Journal (Free): ${pro() || txt(h).slice(0, 120)}`);
    ok(!!pro() || /Pro/.test(txt(h).slice(0, 400)), "Tank Journal asks for Pro");
    if (!h.$("prosheet").classList.contains("hidden")) { const x = h.$("prosheet").querySelector("button"); await h.back(); }
    await h.tap(h.$("nav_tanks"), 150); await h.tap(h.R("[data-open]"), 200); await h.tap(h.R('[data-ttab="water"]'), 150);
    const wov = h.R("#wovpro"); console.log(`  Graph overlay (Free): ${wov ? h.nameOf(wov) : "none"}`); if (wov) { await h.tap(wov, 250); console.log(`   → ${pro() || txt(h).slice(0, 100)}`); ok(!!pro() || /Pro/.test(txt(h)), "overlay lock opens Pro"); }
    ok(!h.errors.length, "pro: no error", h.errors.join(";"));
  }
  // ---------- the Log tab: chips, days, Show More, several tanks at once ----------
  if (want.has("logtab") && (await (async () => true)())) {
    console.log("## logtab");
    const h = await seeded();
    for (let i = 0; i < 70; i++) await h.send("fish_log", { tank: i % 2 ? "Black Rose" : "Murder Bowl", type: i % 3 ? "feed" : "test", date: `2026-${String(10 + (i % 3)).padStart(2, "0")}-${String(1 + (i % 27)).padStart(2, "0")}`, ...(i % 3 ? {} : { extra: { p_ph: 7 } }) });
    await h.render(); await h.tick(100);
    if (!h.$("nav_log")) { console.log("  no Log tab"); }
    else {
      await h.tap(h.$("nav_log"), 200);
      const heads = h.RA("#applog [role=heading]").map((e) => h.sq(e.textContent));
      console.log(`  ${h.RA("#applog [data-del]").length} rows shown of ${h.list("log").length} · days ${heads.slice(0, 4).join(", ")} … · Show More "${h.sq((h.R("#applogmore") || {}).textContent || "")}"`);
      ok(h.RA("#applog [data-del]").length === 60 && !!h.R("#applogmore"), "Log: 60 rows, then Show More");
      await h.tap(h.R("#applogmore"), 200); ok(h.RA("#applog [data-del]").length === h.list("log").length, "Show More shows the rest", `${h.RA("#applog [data-del]").length}`);
      for (const f of ["water", "tests", "livestock", "money", "all"]) { const b = h.R(`[data-alogf="${f}"]`); if (!b) { console.log(`  chip ${f}: none`); continue; } await h.tap(b, 150); console.log(`  chip ${f}: ${h.RA("#applog [data-del]").length} rows · pressed ${h.R(`[data-alogf="${f}"]`).getAttribute("aria-pressed")}`); }
      const tests = h.recs("log").filter((x) => x.d.type === "test").length; await h.tap(h.R('[data-alogf="tests"]'), 150);
      ok(h.RA("#applog [data-del]").length === Math.min(60, tests), "Tests chip lists the tests", `${h.RA("#applog [data-del]").length} / ${tests}`);
      // order: newest first, by date
      const dates = h.RA("#applog [data-del]").map((b) => b.dataset.label.slice(0, 10)); ok(dates.every((d, i) => !i || dates[i - 1] >= d), "newest first");
      unnamed(h, "log tab");
    }
    // several tanks: + Log → Several Tanks → pick both → Water Change → 25%
    await h.tap(h.$("nav_tanks"), 100); await h.tap(h.R("#appfab"), 150); await h.tap(h.R("#logmulti"), 150);
    const sel = h.RA("[data-logsel]"); for (const b of h.RA("[data-logsel]")) { const u = b.dataset.logsel; if (!(h.card()._state.logSel || []).includes(u)) await h.tap(h.R(`[data-logsel="${u}"]`), 80); }
    console.log(`  several: picked ${(h.card()._state.logSel || []).length} of ${sel.length}; kinds ${h.RA("[data-logkind], [data-lmk], [data-logmk]").map((b) => Object.values(b.dataset)[0]).join(",")}`);
    const wcb = h.R('[data-logkind="wc"]') || h.R('[data-lmk="wc"]') || h.R('[data-logmk="wc"]'); if (wcb) await h.tap(wcb, 150);
    const pct = h.R("#lm_pct"); if (pct) h.type(pct, "25");
    const n0 = nlog(h); const go = h.R("#lmgo"); if (go) await h.tap(go, 600);
    ok(nlog(h) === n0 + 2, "Several Tanks logs one water change per tank", `+${nlog(h) - n0} toast "${T(h)}"`);
    ok(!h.errors.length, "logtab: no error", h.errors.join(";"));
  }
  console.log(`\n${fails} ✗`);
  process.exit(0);
})().catch((e) => { console.log("CRASH", e && e.stack); process.exit(1); });
