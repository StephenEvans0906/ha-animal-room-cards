// Redesign B (test513): the tank page and the Log sheet. A tank opens as a full-screen page: a Back button, the name as
// its heading, tabs Overview / Water / Livestock / Log (role tablist / tab / tabpanel, aria-selected, aria-controls,
// arrow keys move), each panel holding the popup's own parts (quick buttons, status cards and Status on Overview; the
// graph and last test on Water; livestock on Livestock; Log Something and Recent on Log). A quick button that picks a
// Log Something kind shows the Log tab; a quick water change still logs in one tap with Undo. The ⋮ menu has the
// footer's actions (role menu / menuitem). The Log button opens the Log sheet with the tank picked; each kind opens the
// tank's own form for it (Purchase and Sale: their forms with the tank picked); a tank is always picked (the one you came
// from, the last one used, else the first), so the kinds are never shown off.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
let recsLog = () => [];
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  recsLog = () => h.recs("log");
  const { R, RA, card, w } = h;
  await h.tap(h.$("nav_tanks"));
  const rose = card()._model().tanks.find((t) => t.name === "Black Rose");
  await h.tap(R(`[data-open="${rose.uid}"]`));
  const pg = R("#ov .tpage");
  assert.ok(pg && pg.getAttribute("role") === "dialog" && pg.getAttribute("aria-labelledby") === "mtitle", "a full-screen page");
  assert.strictEqual(R("#mtitle").textContent, "Black Rose");
  assert.strictEqual(R("#close").getAttribute("aria-label"), "Back");
  const tabs = RA('[role="tab"][data-ttab]');
  assert.deepStrictEqual(tabs.map((x) => x.textContent), ["Overview", "Water", "Livestock", "Log"]);
  assert.ok(R('[role="tablist"]').contains(tabs[0]));
  tabs.forEach((x) => { const p = R(`#${x.getAttribute("aria-controls")}`); assert.ok(p && p.getAttribute("role") === "tabpanel" && p.getAttribute("aria-labelledby") === x.id); });
  assert.deepStrictEqual(tabs.map((x) => x.getAttribute("aria-selected")), ["true", "false", "false", "false"]);
  assert.ok(!R("#tp-overview").hidden && R("#tp-water").hidden);
  assert.ok(R('.k-pills [data-qjob="wc"]') && R(".k-qmenu [data-wc]") && R("#tp-overview .nexts .nc"), "Overview: quick buttons (the kit's pills above the tabs, Water Change's %s in its menu) and status cards");
  assert.ok(R("#tp-water details.graph[open]"), "Water: the graph, open");
  assert.ok(R("#tp-livestock #lsinfo"), "Livestock: the list");
  if (h.w.SpeciesData && h.w.SpeciesData.fit) assert.ok(R("#tp-livestock #fitbtn"), "Livestock: Will It Fit? (Check Before You Buy)");
  assert.ok(R("#tp-livestock .sect") && /Plants|Tank Map/.test(R("#tp-livestock").textContent), "Livestock: the plants (Plant Guide)");
  assert.ok(R("#tp-log #ev") && R("#tp-log #logbtn"), "Log: Log Something");
  // arrow keys
  R("#tt-overview").dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await h.tick();
  assert.strictEqual(card()._state.ttab, "water"); assert.ok(!R("#tp-water").hidden && R("#tp-overview").hidden);
  await h.tap("#tt-overview");
  // a quick Test shows the Log tab on the test form
  await h.tap(R(".k-pills [data-test]"));
  assert.strictEqual(card()._state.ttab, "log"); assert.strictEqual(R("#ev").value, "test");
  assert.ok(R("#tp-log #f_p_no3"), "the test boxes");
  // a quick water change: one tap, Undo
  await h.tap("#tt-overview");
  const n = h.list("log").length;
  await h.tap(R('.k-pills [data-qjob="wc"]'), 50); await h.tap(R(".k-qmenu [data-wc=\"30\"]"), 300);
  assert.strictEqual(h.list("log").length, n + 1); assert.ok(/^✅ Logged/.test(h.toast()));
  // the menu
  await h.tap("#tpmenu");
  assert.strictEqual(R("#tpmenu").getAttribute("aria-expanded"), "true");
  const items = RA('.amenu [role="menuitem"]').map((x) => h.sq(x.textContent));
  for (const want of ["Edit Tank", "Move Livestock", "Archive Tank"]) assert.ok(items.includes(want), `menu: ${want}`);
  await h.tap(RA('.amenu [role="menuitem"]').find((x) => /Edit Tank/.test(x.textContent)));
  assert.ok(!R(".amenu") && card()._state.editing === rose.uid, "Edit Tank from the menu, menu closed");
  await h.tap("#edcancel");
  // the Log sheet from the tank: this tank picked
  await h.tap("#tt-overview");
  await h.tap("#tpfab");
  assert.ok(R("#sheetov .modal[role=dialog]"), "the Log sheet");
  const picked = RA("[data-logtank]").filter((x) => x.getAttribute("aria-checked") === "true");
  assert.ok(picked.length === 1 && picked[0].dataset.logtank === rose.uid, "this tank picked");
  assert.deepStrictEqual(RA("[data-logkind]").map((x) => h.sq(x.textContent)), ["Water Change", "Top Off", "Fed", "Test", "Filter", "Trim", "Treat", "Health", "Dosed", "Note", "Livestock", "Loss", "Purchase", "Sale"].filter(Boolean));
  await h.tap('[data-logkind="added"]');
  assert.ok(!R("#sheetov") && R("#ov .tpage") && card()._state.ttab === "log" && R("#ev").value === "added", "Livestock → Added form");
  // from Today, Purchase with a tank picked
  await h.tap("#close"); await h.tap(h.$("nav_today"));
  assert.ok(!R("#appfab"), "no + Log on Today"); await h.tap(h.$("nav_tanks")); // (declutter: + Log from Tanks)
  await h.tap("#appfab");
  card()._state.logTank = null; await h.render();
  assert.ok(RA("[data-logtank]")[0].getAttribute("aria-checked") === "true" && RA("[data-logkind]").every((x) => !x.disabled), "nothing used yet: the first tank picked, the kinds on");
  const bowl = card()._model().tanks.find((t) => t.name === "Murder Bowl");
  await h.tap(`[data-logtank="${bowl.uid}"]`);
  assert.ok(RA("[data-logkind]").every((x) => !x.disabled));
  await h.tap('[data-logkind="expense"]');
  assert.strictEqual(card()._state.modal, "buy"); assert.strictEqual(card()._state.bfor, String(bowl.id), "Purchase for that tank");
  await h.tap("#close");
  await h.tap("#appfab"); await h.tap('[data-logkind="sale"]');
  assert.strictEqual(card()._state.modal, "sale"); assert.strictEqual(card()._state.saleFor, String(bowl.id));
  // the audit's P1: the sheet opened from Tanks or Today with nothing used yet shows a tank as picked, and ONE tap on a
  // kind logs for it (it said "Pick A Tank First" because the shown pick wasn't the real one)
  const toasts = []; h.w.document.addEventListener("hass-notification", (e) => toasts.push(String(e.detail && e.detail.message)));
  for (const tab of ["nav_tanks"]) { // (Today has no + Log since the declutter, Dec 29 2026)
    await h.tap("#close"); await h.tap(h.$(tab));
    card()._state.logTank = null; card()._state.open = null; await h.render();
    await h.tap("#appfab");
    const shown = RA("[data-logtank]").find((x) => x.getAttribute("aria-checked") === "true").dataset.logtank;
    toasts.length = 0;
    await h.tap('[data-logkind="wc"]');
    assert.ok(!toasts.some((m) => /Pick A Tank First/.test(m)), `${tab}: one tap, no "Pick A Tank First" (${toasts.join(" | ")})`);
    assert.ok(!R("#sheetov") && card()._state.open === shown && card()._state.ttab === "log" && R("#ev").value === "wc", `${tab}: Water Change opens for the tank the sheet showed`);
  }
  // log for several tanks: Several Tanks → checkboxes, Select All, a kind that fits (not Test), its one value, one entry
  // per tank, one toast ("Water Change 25% · N Tanks") whose Undo takes all of them back
  await h.tap("#close"); await h.tap(h.$("nav_tanks"));
  card()._state.logTank = null; card()._state.open = null; await h.render();
  await h.tap("#appfab"); await h.tap("#logmulti");
  assert.ok(RA("[data-logsel]").length >= 3 && RA('[data-logsel][role="checkbox"]').length === RA("[data-logsel]").length, "the tank chips are checkboxes");
  assert.strictEqual(RA('[data-logsel][aria-checked="true"]').length, 1, "the tank that was picked stays picked");
  await h.tap("#logall");
  const all = RA("[data-logsel]").length;
  assert.strictEqual(RA('[data-logsel][aria-checked="true"]').length, all, "Select All");
  assert.ok(R('[data-logkind="test"]').disabled && !R('[data-logkind="wc"]').disabled && !R('[data-logkind="feed"]').disabled, "a water test is one tank at a time");
  const before = recsLog().length;
  await h.tap('[data-logkind="wc"]');
  assert.strictEqual(R("#lm_pct").value, "30", "a water change asks its %");
  await h.tap('[data-lmpct="25"]'); await h.tap("#lmgo", 300);
  const made = recsLog().slice(before);
  assert.strictEqual(made.length, all, "one entry per tank");
  assert.ok(made.every((x) => x.d.type === "wc" && x.d.pct === 25), "each a 25% water change");
  assert.strictEqual(new Set(made.map((x) => x.d.tankId)).size, all, "each for its own tank");
  assert.strictEqual(h.toast().trim(), `✅ Logged Water Change 25% For ${all} Tanks`, "one toast for all of them");
  assert.ok(!R("#sheetov"), "the sheet closes");
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(recsLog().length, before, "Undo takes all of them back");
  // a note for two tanks: it needs its text
  await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
  assert.ok(R('[data-logkind="wc"]').disabled, "nothing picked: nothing to log");
  const two = RA("[data-logsel]").slice(0, 2).map((x) => x.dataset.logsel);
  for (const u of two) await h.tap(`[data-logsel="${u}"]`);
  await h.tap('[data-logkind="note"]'); await h.tap("#lmgo");
  assert.ok(/Write The Note First/.test(h.toast()), "an empty note is refused");
  R("#lm_note").value = "Topped off"; R("#lm_note").dispatchEvent(new h.w.Event("input")); await h.tap("#lmgo", 300);
  const notes = recsLog().filter((x) => x.d.type === "note" && x.d.note === "Topped off");
  assert.strictEqual(notes.length, 2, "the note on both tanks");
  // Back from the one-value form goes back to the tanks, not out of the sheet
  await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap('[data-logkind="dose"]');
  assert.ok(R("#lm_what")); await h.back();
  assert.ok(R("#sheetov") && R("[data-logsel]"), "Back: the tanks again");
  await h.back(); assert.ok(!R("#sheetov"), "Back again closes the sheet");
  console.log("test513 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
