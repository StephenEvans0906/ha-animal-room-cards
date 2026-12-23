// Isopod Phase I1 (test250): discard guard, double-tap guard, Edit Bin never writes a stale count back, Money Edit blocked
// on old summary-only entries, Edit Entry per event (Event / Bin pickers, only that event's boxes, required fields),
// Add keeps its text when it fails, Unarchive keeps a bin tended this week tended, a bad bin record doesn't blank the page.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window;
// Tue Dec 8, 2026 noon Phoenix; the week started Mon Dec 7
const RealDate = w.Date, t0 = RealDate.now(), fixed = Date.parse("2026-12-08T19:00:00Z");
w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));

const J = JSON.stringify;
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
const last = () => toasts[toasts.length - 1] || "";

function mount(initial, handler) {
  const subs = {}, calls = [], services = [];
  const data = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_notes": [], ...initial };
  const push = (eid) => subs[eid] && subs[eid]({ items: data[eid] });
  const hass = {
    states: {},
    connection: {
      subscribeMessage: (cb, msg) => { subs[msg.entity_id] = cb; setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => { if (m.domain === "todo" && m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: (data[e] || []).map((x) => ({ ...x })) } } }; } calls.push(JSON.parse(J(m))); return handler ? handler(m, data) : { response: { ok: true, summary: `${m.service} ok`, id: `id-${calls.length}` } }; },
    },
    callService: async (domain, service, d) => {
      services.push({ domain, service, d: JSON.parse(J(d)) });
      if (service === "update_item") { const it = data[d.entity_id].find((x) => x.uid === d.item); if (it) { if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; if (d.rename) it.summary = d.rename; } push(d.entity_id); }
    },
  };
  const card = w.document.createElement("isopod-room-card");
  card.setConfig({});
  w.document.body.appendChild(card);
  card.hass = hass;
  const R = card.shadowRoot;
  return { card, R, $: (id) => R.getElementById(id), calls, services, data, push, open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === name).click(); await tick(); } };
}
const bin = (uid, summary, d, status = "needs_action") => ({ uid, summary, status, description: J({ care: { looks: "ok" }, ...d }) });

