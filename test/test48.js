// Card handlers that affect saved data: undo / delete put the tank back, Move in one save (with a safe fallback for
// a Home Assistant without the newer scripts), one action per tap burst, forms keep what was typed, one toast per action.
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
      sendMessagePromise: async (m) => {
        h.calls.push({ service: m.service, data: m.service_data });
        // (several calls saved as one fish_batch: a failing call inside it fails alone, as it does one at a time)
        if (h.failScript && m.service === "fish_batch") {
          const calls = m.service_data.calls, bad = calls.map((c) => !!h.failScript(c.service, c.data)), rest = calls.filter((c, i) => !bad[i]);
          const r = rest.length ? await local.hass.connection.sendMessagePromise({ ...m, service_data: { ...m.service_data, calls: rest } }) : { response: { ok: false, results: [] } };
          const got = (r.response && r.response.results) || []; let k = 0;
          const results = calls.map((c, i) => (bad[i] ? { ok: false, error: "boom" } : got[k++]));
          return { ...r, response: { ...(r.response || {}), ok: results.some((x) => x && x.ok), results } };
        }
        return h.failScript && h.failScript(m.service, m.service_data) ? { response: { ok: false, error: "boom" } } : local.hass.connection.sendMessagePromise(m);
      },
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
  rec("Alpha", { id: "a", name: "Alpha", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 9 }, { name: "Cory", count: 4 }], equipmentList: [{ name: "FX4", kind: "canister", every: 60 }], food: "Flakes", doses: [{ what: "Easy Green", amount: 2, unit: "mL" }] }),
  rec("Beta", { id: "b", name: "Beta", group: "Fish", wcDays: 7, livestock: [{ name: "Green Neon Tetra", count: 6 }] }),
  rec("Gamma", { id: "g", name: "Gamma", group: "Fish", wcDays: 7, livestock: [{ name: "neon tetra ", count: 2 }] }),
  rec("Reds", { id: "r", name: "Reds", group: "Shrimp", wcDays: 7, livestock: [{ name: "Cherry Shrimp", count: 40 }] }),
  rec("Blues", { id: "bl", name: "Blues", group: "Shrimp", wcDays: 7, livestock: [{ name: "Blue Dream", count: 20 }] }),
];
const SUPS = () => [rec("Prime", { id: "prime", qty: 1, unit: "bottles" }), rec("Pellets", { id: "pel", qty: 3, unit: "jars" })];

