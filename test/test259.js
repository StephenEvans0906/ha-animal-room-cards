// Isopod I9 final sweep (test259): stream C fixes: selects and ticks kept across a redraw, stale-safe Edit Care / Edit
// Supply, starter price not hidden by a supplies purchase, Archive Undo, order tick, Split into a New Bin cleaned up, supply Undo marker.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window;
const RealDate = w.Date, t0 = RealDate.now(), fixed = Date.parse("2026-12-22T19:00:00Z");
w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));
const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const sq = (t) => String(t || "").replace(/\s+/g, " ").trim();
const failLog = { n: 0 };
const L = w.customElements.get("isopod-room-card").IsoLogic;

function mount(lists, config = {}) {
  const subs = {}, calls = [], data = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_notes": [], "todo.isopod_supplies": [], "todo.isopod_deleted": [], ...lists };
  const push = (e) => subs[e] && subs[e]({ items: data[e].map((x) => ({ ...x })) });
  let n = 0;
  const hass = { states: {}, connection: {
    subscribeMessage: (cb, m) => { subs[m.entity_id] = cb; setTimeout(() => push(m.entity_id), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async (m) => {
      if (m.service === "get_items") return { response: { [m.target.entity_id]: { items: data[m.target.entity_id].map((x) => ({ ...x })) } } };
      calls.push(JSON.parse(J(m)));
      const sd = m.service_data;
      if (m.service === "isopod_add") { data["todo.isopods"].push({ uid: `nb${++n}`, summary: sd.species, status: "completed", description: J({ id: `bin-ha-${n}` }) }); push("todo.isopods"); return { response: { ok: true, summary: `Added ${sd.species}.` } }; }
      if (m.service === "isopod_log" && failLog.n > 0) { failLog.n--; return { response: { ok: false, error: "Test Refusal" } }; }
      if (m.service === "isopod_log") {
        // enough of script.isopod_log: counts for Split / Split In / Arrived, an open order waits
        const bin = data["todo.isopods"].find((b) => b.summary === sd.species), old = JSON.parse(bin.description), id = `ha-${++n}`;
        const d = { type: "event", id, date: sd.date || "2026-12-22", sortKey: w.Date.now() + n, species: sd.species, event: sd.event };
        ["qty", "note", "pair", "order", "price", "cat", "what"].forEach((k) => { const v = k === "qty" ? sd.quantity : sd[k]; if (v != null && v !== "") d[k] = String(v); });
        const q = +sd.quantity, cnt = old.count == null || old.count === "" ? null : +old.count;
        if (["Split", "Split In", "Arrived"].includes(sd.event) || (sd.event === "Bought" && sd.order !== "open")) {
          d.fx = { bin: sd.species, at: w.Date.now(), count: old.count ?? "" };
          old.count = sd.event === "Split" ? Math.max(0, (cnt || 0) - q) : (cnt || 0) + q;
        }
        bin.description = J(old);
        data["todo.isopod_log"].push({ uid: `u${id}`, summary: `Dec 22 · ${sd.species} · ${sd.event}${d.qty ? ` ${d.qty}` : ""}`, status: "needs_action", description: J(d) });
        push("todo.isopods"); push("todo.isopod_log");
        return { response: { ok: true, summary: `Dec 22 · ${sd.species} · ${sd.event}`, id } };
      }
      return { response: { ok: true, summary: "ok" } };
    } },
    callService: async (dm, sv, d) => {
      calls.push({ dm, sv, d: JSON.parse(J(d)) });
      const l = data[d.entity_id];
      if (sv === "add_item") l.push({ uid: `a${++n}`, summary: d.item, status: "needs_action", description: d.description });
      if (sv === "update_item") { const it = l.find((x) => x.uid === d.item); if (d.description) it.description = d.description; if (d.rename) it.summary = d.rename; if (d.status) it.status = d.status; }
      if (sv === "remove_item") { const i = l.findIndex((x) => x.uid === d.item || x.summary === d.item); if (i >= 0) l.splice(i, 1); }
      push(d.entity_id);
    } };
  const card = w.document.createElement("isopod-room-card"); card.setConfig(config); w.document.body.appendChild(card);
  const notes = []; card.addEventListener("hass-notification", (e) => notes.push(e.detail));
  card.hass = hass;
  const R = card.shadowRoot;
  const h = { push, card, R, $: (id) => R.getElementById(id), calls, data, notes, last: () => (notes.length ? notes[notes.length - 1].message : ""),
    bin: (nm) => JSON.parse((data["todo.isopods"].find((x) => x.summary === nm) || {}).description || "null"),
    open: async (nm) => { [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === nm).click(); await tick(); },
    pick: async (ev) => { R.getElementById("ev").value = ev; R.getElementById("ev").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(); } };
  return h;
}
const bin = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ id: `bin-${uid}`, care: { looks: "ok" }, ...d }) });