(async () => {
  // 1. Discard guard on Edit Bin: ✕ with a change asks first, a second ✕ goes back to the bin popup (one layer)
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: "40", notes: "" })] });
    await tick(); await h.open("Rubber Ducky");
    h.$("editbtn").click(); await tick();
    assert.ok(h.$("ed_notes"), "Edit Bin is open");
    h.$("ed_notes").value = "moved shelf";
    h.$("close").click(); await tick();
    assert.ok(/Not Saved Yet/.test(last()), `asks first: ${last()}`);
    assert.ok(h.$("ed_notes"), "still editing");
    h.$("close").click(); await tick();
    assert.ok(!h.$("ed_notes") && h.$("logbtn"), "back to the bin popup, not closed");
    // nothing typed: ✕ closes at once
    h.$("close").click(); await tick();
    assert.ok(!h.$("ov"), "closed");
    // the Log form's note is guarded too
    await h.open("Rubber Ducky");
    h.$("fnote").value = "saw a springtail";
    h.$("ov").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    await tick();
    assert.ok(h.$("ov") && /Tap Outside Again/.test(last()), `log note guarded: ${last()}`);
    // the Add Species form
    h.$("fnote").value = ""; h.$("close").click(); await tick();
    h.$("addbtn").click(); await tick();
    h.$("newname").value = "Zebra";
    h.$("close").click(); await tick();
    assert.ok(h.$("newname"), "Add Species guarded");
    h.card.remove();
  }

  // 2. Double-tap guard: Protein twice saves once
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", {})] });
    await tick(); await h.open("Rubber Ducky");
    h.R.querySelector('[data-q="Protein"]').click(); await tick(60);
    h.R.querySelector('[data-q="Protein"]').click(); await tick(60);
    assert.strictEqual(h.calls.filter((c) => c.service === "isopod_log").length, 1, "one save");
    assert.ok(/Already Saved|Just Saved/.test(last()), `said so: ${last()}`);
    h.card.remove();
  }

  // 3. Edit Bin: a sale logged while the form is open isn't undone; only the changed field is saved
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: "40", notes: "" })] });
    await tick(); await h.open("Rubber Ducky");
    h.$("editbtn").click(); await tick();
    h.$("ed_notes").value = "new lid";
    // voice: "sold 10 rubber ducky" lowers the count to 30 while the form is open
    h.data["todo.isopods"][0].description = J({ care: { looks: "ok" }, count: "30", notes: "" });
    h.push("todo.isopods"); await tick();
    assert.strictEqual(h.$("ed_count").value, "40", "the form still shows what it opened with");
    h.$("edsave").click(); await tick();
    const saved = JSON.parse(h.data["todo.isopods"][0].description);
    assert.strictEqual(saved.count, "30", "the newer count stays");
    assert.strictEqual(saved.notes, "new lid", "the note is saved");
    // a count typed over a count that changed underneath is refused
    h.$("editbtn").click(); await tick();
    h.$("ed_count").value = "35";
    h.data["todo.isopods"][0].description = J({ care: { looks: "ok" }, count: "20", notes: "new lid" });
    h.push("todo.isopods"); await tick();
    h.$("edsave").click(); await tick();
    assert.ok(/Changed While You Were Editing/.test(last()), last());
    assert.strictEqual(JSON.parse(h.data["todo.isopods"][0].description).count, "20");
    h.card.remove();
  }

  // 4. Money: no Edit on an old summary-only entry; a JSON entry keeps it
  {
    const h = mount({});
    await tick();
    const old = { uid: "o1", summary: "Dec 1 · Rubber Ducky · Sold 10 · $35", description: "" };
    const neu = { uid: "n1", summary: "Dec 2 · Rubber Ducky · Sold 5 · $20", description: J({ type: "event", event: "Sold", species: "Rubber Ducky", qty: "5", price: "20", date: "2026-12-02" }) };
    const e = (it) => ({ item: { ...it, _d: JSON.parse(it.description || "{}") }, date: "2026-12-01", price: 35, qty: 10, entity: "Rubber Ducky", what: "" });
    assert.ok(!/mentryedit/.test(h.card._moneyEntryHtml({ e: e(old), sale: true }, "todo.isopod_log", "Species", [])), "no Edit on the old line");
    assert.ok(/mentryedit/.test(h.card._moneyEntryHtml({ e: e(neu), sale: true }, "todo.isopod_log", "Species", [])), "Edit on a JSON entry");
    assert.ok(!h.card._canEditLog(old) && h.card._canEditLog(neu));
    h.card.remove();
  }

  // 5. Edit Entry per event
  {
    const ev = { type: "event", id: "e1", date: "2026-12-07", sortKey: 1, species: "Rubber Ducky", event: "Misted & Fed", price: "4" };
    const h = mount({
      "todo.isopods": [bin("b1", "Rubber Ducky", {}), bin("b2", "Zebra", {})],
      "todo.isopod_log": [{ uid: "l1", summary: "Dec 7 · Rubber Ducky · Misted & Fed", description: J(ev) }],
    });
    await tick(); await h.open("Rubber Ducky");
    h.R.querySelector('[data-editlog="l1"]').click(); await tick();
    assert.ok(h.$("le_event") && h.$("le_species"), "Event and Bin pickers");
    assert.ok(!h.$("le_price") && !h.$("le_buyer") && h.$("le_note"), "a misting has only a note");
    assert.deepStrictEqual([...h.$("le_species").options].map((o) => o.value), ["Rubber Ducky", "Zebra"], "bins to pick from (no General for a misting)");
    h.$("le_event").value = "Sold"; h.$("le_event").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    assert.ok(h.$("le_price") && h.$("le_buyer") && h.$("le_qty"), "Sold shows its boxes");
    assert.strictEqual(h.$("le_event").value, "Sold");
    h.$("le_price").value = "";
    h.$("lesave").click(); await tick();
    assert.ok(/Price \$ Can't Be Empty For Sold/.test(last()), last());
    h.$("le_price").value = "12"; h.$("le_buyer").value = "Sam";
    h.$("lesave").click(); await tick();
    const d = JSON.parse(h.data["todo.isopod_log"][0].description);
    assert.strictEqual(d.event, "Sold"); assert.strictEqual(d.price, 12); assert.strictEqual(d.buyer, "Sam");
    // back to a misting: its leftover price is dropped
    h.R.querySelector('[data-editlog="l1"]').click(); await tick();
    h.$("le_event").value = "Misted & Fed"; h.$("le_event").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    h.$("lesave").click(); await tick();
    const d2 = JSON.parse(h.data["todo.isopod_log"][0].description);
    assert.strictEqual(d2.event, "Misted & Fed"); assert.ok(d2.price == null && d2.buyer == null, J(d2));
    h.card.remove();
  }

  // 6. Add: busy while running, keeps its text when it fails
  {
    let answer = { ok: false, error: "There is already a bin named Zebra." };
    const h = mount({}, (m) => ({ response: m.service === "isopod_add" ? answer : { ok: true, summary: "ok" } }));
    await tick();
    h.$("addbtn").click(); await tick();
    h.$("newname").value = "Zebra"; h.$("newcount").value = "12";
    h.$("addgo").click(); await tick();
    assert.ok(h.$("newname"), "form stays open");
    assert.strictEqual(h.$("newname").value, "Zebra"); assert.strictEqual(h.$("newcount").value, "12");
    assert.ok(/Not Added/.test(last()), last());
    answer = { ok: true, summary: "Added Zebra. Care research is running." };
    h.$("addgo").click(); await tick();
    assert.ok(!h.$("newname"), "closed once added");
    h.card.remove();
  }

  // 7. Unarchive: tended this week stays tended; tended last week is due
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { archived: true, last_care: "Dec 7" }, "completed"), bin("b2", "Zebra", { archived: true, last_care: "Dec 1" }, "completed")] });
    await tick();
    for (const n of ["Rubber Ducky", "Zebra"]) { await h.open(n); h.$("archbtn").click(); await tick(); }
    assert.strictEqual(h.data["todo.isopods"][0].status, "completed", "Dec 7 is this week");
    assert.strictEqual(h.data["todo.isopods"][1].status, "needs_action", "Dec 1 is last week");
    h.card.remove();
  }

  // 8. A bin that can't be drawn: its own small tile, the rest of the page is there
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", {}), bin("b2", "Zebra", {}), { uid: "b3", summary: null, description: "{not json" }] });
    const orig = h.card._tileHtml; h.card._tileHtml = function (b, ...a) { if (b.summary === "Zebra") throw new Error("bad"); return orig.call(this, b, ...a); };
    await tick();
    const tiles = [...h.R.querySelectorAll(".tile")].map((t) => t.textContent.replace(/\s+/g, " ").trim());
    assert.ok(tiles.some((t) => /Zebra.*Can't Show This Bin/.test(t)), tiles.join(" | "));
    assert.ok(tiles.some((t) => /Rubber Ducky/.test(t)));
    h.card.remove();
  }
  console.log("test250 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
