// Round 2 card fixes: sale category follows the animal again, "tap again" buttons go back without a redraw, editors refuse
// a save after the record changed underneath, Edit Entry categories and required fields, broken tank popup, double taps,
// discard guard on every form (✕, Cancel, Android back), no nulls in tank rows, number / date / water-test rules,
// custom water keys, toast wording, Delete toast notes, Undo "kept" wording.
// The card runs on the app stand-in (LocalHass + FishLogic over a Store), as in the phone app.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [] } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return h.failScript && h.failScript(m.service, m.service_data) ? Promise.resolve({ response: { ok: false, error: "boom" } }) : local.hass.connection.sendMessagePromise(m); },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R,
    $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    lastToast: () => h.toasts[h.toasts.length - 1],
    tank: (id) => P(st.lists.tanks.find((x) => x.uid === `u-${id}`).description),
    count: (id, name) => { const x = (h.tank(id).livestock || []).find((y) => y.name === name); return x ? x.count : undefined; },
    logs: () => st.lists.log.map((x) => ({ ...P(x.description), _s: x.summary, _uid: x.uid })),
    sup: (id) => P(st.lists.supplies.find((x) => x.uid === `u-${id}`).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
    close: async () => { R.getElementById("close")?.click(); await tick(); },
    shiftDays: (n) => { shift = n * 86400000; },
    today: () => w.ARC.todayStr(),
  });
  return h;
}

const TANKS = () => [
  rec("Alpha", { id: "a", name: "Alpha", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 9 }, { name: "Cory", count: 4 }, { name: "Mystery Snail", count: null }], equipmentList: [{ name: "FX4", kind: "canister", every: 45, last: "2026-11-20" }, { name: "Sponge", kind: "sponge", every: 90 }], food: "Flakes" }),
  rec("Beta", { id: "b", name: "Beta", group: "Fish", wcDays: 7, livestock: [{ name: "Green Neon Tetra", count: 6 }] }),
  rec("Reds", { id: "r", name: "Reds", group: "Shrimp", wcDays: 7, livestock: [{ name: "Blue Dream", count: 60 }, { name: "Nerite Snail", count: 3 }] }),
];
const SUPS = () => [rec("Prime", { id: "prime", qty: 1, unit: "bottles", low: 1, expires: "2027-01-05" }), rec("Pellets", { id: "pel", qty: 1, unit: "jars" }), rec("Filter Floss", { id: "fl", qty: 2, unit: "boxes" })];
const NOISE = /NaN|undefined|\[object Object\]|Infinity|Invalid Date/;

const fives = (h) => { const RT = h.w.setTimeout, T = []; h.w.setTimeout = (fn, ms, ...a) => (ms === 5000 ? (T.push(fn), T.length) : RT(fn, ms, ...a)); return T; };
const outside = async (h) => { h.$("ov").dispatchEvent(new h.w.MouseEvent("click", { bubbles: true })); await tick(); };
const lg = (id, d, i = 1) => rec(`${d.date || "2026-12-01"} · ${id}`, { id, date: "2026-12-01", sortKey: i, ...d });