(async () => {
  // 1. A list push mid-form keeps the Split Into bin, the Add Species kind and the In Quarantine tick
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: 30 }), bin("b2", "Zebra", { count: 5 }), bin("b3", "Panda King", { count: 8 })] });
    await tick(); await h.open("Rubber Ducky"); await h.pick("Split");
    h.$("fsplit").value = "Zebra"; h.$("qty").value = "4";
    h.push("todo.isopod_log"); await tick();
    assert.strictEqual(h.$("fsplit").value, "Zebra", "Into survives a redraw");
    h.$("logbtn").click(); await tick(150);
    h.$("logbtn").click(); await tick(150); // (Keep Lines Pure, test2200: bins with no care card and other names are asked once)
    assert.strictEqual(h.bin("Zebra").count, 9); assert.strictEqual(h.bin("Panda King").count, 8);
    h.$("close").click(); await tick();
    h.$("addbtn").click(); await tick();
    h.$("newkind").value = "springtail"; h.push("todo.isopod_log"); await tick();
    assert.strictEqual(h.$("newkind").value, "springtail", "kind survives a redraw");
    h.$("close").click(); await tick(); h.$("close") && h.$("close").click(); await tick();
    await h.open("Zebra"); h.$("editbtn").click(); await tick();
    h.$("ed_q").checked = true; h.push("todo.isopod_log"); await tick();
    assert.strictEqual(h.$("ed_q").checked, true, "the tick survives a redraw");
  }

  // 2. Edit Care / Edit Supply keep what changed meanwhile where it wasn't retyped
  {
    const h = mount({ "todo.isopods": [bin("b1", "Zebra", { count: 5, care: { looks: "old", diet: "leaves" } })],
      "todo.isopod_supplies": [{ uid: "s1", summary: "Leaf Litter", status: "needs_action", description: J({ id: "sup-1", qty: 3, unit: "Bags" }) }] });
    await tick(); await h.open("Zebra");
    h.$("editcare").click(); await tick();
    const it = h.data["todo.isopods"][0], d = JSON.parse(it.description); d.care = { looks: "researched", diet: "leaves", humidity: "high" }; it.description = J(d); h.push("todo.isopods"); await tick();
    h.$("ce_diet").value = "Leaves and fish food"; h.$("cesave").click(); await tick(80);
    const c = h.bin("Zebra").care;
    assert.deepStrictEqual([c.looks, c.diet, c.humidity], ["researched", "Leaves and fish food", "high"], J(c));
    h.$("close").click(); await tick();
    h.R.querySelector("[data-supedit]").click(); await tick();
    const si = h.data["todo.isopod_supplies"][0], sd = JSON.parse(si.description); sd.qty = 1; si.description = J(sd); h.push("todo.isopod_supplies"); await tick();
    h.$("su_note").value = "from the woods"; h.$("susave").click(); await tick(60);
    const s2 = JSON.parse(h.data["todo.isopod_supplies"][0].description);
    assert.deepStrictEqual([s2.qty, s2.note], [1, "from the woods"], J(s2));
    // 8. Delete a supply, Undo: back with its id, and the deletion marker is gone
    h.R.querySelector("[data-supedit]").click(); await tick();
    h.$("sudel").click(); await tick(); await tick(700); h.$("sudel").click(); await tick(80);
    assert.strictEqual(h.data["todo.isopod_supplies"].length, 0); assert.strictEqual(h.data["todo.isopod_deleted"].length, 1);
    await h.notes[h.notes.length - 1].action.action(); await tick(80);
    assert.strictEqual(JSON.parse(h.data["todo.isopod_supplies"][0].description).id, "sup-1");
    assert.strictEqual(h.data["todo.isopod_deleted"].length, 0, h.last());
  }

  // 5 + 9. A supplies purchase for a bin doesn't hide its starter price; Money Rename leaves the starter out
  {
    const h = mount({ "todo.isopods": [bin("b1", "Zebra", { count: 5, starterPrice: 20, added: "2026-12-01" })],
      "todo.isopod_log": [{ uid: "l1", summary: "Dec 20 · Zebra · Bought", status: "needs_action", description: J({ type: "event", id: "l1", date: "2026-12-20", sortKey: 1, species: "Zebra", event: "Bought", what: "Cork Bark", cat: "Supplies", price: "3" }) }] });
    await tick();
    const sp = h.card._model().money.spends;
    assert.ok(sp.some((e) => e.starter && e.price === 20), "starter price still counted");
    h.card._moneyCtx = { sales: [], spends: sp, unpriced: [] };
    const key = w.ARC.MONEY.itemKey(sp.find((e) => e.starter));
    assert.strictEqual(h.card._moneyRenameList(key).length, 0, "the starter isn't renamed");
  }

  // 6. Archive's Undo keeps what was logged meanwhile
  {
    const h = mount({ "todo.isopods": [bin("b1", "Zebra", { count: 5 })] });
    await tick(); await h.open("Zebra");
    h.$("archbtn").click(); await tick(); await tick(700); h.$("archbtn").click(); await tick(80);
    assert.strictEqual(h.bin("Zebra").archived, true);
    const undo = h.notes[h.notes.length - 1].action.action;
    const it = h.data["todo.isopods"][0], d = JSON.parse(it.description); d.count = 9; it.description = J(d); h.push("todo.isopods"); await tick();
    await undo(); await tick(80);
    assert.deepStrictEqual([h.bin("Zebra").archived, h.bin("Zebra").count], [undefined, 9]);
  }

  // 7. The online-order tick doesn't outlive a cancelled Purchase form
  {
    const h = mount({ "todo.isopods": [bin("b1", "Zebra", { count: 5 })] });
    await tick(); h.$("buyopen").click(); await tick();
    h.$("iorder").checked = true; h.$("iorder").dispatchEvent(new w.Event("change", { bubbles: true }));
    h.$("close").click(); await tick(600); assert.ok(/Tap Again To Discard/.test(h.last())); h.$("close").click(); await tick();
    assert.ok(!h.$("ov"));
    h.$("buyopen").click(); await tick();
    assert.strictEqual(h.$("iorder").checked, false);
  }

  // 8. A Split into a New Bin that isn't saved takes the new bin away again; an undone one too
  {
    const h = mount({ "todo.isopods": [bin("b1", "Zebra", { count: 30 })] });
    await tick(); await h.open("Zebra"); await h.pick("Split");
    h.$("fsplit").value = "\u0001new"; h.$("fsplitnew").value = "zebra b"; h.$("qty").value = "10";
    failLog.n = 1; h.$("logbtn").click(); await tick(200);
    assert.ok(!h.data["todo.isopods"].some((x) => x.summary === "Zebra B"), "no empty new bin");
    assert.ok(/Not Split: Test Refusal\. Nothing Changed/.test(h.last()), h.last());
    h.$("fsplit").value = "\u0001new"; h.$("fsplitnew").value = "zebra b"; h.$("qty").value = "10";
    h.$("logbtn").click(); await tick(200);
    assert.strictEqual(h.bin("Zebra B").count, 10);
    await h.notes[h.notes.length - 1].action.action(); await tick(900);
    assert.ok(!h.data["todo.isopods"].some((x) => x.summary === "Zebra B"), h.last());
    assert.ok(/Zebra B Removed/.test(h.last()), h.last());
  }
  // Stream A: double-tap Save on a new supply, springtail Undo, Edit Bin count rule, Edit Entry line, Arrived needs a number
  {
    const h = mount({ "todo.isopods": [bin("b1", "Zebra", { count: 5 })],
      "todo.isopod_log": [{ uid: "s1", summary: "Dec 20 · Zebra · Sold 2 · $25 · → Ann", status: "needs_action", description: J({ type: "event", id: "s1", date: "2026-12-20", sortKey: 1, species: "Zebra", event: "Sold", qty: "2", price: "25", buyer: "Ann" }) }] });
    await tick();
    h.$("supshow").click(); await tick();
    h.$("su_name").value = "moss"; h.$("susave").click(); h.$("susave").click(); await tick(80);
    assert.deepStrictEqual(h.data["todo.isopod_supplies"].map((x) => x.summary), ["Moss"]);
    h.R.querySelector("[data-supused]") && JSON.parse(h.data["todo.isopod_supplies"][0].description);
    const si = h.data["todo.isopod_supplies"][0]; si.description = J({ ...JSON.parse(si.description), qty: 0 }); h.push("todo.isopod_supplies"); await tick();
    h.R.querySelector("[data-supused]").click(); await tick(60);
    assert.ok(/Moss Is Already At 0/.test(h.last()), h.last());
    // springtails: Undo removes the culture and its first line
    h.$("addbtn").click(); await tick();
    h.$("newkind").value = "springtail"; h.$("newname").value = "white springtails"; h.$("addgo").click(); await tick(120);
    await h.notes[h.notes.length - 1].action.action(); await tick(80);
    assert.ok(!h.data["todo.isopods"].some((x) => x.summary === "White Springtails"), h.last());
    assert.ok(!h.data["todo.isopod_log"].some((x) => /White Springtails/.test(x.summary)));
    // Edit Bin: a count with no number is refused, as in the log form
    await h.open("Zebra"); h.$("editbtn").click(); await tick();
    for (const v of ["-5", "abc", "12.5"]) { h.$("ed_count").value = v; h.$("edsave").click(); await tick(60); assert.ok(/Count Must Be A Number/.test(h.last()), `${v}: ${h.last()}`); }
    h.$("ed_count").value = "5"; h.$("ed_added").value = "yesterday"; h.$("edsave").click(); await tick(60);
    assert.ok(/Added Must Be A Date/.test(h.last()), h.last());
    assert.strictEqual(h.bin("Zebra").count, 5);
    h.$("edcancel").click(); await tick(600); if (h.$("edcancel")) h.$("edcancel").click(); await tick();
    // Edit Entry Sold → Loss: the line drops the price and buyer
    h.R.querySelector('[data-editlog="s1"]').click(); await tick();
    h.$("le_event").value = "Loss"; h.$("le_event").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    h.$("lesave").click(); await tick(150);
    const s1 = h.data["todo.isopod_log"].find((x) => x.uid === "s1");
    assert.ok(!/\$25|Ann/.test(s1.summary) && /Loss 2/.test(s1.summary), s1.summary);
  }
  // an online order's toast says the count waits; Arrived with nothing typed is refused
  {
    const h = mount({ "todo.isopods": [bin("b1", "Zebra", { count: 10 })] });
    await tick(); h.$("buyopen").click(); await tick();
    h.$("bfor").value = "Zebra"; h.$("bfor").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    h.$("iorder").checked = true; h.$("iorder").dispatchEvent(new w.Event("change", { bubbles: true }));
    h.$("bwhat").value = "Zebra"; h.$("bqty").value = "10"; h.$("bprice").value = "40"; h.$("bsave").click(); await tick(120);
    assert.ok(/On Order: The Count Waits/.test(h.last()) && !/Count Now/.test(h.last()), h.last());
    await h.open("Zebra"); h.R.querySelector("[data-arrive]").click(); await tick();
    h.$("oalive").value = ""; h.$("oarrsave").click(); await tick(60);
    assert.ok(/Type How Many Arrived Alive/.test(h.last()), h.last());
    assert.strictEqual(h.bin("Zebra").count, 10);
  }
  console.log("test259 OK");
})().catch((e) => { console.error(e); process.exit(1); });