(async () => {
  // ================= A. Undo / Delete of a log entry puts the tank back (script.fish_log_remove) =================
  {
    const h = await boot({ tanks: TANKS() });
    await h.open("Alpha");
    h.set("ev", "loss", "change"); await tick(); h.set("f_what_sel", "Neon Tetra", "change"); await tick(); h.set("f_count", "5"); h.$("logbtn").click(); await tick(80);
    assert.strictEqual(h.count("a", "Neon Tetra"), 4);
    const undo = h.lastToast(); assert.ok(undo.action && undo.message.startsWith("✅ Logged:"), undo.message);
    h.calls.length = 0; h.svc.length = 0;
    await undo.action.action(); await tick();
    assert.deepStrictEqual(h.calls.map((c) => c.service), ["fish_log_remove"], "Undo goes through the script, not a plain remove");
    assert.strictEqual(h.svc.length, 0, "no plain todo call");
    assert.strictEqual(h.count("a", "Neon Tetra"), 9, "Undo put the count back");
    assert.ok(/^↩️ Undone: .* · Loss · Neon Tetra · 5 · Tank Put Back$/.test(h.last()), h.last());
    assert.strictEqual(h.logs().length, 0); assert.strictEqual(h.st.lists.deleted.length, 1, "the deletion record is written");
    // Delete from Recent: a new kind added by the entry goes away with it
    h.set("ev", "added", "change"); await tick(); h.set("f_what_sel", "__other__", "change"); await tick(); h.set("f_what", "Otocinclus"); h.set("f_count", "3"); h.$("logbtn").click(); await tick(80);
    assert.strictEqual(h.count("a", "Otocinclus"), 3);
    h.R.querySelector("#ov [data-del]").click(); await tick(); h.R.querySelector("#ov [data-del]").click(); await tick(80);
    assert.strictEqual(h.count("a", "Otocinclus"), undefined, "the row the entry made is gone");
    assert.ok(/^🗑️ Deleted: .* · Added · Otocinclus · 3 · Tank Put Back$/.test(h.last()), h.last());
    // an entry that changed nothing on the tank: no "Tank Put Back"
    h.set("ev", "note", "change"); await tick(); h.set("fnote", "Looks fine"); h.$("logbtn").click(); await tick(80);
    h.R.querySelector("#ov [data-del]").click(); await tick();
    const del = h.R.querySelector("#ov [data-del]"); del.click(); del.click(); del.click(); await tick(80); // extra taps do nothing
    assert.ok(/^🗑️ Deleted: /.test(h.last()) && !h.last().includes("Tank Put Back"), h.last());
    assert.strictEqual(h.logs().length, 0);
  }
  // fallback: a Home Assistant without script.fish_log_remove keeps the old remove + marker path
  {
    const h = await boot({ tanks: TANKS() }, { without: ["fish_log_remove", "fish_move"] });
    assert.strictEqual(h.card._hasScript("fish_log_remove"), false); assert.strictEqual(h.card._hasScript("fish_log"), true);
    await h.open("Alpha");
    h.R.querySelector("[data-wc='10']").click(); await tick(80);
    const undo = h.lastToast(); h.calls.length = 0; h.svc.length = 0;
    await undo.action.action(); await tick();
    assert.strictEqual(h.calls.length, 0, "no script call"); assert.deepStrictEqual(h.svc.map((x) => x.s), ["remove_item", "add_item"], "remove, then the marker");
    assert.ok(/^↩️ Undone: /.test(h.last()) && !h.last().includes("Tank Put Back"), h.last());
    assert.strictEqual(h.st.lists.deleted.length, 1);
    // a marker that fails to save: the warning stays, it isn't replaced by "Deleted"
    h.R.querySelector("[data-wc='30']").click(); await tick(80);
    h.failSvc = (s, x) => s === "add_item" && x.entity_id === "todo.fish_deleted";
    h.R.querySelector("#ov [data-del]").click(); await tick(); h.R.querySelector("#ov [data-del]").click(); await tick(80);
    assert.ok(/^⚠️ Deleted, But The Change Didn't Save For Syncing/.test(h.last()), h.last());
    h.R.querySelector("[data-wc='50']").click(); await tick(80);
    await h.lastToast().action.action(); await tick();
    assert.ok(/^⚠️ Deleted, But The Change Didn't Save For Syncing/.test(h.last()), `Undo keeps the warning too: ${h.last()}`);
    h.failSvc = null;
  }

  // ================= B. Edit Entry =================
  {
    const h = await boot({ tanks: TANKS(), log: [rec("old · Alpha · Loss · Cory · 1", { id: "e1", tankId: "a", type: "loss", what: "Cory", count: 1, date: "2026-01-05", sortKey: 5 })] });
    await h.open("Alpha");
    const edit = async () => { h.R.querySelector("#ov [data-editlog]").click(); await tick(); };
    // nothing changed: says so and closes
    await edit(); h.svc.length = 0; h.$("lesave").click(); await tick();
    assert.strictEqual(h.last(), "No Changes"); assert.strictEqual(h.$("lesave"), null, "the form closed"); assert.strictEqual(h.svc.length, 0);
    // the count can't be cleared, nor the date
    await edit(); h.set("le_count", ""); h.$("lesave").click(); await tick();
    assert.ok(/^⚠️ Count Can't Be Empty$/.test(h.last()), h.last()); assert.ok(h.$("lesave"), "still open"); assert.strictEqual(h.logs()[0].count, 1);
    h.set("le_count", "1"); h.set("le_date", ""); h.$("lesave").click(); await tick(); assert.strictEqual(h.last(), "⚠️ Pick A Date"); assert.ok(h.$("lesave"));
    h.set("le_date", "2026-01-05");
    // changing the count is saved through fish_edit (the tank is recounted from the log)
    h.set("le_count", "3"); h.$("lesave").click(); await tick(80);
    assert.strictEqual(h.logs()[0].count, 3); assert.strictEqual(h.count("a", "Cory"), 2);
    assert.ok(/^✅ Saved: .* · Cory · 3/.test(h.last()) && !h.last().includes("Not Changed"), h.last());
    // changing only the note: no such remark
    await edit(); h.set("le_note", "found late"); h.$("lesave").click(); await tick(80);
    assert.ok(/^✅ Saved: /.test(h.last()) && !h.last().includes("Tank Count"), h.last());
    // changing the type of a livestock entry recounts too
    await edit(); h.set("le_type", "sale", "change"); h.$("lesave").click(); await tick(80);
    assert.ok(/^✅ Saved: /.test(h.last()) && !h.last().includes("Not Changed"), h.last());
    // tank editor: Save with nothing changed
    h.$("editbtn").click(); await tick(); h.calls.length = 0; h.$("edsave").click(); await tick();
    assert.strictEqual(h.last(), "No Changes"); assert.strictEqual(h.$("edsave"), null); assert.strictEqual(h.calls.length, 0);
  }

  // ================= C. Move Livestock: one save with script.fish_move =================
  {
    const h = await boot({ tanks: TANKS() });
    const move = async (dest, what, n, taps = 1) => { h.$("movebtn").click(); await tick(); h.$("mv_dest").value = dest; h.$("mv_what").value = what; h.$("mv_count").value = n; h.calls.length = 0; for (let i = 0; i < taps; i++) h.$("mvsave")?.click(); await tick(100); };
    await h.open("Alpha");
    await move("b", "Neon Tetra", "10");
    assert.strictEqual(h.last(), "⚠️ Only 9 Neon Tetra In Alpha"); assert.strictEqual(h.calls.length, 0); assert.ok(h.$("mvsave"), "the form stays open");
    await h.close(); await h.open("Alpha");
    await move("b", "Neon Tetra", "3", 3); // three taps: one move
    assert.deepStrictEqual(h.calls.map((c) => c.service), ["fish_move"]);
    assert.strictEqual(J(h.calls[0].data), J({ from: "a", to: "b", what: "Neon Tetra", count: 3 }));
    assert.strictEqual(h.count("a", "Neon Tetra"), 6);
    assert.strictEqual(h.count("b", "Green Neon Tetra"), 6, "a different animal with a similar name is untouched");
    assert.strictEqual(h.count("b", "Neon Tetra"), 3, "it got its own row");
    assert.strictEqual(h.logs().length, 2);
    const t = h.lastToast(); assert.strictEqual(t.message, "✅ Moved 3 Neon Tetra To Beta"); assert.ok(t.action, "with Undo");
    assert.strictEqual(h.$("mvsave"), null, "the form closed");
    await t.action.action(); await tick();
    assert.strictEqual(h.count("a", "Neon Tetra"), 9); assert.strictEqual(h.count("b", "Neon Tetra"), undefined); assert.strictEqual(h.logs().length, 0);
    assert.strictEqual(h.last(), "↩️ Undone: 2 entries · Tanks Put Back");
    // a refused move says nothing moved and keeps the form
    h.failScript = (s) => s === "fish_move";
    await move("b", "Cory", "1");
    assert.strictEqual(h.last(), "⚠️ Nothing Moved: boom"); assert.ok(h.$("mvsave") && !h.$("mvsave").disabled, "form open, Save usable again"); assert.strictEqual(h.count("a", "Cory"), 4);
  }
  // fallback: no fish_move (Home Assistant): two fish_log calls, made safe
  {
    const h = await boot({ tanks: TANKS() }, { without: ["fish_move"] });
    const move = async (dest, what, n, taps = 1) => { h.$("movebtn").click(); await tick(); h.$("mv_dest").value = dest; h.$("mv_what").value = what; h.$("mv_count").value = n; h.calls.length = 0; for (let i = 0; i < taps; i++) h.$("mvsave")?.click(); await tick(120); };
    await h.open("Alpha");
    await move("b", "Neon Tetra", "500");
    assert.strictEqual(h.last(), "⚠️ Only 9 Neon Tetra In Alpha"); assert.strictEqual(h.calls.length, 0);
    await h.close(); await h.open("Alpha");
    await move("b", "Neon Tetra", "3", 2); // double tap
    assert.strictEqual(J(h.calls.map((c) => c.data)), J([
      { tank: "a", type: "loss", what: "Neon Tetra", count: 3, note: "Moved to Beta", extra: { move: "out", moveTank: "b" } },
      { tank: "b", type: "added", what: "Neon Tetra", count: 3, note: "Moved from Alpha", extra: { move: "in", moveTank: "a" }, as_new: true },
    ]), "moved once; the destination has no row with exactly this name, so a new one");
    assert.strictEqual(h.count("a", "Neon Tetra"), 6); assert.strictEqual(h.count("b", "Green Neon Tetra"), 6); assert.strictEqual(h.count("b", "Neon Tetra"), 3);
    assert.strictEqual(h.last(), "✅ Moved 3 Neon Tetra To Beta"); assert.ok(h.lastToast().action);
    // the same name written with other capitals / outer spaces is the same row
    await move("g", "Neon Tetra", "2");
    assert.strictEqual(h.calls[1].data.as_new, undefined); assert.strictEqual(h.count("g", "neon tetra "), 4); assert.strictEqual(h.tank("g").livestock.length, 1);
    // the second call fails: the first is taken back with fish_log_remove and nothing moved
    h.failScript = (s, d) => s === "fish_log" && d.type === "added";
    const before = h.logs().length;
    await move("b", "Cory", "2");
    assert.deepStrictEqual(h.calls.map((c) => c.service), ["fish_log", "fish_log", "fish_log_remove"]);
    assert.strictEqual(h.count("a", "Cory"), 4, "the source count is back"); assert.strictEqual(h.logs().length, before, "no entry left behind");
    assert.strictEqual(h.last(), "⚠️ Nothing Moved: boom"); assert.ok(h.$("mvsave"), "the form stays open");
    h.failScript = null;
  }

  // ================= D. Money popup: editing an entry that is also listed on the main page =================
  {
    const h = await boot({ tanks: TANKS(), log: [rec("2026-12-01 · General · Expense · Net · $4", { id: "x1", tankId: null, type: "expense", what: "Net", price: 4, cat: "Equipment", date: `${new Date().getFullYear()}-01-02`, sortKey: 9 })] });
    assert.ok(h.R.querySelector("ha-card [data-editlog]"), "the entry is on the main page too");
    h.$("moneyopen").click(); await tick();
    h.R.querySelector('[data-mper="thisYear"]').click(); await tick(); h.R.querySelector('[data-mtab="buys"]').click(); await tick();
    h.R.querySelector("#ov [data-mentry]").click(); await tick(); h.$("mentryedit").click(); await tick();
    assert.strictEqual(h.R.querySelectorAll("#lesave").length, 1, "one edit form"); assert.ok(h.R.querySelector("#ov #lesave"), "and it is the one in the popup");
    h.$("lecancel").click(); await tick(); assert.strictEqual(h.$("lesave"), null, "Cancel works");
    h.R.querySelector("#ov [data-mentry]").click(); await tick(); h.$("mentryedit").click(); await tick();
    h.set("le_price", "6.5"); h.$("lesave").click(); await tick(80);
    assert.strictEqual(h.logs()[0].price, 6.5, "Save works"); assert.ok(/^✅ Saved: .*\$6\.50$/.test(h.last()), h.last());
    assert.ok(h.logs()[0].updated > 1, "stamped");
    // from the main page it still works
    await h.close(); h.R.querySelector("ha-card [data-editlog]").click(); await tick();
    h.set("le_what", "Fine Net"); h.$("lesave").click(); await tick(80); assert.strictEqual(h.logs()[0].what, "Fine Net");
  }

  // ================= E. Double taps act once; supply taps all count =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    const n = () => h.logs().length;
    const twice = async (sel) => { const el = h.R.querySelector(sel); assert.ok(el, sel); const was = n(); el.click(); el.click(); h.R.querySelector(sel)?.click(); await tick(120); return n() - was; };
    await h.open("Alpha");
    assert.strictEqual(await twice("[data-wc='10']"), 1, "quick water change");
    assert.strictEqual(await twice("[data-feed]"), 1, "Fed");
    assert.strictEqual(await twice("[data-dose='0']"), 1, "dose button");
    assert.strictEqual(await twice("[data-gear]"), 1, "Cleaned");
    assert.strictEqual(await twice("[data-ft='trim']"), 1, "Trim");
    h.set("ev", "note", "change"); await tick(); h.set("fnote", "hello");
    assert.strictEqual(await twice("#logbtn"), 1, "Log"); assert.ok(!h.logs().some((l) => l.type === "note" && !l.note), "no blank second entry");
    h.set("ev", "molt", "change"); await tick(); h.set("f_what_sel", "__other__", "change"); await tick(); h.set("f_what", "Pluto"); h.$("logbtn").click(); await tick(80);
    assert.strictEqual(await twice("[data-molt='Pluto']"), 1, "molt button");
    await h.close();
    // rack water change: each shrimp tank once
    h.$("rackwc").click(); await tick();
    assert.strictEqual(await twice("#rwcsave"), 2, "two shrimp tanks, one entry each");
    assert.strictEqual(h.last(), "✅ Water Change Logged For 2 Tanks");
    // Add Tank
    h.$("addtankbtn").click(); await tick(); h.set("ed_name", "Delta"); h.toasts.length = 0;
    h.$("edsave").click(); h.$("edsave").click(); await tick(120);
    assert.strictEqual(h.st.lists.tanks.filter((x) => x.summary === "Delta").length, 1); assert.deepStrictEqual(h.toasts.map((t) => t.message), ["✅ Added Delta"], "one toast, a success");
    // Sale and Purchase
    h.$("saleopen").click(); await tick(); h.set("sprice", "5"); h.set("swhat", "Moss");
    assert.strictEqual(await twice("#ssave"), 1, "Sale");
    h.$("buyopen").click(); await tick(); h.set("bcat", "Equipment", "change"); await tick(); h.set("bwhat", "Heater"); h.set("bprice", "20");
    assert.strictEqual(await twice("#bsave"), 1, "Purchase");
    // supplies + / −: five quick taps are five
    const inc = h.R.querySelector("[data-supinc='u-pel']"); for (let i = 0; i < 5; i++) inc.click();
    await tick(200); assert.strictEqual(h.sup("pel").qty, 8, "all five counted");
    const dec = h.R.querySelector("[data-supdec='u-prime']"); for (let i = 0; i < 3; i++) dec.click();
    await tick(150); assert.strictEqual(h.sup("prime").qty, 0); assert.ok(h.last().includes("already at 0"), h.last());
  }

  // ================= F. Redraws keep what was typed =================
  {
    const h = await boot({ tanks: TANKS(), log: [rec("old · Alpha · Note", { id: "n1", tankId: "a", type: "note", note: "first note", date: "2026-01-05", sortKey: 5 })] });
    await h.open("Alpha");
    h.set("ev", "dose", "change"); await tick(); h.set("f_unit", "drops", "change"); h.set("f_what", "Iron");
    h.card._render(); assert.strictEqual(h.$("f_unit").value, "drops", "unit kept across a redraw"); assert.strictEqual(h.$("f_what").value, "Iron");
    h.set("ev", "feed", "change"); await tick(); assert.strictEqual(h.$("f_unit").value, "", "a different kind of entry starts fresh");
    h.set("ev", "expense", "change"); await tick(); h.set("f_cat", "Food", "change"); h.card._render(); assert.strictEqual(h.$("f_cat").value, "Food", "category kept");
    h.set("ev", "sale", "change"); await tick(); assert.strictEqual(h.$("f_cat").value, "Fish", "back to the default for a Sale");
    // the unit that was picked is the unit that is saved
    h.set("ev", "dose", "change"); await tick(); h.set("f_what", "Iron"); h.set("f_amount", "3"); h.set("f_unit", "drops", "change"); h.$("logbtn").click(); await tick(80);
    assert.deepStrictEqual([h.logs().pop().amount, h.logs().pop().unit], [3, "drops"]);
    assert.strictEqual(h.$("f_unit").value, "", "and the form is cleared after a successful log"); assert.strictEqual(h.$("f_what").value, "");
    // logging while a Recent entry is open for editing leaves that edit form alone
    [...h.R.querySelectorAll("#ov [data-editlog]")].pop().click(); await tick();
    h.set("le_note", "first note, edited");
    h.R.querySelector("[data-wc='10']").click(); await tick(80);
    assert.strictEqual(h.$("le_note").value, "first note, edited", "typed edit kept through a quick log");
    h.set("ev", "note", "change"); await tick(); h.set("fnote", "second"); h.$("logbtn").click(); await tick(80);
    assert.strictEqual(h.$("le_note").value, "first note, edited", "and through Log"); assert.strictEqual(h.$("fnote").value, "", "the log form itself is cleared");
    assert.ok(h.$("le_date").value === "2026-01-05", "its date too");
    h.$("lesave").click(); await tick(80); assert.strictEqual(h.logs().find((l) => l.id === "n1").note, "first note, edited", "nothing was stripped");
    // Move form selects survive a redraw
    h.$("movebtn").click(); await tick(); h.$("mv_dest").value = "g"; h.$("mv_what").value = "Cory"; h.card._render();
    assert.deepStrictEqual([h.$("mv_dest").value, h.$("mv_what").value], ["g", "Cory"]);
    h.$("mvcancel").click(); await tick();
    // Edit opens at the top, not where the tank popup was scrolled to
    h.$("ov").scrollTop = 900; h.card._render(); assert.strictEqual(h.$("ov").scrollTop, 900, "a redraw of the same popup keeps the scroll");
    h.$("editbtn").click(); await tick(); assert.strictEqual(h.$("ov").scrollTop, 0, "Edit starts at the top");
    // a failed tank save keeps rows and tick boxes as typed
    h.R.querySelector("[data-addrow=ls]").click();
    const lsRows = () => [...h.R.querySelectorAll("#rows_ls .erow")].map((x) => [x.querySelector(".r-name").value, x.querySelector(".r-count").value]);
    const lastRow = [...h.R.querySelectorAll("#rows_ls .erow")].pop(); lastRow.querySelector(".r-name").value = "Otocinclus"; lastRow.querySelector(".r-count").value = "5";
    h.R.querySelector("[data-addrow=gear]").click(); const gearRow = [...h.R.querySelectorAll("#rows_gear .erow")].pop(); gearRow.querySelector(".r-name").value = "Sponge"; gearRow.querySelector(".r-kind").value = "sponge";
    h.R.querySelector("#ed_fast input[value=Sun]").checked = true; h.$("ed_planned").checked = true; h.set("ed_volume", "40");
    h.failScript = (s) => s === "fish_tank_update";
    h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.last(), "⚠️ Not Saved: boom");
    assert.deepStrictEqual(lsRows(), [["Neon Tetra", "9"], ["Cory", "4"], ["Otocinclus", "5"]], "livestock rows as typed");
    assert.deepStrictEqual([...h.R.querySelectorAll("#rows_gear .erow")].map((x) => [x.querySelector(".r-name").value, x.querySelector(".r-kind").value]), [["FX4", "canister"], ["Sponge", "sponge"]]);
    assert.ok(h.R.querySelector("#ed_fast input[value=Sun]").checked && h.$("ed_planned").checked, "tick boxes as typed"); assert.strictEqual(h.$("ed_volume").value, "40");
    assert.ok(!h.$("edsave").disabled, "Save is usable again");
    // rows still work (remove) and the retry saves what is on screen
    h.failScript = null; h.$("ed_planned").checked = false;
    h.$("edsave").click(); await tick(80);
    assert.ok(/^✅ Saved Alpha/.test(h.last()), h.last()); assert.strictEqual(h.count("a", "Otocinclus"), 5); assert.deepStrictEqual(h.tank("a").fastDays, ["Sun"]);
    // opening the editor again shows the saved data, not a stale copy
    h.$("editbtn").click(); await tick(); assert.strictEqual(lsRows().length, 3); h.$("edcancel").click(); await tick();
  }

  // ================= G. The log form's date =================
  {
    const h = await boot({ tanks: TANKS() });
    await h.open("Alpha");
    const today = h.today();
    assert.strictEqual(h.$("fdate").value, today);
    h.set("fdate", "2026-01-03", "change"); h.set("ev", "note", "change"); await tick(); h.set("fnote", "back-dated");
    assert.strictEqual(h.$("fdate").value, "2026-01-03", "a chosen date survives redraws");
    h.$("logbtn").click(); await tick(80);
    assert.strictEqual(h.logs().pop().date, "2026-01-03"); assert.strictEqual(h.$("fdate").value, today, "after a successful log the date is today again");
    // left open over midnight: a box still holding the old "today" moves to the new day; a chosen date stays
    h.shiftDays(1); const tomorrow = h.today(); assert.notStrictEqual(tomorrow, today);
    h.card._render(); assert.strictEqual(h.$("fdate").value, tomorrow, "the old today moved on");
    h.set("fdate", "2026-01-03", "change"); h.shiftDays(2); h.card._render(); assert.strictEqual(h.$("fdate").value, "2026-01-03", "a date the user chose is kept");
  }

  // ================= H. Purchase popup =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    const opts = () => [...h.$("bwhat_sel").options].map((o) => o.textContent);
    // nothing is pre-picked, and Save refuses until something is
    h.$("buyopen").click(); await tick(); h.set("bcat", "Fish", "change"); await tick(); h.set("bfor", "a", "change"); await tick();
    assert.deepStrictEqual(opts(), ["Choose…", "Neon Tetra", "Cory", "➕ New Kind"]); assert.strictEqual(h.$("bwhat_sel").value, "", "starts on Choose…");
    h.set("bqty", "2"); h.set("bprice", "10"); h.calls.length = 0; h.$("bsave").click(); await tick(80);
    assert.strictEqual(h.last(), "⚠️ Choose What You Bought"); assert.strictEqual(h.calls.length, 0, "nothing logged"); assert.strictEqual(h.count("a", "Neon Tetra"), 9);
    assert.strictEqual(h.$("bsup"), null, "Add to Supplies isn't offered for an animal going into a tank");
    h.set("bwhat_sel", "Cory", "change"); await tick(); h.$("bsave").click(); await tick(80);
    assert.strictEqual(h.count("a", "Cory"), 6); assert.ok(/^✅ Logged: /.test(h.last()), h.last());
    // a name typed first survives choosing the tank: it becomes the New Kind
    h.$("buyopen").click(); await tick(); h.set("bcat", "Fish", "change"); await tick();
    h.set("bwhat", "Congo Tetra"); h.set("bfor", "a", "change"); await tick();
    assert.strictEqual(h.$("bwhat_sel").value, "__other__"); assert.strictEqual(h.$("bwhat").value, "Congo Tetra", "typed name carried over");
    h.set("bqty", "6"); h.set("bprice", "30"); h.$("bsave").click(); await tick(80);
    assert.strictEqual(h.count("a", "Congo Tetra"), 6); assert.strictEqual(h.count("a", "Neon Tetra"), 9, "not logged against the first animal");
    // typed exactly like one of the tank's animals: that animal is picked
    h.$("buyopen").click(); await tick(); h.set("bcat", "Fish", "change"); await tick(); h.set("bwhat", "neon tetra"); h.set("bfor", "a", "change"); await tick();
    assert.strictEqual(h.$("bwhat_sel").value, "Neon Tetra"); assert.strictEqual(h.$("bwhat"), null);
    // a tank with no animals yet goes straight to New Kind
    await h.close();
  }

  // ================= I. One toast per action =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    const buy = async (what, qty, tick_) => { h.$("buyopen").click(); await tick(); h.set("bcat", "Meds / Water", "change"); await tick(); h.set("bwhat", what); if (qty) h.set("bqty", qty); h.set("bprice", "18"); if (tick_ != null) { h.$("bsup").checked = tick_; h.$("bsup").dispatchEvent(new h.w.Event("change")); } h.toasts.length = 0; h.$("bsave").click(); await tick(120); };
    // Purchase + Add to Supplies: one toast, with Undo
    h.$("buyopen").click(); await tick(); h.set("bwhat", "Seachem Prime 500 mL");
    assert.ok(h.$("bsup").checked && h.$("bsupname").textContent.includes("Prime"), "a matching name ticks the box");
    // once unticked by hand it stays unticked
    h.$("bsup").checked = false; h.$("bsup").dispatchEvent(new h.w.Event("change")); h.set("bwhat", "Seachem Prime 500 mL x2");
    assert.strictEqual(h.$("bsup").checked, false, "typing more doesn't tick it again"); assert.ok(h.$("bsupname").textContent.includes("Prime"), "the match is still shown");
    h.$("bsup").checked = true; h.$("bsup").dispatchEvent(new h.w.Event("change")); await h.close();
    await buy("Seachem Prime", "2");
    assert.strictEqual(h.toasts.length, 1, `one toast: ${J(h.toasts.map((t) => t.message))}`);
    assert.ok(/^✅ Logged: .* · Purchase · Seachem Prime · 2 · \$18 · Supplies \+2 \(Prime\)$/.test(h.last()), h.last()); assert.ok(h.lastToast().action, "with Undo");
    assert.strictEqual(h.sup("prime").qty, 3); assert.ok(h.sup("prime").updated > 1 && h.sup("prime").v === 1, "supply stamped");
    assert.strictEqual(h.$("ov"), null, "the form closed");
    // Undo takes the entry and the supply count back
    const undo = h.lastToast(); h.toasts.length = 0; await undo.action.action(); await tick();
    assert.strictEqual(h.logs().length, 0); assert.strictEqual(h.sup("prime").qty, 1, "supply lowered again");
    assert.strictEqual(h.toasts.length, 1); assert.ok(/^↩️ Undone: .* · Supplies −2$/.test(h.last()), h.last());
    // ... unless the amount was changed in the meantime
    await buy("Seachem Prime", "");
    assert.ok(h.last().endsWith(" · Supplies +1 (Prime)"), h.last()); assert.strictEqual(h.sup("prime").qty, 2);
    const undo2 = h.lastToast(); h.R.querySelector("[data-supinc='u-prime']").click(); await tick(80); assert.strictEqual(h.sup("prime").qty, 3);
    h.toasts.length = 0; await undo2.action.action(); await tick();
    assert.strictEqual(h.sup("prime").qty, 3, "left alone"); assert.ok(h.last().endsWith(" · Supplies Left As Is (Changed Since)"), h.last()); assert.strictEqual(h.logs().length, 0);
    // ticked by hand with no matching supply: still one toast, with Undo, saying so
    await buy("Net", "", true);
    assert.strictEqual(h.toasts.length, 1); assert.ok(/^✅ Logged: .* · ⚠️ Not added to Supplies: no supply matches "Net"$/.test(h.last()) && h.lastToast().action, h.last());
    // rack water change with a failure: one toast with both numbers, and Undo for the ones that were logged
    h.$("rackwc").click(); await tick(); h.failScript = (s, d) => s === "fish_log" && d.tank === "bl"; h.toasts.length = 0;
    h.$("rwcsave").click(); await tick(120);
    assert.strictEqual(h.toasts.length, 1); assert.strictEqual(h.last(), "✅ Water Change Logged For 1 Tank · ⚠️ 1 Failed: boom"); assert.ok(h.lastToast().action);
    h.failScript = () => true; h.$("rackwc").click(); await tick(); h.toasts.length = 0; h.$("rwcsave").click(); await tick(120);
    assert.deepStrictEqual(h.toasts.map((t) => t.message), ["⚠️ Not Saved: boom"]);
  }

  // ================= J. Everything from data is escaped =================
  {
    const evil = `<img src=x onerror="window.pwned=1">`;
    const tanks = TANKS();
    tanks[0] = rec("Alpha", { ...P(tanks[0].description), waterParams: [{ k: "c_cu", name: `Cu${evil}`, unit: `pp${evil}` }] });
    const h = await boot({ tanks, log: [rec("old · Alpha · Test", { id: "t1", tankId: "a", type: "test", p_c_cu: 0.1, [`p_x"><b id=inj>`]: 2, date: "2026-01-05", sortKey: 5 })] });
    await h.open("Alpha");
    h.R.querySelector("#ov [data-editlog]").click(); await tick();
    const form = h.R.querySelector(".logedit"); assert.ok(form, "edit form is open");
    assert.strictEqual(form.querySelector("img"), null, "no element made from a custom value's name or unit"); assert.strictEqual(h.R.getElementById("inj"), null, "nor from a stored key");
    assert.ok([...form.querySelectorAll("label")].some((l) => l.textContent.startsWith(`Cu${evil} (pp${evil})`)), "the name and unit show as text");
    assert.ok(h.$(`le_p_x"><b id=inj>`), "the odd key still has its box");
    h.set("le_p_c_cu", "0.2"); h.$("lesave").click(); await tick(80);
    assert.strictEqual(h.logs()[0].p_c_cu, 0.2); assert.strictEqual(h.w.pwned, undefined);
  }

  console.log("test48 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