(async () => {
  // ================= A. the sale category follows the animal again =================
  {
    const h = await boot({ tanks: TANKS() });
    await h.open("Reds"); h.set("ev", "sale", "change"); await tick();
    h.set("f_cat", "Plants", "change"); h.set("f_what_sel", "Nerite Snail", "change"); await tick();
    assert.strictEqual(h.$("f_cat").value, "Snails", "a different animal: the category follows it again");
    h.set("f_cat", "Other", "change"); h.set("f_count", "1"); h.set("f_price", "5"); h.$("logbtn").click(); await tick(80);
    assert.ok(h.last().startsWith("✅ Logged:"), h.last()); assert.strictEqual(h.logs()[0].cat, "Other", "the category set by hand is saved");
    assert.strictEqual(h.$("f_cat").value, "Shrimp", "after Log the category follows the animal again");
    h.set("f_what_sel", "Nerite Snail", "change"); await tick(); assert.strictEqual(h.$("f_cat").value, "Other", "the category used last time for this animal is remembered");
  }

  // ================= B. "tap again" goes back after 5 s: only that button changes =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS(), log: [lg("n1", { tankId: "a", type: "note", note: "one" })] });
    const T = fives(h);
    await h.open("Alpha");
    h.set("ev", "loss", "change"); await tick(); h.set("f_what_sel", "__other__", "change"); await tick(); h.set("f_what", "Neon Tetr"); h.set("f_count", "1");
    h.$("logbtn").click(); await tick(40); assert.ok(h.$("dym"), "Did You Mean is up");
    h.set("fnote", "half typed"); const note = h.$("fnote"); note.focus();
    // Archive
    h.$("archbtn").click(); await tick(); assert.strictEqual(h.$("archbtn").textContent, "Tap Again To Archive");
    h.set("fnote", "half typed more"); const note2 = h.$("fnote"); note2.focus();
    T[T.length - 1](); await tick();
    assert.strictEqual(h.$("archbtn").textContent, "🗄️ Archive"); assert.strictEqual(h.card._state.confirmArch, null);
    assert.strictEqual(h.$("fnote"), note2, "no redraw: the same input"); assert.strictEqual(note2.value, "half typed more"); assert.strictEqual(h.R.activeElement, note2, "focus kept");
    assert.ok(h.$("dym"), "Did You Mean still up");
    h.$("archbtn").click(); await tick(); assert.ok(!h.tank("a").archived, "a tap after the timeout only arms it again"); h.card._state.confirmArch = null;
    // log row Delete?
    const del = () => h.R.querySelector("#ov [data-del]");
    del().click(); await tick(); assert.strictEqual(del().textContent, "Tap Again To Delete"); assert.ok(del().classList.contains("on"));
    h.set("fnote", "still here"); const note3 = h.$("fnote");
    T[T.length - 1](); await tick();
    assert.strictEqual(del().textContent, "✕"); assert.ok(!del().classList.contains("on")); assert.strictEqual(h.card._state.confirmDel, null);
    assert.strictEqual(h.$("fnote"), note3); assert.strictEqual(note3.value, "still here");
    del().click(); await tick(); assert.strictEqual(h.logs().length, 1, "the tap after the timeout only arms it again");
    del().click(); await tick(80); assert.strictEqual(h.logs().length, 0, "two taps in time delete");
    h.card._state.open = null; h.card._render();
    // supply Delete
    [...h.R.querySelectorAll("[data-supopen]")].find((b) => b.textContent.includes("Pellets")).click(); await tick();
    h.$("spdel").click(); await tick(); assert.strictEqual(h.$("spdel").textContent, "Tap Again To Delete");
    h.set("sp_note", "typed"); const sn = h.$("sp_note");
    T[T.length - 1](); await tick();
    assert.strictEqual(h.$("spdel").textContent, "🗑️ Delete"); assert.strictEqual(h.$("sp_note"), sn); assert.strictEqual(sn.value, "typed");
    h.$("spdel").click(); await tick(); assert.strictEqual(h.st.lists.supplies.length, 3, "only armed again");
  }

  // ================= C. an editor whose record changed underneath refuses to save =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    await h.open("Alpha");
    h.set("ev", "loss", "change"); await tick(); h.set("f_what_sel", "Cory", "change"); await tick(); h.set("f_count", "1"); h.$("logbtn").click(); await tick(80);
    const undo = h.lastToast(); assert.strictEqual(h.count("a", "Cory"), 3);
    h.$("editbtn").click(); await tick(); h.set("ed_volume", "20");
    await undo.action.action(); await tick(80); assert.strictEqual(h.count("a", "Cory"), 4, "Undo put the count back");
    assert.ok(h.$("edsave"), "the editor is still open"); h.calls.length = 0;
    h.$("edsave").click(); await tick(60);
    assert.strictEqual(h.last(), "⚠️ This tank changed while you were editing. Close it and open it again.");
    assert.strictEqual(h.calls.length, 0); assert.strictEqual(h.count("a", "Cory"), 4); assert.ok(!h.tank("a").size);
    // closed and reopened: saves
    h.card._state.editing = null; h.card._render(); h.$("editbtn").click(); await tick(); h.set("ed_volume", "20"); h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.last(), "✅ Saved Alpha"); assert.strictEqual(h.tank("a").size, "20 gal"); assert.strictEqual(h.count("a", "Cory"), 4);
    await h.close();
    // a supply
    [...h.R.querySelectorAll("[data-supopen]")].find((b) => b.textContent.includes("Pellets")).click(); await tick();
    h.set("sp_qty", "7");
    const w = await h.card._supWrite("u-pel", { qty: 3 }); assert.ok(w.ok); await tick(40);
    h.$("spsave").click(); await tick(60);
    assert.strictEqual(h.last(), "⚠️ This supply changed while you were editing. Close it and open it again."); assert.strictEqual(h.sup("pel").qty, 3);
  }

  // ================= D. Edit Entry: the category shows the saved value; missing = Other =================
  {
    const h = await boot({ tanks: TANKS(), log: [lg("x1", { tankId: null, type: "expense", what: "Net", price: 4 }, 1), lg("x2", { tankId: null, type: "sale", what: "Moss", price: 3, cat: "Livestock" }, 2)] });
    const editOf = async (what) => { [...h.R.querySelectorAll(".logline")].find((x) => x.textContent.includes(what)).querySelector("[data-editlog]").click(); await tick(); };
    await editOf("Net"); assert.strictEqual(h.$("le_cat").value, "Other", "no category: shows Other");
    h.svc.length = 0; h.$("lesave").click(); await tick(40); assert.strictEqual(h.last(), "No Changes"); assert.strictEqual(h.svc.length, 0);
    assert.ok(!("cat" in h.logs().find((l) => l.id === "x1")), "still no category"); assert.strictEqual(h.logs().find((l) => l.id === "x1").tankId, null, "tankId: null kept");
    await editOf("Net"); h.set("le_note", "spare"); h.$("lesave").click(); await tick(60);
    assert.ok(h.last().startsWith("✅ Saved:"), h.last()); assert.ok(!("cat" in h.logs().find((l) => l.id === "x1")), "a note edit doesn't invent a category (it was not Shrimp)");
    await editOf("Moss"); assert.strictEqual(h.$("le_cat").value, "Livestock", "a category not in the list is offered and shown");
    h.$("lesave").click(); await tick(40); assert.strictEqual(h.last(), "No Changes");
    await editOf("Net"); h.set("le_cat", "Food", "change"); h.$("lesave").click(); await tick(60); assert.strictEqual(h.logs().find((l) => l.id === "x1").cat, "Food");
  }

  // ================= E. a tank that can't be shown offers no Edit or Log =================
  {
    const h = await boot({ tanks: TANKS() });
    const tile = h.card._tileHtml.bind(h.card); h.card._tileHtml = (t) => { if (t.id === "b") throw new Error("boom"); return tile(t); };
    h.card._render(); await tick();
    await h.open("Beta");
    assert.ok(h.$("ov").textContent.includes("⚠️ Can't Show This One"));
    for (const id of ["editbtn", "logbtn", "movebtn"]) assert.strictEqual(h.$(id), null, `no ${id}`);
    assert.strictEqual(h.R.querySelector("[data-wc]"), null, "no quick buttons");
    h.card._state.editing = h.card._state.open; h.card._render(); assert.strictEqual(h.$("edsave"), null, "no editor even if asked for");
    h.card._state.editing = null; h.card._render();
    h.$("archbtn").click(); await tick(); h.$("archbtn").click(); await tick(80); assert.strictEqual(h.tank("b").archived, true, "Archive still works");
  }

  // ================= F. double taps =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    h.$("supadd").click(); await tick(); h.set("sp_name", "Salt"); h.$("spsave").click(); h.$("spsave").click(); await tick(80);
    assert.strictEqual(h.st.lists.supplies.filter((x) => x.summary === "Salt").length, 1, "Add Supply saved once");
    await h.open("Alpha");
    const n = (type) => h.logs().filter((l) => l.type === type).length;
    const q = (sel) => h.R.querySelector(sel);
    q("[data-wc='10']").click(); await tick(60); q("[data-wc='10']").click(); await tick(60);
    assert.strictEqual(n("wc"), 1, "a second tap on the same button right after its save is ignored");
    q("[data-wc='30']").click(); await tick(60); assert.strictEqual(n("wc"), 2, "a different button is not blocked");
    q("[data-feed]").click(); await tick(60); q("[data-feed]").click(); await tick(60); assert.strictEqual(n("feed"), 1);
    q("[data-gear='FX4']").click(); await tick(60); q("[data-gear='FX4']").click(); await tick(60); assert.strictEqual(n("filter"), 1);
    h.set("ev", "trim", "change"); await tick(); h.$("logbtn").click(); await tick(60); h.$("logbtn").click(); await tick(60);
    assert.strictEqual(n("trim"), 1, "Log tapped twice saves once");
    h.set("fnote", "second trim"); h.$("logbtn").click(); await tick(60); assert.strictEqual(n("trim"), 2, "a form filled in again is a new entry");
    h.shiftDays(2 / 86400); q("[data-wc='10']").click(); await tick(60); assert.strictEqual(n("wc"), 3, "after 1.5 s the button works again");
  }

  // ================= G. discard guard on every form; ✕ on Edit Tank goes back to the tank =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    // the app's Android back: the first of these buttons on screen (app/www/app.js goBack)
    const back = async () => { for (const id of ["lecancel", "edcancel", "mvcancel", "close"]) { const b = h.$(id); if (b) { h.card._viaBack = true; try { b.click(); } finally { h.card._viaBack = false; } break; } } await tick(); };
    await h.open("Alpha"); h.$("editbtn").click(); await tick(); await h.close();
    assert.strictEqual(h.$("edsave"), null); assert.ok(h.$("logbtn"), "✕ on an unchanged Edit Tank goes back to the tank");
    h.$("editbtn").click(); await tick(); h.set("ed_volume", "99"); h.toasts.length = 0; await h.close();
    assert.ok(h.$("edsave"), "kept open"); assert.strictEqual(h.last(), "⚠️ Not saved yet. Tap again to discard"); assert.strictEqual(h.$("ed_volume").value, "99");
    await h.close(); assert.strictEqual(h.$("edsave"), null); assert.ok(h.$("logbtn"), "back on the tank"); assert.strictEqual(h.last(), "Discarded Changes"); assert.ok(!h.tank("a").size);
    h.$("editbtn").click(); await tick(); h.set("ed_volume", "99"); await back(); assert.ok(h.$("edsave"), "back is guarded too"); await back(); assert.ok(h.$("logbtn") && !h.$("edsave")); assert.strictEqual(h.last(), "Discarded Changes");
    // a deliberate Cancel tap discards at once
    h.$("editbtn").click(); await tick(); h.set("ed_volume", "99"); h.$("edcancel").click(); await tick(); assert.ok(h.$("logbtn") && !h.$("edsave"), "Cancel discards at once"); assert.strictEqual(h.last(), "Discarded Changes"); assert.ok(!h.tank("a").size);
    // a typed tank note
    h.set("fnote", "unsaved"); await back(); assert.ok(h.$("logbtn"), "the tank stays open"); assert.strictEqual(h.$("fnote").value, "unsaved");
    await outside(h); assert.strictEqual(h.$("ov"), null); assert.strictEqual(h.last(), "Discarded Changes");
    await h.open("Alpha"); await back(); assert.strictEqual(h.$("ov"), null, "nothing typed: closes at once");
    // Add Tank
    h.$("addtankbtn").click(); await tick(); h.set("ed_name", "Gamma"); await back(); assert.ok(h.$("ed_name")); await back(); assert.strictEqual(h.$("ed_name"), null); assert.strictEqual(h.$("ov"), null);
    // Purchase, Sale, Supply
    for (const [open, field, val, save] of [["buyopen", "bwhat", "Net", "bsave"], ["saleopen", "swhat", "Moss", "ssave"], ["supadd", "sp_name", "Salt", "spsave"]]) {
      h.$(open).click(); await tick(); await h.close(); assert.strictEqual(h.$(save), null, `${open}: nothing typed closes`);
      h.$(open).click(); await tick(); h.set(field, val); await h.close(); assert.ok(h.$(save), `${open}: ✕ guarded`); assert.strictEqual(h.$(field).value, val);
      await outside(h); assert.strictEqual(h.$(save), null, `${open}: second try discards`); assert.strictEqual(h.last(), "Discarded Changes");
    }
    [...h.R.querySelectorAll("[data-supopen]")].find((b) => b.textContent.includes("Prime")).click(); await tick(); h.set("sp_note", "x");
    h.$("spcancel").click(); await tick(); assert.strictEqual(h.$("spsave"), null, "Edit Supply Cancel discards at once"); assert.strictEqual(h.last(), "Discarded Changes");
    assert.strictEqual(h.sup("prime").note, undefined);
  }

  // ================= H. no nulls in tank rows =================
  {
    const h = await boot({ tanks: TANKS() });
    await h.open("Alpha"); h.$("editbtn").click(); await tick();
    h.R.querySelector("[data-addrow='dose']").click(); const dr = h.R.querySelector("#rows_dose .erow:last-child"); dr.querySelector(".r-name").value = "Easy Green";
    h.R.querySelector("[data-addrow='gear']").click(); const gr = h.R.querySelector("#rows_gear .erow:last-child"); gr.querySelector(".r-name").value = "Heater 1"; gr.querySelector(".r-kind").value = "heater";
    h.$("edsave").click(); await tick(80); assert.strictEqual(h.last(), "✅ Saved Alpha");
    const t = h.tank("a");
    assert.ok(!J(t.equipmentList).includes("null") && !J(t.doses).includes("null"), J([t.equipmentList, t.doses]));
    assert.deepStrictEqual(t.equipmentList.find((x) => x.name === "Sponge"), { name: "Sponge", kind: "sponge", every: 90 }, "no last: null");
    { const { added, ...h1 } = t.equipmentList.find((x) => x.name === "Heater 1"); assert.deepStrictEqual(h1, { name: "Heater 1", kind: "heater" }, "no every: null"); assert.ok(/^\d{4}-\d\d-\d\d$/.test(added), "a new piece remembers the day it was added (test121)"); }
    { const [d0] = t.doses, { added, ...d1 } = d0; assert.deepStrictEqual([d1], [{ what: "Easy Green", unit: "" }], "no amount: null"); assert.ok(/^\d{4}-\d\d-\d\d$/.test(added), "a new dose remembers the day it was added (E3 #7)"); }
    assert.strictEqual(t.livestock.find((x) => x.name === "Mystery Snail").count, null, "count: null (not counted) stays");
  }

  // ================= I. required fields and counts =================
  {
    const h = await boot({ tanks: TANKS(), log: [lg("t1", { tankId: "a", type: "test", p_ph: 7 }, 1), lg("c1", { tankId: "a", type: "count", what: "Cory", count: 4 }, 2), lg("c2", { tankId: "a", type: "count", count: 20 }, 3)] });
    await h.open("Alpha");
    const editOf = async (txtIn) => { [...h.R.querySelectorAll("#ov .logline")].find((x) => x.textContent.includes(txtIn)).querySelector("[data-editlog]").click(); await tick(); };
    await editOf("pH"); h.set("le_p_ph", ""); h.$("lesave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ Enter At Least One Test Result"); assert.strictEqual(h.logs().find((l) => l.id === "t1").p_ph, 7);
    h.$("lecancel").click(); await tick();
    await editOf("Cory"); h.set("le_what", ""); h.$("lesave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ What Can't Be Empty"); h.$("lecancel").click(); await tick();
    await editOf("Count · 20"); h.set("le_note", "whole tank"); h.$("lesave").click(); await tick(60); assert.ok(h.last().startsWith("✅ Saved:"), "a whole-tank Count (no name) can still be edited: " + h.last());
    await editOf("Cory"); h.set("le_count", "2.5"); h.$("lesave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ Count Must Be A Whole Number"); h.$("lecancel").click(); await tick();
    const tryLog = async (ev, vals) => { h.set("ev", ev, "change"); await tick(); for (const [k, v] of Object.entries(vals)) { h.set(k, v, k.endsWith("_sel") ? "change" : "input"); if (k.endsWith("_sel")) await tick(); } h.calls.length = 0; h.$("logbtn").click(); await tick(60); return h.last(); };
    assert.strictEqual(await tryLog("added", { f_what_sel: "__other__", f_count: "3" }), "⚠️ Give The New Kind A Name"); assert.strictEqual(h.calls.length, 0);
    assert.strictEqual(await tryLog("loss", { f_what_sel: "Cory", f_count: "0" }), "⚠️ How Many Must Be At Least 1");
    assert.strictEqual(await tryLog("birth", { f_what_sel: "Cory", f_count: "0" }), "⚠️ How Many Must Be At Least 1");
    assert.strictEqual(await tryLog("loss", { f_what_sel: "Neon Tetra", f_count: "10" }), "⚠️ Only 9 Neon Tetra In Alpha"); assert.strictEqual(h.calls.length, 0);
    assert.strictEqual(await tryLog("sale", { f_what_sel: "Neon Tetra", f_count: "12", f_price: "5" }), "⚠️ Only 9 Neon Tetra In Alpha");
    assert.strictEqual(await tryLog("sale", { f_what_sel: "__other__", f_price: "5" }), "⚠️ Say What You Sold");
    assert.ok((await tryLog("loss", { f_what_sel: "Mystery Snail", f_count: "5" })).startsWith("✅ Logged:"), "an uncounted row is fine: " + h.last());
    assert.ok((await tryLog("loss", { f_what_sel: "Neon Tetra", f_count: "9" })).startsWith("✅ Logged:"), h.last()); assert.strictEqual(h.count("a", "Neon Tetra"), 0);
    await h.close();
    // header Sale
    h.$("saleopen").click(); await tick(); h.set("sprice", "5"); h.calls.length = 0; h.$("ssave").click(); await tick(40);
    assert.strictEqual(h.last(), "⚠️ Say What You Sold"); assert.ok(h.$("ssave"), "still open"); assert.strictEqual(h.calls.length, 0);
    h.set("swhat", "Moss"); h.set("sqty", "0"); h.$("ssave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ How Many Must Be At Least 1");
    h.set("sfor", "a", "change"); await tick(); h.set("swhat_sel", "Cory", "change"); await tick(); h.set("sqty", "5"); h.set("sprice", "5"); h.$("ssave").click(); await tick(40);
    assert.strictEqual(h.last(), "⚠️ Only 4 Cory In Alpha"); assert.strictEqual(h.calls.length, 0);
    h.set("sqty", "4"); h.$("ssave").click(); await tick(80); assert.ok(h.last().startsWith("✅ Logged:"), h.last()); assert.strictEqual(h.count("a", "Cory"), 0);
  }

  // ================= J. numbers and dates =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    const { readNum, readDate, addDays, todayStr } = h.w.ARC;
    const eq = (a, b) => assert.deepStrictEqual(P(J(a)), b);
    eq(readNum("1,250", "count", "Count"), { v: 1250 }); eq(readNum("1,000", "count", "Count"), { v: 1000 }); eq(readNum("100,000", "count", "Count"), { v: 100000 });
    eq(readNum("$1,250.50", "money", "Price"), { v: 1250.5 }); eq(readNum("1,234.50", "money", "Price"), { v: 1234.5 }); eq(readNum("1,000,000", "money", "Price"), { v: 1000000 });
    eq(readNum("12.0", "count", "Count"), { v: 12 }); eq(readNum("12.00", "days", "Days"), { v: 12 }); eq(readNum("12.5", "count", "Count"), { err: "⚠️ Count Must Be A Whole Number" });
    eq(readNum("25%", "pct", "Percent"), { v: 25 }); eq(readNum("25 %", "pct", "Percent"), { v: 25 }); eq(readNum("25%", "count", "Count"), { err: "⚠️ Count Must Be A Whole Number" });
    // any comma that isn't before exactly three digits: refused, the same rule in every app (D9, test3174)
    for (const bad of ["12,34,567", ",100", "7,2", "1,25"]) eq(readNum(bad, "money", "Price"), { err: "⚠️ Use A Period For Decimals (3.5)" });
    eq(readNum("5.", "count", "Count"), { err: "⚠️ Count Must Be A Whole Number" });
    const today = todayStr();
    eq(readDate("1950-06-01", { label: "Start Date", min: "1900-01-01" }), { v: "1950-06-01" });
    eq(readDate("1899-12-31", { label: "Start Date", min: "1900-01-01" }), { err: "⚠️ That Start Date Is Before 1900" });
    eq(readDate(addDays(today, 400), { label: "Start Date", max: addDays(today, 730) }), { v: addDays(today, 400) });
    eq(readDate(addDays(today, 731), { label: "Start Date", max: addDays(today, 730) }), { err: "⚠️ That Start Date Is Too Far Ahead" });
    eq(readDate("1989-12-31"), { err: "⚠️ That Date Is Before 1990" });
    // Purchase with a thousands comma
    h.$("buyopen").click(); await tick(); h.set("bcat", "Equipment", "change"); await tick(); h.set("bwhat", "Chiller"); h.set("bprice", "$1,250.50"); h.$("bsave").click(); await tick(80);
    assert.ok(h.last().startsWith("✅ Logged:"), h.last()); assert.strictEqual(h.logs().find((l) => l.what === "Chiller").price, 1250.5);
    // tank start dates: planned up to 2 years ahead, from 1900 on
    await h.open("Beta"); h.$("editbtn").click(); await tick();
    h.set("ed_started", addDays(today, 365)); h.$("edsave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ That Start Date Is In The Future");
    h.$("ed_planned").checked = true; h.$("edsave").click(); await tick(80); assert.strictEqual(h.last(), "✅ Saved Beta"); assert.strictEqual(h.tank("b").started, addDays(today, 365));
    h.$("editbtn").click(); await tick(); h.set("ed_started", addDays(today, 800)); h.$("edsave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ That Start Date Is Too Far Ahead");
    h.set("ed_started", "1899-01-01"); h.$("edsave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ That Start Date Is Before 1900");
    h.set("ed_started", "1975-04-01"); h.$("ed_planned").checked = false; h.$("edsave").click(); await tick(80); assert.strictEqual(h.last(), "✅ Saved Beta"); assert.strictEqual(h.tank("b").started, "1975-04-01");
    // water rows: no negative Min / Max; counts with commas and "12.0"
    h.$("editbtn").click(); await tick();
    h.R.querySelector("[data-addrow='wp']").click(); const wr = h.R.querySelector("#rows_wp .erow:last-child"); wr.querySelector(".r-k").value = "ph"; wr.querySelector(".r-lo").value = "-1";
    h.$("edsave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ Min For pH Must Be 0 To 14"); // (R6: the kit's range, never "Can't Be Below 0")
    wr.querySelector(".r-lo").value = "6.5"; wr.querySelector(".r-hi").value = "-7"; h.$("edsave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ Max For pH Must Be 0 To 14");
    wr.querySelector(".r-hi").value = "7.5"; h.R.querySelector("#rows_ls .r-count").value = "1,000"; h.set("ed_wcDays", "12.0"); h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.last(), "✅ Saved Beta · Count Logged"); assert.strictEqual(h.count("b", "Green Neon Tetra"), 1000);
    { const c = h.logs().find((l) => l.type === "count" && l.what === "Green Neon Tetra"); assert.ok(c && c.count === 1000 && /Changed in Edit Tank/.test(c.note), "a count changed by hand is logged as a Count"); } assert.strictEqual(h.tank("b").wcDays, 12);
    assert.deepStrictEqual(h.tank("b").waterParams, [{ k: "ph", lo: 6.5, hi: 7.5 }]);
    await h.close();
    h.$("rackwc").click(); await tick(); h.set("rwc_pct", "25%"); h.$("rwcsave").click(); await tick(80); assert.ok(h.last().startsWith("✅"), h.last()); assert.strictEqual(h.logs().find((l) => l.type === "wc").pct, 25);
  }

  // ================= K. water test values a kit can't give =================
  {
    const h = await boot({ tanks: [rec("Alpha", { id: "a", name: "Alpha", group: "Fish", livestock: [], waterParams: [{ k: "temp" }, { k: "ph" }, { k: "tds" }, { k: "gh" }, { k: "c_copper", name: "Copper", unit: "ppm" }] })], log: [lg("old", { tankId: "a", type: "test", p_ph: 20 }, 1)] });
    await h.open("Alpha");
    const test = async (vals) => { h.set("ev", "test", "change"); await tick(); for (const [k, v] of Object.entries(vals)) h.set(`f_p_${k}`, v); h.calls.length = 0; h.$("logbtn").click(); await tick(60); return h.last(); };
    assert.strictEqual(await test({ ph: "70" }), "⚠️ pH 70 Is Not Possible (0 To 14)"); assert.strictEqual(h.calls.length, 0);
    assert.strictEqual(await test({ ph: "", temp: "500" }), "⚠️ Temp 500 Is Not Possible (32 To 120)");
    assert.strictEqual(await test({ temp: "20" }), "⚠️ Temp 20 Is Not Possible (32 To 120)");
    assert.strictEqual(await test({ temp: "", gh: "51" }), "⚠️ GH 51 Is Not Possible (0 To 50)");
    assert.strictEqual(await test({ gh: "", tds: "6000" }), "⚠️ TDS 6000 Is Not Possible (0 To 5,000)");
    assert.strictEqual(await test({ tds: "", c_copper: "200000" }), "⚠️ Copper 200000 Is Not Possible (0 To 100,000)");
    assert.ok((await test({ c_copper: "", tds: "1,200", ph: "7.2" })).startsWith("✅ Logged:"), h.last());
    const t = h.logs().find((l) => l.p_tds != null); assert.strictEqual(t.p_tds, 1200); assert.strictEqual(t.p_ph, 7.2);
    // Edit Entry: the same ranges for a changed value; an old value out of range can still have its note edited
    const editOf = async (id) => { [...h.R.querySelectorAll("#ov .logline")].find((x) => x.querySelector(`[data-editlog]`) && h.card._items("todo.fish_log").find((i) => i.uid === x.querySelector("[data-editlog]").dataset.editlog && P(i.description).id === id)).querySelector("[data-editlog]").click(); await tick(); };
    await editOf(t.id); h.set("le_p_ph", "15"); h.$("lesave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ pH 15 Is Not Possible (0 To 14)"); h.$("lecancel").click(); await tick();
    await editOf("old"); h.set("le_note", "odd kit"); h.$("lesave").click(); await tick(60); assert.ok(h.last().startsWith("✅ Saved:"), h.last()); assert.strictEqual(h.logs().find((l) => l.id === "old").p_ph, 20);
  }

  // ================= L. custom water values with names in any script =================
  {
    const h = await boot({ tanks: [rec("Alpha", { id: "a", name: "Alpha", group: "Fish", livestock: [], waterParams: [{ k: "c_copper", name: "Copper", unit: "ppm" }] })] });
    await h.open("Alpha"); h.$("editbtn").click(); await tick();
    for (const name of ["硬度", "Соль", "Iron"]) {
      h.R.querySelector("[data-addrow='wp']").click(); const r = h.R.querySelector("#rows_wp .erow:last-child");
      r.querySelector(".r-k").value = "custom"; r.querySelector(".r-cname").value = name;
    }
    h.$("edsave").click(); await tick(80); assert.strictEqual(h.last(), "✅ Saved Alpha");
    const wp = h.tank("a").waterParams, keys = wp.map((p) => p.k);
    assert.strictEqual(new Set(keys).size, 4, J(keys)); assert.strictEqual(keys[0], "c_copper", "a Latin name keeps its key"); assert.strictEqual(keys[3], "c_iron");
    assert.ok(/^c_x[0-9a-z]+$/.test(keys[1]) && /^c_x[0-9a-z]+$/.test(keys[2]), J(keys));
    // the key is the same on the next save (past results stay with their value)
    h.$("editbtn").click(); await tick(); h.set("ed_volume", "10"); h.$("edsave").click(); await tick(80); assert.deepStrictEqual(h.tank("a").waterParams.map((p) => p.k), keys);
  }

  // ================= M. wording =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    h.$("saleopen").click(); await tick(); h.set("swhat", "Moss"); h.set("sprice", "12.5"); h.$("ssave").click(); await tick(80);
    assert.ok(h.last().includes("$12.50") && !/\$12\.5(?!0)/.test(h.last()), h.last());
    h.$("saleopen").click(); await tick(); h.set("swhat", "Moss 2"); h.set("sprice", "12"); h.$("ssave").click(); await tick(80); assert.ok(/\$12(?![.\d])/.test(h.last()), h.last());
    h.$("saleopen").click(); await tick(); h.set("swhat", "Moss 3"); h.set("sprice", "0.5"); h.$("ssave").click(); await tick(80); assert.ok(h.last().includes("$0.50"), h.last());
    // Edit Entry summary
    [...h.R.querySelectorAll(".logline")].find((x) => x.textContent.includes("Moss 2")).querySelector("[data-editlog]").click(); await tick();
    h.set("le_price", "7.5"); h.$("lesave").click(); await tick(60); assert.ok(/^✅ Saved: .*\$7\.50$/.test(h.last()), h.last());
    // Edit Supply with nothing changed
    [...h.R.querySelectorAll("[data-supopen]")].find((b) => b.textContent.includes("Prime")).click(); await tick(); h.svc.length = 0;
    h.$("spsave").click(); await tick(40); assert.strictEqual(h.last(), "No Changes"); assert.strictEqual(h.svc.length, 0); assert.strictEqual(h.$("spsave"), null);
    // supply names: runs of spaces don't make a new one
    h.$("supadd").click(); await tick(); h.set("sp_name", "Filter   floss"); h.$("spsave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ Filter   floss is already in Supplies"); await h.close(); await h.close();
    // tank editor: no Founders box, keypad, preset None, gear 0 = no schedule, gear days with no name
    await h.open("Alpha"); h.$("editbtn").click(); await tick();
    assert.ok(!h.$("ed_founders"), "no Founders box (the livestock rows already hold the starting animals)"); assert.strictEqual(h.$("ed_wcDays").getAttribute("inputmode"), "numeric");
    h.set("ed_waterPreset", "tropical", "change"); const nRows = h.R.querySelectorAll("#rows_wp .erow").length; assert.ok(nRows > 3);
    h.set("ed_waterPreset", "", "change"); assert.strictEqual(h.last(), "Preset Cleared, Rows Kept"); assert.strictEqual(h.R.querySelectorAll("#rows_wp .erow").length, nRows);
    h.R.querySelector("[data-addrow='gear']").click(); const gr = h.R.querySelector("#rows_gear .erow:last-child"); gr.querySelector(".r-every").value = "30";
    h.$("edsave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ An Equipment Row Has Days But No Name");
    gr.remove(); h.R.querySelector("#rows_gear .erow .r-every").value = "0"; h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.last(), "✅ Saved Alpha", "the tank toast has no field names");
    assert.strictEqual(h.tank("a").equipmentList.find((g) => g.name === "FX4").every, 0, "0 = no schedule");
    assert.ok(h.R.querySelector("[data-gear='FX4']"), "no schedule: its button stays (test121), no Due line"); assert.ok(h.$("ov").textContent.includes("No Schedule"));
    h.$("editbtn").click(); await tick(); assert.strictEqual(h.R.querySelector("#rows_gear .erow .r-every").value, "0", "shown as 0 again");
    h.calls.length = 0; h.$("edsave").click(); await tick(40); assert.strictEqual(h.last(), "No Changes"); assert.strictEqual(h.calls.length, 0);
    // Edit Entry refusals are Title Case
    h.set("ev", "wc", "change"); await tick(); h.set("f_pct", "20"); h.$("logbtn").click(); await tick(80);
    h.R.querySelector("#ov [data-editlog]").click(); await tick(); h.set("le_pct", ""); h.$("lesave").click(); await tick(40); assert.strictEqual(h.last(), "⚠️ Percent Can't Be Empty");
  }

  // ================= N. Delete from Recent says what it didn't do =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    h.$("buyopen").click(); await tick(); h.set("bcat", "Meds / Water", "change"); await tick(); h.set("bwhat", "Prime"); h.set("bprice", "9"); h.set("bqty", "1");
    assert.ok(h.$("bsup").checked, "Add to Supplies ticked"); h.$("bsave").click(); await tick(80); assert.strictEqual(h.sup("prime").qty, 2);
    const del2 = async (sel) => { const b = () => [...h.R.querySelectorAll(sel)].find((x) => x.closest(".logline").textContent.includes("Prime")); b().click(); await tick(); b().click(); await tick(80); };
    await del2("[data-del]");
    assert.ok(/^🗑️ Deleted: .* · Supplies Not Changed$/.test(h.last()), h.last()); assert.strictEqual(h.sup("prime").qty, 2, "only Undo lowers it");
    await h.open("Alpha"); h.$("movebtn").click(); await tick(); h.set("mv_dest", "b", "change"); h.set("mv_what", "Cory", "change"); h.set("mv_count", "1"); h.$("mvsave").click(); await tick(100);
    assert.ok(h.last().startsWith("✅ Moved"), h.last());
    const b = () => h.R.querySelector("#ov [data-del]"); b().click(); await tick(); b().click(); await tick(80);
    assert.strictEqual(h.last(), "🗑️ Deleted The Move: 1 Cory Back In Alpha", h.last());
    assert.strictEqual(h.R.querySelectorAll("#ov [data-del]").length, 0, "both halves are gone from Recent");
  }

  // ================= O. Undo / Delete when the script kept the tank as it is =================
  {
    const h = await boot({ tanks: TANKS() });
    const sc = h.card._script.bind(h.card); h.card._script = async (svc, d) => { const r = await sc(svc, d); if (svc === "fish_log_remove" && r.ok) r.kept = "Count Kept: Recounted Since"; return r; };
    await h.open("Alpha");
    h.set("ev", "loss", "change"); await tick(); h.set("f_what_sel", "Cory", "change"); await tick(); h.set("f_count", "1"); h.$("logbtn").click(); await tick(80);
    await h.lastToast().action.action(); await tick(80);
    assert.ok(/^↩️ Undone: .* · Count Kept: Recounted Since$/.test(h.last()), h.last()); assert.ok(!h.last().includes("Put Back"));
    h.set("ev", "loss", "change"); await tick(); h.set("f_what_sel", "Cory", "change"); await tick(); h.set("f_count", "1"); h.set("fnote", "x"); h.$("logbtn").click(); await tick(80);
    h.R.querySelector("#ov [data-del]").click(); await tick(); h.R.querySelector("#ov [data-del]").click(); await tick(80);
    assert.ok(/^🗑️ Deleted: .* · Count Kept: Recounted Since$/.test(h.last()), h.last());
    // without kept: as before
    h.card._script = sc;
    h.set("ev", "loss", "change"); await tick(); h.set("f_what_sel", "Cory", "change"); await tick(); h.set("f_count", "1"); h.set("fnote", "y"); h.$("logbtn").click(); await tick(80);
    await h.lastToast().action.action(); await tick(80); assert.ok(h.last().endsWith(" · Tank Put Back"), h.last());
  }

  console.log("test51 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
